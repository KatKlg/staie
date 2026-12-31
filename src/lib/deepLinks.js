import { doc, runTransaction } from 'firebase/firestore'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import { db } from './firebase'
import { coupleIdFor, ensureSyncTarget } from './firestoreSync'
import { messageClockData } from './messageReceipts'
import { profileLinks } from './usernames'
import { getSelectedContactUid, selectWorkspace } from './workspaceSelection'

const pending = []
let processing = false
let stopWaiting = null

export function navigateActivity(link) {
  const store = useBridgeStore.getState()
  if (link.type === 'space') {
    const turn = store.turns.find((entry) => String(entry.id) === String(link.turnId))
    const thread = store.threads.find((entry) => entry.id === (turn?.threadId || link.threadId))
    const spaceId = thread?.spaceId || link.spaceId
    if (!spaceId || !store.spaces.some((space) => space.id === spaceId)) return
    if (turn && thread) {
      store.jumpToTurn(turn.id)
    } else {
      store.setSpace(spaceId)
      store.setView('talk')
      if (thread) store.selectThread(thread.id)
    }
  } else if (link.type === 'feed') {
    store.openHomeActivity({ section: 'feed', id: link.id })
  } else if (link.section) {
    store.openHomeActivity({ section: link.section, id: link.id || null })
  } else {
    store.goHome()
  }
}

function activityLink(data) {
  switch (data.kind) {
    case 'initiative':
      return data.play?{type:'home',section:'silly',id:data.play}:{type:'home',section:'plans',id:data.reference}
    case 'message':
      return { type: 'space', spaceId: data.spaceId, threadId: data.threadId, turnId: data.turnId }
    case 'exchange':
      return { type: 'home', section: 'exchange', id: data.exchangeId }
    case 'capsule':
      return { type: 'home', section: 'capsule', id: data.capsuleId }
    case 'nudge':
      return { type: 'home', section: data.activitySection || 'nudges', id: data.activityId }
    case 'missed_call':
      return { type: 'feed', id: `missed-${data.callId}` }
    case 'system':
      return { type: 'home', section: 'links', id: data.requestId }
    default:
      return { type: 'home' }
  }
}

export function queueDeepLink(data) {
  if (!data?.kind) return
  pending.push(data)
  processActions()
}

export function queueQuickReply(data) {
  const replyText = data.replyText?.trim()
  if (!replyText || !data.roomId || !data.threadId) return
  queueDeepLink({ ...data, action: 'reply', replyText, replyId: encodeURIComponent(data.actionId || crypto.randomUUID()) })
}

function authenticatedWorkspace() {
  const state = useAuthStore.getState()
  return state.status === 'signed-in' && state.dataStatus === 'ready' && state.profile !== null ? state : null
}

async function processActions() {
  if (processing || !pending.length) return
  if (!authenticatedWorkspace()) {
    if (!stopWaiting) stopWaiting = useAuthStore.subscribe(processActions)
    return
  }
  stopWaiting?.()
  stopWaiting = null
  processing = true
  try {
    let identity
    while (pending.length && (identity = authenticatedWorkspace())) {
      const data = pending.shift()
      try {
        await applyAction(data, identity)
      } catch (error) {
        console.warn('[push] notification action failed', error.code || error.message)
        if (data.action === 'reply') {
          useBridgeStore.setState({ notificationError: 'The notification reply couldn’t be sent.' })
        }
      }
    }
  } finally {
    processing = false
    if (pending.length) processActions()
  }
}

async function applyAction(data, { user, profile }) {
  const uid = user.uid
  if (data.recipientUid && data.recipientUid !== uid) return
  if (data.kind==='initiative') {
    const {openNotice}=await import('./intelligence/initiative')
    const verified=await openNotice(uid,data.reference)
    if (!verified || useAuthStore.getState().user?.uid!==uid) return
    data={kind:'initiative',reference:data.reference,play:verified.play,roomId:coupleIdFor(uid,verified.contactUid)}
  }
  if (data.roomId) {
    const contact = profileLinks(profile).find((link) =>
      coupleIdFor(uid, link.uid) === data.roomId && !profile.blocked?.includes(link.uid))
    if (!contact) return
    if (data.action === 'reply') await sendLegacyReply(data, uid, contact.uid)
    if (useAuthStore.getState().user?.uid !== uid) return
    if (getSelectedContactUid(uid) !== contact.uid) selectWorkspace(uid, contact.uid)
    await ensureSyncTarget(uid, user.email || '', contact.uid)
    if (useAuthStore.getState().user?.uid !== uid || getSelectedContactUid(uid) !== contact.uid) return
  }
  navigateActivity(activityLink(data))
}

// Older Android notifications still hand the typed text to the WebView.
// Write against the original room and thread, independent of navigation.
async function sendLegacyReply(data, uid, contactUid) {
  const room = doc(db, 'rooms', data.roomId)
  const id = `notification-${data.replyId}`
  const reply = doc(room, 'turns', id)
  const thread = doc(room, 'threads', data.threadId)
  const original = data.turnId ? doc(room, 'turns', data.turnId) : null
  await runTransaction(db, async (transaction) => {
    if ((await transaction.get(reply)).exists()) return
    const threadData = (await transaction.get(thread)).data()
    const originalData = original && (await transaction.get(original)).data()
    if (!threadData?.spaceId || (original && (originalData?.threadId !== data.threadId || originalData.user !== contactUid))) {
      throw new Error('The original conversation is unavailable')
    }
    const createdAt = new Date().toISOString()
    const time = new Date(createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const text = data.replyText
    transaction.set(reply, {
      id, user: uid, threadId: data.threadId, spaceId: threadData.spaceId,
      ...(original ? { replyToId: data.turnId } : {}),
      kind: 'text', text, createdAt, time, dateLabel: 'Today', ...messageClockData(createdAt),
      editType: 'original', versions: [{ id: 1, kind: 'original', text, createdAt: time }],
      reactions: {}, comments: [],
    })
    transaction.update(thread, { lastDiscussed: 'just now', ...(threadData.state === 'resolved' ? { state: 'open' } : {}) })
  })
}
