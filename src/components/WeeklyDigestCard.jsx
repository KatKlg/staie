import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

// "Your week" card: staie's short celebratory digest. Celebration first,
// real moments quoted, one playful question to try. Dismissible; it comes
// back next week on its own.
export default function WeeklyDigestCard() {
  const digest = useBridgeStore((s) => s.digest)
  const [dismissed, setDismissed] = useState(false)

  if (!digest?.text || dismissed) return null

  return (
    <section className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5 relative float-up">
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-3 right-3 w-7 h-7 rounded-full app-text-meta hover:app-text-primary app-surface-secondary press-scale text-[13px]"
        aria-label="Dismiss"
      >
        ×
      </button>
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-2">
        Your week 💜
      </div>
      <p className="text-[13px] app-text-primary leading-relaxed mb-3 pr-6">{digest.text}</p>

      {digest.highlights?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {digest.highlights.map((h, i) => (
            <span
              key={i}
              className="text-[11px] px-2.5 py-1 rounded-full app-surface-secondary app-text-secondary"
            >
              {h}
            </span>
          ))}
        </div>
      )}

      {digest.moment && (
        <div className="rounded-[var(--radius-sm)] app-surface-secondary px-3.5 py-2.5 mb-3">
          <span className="text-[10px] font-semibold uppercase tracking-wider app-text-meta block mb-0.5">Moment of the week</span>
          <span className="text-[13px] app-text-primary">{digest.moment}</span>
        </div>
      )}

      {digest.question && (
        <div className="rounded-[var(--radius-sm)] app-surface-secondary px-3.5 py-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider app-text-meta block mb-0.5">Try this</span>
          <span className="text-[13px] app-text-primary">{digest.question}</span>
        </div>
      )}
    </section>
  )
}
