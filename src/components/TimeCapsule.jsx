import { sendCommand } from '../lib/experienceActions'
import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { TIERS, TIER_COST, TIER_LABEL, TIER_EMOJI, ASK_COST } from '../lib/exchangeEngine'
import { TokenIcon } from './ExchangeSection'
import NotifBadge from './NotifBadge'
import { activityAttributes } from '../hooks/useVisibleActivity'
import { capsuleUnlocked } from '../lib/capsules'

const TIME_PRESETS = [
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'In a week', days: 7 },
]

export const KIND_META = {
  message: { emoji: '💌', label: 'Message', placeholder: 'Something for them to read later…' },
  song: { emoji: '🎧', label: 'Song', placeholder: 'A song (name, artist, or a link) for later…' },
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
    participants, currentUserId, capsules, exchanges, tokenBalances,
    createCapsule, openCapsule, deleteCapsule, performExchange, experienceSession,
  } = useBridgeStore()

  const partner = participants.find((p) => p.id !== currentUserId)
  const [composing, setComposing] = useState(false)
  const [kind, setKind] = useState('message')
  const [text, setText] = useState('')
  const [unlockType, setUnlockType] = useState('time')
  const [presetDays, setPresetDays] = useState(3)
  const [exchangeId, setExchangeId] = useState('')
  const [askMode, setAskMode] = useState('existing')
  const [newAskTier, setNewAskTier] = useState('light')
  const [newAskText, setNewAskText] = useState('')
  const [sealError, setSealError] = useState('')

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
    (e) => e.toId === partner.id && ['pending','negotiating','paused','accepted'].includes(e.status)
  )
  const effectiveAskMode = eligibleAsks.length === 0 ? 'new' : askMode
  const balance = tokenBalances[currentUserId] || 0
  const newAskCost = ASK_COST
  const canAffordAsk = balance >= newAskCost
  const sealReady = Boolean(text.trim()) && (unlockType !== 'ask'
    || (effectiveAskMode === 'new' ? Boolean(newAskText.trim()) && canAffordAsk : Boolean(exchangeId)))

  const forMe = capsules
    .filter((c) => c.toId === currentUserId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const sent = capsules
    .filter((c) => c.fromId === currentUserId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  const resetCompose = () => {
    setComposing(false)
    setText('')
    setExchangeId('')
    setAskMode('existing')
    setNewAskText('')
    setSealError('')
  }

  const seal = async () => {
    if (!sealReady) return
    const capsule = {kind,text:text.trim()}
    let ok = true
    if (unlockType==='ask' && effectiveAskMode==='new') {
      ok = await performExchange('invite',{tier:newAskTier,content:newAskText,capsule})
    } else {
      if (unlockType==='ask') capsule.exchangeId=exchangeId
      else capsule.unlockAt=new Date(Date.now()+presetDays*86400000).toISOString()
      if (experienceSession) ok = await sendCommand(experienceSession,'seal',{capsule})
      else createCapsule({...capsule,toId:partner.id,unlockType})
    }
    if (!ok) return setSealError('Couldn’t seal this capsule. Your text is still here.')
    resetCompose()
  }

  const conditionLabel = (c) => {
    if (c.unlockType === 'time') return `opens ${countdown(c.unlockAt)}`
    const ex = exchanges.find((e) => e.id === c.exchangeId)
    if (!ex) return 'the linked ask is gone'
    if (['declined','cancelled','withdrawn','expired'].includes(ex.status)) return 'the linked ask fell through'
    return `opens when you complete ${partner.name}'s ask`
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="font-display text-[16px] sm:text-[17px] app-text-primary">
          Time Capsule
          <NotifBadge count={forMe.filter((c) => !c.openedAt && capsuleUnlocked(c, exchanges)).length} />
        </div>
        {!composing && (
          <button
            onClick={() => setComposing(true)}
            className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale app-shadow-sm"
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
                  kind === k ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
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
                  unlockType === 'time' ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
                }`}
              >
                🕰 After some time
              </button>
              <button
                onClick={() => setUnlockType('ask')}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
                  unlockType === 'ask' ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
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
              <div className="flex flex-col gap-2.5">
                {eligibleAsks.length > 0 && (
                  <div className="flex gap-1.5">
                    {[
                      { mode: 'new', label: 'New ask' },
                      { mode: 'existing', label: `Open ask (${eligibleAsks.length})` },
                    ].map((o) => (
                      <button
                        key={o.mode}
                        onClick={() => setAskMode(o.mode)}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all press-scale border ${
                          effectiveAskMode === o.mode ? 'app-accent-light app-text-primary border-[var(--accent)]' : 'app-surface-tertiary app-text-secondary border-transparent'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}
                {effectiveAskMode === 'existing' ? (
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
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TIERS.map((t) => (
                        <button
                          key={t}
                          onClick={() => setNewAskTier(t)}
                          className={`rounded-[var(--radius-sm)] py-2 text-center transition-all press-scale border ${
                            newAskTier === t
                              ? 'app-accent-light border-[var(--accent)]'
                              : 'app-surface-tertiary border-transparent hover:border-[var(--border)]'
                          }`}
                        >
                          <div className="text-[14px] leading-none mb-1">{TIER_EMOJI[t]}</div>
                          <div className="text-[11px] font-semibold app-text-primary">{TIER_LABEL[t]}</div>
                          <div className="text-[10px] app-text-meta">{TIER_COST[t]}<TokenIcon /></div>
                        </button>
                      ))}
                    </div>
                    <input
                      value={newAskText}
                      onChange={(e) => setNewAskText(e.target.value)}
                      placeholder={`Ask ${partner.name} for something…`}
                      className="w-full text-[13px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2.5 outline-none focus:ring-1 focus:ring-[var(--accent)] placeholder:app-text-meta"
                    />
                    <p className="text-[11px] app-text-meta">
                      {canAffordAsk
                        ? <>Costs {newAskCost}<TokenIcon />, they earn {TIER_COST[newAskTier]}<TokenIcon /> for completing it</>
                        : <>You need {newAskCost}<TokenIcon /> but have {balance}<TokenIcon /></>}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
          {sealError && <p className="text-[11px] app-danger">{sealError}</p>}
          <div className="flex gap-2">
            <button
              onClick={seal}
              disabled={!sealReady}
              className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-40 disabled:pointer-events-none"
            >
              🔒 Seal it
            </button>
            <button
              onClick={resetCompose}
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
              <div key={c.id} data-activity-target={c.id} {...activityAttributes(`cap-${c.id}`, c.createdAt)} className="rounded-[var(--radius)] app-surface-secondary p-3.5">
                {!unlocked ? (
                  <div className="flex items-center gap-2.5 text-[13px] app-text-secondary">
                    <span className="text-[16px]">🔒</span>
                    <span>{partner.name} sealed a {KIND_META[c.kind]?.label.toLowerCase()} for you — {conditionLabel(c)}</span>
                  </div>
                ) : !opened ? (
                  <button
                    onClick={() => experienceSession ? sendCommand(experienceSession,'openCapsule',{id:c.id}) : openCapsule(c.id)}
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
              <div key={c.id} data-activity-target={c.id}
                {...(c.openedAt ? activityAttributes(`cap-opened-${c.id}`, c.openedAt) : {})}
                className="flex items-center justify-between gap-3 text-[12px] app-text-meta">
                <span className="truncate">
                  {KIND_META[c.kind]?.emoji} {c.openedAt ? `Opened by ${partner.name}` : unlocked ? 'Ready to open' : `Sealed — ${conditionLabel(c)}`}
                </span>
                {!c.openedAt && (
                  <button
                    onClick={() => experienceSession ? sendCommand(experienceSession,'unseal',{id:c.id}) : deleteCapsule(c.id)}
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
