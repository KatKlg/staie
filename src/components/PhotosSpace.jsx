import { useState } from 'react'
import PhotosGrid from './PhotosGrid'
import TalkSpace from './TalkSpace'

export default function PhotosSpace() {
  const [mobileTab, setMobileTab] = useState('grid')

  return (
    <div className="h-full flex flex-col px-4 sm:px-6 pb-3">
      {/* Space header */}
      <div className="flex-shrink-0 flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-2xl">🖼️</span>
          <div className="min-w-0">
            <div className="text-[15px] sm:text-[17px] font-semibold app-text-primary truncate">Photos</div>
            <div className="text-[11px] app-text-meta hidden sm:block">Moments and memories</div>
          </div>
        </div>

        {/* Mobile tabs */}
        <div className="flex sm:hidden items-center app-surface-elevated rounded-full p-1 border border-[var(--border)] app-shadow-sm">
          <TabButton active={mobileTab === 'grid'} onClick={() => setMobileTab('grid')} label="Grid" />
          <TabButton active={mobileTab === 'chat'} onClick={() => setMobileTab('chat')} label="Chat" />
        </div>
      </div>

      {/* Desktop split / Mobile tabbed */}
      <div className="flex-1 min-h-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] app-surface-elevated app-shadow-lg flex flex-col sm:flex-row">
        {/* Grid */}
        <div className={`${mobileTab === 'grid' ? 'flex' : 'hidden sm:flex'} flex-1 sm:flex-[55] min-h-0 overflow-hidden`}>
          <PhotosGrid />
        </div>

        {/* Chat */}
        <div className={`${mobileTab === 'chat' ? 'flex' : 'hidden sm:flex'} flex-1 sm:flex-[45] min-h-0 overflow-hidden border-t sm:border-t-0 sm:border-l border-[var(--border)]`}>
          <TalkSpace />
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
          ? 'app-accent-bg text-white app-shadow-sm'
          : 'app-text-secondary hover:app-text-primary hover:app-surface-secondary'
      }`}
    >
      {label}
    </button>
  )
}
