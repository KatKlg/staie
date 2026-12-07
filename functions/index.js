const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore')
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https')
const { onSchedule } = require('firebase-functions/v2/scheduler')
const { defineSecret } = require('firebase-functions/params')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')
const { getMessaging } = require('firebase-admin/messaging')
const { getAuth } = require('firebase-admin/auth')
const { AGENT_PROMPTS, TRANSCRIBE_PROMPT, MODEL_FALLBACKS } = require('./aiPrompts.cjs')
const { issueReplyTicket, sendNotificationReply } = require('./notificationReplies.cjs')

const firebaseApp = initializeApp()
const db = getFirestore()

// The Gemini key lives only here, server-side. Clients call the callable
// functions below (signed-in users only) and never see the key or the prompts.
const geminiApiKey = defineSecret('GEMINI_API_KEY')
const apiUrlFor = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

// Tries each model in the fallback chain; 429/503 means that model's quota is
// out for the day and the next one has its own. A 503 sweep across every
// model is usually a seconds-long capacity spike, so after one full pass we
// wait briefly and run the chain once more before giving up.
async function geminiGenerate(body) {
  let result = await geminiGenerateOnce(body)
  if (result.error && /429|503/.test(result.error.message)) {
    await new Promise((resolve) => setTimeout(resolve, 2500))
    result = await geminiGenerateOnce(body)
  }
  if (result.error) throw result.error
  return result.data
}

async function geminiGenerateOnce(body) {
  let lastError = null
  for (const model of MODEL_FALLBACKS) {
    let response
    try {
      response = await fetch(`${apiUrlFor(model)}?key=${geminiApiKey.value()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
    } catch (err) {
      lastError = err
      continue
    }
    if (response.status === 429 || response.status === 503 || response.status === 404) {
      // 429/503: quota or capacity, next model has its own. 404: that model
      // id does not exist (or is not enabled for this key) — skip it too.
      lastError = new Error(`Gemini API ${response.status} on ${model}`)
      continue
    }
    if (!response.ok) {
      const errBody = await response.text().catch(() => '')
      return { error: new Error(`Gemini API ${response.status}: ${errBody}`) }
    }
    return { data: await response.json() }
  }
  return { error: lastError || new Error('Gemini API: all models unavailable') }
}

// Every staie agent (analyst, distiller, generators, validator) is a prompt +
// JSON payload. The client names the agent; the prompt text never leaves the
// server.
exports.callAgent = onCall(
  { region: 'europe-west1', secrets: [geminiApiKey], timeoutSeconds: 120 },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.')
    const { agentKey, payload } = request.data || {}
    const prompt = AGENT_PROMPTS[agentKey]
    if (!prompt) throw new HttpsError('invalid-argument', `Unknown agent: ${agentKey}`)

    const body = JSON.stringify({
      contents: [{ parts: [{ text: `${prompt}\n\nInput: ${JSON.stringify(payload)}\n\nOutput:` }] }],
      generationConfig: { responseMimeType: 'application/json' },
    })
    let data
    try {
      data = await geminiGenerate(body)
    } catch (err) {
      throw new HttpsError('unavailable', `AI temporarily unavailable: ${err.message}`)
    }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
    try {
      return JSON.parse(extractJson(text))
    } catch (err) {
      throw new HttpsError('internal', `Model returned unparseable output: ${err.message}`)
    }
  }
)

// Models sometimes wrap JSON in fences or add a preamble despite being told
// not to. Take the outermost {...} block rather than trusting the whole text.
function extractJson(text) {
  const cleaned = text.replace(/```json|```/g, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end <= start) return cleaned
  return cleaned.slice(start, end + 1)
}

// Voice-note transcription: audio arrives base64 (voice notes are a few
// hundred KB, well under the callable request limit).
exports.transcribeAudio = onCall(
  { region: 'europe-west1', secrets: [geminiApiKey], timeoutSeconds: 120 },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.')
    const { data, mimeType } = request.data || {}
    if (!data || typeof data !== 'string') throw new HttpsError('invalid-argument', 'Missing audio data.')

    const body = JSON.stringify({
      contents: [{
        parts: [
          { inline_data: { mime_type: mimeType || 'audio/webm', data } },
          { text: TRANSCRIBE_PROMPT },
        ],
      }],
    })
    try {
      const res = await geminiGenerate(body)
      const text = res?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      return { text: text && text !== '[inaudible]' ? text : null }
    } catch {
      return { text: null }
    }
  }
)

// Notifications fan out from the couple's shared room: rooms/{roomId}/meta/config
// holds both participants (real uids) and rooms/{roomId} holds { members }.
// Recipients are the room members minus the author.
//
// Messages are data-only: the app's StaieMessagingService renders the banner
// itself (custom coloured large icon, per-type channel, replace-per-room),
// which the FCM SDK's auto-render of notification payloads can't do.

async function membersOf(roomId) {
  const snap = await db.doc(`rooms/${roomId}`).get()
  return snap.exists ? snap.data().members || [] : []
}

async function participantsOf(roomId) {
  const [config, members] = await Promise.all([
    db.doc(`rooms/${roomId}/meta/config`).get(),
    membersOf(roomId),
  ])
  const people = config.data()?.participants || []
  return Promise.all(members.map(async (id) => ({
    id,
    name: accountDisplayName(await readAccountProfile(id), nameOf(people, id)),
  })))
}

function nameOf(participants, id) {
  return participants.find((p) => p?.id === id)?.name || 'Your person'
}

function accountDisplayName(profile, fallback = null) {
  const name = typeof profile?.displayName === 'string' ? profile.displayName.trim() : ''
  return name || (typeof profile?.username === 'string' ? profile.username : '') || fallback
}

async function readAccountProfile(uid) {
  if (!validAvatarUid(uid)) return null
  return db.doc(`users/${uid}/meta/profile`).get().then((snap) => snap.data()).catch(() => null)
}

async function notify(uids, notification, data, knownSenderProfile) {
  const pairs = []
  const sender = data?.senderUid
  for (const uid of uids) {
    if (!uid) continue
    const [pushSnap, profileSnap] = await Promise.all([
      db.doc(`users/${uid}/meta/push`).get(),
      db.doc(`users/${uid}/meta/profile`).get(),
    ])
    // Restricted and blocked contacts get no pushes from that sender.
    const profile = profileSnap.exists ? profileSnap.data() : {}
    if (sender && Array.isArray(profile.blocked) && profile.blocked.includes(sender)) continue
    if (sender && data.kind !== 'call' && data.kind !== 'missed_call'
        && Array.isArray(profile.restricted) && profile.restricted.includes(sender)) continue
    const tokens = pushSnap.exists ? pushSnap.data().tokens || [] : []
    const canSeeSender = data?.kind === 'message' && validAvatarUid(sender) && canShareAvatar(profile, sender)
    for (const token of tokens) pairs.push({ uid, token, canSeeSender })
  }
  if (pairs.length === 0) return

  const stringData = Object.fromEntries(
    Object.entries({ ...data, title: notification.title, body: notification.body }).map(([k, v]) => [k, String(v)])
  )
  const recipient = pairs[0].uid
  if (pairs.every((pair) => pair.uid === recipient)) {
    stringData.recipientUid = recipient
    if (data.kind === 'message') {
      try {
        const ticket = await issueReplyTicket(db, recipient, data)
        if (ticket) stringData.replyTicket = ticket
      } catch (error) {
        console.warn('Could not attach a notification reply ticket', error.code)
      }
    }
  }

  if (pairs.some((pair) => pair.canSeeSender)) {
    const senderProfile = knownSenderProfile === undefined ? await readAccountProfile(sender) : knownSenderProfile
    const senderPhotoURL = avatarUrlOf(senderProfile, sender)
    if (senderPhotoURL) {
      const withPhoto = [], withoutPhoto = []
      for (const pair of pairs) {
        const recipients = pair.canSeeSender && canShareAvatar(senderProfile, pair.uid) ? withPhoto : withoutPhoto
        recipients.push(pair)
      }
      await Promise.all([
        sendPush(withPhoto, { ...stringData, senderPhotoURL }),
        sendPush(withoutPhoto, stringData),
      ])
      return
    }
  }
  await sendPush(pairs, stringData)
}

async function sendPush(pairs, stringData) {
  if (!pairs.length) return
  const res = await getMessaging().sendEachForMulticast({
    tokens: pairs.map((p) => p.token),
    data: stringData,
    android: { priority: 'high' },
  })

  // Prune tokens FCM says are dead
  const pruning = []
  res.responses.forEach((r, i) => {
    const code = r.error?.code
    if (
      code === 'messaging/registration-token-not-registered' ||
      code === 'messaging/invalid-registration-token'
    ) {
      const { uid, token } = pairs[i]
      pruning.push(
        db
          .doc(`users/${uid}/meta/push`)
          .update({ tokens: FieldValue.arrayRemove(token) })
          .catch(() => {})
      )
    }
  })
  await Promise.all(pruning)
}

// ---- New message ----

exports.notifyNewMessage = onDocumentCreated({ document: 'rooms/{roomId}/turns/{turnId}', region: 'europe-west1' }, async (event) => {
  const turn = event.data?.data()
  if (!turn) return
  const roomId = event.params.roomId
  const members = await membersOf(roomId)
  const recipients = members.filter((id) => id && id !== turn.user)
  if (recipients.length === 0) return

  const [configSnap, senderProfile] = await Promise.all([
    db.doc(`rooms/${roomId}/meta/config`).get(),
    members.includes(turn.user) ? readAccountProfile(turn.user) : null,
  ])
  const config = configSnap.data() || {}
  const spaces = config.spaces || []
  const room = spaces.find((s) => s.id === turn.spaceId)?.name
  const sender = accountDisplayName(senderProfile, nameOf(config.participants || [], turn.user))
  const body = turn.text
    ? turn.text.slice(0, 120)
    : (turn.mediaType || '').startsWith('image/')
      ? '📷 Photo'
      : (turn.mediaType || '').startsWith('video/')
        ? '🎬 Video'
        : (turn.mediaType || '').startsWith('audio/')
          ? '🎤 Voice message'
          : 'Sent you something'

  await notify(
    recipients,
    { title: room ? `${sender} · ${room}` : sender, body },
    {
      kind: 'message', turnId: event.params.turnId, spaceId: turn.spaceId || '', threadId: turn.threadId || '',
      roomId, senderUid: turn.user,
      // Split fields for the native MessagingStyle (sender bubble, room as
      // conversation title) — title/body stay for the collapsed one-liner.
      sender, room: room || '',
    },
    senderProfile,
  )
})

// ---- Exchange: new ask for you / your ask completed ----

exports.replyToNotification = onRequest({ region: 'europe-west1' }, async (request, response) => {
  if (request.method !== 'POST') return response.sendStatus(405)
  try {
    return response.sendStatus(await sendNotificationReply(db, request.body, canShareAvatar))
  } catch (error) {
    console.error('Notification reply could not be saved', error.code)
    return response.sendStatus(503)
  }
})

exports.notifyExchange = onDocumentUpdated({ document: 'rooms/{roomId}/meta/exchange', region: 'europe-west1' }, async (event) => {
  const before = event.data?.before.data()?.exchanges || []
  const after = event.data?.after.data()?.exchanges || []
  if (after.length === 0) return

  const participants = await participantsOf(event.params.roomId)
  const beforeById = new Map(before.map((e) => [e.id, e]))
  const jobs = []

  for (const ex of after) {
    const prev = beforeById.get(ex.id)
    if (!prev && ex.status === 'pending') {
      jobs.push(
        notify(
          [ex.toId],
          {
            title: `${nameOf(participants, ex.fromId)} asked you something`,
            body: ex.options
              ? 'Three questions. Pick how deep you want to go 💎'
              : (ex.content || '').slice(0, 120),
          },
          { kind: 'exchange', exchangeId: ex.id, roomId: event.params.roomId, senderUid: ex.fromId }
        )
      )
    } else if (prev && prev.status !== 'completed' && ex.status === 'completed') {
      jobs.push(
        notify(
          [ex.fromId],
          { title: `${nameOf(participants, ex.toId)} did it ✨`, body: (ex.content || '').slice(0, 120) },
          { kind: 'exchange', exchangeId: ex.id, roomId: event.params.roomId, senderUid: ex.toId }
        )
      )
    }
  }

  await Promise.all(jobs)
})

// ---- Time capsule sealed for you ----

exports.notifyCapsule = onDocumentUpdated({ document: 'rooms/{roomId}/meta/capsules', region: 'europe-west1' }, async (event) => {
  const before = event.data?.before.data()?.capsules || []
  const after = event.data?.after.data()?.capsules || []
  if (after.length === 0) return

  const participants = await participantsOf(event.params.roomId)
  const beforeIds = new Set(before.map((c) => c.id))
  const jobs = []

  for (const cap of after) {
    if (beforeIds.has(cap.id)) continue
    jobs.push(
      notify(
        [cap.toId],
        {
          title: `${nameOf(participants, cap.fromId)} sealed a time capsule for you 🔒`,
          body: cap.unlockType === 'ask' ? 'It opens when you complete the ask.' : 'It opens when the time comes.',
        },
        { kind: 'capsule', capsuleId: cap.id, roomId: event.params.roomId, senderUid: cap.fromId }
      )
    )
  }

  await Promise.all(jobs)
})

// ---- Nudge (wave / hug / thinking of you / miss you) ----
// Nudges live in rooms/{roomId}/meta/play alongside the daily deck; a new id
// in the array is a new nudge. The client caps the list at 10, so detection
// is by id, not by length.

const NUDGE_LINES = {
  wave: '👋 waved at you',
  hug: '🤗 sent you a hug',
  thinking: '💭 is thinking of you',
  miss: '🌙 misses you',
}

exports.notifyNudge = onDocumentUpdated({ document: 'rooms/{roomId}/meta/play', region: 'europe-west1' }, async (event) => {
  const before = event.data?.before.data()?.nudges || []
  const after = event.data?.after.data()?.nudges || []

  const participants = await participantsOf(event.params.roomId)
  const jobs = []

  if (after.length > 0) {
    const beforeIds = new Set(before.map((n) => n.id))
    for (const nudge of after) {
      if (beforeIds.has(nudge.id) || !nudge.to) continue
      jobs.push(
        notify(
          [nudge.to],
          {
            title: `${nameOf(participants, nudge.from)} ${NUDGE_LINES[nudge.type] || '✨ sent you a nudge'}`,
            body: 'Tap to send one back',
          },
          { kind: 'nudge', roomId: event.params.roomId, senderUid: nudge.from, activitySection: 'nudges', activityId: nudge.id }
        )
      )
    }
  }

  // Daily question: one side answered → the other gets nudged to complete
  // the pair (answers stay hidden until both are in).
  const beforeQ = event.data?.before.data()?.question
  const afterQ = event.data?.after.data()?.question
  if (afterQ?.text && afterQ.text === beforeQ?.text) {
    const beforeAnswerers = new Set(Object.keys(beforeQ?.answers || {}))
    const afterAnswers = afterQ.answers || {}
    for (const uid of Object.keys(afterAnswers)) {
      if (beforeAnswerers.has(uid)) continue
      for (const p of participants) {
        if (p.id === uid || afterAnswers[p.id]) continue
        jobs.push(
          notify(
            [p.id],
            {
              title: `${nameOf(participants, uid)} answered today's question 🔒`,
              body: 'Answer to reveal what they said',
            },
            { kind: 'nudge', roomId: event.params.roomId, senderUid: uid, activitySection: 'question' }
          )
        )
      }
    }
  }

  // Pass the ball: a served question notifies the receiver; an answer
  // notifies the asker to come get curious about it.
  const beforePB = event.data?.before.data()?.passBall
  const afterPB = event.data?.after.data()?.passBall
  if (afterPB) {
    if (afterPB.state === 'asked' && beforePB?.id !== afterPB.id && afterPB.toUid) {
      jobs.push(
        notify(
          [afterPB.toUid],
          {
            title: `🏀 ${nameOf(participants, afterPB.fromUid)} passed you the ball`,
            body: (afterPB.question || '').slice(0, 120),
          },
          { kind: 'nudge', roomId: event.params.roomId, senderUid: afterPB.fromUid, activitySection: 'passball' }
        )
      )
    } else if (afterPB.state === 'answered' && beforePB?.state === 'asked' && afterPB.fromUid) {
      jobs.push(
        notify(
          [afterPB.fromUid],
          {
            title: `🏀 ${nameOf(participants, afterPB.toUid)} answered your question`,
            body: 'Come get curious about the answer',
          },
          { kind: 'nudge', roomId: event.params.roomId, senderUid: afterPB.toUid, activitySection: 'passball' }
        )
      )
    }
  }

  // Two truths & a lie + Teach me your world rounds.
  const beforeTT = event.data?.before.data()?.twoTruths
  const afterTT = event.data?.after.data()?.twoTruths
  if (afterTT) {
    if (afterTT.state === 'guessing' && beforeTT?.id !== afterTT.id && afterTT.toUid) {
      jobs.push(
        notify(
          [afterTT.toUid],
          { title: `🤥 ${nameOf(participants, afterTT.fromUid)} sent you two truths & a lie`, body: 'Tap to guess' },
          { kind: 'nudge', roomId: event.params.roomId, senderUid: afterTT.fromUid, activitySection: 'twoTruths' }
        )
      )
    } else if (afterTT.state === 'revealed' && beforeTT?.state === 'guessing' && afterTT.fromUid) {
      jobs.push(
        notify(
          [afterTT.fromUid],
          {
            title: `🤥 ${nameOf(participants, afterTT.toUid)} guessed`,
            body: afterTT.guess === afterTT.lieIndex ? 'They spotted the lie' : 'You got away with it 😏',
          },
          { kind: 'nudge', roomId: event.params.roomId, senderUid: afterTT.toUid, activitySection: 'twoTruths' }
        )
      )
    }
  }

  const beforeTM = event.data?.before.data()?.teachMe
  const afterTM = event.data?.after.data()?.teachMe
  if (afterTM && beforeTM?.id !== afterTM.id) {
    const learner = participants.find((p) => p.id !== afterTM.expertUid)
    if (learner) {
      jobs.push(
        notify(
          [learner.id],
          {
            title: `🌍 ${nameOf(participants, afterTM.expertUid)} wants to teach you their world`,
            body: `Today's topic: ${(afterTM.topic || '').slice(0, 80)}`,
          },
          { kind: 'nudge', roomId: event.params.roomId, senderUid: afterTM.expertUid, activitySection: 'teachMe' }
        )
      )
    }
  }

  await Promise.all(jobs)
})

// ---- Linked contact avatar ----

function canShareAvatar(profile, contactUid) {
  if (!profile || profile.deletionAt) return false
  if (Array.isArray(profile.blocked) && profile.blocked.includes(contactUid)) return false
  return Array.isArray(profile.links)
    ? profile.links.some((link) => link?.uid === contactUid)
    : profile.partnerUid === contactUid
}

function validAvatarUid(uid) {
  return typeof uid === 'string' && uid.length > 0 && uid.length <= 128 && !uid.includes('/')
}

function avatarUrlOf(profile, uid) {
  const bucket = firebaseApp.options.storageBucket
  if (!bucket || typeof profile?.photoURL !== 'string' || !URL.canParse(profile.photoURL)) return null
  const url = new URL(profile.photoURL)
  const path = `/v0/b/${bucket}/o/${encodeURIComponent(`users/${uid}/media/avatar.jpg`)}`
  const token = url.searchParams.get('token')
  if (url.origin !== 'https://firebasestorage.googleapis.com' || url.pathname !== path || !token || !/^[\w-]{1,128}$/.test(token)) return null
  return `${url.origin}${path}?${new URLSearchParams({ alt: 'media', token })}`
}

exports.getContactAvatar = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.')
  const uid = request.auth.uid
  const contactUid = request.data?.contactUid
  if (!validAvatarUid(contactUid) || contactUid === uid) {
    throw new HttpsError('invalid-argument', 'A linked contact is required.')
  }

  const [ownerSnap, contactSnap] = await db.getAll(
    db.doc(`users/${uid}/meta/profile`),
    db.doc(`users/${contactUid}/meta/profile`),
  )
  const contact = contactSnap.data()
  if (!canShareAvatar(ownerSnap.data(), contactUid) || !canShareAvatar(contact, uid)) {
    return { photoURL: null }
  }

  return {
    displayName: accountDisplayName(contact),
    username: typeof contact.username === 'string' ? contact.username : null,
    photoURL: avatarUrlOf(contact, contactUid),
  }
})

// ---- Account deletion (soft delete, 15-day grace) ----
// Request stamps the profile; the client signs out. Signing back in before
// the deadline reactivates. The daily purge (plus a lazy purge callable,
// used when the account signs in past its deadline) removes data + auth.

const DELETION_GRACE_MS = 15 * 86400000

exports.requestAccountDeletion = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.')
  const until = new Date(Date.now() + DELETION_GRACE_MS).toISOString()
  await db.doc(`users/${request.auth.uid}/meta/profile`).set(
    { deletionScheduledAt: new Date().toISOString(), deletionAt: until },
    { merge: true }
  )
  return { deletionAt: until }
})

exports.reactivateAccount = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.')
  await db.doc(`users/${request.auth.uid}/meta/profile`).set(
    { deletionScheduledAt: null, deletionAt: null },
    { merge: true }
  )
  return { ok: true }
})

async function purgeUser(uid) {
  const profileSnap = await db.doc(`users/${uid}/meta/profile`).get()
  const username = profileSnap.exists ? profileSnap.data().username : null
  const links = profileSnap.exists && Array.isArray(profileSnap.data().links) ? profileSnap.data().links : []
  // Strip the uid from every contact's links list.
  for (const link of links) {
    const otherSnap = await db.doc(`users/${link.uid}/meta/profile`).get()
    if (!otherSnap.exists) continue
    const otherLinks = (otherSnap.data().links || []).filter((l) => l.uid !== uid)
    const otherActive = otherSnap.data().activeContactUid
    await db.doc(`users/${link.uid}/meta/profile`).set(
      { links: otherLinks, activeContactUid: otherActive === uid ? otherLinks[0]?.uid || null : otherActive },
      { merge: true }
    ).catch(() => {})
  }
  await db.recursiveDelete(db.doc(`users/${uid}`))
  if (username) await db.doc(`usernames/${username}`).delete().catch(() => {})
  await getAuth().deleteUser(uid).catch(() => {})
}

// Lazy path: an account past its deadline signs in and asks to be purged.
exports.purgeAccount = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.')
  await purgeUser(request.auth.uid)
  return { ok: true }
})

exports.purgeDeletedAccounts = onSchedule(
  { schedule: 'every day 04:00', region: 'europe-west1', timeZone: 'Europe/Athens' },
  async () => {
    const now = new Date().toISOString()
    const due = await db.collectionGroup('meta').where('deletionAt', '<=', now).get()
    for (const docSnap of due.docs) {
      const uid = docSnap.ref.parent.parent?.id
      if (uid) await purgeUser(uid).catch((err) => console.error('purge failed', uid, err))
    }
  }
)

// ---- Incoming call ----
// Calls live outside rooms (calls/{callId} with callerUid/calleeUid). The
// callee's device gets a high-priority push on the Calls channel so a call
// rings even when the app is killed.

exports.notifyCall = onDocumentCreated({ document: 'calls/{callId}', region: 'europe-west1' }, async (event) => {
  const call = event.data?.data()
  if (!call || call.state !== 'ringing' || !call.calleeUid) return
  const callerName = accountDisplayName(await readAccountProfile(call.callerUid), call.callerName || 'Your person')

  await notify(
    [call.calleeUid],
    {
      title: `${callerName} is calling`,
      body: call.type === 'video' ? 'Incoming video call' : 'Incoming voice call',
    },
    { kind: 'call', callId: event.params.callId, callType: call.type || 'voice' }
  )
})

// ---- Partner linking (system channel) ----
// The linkRequests handshake lives outside rooms. Both sides should hear
// about requests and outcomes even when the app is closed.

exports.notifyLinkRequest = onDocumentCreated({ document: 'linkRequests/{requestId}', region: 'europe-west1' }, async (event) => {
  const req = event.data?.data()
  if (!req || !req.toUid) return
  const sender = accountDisplayName(await readAccountProfile(req.fromUid), req.fromName)
  if (req.type === 'unlink') {
    await notify(
      [req.toUid],
      { title: `${sender || 'Your person'} unlinked from you`, body: 'Your shared space stays, but new moments stop syncing.' },
      { kind: 'system', event: 'unlink' }
    )
    return
  }
  await notify(
    [req.toUid],
    { title: `${sender || 'Someone'} wants to link with you`, body: 'Accept to share one space together 💜' },
    { kind: 'system', event: 'link_request', requestId: event.params.requestId }
  )
})

exports.notifyLinkOutcome = onDocumentUpdated({ document: 'linkRequests/{requestId}', region: 'europe-west1' }, async (event) => {
  const before = event.data?.before.data()
  const after = event.data?.after.data()
  if (!before || !after || before.status !== 'pending' || !after.fromUid) return
  if (after.type !== 'link') return
  if (after.status !== 'accepted' && after.status !== 'declined') return
  const responder = accountDisplayName(await readAccountProfile(after.toUid), after.toName)
  if (after.status === 'accepted') {
    await notify(
      [after.fromUid],
      { title: `${responder || 'Your person'} accepted`, body: "You're linked — your spaces are shared now 💜" },
      { kind: 'system', event: 'link_accepted' }
    )
  } else if (after.status === 'declined') {
    await notify(
      [after.fromUid],
      { title: `${responder || 'They'} declined the link request`, body: 'No changes were made to your space.' },
      { kind: 'system', event: 'link_declined' }
    )
  }
})

// ---- Missed call ----
// Rings time out client-side (45s without an answer) and whichever side
// notices first writes state: 'missed' — so the push fires on the UPDATE,
// not on a server timer. Also covers calls declined before pickup? No:
// declined is a deliberate act, the caller already knows; only 'missed'
// needs to reach the callee who may never have seen the ring.

exports.notifyMissedCall = onDocumentUpdated({ document: 'calls/{callId}', region: 'europe-west1' }, async (event) => {
  const before = event.data?.before.data()
  const after = event.data?.after.data()
  if (!before || !after) return
  if (before.state === 'missed' || after.state !== 'missed' || !after.calleeUid) return
  const callerName = accountDisplayName(await readAccountProfile(after.callerUid), after.callerName || 'your person')

  await notify(
    [after.calleeUid],
    {
      title: `Missed call from ${callerName}`,
      body: after.type === 'video' ? 'Video call · tap to call back' : 'Voice call · tap to call back',
    },
    { kind: 'missed_call', callId: event.params.callId, callType: after.type || 'voice' }
  )
})
