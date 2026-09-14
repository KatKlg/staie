import { useEffect, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { ensureDailyPlay } from '../lib/playGenerator'
import NudgeBar from './NudgeBar'
import DailyQuestion from './DailyQuestion'
import PromptDeck from './PromptDeck'
import ExchangeSection from './ExchangeSection'
import TimeCapsule, { capsuleUnlocked } from './TimeCapsule'

const NUDGE_VERBS = {
  wave: (name) => `${name} waved 👋`,
  hug: (name) => `${name} sent a hug 🤗`,
  thinking: (name) => `${name} is thinking of you 💭`,
  miss: (name) => `${name} misses you 🌙`,
}

function timeAgo(iso) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export default function HomeSpace() {
  const { spaces, threads, turns, participants, currentUserId, play, capsules, exchanges, setSpace, selectThread, selectTurn } =
    useBridgeStore()

  useEffect(() => {
    ensureDailyPlay()
  }, [])

  // Most recent active thread to suggest continuing
  const continueThread = threads
    .filter((t) => t.state === 'open' || t.state === 'active')
    .sort((a, b) => {
      const aTurns = sortByCreatedAt(turns.filter((turn) => turn.threadId === a.id), 'desc')
      const bTurns = sortByCreatedAt(turns.filter((turn) => turn.threadId === b.id), 'desc')
      const aTime = aTurns[0]?.createdAt ? new Date(aTurns[0].createdAt).getTime() : 0
      const bTime = bTurns[0]?.createdAt ? new Date(bTurns[0].createdAt).getTime() : 0
      return bTime - aTime
    })[0]

  const continueSpace = spaces.find((s) => s.id === continueThread?.spaceId)

  const handleContinue = () => {
    if (!continueThread) return
    selectThread(continueThread.id)
    selectTurn(null)
    setSpace(continueThread.spaceId)
  }

  const partner = participants.find((p) => p.id !== currentUserId)

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 18) return 'Good afternoon'
    return 'Good evening'
  }

  const recentNudges = (play?.nudges || [])
    .filter((n) => Date.now() - new Date(n.createdAt).getTime() < 24 * 60 * 60 * 1000)
    .slice(0, 2)
  const nudgeText = (nudge) => {
    const from = participants.find((p) => p.id === nudge.from)
    const verb = NUDGE_VERBS[nudge.type] || ((name) => `${name} says hi ✨`)
    return verb(from?.name || 'Someone')
  }

  // Content that is already in play surfaces on its own; untouched content
  // waits behind an initiation tap.
  const questionInPlay = Boolean(
    play?.question && Object.keys(play.question.answers || {}).length > 0
  )
  const capsuleForMe = (capsules || []).filter((c) => c.toId === currentUserId && !c.openedAt)
  const capsuleReady = capsuleForMe.some((c) => capsuleUnlocked(c, exchanges))
  const capsuleSealed = capsuleForMe.length > 0 && !capsuleReady
  const [activePlay, setActivePlay] = useState(
    questionInPlay ? 'question' : capsuleReady ? 'capsule' : null
  )

  const togglePlay = (which) => {
    setActivePlay((cur) => (cur === which ? null : which))
  }

  return (
    <div className="h-full overflow-y-auto app-scrollbar px-4 sm:px-6 py-10 sm:py-14">
      <div className="max-w-2xl mx-auto flex flex-col gap-8 sm:gap-10">
        {/* Greeting */}
        <div className="text-center">
          <h1 className="font-display text-4xl sm:text-5xl app-text-primary mb-2">
            {greeting()}
          </h1>
          <p className="text-[15px] sm:text-[16px] app-text-secondary">
            A quiet place to understand each other.
          </p>
        </div>

        {/* Playful one-tap nudges */}
        <NudgeBar />

        {/* Moments: latest nudges between you */}
        {recentNudges.length > 0 && (
          <div className="text-center text-[12px] app-text-meta -mt-4">
            {recentNudges.map((n, i) => (
              <span key={n.id}>
                {i > 0 && <span className="mx-1.5 opacity-50">·</span>}
                {nudgeText(n)} <span className="opacity-60">{timeAgo(n.createdAt)}</span>
              </span>
            ))}
          </div>
        )}

        {/* Capsule teaser: the lock is the invitation */}
        {(capsuleReady || capsuleSealed) && activePlay !== 'capsule' && (
          <button
            onClick={() => setActivePlay('capsule')}
            className="text-center text-[12px] app-text-ai hover:opacity-80 transition-opacity press-scale -mt-3"
          >
            {capsuleReady
              ? `✨ ${partner?.name}'s capsule is ready to open`
              : `🔒 ${partner?.name} sealed something for you`}
          </button>
        )}

        {/* Start something: content waits behind initiation */}
        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            onClick={() => togglePlay('question')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'question'
                ? 'app-accent-bg text-white'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>❓</span> Duo question
          </button>
          <button
            onClick={() => togglePlay('prompt')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'prompt'
                ? 'app-accent-bg text-white'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🎲</span> Draw a prompt
          </button>
          <button
            onClick={() => togglePlay('capsule')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'capsule'
                ? 'app-accent-bg text-white'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🔒</span> Time capsule
          </button>
        </div>

        {/* Only one initiated thing on the table at a time */}
        {activePlay === 'question' && <DailyQuestion />}
        {activePlay === 'prompt' && <PromptDeck />}
        {activePlay === 'capsule' && <TimeCapsule />}

        {/* The Exchange: token-based asks between you two */}
        <ExchangeSection />

        {/* Continue where you left off */}
        {continueThread && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
              Continue where you left off
            </div>
            <button
              onClick={handleContinue}
              className="w-full text-left rounded-[var(--radius-lg)] glass-card p-4 sm:p-5 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale group"
            >
              <div className="flex items-center gap-3">
                <span className="text-xl sm:text-2xl">{continueSpace?.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[15px] sm:text-[16px] app-text-primary truncate">
                    {continueThread.name}
                  </div>
                  <div className="text-[12px] app-text-meta">
                    {continueSpace?.name}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[12px] font-medium app-text-ai group-hover:opacity-80 transition-opacity flex-shrink-0">
                  Continue
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
                </div>
              </div>
            </button>
          </div>
        )}

        {/* Empty state helper */}
        {!continueThread && (
          <div className="text-center">
            <p className="text-[14px] app-text-secondary mb-4">
              Pick a space above to start your first conversation.
            </p>
            <button
              onClick={() => setSpace('deep')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium app-accent-bg text-white app-shadow press-scale"
            >
              Start in Deep
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
            </button>
          </div>
        )}

        {/* Partner hint for solo accounts */}
        {!partner && (
          <p className="text-center text-[12px] app-text-meta">
            This is where the two of you will play — invite your partner to unlock it fully.
          </p>
        )}
      </div>
    </div>
  )
}
