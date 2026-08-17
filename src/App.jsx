import { useEffect } from 'react'
import { useBridgeStore } from './stores/useBridgeStore'
import TalkSpace from './components/TalkSpace'
import PerspectiveSpace from './components/PerspectiveSpace'
import HomeSpace from './components/HomeSpace'
import PhotosSpace from './components/PhotosSpace'
import PeopleDrawer from './components/PeopleDrawer'
import UpdatePrompt from './components/UpdatePrompt'
import DesktopUpdateToast from './components/DesktopUpdateToast'

export default function App() {
  const { activeSpace, peopleOpen, closePeople } = useBridgeStore()

  useEffect(() => {
    const saved = localStorage.getItem('bridge-theme')
    const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches
    if (saved === 'light' || (!saved && prefersLight)) {
      document.documentElement.classList.remove('dark')
    } else {
      document.documentElement.classList.add('dark')
    }
  }, [])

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
  const { activeSpace, conversationName, togglePeople, spaces, currentUserId, participants, goHome, setSpace } = useBridgeStore()
  const currentSpace = spaces.find((s) => s.id === activeSpace)
  const currentUser = participants.find((p) => p.id === currentUserId) || participants[0]
  const spaceColor = currentSpace?.color || '#4f46e5'

  const title = activeSpace === 'home' ? conversationName : (currentSpace?.name || 'Bridge')
  const subtitle = activeSpace === 'home' ? 'Your private communication canvas' : (currentSpace?.description || '')

  return (
    <header className="flex-shrink-0 z-30 px-4 sm:px-6 pt-3 sm:pt-4 pb-2">
      <div className="glass-card rounded-[var(--radius-lg)] px-3 sm:px-4 py-2.5 flex items-center gap-3">
        {/* Left: app icon + title */}
        <div className="flex items-center gap-3 min-w-0 flex-shrink-0">
          <div className="w-10 h-10 rounded-[14px] app-accent-bg text-white flex items-center justify-center flex-shrink-0 app-shadow press-scale app-glow">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
          </div>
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

        {/* Right: people */}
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
