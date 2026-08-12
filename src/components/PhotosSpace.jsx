import { useState } from 'react'
import PhotosGrid from './PhotosGrid'
import TalkSpace from './TalkSpace'

export default function PhotosSpace() {
  const [mobileTab, setMobileTab] = useState('grid')

  return (
    <div className="h-full flex flex-col px-4 sm:px-6 pb-3">
      {/* Mobile tabs */}
      <div className="flex-shrink-0 flex sm:hidden items-center justify-end gap-3 mb-3">
        <nav className="flex items-center app-surface-elevated rounded-full p-1 border border-[var(--border)] app-shadow-sm">
          <TabButton active={mobileTab === 'grid'} onClick={() => setMobileTab('grid')} label="Grid" />
          <TabButton active={mobileTab === 'chat'} onClick={() => setMobileTab('chat')} label="Chat" />
        </nav>
      </div>

      {/* Desktop split / Mobile tabbed */}
      <div className="flex-1 min-h-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] app-surface-elevated app-shadow-lg flex flex-col xl:flex-row">
        {/* Grid */}
        <div className={`${mobileTab === 'grid' ? 'flex' : 'hidden xl:flex'} flex-1 xl:flex-[55] min-h-0 overflow-hidden min-w-0`}>
          <PhotosGrid />
        </div>

        {/* Chat */}
        <div className={`${mobileTab === 'chat' ? 'flex' : 'hidden xl:flex'} flex-1 xl:flex-[45] min-h-0 overflow-hidden min-w-[320px] xl:min-w-[380px] border-t xl:border-t-0 xl:border-l border-[var(--border)]`}>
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
