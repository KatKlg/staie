import ActivitySymbol from './ActivitySymbol'
import './SharedActivityBubbles.css'

const bubblesPerRing = 7
const angleOffsets = [-8, 5, -6, 4, 2, -4, 6]
const radiusOffsets = [0.14, -0.07, 0.26, -0.15, 0.09, -0.03, 0.19]

function bubblePosition(index, total, side) {
  const ring = Math.floor(index / bubblesPerRing)
  const slot = index % bubblesPerRing
  const count = Math.min(bubblesPerRing, total - ring * bubblesPerRing)
  const spacing = Math.min(56, 240 / Math.max(1, count - 1))
  const innerAngle = -90 + (slot - (count - 1) / 2) * spacing
  const outerAngle = side === 'me'
    ? -88 + (slot + 1) * 156 / (count + 1)
    : -92 - (slot + 1) * 156 / (count + 1)
  const angle = (ring ? outerAngle : innerAngle) + angleOffsets[slot] * (side === 'me' ? 1 : -1)
  const radians = angle * Math.PI / 180
  return { '--bubble-x': Math.cos(radians), '--bubble-y': Math.sin(radians), '--bubble-ring': ring,
    '--bubble-offset': `${radiusOffsets[slot]}rem`, '--tail-angle': `${angle + 90}deg` }
}

function ThoughtBubble({ section, landed = false }) {
  return (
    <span className="thought-bubble" aria-hidden="true">
      <span className="thought-bubble-icon"><ActivitySymbol name={section} /></span>
      {landed && <span className="thought-bubble-dots" />}
    </span>
  )
}

export function ActivityFlight({ activity, incoming, onFinish }) {
  return (
    <div className="activity-flight" data-direction={incoming ? 'incoming' : 'outgoing'} onAnimationEnd={onFinish}>
      <ThoughtBubble section={activity.section} />
    </div>
  )
}

export default function SharedActivityBubbles({ items, flyingId, side, onOpen }) {
  if (!items.length) return null
  return (
    <div className="gesture-avatar-activities" data-room-swipe-exclude>
      {items.map((item, index) => (
        <button type="button" className="gesture-activity-badge" key={item.id}
          data-in-flight={item.id === flyingId || undefined}
          style={bubblePosition(index, items.length, side)}
          title={item.title} aria-label={item.title} onClick={() => onOpen(item.link)}>
          <ThoughtBubble section={item.section} landed />
        </button>
      ))}
    </div>
  )
}
