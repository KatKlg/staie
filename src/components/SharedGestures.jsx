import { useEffect, useId, useState } from 'react'
import { gestures, gestureOf } from '../../functions/gestures.mjs'
import { useGesturePlayback } from '../hooks/useGesturePlayback'
import { usePersonName } from '../hooks/usePersonName'
import { activityAttributes } from '../hooks/useVisibleActivity'
import { sendSharedGesture } from '../lib/firestoreSync'
import { useBridgeStore } from '../stores/useBridgeStore'
import PersonAvatar from './PersonAvatar'
import './SharedGestures.css'

const connectionPaths = {
  arc: 'M 68 77 Q 180 -13 292 77',
  wave: 'M68 77 C88 77 103 41 124 41 S158 84 180 84 S214 41 236 41 S272 77 292 77',
  hug: 'M68 77 Q180 16 292 77',
  love: 'M68 77 H131 L143 58 L156 87 L173 34 L191 93 L207 65 L216 77 H292',
}

const durations = { wave: 3900, hug: 5200, thinking: 6100, miss: 6700, kiss: 4100, love: 5100 }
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

function GestureAvatar({ person, name, photoURL, side, recipient }) {
  return (
    <div className={`gesture-avatar gesture-avatar--${side}`} data-recipient={recipient ? '' : undefined}>
      <PersonAvatar uid={person?.id} name={person?.name} initial={person?.initial} photoURL={photoURL} className="gesture-avatar-photo" />
      <span className="gesture-avatar-name">{name}</span>
    </div>
  )
}

export default function SharedGestures({ myName, myPhotoURL, activeContact, targetId }) {
  const nudges = useBridgeStore((state) => state.play.nudges)
  const participants = useBridgeStore((state) => state.participants)
  const currentUserId = useBridgeStore((state) => state.currentUserId)
  const covered = useBridgeStore((state) => state.peopleOpen || state.settingsOpen)
  const own = participants.find((person) => person.id === currentUserId)
  const partner = activeContact
    ? participants.find((person) => person.id === activeContact.uid) || { id: activeContact.uid, name: activeContact.name }
    : participants.find((person) => person.id !== currentUserId)
  const partnerName = usePersonName(partner?.id, activeContact?.name || partner?.name || 'Your person')
  const exchanged = (nudges || []).filter((item) => isBetween(item, currentUserId, partner?.id) && gestureOf(item.type))
  const latest = exchanged[0]
  const targeted = targetId !== latest?.id && exchanged.find((item) => item.id === targetId)
  const [sentId, setSentId] = useState(null)
  const [now, setNow] = useState(Date.now)
  const [sending, setSending] = useState(null)
  const [failed, setFailed] = useState(false)
  const gradientId = useId()
  const type = latest?.type
  const gesture = gestureOf(type)
  const incoming = latest?.to === currentUserId
  const path = connectionPaths[type] || connectionPaths.arc
  const hasGesture = Boolean(latest)
  const { stageRef, playing, finishPlayback } = useGesturePlayback({
    userId: currentUserId,
    partnerId: partner?.id,
    id: latest?.id,
    eligible: incoming || latest?.id === sentId,
    covered,
  })

  useEffect(() => setNow(Date.now()), [latest?.id])

  useEffect(() => {
    if (!hasGesture) return
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [hasGesture])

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

  const caption = (item) => {
    const details = gestureOf(item.type)
    return item.from === currentUserId ? `You ${details.sent}` : `${partnerName} ${details.received}`
  }
  const viewed = (item) => item?.to === currentUserId ? activityAttributes(`nudge-${item.id}`, item.createdAt) : {}

  return (
    <section aria-label="Shared gestures" className="shared-gestures"
      data-activity-section="nudges" data-activity-section-visible>
      <div className="gesture-scene" data-gesture={type} data-direction={incoming ? 'incoming' : 'outgoing'}
        data-playing={playing ? '' : undefined} style={{ '--gesture-duration': `${durations[type] || 0}ms` }}>
        <div className="gesture-stage" ref={stageRef} key={latest?.id || 'empty'}>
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
            {gesture && (
              <path className="gesture-connection-trace" d={path} stroke={`url(#${gradientId})`} pathLength="1"
                transform={incoming ? 'translate(360 0) scale(-1 1)' : undefined} />
            )}
          </svg>

          <GestureAvatar side="me" person={own || { id: currentUserId, name: myName }} name="You" photoURL={myPhotoURL} recipient={incoming} />
          <GestureAvatar side="partner" person={partner} name={partnerName} recipient={hasGesture && !incoming} />
          {gesture && (
            <>
              <span className="gesture-orb" aria-hidden="true">{gesture.emoji}</span>
              <span className="gesture-traveler" aria-hidden="true" onAnimationEnd={finishPlayback}>{gesture.emoji}</span>
            </>
          )}
        </div>

        <div className="gesture-caption" aria-live="polite">
          {latest ? (
            <span data-activity-target={latest.id} {...viewed(latest)}>
              {caption(latest)} <span className="gesture-time">· {relativeTime(latest.createdAt, now)}</span>
            </span>
          ) : partner ? 'Send a gesture' : 'Link someone to send gestures'}
        </div>
        {targeted && (
          <p className="gesture-previous" data-activity-target={targeted.id} {...viewed(targeted)}>
            {gestureOf(targeted.type).emoji} {caption(targeted)} · {relativeTime(targeted.createdAt, now)}
          </p>
        )}

        <div className="gesture-controls">
          {gestures.map((item) => (
            <button type="button" className="gesture-control press-scale" key={item.type}
              aria-label={item.label} title={item.label} disabled={!partner || sending !== null}
              data-current={type === item.type ? '' : undefined} onClick={() => send(item)}>
              <span aria-hidden="true">{item.emoji}</span>
            </button>
          ))}
        </div>
        {failed && <p className="gesture-previous" role="status">Couldn’t send the gesture. Try again.</p>}
      </div>
    </section>
  )
}
