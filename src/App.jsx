import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useNativeGesturePanel } from './hooks/useNativeGesturePanel'
import { useBridgeStore } from './stores/useBridgeStore'
import { linkedContacts } from './lib/usernames'
import { getSelectedContactUid, selectWorkspace } from './lib/workspaceSelection'
import { useAuthStore } from './stores/useAuthStore'
import { applyTheme, getResolvedTheme } from './lib/theme'
import { keepTabVisible } from './lib/keepTabVisible'
import { showStartup } from './lib/startup'
import HomeSpace from './components/HomeSpace'
import PersonAvatar from './components/PersonAvatar'
import LoginScreen from './components/LoginScreen'
import UsernameGate from './components/UsernameGate'
import CallOverlay from './components/CallOverlay'
import IncomingCallOverlay from './components/IncomingCallOverlay'
import NotificationBell from './components/NotificationBell'
import ActivitySymbol from './components/ActivitySymbol'
import { unreadBySpace } from './lib/notifFeed'
import PerspectiveHost from './components/perspective/PerspectiveHost'
import { linkVersion } from '../functions/assistance/contract.mjs'
import RoomSwipe from './components/RoomSwipe'

import { watchAssistance } from './lib/communicationAssistance'
const Authorization=lazy(()=>import('./components/intelligence/Authorization'))
const TalkSpace = lazy(() => import('./components/TalkSpace'))
const PhotosSpace = lazy(() => import('./components/PhotosSpace'))
const PeopleDrawer = lazy(() => import('./components/PeopleDrawer'))
const SettingsPanel = lazy(() => import('./components/SettingsPanel'))
const IncomingShare = lazy(() => import('./components/sharing/IncomingShare'))

export default function App() {
  const { activeSpace, peopleOpen, closePeople, settingsOpen, closeSettings, theme, setTheme, ensureWeeklyAllowance } = useBridgeStore()
  const authStatus = useAuthStore((s) => s.status)
  const dataStatus = useAuthStore((s) => s.dataStatus)
  const authUser = useAuthStore((s) => s.user)
  const authUid = authUser?.uid
  const profile = useAuthStore((s) => s.profile)
  const contactIdentities = useAuthStore((s) => s.contactIdentities)
  const deletionAt = profile?.deletionAt
  const deletionPending = Boolean(deletionAt)

  // The open workspace is an EXPLICIT, device-local choice — never a profile
  // fallback. No selection means the contact picker, not someone else's room.
  const [, setWorkspaceVersion] = useState(0)
  const selectedUid = getSelectedContactUid(authUid)
  const links = linkedContacts(profile, contactIdentities)
  const activeContact = links.find((l) => l.uid === selectedUid) || null
  const partnerUid = activeContact?.uid || null
  const partnerName = activeContact?.name || null
  const link=linkVersion(profile,partnerUid)
  const owner={uid:authUid,contactUid:partnerUid,version:link}
  const linkId=JSON.stringify([authUid,partnerUid,link])
  const [authority,setAuthority]=useState(null)
  const [request,setRequest]=useState(null)
  const [dismissed,dismiss]=useState(null)
  const [notice,setNotice]=useState('')
  const view=authority?.id===linkId?authority.view:null
  useEffect(()=>{
    if(!authUid || !partnerUid || authStatus!=='signed-in' || dataStatus!=='ready' || !link || link==='legacy')return
    const reset=()=>setAuthority(null)
    return watchAssistance({uid:authUid,contactUid:partnerUid,version:link},v=>
      setAuthority(v?.onboarding==='adr029-v1'?{id:linkId,view:v}:null),reset)
  },[authUid,partnerUid,link,linkId,authStatus,dataStatus])
  useEffect(()=>{
    if(!notice)return
    const id=setTimeout(()=>setNotice(''),4500)
    return ()=>clearTimeout(id)
  },[notice])
  useNativeGesturePanel(partnerUid)
  const needsWorkspacePick = authStatus === 'signed-in' && dataStatus === 'ready'
    && profile !== null && links.length > 0 && !partnerUid

  // Weekly Exchange token allowance for all participants. Must run AFTER
  // Firestore hydration for signed-in users — running at mount races the
  // sync and the top-up gets overwritten by the stale remote state (which
  // was why the diamonds never refreshed). Demo rehydrates synchronously,
  // so it can run immediately. The interval catches week boundaries while
  // the app stays open.
  useEffect(() => {
    if (authStatus === 'demo') {
      ensureWeeklyAllowance()
      return
    }
    if (authStatus !== 'signed-in' || dataStatus !== 'ready' || deletionPending || needsWorkspacePick) return
    ensureWeeklyAllowance()
    const hourly = setInterval(() => {
      ensureWeeklyAllowance()
      import('./lib/quests').then((m) => m.ensureWeeklyQuests())
      import('./lib/weeklyDigest').then((m) => m.ensureWeeklyDigest())
    }, 60 * 60 * 1000)
    import('./lib/quests').then((m) => m.ensureWeeklyQuests())
    import('./lib/weeklyDigest').then((m) => m.ensureWeeklyDigest())
    return () => clearInterval(hourly)
  }, [authStatus, dataStatus, deletionPending, needsWorkspacePick, ensureWeeklyAllowance])

  const identityReady = profile !== null || dataStatus === 'ready'
  useEffect(() => {
    if (authStatus !== 'signed-in' || !authUid || !identityReady || deletionPending) return
    let cancelled = false
    let unsubs = []
    const startListeners = async () => {
      const [links, calls, reminders, push] = await Promise.all([
        import('./lib/partnerLink'), import('./lib/calls'), import('./lib/reminders'), import('./lib/pushNotifications'),
      ])
      if (cancelled) return
      unsubs = [
        links.listenProfile(authUid),
        links.listenIncomingLinkRequests(authUid, {
          onChange: (requests) => useAuthStore.getState().setIncomingLinkRequests(requests),
        }),
        links.listenOutgoingLinkRequests(authUid, {
          onChange: (requests) => useAuthStore.getState().setOutgoingLinkRequests(requests),
        }),
        calls.listenIncomingCalls(authUid),
        calls.listenMissedCalls(authUid),
        reminders.setupReminders(),
      ]
      void push.setupPushNotifications(authUid)

      const current = useAuthStore.getState().profile
      if (current?.partnerUid && !Array.isArray(current.links)) {
        const { migrateProfileLinks } = await import('./lib/usernames')
        if (!cancelled) await migrateProfileLinks(authUid, current)
      }
    }
    startListeners().catch((err) => console.error('[app] identity listeners failed to start', err))
    return () => {
      cancelled = true
      for (const unsub of unsubs) unsub()
    }
  }, [authStatus, authUid, identityReady, deletionPending])

  useEffect(() => {
    if (!authUid || !deletionAt || !(new Date(deletionAt).getTime() <= Date.now())) return
    import('./lib/accountSettings')
      .then(({ purgeAccountNow }) => {
        const { user, profile } = useAuthStore.getState()
        if (user?.uid === authUid && profile?.deletionAt === deletionAt) return purgeAccountNow()
      })
      .catch(() => {})
      .then(() => {
        const state = useAuthStore.getState()
        if (state.user?.uid === authUid && state.profile?.deletionAt === deletionAt) return state.signOut()
      })
      .catch(() => {})
  }, [authUid, deletionAt])

  // Move the sync target between the solo tree and the shared couple room as
  // the partner link resolves or changes (link/unlink). No-op when unchanged.
  useEffect(() => {
    if (authStatus !== 'signed-in' || dataStatus !== 'ready' || !authUid || profile === null || deletionPending || needsWorkspacePick) return
    import('./lib/firestoreSync')
      .then(({ ensureSyncTarget }) => ensureSyncTarget(authUid, authUser?.email || '', partnerUid))
      .catch((err) => console.error('[app] sync retarget failed', err))
  }, [authStatus, dataStatus, authUid, authUser?.email, partnerUid, profile === null, deletionPending, needsWorkspacePick])

  useEffect(() => {
    if (authStatus !== 'signed-in' || dataStatus !== 'ready' || !authUid || profile === null || deletionPending || needsWorkspacePick) return
    import('./lib/firestoreSync')
      .then(({ repairParticipants }) => repairParticipants(authUid))
      .catch((err) => console.error('[app] participant repair failed', err))
  }, [authStatus, dataStatus, authUid, partnerUid, partnerName, profile?.displayName, profile?.username, profile === null, deletionPending, needsWorkspacePick])

  // staie ships dark-only for now (brand theme); light theme CSS is kept for later.
  useEffect(() => {
    if (theme !== 'dark') {
      setTheme('dark')
    } else {
      applyTheme('dark')
    }
  }, [])

  const loading = authStatus === 'loading' || (authStatus === 'signed-in' && dataStatus !== 'ready')
  useLayoutEffect(() => showStartup(loading), [loading])

  if (loading) return null

  if (authStatus === 'signed-out') {
    return <LoginScreen />
  }

  // Account is inside its 15-day deletion grace: reactivate or leave.
  if (deletionPending) {
    return <DeletionGate />
  }

  // Messenger rule: a conversation opens only by an explicit tap.
  if (needsWorkspacePick) {
    return (
      <WorkspacePicker
        onPick={async (contactUid) => {
          selectWorkspace(authUid, contactUid)
          const { setActiveContact } = await import('./lib/partnerLink')
          await setActiveContact(contactUid).catch(() => {})
          setWorkspaceVersion((v) => v + 1)
        }}
      />
    )
  }

  // Post-signup gate: signed-in accounts claim a username before the app
  // unlocks. `profile === null` means it hasn't loaded yet — render the app
  // behind and the gate drops in as soon as we know there is no username.
  if (authStatus === 'signed-in' && profile && !profile.username) {
    return <UsernameGate />
  }

  return (
    <div className="h-full w-full overflow-hidden flex flex-col">

      <PerspectiveHost owner={owner} partner={partnerName}>
      <RoomSwipe header={<TopBar />}>
        <Suspense fallback={null}>
          {activeSpace === 'photos' ? (
            <PhotosSpace />
          ) : activeSpace === 'home' ? (
            <HomeSpace activeContact={activeContact} />
          ) : (
            <SpaceView />
          )}
        </Suspense>
      </RoomSwipe>
      </PerspectiveHost>

      <Suspense fallback={null}>
        {peopleOpen && <PeopleDrawer onClose={closePeople} />}
        {settingsOpen && <SettingsPanel onClose={closeSettings} onIntelligence={view?()=>setRequest(view.generation):null}/>}
        {view && (request===view.generation || (!view.reviewed && dismissed!==view.generation)) &&
          <Authorization key={view.generation} settings={view} owner={owner} partner={partnerName} close={message=>{
            dismiss(view.generation)
            setRequest(null)
            if(message)setNotice(message)
          }}/>}
        {notice && <p role="status" className="fixed top-12 left-4 right-4 z-[110] glass-card p-4 text-center text-sm">{notice}</p>}
      </Suspense>
      {Capacitor.isPluginAvailable('IncomingShare') && (
        <Suspense fallback={null}>
          <IncomingShare key={JSON.stringify([authUid, partnerUid])} contact={activeContact} demo={authStatus === 'demo'} />
        </Suspense>
      )}
      <CallOverlay />
      <IncomingCallOverlay />
    </div>
  )
}

function WorkspacePicker({ onPick }) {
  const profile = useAuthStore((s) => s.profile)
  const contactIdentities = useAuthStore((s) => s.contactIdentities)
  const links = linkedContacts(profile, contactIdentities)
  return (
    <div className="h-full w-full flex items-center justify-center px-4">
      <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] app-shadow-xl p-6 panel-scale">
        <h1 className="font-display text-xl app-text-primary mb-1 text-center">Your people</h1>
        <p className="text-[13px] app-text-secondary mb-5 text-center">Open a shared space.</p>
        <div className="space-y-2">
          {links.map((contact) => (
            <button
              key={contact.uid}
              onClick={() => onPick(contact.uid)}
              className="w-full flex items-center gap-3 rounded-[var(--radius)] border border-[var(--border)] app-surface-secondary p-3.5 hover:ring-1 hover:ring-[var(--accent)] transition-all press-scale"
            >
              <PersonAvatar uid={contact.uid} name={contact.name} className="w-11 h-11 app-accent-bg text-lg font-semibold" />
              <span className="min-w-0 text-left">
                <span className="block text-[15px] font-medium app-text-primary truncate">{contact.name}</span>
                <span className="block text-[11px] app-text-secondary truncate">@{contact.username}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function DeletionGate() {
  const profile = useAuthStore((s) => s.profile)
  const signOut = useAuthStore((s) => s.signOut)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const deadline = profile?.deletionAt
    ? new Date(profile.deletionAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : ''

  const reactivate = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { reactivateAccount } = await import('./lib/accountSettings')
      await reactivateAccount()
      useAuthStore.getState().setProfile({
        ...(useAuthStore.getState().profile || {}),
        deletionScheduledAt: null,
        deletionAt: null,
      })
    } catch (err) {
      setError(err?.message || 'Could not reactivate right now.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="h-full w-full flex items-center justify-center px-4">
      <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] app-shadow-xl p-6 text-center panel-scale">
        <div className="text-3xl mb-3">⏳</div>
        <h1 className="font-display text-xl app-text-primary mb-2">Account scheduled for deletion</h1>
        <p className="text-[13px] app-text-secondary mb-5">
          Your account and everything in it will be deleted on <span className="font-medium app-text-primary">{deadline}</span>. Sign back in before then to keep it.
        </p>
        {error && <p className="text-[12px] text-rose-500 mb-3">{error}</p>}
        <button
          onClick={reactivate}
          disabled={busy}
          className="w-full px-4 py-2.5 rounded-full app-accent-bg text-[13px] font-medium app-shadow press-scale disabled:opacity-50 mb-2"
        >
          Keep my account
        </button>
        <button
          onClick={() => signOut()}
          className="w-full px-4 py-2.5 rounded-full app-surface-secondary border border-[var(--border)] app-text-secondary text-[13px] font-medium hover:app-text-primary transition-all press-scale"
        >
          Sign out
        </button>
      </div>
    </div>
  )
}

function TopBar() {
  const { activeSpace, spaces, currentUserId, goHome, setSpace, theme, turns, threads, notifState } = useBridgeStore()
  const roomStrip = useRef(null)
  const activeSpaceObj = spaces.find((s) => s.id === activeSpace)
  const activeLabel = activeSpace === 'home' ? 'Home' : (activeSpaceObj?.name || '')
  const spaceUnread = unreadBySpace({ turns, threads, spaces, currentUserId, notifState })

  useLayoutEffect(() => {
    const strip = roomStrip.current
    keepTabVisible(strip, strip?.querySelector('[aria-current="page"]'))
  }, [activeSpace, spaces])

  return (
    <header className="flex-shrink-0 z-30 px-3 sm:px-5 pt-2.5 sm:pt-3 pb-2">
      <div className="flex items-start sm:items-center gap-2 sm:gap-4">
        {/* Left: wordmark */}
        <button
          onClick={goHome}
          className="h-7 sm:h-8 w-auto max-w-[100px] sm:max-w-[120px] flex-shrink-0 press-scale mt-2 sm:mt-0"
          title="Home"
        >
          <img
            src={getResolvedTheme(theme) === 'dark' ? `${import.meta.env.BASE_URL}staie-wordmark.png` : `${import.meta.env.BASE_URL}staie-wordmark-purple.png`}
            alt="staie"
            className="h-full w-auto object-contain"
          />
        </button>

        {/* Center: room toggles in a glass bubble with active label */}
        <nav aria-label="Rooms" className="flex-1 min-w-0 flex flex-col items-center">
          <div ref={roomStrip} className="relative glass-card rounded-full px-1.5 sm:px-3 py-1.5 flex touch-pan-y items-center sm:gap-1 overflow-x-auto app-scrollbar max-w-full">
            <RoomToggle
              active={activeSpace === 'home'}
              onClick={() => goHome()}
              icon="home"
              label="Home"
            />
            <div className="w-px h-4 bg-[var(--border)] mx-1 sm:mx-1.5 flex-shrink-0" />
            {spaces.map((space) => (
              <RoomToggle
                key={space.id}
                active={activeSpace === space.id}
                onClick={() => setSpace(space.id)}
                icon={space.id}
                label={space.name}
                badge={spaceUnread[space.id] || 0}
              />
            ))}
          </div>
          {activeLabel && (
            <span
              className="mt-1 text-[10px] sm:text-[11px] font-medium tracking-wide uppercase app-accent truncate max-w-[120px] sm:max-w-[160px] text-center"
            >
              {activeLabel}
            </span>
          )}
        </nav>

        <div data-room-swipe-exclude className="flex-shrink-0 mt-2 sm:mt-0">
          <NotificationBell />
        </div>
      </div>
    </header>
  )
}

function RoomToggle({ active, onClick, icon, label, badge = 0 }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center justify-center w-7 h-9 sm:w-10 sm:h-10 rounded-full transition-colors duration-200 press-scale flex-shrink-0 ${
        active ? 'app-accent-light app-accent' : 'app-text-primary hover:app-surface-secondary'
      }`}
    >
      <ActivitySymbol name={icon} className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
      {badge > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-0.5 rounded-full app-accent-bg text-[9px] font-bold flex items-center justify-center app-shadow-sm">
          {badge > 99 ? '99' : badge}
        </span>
      )}
      {active && (
        <span
          className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]"
        />
      )}
    </button>
  )
}

function SpaceView() {
  return (
    <div className="h-full flex flex-col px-4 sm:px-6 pb-3">
      <div className="flex-1 min-h-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] glass-panel app-shadow-lg">
        <TalkSpace />
      </div>
    </div>
  )
}
