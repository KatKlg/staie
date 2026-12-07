import { useBridgeStore } from '../stores/useBridgeStore'
import { useCallStore } from '../stores/useCallStore'
import { startCall } from '../lib/calls'
import PersonAvatar from './PersonAvatar'

const avatarStyle = 'app-surface-secondary border border-[var(--border)] app-text-primary hover:app-surface-tertiary'

function HomeAction({ label, accessibleLabel, onClick, iconStyle, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={accessibleLabel}
      className="w-14 flex flex-col items-center gap-1.5 rounded-lg text-[11px] font-medium app-text-secondary transition-all press-scale focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
    >
      <span className={`relative w-14 h-14 rounded-full overflow-hidden flex items-center justify-center ${iconStyle}`} aria-hidden="true">
        {children}
      </span>
      {label}
    </button>
  )
}

export default function HomeActions({ activeContact, demoPartnerName, myName, myPhotoURL }) {
  const togglePeople = useBridgeStore((s) => s.togglePeople)
  const toggleSettings = useBridgeStore((s) => s.toggleSettings)

  const handleCall = (type) => {
    if (useCallStore.getState().phase === 'idle') startCall(type)
  }

  return (
    <div role="group" aria-label="Home actions" className="mt-auto flex items-start justify-center gap-3 sm:gap-6 pt-6 pb-[calc(env(safe-area-inset-bottom)+0.25rem)]">
      <HomeAction label="My People" onClick={togglePeople} iconStyle={avatarStyle}>
        <PersonAvatar
          uid={activeContact?.uid}
          name={activeContact?.name || activeContact?.username || demoPartnerName}
          className="h-full w-full text-[19px] font-semibold"
          fallback={(
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          )}
        />
      </HomeAction>
      <HomeAction label="Voice" accessibleLabel="Voice call" onClick={() => handleCall('voice')} iconStyle="glass-card hover:ring-1 hover:ring-[var(--border-strong)] app-text-primary">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      </HomeAction>
      <HomeAction label="Video" accessibleLabel="Video call" onClick={() => handleCall('video')} iconStyle="app-accent-bg app-accent-hover-bg">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M23 7l-7 5 7 5V7z" />
          <rect x="1" y="5" width="15" height="14" rx="2" />
        </svg>
      </HomeAction>
      <HomeAction label="Settings" onClick={toggleSettings} iconStyle={avatarStyle}>
        <PersonAvatar name={myName} photoURL={myPhotoURL} className="h-full w-full text-[19px] font-semibold" />
      </HomeAction>
    </div>
  )
}
