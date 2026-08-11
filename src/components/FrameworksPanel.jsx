import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

export default function FrameworksPanel({ turn }) {
  const { frameworks, toggleFramework } = useBridgeStore()
  const [showAll, setShowAll] = useState(false)

  const relevantFrameworks = Array.isArray(turn?.analysis?.frameworks)
    ? turn.analysis.frameworks
    : []

  const enabledFrameworks = frameworks.filter((f) => f.enabled)

  if (!turn || !turn.analysis || relevantFrameworks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] app-surface-secondary px-4 py-6 text-center text-[13px] app-text-secondary">
        No frameworks matched this message. That's fine — not everything needs a lens.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="text-[12px] app-text-secondary leading-relaxed">
        Lenses are possible ways to read this. They are not diagnoses or labels.
      </div>

      <div className="flex flex-col gap-2">
        {relevantFrameworks.slice(0, showAll ? undefined : 2).map((fw, i) => {
          const config = enabledFrameworks.find((f) => f.id === fw.id)
          const isEnabled = Boolean(config)
          return (
            <div
              key={i}
              className={`rounded-xl p-3 border border-[var(--border)] app-surface-secondary ${isEnabled ? '' : 'opacity-70'}`}
            >
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span className="text-[13px] font-medium app-text-primary">{fw.name}</span>
                <div className="flex items-center gap-2">
                  <div className="w-12 h-1 app-surface-tertiary rounded-full overflow-hidden">
                    <div className="h-full app-accent-bg rounded-full" style={{ width: `${fw.relevance || 50}%` }} />
                  </div>
                  <span className="text-[10px] app-text-meta">{fw.relevance || 50}%</span>
                </div>
              </div>
              <p className="text-[12px] app-text-secondary leading-relaxed">{fw.note}</p>
              {!isEnabled && (
                <button
                  onClick={() => toggleFramework(fw.id)}
                  className="mt-1.5 text-[11px] app-text-ai hover:opacity-80 font-medium press-scale"
                >
                  Enable this lens
                </button>
              )}
            </div>
          )
        })}
        {relevantFrameworks.length > 2 && (
          <button
            onClick={() => setShowAll(!showAll)}
            className="text-[12px] font-medium app-text-secondary hover:app-text-primary py-1"
          >
            {showAll ? 'Show fewer' : `Show ${relevantFrameworks.length - 2} more`}
          </button>
        )}
      </div>

      <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
        <div className="text-[11px] app-text-meta uppercase tracking-wide mb-2">Enabled lenses</div>
        <div className="flex flex-wrap gap-1.5">
          {frameworks.map((f) => (
            <button
              key={f.id}
              onClick={() => toggleFramework(f.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors press-scale ${
                f.enabled
                  ? 'app-surface-ai app-text-ai border-[var(--border-ai)]'
                  : 'app-surface-tertiary app-text-secondary border-[var(--border)] hover:app-surface-secondary'
              }`}
            >
              {f.enabled ? '✓ ' : ''}{f.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
