import { useEffect, useState } from 'react'
import { disableWebPush, enableWebPush, webPushStatus } from '../lib/webPush'

const hints = {
  install: 'To receive notifications, add staie to your Home Screen and open it from there.',
  unsupported: 'This browser doesn’t support notifications. On iPhone, use iOS 16.4 or later.',
  denied: 'Notifications are blocked. Allow them in your device or browser settings first.',
}

export default function WebPushSetting({ uid }) {
  const [status, setStatus] = useState()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const refresh = () => webPushStatus(uid).then(value => {
      if (active) setStatus(value)
    }).catch(() => { if (active) setStatus('unsupported') })
    refresh()
    window.addEventListener('focus', refresh)
    return () => { active = false; window.removeEventListener('focus', refresh) }
  }, [uid])

  const enabled = status === 'on'
  async function toggle() {
    setBusy(true)
    setError('')
    try {
      if (enabled) await disableWebPush(uid)
      else await enableWebPush(uid)
      setStatus(await webPushStatus(uid))
    } catch (err) {
      console.warn('[push] notification setting failed', err.code)
      setError('Couldn’t change notifications. Please try again.')
    } finally { setBusy(false) }
  }

  if (!status) return null
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] app-text-primary">Notifications on this device</span>
        {!hints[status] && (
          <button type="button" aria-label="Notifications on this device" role="switch" aria-checked={enabled}
            disabled={busy} onClick={toggle}
            className={`px-4 min-h-[40px] rounded-full font-semibold text-xs press-scale disabled:opacity-60 ${enabled ? 'app-accent-bg' : 'app-surface-secondary app-text-primary'}`}>
            {busy ? '…' : enabled ? 'On' : 'Off'}
          </button>
        )}
      </div>
      <p className="mt-1 text-[11px] app-text-meta" role="status">
        {error || hints[status] || 'Message previews may appear on your lock screen.'}
      </p>
    </div>
  )
}
