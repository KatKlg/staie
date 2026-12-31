const { hasCurrentLink } = require('./contactAccess.cjs')
const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require('firebase-functions/v2/firestore')
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https')
const { onSchedule } = require('firebase-functions/v2/scheduler')
const policy = require('./intelligence/policy.cjs')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')
const { getMessaging } = require('firebase-admin/messaging')
const { getAuth } = require('firebase-admin/auth')
const { issueReplyTicket, sendNotificationReply, issueGestureTicket, linkVersion } = require('./notificationReplies.cjs')

const firebaseApp = initializeApp()
const db = getFirestore()

exports.chatLinkPreview = onCall(
  { region: 'europe-west1', timeoutSeconds: 12, maxInstances: 5 },
  async request => {
    const { messagePreview } = await import('./links/preview.mjs')
    return messagePreview({
      db, uid: request.auth?.uid, input: request.data || {},
      fail: code => new HttpsError(code, 'Preview unavailable.'),
    })
  }
)

// Keep the deployed callable names. Legacy arbitrary prompts and payloads
// have no fallback. The policy defaults to disabled even if a key exists.
function scopedCallable(operation) {
  return onCall({ region: 'europe-west1', timeoutSeconds: 30, secrets:policy.secrets }, async (request, response) => {
    const { handle } = await import('./intelligence/service.mjs')
    const { reason } = await import('./intelligence/contracts.mjs')
    try {
      const config=policy.getPolicy()
      const scoped=operation==='perspective' && response?.signal ? {...config,signal:response.signal}:config
      return await handle(db, scoped, operation, request.auth?.uid, request.data)
    } catch (error) {
      const code = reason(error)
      const status = ['invalid-argument','permission-denied','unauthenticated'].includes(code) ? code
        : code === 'stale' ? 'failed-precondition' : 'unavailable'
      throw new HttpsError(status, 'Assistance unavailable.', { reason: code })
    }
  })
}
exports.commitAuthoredRevision = scopedCallable('revision')
const learning = require('./intelligence/knowledge/functions.cjs')(db,policy)
const initiative = require('./intelligence/initiative/functions.cjs')(db,policy)
Object.assign(exports, learning.handlers, initiative.handlers,
  require('./intelligence/risk/functions.cjs')(db,policy,async ()=>{
    const config=policy.getPolicy()
    await Promise.all([learning.recover(),initiative.recover(),
      config.engine && import('./intelligence/experiences/engine/generation.mjs').then(mod=>mod.jobs(db,config)),
      config.engine && config.genericCatalog?.approved && import('./intelligence/experiences/engine/library.mjs').then(mod=>mod.replenish(db,config))
        .catch(()=>config.observe?.({lane:'catalog',reason:'unavailable'})),
      config.engine && import('./intelligence/experiences/engine/hosting.mjs').then(mod=>mod.recoverHosts(db,config)),
      config.engine && import('./intelligence/experiences/engine/schedule.mjs').then(mod=>mod.recover(db,config))])
  }))
// MARK: - Event-driven play, with a bounded recovery path for delayed stages.
exports.adaptivePlay = onDocumentCreated({secrets:policy.secrets,document:'playHostJobs/{id}',region:'europe-west1',maxInstances:3},async event=>{
  const config=policy.getPolicy()
  if (config.engine && event.data) {
    const {hostEvent}=await import('./intelligence/experiences/engine/hosting.mjs')
    await hostEvent(db,config,event.data.ref)
  }
})
exports.manageInitiative = scopedCallable('initiative')
exports.privateSupport = scopedCallable('support')
exports.assessDraft = scopedCallable('draftRisk')
exports.intelligenceControls = scopedCallable('controls')
exports.privatePerspective = scopedCallable('perspective')
exports.manageKnowledge = scopedCallable('knowledge')
exports.assistancePresentation = scopedCallable('presentation')
exports.communicationOpportunity = scopedCallable('chat')
exports.experienceAction = scopedCallable('experienceAction')
exports.playExperience = scopedCallable('play')
exports.experiencePresentation = scopedCallable('experiencePresentation')
exports.callAgent = scopedCallable('activity')
exports.transcribeAudio = scopedCallable('transcription')
exports.voiceCommitted = onDocumentCreated({secrets:policy.secrets,document:'sourceRevisions/{eventId}',region:'europe-west1'},async event=>{
  const source = event.data?.data()
  if (!source?.processorRevision) return
  const {completeVoice} = await import('./intelligence/service.mjs')
  return completeVoice(db,policy.getPolicy(),source)
})
exports.invalidateIntelligence = onDocumentWritten({
  document: 'users/{uid}/meta/profile', region: 'europe-west1', retry: true,
}, async event => {
  const { invalidateProfile } = await import('./intelligence/auth/access.mjs')
  await invalidateProfile(db, event.params.uid, event.data.before.data(), event.data.after.data())
})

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

async function notify(uids, notification, data, knownSenderProfile, sourceEventId) {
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
    const canSeeSender = data?.kind === 'message' && validAvatarUid(sender) && hasCurrentLink(profile, sender)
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
        const ticket = await issueReplyTicket(db, recipient, data, sourceEventId)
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
        const recipients = pair.canSeeSender && hasCurrentLink(senderProfile, pair.uid) ? withPhoto : withoutPhoto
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
    senderProfile, turn.authority?.eventId,
  )
})

// ---- Exchange: new ask for you / your ask completed ----

exports.replyToNotification = onRequest({ region: 'europe-west1' }, async (request, response) => {
  if (request.method !== 'POST') return response.sendStatus(405)
  try {
    return response.sendStatus(await sendNotificationReply(db, request.body, hasCurrentLink))
  } catch (error) {
    console.error('Notification reply could not be saved', error.code)
    return response.sendStatus(503)
  }
})

async function notifyExchangeActivity(roomId, previous, current) {
  const before = previous?.exchanges || []
  const after = current?.exchanges || []
  if (!after.length) return
  const { exchangeEvent } = await import('./activityEvents.mjs')
  const participants = await participantsOf(roomId)
  const beforeById = new Map(before.map(exchange => [exchange.id, exchange]))
  const jobs = []
  for (const exchange of after) {
    const previousExchange = beforeById.get(exchange.id)
    if (previousExchange?.status === exchange.status && previousExchange?.revision === exchange.revision) continue
    const item = exchangeEvent(exchange, participants)
    if (!item) continue
    jobs.push(notify([item.to], { title: item.title, body: item.body }, {
      kind: 'exchange', roomId, exchangeId: exchange.id, senderUid: item.from,
    }))
  }
  await Promise.all(jobs)
}
const notifyExchangeDocument = { document: 'rooms/{roomId}/meta/exchange', region: 'europe-west1' }
exports.notifyExchange = onDocumentUpdated(notifyExchangeDocument, (event) =>
  notifyExchangeActivity(event.params.roomId, event.data?.before.data(), event.data?.after.data()))
exports.notifyExchangeCreated = onDocumentCreated(notifyExchangeDocument, (event) =>
  notifyExchangeActivity(event.params.roomId, undefined, event.data?.data()))

// ---- Time capsule sealed for you ----

async function notifyCapsuleActivity(roomId, previous, current) {
  const before = previous?.capsules || []
  const after = current?.capsules || []
  if (after.length === 0) return

  const participants = await participantsOf(roomId)
  const beforeIds = new Set(before.map((c) => c.id))
  const jobs = []

  for (const cap of after) {
    if (beforeIds.has(cap.id) || !participants.some((person) => person.id === cap.toId)
      || !participants.some((person) => person.id === cap.fromId)) continue
    jobs.push(
      notify(
        [cap.toId],
        {
          title: `${nameOf(participants, cap.fromId)} sealed a time capsule for you 🔒`,
          body: cap.unlockType === 'ask' ? 'It opens when you complete the ask.' : 'It opens when the time comes.',
        },
        { kind: 'capsule', capsuleId: cap.id, roomId, senderUid: cap.fromId }
      )
    )
  }

  await Promise.all(jobs)
}
const notifyCapsuleDocument = { document: 'rooms/{roomId}/meta/capsules', region: 'europe-west1' }
exports.notifyCapsule = onDocumentUpdated(notifyCapsuleDocument, (event) =>
  notifyCapsuleActivity(event.params.roomId, event.data?.before.data(), event.data?.after.data()))
exports.notifyCapsuleCreated = onDocumentCreated(notifyCapsuleDocument, (event) =>
  notifyCapsuleActivity(event.params.roomId, undefined, event.data?.data()))

// ---- Nudge (wave / hug / thinking of you / miss you) ----
// Nudges live in rooms/{roomId}/meta/play alongside the daily deck; a new id
// in the array is a new nudge. The client caps the list at 10, so detection
// is by id, not by length.

async function notifyNudgeActivity(roomId, previous, current) {
  const before = previous?.nudges || []
  const after = current?.nudges || []

  const participants = await participantsOf(roomId)
  const jobs = []
  const { gestureOf } = await import('./gestures.mjs')

  if (after.length > 0) {
    const beforeIds = new Set(before.map((n) => n.id))
    for (const nudge of after) {
      if (beforeIds.has(nudge.id) || !participants.some((person) => person.id === nudge.to)
          || !participants.some((person) => person.id === nudge.from)) continue
      const gesture = gestureOf(nudge.type)
      jobs.push(
        notify(
          [nudge.to],
          {
            title: `${gesture?.emoji || '👋'} ${nameOf(participants, nudge.from)} ${gesture?.received || 'sent you a gesture'}`,
            body: 'Tap to send one back',
          },
          { kind: 'nudge', roomId, senderUid: nudge.from, activitySection: 'nudges', activityId: nudge.id, activityEventId: nudge.id,
            gestureType: gesture?.type || '', gestureAt: nudge.createdAt || '' }
        )
      )
    }
  }

  const { playEvents } = await import('./activityEvents.mjs')
  const beforeEvents = playEvents(previous, participants)
  const beforeIds = new Set(beforeEvents.map((item) => item.id))
  for (const item of playEvents(current, participants)) {
    if (beforeIds.has(item.id)) continue
    jobs.push(notify([item.to], { title: item.title, body: item.body }, {
      kind: 'nudge', roomId, senderUid: item.from, activityEventId: item.id,
      activitySection: item.section, ...(item.targetId ? { activityId: item.targetId } : {}),
    }))
  }

  await Promise.all(jobs)
}
const notifyNudgeDocument = { document: 'rooms/{roomId}/meta/play', region: 'europe-west1' }
exports.notifyNudge = onDocumentUpdated(notifyNudgeDocument, (event) =>
  notifyNudgeActivity(event.params.roomId, event.data?.before.data(), event.data?.after.data()))
exports.notifyNudgeCreated = onDocumentCreated(notifyNudgeDocument, (event) =>
  notifyNudgeActivity(event.params.roomId, undefined, event.data?.data()))

// ---- Linked contact avatar ----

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
  if (!hasCurrentLink(ownerSnap.data(), contactUid) || !hasCurrentLink(contact, uid)) {
    return { photoURL: null }
  }

  return {
    displayName: accountDisplayName(contact),
    ...(request.data?.gesturePanel === true && {
      gestureTicket: await issueGestureTicket(db, uid, contactUid, linkVersion(ownerSnap.data(), contactUid)),
    }),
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
