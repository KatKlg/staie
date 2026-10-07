const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')
const { getMessaging } = require('firebase-admin/messaging')

initializeApp()
const db = getFirestore()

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
  const snap = await db.doc(`rooms/${roomId}/meta/config`).get()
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
    Object.entries({ ...data, title: notification.title, body: notification.body }).map(([k, v]) => [k, String(v)])
  )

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
  const participants = await participantsOf(roomId)
  const members = await membersOf(roomId)
  const recipients = members.filter((id) => id && id !== turn.user)
  if (recipients.length === 0) return

  const configSnap = await db.doc(`rooms/${roomId}/meta/config`).get()
  const spaces = configSnap.exists ? configSnap.data().spaces || [] : []
  const room = spaces.find((s) => s.id === turn.spaceId)?.name
  const sender = nameOf(participants, turn.user)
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
    { kind: 'message', turnId: event.params.turnId, spaceId: turn.spaceId || '', threadId: turn.threadId || '' }
  )
})

// ---- Exchange: new ask for you / your ask completed ----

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
        { kind: 'capsule', capsuleId: cap.id }
      )
    )
  }

  await Promise.all(jobs)
})
