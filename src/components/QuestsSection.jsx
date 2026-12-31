import ExperienceIdea from './ExperienceIdea'
import { useEffect } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { questProgress, refreshQuests, streaks } from '../lib/quests'
import { TokenIcon } from './ExchangeSection'

// Cooperative weekly quests: three small things to win together, with
// diamond rewards for both. Streak chips celebrate consecutive days without
// ever comparing the two people.
export default function QuestsSection() {
  const quests = useBridgeStore((s) => s.quests)
  const turns = useBridgeStore((s) => s.turns)
  const exchanges = useBridgeStore((s) => s.exchanges)
  const play = useBridgeStore((s) => s.play)

  // Completion detection (and reward payout) is idempotent; re-run it as
  // the underlying data moves.
  useEffect(() => {
    refreshQuests()
  }, [turns, exchanges, play])

  const s = useBridgeStore.getState()
  const { moments, duo } = streaks(s)
  const items = quests?.items || []

  if (items.length === 0) return null

  return (
    <section className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="font-display text-[16px] sm:text-[17px] app-text-primary">This week's quests</span>
        <div className="flex gap-1.5">
          {moments > 1 && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full app-surface-secondary app-text-primary">
              🔥 {moments} days
            </span>
          )}
          {duo > 1 && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full app-surface-secondary app-text-primary">
              ❓ {duo} days
            </span>
          )}
        </div>
      </div>
      <div className="space-y-2.5">
        {items.map((q) => {
          const progress = q.done ? q.target : questProgress(q.id, s)
          const pct = Math.min(100, Math.round((progress / q.target) * 100))
          return (
            <div key={q.id} className="rounded-[var(--radius)] app-surface-secondary p-3">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[13px] app-text-primary">
                  {q.emoji} {q.text}
                </span>
                {q.done ? (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full app-accent-bg flex-shrink-0">
                    +{q.reward}<TokenIcon size={14} />
                  </span>
                ) : (
                  <span className="text-[10px] app-text-meta flex-shrink-0">{progress}/{q.target}</span>
                )}
              </div>
              <div className="h-1 rounded-full app-surface-tertiary overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${q.done ? 'app-accent-bg' : 'bg-[var(--accent)] opacity-60'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              {!q.done && <ExperienceIdea key={quests.week+q.id} questId={q.id} />}
            </div>
          )
        })}
      </div>
    </section>
  )
}
