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
  switch (data?.kind) {
    case 'message':
      if (!data.spaceId) return { type: 'home' }
      return { type: 'space', spaceId: data.spaceId, threadId: data.threadId || null }
    case 'exchange':
    case 'capsule':
    case 'nudge':
    case 'call':
    case 'missed_call':
      // Asks, capsules, nudges, and calls all surface on Home. A ringing call
      // is picked up by listenIncomingCalls once sync is live.
      return { type: 'home' }
    default:
      return { type: 'home' }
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
  }
  flushWhenReady()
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

function flush() {
  const link = pendingLink
  const reply = pendingReply
  pendingLink = null
  pendingReply = null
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
