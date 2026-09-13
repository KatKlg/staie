import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

const TIME_PRESETS = [
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'In a week', days: 7 },
]

const KIND_META = {
  message: { emoji: '💌', label: 'Message', placeholder: 'Something for them to read later…' },
  song: { emoji: '🎧', label: 'Song', placeholder: 'A song (name, artist, or a link) for later…' },
}

export function capsuleUnlocked(capsule, exchanges) {
  if (capsule.unlockType === 'time') {
    return Date.now() >= new Date(capsule.unlockAt).getTime()
  }
  const ex = exchanges.find((e) => e.id === capsule.exchangeId)
  return ex?.status === 'completed'
}

function countdown(unlockAt) {
  const ms = new Date(unlockAt).getTime() - Date.now()
  if (ms <= 0) return 'now'
  const hours = Math.floor(ms / 3600000)
  if (hours < 1) return 'in less than an hour'
  if (hours < 24) return `in ${hours}h`
  const days = Math.ceil(hours / 24)
  return `in ${days} day${days === 1 ? '' : 's'}`
}

export default function TimeCapsule() {
  const {
    participants, currentUserId, capsules, exchanges,
    createCapsule, openCapsule, deleteCapsule,
  } = useBridgeStore()

  const partner = participants.find((p) => p.id !== currentUserId)
  const [composing, setComposing] = useState(false)
  const [kind, setKind] = useState('message')
  const [text, setText] = useState('')
  const [unlockType, setUnlockType] = useState('time')
  const [presetDays, setPresetDays] = useState(3)
  const [exchangeId, setExchangeId] = useState('')

  if (!partner) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5">
        <div className="font-display text-[16px] sm:text-[17px] app-text-primary mb-2">Time Capsule</div>
        <p className="text-[13px] app-text-secondary text-center py-4">
          Seal something for the future — unlocks when your partner joins.
        </p>
      </div>
    )
  }

  const eligibleAsks = exchanges.filter(
    (e) => e.toId === partner.id && ['pending', 'accepted'].includes(e.status)
  )

  const forMe = capsules
    .filter((c) => c.toId === currentUserId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const sent = capsules
    .filter((c) => c.fromId === currentUserId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  const seal = () => {
    const value = text.trim()
    if (!value) return
    if (unlockType === 'ask' && !exchangeId) return
    createCapsule({
      toId: partner.id,
      kind,
      text: value,
      unlockType,
      unlockAt: unlockType === 'time'
        ? new Date(Date.now() + presetDays * 86400000).toISOString()
        : null,
      exchangeId: unlockType === 'ask' ? exchangeId : null,
    })
    setText('')
    setComposing(false)
    setExchangeId('')
  }

  const conditionLabel = (c) => {
    if (c.unlockType === 'time') return `opens ${countdown(c.unlockAt)}`
    const ex = exchanges.find((e) => e.id === c.exchangeId)
    if (!ex) return 'the linked ask is gone'
    if (['declined', 'cancelled'].includes(ex.status)) return 'the linked ask fell through'
    return `opens when you complete ${partner.name}'s ask`
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="font-display text-[16px] sm:text-[17px] app-text-primary">Time Capsule</div>
        {!composing && (
          <button
            onClick={() => setComposing(true)}
            className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg text-white press-scale app-shadow-sm"
          >
            + Seal one
          </button>
        )}
      </div>

      {composing && (
        <div className="rounded-[var(--radius)] app-surface-secondary p-3.5 flex flex-col gap-3 float-up">
          <div className="flex gap-1.5">
            {Object.entries(KIND_META).map(([k, meta]) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
                  kind === k ? 'app-accent-bg text-white' : 'app-surface-tertiary app-text-secondary'
                }`}
              >
                {meta.emoji} {meta.label}
              </button>
            ))}
          </div>
          <textarea
            autoFocus
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={KIND_META[kind].placeholder}
            className="w-full text-[13px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2.5 outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none placeholder:app-text-meta"
          />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-2">Unlocks</div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              <button
                onClick={() => setUnlockType('time')}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
                  unlockType === 'time' ? 'app-accent-bg text-white' : 'app-surface-tertiary app-text-secondary'
                }`}
              >
                🕰 After some time
              </button>
              <button
                onClick={() => eligibleAsks.length > 0 && setUnlockType('ask')}
                disabled={eligibleAsks.length === 0}
                title={eligibleAsks.length === 0 ? `No open asks waiting for ${partner.name} — send one in The Exchange first` : undefined}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale disabled:opacity-40 ${
                  unlockType === 'ask' ? 'app-accent-bg text-white' : 'app-surface-tertiary app-text-secondary'
                }`}
              >
                💎 When an ask is done
              </button>
            </div>
            {unlockType === 'time' && (
              <div className="flex gap-1.5">
                {TIME_PRESETS.map((p) => (
                  <button
                    key={p.days}
                    onClick={() => setPresetDays(p.days)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all press-scale ${
                      presetDays === p.days ? 'app-accent-light app-text-primary border border-[var(--accent)]' : 'app-surface-tertiary app-text-secondary border border-transparent'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
            {unlockType === 'ask' && (
              <select
                value={exchangeId}
                onChange={(e) => setExchangeId(e.target.value)}
                className="w-full text-[12px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2 outline-none focus:ring-1 focus:ring-[var(--accent)]"
              >
                <option value="">Pick the ask {partner.name} must complete…</option>
                {eligibleAsks.map((e) => (
                  <option key={e.id} value={e.id}>{e.content.slice(0, 60)}</option>
                ))}
              </select>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={seal}
              disabled={!text.trim() || (unlockType === 'ask' && !exchangeId)}
              className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg text-white press-scale disabled:opacity-40 disabled:pointer-events-none"
            >
              🔒 Seal it
            </button>
            <button
              onClick={() => { setComposing(false); setText(''); setExchangeId('') }}
              className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-tertiary app-text-secondary press-scale"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {forMe.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta">For you</div>
          {forMe.map((c) => {
            const unlocked = capsuleUnlocked(c, exchanges)
            const opened = Boolean(c.openedAt)
            return (
              <div key={c.id} className="rounded-[var(--radius)] app-surface-secondary p-3.5">
                {!unlocked ? (
                  <div className="flex items-center gap-2.5 text-[13px] app-text-secondary">
                    <span className="text-[16px]">🔒</span>
                    <span>{partner.name} sealed a {KIND_META[c.kind]?.label.toLowerCase()} for you — {conditionLabel(c)}</span>
                  </div>
                ) : !opened ? (
                  <button
                    onClick={() => openCapsule(c.id)}
                    className="w-full text-center py-2 rounded-[var(--radius-sm)] app-accent-light border border-[var(--accent)] text-[13px] font-medium app-text-primary press-scale float-up"
                  >
                    ✨ It's time — open {partner.name}'s capsule
                  </button>
                ) : (
                  <div className="float-up">
                    <div className="text-[11px] app-text-meta mb-1">
                      {KIND_META[c.kind]?.emoji} From {partner.name}
                    </div>
                    <p className="text-[14px] app-text-primary leading-relaxed">{c.text}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {sent.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta">Sealed by you</div>
          {sent.map((c) => {
            const unlocked = capsuleUnlocked(c, exchanges)
            return (
              <div key={c.id} className="flex items-center justify-between gap-3 text-[12px] app-text-meta">
                <span className="truncate">
                  {KIND_META[c.kind]?.emoji} {c.openedAt ? `Opened by ${partner.name}` : unlocked ? 'Ready to open' : `Sealed — ${conditionLabel(c)}`}
                </span>
                {!c.openedAt && (
                  <button
                    onClick={() => deleteCapsule(c.id)}
                    className="flex-shrink-0 app-text-secondary hover:app-danger text-[11px] press-scale"
                  >
                    Un-seal
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {forMe.length === 0 && sent.length === 0 && !composing && (
        <p className="text-[13px] app-text-secondary text-center py-2">
          Lock a message or a song that only opens later — on a date, or when {partner.name} completes an ask.
        </p>
      )}
    </div>
  )
}
