import { useEffect } from 'react'
import { useBridgeStore } from './stores/useBridgeStore'
import { applyTheme, getStoredTheme, getResolvedTheme } from './lib/theme'
import TalkSpace from './components/TalkSpace'
import PerspectiveSpace from './components/PerspectiveSpace'
import HomeSpace from './components/HomeSpace'
import PhotosSpace from './components/PhotosSpace'
import PeopleDrawer from './components/PeopleDrawer'
import UpdatePrompt from './components/UpdatePrompt'
import DesktopUpdateToast from './components/DesktopUpdateToast'

export default function App() {
  const { activeSpace, peopleOpen, closePeople, theme, setTheme } = useBridgeStore()

  // Apply the active theme on load and whenever it changes.
  useEffect(() => {
    const saved = getStoredTheme()
    if (theme !== saved) {
      setTheme(saved)
    } else {
      applyTheme(theme)
    }
  }, [])

  // Re-apply theme when system preference changes while in 'system' mode.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyTheme(theme)
    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }, [theme])

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col aurora-bg">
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
  const { activeSpace, conversationName, togglePeople, spaces, currentUserId, participants, goHome, setSpace, theme, toggleTheme } = useBridgeStore()
  const currentSpace = spaces.find((s) => s.id === activeSpace)
  const currentUser = participants.find((p) => p.id === currentUserId) || participants[0]
  const spaceColor = currentSpace?.color || '#4f46e5'

  const title = activeSpace === 'home' ? conversationName : (currentSpace?.name || 'staie')
  const subtitle = activeSpace === 'home' ? 'Your private communication canvas' : (currentSpace?.description || '')
  const themeLabel = { dark: 'Dark mode', light: 'Light mode', system: 'System theme' }[theme]

  return (
    <header className="flex-shrink-0 z-30 px-4 sm:px-6 pt-3 sm:pt-4 pb-2">
      <div className="glass-card rounded-[var(--radius-lg)] px-3 sm:px-4 py-2.5 flex items-center gap-3">
        {/* Left: app wordmark + title */}
        <div className="flex items-center gap-3 min-w-0 flex-shrink-0">
          <button
            onClick={goHome}
            className="h-8 w-auto max-w-[120px] flex-shrink-0 press-scale"
            title="Home"
          >
            <img
              src={getResolvedTheme(theme) === 'dark' ? '/staie-wordmark.png' : '/staie-wordmark-purple.png'}
              alt="staie"
              className="h-full w-auto object-contain"
            />
          </button>
          <div className="min-w-0 hidden sm:block">
            <span className="block font-semibold text-[15px] sm:text-base truncate leading-tight" style={{ color: activeSpace === 'home' ? 'var(--text-primary)' : spaceColor }}>
              {title}
            </span>
            <span className="block text-[11px] app-text-meta truncate">
              {subtitle}
            </span>
          </div>
        </div>

        {/* Center: room toggles */}
        <div className="flex-1 min-w-0 flex justify-center">
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto app-scrollbar px-1">
            <RoomToggle
              active={activeSpace === 'home'}
              onClick={() => goHome()}
              emoji="🌐"
              color="#4f46e5"
              label="Home"
            />
            <div className="w-px h-5 bg-[var(--border)] mx-0.5 flex-shrink-0" />
            {spaces.map((space) => (
              <RoomToggle
                key={space.id}
                active={activeSpace === space.id}
                onClick={() => setSpace(space.id)}
                emoji={space.emoji}
                color={space.color}
                label={space.name}
              />
            ))}
          </div>
        </div>

        {/* Right: theme toggle + people */}
        <button
          onClick={toggleTheme}
          className="w-9 h-9 rounded-full app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-all app-shadow-sm press-scale flex items-center justify-center flex-shrink-0"
          title={themeLabel}
        >
          {theme === 'light' ? <SunIcon width="16" height="16" /> : theme === 'dark' ? <MoonIcon width="16" height="16" /> : <SystemIcon width="16" height="16" />}
        </button>
        <button
          onClick={togglePeople}
          className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-all app-shadow-sm press-scale flex-shrink-0"
          title="People"
        >
          <div className="w-7 h-7 rounded-full app-accent-bg text-white flex items-center justify-center text-[12px] font-semibold">
            {currentUser?.initial}
          </div>
          <span className="text-[12px] font-medium hidden sm:inline">{currentUser?.name}</span>
        </button>
      </div>
    </header>
  )
}

function RoomToggle({ active, onClick, emoji, color, label }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`group relative flex items-center justify-center rounded-full transition-all duration-300 ease-[var(--ease-spring)] press-scale flex-shrink-0 ${
        active ? 'scale-110 pl-1 pr-3.5 py-1' : 'p-1.5 hover:scale-105'
      }`}
      style={active ? {
        background: `radial-gradient(120% 100% at 50% 0%, ${color}33 0%, transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%), ${color}18`,
        border: `1px solid ${color}44`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 0 24px ${color}33`,
      } : {}}
    >
      <span
        className={`flex items-center justify-center rounded-full transition-all duration-300 ${
          active ? 'w-9 h-9 sm:w-10 sm:h-10 text-xl sm:text-2xl' : 'w-8 h-8 sm:w-9 sm:h-9 text-lg opacity-75 hover:opacity-100'
        }`}
        style={active ? { backgroundColor: color, color: '#fff' } : { backgroundColor: 'var(--surface-tertiary)', color: 'var(--text-primary)' }}
      >
        {emoji}
      </span>
      {active && (
        <span
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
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
                    ? 'app-accent-bg text-white app-shadow-sm'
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

function SunIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5"/>
      <path d="M12 1v2"/>
      <path d="M12 21v2"/>
      <path d="M4.22 4.22l1.42 1.42"/>
      <path d="M18.36 18.36l1.42 1.42"/>
      <path d="M1 12h2"/>
      <path d="M21 12h2"/>
      <path d="M4.22 19.78l1.42-1.42"/>
      <path d="M18.36 5.64l1.42-1.42"/>
    </svg>
  )
}

function MoonIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  )
}

function SystemIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <path d="M8 21h8"/>
      <path d="M12 17v4"/>
    </svg>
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
