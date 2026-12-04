import { useEffect, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useAuthStore } from '../stores/useAuthStore'
import { BUILD_VERSION, getCurrentBundle, isNative } from '../lib/updater'
import LinkPartner from './LinkPartner'

// Small build marker so support conversations always know exactly which
// code a device is running: app version plus the live-update bundle id.
function VersionBadge() {
  const [bundleId, setBundleId] = useState(null)
  useEffect(() => {
    if (!isNative()) return
    getCurrentBundle().then((id) => setBundleId(id)).catch(() => {})
  }, [])
  return (
    <div className="text-[10px] app-text-meta mb-2 truncate">
      v{BUILD_VERSION}{isNative() ? ` · ${bundleId || 'builtin'}` : ' · web'}
    </div>
  )
}

export default function PeopleDrawer({ onClose }) {
  const {
    participants,
    currentUserId,
    setCurrentUserId,
    addParticipant,
    removeParticipant,
  } = useBridgeStore()
  const { status: authStatus, user, profile, signOut } = useAuthStore()
  const [newName, setNewName] = useState('')

  const linkedPartnerUid = profile?.partnerUid || null

  const handleAdd = () => {
    const name = newName.trim()
    if (!name) return
    addParticipant(name)
    setNewName('')
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end sm:justify-end">
      <div className="absolute inset-0 bg-black/25 dark:bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative h-[90dvh] sm:h-full w-full sm:w-[min(400px,90vw)] app-surface-elevated border-l border-[var(--border)] app-shadow-xl flex flex-col rounded-t-[var(--radius-lg)] sm:rounded-t-none float-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
          <h2 className="text-[17px] font-semibold app-text-primary">People</h2>
          <button
            onClick={onClose}
            className="w-10 h-10 p-2 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-colors press-scale border border-[var(--border)]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto app-scrollbar p-5">
          <p className="text-[13px] app-text-secondary mb-5 leading-relaxed">
            {authStatus === 'signed-in'
              ? 'You and your linked partner.'
              : 'Choose who you are writing as. In a real version, each person would sign in with their own account.'}
          </p>

          <div className="flex flex-col gap-2.5">
            {participants.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-[var(--radius)] border p-3.5 transition-all press-scale ${
                  currentUserId === p.id ? 'app-surface-secondary border-[var(--accent)] app-shadow-sm' : 'app-surface-elevated border-[var(--border)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center text-lg font-semibold app-text-primary">
                    {p.initial}
                  </div>
                  <div>
                    <div className="text-[15px] font-medium app-text-primary">{p.name}</div>
                    <div className="text-[11px] app-text-secondary">
                      {currentUserId === p.id ? 'You' : p.id === linkedPartnerUid ? 'Linked partner' : 'Participant'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {/* "Be X" and removing people are demo-only mechanics; a
                      signed-in account is always itself. */}
                  {authStatus !== 'signed-in' && currentUserId !== p.id && p.id !== linkedPartnerUid && (
                    <button
                      onClick={() => setCurrentUserId(p.id)}
                      className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-primary hover:app-accent-bg hover:[color:var(--text-on-accent)] hover:border-transparent transition-all app-shadow-sm press-scale"
                    >
                      Be {p.name}
                    </button>
                  )}
                  {authStatus !== 'signed-in' && participants.length > 2 && (
                    <button
                      onClick={() => removeParticipant(p.id)}
                      className="p-2 rounded-full app-text-secondary hover:text-rose-600 transition-colors press-scale"
                      title="Remove"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {authStatus !== 'signed-in' && (
            <div className="mt-6 flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd() }}
              placeholder="Add a person..."
              className="flex-1 min-h-[44px] px-4 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)] app-surface-elevated app-shadow-sm"
            />
            <button
              onClick={handleAdd}
              disabled={!newName.trim()}
              className="px-5 py-2 rounded-full app-accent-bg text-[14px] font-medium disabled:opacity-50 app-shadow-sm hover:app-accent-hover-bg transition-all press-scale"
            >
              Add
            </button>
          </div>
          )}

          {authStatus === 'signed-in' && <LinkPartner />}
        </div>

        <div className="flex-shrink-0 border-t border-[var(--border)] px-5 py-4">
          <div className="text-[11px] app-text-meta mb-2 truncate">
            {authStatus === 'demo' ? 'Demo mode · no account' : `Signed in as ${user?.email || ''}`}
          </div>
          <VersionBadge />
          <button
            onClick={() => { signOut(); onClose() }}
            className="w-full min-h-[40px] rounded-full app-surface-secondary border border-[var(--border)] app-text-primary text-[13px] font-medium hover:app-surface-tertiary transition-all press-scale"
          >
            {authStatus === 'demo' ? 'Leave demo' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  )
}
