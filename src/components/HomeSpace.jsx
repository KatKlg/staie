import { useEffect, useRef, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useAuthStore } from '../stores/useAuthStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { ensureDailyPlay } from '../lib/playGenerator'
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
import HomeActions from './HomeActions'
import { playEvents } from '../../functions/activityEvents.mjs'
import { activityAttributes, useVisibleActivity } from '../hooks/useVisibleActivity'

const PLAY_SECTIONS = new Set(['question', 'capsule', 'passball', 'twoTruths', 'teachMe'])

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

// Digest, quests, and exchange in one tabbed card: the weekly layer stays
// one tap away without stacking three big cards down the page.
function ThisWeek({ target }) {
  const [tab, setTab] = useState('quests')
  useEffect(() => {
    if (target) setTab('exchange')
  }, [target])
  const tabs = [
    { key: 'quests', label: 'Quests' },
    { key: 'digest', label: 'Your week' },
    { key: 'exchange', label: 'Exchange' },
  ]
  return (
    <div data-activity-section="exchange" data-activity-section-visible={tab === 'exchange' ? '' : undefined}>
      <div className="flex justify-center mb-3">
        <nav className="app-surface-secondary rounded-full p-1 flex gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
                tab === t.key ? 'app-accent-bg app-shadow-sm' : 'app-text-secondary hover:app-text-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>
      {tab === 'quests' && <QuestsSection />}
      {tab === 'digest' && <WeeklyDigestCard />}
      {tab === 'exchange' && <ExchangeSection activityTarget={target} />}
    </div>
  )
}

function PlayTile({ emoji, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 rounded-[var(--radius)] py-3 px-1 transition-all press-scale border ${
        active
          ? 'app-accent-light border-[var(--accent)]'
          : 'glass-card border-transparent hover:ring-1 hover:ring-[var(--border-strong)]'
      }`}
    >
      <span className="text-xl leading-none">{emoji}</span>
      <span className="text-[11px] font-medium app-text-primary leading-tight text-center">{label}</span>
    </button>
  )
}

export default function HomeSpace({ activeContact }) {
  const { spaces, threads, turns, participants, currentUserId, play, capsules, exchanges, setSpace, selectThread, selectTurn } =
    useBridgeStore()
  const homeActivity = useBridgeStore((state) => state.homeActivity)
  const scrollRef = useRef(null)
  useVisibleActivity(scrollRef)
  const profile = useAuthStore((s) => s.profile)
  const isDemo = useAuthStore((s) => s.status === 'demo')
  const incomingLinkRequests = useAuthStore((s) => s.incomingLinkRequests)

  // Incoming link requests addressed to me (link type only — unlink requests
  // are auto-consumed by the listener in lib/partnerLink).
  const linkRequests = (incomingLinkRequests || []).filter((request) => request.type === 'link')
  const pendingLinkRequest = (homeActivity?.section === 'links' && linkRequests.find((request) => request.id === homeActivity.id))
    || linkRequests[0]
  const [requestBusy, setRequestBusy] = useState(false)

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
  // The greeting addresses the person holding the phone. Full stop.
  const myName = profile?.displayName || profile?.username
    || participants.find((p) => p.id === currentUserId)?.name

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 18) return 'Good afternoon'
    return 'Good evening'
  }

  const recentNudges = (play?.nudges || [])
    .filter((n) => Date.now() - new Date(n.createdAt).getTime() < 24 * 60 * 60 * 1000)
    .slice(0, 2)
  const targetedNudge = homeActivity?.section === 'nudges' && play?.nudges?.find((nudge) => nudge.id === homeActivity.id)
  if (targetedNudge && !recentNudges.some((nudge) => nudge.id === targetedNudge.id)) recentNudges.push(targetedNudge)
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
    questionInPlay ? 'question' : capsuleReady ? 'capsule' : 'question'
  )
  const playableEvents = playEvents(play, participants).filter((event) => event.to === currentUserId)
  const playSection = (section, targetId) => {
    const event = playableEvents.find((item) => item.section === section && item.targetId === targetId)
    return { 'data-activity-section': section, 'data-activity-section-visible': '', ...(event ? activityAttributes(event.id, event.at) : {}) }
  }
  const passRoundId = homeActivity?.section === 'passball' && homeActivity.id
    ? homeActivity.id
    : play?.passBall?.id || play?.archive?.findLast((entry) => entry.kind === 'passBall')?.id
  const questionId = (homeActivity?.section === 'question' && homeActivity.id)
    || play?.question?.id || play?.question?.date || play?.question?.text
  const truthRoundId = (homeActivity?.section === 'twoTruths' && homeActivity.id) || play?.twoTruths?.id

  useEffect(() => {
    if (PLAY_SECTIONS.has(homeActivity?.section)) setActivePlay(homeActivity.section)
  }, [homeActivity])

  useEffect(() => {
    const root = scrollRef.current
    const { section, id } = homeActivity || {}
    if (!root || !section || section === 'feed') return
    const sectionTarget = `[data-activity-section="${CSS.escape(section)}"]`
    const itemTarget = id ? `${sectionTarget} [data-activity-target="${CSS.escape(String(id))}"]` : null
    let scrolled = null
    const reveal = () => {
      const item = itemTarget && root.querySelector(itemTarget)
      const target = item || root.querySelector(`${sectionTarget}[data-activity-section-visible]`)
      if (!target || target === scrolled) return
      scrolled = target
      target.scrollIntoView({ block: 'center' })
      if (item || !itemTarget) observer.disconnect()
    }
    const observer = new MutationObserver(reveal)
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-activity-section-visible'] })
    reveal()
    return () => observer.disconnect()
  }, [homeActivity])

  const togglePlay = (which) => {
    setActivePlay((cur) => (cur === which ? null : which))
  }

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto app-scrollbar px-4 sm:px-6 pt-10 sm:pt-14 pb-3">
      <div className="max-w-2xl min-h-full mx-auto flex flex-col gap-5 sm:gap-6">
        {/* Compact header: greeting + moments in one breath */}
        <div className="text-center">
          <h1 className="font-display text-2xl sm:text-3xl app-text-primary">
            {greeting()}{myName ? `, ${myName}` : ''} 💜
          </h1>
        </div>

        {/* Playful one-tap nudges */}
        <NudgeBar />

        {/* Incoming partner-link request */}
        {pendingLinkRequest && (
          <div data-activity-section="links" data-activity-section-visible className="glass-card rounded-[var(--radius-lg)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 panel-scale">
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
          <div data-activity-section="nudges" data-activity-section-visible className="text-center text-[12px] app-text-meta -mt-4">
            {recentNudges.map((n, i) => (
              <span key={n.id} data-activity-target={n.id} {...(n.to === currentUserId ? activityAttributes(`nudge-${n.id}`, n.createdAt) : {})}>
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

        {/* Play together: one tidy grid, content opens below it */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
            Play together
          </div>
          <div className="grid grid-cols-4 gap-2">
            <PlayTile emoji="✨" label="Playful" active={activePlay === 'silly'} onClick={() => togglePlay('silly')} />
            <PlayTile emoji="🤥" label="Two truths" active={activePlay === 'twoTruths'} onClick={() => togglePlay('twoTruths')} />
            <PlayTile emoji="🌍" label="Teach me" active={activePlay === 'teachMe'} onClick={() => togglePlay('teachMe')} />
            <PlayTile emoji="🏀" label="Pass ball" active={activePlay === 'passball'} onClick={() => togglePlay('passball')} />
            <PlayTile emoji="❓" label="Question" active={activePlay === 'question'} onClick={() => togglePlay('question')} />
            <PlayTile emoji="🎲" label="Prompt" active={activePlay === 'prompt'} onClick={() => togglePlay('prompt')} />
            <PlayTile emoji="🔒" label="Capsule" active={activePlay === 'capsule'} onClick={() => togglePlay('capsule')} />
            <PlayTile emoji="📅" label="Answers" active={activePlay === 'answers'} onClick={() => togglePlay('answers')} />
          </div>
        </div>

        {/* Now: the live thing between you, always on the table */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
            Now
          </div>
          {activePlay === 'question' && (
            <div {...playSection('question', questionId)}>
              <DailyQuestion questionId={questionId} />
            </div>
          )}
          {activePlay === 'prompt' && <PromptDeck />}
          {activePlay === 'capsule' && <div data-activity-section="capsule" data-activity-section-visible><TimeCapsule /></div>}
          {activePlay === 'answers' && <AnswersCalendar />}
          {activePlay === 'passball' && <div {...playSection('passball', passRoundId)}><PassBall roundId={passRoundId} /></div>}
          {activePlay === 'silly' && <SillyDeck />}
          {activePlay === 'twoTruths' && <div {...playSection('twoTruths', truthRoundId)}><TwoTruths roundId={truthRoundId} /></div>}
          {activePlay === 'teachMe' && <div {...playSection('teachMe', play?.teachMe?.id)}><TeachMe /></div>}
        </div>

        {/* This week: digest, quests, and exchange in one tabbed card */}
        <ThisWeek target={homeActivity?.section === 'exchange' ? homeActivity : null} />

        {/* Continue: one slim chip, not another card */}
        {continueThread && (
          <div className="flex justify-center">
            <button
              onClick={handleContinue}
              className="inline-flex items-center gap-2 max-w-full rounded-full glass-card px-4 py-2.5 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale"
            >
              <span className="text-lg leading-none">{continueSpace?.emoji}</span>
              <span className="text-[12px] app-text-primary truncate">{continueThread.name}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-meta flex-shrink-0"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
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

        <HomeActions
          activeContact={activeContact}
          demoPartnerName={isDemo ? partner?.name : undefined}
          myName={myName}
          myPhotoURL={profile?.photoURL}
        />
      </div>
    </div>
  )
}
