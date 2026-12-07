const { createHash, randomBytes } = require('node:crypto')
const { FieldValue } = require('firebase-admin/firestore')

const digest = (value) => createHash('sha256').update(value).digest('hex')
const segment = (value) => typeof value === 'string' && value.length > 0 && value.length <= 256 && !value.includes('/')
const lifetimeMs = 7 * 86400000

// Bound storage per notification slot and keep recent tickets available for
// replies in flight or to notifications still showing on another device.
async function issueReplyTicket(db, recipient, message) {
  const { roomId, spaceId, threadId, turnId, senderUid } = message
  if (![roomId, threadId, turnId, senderUid].every(segment)) return null
  const slot = digest(JSON.stringify([recipient, roomId, spaceId]))
  const token = randomBytes(32).toString('base64url')
  const ref = db.doc(`notificationReplySlots/${slot}`)
  await db.runTransaction(async (transaction) => {
    const now = Date.now()
    const previous = (await transaction.get(ref)).data()?.tickets || {}
    const tickets = Object.fromEntries(Object.entries(previous)
      .filter(([, ticket]) => ticket.expiresAt > now)
      .sort(([, a], [, b]) => b.expiresAt - a.expiresAt)
      .slice(0, 7))
    tickets[digest(token)] = { recipient, roomId, threadId, turnId, senderUid, expiresAt: now + lifetimeMs }
    transaction.set(ref, { tickets })
  })
  return `${slot}.${token}`
}

async function sendNotificationReply(db, input, canContact) {
  const match = typeof input?.ticket === 'string' && /^([a-f0-9]{64})\.([A-Za-z0-9_-]{43})$/.exec(input.ticket)
  const delivery = input?.action === 'delivered'
  const text = typeof input?.text === 'string' ? input.text.trim() : ''
  if (!match || (!delivery && (!text || text.length > 10000))) return 400
  const [, slot, token] = match
  const tokenHash = digest(token)
  const ticketRef = db.doc(`notificationReplySlots/${slot}`)

  return db.runTransaction(async (transaction) => {
    const ticket = (await transaction.get(ticketRef)).data()?.tickets?.[tokenHash]
    if (!ticket || ticket.expiresAt < Date.now()) return 403
    const { recipient, senderUid, roomId, turnId, threadId } = ticket
    const roomRef = db.doc(`rooms/${roomId}`)
    const turnRef = roomRef.collection('turns').doc(turnId)
    const threadRef = roomRef.collection('threads').doc(threadId)
    const refs = [
      roomRef, turnRef, threadRef,
      db.doc(`users/${recipient}/meta/profile`),
      db.doc(`users/${senderUid}/meta/profile`),
    ]
    const [room, original, thread, recipientProfile, senderProfile] = (await transaction.getAll(...refs)).map((snap) => snap.data())
    if (!room?.members?.includes(recipient) || !room.members.includes(senderUid)
      || !canContact(recipientProfile, senderUid) || !canContact(senderProfile, recipient)) return 403
    if (original?.user !== senderUid || original.threadId !== threadId || !thread?.spaceId) return 409
    if (delivery) {
      const receiptRef = roomRef.collection('turnReceipts').doc(turnId)
      const receipt = await transaction.get(receiptRef)
      if (!receipt.exists) {
        transaction.create(receiptRef, { recipientUid: recipient, deliveredAt: FieldValue.serverTimestamp() })
      }
      return 200
    }

    // A retry after a timeout acknowledges the same send without duplicating it.
    if (ticket.sent) return 200
    const id = `notification-${tokenHash.slice(0, 32)}`
    const createdAt = new Date().toISOString()
    const offset = Number.isInteger(input.offset) && Math.abs(input.offset) <= 840 ? input.offset : 0
    const localClock = new Date(Date.parse(createdAt) + offset * 60000).toISOString().slice(11, 16)
    const senderTimeZone = typeof input.timeZone === 'string' && input.timeZone.length <= 64 ? input.timeZone : 'UTC'
    transaction.create(roomRef.collection('turns').doc(id), {
      id, user: recipient, threadId, spaceId: thread.spaceId, replyToId: turnId,
      kind: 'text', text, createdAt, time: localClock, dateLabel: 'Today', senderTimeZone, senderUtcOffsetMinutes: offset,
      editType: 'original', versions: [{ id: 1, kind: 'original', text, createdAt: localClock }],
      reactions: {}, comments: [],
    })
    transaction.update(threadRef, { lastDiscussed: 'just now', ...(thread.state === 'resolved' ? { state: 'open' } : {}) })
    transaction.update(ticketRef, { [`tickets.${tokenHash}.sent`]: true })
    return 200
  })
}

module.exports = { issueReplyTicket, sendNotificationReply }
