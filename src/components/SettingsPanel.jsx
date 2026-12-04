import { useEffect, useState } from 'react'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import { saveProfileFields } from '../lib/usernames'
import { BUILD_VERSION, getCurrentBundle, isNative, checkNativeUpdate, checkForUpdate } from '../lib/updater'
import SoundPrefs from './SoundPrefs'
import LinkPartner from './LinkPartner'

function Section({ title, children }) {
  return (
    <section className="mb-6">
      <div className="text-[10px] font-semibold uppercase tracking-wider app-text-meta mb-2.5">{title}</div>
      {children}
    </section>
  )
}

function Row({ label, value, action }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-[13px] app-text-secondary">{label}</span>
      {action || <span className="text-[13px] app-text-primary text-right truncate">{value}</span>}
    </div>
  )
}

export default function SettingsPanel({ onClose }) {
  const { status, user, profile, signOut, setProfile } = useAuthStore()
  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState(profile?.displayName || '')
  const [nameSaved, setNameSaved] = useState(false)
  const [updateStatus, setUpdateStatus] = useState(null)
  const [bundleId, setBundleId] = useState(null)

  useEffect(() => {
    if (!isNative()) return
    getCurrentBundle().then((id) => setBundleId(id)).catch(() => {})
  }, [])

  useEffect(() => {
    setNameDraft(profile?.displayName || '')
  }, [profile?.displayName])

  const saveName = async () => {
    const name = nameDraft.trim()
    if (!name || !user?.uid) return
    await saveProfileFields(user.uid, { displayName: name })
    setProfile({ ...(profile || {}), displayName: name })
    setEditingName(false)
    setNameSaved(true)
    setTimeout(() => setNameSaved(false), 2000)
  }

  const checkUpdates = async () => {
    setUpdateStatus('checking')
    const native = await checkNativeUpdate()
    if (native.available) {
      setUpdateStatus(`New version ${native.version} is ready in the updates panel`)
      return
    }
    const bundle = await checkForUpdate()
    setUpdateStatus(bundle.available ? 'New content update ready in the updates panel' : 'Up to date')
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/25 dark:bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative h-[100dvh] sm:h-full w-full sm:w-[min(400px,90vw)] app-surface-elevated border-l border-[var(--border)] app-shadow-xl flex flex-col float-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] flex-shrink-0">
          <h2 className="text-[17px] font-semibold app-text-primary">Settings</h2>
          <button
            onClick={onClose}
            className="w-10 h-10 p-2 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-colors press-scale border border-[var(--border)]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto app-scrollbar px-5 py-4">
          {status === 'signed-in' && (
            <Section title="Account">
              {!editingName ? (
                <Row
                  label="Display name"
                  value={profile?.displayName || 'Not set'}
                  action={
                    <button
                      onClick={() => setEditingName(true)}
                      className="px-3 py-1 rounded-full text-[11px] font-medium app-surface-tertiary app-text-primary press-scale"
                    >
                      {nameSaved ? 'Saved ✓' : 'Edit'}
                    </button>
                  }
                />
              ) : (
                <div className="flex gap-2 py-2">
                  <input
                    autoFocus
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveName() }}
                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[13px] outline-none focus:border-[var(--accent)]"
                  />
                  <button onClick={saveName} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale">Save</button>
                  <button onClick={() => setEditingName(false)} className="px-3 py-1.5 rounded-full text-[12px] app-text-secondary press-scale">Cancel</button>
                </div>
              )}
              <Row label="Username" value={profile?.username ? `@${profile.username}` : 'Not claimed'} />
              <Row label="Email" value={user?.email || ''} />
            </Section>
          )}

          {status === 'signed-in' && (
            <Section title="Partner link">
              <LinkPartner />
            </Section>
          )}

          <Section title="Notifications">
            <SoundPrefs />
            <p className="text-[10px] app-text-meta mt-2">
              Banner style and sounds when staie is closed are managed by your phone's notification settings.
            </p>
          </Section>

          <Section title="Appearance">
            <Row label="Theme" value="Dark" />
            <p className="text-[10px] app-text-meta">More themes are coming.</p>
          </Section>

          <Section title="About">
            <Row label="Version" value={`v${BUILD_VERSION}${isNative() ? ` · ${bundleId || 'builtin'}` : ' · web'}`} />
            {isNative() && (
              <button
                onClick={checkUpdates}
                className="w-full mt-1 px-4 py-2.5 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-primary hover:app-surface-tertiary transition-all press-scale"
              >
                Check for updates
              </button>
            )}
            {updateStatus && (
              <p className="text-[11px] app-text-meta mt-1.5">
                {updateStatus === 'checking' ? 'Checking…' : updateStatus}
              </p>
            )}
          </Section>

          <Section title={status === 'demo' ? 'Demo' : 'Session'}>
            <button
              onClick={() => { signOut(); onClose() }}
              className="w-full px-4 py-2.5 rounded-full app-surface-secondary border border-[var(--border)] app-text-primary text-[13px] font-medium hover:app-surface-tertiary transition-all press-scale"
            >
              {status === 'demo' ? 'Leave demo' : 'Sign out'}
            </button>
          </Section>
        </div>
      </div>
    </div>
  )
}
