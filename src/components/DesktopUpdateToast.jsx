import { useEffect, useState } from 'react'

export default function DesktopUpdateToast() {
  const [message, setMessage] = useState(null)

  useEffect(() => {
    const api = window.bridgeElectron
    if (!api || typeof api.onUpdateMessage !== 'function') return

    return api.onUpdateMessage((data) => {
      if (data.type === 'up-to-date' || data.type === 'checking') {
        // Don't show a toast for routine checks.
        if (data.type === 'up-to-date') {
          setMessage(null)
        }
        return
      }
      setMessage(data)
    })
  }, [])

  if (!message) return null

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] max-w-md w-[90%]">
      <div className="glass-card rounded-full border border-[var(--border)] app-shadow-lg px-4 py-3 flex items-center gap-3 panel-scale">
        <div className="w-8 h-8 rounded-full app-accent-bg text-white flex items-center justify-center flex-shrink-0">
          <RefreshIcon className="w-4 h-4" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium app-text-primary truncate">
            {message.message}
          </p>
          {message.type === 'progress' && (
            <div className="mt-1.5 h-1 w-full bg-[var(--surface-tertiary)] rounded-full overflow-hidden">
              <div
                className="h-full app-accent-bg rounded-full transition-all"
                style={{ width: `${message.percent}%` }}
              />
            </div>
          )}
        </div>

        {message.type === 'ready' && (
          <button
            onClick={() => window.bridgeElectron?.installUpdate?.()}
            className="px-3 py-1.5 rounded-full app-accent-bg text-white text-xs font-medium app-shadow press-scale flex-shrink-0"
          >
            Restart
          </button>
        )}

        {message.type !== 'ready' && (
          <button
            onClick={() => setMessage(null)}
            className="px-3 py-1.5 rounded-full app-surface-secondary text-xs font-medium app-text-secondary hover:app-text-primary transition-colors flex-shrink-0"
          >
            Hide
          </button>
        )}
      </div>
    </div>
  )
}

function RefreshIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  )
}
