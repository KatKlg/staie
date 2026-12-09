import { useEffect, useId, useRef, useState } from 'react'
import { gestures, gestureOf } from '../../functions/gestures.mjs'
import { useGesturePlayback } from '../hooks/useGesturePlayback'
import { usePersonName } from '../hooks/usePersonName'
import { activityAttributes } from '../hooks/useVisibleActivity'
import { markSharedGestureSeen, sendSharedGesture } from '../lib/firestoreSync'
import { useBridgeStore } from '../stores/useBridgeStore'
import SharedActivityBubbles, { ActivityFlight } from './SharedActivityBubbles'
import PersonAvatar from './PersonAvatar'
import './SharedGestures.css'

const connectionPaths = {
  arc: 'M 68 77 Q 180 -13 292 77',
  wave: 'M68 77 C88 77 103 41 124 41 S158 84 180 84 S214 41 236 41 S272 77 292 77',
  hug: 'M68 77 Q180 16 292 77',
  love: 'M68 77 H131 L143 58 L156 87 L173 34 L191 93 L207 65 L216 77 H292',
}
const durations = { wave: 3900, hug: 5200, thinking: 6100, miss: 6700, kiss: 4100, love: 5100 }
const restDuration = 6000
const receiptRetryDelay = 15_000
const logDuration = 5200
const elapsed = new Intl.RelativeTimeFormat(undefined, { numeric: 'always' })

function relativeTime(at, now) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(at)) / 60000))
  if (!Number.isFinite(minutes) || minutes < 1) return 'just now'
  if (minutes < 60) return elapsed.format(-minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? elapsed.format(-hours, 'hour') : elapsed.format(-Math.floor(hours / 24), 'day')
}

function isBetween(gesture, userId, partnerId) {
  return partnerId && ((gesture.from === userId && gesture.to === partnerId)
    || (gesture.from === partnerId && gesture.to === userId))
}

function useRestingMark(id, settled) {
  const [expired, setExpired] = useState(null)
  useEffect(() => {
    if (!settled) return
    const timer = setTimeout(() => setExpired(id), restDuration)
    return () => clearTimeout(timer)
  }, [id, settled])
  return settled && expired !== id
}

function GestureAvatar({ person, name, photoURL, side, recipient, badges, flyingId, onOpen }) {
  return (
    <div className={`gesture-avatar gesture-avatar--${side}`} data-recipient={recipient ? '' : undefined}>
      <SharedActivityBubbles items={badges} flyingId={flyingId} side={side} onOpen={onOpen} />
      <PersonAvatar uid={person?.id} name={person?.name} initial={person?.initial} photoURL={photoURL} className="gesture-avatar-photo" />
      <span className="gesture-avatar-name">{name}</span>
    </div>
  )
}

function SharedSpaceLog({ gesture, activities, activeMoment, featuredGesture, target, partnerName, userId, now, onOpen }) {
  const [position, setPosition] = useState(0)
  const cycle = gesture ? (activities.length ? activities.flatMap((item) => [gesture, item]) : [gesture]) : activities
  const entries = target && target.id !== gesture?.id ? [target, ...cycle] : cycle
  const firstId = activities[0]?.id
  useEffect(() => {
    setPosition(0)
    if (entries.length < 2) return
    const timer = setInterval(() => setPosition((previous) => previous + 1), logDuration)
    return () => clearInterval(timer)
  }, [entries.length, firstId, gesture?.id, target?.id])

  const entry = activeMoment || (featuredGesture && gesture) || (entries.length ? entries[position % entries.length] : null)
  const time = entry && <span className="gesture-time"> · {relativeTime(entry.at, now)}</span>
  return (
    <div className="gesture-caption" role="log" aria-live="off">
      {entry?.emoji ? (
        <span data-activity-target={entry.id}
          {...(entry.to === userId ? activityAttributes(`nudge-${entry.id}`, entry.at) : {})}>
          <span aria-hidden="true">{entry.emoji} </span>{entry.title}{time}
        </span>
      ) : entry ? (
        <button type="button" className="gesture-caption-link" onClick={() => onOpen(entry.link)}>
          {entry.logTitle || entry.title}{time}
        </button>
      ) : partnerName ? 'Send a gesture' : 'Link someone to send gestures'}
    </div>
  )
}

export default function SharedGestures({ myName, myPhotoURL, activeContact, targetId, moments, sentActivityId, now, onOpen, regionRef }) {
  const nudges = useBridgeStore((state) => state.play.nudges)
  const participants = useBridgeStore((state) => state.participants)
  const currentUserId = useBridgeStore((state) => state.currentUserId)
  const covered = useBridgeStore((state) => state.peopleOpen || state.settingsOpen || state.workspaceOpen)
  const own = participants.find((person) => person.id === currentUserId)
  const partner = activeContact
    ? participants.find((person) => person.id === activeContact.uid) || { id: activeContact.uid, name: activeContact.name }
    : participants.find((person) => person.id !== currentUserId)
  const partnerName = usePersonName(partner?.id, activeContact?.name || partner?.name || 'Your person')
  const exchanged = (nudges || []).filter((item) => isBetween(item, currentUserId, partner?.id) && gestureOf(item.type))
  const latest = exchanged[0]
  const targeted = exchanged.find((item) => item.id === targetId)
  const [sentId, setSentId] = useState(null)
  const [sending, setSending] = useState(null)
  const [failed, setFailed] = useState(false)
  const gradientId = useId()
  const stageRef = useRef(null)
  const playback = { stageRef, userId: currentUserId, partnerId: partner?.id, covered }
  const incoming = latest?.to === currentUserId
  const gestureMotion = useGesturePlayback({ ...playback, id: latest?.id,
    eligible: (incoming && !latest.seenAt) || (!incoming && latest?.id === sentId) })
  const restingGesture = useRestingMark(latest?.id, gestureMotion.settled)
  const showMark = Boolean(latest && (gestureMotion.playing || (incoming ? restingGesture : !latest.seenAt)))
  const type = showMark ? latest?.type : undefined
  const path = connectionPaths[type] || connectionPaths.arc
  const latestActivity = moments.timeline[0]
  const sentActivity = moments.timeline.find((item) => item.id === sentActivityId)
  const activity = sentActivity && Date.parse(sentActivity.at) >= Date.parse(latestActivity?.at) ? sentActivity : latestActivity
  const activityIncoming = activity?.to === currentUserId
  const activityMotion = useGesturePlayback({ ...playback, id: activity?.id, channel: 'activity',
    eligible: activityIncoming || activity?.id === sentActivityId || Boolean(activity && Date.now() - Date.parse(activity.at) < 90000) })
  const restingActivity = useRestingMark(activity?.id, activityMotion.settled)
  const visibleBadges = restingActivity && !moments.badges.some((item) => item.id === activity.id)
    ? [activity, ...moments.badges] : moments.badges
  const flyingId = activityMotion.playing ? activity.id : null

  const asGesture = (item) => {
    if (!item) return null
    const gesture = gestureOf(item.type)
    return { ...item, at: item.createdAt, emoji: gesture.emoji,
      title: item.from === currentUserId ? `You ${gesture.sent}` : `${partnerName} ${gesture.received}` }
  }
  const logActivities = Array.from(new Map([latestActivity, ...moments.badges.filter((item) => item.to === currentUserId)]
    .filter(Boolean).map((item) => [item.id, item])).values())

  useEffect(() => {
    if (!incoming || latest.seenAt || !gestureMotion.completed) return
    let active = true
    let retry
    const markSeen = async () => {
      try {
        await markSharedGestureSeen(latest.id)
      } catch {
        if (active) retry = setTimeout(markSeen, receiptRetryDelay)
      }
    }
    void markSeen()
    return () => {
      active = false
      clearTimeout(retry)
    }
  }, [incoming, latest?.id, latest?.seenAt, gestureMotion.completed])

  async function send(item) {
    if (!partner || sending) return
    setSending(item.type)
    setFailed(false)
    try {
      setSentId(await sendSharedGesture(item.type))
    } catch {
      setFailed(true)
    } finally {
      setSending(null)
    }
  }

  return (
    <section ref={regionRef} aria-label="Shared space" className="shared-gestures" data-activity-section="nudges" data-activity-section-visible>
      <div className="gesture-controls" data-room-swipe-exclude>
        {gestures.map((item) => (
          <button type="button" className="gesture-control press-scale" key={item.type}
            aria-label={item.label} title={item.label} disabled={!partner || sending !== null}
            data-sending={sending === item.type || undefined} onClick={() => send(item)}>
            <span aria-hidden="true">{item.emoji}</span>
          </button>
        ))}
      </div>
      <div className="gesture-scene" data-gesture={type} data-direction={incoming ? 'incoming' : 'outgoing'}
        data-playing={gestureMotion.playing ? '' : undefined} style={{ '--gesture-duration': `${durations[type] || 0}ms` }}>
        <div className="gesture-stage" ref={stageRef}>
          {type === 'miss' && <span className="gesture-stars" aria-hidden="true" />}
          <svg className="gesture-connection" viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradientId}>
                <stop offset="0" stopColor="#b090ef" />
                <stop offset="0.5" stopColor="var(--gesture-color)" />
                <stop offset="1" stopColor="#8eabe9" />
              </linearGradient>
            </defs>
            <path className="gesture-connection-line" d={path} stroke={`url(#${gradientId})`} pathLength="1" />
            {gestureMotion.playing && (
              <path className="gesture-connection-trace" key={latest.id} d={path} stroke={`url(#${gradientId})`} pathLength="1"
                transform={incoming ? 'translate(360 0) scale(-1 1)' : undefined} />
            )}
          </svg>
          <GestureAvatar side="me" person={own || { id: currentUserId, name: myName }} name="You" photoURL={myPhotoURL}
            recipient={incoming} badges={visibleBadges.filter((event) => event.to === currentUserId)} flyingId={flyingId} onOpen={onOpen} />
          <GestureAvatar side="partner" person={partner} name={partnerName}
            recipient={Boolean(latest && !incoming)} badges={visibleBadges.filter((event) => event.to === partner?.id)} flyingId={flyingId} onOpen={onOpen} />
          {showMark && <span className="gesture-orb" key={latest.id} aria-hidden="true">{gestureOf(latest.type).emoji}</span>}
          {gestureMotion.playing && <span className="gesture-traveler" key={`travel-${latest.id}`} aria-hidden="true"
            onAnimationEnd={gestureMotion.finishPlayback}>{gestureOf(latest.type).emoji}</span>}
          {activityMotion.playing && <ActivityFlight key={activity.id} activity={activity} incoming={activityIncoming} onFinish={activityMotion.finishPlayback} />}
        </div>
        <SharedSpaceLog gesture={asGesture(latest)} activities={logActivities}
          activeMoment={activityMotion.playing ? activity : null} featuredGesture={gestureMotion.playing}
          target={asGesture(targeted)} partnerName={partner && partnerName} userId={currentUserId} now={now} onOpen={onOpen} />
        {failed && <p className="gesture-previous" role="status">Couldn’t send the gesture. Try again.</p>}
      </div>
    </section>
  )
}
