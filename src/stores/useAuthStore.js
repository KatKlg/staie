import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { auth } from '../lib/firebase'

// status: 'loading' | 'signed-out' | 'demo' | 'signed-in'
// dataStatus: 'idle' | 'loading' | 'ready' — Firestore hydration for signed-in users
// profile: users/{uid}/meta/profile — username + partner link fields (null until loaded)
// incomingLinkRequests / outgoingLinkRequests: live linkRequests docs involving me
export const useAuthStore = create(
  persist(
    (set, get) => ({
      status: 'loading',
      dataStatus: 'idle',
      user: null,
      demoMode: false,
      profile: null,
      contactIdentities: {},
      incomingLinkRequests: [],
      outgoingLinkRequests: [],

      setProfile: (profile) => set((state) => {
        const linkedUids = Array.isArray(profile?.links)
          ? new Set(profile.links.map((link) => link?.uid))
          : new Set([profile?.partnerUid])
        const blockedUids = new Set(Array.isArray(profile?.blocked) ? profile.blocked : [])
        const contactIdentities = Object.fromEntries(
          Object.entries(state.contactIdentities).filter(([uid]) => linkedUids.has(uid) && !blockedUids.has(uid)),
        )
        return { profile, contactIdentities }
      }),
      setContactIdentity: (uid, identity) => set((state) => ({
        contactIdentities: { ...state.contactIdentities, [uid]: identity },
      })),
      setIncomingLinkRequests: (requests) => set({ incomingLinkRequests: requests }),
      setOutgoingLinkRequests: (requests) => set({ outgoingLinkRequests: requests }),

      signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
      signUp: (email, password) => createUserWithEmailAndPassword(auth, email, password),

      enterDemo: async () => {
        // Mark demo first so the auth listener treats the anonymous session
        // as demo (local data, no Firestore sync).
        set({ demoMode: true })
        // Demo data stays local, but the AI pipeline requires a signed-in
        // user: anonymous auth gives the demo a real session with no account.
        try {
          await signInAnonymously(auth)
        } catch (err) {
          console.warn('Anonymous sign-in unavailable, demo AI will use mock data:', err)
        }
        set({ status: 'demo', user: null })
        // Reload so the bridge store rehydrates from the demo persist key.
        location.reload()
      },

      signOut: async () => {
        const { clearGesturePanel } = await import('../hooks/useNativeGesturePanel')
        await clearGesturePanel()
        const uid = get().user?.uid
        const { stopSync } = await import('../lib/firestoreSync')
        stopSync()
        if (get().demoMode) {
          set({ demoMode: false, status: 'signed-out', user: null, dataStatus: 'idle' })
          await firebaseSignOut(auth).catch(() => {})
        } else {
          if (uid) {
            const { teardownPushNotifications } = await import('../lib/pushNotifications')
            await teardownPushNotifications(uid)
          }
          await firebaseSignOut(auth)
        }
        // Reload so the next session (demo or another account) rehydrates cleanly
        // instead of inheriting this session's in-memory data.
        location.reload()
      },
    }),
    {
      name: 'staie-auth',
      partialize: (s) => ({ demoMode: s.demoMode }),
    }
  )
)

onAuthStateChanged(auth, async (user) => {
  // Demo mode's anonymous session exists only so the AI callables accept it.
  // Demo data stays local: no Firestore sync, no push setup.
  if (user?.isAnonymous && useAuthStore.getState().demoMode) {
    useAuthStore.setState({ status: 'demo', user: null, dataStatus: 'idle' })
    return
  }

  if (user) {
    useAuthStore.setState((state) => ({
      status: 'signed-in', user, dataStatus: 'loading',
      ...(state.user?.uid === user.uid ? {} : { profile: null, contactIdentities: {}, incomingLinkRequests: [], outgoingLinkRequests: [] }),
    }))
    try {
      import('../lib/crashReporting').then(({ identifyForCrashReporting }) => identifyForCrashReporting(user.uid)).catch(() => {})
      const identity = import('../lib/usernames').then(async ({ fetchProfile, profileLinks }) => ({
        profile: await fetchProfile(user.uid).catch(() => undefined),
        profileLinks,
      }))
      const [{ profile, profileLinks }, { startSync, stopSync }, { getSelectedContactUid }] = await Promise.all([
        identity,
        import('../lib/firestoreSync'),
        import('../lib/workspaceSelection'),
      ])
      if (auth.currentUser?.uid !== user.uid) return
      if (profile !== undefined) useAuthStore.getState().setProfile(profile || {})
      // Open the selected shared space directly. A linked account with no
      // selection can show the workspace picker without loading a solo room.
      const partnerUid = getSelectedContactUid(user.uid)
      if (profile?.deletionAt || (!partnerUid && profileLinks(profile).length)) {
        stopSync()
      } else {
        await startSync(user.uid, user.email || '', partnerUid)
      }
    } catch (err) {
      console.error('[auth] Firestore sync failed to start', err)
    } finally {
      // Ready even on failure so the app is usable offline / before rules are set.
      if (auth.currentUser?.uid === user.uid && useAuthStore.getState().user?.uid === user.uid) {
        useAuthStore.setState({ dataStatus: 'ready' })
      }
    }
    return
  }

  useAuthStore.setState({
    status: useAuthStore.getState().demoMode ? 'demo' : 'signed-out',
    user: null, dataStatus: 'idle', profile: null, contactIdentities: {}, incomingLinkRequests: [], outgoingLinkRequests: [],
  })
  import('../lib/firestoreSync').then(({ stopSync }) => {
    if (!auth.currentUser) stopSync()
  }).catch((err) => console.error('[auth] Firestore sync failed to stop', err))
})
