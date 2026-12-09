import { useEffect, useId, useRef, useState } from 'react'
import { gestures, gestureOf } from '../../functions/gestures.mjs'
import { useGesturePlayback } from '../hooks/useGesturePlayback'
import { usePersonName } from '../hooks/usePersonName'
import { activityAttributes } from '../hooks/useVisibleActivity'
import { sendSharedGesture } from '../lib/firestoreSync'
import { useBridgeStore } from '../stores/useBridgeStore'
import ActivitySymbol from './ActivitySymbol'
import PersonAvatar from './PersonAvatar'
import './SharedGestures.css'

const connectionPaths = {
  arc: 'M 68 77 Q 180 -13 292 77',
  wave: 'M68 77 C88 77 103 41 124 41 S158 84 180 84 S214 41 236 41 S272 77 292 77',
  hug: 'M68 77 Q180 16 292 77',
  love: 'M68 77 H131 L143 58 L156 87 L173 34 L191 93 L207 65 L216 77 H292',
}
const durations = { wave: 3900, hug: 5200, thinking: 6100, miss: 6700, kiss: 4100, love: 5100, activity: 4200 }
const restDuration = 6000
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

function AvatarActivities({ items, name, onOpen }) {
  const [expanded, setExpanded] = useState(false)
  const anchor = useRef(null)
  useEffect(() => {
    if (!expanded) return
    const closeOutside = (event) => {
      if (!anchor.current?.contains(event.target)) setExpanded(false)
    }
    document.addEventListener('click', closeOutside, true)
    return () => document.removeEventListener('click', closeOutside, true)
  }, [expanded])
  if (!items.length) return null
  const [first, ...others] = items
  const open = (item) => {
    setExpanded(false)
    onOpen(item.link)
  }
  return (
    <div ref={anchor} className="gesture-avatar-activities" data-room-swipe-exclude onKeyDown={(event) => {
      if (event.key === 'Escape' && expanded) {
        event.preventDefault()
        setExpanded(false)
      }
    }}>
      <button type="button" className="gesture-activity-badge press-scale" onClick={() => open(first)}
        title={first.title} aria-label={first.title}>
        <span className="gesture-activity-mark"><ActivitySymbol name={first.section} /></span>
      </button>
      {others.length > 0 && (
        <button type="button" className="gesture-activity-badge gesture-activity-count press-scale"
          aria-label={`More activities for ${name}`} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <span className="gesture-activity-mark">+{others.length}</span>
        </button>
      )}
      {expanded && others.length > 0 && (
        <div className="gesture-activity-list" aria-label={`Activities for ${name}`}>
          {others.map((item) => (
            <button type="button" key={item.id} onClick={() => open(item)}>
              <ActivitySymbol name={item.section} />{item.title}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function GestureAvatar({ person, name, photoURL, side, recipient, badges, onOpen }) {
  return (
    <div className={`gesture-avatar gesture-avatar--${side}`} data-recipient={recipient ? '' : undefined}>
      <AvatarActivities items={badges} name={name} onOpen={onOpen} />
      <PersonAvatar uid={person?.id} name={person?.name} initial={person?.initial} photoURL={photoURL} className="gesture-avatar-photo" />
      <span className="gesture-avatar-name">{name}</span>
    </div>
  )
}

export default function SharedGestures({ myName, myPhotoURL, activeContact, targetId, moments, now, onOpen }) {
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
  const [restedId, setRestedId] = useState(null)
  const gradientId = useId()

  const asMoment = (item) => {
    const gesture = gestureOf(item.type)
    return { ...item, at: item.createdAt, section: item.type, emoji: gesture.emoji, gesture: true,
      title: item.from === currentUserId ? `You ${gesture.sent}` : `${partnerName} ${gesture.received}` }
  }
  const latestActivity = moments.timeline[0]
  const recent = latest && (!latestActivity || Date.parse(latest.createdAt) >= Date.parse(latestActivity.at)) ? asMoment(latest) : latestActivity
  const type = recent ? (recent.gesture ? recent.type : 'activity') : undefined
  const incoming = recent?.to === currentUserId
  const { stageRef, playing, settled, finishPlayback } = useGesturePlayback({
    userId: currentUserId,
    partnerId: partner?.id,
    id: recent?.id,
    eligible: incoming || recent?.id === sentId || Boolean(recent && Date.now() - Date.parse(recent.at) < 90000),
    covered,
  })
  const markVisible = recent && (playing || settled) && restedId !== recent.id
  const sceneType = markVisible ? type : undefined
  const path = connectionPaths[sceneType] || connectionPaths.arc
  const mark = recent?.emoji || (recent && <ActivitySymbol name={recent.section} />)
  const previous = targeted && targeted.id !== recent?.id ? asMoment(targeted) : null

  useEffect(() => {
    if (!settled) return
    const timer = setTimeout(() => setRestedId(recent.id), restDuration)
    return () => clearTimeout(timer)
  }, [recent?.id, settled])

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

  function gestureCaption(item) {
    return (
      <span data-activity-target={item.id}
        {...(item.to === currentUserId ? activityAttributes(`nudge-${item.id}`, item.at) : {})}>
        {item.title} <span className="gesture-time">· {relativeTime(item.at, now)}</span>
      </span>
    )
  }

  return (
    <section aria-label="Shared space" className="shared-gestures" data-activity-section="nudges" data-activity-section-visible>
      <div className="gesture-controls" data-room-swipe-exclude>
        {gestures.map((item) => (
          <button type="button" className="gesture-control press-scale" key={item.type}
            aria-label={item.label} title={item.label} disabled={!partner || sending !== null}
            data-sending={sending === item.type || undefined} onClick={() => send(item)}>
            <span aria-hidden="true">{item.emoji}</span>
          </button>
        ))}
      </div>
      <div className="gesture-scene" data-gesture={sceneType} data-direction={incoming ? 'incoming' : 'outgoing'}
        data-playing={playing ? '' : undefined} style={{ '--gesture-duration': `${durations[type] || 0}ms` }}>
        <div className="gesture-stage" ref={stageRef} key={recent?.id || 'empty'}>
          {type === 'miss' && markVisible && <span className="gesture-stars" aria-hidden="true" />}
          <svg className="gesture-connection" viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradientId}>
                <stop offset="0" stopColor="var(--accent)" />
                <stop offset="0.5" stopColor="var(--accent-text)" />
                <stop offset="1" stopColor="var(--accent)" />
              </linearGradient>
            </defs>
            <path className="gesture-connection-line" d={path} stroke={`url(#${gradientId})`} pathLength="1" />
            {playing && (
              <path className="gesture-connection-trace" d={path} stroke={`url(#${gradientId})`} pathLength="1"
                transform={incoming ? 'translate(360 0) scale(-1 1)' : undefined} />
            )}
          </svg>
          <GestureAvatar side="me" person={own || { id: currentUserId, name: myName }} name="You" photoURL={myPhotoURL}
            recipient={incoming} badges={moments.badges.filter((event) => event.to === currentUserId)} onOpen={onOpen} />
          <GestureAvatar side="partner" person={partner} name={partnerName}
            recipient={Boolean(recent && !incoming)} badges={moments.badges.filter((event) => event.to === partner?.id)} onOpen={onOpen} />
          {markVisible && <span className="gesture-orb" aria-hidden="true">{mark}</span>}
          {playing && <span className="gesture-traveler" aria-hidden="true" onAnimationEnd={finishPlayback}>{mark}</span>}
        </div>

        <div className="gesture-caption" aria-live="polite">
          {recent?.gesture ? gestureCaption(recent) : recent ? (
            <button type="button" className="gesture-caption-link" onClick={() => onOpen(recent.link)}>
              {recent.title} <span className="gesture-time">· {relativeTime(recent.at, now)}</span>
            </button>
          ) : partner ? 'Send a gesture' : 'Link someone to send gestures'}
        </div>
        {previous && <div className="gesture-previous">{gestureCaption(previous)}</div>}
        {failed && <p className="gesture-previous" role="status">Couldn’t send the gesture. Try again.</p>}
      </div>
    </section>
  )
}
