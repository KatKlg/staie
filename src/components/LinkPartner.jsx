import { useState } from 'react'
import { useAuthStore } from '../stores/useAuthStore'
import { sendLinkRequest } from '../lib/partnerLink'

// Add-a-contact form (signed-in only): link someone new by username and see
// the pending-out state. The contacts list itself lives in PeopleDrawer.
export default function LinkPartner() {
  const profile = useAuthStore((s) => s.profile)
  const outgoing = useAuthStore((s) => s.outgoingLinkRequests)

  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const pendingOut = (outgoing || []).find((r) => r.type === 'link' && r.status === 'pending')

  const handleSend = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await sendLinkRequest(username)
      setUsername('')
    } catch (err) {
      setError(err?.message || 'Could not send the request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-8">
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3">
        Link someone new
      </div>

      {pendingOut ? (
        <div className="rounded-[var(--radius)] border border-[var(--border)] app-surface-elevated p-3.5">
          <div className="text-[14px] app-text-primary">
            Request sent to <span className="font-medium">@{pendingOut.toUsername}</span>
          </div>
          <div className="text-[12px] app-text-meta mt-0.5">
            They'll appear in your contacts as soon as they accept.
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSend() }}
              placeholder="Their username..."
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="flex-1 min-h-[44px] px-4 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)] app-surface-elevated app-shadow-sm"
            />
            <button
              onClick={handleSend}
              disabled={!username.trim() || busy}
              className="px-5 py-2 rounded-full app-accent-bg app-accent-hover-bg text-[14px] font-medium disabled:opacity-50 app-shadow-sm transition-all press-scale"
            >
              Link
            </button>
          </div>
          <p className="mt-2 text-[11px] app-text-meta leading-snug">
            Your username is <span className="font-medium app-text-secondary">@{profile?.username}</span>. Share it so they can link you back.
          </p>
        </>
      )}

      {error && <p className="mt-2 text-[12px] text-rose-500">{error}</p>}
    </div>
  )
}
