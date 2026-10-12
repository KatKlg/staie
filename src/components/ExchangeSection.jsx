import { useEffect, useMemo, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { KIND_META } from './TimeCapsule'
import NotifBadge from './NotifBadge'
import {
  TIERS,
  TIER_COST,
  TIER_LABEL,
  TIER_EMOJI,
  TIER_HINT,
  DECLINE_COST,
  currentWeekKey,
  suggestionsFresh,
  fetchExchangeSuggestions,
} from '../lib/exchangeEngine'

function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function TokenIcon({ size }) {
  return (
    <img
      src="/diamond-heart.png"
      alt="diamond"
      className="inline-block select-none"
      style={{
        width: size ? `${size}px` : '1.6em',
        height: size ? `${size}px` : '1.6em',
        verticalAlign: '-0.3em',
        filter: 'drop-shadow(0 0 5px rgba(168, 150, 255, 0.45))',
      }}
      draggable="false"
    />
  )
}

export default function ExchangeSection() {
  const {
    participants, currentUserId, tokenBalances, exchanges,
    exchangeSuggestions, setExchangeSuggestions,
    createExchange, acceptExchange, declineExchange,
    counterExchange, acceptCounter, declineCounter, completeExchange,
  } = useBridgeStore()

  const partner = participants.find((p) => p.id !== currentUserId)
  const balance = tokenBalances[currentUserId] || 0

  const [tab, setTab] = useState('inbox')

  const incoming = useMemo(
    () => exchanges
      .filter((e) => e.toId === currentUserId && ['pending', 'accepted'].includes(e.status))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [exchanges, currentUserId]
  )

  const outgoing = useMemo(
    () => exchanges
      .filter((e) => e.fromId === currentUserId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [exchanges, currentUserId]
  )

  // NOTE: early return stays below the hooks — a partner linking mid-session
  // flips this branch, and hooks before/after must stay in the same order.
  if (!partner) {
    return (
      <section className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5">
        <div className="font-display text-[16px] sm:text-[17px] app-text-primary mb-2">The Exchange</div>
        <p className="text-[13px] app-text-secondary text-center py-4">
          Diamonds, asks, and counter-offers unlock when your partner joins.
        </p>
      </section>
    )
  }

  const actionableCount = incoming.filter((e) => e.status === 'pending').length

  const tabs = [
    { key: 'inbox', label: `For you${actionableCount ? ` · ${actionableCount}` : ''}` },
    { key: 'ask', label: 'Ask' },
    { key: 'sent', label: `Sent${outgoing.some((e) => e.status === 'countered') ? ' · !' : ''}` },
  ]

  return (
    <section className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="font-display text-[16px] sm:text-[17px] app-text-primary">The Exchange</span>
          <NotifBadge count={actionableCount + outgoing.filter((e) => e.status === 'countered').length} />
        </div>
        <div
          className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-full app-surface-secondary border border-[var(--border)] app-text-primary"
          title="Your diamonds — earn by doing asks; refills to 3 every week"
        >
          <TokenIcon size={26} /> {balance}
        </div>
      </div>

      <div className="flex gap-1 mb-4 app-surface-secondary rounded-full p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
              tab === t.key ? 'app-accent-bg app-shadow-sm' : 'app-text-secondary hover:app-text-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'inbox' && <InboxTab items={incoming} partnerName={partner?.name} />}
      {tab === 'ask' && (
        <AskTab
          balance={balance}
          partner={partner}
          suggestions={exchangeSuggestions}
          setSuggestions={setExchangeSuggestions}
          onSend={createExchange}
        />
      )}
      {tab === 'sent' && <SentTab items={outgoing} partnerName={partner?.name} onAcceptCounter={acceptCounter} onDeclineCounter={declineCounter} />}
    </section>
  )
}

// ---------------- Inbox ----------------

function InboxTab({ items, partnerName }) {
  const { acceptExchange, declineExchange, counterExchange, completeExchange, tokenBalances, currentUserId, declineAllowance } = useBridgeStore()
  const [counterFor, setCounterFor] = useState(null)
  const [counterTier, setCounterTier] = useState('light')
  const [counterText, setCounterText] = useState('')
  const [replyFor, setReplyFor] = useState(null)
  const [replyText, setReplyText] = useState('')
  const balance = tokenBalances[currentUserId] || 0
  const freeDecline = !(declineAllowance?.week === currentWeekKey() && declineAllowance.used.includes(currentUserId))

  const submitCounter = (id) => {
    if (!counterText.trim()) return
    counterExchange(id, { tier: counterTier, content: counterText })
    setCounterFor(null)
    setCounterText('')
    setCounterTier('light')
  }

  const submitComplete = (id) => {
    completeExchange(id, replyText)
    setReplyFor(null)
    setReplyText('')
  }

  if (items.length === 0) {
    return (
      <p className="text-[13px] app-text-secondary text-center py-6">
        Nothing waiting for you. When {partnerName} asks you for something, it shows up here — and pays diamonds when you do it.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {items.map((ex) => (
        <div key={ex.id} className="rounded-[var(--radius)] app-surface-secondary p-3.5">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <TierBadge tier={ex.tier} />
            <span className="text-[10px] app-text-meta flex-shrink-0">{timeAgo(ex.createdAt)}</span>
          </div>
          <p className="text-[14px] app-text-primary leading-relaxed mb-3">{ex.content}</p>

          {ex.status === 'pending' && counterFor !== ex.id && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => acceptExchange(ex.id)} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale app-shadow-sm">
                Accept
              </button>
              <button
                onClick={() => { setCounterFor(ex.id); setCounterTier(ex.tier); setCounterText(ex.content) }}
                className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-surface-tertiary app-text-primary press-scale"
              >
                Counter
              </button>
              <button
                onClick={() => declineExchange(ex.id)}
                disabled={!freeDecline && balance < DECLINE_COST}
                title={
                  freeDecline
                    ? 'Your first decline each week is free'
                    : balance < DECLINE_COST
                      ? `Declining costs ${DECLINE_COST} diamond — you don't have enough`
                      : `Declining costs ${DECLINE_COST} diamond`
                }
                className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-surface-tertiary app-text-secondary hover:app-danger press-scale disabled:opacity-40 disabled:pointer-events-none"
              >
                {freeDecline ? 'Decline (free)' : <>Decline (−{DECLINE_COST}<TokenIcon />)</>}
              </button>
            </div>
          )}

          {ex.status === 'pending' && counterFor === ex.id && (
            <CounterEditor
              tier={counterTier}
              setTier={setCounterTier}
              text={counterText}
              setText={setCounterText}
              onSubmit={() => submitCounter(ex.id)}
              onCancel={() => { setCounterFor(null); setCounterText(''); setCounterTier('light') }}
            />
          )}

          {ex.status === 'accepted' && replyFor !== ex.id && (
            <div>
              <span className="text-[11px] font-medium app-text-ai">Accepted — your turn</span>
              <div className="mt-2">
                <button onClick={() => setReplyFor(ex.id)} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale app-shadow-sm">
                  Mark done (+{ex.cost}<TokenIcon />)
                </button>
              </div>
            </div>
          )}

          {ex.status === 'accepted' && replyFor === ex.id && (
            <div>
              <textarea
                autoFocus
                rows={2}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Your reply — a sentence, a photo note, whatever fulfills the ask…"
                className="w-full text-[13px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2 outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none placeholder:app-text-meta"
              />
              <div className="flex gap-2 mt-2">
                <button onClick={() => submitComplete(ex.id)} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale app-shadow-sm">
                  Done (+{ex.cost}<TokenIcon />)
                </button>
                <button onClick={() => { setReplyFor(null); setReplyText('') }} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-surface-tertiary app-text-secondary press-scale">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------- Ask ----------------

function AskTab({ balance, partner, suggestions, setSuggestions, onSend }) {
  const { spaces, threads, turns, participants, memoryFacts, exchanges, exchangeSuggestions, createCapsule } = useBridgeStore()
  const [tier, setTier] = useState('light')
  const [text, setText] = useState('')
  const [attachCapsule, setAttachCapsule] = useState(false)
  const [capsuleKind, setCapsuleKind] = useState('message')
  const [capsuleText, setCapsuleText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const cost = TIER_COST[tier]
  const canAfford = balance >= cost
  const ready = text.trim().length > 0 && canAfford

  useEffect(() => {
    if (!suggestionsFresh(suggestions) && !loading) {
      setLoading(true)
      fetchExchangeSuggestions({ participants, spaces, turns, threads, memoryFacts, exchanges, exchangeSuggestions })
        .then((result) => setSuggestions(result))
        .catch(() => setError("Couldn't load suggestions — you can still write your own."))
        .finally(() => setLoading(false))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const send = () => {
    if (!ready || !partner) return
    const ex = onSend({ toId: partner.id, tier, content: text })
    const reward = capsuleText.trim()
    if (ex && attachCapsule && reward) {
      createCapsule({
        toId: partner.id,
        kind: capsuleKind,
        text: reward,
        unlockType: 'ask',
        unlockAt: null,
        exchangeId: ex.id,
      })
    }
    setText('')
    setCapsuleText('')
    setAttachCapsule(false)
  }

  const tierSuggestions = suggestions?.[tier] || []

  return (
    <div>
      {/* Tier picker */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {TIERS.map((t) => (
          <button
            key={t}
            onClick={() => setTier(t)}
            className={`rounded-[var(--radius)] p-2.5 text-center transition-all press-scale border ${
              tier === t
                ? 'app-accent-light border-[var(--accent)]'
                : 'app-surface-secondary border-transparent hover:border-[var(--border)]'
            }`}
          >
            <div className="text-lg mb-0.5">{TIER_EMOJI[t]}</div>
            <div className="text-[12px] font-semibold app-text-primary">{TIER_LABEL[t]}</div>
            <div className="text-[10px] app-text-meta">{TIER_COST[t]}<TokenIcon /></div>
          </button>
        ))}
      </div>
      <p className="text-[11px] app-text-meta mb-4 -mt-2">{TIER_HINT[tier]}</p>

      {/* Suggestions */}
      <div className="mb-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-2">
          Suggested for {partner?.name}
        </div>
        {loading ? (
          <div className="space-y-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-9 rounded-[var(--radius-sm)] app-surface-secondary animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <p className="text-[12px] app-text-meta">{error}</p>
        ) : (
          <div className="space-y-1.5">
            {tierSuggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => setText(s)}
                className={`w-full text-left text-[13px] px-3 py-2 rounded-[var(--radius-sm)] transition-all press-scale ${
                  text === s ? 'app-accent-light app-text-primary' : 'app-surface-secondary app-text-secondary hover:app-text-primary'
                }`}
              >
                {s}
              </button>
            ))}
            {tierSuggestions.length === 0 && (
              <p className="text-[12px] app-text-meta">No suggestions — write your own below.</p>
            )}
          </div>
        )}
      </div>

      {/* Compose */}
      <textarea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`Ask ${partner?.name} for something…`}
        className="w-full text-[13px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2.5 outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none placeholder:app-text-meta"
      />

      {/* Optional capsule reward */}
      {!attachCapsule ? (
        <button
          onClick={() => setAttachCapsule(true)}
          className="mt-2 self-start text-[11px] app-text-meta hover:app-text-secondary transition-colors press-scale"
        >
          + Attach a time capsule as a reward
        </button>
      ) : (
        <div className="mt-2 rounded-[var(--radius)] app-surface-secondary p-3 flex flex-col gap-2 float-up">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider app-text-meta">🔒 Capsule reward</span>
            <button
              onClick={() => { setAttachCapsule(false); setCapsuleText('') }}
              className="text-[11px] app-text-meta hover:app-text-secondary press-scale"
            >
              Remove
            </button>
          </div>
          <div className="flex gap-1.5">
            {Object.entries(KIND_META).map(([k, meta]) => (
              <button
                key={k}
                onClick={() => setCapsuleKind(k)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
                  capsuleKind === k ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
                }`}
              >
                {meta.emoji} {meta.label}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={capsuleText}
            onChange={(e) => setCapsuleText(e.target.value)}
            placeholder={KIND_META[capsuleKind].placeholder}
            className="w-full text-[13px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2.5 outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none placeholder:app-text-meta"
          />
          <p className="text-[11px] app-text-meta">Sealed now — opens for {partner?.name} the moment they complete this ask.</p>
        </div>
      )}

      <div className="flex items-center justify-between mt-3">
        <span className="text-[11px] app-text-meta">
          {canAfford
            ? <>Costs {cost}<TokenIcon /> — {partner?.name} earns {cost}<TokenIcon /> for doing it</>
            : <>You need {cost}<TokenIcon /> but have {balance}<TokenIcon /></>}
        </span>
        <button
          onClick={send}
          disabled={!ready}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg app-shadow-sm press-scale disabled:opacity-40 disabled:pointer-events-none"
        >
          Send ask (−{cost}<TokenIcon />)
        </button>
      </div>
    </div>
  )
}

// ---------------- Sent ----------------

function SentTab({ items, partnerName, onAcceptCounter, onDeclineCounter }) {
  if (items.length === 0) {
    return (
      <p className="text-[13px] app-text-secondary text-center py-6">
        You haven't asked {partnerName} for anything yet. Switch to <span className="font-medium app-text-primary">Ask</span> to spend diamonds on a request.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {items.map((ex) => (
        <div key={ex.id} className="rounded-[var(--radius)] app-surface-secondary p-3.5">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <TierBadge tier={ex.tier} />
            <span className="text-[10px] app-text-meta flex-shrink-0">{timeAgo(ex.createdAt)}</span>
          </div>
          <p className="text-[14px] app-text-primary leading-relaxed">{ex.content}</p>

          {ex.status === 'pending' && (
            <p className="text-[11px] app-text-meta mt-2">Waiting for {partnerName} to accept, counter, or decline…</p>
          )}

          {ex.status === 'countered' && ex.counter && (
            <div className="mt-3 rounded-[var(--radius-sm)] app-surface-tertiary p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider app-text-ai mb-1.5">{partnerName} counter-offered</div>
              <div className="flex items-center gap-2 mb-1">
                <TierBadge tier={ex.counter.tier} />
              </div>
              <p className="text-[13px] app-text-primary leading-relaxed mb-2.5">{ex.counter.content}</p>
              <div className="flex gap-2">
                <button onClick={() => onAcceptCounter(ex.id)} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale app-shadow-sm">
                  Accept counter
                </button>
                <button onClick={() => onDeclineCounter(ex.id)} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-surface-secondary app-text-secondary press-scale">
                  Cancel (refund {ex.cost}<TokenIcon />)
                </button>
              </div>
            </div>
          )}

          {ex.status === 'accepted' && (
            <p className="text-[11px] font-medium app-text-ai mt-2">{partnerName} accepted — they'll deliver soon.</p>
          )}

          {ex.status === 'completed' && (
            <div className="mt-3 rounded-[var(--radius-sm)] app-surface-tertiary p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider app-text-ai mb-1.5">{partnerName} delivered</div>
              <p className="text-[13px] app-text-primary leading-relaxed">{ex.reply || '(no note attached)'}</p>
            </div>
          )}

          {ex.status === 'declined' && (
            <p className="text-[11px] app-text-meta mt-2">Declined — your {ex.cost}<TokenIcon /> was refunded.</p>
          )}

          {ex.status === 'cancelled' && (
            <p className="text-[11px] app-text-meta mt-2">Cancelled — your {ex.cost}<TokenIcon /> was refunded.</p>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------- Shared ----------------

function TierBadge({ tier }) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full app-surface-tertiary app-text-secondary">
      {TIER_EMOJI[tier]} {TIER_LABEL[tier]} · {TIER_COST[tier]}<TokenIcon />
    </span>
  )
}

function CounterEditor({ tier, setTier, text, setText, onSubmit, onCancel }) {
  return (
    <div className="mt-1">
      <div className="flex gap-1.5 mb-2">
        {TIERS.map((t) => (
          <button
            key={t}
            onClick={() => setTier(t)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all press-scale ${
              tier === t ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
            }`}
          >
            {TIER_EMOJI[t]} {TIER_LABEL[t]} · {TIER_COST[t]}<TokenIcon />
          </button>
        ))}
      </div>
      <textarea
        autoFocus
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Propose what you'd do instead…"
        className="w-full text-[13px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2 outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none placeholder:app-text-meta"
      />
      <div className="flex gap-2 mt-2">
        <button onClick={onSubmit} disabled={!text.trim()} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale app-shadow-sm disabled:opacity-40 disabled:pointer-events-none">
          Send counter (free)
        </button>
        <button onClick={onCancel} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-surface-tertiary app-text-secondary press-scale">
          Back
        </button>
      </div>
    </div>
  )
}
