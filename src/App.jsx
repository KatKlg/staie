import { useEffect, useRef, useState } from 'react'
import { useBridgeStore } from './stores/useBridgeStore'
import { activeContactOf, profileLinks } from './lib/usernames'
import { getSelectedContactUid, selectWorkspace } from './lib/workspaceSelection'
import { useAuthStore } from './stores/useAuthStore'
import { applyTheme, getResolvedTheme } from './lib/theme'
import TalkSpace from './components/TalkSpace'
import PerspectiveSpace from './components/PerspectiveSpace'
import HomeSpace from './components/HomeSpace'
import PhotosSpace from './components/PhotosSpace'
import PeopleDrawer from './components/PeopleDrawer'
import SettingsPanel from './components/SettingsPanel'
import LoginScreen from './components/LoginScreen'
import UsernameGate from './components/UsernameGate'
import CallOverlay from './components/CallOverlay'
import IncomingCallOverlay from './components/IncomingCallOverlay'
import InAppBanner from './components/InAppBanner'
import NotificationBell from './components/NotificationBell'
import { unreadBySpace } from './lib/notifFeed'
import UpdatePrompt from './components/UpdatePrompt'
import DesktopUpdateToast from './components/DesktopUpdateToast'
import OrbField from './components/OrbField'

export default function App() {
  const { activeSpace, peopleOpen, closePeople, settingsOpen, closeSettings, theme, setTheme, ensureWeeklyAllowance, turns, markSpaceVisited } = useBridgeStore()
  const linkPartnerParticipant = useBridgeStore((s) => s.linkPartnerParticipant)
  const unlinkPartnerParticipant = useBridgeStore((s) => s.unlinkPartnerParticipant)
  const authStatus = useAuthStore((s) => s.status)
  const dataStatus = useAuthStore((s) => s.dataStatus)
  const authUser = useAuthStore((s) => s.user)
  const profile = useAuthStore((s) => s.profile)
  const [deletionPending, setDeletionPending] = useState(false)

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
    if (authStatus !== 'signed-in' || dataStatus !== 'ready') return
    ensureWeeklyAllowance()
    const hourly = setInterval(() => {
      ensureWeeklyAllowance()
      import('./lib/quests').then((m) => m.ensureWeeklyQuests())
      import('./lib/weeklyDigest').then((m) => m.ensureWeeklyDigest())
    }, 60 * 60 * 1000)
    import('./lib/quests').then((m) => m.ensureWeeklyQuests())
    import('./lib/weeklyDigest').then((m) => m.ensureWeeklyDigest())
    return () => clearInterval(hourly)
  }, [authStatus, dataStatus, ensureWeeklyAllowance])

  // Signed-in identity: load the profile and subscribe to partner-link +
  // incoming-call listeners once the workspace is hydrated.
  const authUid = authUser?.uid
  useEffect(() => {
    if (authStatus !== 'signed-in' || dataStatus !== 'ready' || !authUid) return
    let cancelled = false
    let unsubs = []
    ;(async () => {
      try {
        const { fetchProfile } = await import('./lib/usernames')
        const { listenProfile, listenIncomingLinkRequests, listenOutgoingLinkRequests } = await import('./lib/partnerLink')
        const { listenIncomingCalls, listenMissedCalls } = await import('./lib/calls')
        const { setupReminders } = await import('./lib/reminders')
        const loaded = await fetchProfile(authUid).catch(() => undefined)
        if (cancelled || loaded === undefined) return
        // No profile doc yet (fresh account) -> {} so the username gate opens;
        // `null` is reserved for "not loaded yet".
        const { migrateProfileLinks } = await import('./lib/usernames')
        const migrated = loaded ? await migrateProfileLinks(authUid, loaded) : null

        // Account scheduled for deletion: past the grace deadline the account
        // purges right here; inside it, the gate offers reactivation.
        if (migrated?.deletionAt) {
          const deadline = new Date(migrated.deletionAt).getTime()
          const { purgeAccountNow } = await import('./lib/accountSettings')
          if (deadline <= Date.now()) {
            await purgeAccountNow().catch(() => {})
            const { signOut } = useAuthStore.getState()
            await signOut().catch(() => {})
            return
          }
          useAuthStore.getState().setProfile(migrated)
          setDeletionPending(true)
          return
        }

        useAuthStore.getState().setProfile(migrated || {})
        const { repairParticipants } = await import('./lib/firestoreSync')
        repairParticipants(authUid)
        unsubs = [
          listenProfile(authUid),
          listenIncomingLinkRequests(authUid, {
            onChange: (requests) => useAuthStore.getState().setIncomingLinkRequests(requests),
          }),
          listenOutgoingLinkRequests(authUid, {
            onChange: (requests) => useAuthStore.getState().setOutgoingLinkRequests(requests),
          }),
          listenIncomingCalls(authUid),
          listenMissedCalls(authUid),
          setupReminders(),
        ]
      } catch (err) {
        console.error('[app] identity listeners failed to start', err)
      }
    })()
    return () => {
      cancelled = true
      for (const unsub of unsubs) unsub()
    }
  }, [authStatus, dataStatus, authUid])

  // The open workspace is an EXPLICIT, device-local choice — never a profile
  // fallback. No selection means the contact picker, not someone else's room.
  const [workspaceVersion, setWorkspaceVersion] = useState(0)
  const selectedUid = getSelectedContactUid(authUid)
  const links = profileLinks(profile)
  const activeContact = links.find((l) => l.uid === selectedUid) || null
  const partnerUid = activeContact?.uid || null
  const partnerName = activeContact?.name || null
  const needsWorkspacePick = authStatus === 'signed-in' && dataStatus === 'ready'
    && profile !== null && links.length > 0 && !partnerUid
  const prevPartnerRef = useRef(null)

  // Move the sync target between the solo tree and the shared couple room as
  // the partner link resolves or changes (link/unlink). No-op when unchanged.
  useEffect(() => {
    if (authStatus !== 'signed-in' || dataStatus !== 'ready' || !authUid || profile === null) return
    import('./lib/firestoreSync')
      .then(({ ensureSyncTarget }) => ensureSyncTarget(authUid, authUser?.email || '', partnerUid))
      .catch((err) => console.error('[app] sync retarget failed', err))
  }, [authStatus, dataStatus, authUid, authUser?.email, partnerUid, profile === null])

  useEffect(() => {
    if (authStatus !== 'signed-in') return
    if (partnerUid) {
      linkPartnerParticipant({
        uid: partnerUid,
        name: partnerName || 'Partner',
      })
    }
    const prev = prevPartnerRef.current
    if (prev && prev !== partnerUid) unlinkPartnerParticipant(prev)
    prevPartnerRef.current = partnerUid
    // Link/unlink churn can leave participants incoherent (missing self or a
    // stale partner entry); rebuild them from the profile.
    if (authUid && profile !== null) {
      import('./lib/firestoreSync').then((m) => m.repairParticipants(authUid))
    }
  }, [authStatus, authUid, partnerUid, partnerName, linkPartnerParticipant, unlinkPartnerParticipant, profile === null])

  // Being in a room marks it seen — the unread dot only counts what arrives
  // while you're elsewhere.
  const turnCount = turns.length
  useEffect(() => {
    if (activeSpace && activeSpace !== 'home') markSpaceVisited(activeSpace)
  }, [activeSpace, turnCount, markSpaceVisited])

  // staie ships dark-only for now (brand theme); light theme CSS is kept for later.
  useEffect(() => {
    if (theme !== 'dark') {
      setTheme('dark')
    } else {
      applyTheme('dark')
    }
  }, [])

  if (authStatus === 'loading' || (authStatus === 'signed-in' && dataStatus !== 'ready')) {
    return (
      <div className="h-[100dvh] w-screen aurora-bg flex items-center justify-center">
        <OrbField />
        <img
          src={getResolvedTheme(theme) === 'dark' ? `${import.meta.env.BASE_URL}staie-wordmark.png` : `${import.meta.env.BASE_URL}staie-wordmark-purple.png`}
          alt="staie"
          className="h-8 w-auto opacity-80"
        />
      </div>
    )
  }

  if (authStatus === 'signed-out') {
    return <LoginScreen />
  }

  // Account is inside its 15-day deletion grace: reactivate or leave.
  if (deletionPending) {
    return <DeletionGate onReactivated={() => setDeletionPending(false)} />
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
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col aurora-bg">
      <OrbField />
      <TopBar />

      <main className="flex-1 min-h-0 relative">
        {activeSpace === 'photos' ? (
          <PhotosSpace />
        ) : activeSpace === 'home' ? (
          <HomeSpace />
        ) : (
          <SpaceView />
        )}
      </main>

      {peopleOpen && <PeopleDrawer onClose={closePeople} />}
      {settingsOpen && <SettingsPanel onClose={closeSettings} />}
      <InAppBanner />
      <CallOverlay />
      <IncomingCallOverlay />
      <UpdatePrompt />
      <DesktopUpdateToast />
    </div>
  )
}

function WorkspacePicker({ onPick }) {
  const profile = useAuthStore((s) => s.profile)
  const links = profileLinks(profile)
  return (
    <div className="h-[100dvh] w-screen aurora-bg flex items-center justify-center px-4">
      <OrbField />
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
              <span className="w-11 h-11 rounded-full app-accent-bg flex items-center justify-center text-lg font-semibold flex-shrink-0">
                {(contact.name || '?').charAt(0).toUpperCase()}
              </span>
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

function DeletionGate({ onReactivated }) {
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
      onReactivated()
    } catch (err) {
      setError(err?.message || 'Could not reactivate right now.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="h-[100dvh] w-screen aurora-bg flex items-center justify-center px-4">
      <OrbField />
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
  const { activeSpace, togglePeople, toggleSettings, spaces, currentUserId, participants, goHome, setSpace, theme, turns, threads, notifState } = useBridgeStore()
  const profile = useAuthStore((s) => s.profile)
  const authUid = useAuthStore((s) => s.user?.uid)
  const contactLinks = profileLinks(profile)
  const selectedContactUid = getSelectedContactUid(authUid)
  const currentUser = participants.find((p) => p.id === currentUserId) || participants[0]
  const activeSpaceObj = spaces.find((s) => s.id === activeSpace)
  const activeLabel = activeSpace === 'home' ? 'Home' : (activeSpaceObj?.name || '')
  const activeColor = activeSpace === 'home' ? '#4f46e5' : (activeSpaceObj?.color || '#4f46e5')
  const spaceUnread = unreadBySpace({ turns, threads, spaces, currentUserId, spaceVisitedAt: notifState.spaceVisitedAt })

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
        <nav className="flex-1 min-w-0 flex flex-col items-center">
          <div className="glass-card rounded-full px-2 sm:px-3 py-1.5 flex items-center gap-0.5 sm:gap-1 overflow-x-auto app-scrollbar max-w-full">
            <RoomToggle
              active={activeSpace === 'home'}
              onClick={() => goHome()}
              emoji="🌐"
              color="#4f46e5"
              label="Home"
            />
            <div className="w-px h-4 bg-[var(--border)] mx-1 sm:mx-1.5 flex-shrink-0" />
            {spaces.map((space) => (
              <RoomToggle
                key={space.id}
                active={activeSpace === space.id}
                onClick={() => setSpace(space.id)}
                emoji={space.emoji}
                color={space.color}
                label={space.name}
                badge={spaceUnread[space.id] || 0}
              />
            ))}
          </div>
          {activeLabel && (
            <span
              className="mt-1 text-[10px] sm:text-[11px] font-medium tracking-wide uppercase app-text-meta truncate max-w-[120px] sm:max-w-[160px] text-center"
              style={{ color: activeColor }}
            >
              {activeLabel}
            </span>
          )}
        </nav>

        {/* Right: servers + activity + settings + people */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 mt-2 sm:mt-0">
          {/* Servers: one per relationship, Discord-style. Tap to switch. */}
          {contactLinks.length > 0 && (
            <div className="flex items-center gap-1 mr-1">
              {contactLinks.slice(0, 4).map((contact) => (
                <button
                  key={contact.uid}
                  onClick={async () => {
                    const { setActiveContact } = await import('./lib/partnerLink')
                    await setActiveContact(contact.uid).catch(() => {})
                  }}
                  title={contact.name}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-semibold transition-all press-scale ${
                    selectedContactUid === contact.uid
                      ? 'app-accent-bg ring-2 ring-[var(--accent)]'
                      : 'app-surface-secondary app-text-secondary hover:app-text-primary'
                  }`}
                >
                  {(contact.name || '?').charAt(0).toUpperCase()}
                </button>
              ))}
            </div>
          )}
          <NotificationBell />
          <button
            onClick={toggleSettings}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-all press-scale flex items-center justify-center"
            title="Settings"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </button>
          <button
            onClick={togglePeople}
            className="flex items-center p-1 rounded-full app-text-secondary hover:app-text-primary transition-all press-scale flex-shrink-0"
            title="People"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full app-accent-bg app-accent-hover-bg flex items-center justify-center text-[12px] font-semibold transition-all overflow-hidden">
              {profile?.photoURL
                ? <img src={profile.photoURL} alt="" className="w-full h-full object-cover" />
                : currentUser?.initial}
            </div>
          </button>
        </div>
      </div>
    </header>
  )
}

function RoomToggle({ active, onClick, emoji, color, label, badge = 0 }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 text-xl sm:text-2xl rounded-full transition-all duration-200 press-scale flex-shrink-0 ${
        active ? 'scale-110' : 'opacity-55 hover:opacity-90'
      }`}
      style={active ? { backgroundColor: `${color}1a` } : {}}
    >
      {emoji}
      {badge > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-0.5 rounded-full app-accent-bg text-[9px] font-bold flex items-center justify-center app-shadow-sm">
          {badge > 99 ? '99' : badge}
        </span>
      )}
      {active && (
        <span
          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
          style={{ backgroundColor: color }}
        />
      )}
    </button>
  )
}

function SpaceView() {
  const { activeSpace, activeView, setView, spaces } = useBridgeStore()
  const currentSpace = spaces.find((s) => s.id === activeSpace)

  const tabs = [
    { key: 'talk', label: 'Talk', icon: TalkIcon },
    { key: 'perspective', label: 'Perspective', icon: PerspectiveIcon },
  ]

  const isPerspective = activeView === 'perspective'

  return (
    <div className="h-full flex flex-col px-4 sm:px-6 pb-3">
      {/* View switcher */}
      <div className="flex-shrink-0 flex items-center justify-end gap-3 mb-3">
        <nav className="flex items-center app-surface-elevated rounded-full p-1 border border-[var(--border)] app-shadow-sm">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const active = activeView === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => setView(tab.key)}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium transition-all press-scale ${
                  active
                    ? 'app-accent-bg app-shadow-sm'
                    : 'app-text-secondary hover:app-text-primary hover:app-surface-secondary'
                }`}
              >
                <Icon width="14" height="14" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Content area */}
      <div className={`flex-1 min-h-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] glass-panel app-shadow-lg ${isPerspective ? 'flex flex-col sm:flex-row' : ''}`}>
        {/* Talk */}
        <div className={`${isPerspective ? 'hidden sm:block sm:h-full sm:w-[58%] lg:w-[60%]' : 'h-full w-full'} min-h-0 overflow-hidden`}>
          <TalkSpace hideComposer={isPerspective} />
        </div>

        {/* Perspective panel: full view on phones, side-by-side on desktop */}
        {isPerspective && (
          <div className="h-full w-full sm:h-full sm:w-[42%] lg:w-[40%] border-t-0 sm:border-l border-[var(--border)] min-h-0 overflow-hidden panel-slide">
            <PerspectiveSpace />
          </div>
        )}
      </div>
    </div>
  )
}

function TalkIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  )
}

function PerspectiveIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10"/>
      <path d="M12 16v-4"/>
      <path d="M12 8h.01"/>
    </svg>
  )
}
