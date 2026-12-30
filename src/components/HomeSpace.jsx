import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { usePerspective } from './perspective/PerspectiveHost'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useAuthStore } from '../stores/useAuthStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { ensureDailyPlay } from '../lib/playGenerator'
import { acceptLinkRequest, declineLinkRequest } from '../lib/partnerLink'
import Plans from './Plans'
import { homeMoments } from '../lib/homeActivity'
import { navigateActivity } from '../lib/deepLinks'
import SharedGestures from './SharedGestures'
import DailyQuestion from './DailyQuestion'
import HomeOffer from './experiences/HomeOffer'
import PromptDeck from './PromptDeck'
import AnswersCalendar from './AnswersCalendar'
import PassBall from './PassBall'
import SillyDeck from './SillyDeck'
import TwoTruths from './TwoTruths'
import TeachMe from './TeachMe'
import ExchangeSection from './ExchangeSection'
import QuestsSection from './QuestsSection'
import WeeklyDigestCard from './WeeklyDigestCard'
import TimeCapsule from './TimeCapsule'
import ActivitySymbol from './ActivitySymbol'
import HomeActivityPicker, { homeActivities } from './HomeActivityPicker'
import HomeActions from './HomeActions'
import { playEvents } from '../../functions/activityEvents.mjs'
import { activityAttributes, useVisibleActivity } from '../hooks/useVisibleActivity'

function Prompts() {
  const [playful,setPlayful]=useState(false)
  return <>
    <div className="flex justify-center gap-2 mb-3">
      {['Prompts','Playful'].map((name,i)=><button key={name} aria-pressed={playful===!!i}
        onClick={()=>setPlayful(!!i)} className={'rounded-full py-2 px-4 text-sm '+(playful===!!i?'app-accent-bg':'glass-card')}>{name}</button>)}
    </div>
    {playful?<SillyDeck/>:<PromptDeck/>}
  </>
}

const Constellation=lazy(()=>import('./experiences/Constellation'))
const Experience=lazy(()=>import('./experiences/Experience'))
const exchangeIndex = homeActivities.findIndex(({ key }) => key === 'exchange')

function ThisWeek() {
  const [tab, setTab] = useState('quests')
  const tabs = [
    { key: 'quests', label: 'Quests' },
    { key: 'digest', label: 'Your week' },
  ]
  return (
    <details className="w-full max-w-lg mx-auto group">
      <summary className="list-none cursor-pointer mx-auto w-fit rounded-full border border-[var(--border)] app-surface-secondary px-4 py-2 flex items-center gap-2 text-[12px] app-text-primary">
        This week
        <ActivitySymbol name="next" className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
      </summary>
      <div className="mt-3">
        <nav aria-label="This week" className="w-fit mx-auto mb-3 app-surface-secondary rounded-full p-1 flex">
          {tabs.map((item) => (
            <button type="button" key={item.key} onClick={() => setTab(item.key)} aria-pressed={tab === item.key}
              className={`px-4 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
                tab === item.key ? 'app-accent-bg app-shadow-sm' : 'app-text-secondary hover:app-text-primary'
              }`}>
              {item.label}
            </button>
          ))}
        </nav>
        {tab === 'quests' ? <QuestsSection /> : <WeeklyDigestCard />}
      </div>
    </details>
  )
}

export default function HomeSpace({ activeContact }) {
  const {open:perspective}=usePerspective()
  const { spaces, threads, turns, participants, currentUserId, play, capsules, exchanges, notifState, setSpace, selectThread, selectTurn } =
    useBridgeStore()
  const homeActivity = useBridgeStore((state) => state.homeActivity)
  const scrollRef = useRef(null)
  const activityRef = useRef(null)
  const sharedSpaceRef = useRef(null)
  const observedSends = useRef(null)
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

  const partner = activeContact ? participants.find((p) => p.id === activeContact.uid) || activeContact
    : participants.find((p) => p.id !== currentUserId)
  const partnerId = activeContact?.uid || partner?.id
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  const moments = useMemo(() => homeMoments({ play, participants, currentUserId, partnerId,
    capsules, exchanges, turns, notifState, now }), [play, participants, currentUserId, partnerId, capsules, exchanges, turns, notifState, now])
  // The greeting addresses the person holding the phone. Full stop.
  const myName = profile?.displayName || profile?.username
    || participants.find((p) => p.id === currentUserId)?.name

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 18) return 'Good afternoon'
    return 'Good evening'
  }

  const engine=useBridgeStore(s=>s.experienceSession?.engine)
  const [activePlay, setActivePlay] = useState(null)
  const [sentActivityId, setSentActivityId] = useState(null)
  const [centerIndex, setCenterIndex] = useState(exchangeIndex)
  const selectActivity = (key) => {
    setActivePlay(key)
    setCenterIndex(homeActivities.findIndex((item) => item.key === key))
  }
  const closeActivity = () => {
    setActivePlay(null)
    const { homeActivity: target } = useBridgeStore.getState()
    if (homeActivities.some((item) => item.key === target?.section)) useBridgeStore.setState({ homeActivity: null })
  }
  const toggleActivity = (key) => {
    closeActivity()
    if (key !== activePlay) selectActivity(key)
  }
  const rotateActivity = (direction) => {
    closeActivity()
    setCenterIndex((index) => (index + direction + homeActivities.length) % homeActivities.length)
  }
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
    if (homeActivities.some((item) => item.key === homeActivity?.section)) selectActivity(homeActivity.section)
    else if (homeActivity) setActivePlay(null)
  }, [homeActivity])

  useEffect(() => {
    const ownEvents = moments.timeline.filter((item) => item.from === currentUserId)
    const previous = observedSends.current
    observedSends.current = { partnerId, userId: currentUserId, ids: new Set(ownEvents.map((item) => item.id)) }
    if (!activePlay || !previous || previous.partnerId !== partnerId || previous.userId !== currentUserId) return
    const sent = ownEvents.find((item) => item.section === activePlay && !item.keepPanelOpen && !previous.ids.has(item.id))
    if (!sent) return
    closeActivity()
    setSentActivityId(sent.id)
  }, [moments.timeline, activePlay, currentUserId, partnerId])

  useEffect(() => {
    if (!sentActivityId) return
    sharedSpaceRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [sentActivityId])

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

  useEffect(() => {
    if (!activePlay) return
    const closeOutside = (event) => {
      if (!activityRef.current?.contains(event.target)) closeActivity()
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) closeActivity()
    }
    document.addEventListener('click', closeOutside, true)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('click', closeOutside, true)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [activePlay])

  return (
    <div ref={scrollRef} className="h-full overflow-x-hidden overflow-y-auto app-scrollbar px-4 sm:px-6 pt-7 sm:pt-12 pb-3">
      <div className="max-w-2xl min-h-full mx-auto flex flex-col gap-7 sm:gap-9">
        {/* Compact header: greeting + moments in one breath */}
        <div className="text-center">
          <h1 className="font-display text-2xl sm:text-3xl app-text-primary">
            {greeting()}{myName ? `, ${myName}` : ''}
          </h1>
        </div>

        <SharedGestures
          activeContact={activeContact}
          myName={myName}
          myPhotoURL={profile?.photoURL}
          targetId={homeActivity?.section === 'nudges' ? homeActivity.id : null}
          moments={moments}
          sentActivityId={sentActivityId}
          now={now}
          onOpen={navigateActivity}
          regionRef={sharedSpaceRef}
        />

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

        <div ref={activityRef}>
          <HomeActivityPicker key={partnerId} centerIndex={centerIndex} active={activePlay} onRotate={rotateActivity} onOpen={toggleActivity}>
            {activePlay === 'question' && (
              <div {...playSection('question', questionId)}>
                <DailyQuestion questionId={questionId} />
              </div>
            )}
            {activePlay === 'prompt' && (engine?<Prompts/>:<PromptDeck />)}
            {activePlay === 'capsule' && <div data-activity-section="capsule" data-activity-section-visible><TimeCapsule /></div>}
            {activePlay === 'answers' && (engine?<Suspense fallback={<p role="status">Opening…</p>}>
              <Constellation key={partnerId}/></Suspense>:<AnswersCalendar />)}
            {activePlay === 'passball' && <div {...playSection('passball', passRoundId)}><PassBall roundId={passRoundId} /></div>}
            {activePlay === 'silly' && (engine?<Suspense fallback={<p role="status">Opening…</p>}>
              <Experience initial={homeActivity?.section==='silly'?homeActivity.id:null}/>
            </Suspense>:<SillyDeck />)}
            {activePlay === 'twoTruths' && <div {...playSection('twoTruths', truthRoundId)}><TwoTruths roundId={truthRoundId} /></div>}
            {activePlay === 'teachMe' && <div {...playSection('teachMe', play?.teachMe?.id)}><TeachMe /></div>}
            {activePlay === 'exchange' && (
              <div data-activity-section="exchange" data-activity-section-visible>
                <ExchangeSection activityTarget={homeActivity?.section === 'exchange' ? homeActivity : null} />
              </div>
            )}
          </HomeActivityPicker>
          {engine && !activePlay && <HomeOffer key={partnerId}/>}
        </div>

        {!isDemo && currentUserId && partnerId && <Plans key={currentUserId+'_'+partnerId}
          uid={currentUserId} contactUid={partnerId} partner={partner?.name}
          target={homeActivity?.section==='plans'?homeActivity.id:null} />}
        <ThisWeek key={partnerId} />

        {/* Continue: one slim chip, not another card */}
        <div className="flex flex-wrap justify-center gap-2">
          {continueThread && (
            <button
              onClick={handleContinue}
              className="inline-flex items-center gap-2 max-w-full rounded-full glass-card px-4 py-2.5 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale"
            >
              <ActivitySymbol name={continueSpace?.id} className="w-4 h-4 shrink-0 app-text-primary" />
              <span className="text-[12px] app-text-primary truncate">{continueThread.name}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-meta flex-shrink-0"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
            </button>
          )}
          {perspective && (
            <button type="button" onClick={()=>perspective()}
              className="inline-flex items-center gap-2 rounded-full glass-card px-4 min-h-[44px] text-[13px] app-text-primary press-scale">
              <ActivitySymbol name="silly" className="w-4 h-4 app-accent" /> Perspective
            </button>
          )}
        </div>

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
          myUid={currentUserId}
          myName={myName}
        />
      </div>
    </div>
  )
}
