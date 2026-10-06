import { useEffect } from 'react'
import { useBridgeStore } from './stores/useBridgeStore'
import { useAuthStore } from './stores/useAuthStore'
import { applyTheme, getResolvedTheme } from './lib/theme'
import TalkSpace from './components/TalkSpace'
import PerspectiveSpace from './components/PerspectiveSpace'
import HomeSpace from './components/HomeSpace'
import PhotosSpace from './components/PhotosSpace'
import PeopleDrawer from './components/PeopleDrawer'
import LoginScreen from './components/LoginScreen'
import NotificationBell from './components/NotificationBell'
import { unreadBySpace } from './lib/notifFeed'
import UpdatePrompt from './components/UpdatePrompt'
import DesktopUpdateToast from './components/DesktopUpdateToast'
import OrbField from './components/OrbField'

export default function App() {
  const { activeSpace, peopleOpen, closePeople, theme, setTheme, ensureWeeklyAllowance, turns, markSpaceVisited } = useBridgeStore()
  const authStatus = useAuthStore((s) => s.status)
  const dataStatus = useAuthStore((s) => s.dataStatus)

  // Weekly Exchange token allowance for all participants.
  useEffect(() => {
    ensureWeeklyAllowance()
  }, [ensureWeeklyAllowance])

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
          src={getResolvedTheme(theme) === 'dark' ? '/staie-wordmark.png' : '/staie-wordmark-purple.png'}
          alt="staie"
          className="h-8 w-auto opacity-80"
        />
      </div>
    )
  }

  if (authStatus === 'signed-out') {
    return <LoginScreen />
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
      <UpdatePrompt />
      <DesktopUpdateToast />
    </div>
  )
}

function TopBar() {
  const { activeSpace, togglePeople, spaces, currentUserId, participants, goHome, setSpace, theme, turns, threads, notifState } = useBridgeStore()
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
            src={getResolvedTheme(theme) === 'dark' ? '/staie-wordmark.png' : '/staie-wordmark-purple.png'}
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

        {/* Right: activity + people */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 mt-2 sm:mt-0">
          <NotificationBell />
          <button
            onClick={togglePeople}
            className="flex items-center gap-2 pr-2 sm:pr-3 py-1 sm:py-1.5 rounded-full app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-all press-scale flex-shrink-0"
            title="People"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full app-accent-bg flex items-center justify-center text-[12px] font-semibold ring-2 ring-transparent hover:ring-[var(--accent-glow)] transition-all">
              {currentUser?.initial}
            </div>
            <span className="text-[12px] sm:text-[13px] font-medium hidden sm:inline">{currentUser?.name}</span>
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
        <div className={`${isPerspective ? 'h-[45%] sm:h-full sm:w-[58%] lg:w-[60%]' : 'h-full w-full'} min-h-0 overflow-hidden`}>
          <TalkSpace hideComposer={isPerspective} />
        </div>

        {/* Perspective panel */}
        {isPerspective && (
          <div className="h-[55%] sm:h-full sm:w-[42%] lg:w-[40%] border-t sm:border-t-0 sm:border-l border-[var(--border)] min-h-0 overflow-hidden panel-slide">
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
