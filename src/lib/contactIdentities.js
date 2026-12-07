import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from './firebase'
import { fetchContactIdentity } from './accountSettings'
import { profileLinks } from './usernames'
import { useAuthStore } from '../stores/useAuthStore'

const MAX_AGE_MS = 5 * 60 * 1000
const pending = new Map()

function contactCanLoad(state, uid) {
  return typeof uid === 'string' && uid && state.user?.uid && uid !== state.user.uid
    && profileLinks(state.profile).some((link) => link.uid === uid)
    && !state.profile?.blocked?.includes(uid)
}

export async function refreshContactIdentity(uid, force = false) {
  const state = useAuthStore.getState()
  if (!contactCanLoad(state, uid)) return
  const viewerUid = state.user.uid
  const key = `${viewerUid}/${uid}`
  const active = pending.get(key)
  // A registry change can arrive while a cold lookup is fetching the previous
  // version. Queue one forced refresh after that request instead of losing it.
  if (active) {
    if (force) active.refresh = true
    return
  }
  const cached = state.contactIdentities[uid]
  if (!force && cached && Date.now() - cached.fetchedAt < MAX_AGE_MS) return

  const request = { refresh: false }
  pending.set(key, request)
  try {
    const identity = await fetchContactIdentity(uid)
    const latest = useAuthStore.getState()
    if (latest.user?.uid === viewerUid && contactCanLoad(latest, uid)) {
      latest.setContactIdentity(uid, { ...identity, fetchedAt: Date.now() })
    }
  } catch {
    // Keep the link's existing name and retry on the next view or refresh.
  } finally {
    pending.delete(key)
    if (request.refresh && useAuthStore.getState().user?.uid === viewerUid) {
      void refreshContactIdentity(uid, true)
    }
  }
}

export function watchContactIdentities(viewerUid) {
  const listeners = new Map()

  const update = (state) => {
    const contacts = state.user?.uid === viewerUid
      ? profileLinks(state.profile).filter((link) => contactCanLoad(state, link?.uid))
      : []
    const uids = new Set(contacts.map((link) => link.uid))
    for (const [uid, stop] of listeners) {
      if (uids.has(uid)) continue
      stop()
      listeners.delete(uid)
    }
    for (const uid of uids) {
      if (listeners.has(uid)) continue
      // The registry is a change signal. Resolve by UID through the callable
      // so accounts with pre-existing stale registry names still display their
      // chosen name and changing a handle never looks up a different person.
      const registry = query(collection(db, 'usernames'), where('uid', '==', uid))
      const stop = onSnapshot(registry, () => refreshContactIdentity(uid, true), () => refreshContactIdentity(uid))
      listeners.set(uid, stop)
    }
  }

  const unsubscribe = useAuthStore.subscribe((state, previous) => {
    if (state.profile !== previous.profile || state.user?.uid !== previous.user?.uid) update(state)
  })
  update(useAuthStore.getState())
  const refreshVisible = () => {
    if (document.visibilityState === 'visible') {
      for (const uid of listeners.keys()) void refreshContactIdentity(uid)
    }
  }
  document.addEventListener('visibilitychange', refreshVisible)

  return () => {
    unsubscribe()
    for (const stop of listeners.values()) stop()
    document.removeEventListener('visibilitychange', refreshVisible)
  }
}
