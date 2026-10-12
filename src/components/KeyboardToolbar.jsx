import { useBridgeStore } from '../stores/useBridgeStore'
import { useTurnAnalysis } from '../hooks/useTurnAnalysis'
import { useMemo, useState, useEffect, useRef } from 'react'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

// Static per-room templates are the fallback for turns that have no AI
// analysis yet (very old seeds, or no API key). Analyzed turns get
// per-turn replyStrategies from the analyst instead.
const TEMPLATES = [
  { key: 'acknowledge', label: 'Acknowledge', prefix: 'I hear you. It sounds like...', icon: '👂' },
  { key: 'validate', label: 'Validate', prefix: 'I can understand why that would feel...', icon: '💜' },
  { key: 'ask_more', label: 'Ask more', prefix: 'Can you tell me more about that?', icon: '❓' },
  { key: 'ask_need', label: 'What helps', prefix: 'What would help right now?', icon: '🤝' },
  { key: 'answer', label: 'Answer', prefix: 'To answer your question...', icon: '↩️' },
  { key: 'reflect', label: 'Reflect', prefix: 'So what I am hearing is...', icon: '🪞' },
  { key: 'share', label: 'Share back', prefix: 'Here is what I experienced:', icon: '🌱' },
  { key: 'comfort', label: 'Comfort', prefix: 'I am here with you. ', icon: '🫂' },
  { key: 'pause', label: 'Pause', prefix: 'I need a moment to take this in. ', icon: '⏸️' },
  { key: 'celebrate', label: 'Celebrate', prefix: 'I love that for you! ', icon: '🎉' },
  { key: 'match_energy', label: 'Match energy', prefix: 'That is so exciting! ', icon: '✨' },
  { key: 'vibe', label: 'Vibe check', prefix: 'What does this make you feel?', icon: '🎧' },
  { key: 'listen', label: 'Will listen', prefix: 'I will listen to it. ', icon: '🎵' },
  { key: 'recommend', label: 'Send back', prefix: 'Want me to send you something that matches this?', icon: '↩️' },
  { key: 'photo_story', label: 'What happened', prefix: 'What was happening here?', icon: '📸' },
  { key: 'photo_love', label: 'Love this', prefix: 'This moment is beautiful. ', icon: '❤️' },
  { key: 'rant_land', label: 'Let it land', prefix: 'That sounds really frustrating. ', icon: '🌶️' },
  { key: 'thought_why', label: 'Why now', prefix: 'Interesting, why now?', icon: '💭' },
  { key: 'thought_relate', label: 'I relate', prefix: 'I relate to that. ', icon: '🔗' },
  { key: 'life_follow', label: 'How did it go', prefix: 'How did it go?', icon: '📰' },
  { key: 'life_congrats', label: 'Congrats', prefix: 'Congrats! ', icon: '🎊' },
]

const SPACE_DEFAULTS = {
  music: ['vibe', 'listen', 'recommend', 'share'],
  photos: ['photo_love', 'photo_story', 'share', 'ask_more'],
  rants: ['rant_land', 'validate', 'ask_need', 'comfort'],
  thoughts: ['thought_why', 'thought_relate', 'ask_more', 'reflect'],
  life: ['life_follow', 'life_congrats', 'ask_more', 'share'],
  deep: ['acknowledge', 'reflect', 'ask_more', 'share'],
}

const EMOTION_SUGGESTIONS = {
  frustrated: ['rant_land', 'validate', 'ask_need', 'pause'],
  angry: ['rant_land', 'validate', 'pause', 'ask_need'],
  sad: ['comfort', 'validate', 'ask_need', 'share'],
  lonely: ['comfort', 'validate', 'ask_more', 'share'],
  discouraged: ['comfort', 'validate', 'ask_need', 'share'],
  overwhelm: ['comfort', 'pause', 'ask_need', 'validate'],
  happy: ['celebrate', 'match_energy', 'ask_more', 'share'],
  excited: ['celebrate', 'match_energy', 'ask_more', 'share'],
  relieved: ['celebrate', 'ask_more', 'share', 'comfort'],
  anxious: ['comfort', 'validate', 'pause', 'ask_need'],
  scared: ['comfort', 'validate', 'pause', 'ask_need'],
  worried: ['comfort', 'validate', 'ask_need', 'ask_more'],
}

const MOVE_SUGGESTIONS = {
  'Asking': ['answer', 'reflect', 'ask_more'],
  'Questioning': ['answer', 'reflect', 'ask_more'],
  'Sharing experience': ['acknowledge', 'ask_more', 'share'],
  'Explaining / Clarifying': ['acknowledge', 'reflect', 'ask_more'],
  'Validating': ['validate', 'share', 'ask_more'],
  'Requesting change': ['acknowledge', 'ask_need', 'reflect'],
  'Repairing': ['acknowledge', 'validate', 'ask_need'],
  'Defending intention': ['acknowledge', 'validate', 'reflect'],
}

function getEmotionSuggestions(emotion = '') {
  const e = emotion.toLowerCase()
  for (const [keyword, keys] of Object.entries(EMOTION_SUGGESTIONS)) {
    if (e.includes(keyword)) return keys
  }
  return []
}

function getMoveSuggestions(moves = []) {
  const seen = new Set()
  const result = []
  for (const move of moves) {
    for (const key of (MOVE_SUGGESTIONS[move] || [])) {
      if (!seen.has(key)) {
        seen.add(key)
        result.push(key)
      }
    }
  }
  return result
}

function getResponseSuggestions(lastTurn, space) {
  if (!lastTurn) return []
  const analysis = lastTurn.analysis || {}
  const candidates = []

  // Space-specific defaults first (so they always feel relevant to the room)
  candidates.push(...(SPACE_DEFAULTS[space?.id] || SPACE_DEFAULTS.deep))

  // Then add suggestions based on the actual analysis
  candidates.push(...getEmotionSuggestions(analysis.emotion))
  candidates.push(...getMoveSuggestions(analysis.moves))

  // Deduplicate while preserving order, keep max 4
  const seen = new Set()
  const ordered = []
  for (const key of candidates) {
    if (!seen.has(key)) {
      seen.add(key)
      ordered.push(key)
    }
  }
  return ordered.slice(0, 4)
}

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

export default function KeyboardToolbar({ text, onChange }) {
  const {
    turns,
    selectedThreadId,
    spaces,
    selectedSpaceId,
    currentUserId,
    participants,
    recordChipInsert,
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
  // Suggestions answer the partner's latest message, whoever sent last overall.
  const targetTurn = useMemo(() => {
    for (let i = threadTurns.length - 1; i >= 0; i--) {
      if (threadTurns[i].user !== currentUserId) return threadTurns[i]
    }
    return null
  }, [threadTurns, currentUserId])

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
    targetTurn && lastOwnTurn && threadTurns.indexOf(lastOwnTurn) > threadTurns.indexOf(targetTurn)
  )

  // Three states: null = turn not analyzed yet (show static fallback),
  // [] = analyzed and the exchange reads as closed (stay quiet),
  // non-empty = per-turn strategies.
  const strategies = useMemo(() => {
    const s = targetTurn?.analysis?.replyStrategies
    if (!Array.isArray(s)) return null
    return s
  }, [targetTurn])

  const targetName = participants.find((p) => p.id === targetTurn?.user)?.name || 'them'

  // A new partner message resets the bar to the strategy phase.
  useEffect(() => {
    setPhase('strategies')
    setActiveStrategy(null)
    setContinuations([])
  }, [targetTurn?.id])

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

  // Seeded or legacy turns have no strategies: analyze them once so the bar
  // lights up without anyone having to send first. Skip turns you already
  // answered, the bar stays quiet for those anyway.
  useEffect(() => {
    if (!targetTurn || strategies !== null || answeredTarget) return
    if (strategyFetchAttempted.has(targetTurn.id)) return
    strategyFetchAttempted.add(targetTurn.id)
    const state = useBridgeStore.getState()
    analyze(targetTurn, {
      sharedNotes: state.sharedNotes.filter((c) => c.agreed).map((c) => c.text),
      learnings: state.learnings.map((d) => d.text),
    }).catch(() => {})
  }, [targetTurn, strategies, answeredTarget, analyze])

  const fetchContinuations = async (draft, strategyLabel) => {
    const seq = ++requestSeq.current
    setLoading(true)
    const pieces = await continueReplyDraft(draft, strategyLabel, selectedThreadId)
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

  if (!targetTurn) {
    return (
      <div className="text-[11px] app-text-meta mb-2">
        Send a message to get response suggestions.
      </div>
    )
  }

  if (answeredTarget) {
    return (
      <div className="text-[11px] app-text-meta mb-2">
        Waiting for {targetName} to reply.
      </div>
    )
  }

  if (strategies !== null && strategies.length === 0) {
    return (
      <div className="text-[11px] app-text-meta mb-2">
        This exchange reads as wrapped up.
      </div>
    )
  }

  const chipClass =
    'flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium border border-[var(--border)] app-surface-secondary app-text-primary hover:app-surface-tertiary transition-all press-scale app-shadow-sm'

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

        {phase === 'strategies' && !strategies && getResponseSuggestions(targetTurn, currentSpace)
          .map((key) => TEMPLATES.find((t) => t.key === key))
          .filter(Boolean)
          .map((s) => (
            <button
              key={s.key}
              onClick={() => {
                const separator = text.trim().length > 0 ? '\n\n' : ''
                onChange(`${text.trim()}${separator}${s.prefix} `.trimStart())
                recordChipInsert({ key: s.key, label: s.label, prefix: s.prefix, threadId: selectedThreadId })
              }}
              className={chipClass}
              title={s.prefix}
            >
              <span className="text-[13px]">{s.icon}</span>
              {s.label}
            </button>
          ))}
      </div>
      <p className="text-[11px] app-text-meta mt-1">
        Suggestions for replying to {targetName} in {currentSpace?.name || 'this space'}
      </p>
    </div>
  )
}
