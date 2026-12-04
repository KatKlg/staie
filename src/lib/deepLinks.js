import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'

// Routes push-notification taps into app navigation (and inline replies into
// the composer). Payloads arrive from the Cloud Functions (see
// functions/index.js) with a `kind` plus ids. A tap can fire before Firestore
// hydration finishes (cold start from the tray), so actions wait until
// dataStatus is 'ready' and are applied exactly once.

let pendingLink = null
let pendingReply = null
let unsubscribe = null

function normalize(data) {
  const roomId = data?.roomId || null
  switch (data?.kind) {
    case 'message':
      if (!data.spaceId) return { type: 'home', roomId }
      return { type: 'space', spaceId: data.spaceId, threadId: data.threadId || null, roomId }
    case 'exchange':
    case 'capsule':
    case 'nudge':
    case 'call':
    case 'missed_call':
      // Asks, capsules, nudges, and calls all surface on Home. A ringing call
      // is picked up by listenIncomingCalls once sync is live.
      return { type: 'home', roomId }
    default:
      return { type: 'home', roomId }
  }
}

export function queueDeepLink(data) {
  pendingLink = normalize(data)
  flushWhenReady()
}

// Inline reply typed into a notification. Only queued when the target room
// still exists — sending into a guessed room is worse than dropping the tap.
export function queueQuickReply(data) {
  pendingReply = {
    spaceId: data.spaceId || null,
    threadId: data.threadId || null,
    text: data.replyText,
    roomId: data.roomId || null,
  }
  flushWhenReady()
}

// A push from one contact's room can arrive while another relationship is
// open. Switch to the contact the notification belongs to before navigating.
async function ensureActiveRoom(roomId) {
  if (!roomId) return
  try {
    const { user, profile } = useAuthStore.getState()
    if (!user?.uid) return
    const { activeContactOf, profileLinks } = await import('./usernames')
    const { coupleIdFor } = await import('./firestoreSync')
    const active = activeContactOf(profile)
    if (active && coupleIdFor(user.uid, active.uid) === roomId) return
    const target = profileLinks(profile).find((l) => coupleIdFor(user.uid, l.uid) === roomId)
    if (!target) return
    const { setActiveContact } = await import('./partnerLink')
    await setActiveContact(target.uid)
    // The retarget re-hydrates the workspace from the other room; give it a
    // beat before navigating.
    await new Promise((r) => setTimeout(r, 2500))
  } catch { /* navigate anyway */ }
}

function flushWhenReady() {
  if (!pendingLink && !pendingReply) return
  const { status, dataStatus } = useAuthStore.getState()
  if (status === 'signed-in' && dataStatus === 'ready') {
    flush()
    return
  }
  if (!unsubscribe) {
    unsubscribe = useAuthStore.subscribe((state) => {
      if (state.status === 'signed-in' && state.dataStatus === 'ready') {
        unsubscribe()
        unsubscribe = null
        flush()
      }
    })
  }
}

async function flush() {
  const link = pendingLink
  const reply = pendingReply
  pendingLink = null
  pendingReply = null
  await ensureActiveRoom(link?.roomId || reply?.roomId)
  const store = useBridgeStore.getState()

  if (link) {
    if (link.type === 'space' && store.spaces.some((s) => s.id === link.spaceId)) {
      store.setSpace(link.spaceId)
      if (link.threadId && store.threads.some((t) => t.id === link.threadId)) {
        store.selectThread(link.threadId)
      }
    } else {
      store.goHome()
    }
  }

  if (reply) {
    // Older turns carry no spaceId (the room lives on the thread), so the
    // push payload can arrive with spaceId ''. Resolve the room through the
    // thread before giving up — dropping a typed reply is the worst outcome.
    const thread = reply.threadId ? store.threads.find((t) => t.id === reply.threadId) : null
    const spaceId = store.spaces.some((s) => s.id === reply.spaceId)
      ? reply.spaceId
      : thread?.spaceId && store.spaces.some((s) => s.id === thread.spaceId)
        ? thread.spaceId
        : null
    if (!spaceId) return
    store.setSpace(spaceId)
    const threadId = store.threads.some((t) => t.id === reply.threadId)
      ? reply.threadId
      : null // addTurn resolves the current thread of the space
    store.addTurn({
      user: store.currentUserId,
      threadId,
      spaceId,
      kind: 'text',
      text: reply.text,
    })
    if (threadId) store.selectThread(threadId)
  }
}
