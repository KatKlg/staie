import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'

// Routes push-notification taps into app navigation. Payloads arrive from the
// Cloud Functions (see functions/index.js) with a `kind` plus ids. A tap can
// fire before Firestore hydration finishes (cold start from the tray), so the
// link waits until dataStatus is 'ready' and is applied exactly once.

let pending = null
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
  pending = normalize(data)
  flushWhenReady()
}

function flushWhenReady() {
  if (!pending) return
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
  const link = pending
  pending = null
  if (!link) return
  const store = useBridgeStore.getState()
  if (link.type === 'space') {
    if (!store.spaces.some((s) => s.id === link.spaceId)) {
      store.goHome()
      return
    }
    // setSpace picks a thread on its own; selectThread after overrides it.
    store.setSpace(link.spaceId)
    if (link.threadId && store.threads.some((t) => t.id === link.threadId)) {
      store.selectThread(link.threadId)
    }
  } else {
    store.goHome()
  }
}
