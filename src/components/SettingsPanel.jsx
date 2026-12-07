import { useEffect, useRef, useState } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import {
  uploadAvatar, changeDisplayName, changeUsername, requestEmailChange, sendPasswordReset,
  requestAccountDeletion, setContactRestricted, blockContact, unblockContact,
} from '../lib/accountSettings'
import { BUILD_VERSION, getCurrentBundle, isNative, checkNativeUpdate, checkForUpdate } from '../lib/updater'
import { linkedContacts } from '../lib/usernames'
import { PUSH_CHANNELS } from '../lib/pushNotifications'
import SoundPrefs from './SoundPrefs'
import LinkPartner from './LinkPartner'

const SystemSettings = registerPlugin('SystemSettings')

function Pencil({ onClick, title = 'Edit' }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="p-1.5 rounded-full app-text-meta hover:app-text-primary hover:app-surface-tertiary transition-all press-scale flex-shrink-0"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
      </svg>
    </button>
  )
}

const SECTION_ICON_PATHS = {
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>,
  'bell-off': <><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></>,
  blocked: <><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></>,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>,
  wifi: <><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></>,
  bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></>,
  info: <><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></>,
}

function SectionIcon({ name }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-text-meta">
      {SECTION_ICON_PATHS[name]}
    </svg>
  )
}

function Section({ title, icon, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="mb-2 rounded-[var(--radius)] app-surface-secondary overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3"
      >
        <span className="text-[13px] font-semibold app-text-primary flex items-center gap-2">
          {icon && <SectionIcon name={icon} />}
          {title}
        </span>
        <svg
          width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          className={`app-text-meta ${open ? 'rotate-180' : ''}`}
        >
          <path d="M6 9l6 6 6-6"/>
        </svg>
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  )
}

function Row({ label, value, action, onPencil, pencilTitle }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-[13px] app-text-secondary flex-shrink-0">{label}</span>
      <span className="flex items-center gap-1 min-w-0">
        {action || <span className="text-[13px] app-text-primary text-right truncate">{value}</span>}
        {onPencil && <Pencil onClick={onPencil} title={pencilTitle} />}
      </span>
    </div>
  )
}

function Toggle({ on, onChange }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className="w-10 h-6 rounded-full relative flex-shrink-0"
      style={{ backgroundColor: on ? 'var(--accent)' : '#ffffff' }}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 rounded-full app-shadow transition-all ${on ? 'bg-white' : 'bg-[#b9b3c9]'}`}
        style={{ left: on ? 'calc(100% - 22px)' : '2px' }}
      />
    </button>
  )
}

function AvatarEditor({ profile }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const photoURL = profile?.photoURL
  const initial = (profile?.displayName || profile?.username || '?').charAt(0).toUpperCase()

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      await uploadAvatar(file)
    } catch (err) {
      setError(err?.message || 'Could not upload the photo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-center py-4">
      <div className="relative">
        <div className="w-28 h-28 rounded-full overflow-hidden app-surface-secondary border border-[var(--border)] flex items-center justify-center text-3xl font-display app-text-primary">
          {photoURL
            ? <img src={photoURL} alt="" className="w-full h-full object-cover" />
            : initial}
        </div>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="absolute bottom-0 right-0 w-9 h-9 rounded-full app-accent-bg app-shadow flex items-center justify-center press-scale disabled:opacity-50"
          title="Change photo"
        >
          {busy
            ? <span className="text-[13px]">…</span>
            : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
              </svg>
            )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pick} />
      </div>
      {error && <p className="text-[11px] text-rose-500 mt-2">{error}</p>}
    </div>
  )
}

function EditableField({ label, value, onSave, validate, placeholder, prefix }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    const raw = value || ''
    setDraft(prefix && raw.startsWith(prefix) ? raw.slice(prefix.length) : raw)
  }, [value])

  const save = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    setNote('')
    try {
      const result = await onSave(draft.trim())
      setEditing(false)
      if (result) setNote(result)
    } catch (err) {
      setError(err?.message || 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return (
      <div>
        <Row label={label} value={value || 'Not set'} onPencil={() => setEditing(true)} pencilTitle={`Edit ${label.toLowerCase()}`} />
        {note && <p className="text-[11px] app-text-meta pb-1">{note}</p>}
      </div>
    )
  }
  return (
    <div className="py-2">
      <div className="text-[11px] app-text-meta mb-1">{label}</div>
      <div className="flex gap-2">
        <div className="flex-1 min-h-[36px] px-3 py-1.5 rounded-full border border-[var(--border)] flex items-center focus-within:border-[var(--accent)]">
          {prefix && <span className="app-text-meta select-none mr-0.5">{prefix}</span>}
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') save() }}
            placeholder={placeholder}
            className="flex-1 min-w-0 bg-transparent app-text-primary text-[13px] outline-none"
          />
        </div>
        <button onClick={save} disabled={busy} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-50">Save</button>
        <button onClick={() => { setEditing(false); setDraft(value || ''); setError('') }} className="px-2.5 py-1.5 rounded-full text-[12px] app-text-secondary press-scale">Cancel</button>
      </div>
      {error && <p className="text-[11px] text-rose-500 mt-1">{error}</p>}
    </div>
  )
}

function DeleteAccount() {
  const signOut = useAuthStore((s) => s.signOut)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const request = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await requestAccountDeletion()
      await signOut()
    } catch (err) {
      setError(err?.message || 'Could not schedule deletion.')
      setBusy(false)
    }
  }

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        className="w-full mt-1 px-4 py-2.5 rounded-full text-[12px] font-medium app-surface-tertiary text-rose-500 press-scale"
      >
        Delete account
      </button>
    )
  }
  return (
    <div className="mt-2 rounded-[var(--radius-sm)] border border-rose-500/30 p-3">
      <p className="text-[12px] app-text-primary mb-2">
        Your account deletes in 15 days. Signing back in before then reactivates it.
      </p>
      {error && <p className="text-[11px] text-rose-500 mb-2">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={request}
          disabled={busy}
          className="flex-1 px-3 py-2 rounded-full text-[12px] font-medium bg-rose-500 text-white press-scale disabled:opacity-50"
        >
          {busy ? 'Scheduling…' : 'Yes, delete it'}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="px-3 py-2 rounded-full text-[12px] app-surface-tertiary app-text-secondary press-scale"
        >
          Keep it
        </button>
      </div>
    </div>
  )
}

function ContactSafetyList({ kind }) {
  const profile = useAuthStore((s) => s.profile)
  const contactIdentities = useAuthStore((s) => s.contactIdentities)
  const links = linkedContacts(profile, contactIdentities)
  const ids = kind === 'blocked' ? (profile?.blocked || []) : (profile?.restricted || [])
  const people = links.filter((l) => ids.includes(l.uid))

  if (people.length === 0) {
    return <p className="text-[12px] app-text-meta py-1">No one here.</p>
  }
  return (
    <div className="space-y-2">
      {people.map((p) => (
        <div key={p.uid} className="flex items-center justify-between">
          <span className="text-[13px] app-text-primary truncate">{p.name} <span className="app-text-meta">@{p.username}</span></span>
          <button
            onClick={() => (kind === 'blocked' ? unblockContact(p.uid) : setContactRestricted(p.uid, false))}
            className="px-3 py-1 rounded-full text-[11px] font-medium app-surface-tertiary app-text-primary press-scale"
          >
            {kind === 'blocked' ? 'Unblock' : 'Unrestrict'}
          </button>
        </div>
      ))}
    </div>
  )
}

const CHANNEL_ROWS = [
  { label: 'Messages', channelId: PUSH_CHANNELS.message.id },
  { label: 'Calls', channelId: PUSH_CHANNELS.call.id },
  { label: 'The Exchange', channelId: PUSH_CHANNELS.exchange.id },
  { label: 'Time capsules', channelId: PUSH_CHANNELS.capsule.id },
  { label: 'Reminders', channelId: PUSH_CHANNELS.reminder.id },
  { label: 'System', channelId: PUSH_CHANNELS.system.id },
]

function NotificationSettings() {
  const native = Capacitor.getPlatform() === 'android'
  return (
    <div className="flex flex-col gap-1">
      <div className="mb-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-2">Sounds in app</div>
        <SoundPrefs />
      </div>
      {native && (
        <>
          <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-1 mt-3">Phone settings</div>
          {CHANNEL_ROWS.map((row) => (
            <button
              key={row.channelId}
              onClick={() => SystemSettings.openChannelSettings({ channelId: row.channelId })}
              className="flex items-center justify-between py-2 press-scale"
            >
              <span className="text-[13px] app-text-primary">{row.label}</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-meta">
                <path d="M7 17L17 7M9 7h8v8"/>
              </svg>
            </button>
          ))}
          <button
            onClick={() => SystemSettings.openNotificationSettings()}
            className="flex items-center justify-between py-2 press-scale"
          >
            <span className="text-[13px] app-text-primary">All staie notifications</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-meta">
              <path d="M7 17L17 7M9 7h8v8"/>
            </svg>
          </button>
          <button
            onClick={() => SystemSettings.openBatterySettings()}
            className="flex items-center justify-between py-2 press-scale"
          >
            <span className="text-[13px] app-text-primary">Battery optimization</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-meta">
              <path d="M7 17L17 7M9 7h8v8"/>
            </svg>
          </button>
        </>
      )}
    </div>
  )
}

export default function SettingsPanel({ onClose }) {
  const { status, user, profile, signOut } = useAuthStore()
  const { notifPrefs, setPref } = useBridgeStore()
  const promptInterests = useBridgeStore((s) => s.promptInterests?.[s.currentUserId])
  const [bundleId, setBundleId] = useState(null)
  const [updateStatus, setUpdateStatus] = useState(null)

  useEffect(() => {
    if (!isNative()) return
    getCurrentBundle().then((id) => setBundleId(id)).catch(() => {})
  }, [])

  const checkUpdates = async () => {
    setUpdateStatus('checking')
    const native = await checkNativeUpdate()
    if (native.available) {
      setUpdateStatus(`Version ${native.version} is ready in the updates panel`)
      return
    }
    const bundle = await checkForUpdate()
    setUpdateStatus(bundle.available ? 'New content update ready' : 'Up to date')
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

        <div className="flex-1 overflow-y-auto app-scrollbar px-5 py-2" style={{ scrollbarGutter: 'stable' }}>
          <Section title="Questions for you">
            <EditableField
              label="Ask me about"
              value={promptInterests}
              placeholder="Topics you’d enjoy talking about"
              onSave={async (text) => {
                const { savePromptInterests } = await import('../lib/firestoreSync')
                await savePromptInterests(text)
              }}
            />
            <p className="text-[11px] app-text-meta">Shared with your partner in this space and used to tailor prompts for you.</p>
          </Section>
          {status === 'signed-in' && (
            <>
              <AvatarEditor profile={profile} />

              <Section title="Account" icon="user" defaultOpen>
                <EditableField label="Display name" value={profile?.displayName} onSave={changeDisplayName} placeholder="Your name" />
                <EditableField
                  label="Username"
                  value={profile?.username ? `@${profile.username}` : ''}
                  prefix="@"
                  onSave={async (v) => `Saved as @${await changeUsername(v)}`}
                  placeholder="username"
                />
                <EditableField
                  label="Email"
                  value={user?.email}
                  onSave={async (v) => {
                    await requestEmailChange(v)
                    return `Verification sent to ${v}. Click the link in that email to finish.`
                  }}
                  placeholder="new@email.com"
                />
                <Row
                  label="Password"
                  value="••••••••"
                  onPencil={async () => {
                    await sendPasswordReset()
                    alert(`Password reset email sent to ${user?.email}`)
                  }}
                  pencilTitle="Send reset email"
                />
                <DeleteAccount />
              </Section>

              <Section title="Your people" icon="users">
                <LinkPartner />
              </Section>

              <Section title="Restricted" icon="bell-off">
                <p className="text-[11px] app-text-meta mb-2">Restricted contacts stay linked, but their messages don't notify you.</p>
                <ContactSafetyList kind="restricted" />
              </Section>

              <Section title="Blocked" icon="blocked">
                <p className="text-[11px] app-text-meta mb-2">Blocked contacts are unlinked and can't link you again.</p>
                <ContactSafetyList kind="blocked" />
              </Section>

              <Section title="Privacy" icon="lock">
                <Row
                  label="Read receipts"
                  action={<Toggle on={notifPrefs.readReceipts} onChange={(v) => setPref('readReceipts', v)} />}
                />
                <p className="text-[10px] app-text-meta pb-1">When off, your partner can't see when you've read their messages.</p>
              </Section>

              <Section title="Media & data" icon="wifi">
                <Row
                  label="Auto-download on Wi-Fi"
                  action={<Toggle on={notifPrefs.autoDownload?.wifi !== false} onChange={(v) => setPref('autoDownload', { ...notifPrefs.autoDownload, wifi: v })} />}
                />
                <Row
                  label="Auto-download on mobile data"
                  action={<Toggle on={!!notifPrefs.autoDownload?.mobile} onChange={(v) => setPref('autoDownload', { ...notifPrefs.autoDownload, mobile: v })} />}
                />
                <Row
                  label="Data saver on mobile data"
                  action={<Toggle on={!!notifPrefs.dataSaver} onChange={(v) => setPref('dataSaver', v)} />}
                />
                <Row
                  label="Upload quality"
                  action={
                    <div className="flex gap-1">
                      {['compressed', 'original'].map((q) => (
                        <button
                          key={q}
                          onClick={() => setPref('uploadQuality', q)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all press-scale ${
                            (notifPrefs.uploadQuality || 'compressed') === q ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
                          }`}
                        >
                          {q === 'compressed' ? 'Compressed' : 'Original'}
                        </button>
                      ))}
                    </div>
                  }
                />
                <Row
                  label="Auto-save photos to gallery"
                  action={<Toggle on={!!notifPrefs.autoSaveGallery} onChange={(v) => setPref('autoSaveGallery', v)} />}
                />
              </Section>

              <Section title="Notifications" icon="bell">
                <NotificationSettings />
              </Section>

              <Section title="About" icon="info">
                <Row label="Version" value={`v${BUILD_VERSION}${isNative() ? ` · ${bundleId || 'builtin'}` : ' · web'}`} />
                {isNative() && (
                  <button
                    onClick={checkUpdates}
                    className="w-full mt-1 px-4 py-2.5 rounded-full text-[12px] font-medium app-surface-tertiary app-text-primary press-scale"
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
            </>
          )}

          <button
            onClick={() => { signOut(); onClose() }}
            className="w-full my-4 px-4 py-2.5 rounded-full app-surface-secondary border border-[var(--border)] app-text-primary text-[13px] font-medium hover:app-surface-tertiary transition-all press-scale"
          >
            {status === 'demo' ? 'Leave demo' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  )
}
