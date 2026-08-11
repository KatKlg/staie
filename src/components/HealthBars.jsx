import { useBridgeStore } from '../stores/useBridgeStore'
import { calculateHealth } from '../lib/healthCalculator'

export default function HealthBars({ compact = false }) {
  const turns = useBridgeStore((s) => s.turns)
  const threads = useBridgeStore((s) => s.threads)
  const healthSnapshots = useBridgeStore((s) => s.healthSnapshots)

  const previousHealth = healthSnapshots.length > 0 ? healthSnapshots[healthSnapshots.length - 1] : null
  const health = calculateHealth(turns, threads, previousHealth)

  const items = [
    { key: 'connection', label: 'Connection', color: 'bg-blue-500' },
    { key: 'curiosity', label: 'Curiosity', color: 'bg-violet-500' },
    { key: 'understanding', label: 'Understanding', color: 'bg-indigo-500' },
    { key: 'defensiveness', label: 'Defensiveness', color: 'bg-rose-500', invert: true },
    { key: 'drift', label: 'Topic drift', color: 'bg-amber-500', invert: true },
  ]

  if (compact) {
    return (
      <div className="grid grid-cols-5 gap-2">
        {items.map((item) => (
          <div key={item.key} className="flex flex-col gap-1">
            <div className="h-1.5 app-surface-tertiary rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${item.color}`} style={{ width: `${health[item.key]}%` }} />
            </div>
            <div className="text-[9px] app-text-meta uppercase tracking-wide truncate">{item.label}</div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="text-[11px] app-text-meta uppercase tracking-wide flex items-center gap-1.5">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
        Conversation health
      </div>
      <div className="flex flex-col gap-2.5">
        {items.map((item) => (
          <div key={item.key}>
            <div className="flex justify-between text-xs mb-1">
              <span className="app-text-secondary">{item.label}</span>
              <span className="font-medium app-text-primary">{health[item.key]}%</span>
            </div>
            <div className="h-1.5 app-surface-tertiary rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${item.color}`} style={{ width: `${health[item.key]}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
