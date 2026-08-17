import { useEffect, useState } from 'react'
import {
  checkForUpdate,
  downloadAndApplyUpdate,
  reloadApp,
  isNative,
} from '../lib/updater'

export default function UpdatePrompt() {
  const [update, setUpdate] = useState(null)
  const [status, setStatus] = useState('idle')

  useEffect(() => {
    let cancelled = false

    async function runCheck() {
      if (!isNative()) return
      const result = await checkForUpdate()
      if (!cancelled && result.available) {
        setUpdate(result)
      }
    }

    runCheck()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleInstall() {
    if (!update) return
    setStatus('downloading')
    try {
      await downloadAndApplyUpdate(update.bundleId, update.url)
      setStatus('ready')
    } catch (error) {
      setStatus('error')
      // eslint-disable-next-line no-console
      console.error('Failed to apply update:', error)
    }
  }

  async function handleReload() {
    await reloadApp()
  }

  function handleDismiss() {
    setUpdate(null)
  }

  if (!update) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] border border-[var(--border)] app-shadow-xl p-5 space-y-4 panel-scale">
        <div className="space-y-1">
          <h3 className="text-base font-semibold app-text-primary">
            Update available
          </h3>
          <p className="text-sm app-text-meta">
            Bridge {update.version} is ready{update.mandatory && ' and required'}.
          </p>
          {update.message && (
            <p className="text-sm app-text-secondary">{update.message}</p>
          )}
        </div>

        {status === 'downloading' && (
          <div className="space-y-2">
            <div className="h-1.5 w-full bg-[var(--surface-tertiary)] rounded-full overflow-hidden">
              <div className="h-full app-accent-bg rounded-full animate-pulse w-3/4" />
            </div>
            <p className="text-xs app-text-meta">Downloading update…</p>
          </div>
        )}

        {status === 'error' && (
          <p className="text-sm text-rose-400">
            Couldn&apos;t download the update. Please try again later.
          </p>
        )}

        {status === 'ready' ? (
          <div className="flex gap-2">
            <button
              onClick={handleReload}
              className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-white text-sm font-medium app-shadow press-scale"
            >
              Restart now
            </button>
            <button
              onClick={handleDismiss}
              className="px-4 py-2.5 rounded-full app-surface-secondary text-sm font-medium app-text-secondary hover:app-text-primary transition-colors"
            >
              Later
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={handleInstall}
              disabled={status === 'downloading'}
              className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-white text-sm font-medium app-shadow press-scale disabled:opacity-60"
            >
              {status === 'downloading' ? 'Downloading…' : 'Update'}
            </button>
            {!update.mandatory && (
              <button
                onClick={handleDismiss}
                disabled={status === 'downloading'}
                className="px-4 py-2.5 rounded-full app-surface-secondary text-sm font-medium app-text-secondary hover:app-text-primary transition-colors disabled:opacity-60"
              >
                Later
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
