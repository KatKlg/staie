import ActivitySymbol from './ActivitySymbol'
import './SharedActivityBubbles.css'

function ThoughtBubble({ section }) {
  return (
    <span className="thought-bubble" aria-hidden="true">
      <span className="thought-bubble-icon"><ActivitySymbol name={section} /></span>
      <span className="thought-bubble-dots" />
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

export default function SharedActivityBubbles({ items, flyingId, onOpen }) {
  if (!items.length) return null
  return (
    <div className="gesture-avatar-activities" data-room-swipe-exclude>
      {items.map((item) => (
        <button type="button" className="gesture-activity-badge" key={item.id}
          data-in-flight={item.id === flyingId || undefined}
          title={item.title} aria-label={item.title} onClick={() => onOpen(item.link)}>
          <ThoughtBubble section={item.section} />
        </button>
      ))}
    </div>
  )
}
