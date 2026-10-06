const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')
const { getMessaging } = require('firebase-admin/messaging')

initializeApp()
const db = getFirestore()

// Must match PUSH_CHANNELS in src/lib/pushNotifications.js — one channel per
// type so users can tune sound/vibration per type in system settings.
const CHANNEL_IDS = {
  message: 'staie_messages',
  exchange: 'staie_exchange',
  capsule: 'staie_capsules',
}

// Notifications fan out from the author's own tree: config.participants holds
// the linked accounts (real uids). Demo ids ('kat', 'alex') simply have no
// push doc, so nothing sends.

async function participantsOf(uid) {
  const snap = await db.doc(`users/${uid}/meta/config`).get()
  return snap.exists ? snap.data().participants || [] : []
}

function nameOf(participants, id) {
  return participants.find((p) => p.id === id)?.name || 'Your person'
}

async function notify(uids, notification, data) {
  const pairs = [] // { uid, token }
  for (const uid of uids) {
    if (!uid) continue
    const snap = await db.doc(`users/${uid}/meta/push`).get()
    const tokens = snap.exists ? snap.data().tokens || [] : []
    for (const token of tokens) pairs.push({ uid, token })
  }
  if (pairs.length === 0) return

  const stringData = Object.fromEntries(
    Object.entries(data || {}).map(([k, v]) => [k, String(v)])
  )

  const res = await getMessaging().sendEachForMulticast({
    tokens: pairs.map((p) => p.token),
    notification,
    data: stringData,
    android: {
      priority: 'high',
      notification: {
        channelId: CHANNEL_IDS[stringData.kind] || CHANNEL_IDS.message,
        icon: 'ic_notification',
        color: '#9a7ef4',
      },
    },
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

exports.notifyNewMessage = onDocumentCreated({ document: 'users/{uid}/turns/{turnId}', region: 'europe-west1' }, async (event) => {
  const turn = event.data?.data()
  if (!turn) return
  const configSnap = await db.doc(`users/${event.params.uid}/meta/config`).get()
  const config = configSnap.exists ? configSnap.data() : {}
  const participants = config.participants || []
  const recipients = participants.filter((p) => p.id && p.id !== turn.user).map((p) => p.id)
  if (recipients.length === 0) return

  const room = (config.spaces || []).find((s) => s.id === turn.spaceId)?.name
  const sender = nameOf(participants, turn.user)
  const body = turn.text
    ? turn.text.slice(0, 120)
    : turn.mediaType === 'image'
      ? '📷 Photo'
      : turn.mediaType === 'audio'
        ? '🎤 Voice message'
        : 'Sent you something'

  await notify(
    recipients,
    { title: room ? `${sender} · ${room}` : sender, body },
    { kind: 'message', turnId: event.params.turnId, spaceId: turn.spaceId || '', threadId: turn.threadId || '' }
  )
})

// ---- Exchange: new ask for you / your ask completed ----

exports.notifyExchange = onDocumentUpdated({ document: 'users/{uid}/meta/exchange', region: 'europe-west1' }, async (event) => {
  const before = event.data?.before.data()?.exchanges || []
  const after = event.data?.after.data()?.exchanges || []
  if (after.length === 0) return

  const participants = await participantsOf(event.params.uid)
  const beforeById = new Map(before.map((e) => [e.id, e]))
  const jobs = []

  for (const ex of after) {
    const prev = beforeById.get(ex.id)
    if (!prev && ex.status === 'pending') {
      jobs.push(
        notify(
          [ex.toId],
          { title: `${nameOf(participants, ex.fromId)} asked you something`, body: (ex.content || '').slice(0, 120) },
          { kind: 'exchange', exchangeId: ex.id }
        )
      )
    } else if (prev && prev.status !== 'completed' && ex.status === 'completed') {
      jobs.push(
        notify(
          [ex.fromId],
          { title: `${nameOf(participants, ex.toId)} did it ✨`, body: (ex.content || '').slice(0, 120) },
          { kind: 'exchange', exchangeId: ex.id }
        )
      )
    }
  }

  await Promise.all(jobs)
})

// ---- Time capsule sealed for you ----

exports.notifyCapsule = onDocumentUpdated({ document: 'users/{uid}/meta/capsules', region: 'europe-west1' }, async (event) => {
  const before = event.data?.before.data()?.capsules || []
  const after = event.data?.after.data()?.capsules || []
  if (after.length === 0) return

  const participants = await participantsOf(event.params.uid)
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
        { kind: 'capsule', capsuleId: cap.id }
      )
    )
  }

  await Promise.all(jobs)
})
