import { useEffect, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useAuthStore } from '../stores/useAuthStore'
import { useCallStore } from '../stores/useCallStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { ensureDailyPlay } from '../lib/playGenerator'
import { startCall } from '../lib/calls'
import { acceptLinkRequest, declineLinkRequest } from '../lib/partnerLink'
import NudgeBar from './NudgeBar'
import DailyQuestion from './DailyQuestion'
import PromptDeck from './PromptDeck'
import AnswersCalendar from './AnswersCalendar'
import PassBall from './PassBall'
import SillyDeck from './SillyDeck'
import TwoTruths from './TwoTruths'
import TeachMe from './TeachMe'
import ExchangeSection from './ExchangeSection'
import QuestsSection from './QuestsSection'
import WeeklyDigestCard from './WeeklyDigestCard'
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
  const profile = useAuthStore((s) => s.profile)
  const incomingLinkRequests = useAuthStore((s) => s.incomingLinkRequests)
  const callPhase = useCallStore((s) => s.phase)

  // Incoming link requests addressed to me (link type only — unlink requests
  // are auto-consumed by the listener in lib/partnerLink).
  const pendingLinkRequest = (incomingLinkRequests || []).find((r) => r.type === 'link')
  const [requestBusy, setRequestBusy] = useState(false)

  const handleCall = (type) => {
    if (callPhase !== 'idle') return
    // Demo/unlinked accounts get a UI preview inside startCall.
    startCall(type)
  }

  const handleAcceptRequest = async () => {
    if (!pendingLinkRequest || requestBusy) return
    setRequestBusy(true)
    try {
      await acceptLinkRequest(pendingLinkRequest)
    } finally {
      setRequestBusy(false)
    }
  }

  const handleDeclineRequest = async () => {
    if (!pendingLinkRequest || requestBusy) return
    setRequestBusy(true)
    try {
      await declineLinkRequest(pendingLinkRequest)
    } finally {
      setRequestBusy(false)
    }
  }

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
    <div className="h-full overflow-y-auto app-scrollbar px-4 sm:px-6 pt-10 sm:pt-14 pb-3">
      <div className="max-w-2xl min-h-full mx-auto flex flex-col gap-8 sm:gap-10">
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

        {/* Incoming partner-link request */}
        {pendingLinkRequest && (
          <div className="glass-card rounded-[var(--radius-lg)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 panel-scale">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-full app-accent-bg flex items-center justify-center text-lg font-semibold flex-shrink-0">
                {(pendingLinkRequest.fromName || '?').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-display text-[15px] app-text-primary truncate">
                  {pendingLinkRequest.fromName} wants to link with you
                </div>
                <div className="text-[12px] app-text-meta truncate">@{pendingLinkRequest.fromUsername}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={handleAcceptRequest}
                disabled={requestBusy}
                className="px-4 py-2 rounded-full text-[13px] font-medium app-accent-bg app-accent-hover-bg disabled:opacity-50 app-shadow-sm transition-all press-scale"
              >
                Accept
              </button>
              <button
                onClick={handleDeclineRequest}
                disabled={requestBusy}
                className="px-4 py-2 rounded-full text-[13px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary disabled:opacity-50 transition-all press-scale"
              >
                Decline
              </button>
            </div>
          </div>
        )}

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

        {/* Your week: staie's celebratory digest */}
        <WeeklyDigestCard />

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
            onClick={() => togglePlay('silly')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'silly'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🤪</span> Silly
          </button>
          <button
            onClick={() => togglePlay('twoTruths')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'twoTruths'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🤥</span> Two truths
          </button>
          <button
            onClick={() => togglePlay('teachMe')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'teachMe'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🌍</span> Teach me
          </button>
          <button
            onClick={() => togglePlay('passball')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'passball'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🏀</span> Pass the ball
          </button>
          <button
            onClick={() => togglePlay('question')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'question'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>❓</span> Duo question
          </button>
          <button
            onClick={() => togglePlay('prompt')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'prompt'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🎲</span> Draw a prompt
          </button>
          <button
            onClick={() => togglePlay('capsule')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'capsule'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>🔒</span> Time capsule
          </button>
          <button
            onClick={() => togglePlay('answers')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all press-scale ${
              activePlay === 'answers'
                ? 'app-accent-bg'
                : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
            }`}
          >
            <span>📅</span> Our answers
          </button>
        </div>

        {/* Only one initiated thing on the table at a time */}
        {activePlay === 'question' && <DailyQuestion />}
        {activePlay === 'prompt' && <PromptDeck />}
        {activePlay === 'capsule' && <TimeCapsule />}
        {activePlay === 'answers' && <AnswersCalendar />}
        {activePlay === 'passball' && <PassBall />}
        {activePlay === 'silly' && <SillyDeck />}
        {activePlay === 'twoTruths' && <TwoTruths />}
        {activePlay === 'teachMe' && <TeachMe />}

        {/* The Exchange: token-based asks between you two */}
        <ExchangeSection />

        {/* Cooperative weekly quests */}
        <QuestsSection />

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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium app-accent-bg app-shadow press-scale"
            >
              Start in Deep
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
            </button>
          </div>
        )}

        {/* Partner hint for solo accounts */}
        {!partner && (
          <p className="text-center text-[12px] app-text-meta">
            This is where the two of you will play. Invite your partner to unlock it fully.
          </p>
        )}

        {/* Calls: last row, pushed to the far bottom of the screen;
            voice (own-bubble violet glass) + video (accent glass) */}
        <div className="mt-auto flex items-start justify-center gap-10 pt-6 pb-1">
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={() => handleCall('voice')}
              title="Voice call"
              className="w-14 h-14 rounded-full glass-card hover:ring-1 hover:ring-[var(--border-strong)] app-text-primary flex items-center justify-center transition-all press-scale"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
            </button>
            <span className="text-[11px] app-text-meta">Voice</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={() => handleCall('video')}
              title="Video call"
              className="w-14 h-14 rounded-full app-accent-bg app-accent-hover-bg flex items-center justify-center transition-all press-scale"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 7l-7 5 7 5V7z"/>
                <rect x="1" y="5" width="15" height="14" rx="2"/>
              </svg>
            </button>
            <span className="text-[11px] app-text-meta">Video</span>
          </div>
        </div>
      </div>
    </div>
  )
}
