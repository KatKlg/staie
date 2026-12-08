import { useEffect, useState } from 'react'
import {
  checkForUpdate,
  checkNativeUpdate,
  downloadAndApplyUpdate,
  installApkUpdate,
  reloadApp,
  isNative,
} from '../lib/updater'

// Two update channels: the live-update bundle (silent, JS-only) and the
// native APK (Java changes — downloaded in-app, installed via the system
// installer). A newer APK includes the newest bundle, so it wins when both
// are pending.
export default function UpdatePrompt() {
  const [update, setUpdate] = useState(null) // bundle update
  const [nativeUpdate, setNativeUpdate] = useState(null)
  const [status, setStatus] = useState('idle') // idle | downloading | ready | error
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function runCheck() {
      if (!isNative()) return
      const nativeResult = await checkNativeUpdate()
      if (!cancelled && nativeResult.available) {
        console.log('[updater] native update available:', nativeResult.version, `(v${nativeResult.versionCode})`)
        setNativeUpdate(nativeResult)
        return
      }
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

  async function handleNativeInstall() {
    if (!nativeUpdate) return
    setStatus('downloading')
    setProgress(0)
    setPaused(false)
    try {
      await installApkUpdate(nativeUpdate.url, (fraction, waiting) => {
        setProgress(fraction)
        setPaused(waiting)
      })
      setStatus('ready') // installer UI is open; the OS takes it from here
    } catch (error) {
      setStatus('error')
      // eslint-disable-next-line no-console
      console.error('Failed to install update:', error)
    }
  }

  function handleDismiss() {
    setUpdate(null)
    setNativeUpdate(null)
  }

  // ---- Native APK update ----
  if (nativeUpdate) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
        <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] border border-[var(--border)] app-shadow-xl p-5 space-y-4 panel-scale">
          <div className="space-y-1">
            <h3 className="text-base font-semibold app-text-primary">
              New staie version
            </h3>
            <p className="text-sm app-text-meta">
              Staie update {nativeUpdate.versionCode} is available.
            </p>
            {nativeUpdate.message && (
              <p className="text-sm app-text-secondary">{nativeUpdate.message}</p>
            )}
          </div>

          {status === 'downloading' && (
            <div className="space-y-2">
              <div className="h-1.5 w-full bg-[var(--surface-tertiary)] rounded-full overflow-hidden">
                <div
                  className="h-full app-accent-bg rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(4, Math.round(progress * 100))}%` }}
                />
              </div>
              <p className="text-xs app-text-meta" role="status">
                {paused ? 'Android paused the download. Waiting to resume…' : progress > 0 ? `Downloading… ${Math.round(progress * 100)}%` : 'Starting download…'}
              </p>
            </div>
          )}

          {status === 'ready' && (
            <div className="space-y-3">
              <p className="text-sm app-text-secondary">
                Installer opened. Tap <strong>Install</strong>. The first time, Android will ask you to allow updates from staie.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleNativeInstall}
                  className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-sm font-medium app-shadow press-scale"
                >
                  Open installer again
                </button>
                <button
                  onClick={handleDismiss}
                  className="px-4 py-2.5 rounded-full app-surface-secondary text-sm font-medium app-text-secondary hover:app-text-primary transition-colors"
                >
                  Later
                </button>
              </div>
            </div>
          )}

          {status === 'error' && (
            <p className="text-sm text-rose-400" role="status">
              The update couldn&apos;t finish. Try again or download it in your browser.
            </p>
          )}

          {status !== 'ready' && (
            <div className="flex gap-2">
              <button
                onClick={handleNativeInstall}
                disabled={status === 'downloading'}
                className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-sm font-medium app-shadow press-scale disabled:opacity-60"
              >
                {status === 'downloading' ? 'Downloading…' : status === 'error' ? 'Try again' : 'Download & install'}
              </button>
              <button
                onClick={handleDismiss}
                disabled={status === 'downloading'}
                className="px-4 py-2.5 rounded-full app-surface-secondary text-sm font-medium app-text-secondary hover:app-text-primary transition-colors disabled:opacity-60"
              >
                Later
              </button>
            </div>
          )}
          <a href={nativeUpdate.url} className="inline-block text-xs app-accent hover:underline">
            Download in browser
          </a>
        </div>
      </div>
    )
  }

  // ---- Bundle (live-update) update ----
  if (!update) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] border border-[var(--border)] app-shadow-xl p-5 space-y-4 panel-scale">
        <div className="space-y-1">
          <h3 className="text-base font-semibold app-text-primary">
            Update available
          </h3>
          <p className="text-sm app-text-meta">
            staie {update.version} is ready{update.mandatory && ' and required'}.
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
              onClick={async () => reloadApp()}
              className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-sm font-medium app-shadow press-scale"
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
              className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-sm font-medium app-shadow press-scale disabled:opacity-60"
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
