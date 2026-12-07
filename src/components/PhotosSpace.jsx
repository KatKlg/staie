import { useEffect, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import PerspectiveSpace from './PerspectiveSpace'
import PhotosGrid from './PhotosGrid'
import TalkSpace from './TalkSpace'

export default function PhotosSpace() {
  const [mobileTab, setMobileTab] = useState('grid')
  const activeView = useBridgeStore((s) => s.activeView)
  const setView = useBridgeStore((s) => s.setView)
  const jumpToTurnId = useBridgeStore((s) => s.jumpToTurnId)
  const isPerspective = activeView === 'perspective'
  const showChat = mobileTab === 'chat' || isPerspective || jumpToTurnId != null

  useEffect(() => {
    if (jumpToTurnId != null) setMobileTab('chat')
  }, [jumpToTurnId])

  const showTab = (tab) => {
    setMobileTab(tab)
    setView('talk')
  }

  return (
    <div className="h-full flex flex-col px-4 sm:px-6 pb-3">
      {/* Mobile tabs */}
      <div className="photos-room-tabs flex-shrink-0 flex items-center justify-end gap-3 mb-3">
        <nav className="flex items-center app-surface-elevated rounded-full p-1 border border-[var(--border)] app-shadow-sm">
          <TabButton active={!showChat} onClick={() => showTab('grid')} label="Grid" />
          <TabButton active={showChat} onClick={() => showTab('chat')} label="Chat" />
        </nav>
      </div>

      {/* Desktop split / Mobile tabbed */}
      <div className="photos-room-layout grid flex-1 min-h-0 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] glass-panel app-shadow-lg">
        {/* Grid */}
        <div data-photos-pane="grid" data-visible={!showChat ? '' : undefined} className="min-h-0 min-w-0 overflow-hidden">
          <PhotosGrid />
        </div>

        {/* Chat */}
        <div data-photos-pane="chat" data-visible={showChat ? '' : undefined} className="min-h-0 min-w-0 overflow-y-auto">
          <div className={isPerspective ? 'hidden' : 'photos-chat-content h-full min-w-0'}>
            <TalkSpace hideComposer={isPerspective} />
          </div>
          {isPerspective && (
            <div className="h-full w-full overflow-hidden panel-slide">
              <PerspectiveSpace />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function TabButton({ active, onClick, label }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all press-scale ${
        active
          ? 'app-accent-bg app-shadow-sm'
          : 'app-text-secondary hover:app-text-primary hover:app-surface-secondary'
      }`}
    >
      {label}
    </button>
  )
}
