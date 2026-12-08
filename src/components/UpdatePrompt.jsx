import { useEffect, useState } from 'react'
import {
  checkForUpdate,
  checkNativeUpdate,
  downloadAndApplyUpdate,
  installApkUpdate,
  reloadApp,
  isNative,
} from '../lib/updater'

export default function UpdatePrompt() {
  const [update, setUpdate] = useState(null) // bundle update
  const [nativeUpdate, setNativeUpdate] = useState(null)
  const [status, setStatus] = useState('idle') // idle | downloading | ready | error
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [nativeError, setNativeError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function runCheck() {
      if (!isNative()) return
      const nativeCheck = checkNativeUpdate()
      const result = await checkForUpdate()
      if (cancelled) return
      if (result.available) {
        setUpdate(result)
        if (result.staged) setStatus('ready')
      }
      const nativeResult = await nativeCheck
      if (!cancelled && nativeResult.available) setNativeUpdate(nativeResult)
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
    setNativeError('')
    try {
      await installApkUpdate(nativeUpdate.url, (fraction, waiting) => {
        setProgress(fraction)
        setPaused(waiting)
      })
      setStatus('ready')
    } catch (error) {
      const stalled = error?.code === 'DOWNLOAD_STALLED' || error?.message === 'The download stopped responding.'
      setNativeError(stalled
        ? 'The download stopped. Try again. If it is still stuck, close Staie and reopen it before trying again.'
        : error?.code === 'INSTALLER_UNAVAILABLE'
          ? 'Android couldn’t open the installer. Try opening it again.'
          : 'Android couldn’t finish preparing the update. Try again.')
      setStatus('error')
      // eslint-disable-next-line no-console
      console.error('Failed to install update:', error)
    }
  }

  function handleDismiss() {
    if (update) setUpdate(null)
    else setNativeUpdate(null)
    setStatus('idle')
  }

  // ---- Native APK update ----
  if (!update && nativeUpdate) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
        <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] border border-[var(--border)] app-shadow-xl p-5 space-y-4 panel-scale">
          <div className="space-y-1">
            <h3 className="text-base font-semibold app-text-primary">
              Android update {nativeUpdate.versionCode}
            </h3>
            <p className="text-sm app-text-meta">
              Android will ask you to confirm the installation after the download.
            </p>
            {status !== 'ready' && nativeUpdate.message && (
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
                Download complete. Tap <strong>Update</strong> in Android’s installer. If it asks for permission, tap <strong>Settings</strong>, turn on <strong>Allow from this source</strong> for Staie, then go back and tap <strong>Update</strong>.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleNativeInstall}
                  className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-sm font-medium app-shadow press-scale"
                >
                  Continue installation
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
              {nativeError}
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
            App update
          </h3>
          <p className="text-sm app-text-meta">
            {status === 'ready' ? 'Download complete. Restart Staie to apply it.' : 'An update for Staie is available.'}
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
            Couldn&apos;t download the app update. Try again.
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
              {nativeUpdate ? 'Android update' : 'Later'}
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={handleInstall}
              disabled={status === 'downloading'}
              className="flex-1 px-4 py-2.5 rounded-full app-accent-bg text-sm font-medium app-shadow press-scale disabled:opacity-60"
            >
              {status === 'downloading' ? 'Downloading…' : status === 'error' ? 'Try again' : 'Update'}
            </button>
            {!update.mandatory && (
              <button
                onClick={handleDismiss}
                disabled={status === 'downloading'}
                className="px-4 py-2.5 rounded-full app-surface-secondary text-sm font-medium app-text-secondary hover:app-text-primary transition-colors disabled:opacity-60"
              >
                {nativeUpdate ? 'Android update' : 'Later'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
