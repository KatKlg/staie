import { useMemo, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { detectPatterns } from '../lib/patternDetector'

export default function PatternsPanel() {
  const turns = useBridgeStore((s) => s.turns)
  const threads = useBridgeStore((s) => s.threads)
  const patterns = useMemo(() => detectPatterns(turns.filter(t => t.analysis), threads), [turns, threads])
  const detectedPatterns = patterns.filter((p) => p.detected)
  const [showAll, setShowAll] = useState(false)

  return (
    <div className="space-y-3">
      {detectedPatterns.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] app-surface-secondary px-4 py-6 text-center text-[13px] app-text-secondary">
          No earlier patterns to show.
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

    </div>
  )
}
