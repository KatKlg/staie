// Only native Android package releases use this card. Ordinary Staie
// content updates continue to run independently in the background.
import { useEffect } from 'react'
import { useStore } from 'zustand'
import { App } from '@capacitor/app'
import { useCallStore } from '../stores/useCallStore'

export default function AndroidUpdateCard({ store }) {
  const { visible, downloading, percent, failed, dismiss, install } = useStore(store)
  const idle = useCallStore(s => s.phase === 'idle')
  const open = visible && idle

  useEffect(() => {
    if (!open) return
    const listener = App.addListener('backButton', dismiss)
    return () => { listener.then(handle => handle.remove()).catch(() => {}) }
  }, [open, dismiss])

  if (!open) return null
  const label = downloading ? (percent == null ? 'Downloading…' : `Downloading ${percent}%`)
    : failed ? 'Try again' : 'Update'

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 backdrop-blur-sm p-5" data-no-swipe>
      <section role="dialog" aria-modal="true" aria-labelledby="android-update-title"
        className="w-full max-w-[288px] glass-card-strong rounded-[var(--radius-lg)] app-shadow-xl p-5 flex flex-col items-center panel-scale">
        <img src={`${import.meta.env.BASE_URL}staie-wordmark.png`} alt="staie" className="h-6 w-auto mt-1 select-none" />
        <h2 id="android-update-title" className="my-4 text-sm font-medium app-text-primary text-center" aria-live="polite">
          {failed ? 'Couldn’t update Staie' : 'Android update available'}
        </h2>
        <div className="flex items-center w-full gap-2 text-sm font-semibold">
          <button type="button" onClick={dismiss} disabled={downloading}
            className="flex-1 min-h-[44px] rounded-full app-surface-secondary app-text-secondary press-scale disabled:opacity-50">
            Later
          </button>
          <button type="button" onClick={install} disabled={downloading}
            className="flex-1 min-h-[44px] rounded-full app-accent-bg press-scale disabled:text-xs" aria-live="polite">
            {label}
          </button>
        </div>
      </section>
    </div>
  )
}
