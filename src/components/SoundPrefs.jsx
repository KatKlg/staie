import { useBridgeStore } from '../stores/useBridgeStore'
import { playNotifSound, NOTIF_SOUND_OPTIONS } from '../lib/notifSounds'

const PREF_ROWS = [
  { kind: 'message', label: 'Messages' },
  { kind: 'nudge', label: 'Nudges' },
  { kind: 'exchange', label: 'Asks' },
  { kind: 'capsule', label: 'Capsules' },
]

// In-app sound preferences per notification kind. Tapping a choice previews
// it immediately. System-level channels are managed by the phone's settings.
export default function SoundPrefs() {
  const { notifPrefs, setNotifPref } = useBridgeStore()
  return (
    <div className="flex flex-col gap-2">
      {PREF_ROWS.map((row) => (
        <div key={row.kind} className="flex items-center justify-between gap-2">
          <span className="text-[12px] app-text-secondary">{row.label}</span>
          <div className="flex gap-1">
            {NOTIF_SOUND_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => { setNotifPref(row.kind, opt.id); playNotifSound(opt.id) }}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all press-scale ${
                  notifPrefs[row.kind] === opt.id ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
