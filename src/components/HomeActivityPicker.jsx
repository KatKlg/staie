import { useEffect, useId, useRef, useState } from 'react'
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

const count = homeActivities.length
const half = Math.floor(count / 2)
const slotAt = (index, center) => (index - center + count + half) % count - half
const stepDelay = 175

export default function HomeActivityPicker({ centerIndex, active, onRotate, onOpen, children }) {
  const panelId = useId()
  const railId = useId()
  const [wheel, setWheel] = useState({ index: centerIndex, previous: centerIndex })
  const lastStep = useRef(0)
  const center = homeActivities[wheel.index]
  const showPanel = Boolean(active && wheel.index === centerIndex && center.key === active)

  useEffect(() => {
    const distance = slotAt(centerIndex, wheel.index)
    if (!distance) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = reducedMotion ? distance : Math.sign(distance)
    const delay = reducedMotion ? 0 : Math.max(0, stepDelay - (performance.now() - lastStep.current))
    const timer = setTimeout(() => {
      lastStep.current = performance.now()
      setWheel({ index: (wheel.index + step + count) % count, previous: wheel.index })
    }, delay)
    return () => clearTimeout(timer)
  }, [centerIndex, wheel.index])

  return (
    <div className="home-activities" data-room-swipe-exclude>
      <nav className="home-activity-wheel" aria-label="Shared activities">
        <div className="home-activity-arc">
          <svg className="home-activity-rail" aria-hidden="true" viewBox="0 0 400 180" preserveAspectRatio="none">
            <defs>
              <linearGradient id={railId}>
                <stop offset="0" stopColor="var(--accent)" stopOpacity="0.16" />
                <stop offset="0.5" stopColor="var(--accent-text)" stopOpacity="0.66" />
                <stop offset="1" stopColor="var(--accent)" stopOpacity="0.16" />
              </linearGradient>
            </defs>
            <path className="home-activity-halo" d="M17 16 C33 108 103 158 200 158 S367 108 383 16" stroke={`url(#${railId})`} />
            <path className="home-activity-track" d="M17 16 C33 108 103 158 200 158 S367 108 383 16" stroke={`url(#${railId})`} />
            <path className="home-activity-trail" d="M13 38 C40 125 105 170 200 170 S360 125 387 38" stroke={`url(#${railId})`} />
          </svg>
          {homeActivities.map(({ key, label }, index) => {
            const slot = slotAt(index, wheel.index)
            const wrapped = Math.abs(slot - slotAt(index, wheel.previous)) > 4
            return (
              <button key={key} type="button" className="home-activity-tile" data-slot={slot}
                data-wrapped={wrapped || undefined} aria-label={label} title={label}
                aria-expanded={showPanel && active === key} aria-controls={showPanel && active === key ? panelId : undefined}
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
      {showPanel && <div id={panelId} className="home-activity-panel">{children}</div>}
    </div>
  )
}
