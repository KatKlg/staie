import { useId } from 'react'
import ActivitySymbol from './ActivitySymbol'
import './HomeActivityPicker.css'

export const homeActivities = [
  { key: 'teachMe', label: 'Teach me' },
  { key: 'passball', label: 'Pass ball' },
  { key: 'prompt', label: 'Prompt' },
  { key: 'capsule', label: 'Capsule' },
  { key: 'exchange', label: 'Exchange' },
  { key: 'silly', label: 'Playful' },
  { key: 'twoTruths', label: 'Two truths' },
  { key: 'answers', label: 'Answers' },
  { key: 'question', label: 'Question' },
]

const slotAt = (index, center) => (index - center + 13) % homeActivities.length - 4

export default function HomeActivityPicker({ wheel, active, onRotate, onOpen, children }) {
  const panelId = useId()
  const center = homeActivities[wheel.index]

  return (
    <div className="home-activities" data-room-swipe-exclude>
      <nav className="home-activity-wheel" aria-label="Shared activities">
        <div className="home-activity-arc">
          <svg className="home-activity-rail" aria-hidden="true" viewBox="0 0 400 150" preserveAspectRatio="none">
            <path d="M24 24 Q50 130 200 130 Q350 130 376 24" />
          </svg>
          {homeActivities.map(({ key, label }, index) => {
            const slot = slotAt(index, wheel.index)
            const wrapped = Math.abs(slot - slotAt(index, wheel.previous)) > 4
            return (
              <button key={key} type="button" className="home-activity-tile" data-slot={slot}
                data-wrapped={wrapped || undefined} aria-label={label} title={label}
                aria-expanded={active === key} aria-controls={active === key ? panelId : undefined}
                onClick={() => onOpen(key)}>
                <span className="home-activity-orb"><ActivitySymbol name={key} /></span>
              </button>
            )
          })}
        </div>
        <div className="home-activity-navigation">
          <button type="button" aria-label="Previous activity" className="press-scale" onClick={() => onRotate(-1)}><ActivitySymbol name="previous" /></button>
          <span className="home-activity-label" aria-live="polite">{center.label}</span>
          <button type="button" aria-label="Next activity" className="press-scale" onClick={() => onRotate(1)}><ActivitySymbol name="next" /></button>
        </div>
      </nav>
      {active && <div id={panelId} className="home-activity-panel">{children}</div>}
    </div>
  )
}
