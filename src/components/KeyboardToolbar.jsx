import { useBridgeStore } from '../stores/useBridgeStore'
import { useTurnAnalysis } from '../hooks/useTurnAnalysis'
import { useMemo, useState, useEffect, useRef } from 'react'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { ANALYSIS_VERSION } from '../lib/agentOrchestrator'

// Suggestions come only from the live turn analysis. There is no static
// template fallback on purpose: generic reply lists are exactly what staie
// exists to replace, and quiet beats wrong.

function appendPiece(current, piece) {
  const base = current.trimEnd()
  if (base.length === 0) return piece
  // A piece following a sentence break starts its own sentence.
  const adjusted = /[.!?]$/.test(base) ? piece.charAt(0).toUpperCase() + piece.slice(1) : piece
  return `${base} ${adjusted}`
}

// Turns that have already been (re-)analyzed for replyStrategies this
// session, so seeded/legacy turns trigger the analyst exactly once.
const strategyFetchAttempted = new Set()

export default function KeyboardToolbar({ text, onChange, replyTarget = null }) {
  const {
    turns,
    selectedThreadId,
    spaces,
    selectedSpaceId,
    currentUserId,
    participants,
    recordChipInsert,
    recordShownStarters,
  } = useBridgeStore()
  const { analyze, continueReplyDraft } = useTurnAnalysis()
  const currentSpace = spaces.find((s) => s.id === selectedSpaceId)

  const [phase, setPhase] = useState('strategies') // strategies | starters | continuations
  const [activeStrategy, setActiveStrategy] = useState(null)
  const [continuations, setContinuations] = useState([])
  const [loading, setLoading] = useState(false)
  const requestSeq = useRef(0)

  const threadTurns = useMemo(
    () => sortByCreatedAt(turns.filter((t) => t.threadId === selectedThreadId)),
    [turns, selectedThreadId]
  )
  // A quoted message takes precedence over the partner's latest message.
  const targetTurn = useMemo(() => {
    if (replyTarget) return replyTarget.user !== currentUserId ? replyTarget : null
    for (let i = threadTurns.length - 1; i >= 0; i--) {
      if (threadTurns[i].user !== currentUserId) return threadTurns[i]
    }
    return null
  }, [threadTurns, currentUserId, replyTarget])

  const lastOwnTurn = useMemo(() => {
    for (let i = threadTurns.length - 1; i >= 0; i--) {
      if (threadTurns[i].user === currentUserId) return threadTurns[i]
    }
    return null
  }, [threadTurns, currentUserId])

  // Once you've replied to their latest message, the bar goes quiet until
  // they answer. Stale suggestions lingering after your own reply read as
  // noise and repeat things you already said.
  const answeredTarget = Boolean(
    !replyTarget && targetTurn && lastOwnTurn && threadTurns.indexOf(lastOwnTurn) > threadTurns.indexOf(targetTurn)
  )

  // Three states: null = turn not analyzed yet (stay quiet until it lands),
  // [] = analyzed and the exchange reads as closed (stay quiet),
  // non-empty = per-turn strategies.
  const strategies = useMemo(() => {
    if (targetTurn?.analysis?.version !== ANALYSIS_VERSION) return null
    const s = targetTurn?.analysis?.replyStrategies
    if (!Array.isArray(s)) return null
    return s
  }, [targetTurn])

  const targetName = participants.find((p) => p.id === targetTurn?.user)?.name || 'them'

  // Register what the bar puts on screen so future analyses never re-offer
  // the same joke, callback, or opener.
  useEffect(() => {
    if (strategies && strategies.length > 0) {
      recordShownStarters(selectedThreadId, strategies)
    }
  }, [strategies, selectedThreadId, recordShownStarters])

  // A new partner message (or a new own send) resets the bar to strategies.
  useEffect(() => {
    requestSeq.current += 1
    setPhase('strategies')
    setActiveStrategy(null)
    setContinuations([])
    setLoading(false)
  }, [targetTurn?.id, lastOwnTurn?.id, replyTarget?.id])

  // Clearing the composer after pieces were inserted (sent or deleted)
  // resets the flow. The starters phase has inserted nothing yet, so an
  // empty composer there must not bounce the user back to strategies.
  useEffect(() => {
    if (phase === 'continuations' && text.trim() === '') {
      setPhase('strategies')
      setActiveStrategy(null)
      setContinuations([])
    }
  }, [text, phase])

  // Analyze the target turn once per session when its analysis is missing or
  // predates the current prompt/context shape (stale cached analyses would
  // otherwise serve outdated suggestions forever). Skip turns you already
  // answered, the bar stays quiet for those anyway. A failure clears the
  // attempt marker so reopening the thread retries instead of staying blank.
  useEffect(() => {
    if (!targetTurn || answeredTarget) return
    if (targetTurn.analysis?.version === ANALYSIS_VERSION) return
    if (strategyFetchAttempted.has(targetTurn.id)) return
    strategyFetchAttempted.add(targetTurn.id)
    const state = useBridgeStore.getState()
    analyze(targetTurn, {
      sharedNotes: state.sharedNotes.filter((c) => c.agreed).map((c) => c.text),
      learnings: state.learnings.map((d) => d.text),
    }).catch(() => {
      strategyFetchAttempted.delete(targetTurn.id)
    })
  }, [targetTurn, answeredTarget, analyze])

  const fetchContinuations = async (draft, strategyLabel) => {
    const seq = ++requestSeq.current
    setLoading(true)
    const pieces = await continueReplyDraft(draft, strategyLabel, selectedThreadId, replyTarget?.id)
    if (seq !== requestSeq.current) return // a newer tap superseded this one
    setContinuations(pieces)
    setLoading(false)
  }

  const handleStrategyTap = (strategy) => {
    setActiveStrategy(strategy)
    setContinuations([])
    setPhase('starters')
  }

  const handleStarterTap = (starter) => {
    const next = appendPiece(text, starter)
    onChange(next)
    recordChipInsert({
      key: `starter:${activeStrategy?.label || ''}`,
      label: starter,
      prefix: starter,
      threadId: selectedThreadId,
      chipKind: 'starter',
      strategy: activeStrategy?.label || null,
    })
    setPhase('continuations')
    fetchContinuations(next, activeStrategy?.label)
  }

  const handleContinuationTap = (piece) => {
    const next = appendPiece(text, piece)
    onChange(next)
    recordChipInsert({
      key: 'continuation',
      label: piece,
      prefix: piece,
      threadId: selectedThreadId,
      chipKind: 'continuation',
      strategy: activeStrategy?.label || null,
    })
    fetchContinuations(next, activeStrategy?.label)
  }

  const handleBack = () => {
    if (phase === 'continuations') {
      setPhase('starters')
      setContinuations([])
    } else {
      setPhase('strategies')
      setActiveStrategy(null)
    }
  }

  const chipClass =
    'flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium border border-[var(--border)] app-surface-secondary app-text-primary hover:app-surface-tertiary transition-all press-scale app-shadow-sm'

  if (!targetTurn && replyTarget) return null

  if (!targetTurn) {
    return (
      <div className="text-[11px] app-text-meta mb-2">
        Send a message to get response suggestions.
      </div>
    )
  }

  // Once you've answered their latest, the bar goes fully quiet until they
  // reply. No waiting states, no "wrapped up" notices: quiet means quiet.
  if (answeredTarget) return null

  if (!strategies || strategies.length === 0) return null

  return (
    <div className="mb-2">
      <div className="flex items-center gap-1.5 overflow-x-auto app-scrollbar pb-1">
        {phase !== 'strategies' && (
          <button
            onClick={handleBack}
            className={`${chipClass} app-text-secondary`}
            title="Back"
          >
            ‹
          </button>
        )}

        {phase === 'strategies' && strategies !== null && strategies.map((s) => (
          <button
            key={s.label}
            onClick={() => handleStrategyTap(s)}
            className={chipClass}
          >
            <span className="text-[13px]">{s.icon}</span>
            {s.label}
          </button>
        ))}

        {phase === 'starters' && activeStrategy?.starters.map((starter) => (
          <button
            key={starter}
            onClick={() => handleStarterTap(starter)}
            className={chipClass}
          >
            {starter}
          </button>
        ))}

        {phase === 'continuations' && continuations.map((piece) => (
          <button
            key={piece}
            onClick={() => handleContinuationTap(piece)}
            className={chipClass}
          >
            {piece}
          </button>
        ))}

        {phase === 'continuations' && loading && (
          <span className="flex-shrink-0 inline-flex items-center px-3 py-1.5 text-[12px] app-text-meta animate-pulse">
            ···
          </span>
        )}
      </div>
      <p className="text-[11px] app-text-meta mt-1">
        Suggestions for replying to {targetName} in {currentSpace?.name || 'this space'}
      </p>
    </div>
  )
}
