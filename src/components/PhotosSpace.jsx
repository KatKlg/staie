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
      <div className="flex-shrink-0 flex xl:hidden items-center justify-end gap-3 mb-3">
        <nav className="flex items-center app-surface-elevated rounded-full p-1 border border-[var(--border)] app-shadow-sm">
          <TabButton active={!showChat} onClick={() => showTab('grid')} label="Grid" />
          <TabButton active={showChat} onClick={() => showTab('chat')} label="Chat" />
        </nav>
      </div>

      {/* Desktop split / Mobile tabbed */}
      <div className="flex-1 min-h-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] glass-panel app-shadow-lg flex flex-col xl:flex-row">
        {/* Grid */}
        <div className={`${showChat ? 'hidden xl:flex' : 'flex'} flex-1 xl:flex-[55] min-h-0 overflow-hidden min-w-0`}>
          <PhotosGrid />
        </div>

        {/* Chat */}
        <div className={`${showChat ? 'flex' : 'hidden xl:flex'} flex-1 xl:flex-[45] min-h-0 overflow-hidden min-w-0 xl:min-w-[380px] border-t xl:border-t-0 xl:border-l border-[var(--border)]`}>
          <div className={isPerspective ? 'hidden' : 'h-full w-full'}>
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
