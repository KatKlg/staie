import { useCallStore } from '../stores/useCallStore'
import { acceptCall, declineCall } from '../lib/calls'
import OrbField from './OrbField'

// Classic incoming-call UI: centered glass card, decline left (danger),
// accept right (accent). The ring tone runs in the calls engine.
export default function IncomingCallOverlay() {
  const { phase, callType, remoteName } = useCallStore()

  if (phase !== 'incoming') return null

  const initial = (remoteName || '?').charAt(0).toUpperCase()

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center px-4">
      <div className="absolute inset-0 aurora-bg" aria-hidden="true" />
      <OrbField />
      <div className="w-full max-w-xs glass-card-strong rounded-[var(--radius-lg)] app-shadow-xl p-6 sm:p-8 flex flex-col items-center panel-scale">
        <div className="w-20 h-20 rounded-full glass-card flex items-center justify-center text-3xl font-display app-text-primary mb-4 pulse-glow">
          {initial}
        </div>
        <div className="font-display text-2xl app-text-primary text-center">{remoteName}</div>
        <div className="mt-1 text-[12px] app-text-meta">
          staie {callType} call
        </div>

        <div className="mt-8 flex items-center justify-center gap-10">
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={declineCall}
              title="Decline"
              className="w-14 h-14 rounded-full app-danger-glass app-danger-glass-hover flex items-center justify-center transition-all press-scale"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: 'rotate(135deg)' }}>
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
            </button>
            <span className="text-[11px] app-text-meta">Decline</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={acceptCall}
              title="Accept"
              className="w-14 h-14 rounded-full app-accent-bg app-accent-hover-bg flex items-center justify-center transition-all press-scale"
            >
              {callType === 'video' ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 7l-7 5 7 5V7z"/>
                  <rect x="1" y="5" width="15" height="14" rx="2"/>
                </svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                </svg>
              )}
            </button>
            <span className="text-[11px] app-text-meta">Accept</span>
          </div>
        </div>
      </div>
    </div>
  )
}
