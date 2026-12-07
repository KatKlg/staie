import { useMemo, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { detectPatterns, summarizePattern } from '../lib/patternDetector'

export default function PatternsPanel() {
  const turns = useBridgeStore((s) => s.turns)
  const threads = useBridgeStore((s) => s.threads)
  const patterns = useMemo(() => detectPatterns(turns, threads), [turns, threads])
  const detectedPatterns = patterns.filter((p) => p.detected)
  const [showAll, setShowAll] = useState(false)

  return (
    <div className="space-y-3">
      {detectedPatterns.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] app-surface-secondary px-4 py-6 text-center text-[13px] app-text-secondary">
          No strong patterns yet. Keep talking. The assistant notices loops over time.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {detectedPatterns.slice(0, showAll ? undefined : 2).map((p, i) => (
            <div key={i} className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
              <div className="flex justify-between items-start gap-3 mb-1.5">
                <span className="text-[13px] font-medium app-text-primary">{p.name}</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100/80 text-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
                  {p.frequency}
                </span>
              </div>
              <p className="text-[12px] app-text-secondary leading-relaxed">{p.desc}</p>
              {summarizePattern(p) && (
                <div className="mt-2 text-[11px] app-text-secondary app-surface-elevated rounded-lg px-2.5 py-1.5 border border-[var(--border)]">
                  {summarizePattern(p)}
                </div>
              )}
            </div>
          ))}
          {detectedPatterns.length > 2 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="text-[12px] font-medium app-text-secondary hover:app-text-primary py-1"
            >
              {showAll ? 'Show fewer' : `Show ${detectedPatterns.length - 2} more`}
            </button>
          )}
        </div>
      )}

      <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
        <div className="text-[11px] app-text-meta uppercase tracking-wide mb-2">What we're watching</div>
        <div className="flex flex-col gap-1.5">
          {patterns.map((p, i) => (
            <div key={i} className={`flex items-center justify-between text-[12px] px-2.5 py-1.5 rounded-lg border ${p.detected ? 'app-surface-elevated border-[var(--border)]' : 'app-surface-tertiary border-[var(--border)] opacity-70'}`}>
              <span className="app-text-primary">{p.name}</span>
              <span className="text-[10px] app-text-meta">{p.illustrative ? 'Example' : p.detected ? 'Noticed' : 'Not yet'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
