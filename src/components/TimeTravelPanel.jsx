import { useState, useEffect } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { runTimeTravel } from '../lib/agentOrchestrator'

export default function TimeTravelPanel() {
  const { turns, sharedNotes, learnings, participants } = useBridgeStore()
  const [selectedTurnId, setSelectedTurnId] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)

  const sortedTurns = [...turns].sort((a, b) => a.id - b.id)
  const selectedTurn = sortedTurns.find((t) => t.id === selectedTurnId)

  useEffect(() => {
    if (!selectedTurn) {
      setResult(null)
      return
    }

    let cancelled = false
    const load = async () => {
      setLoading(true)
      const context = {
        sharedNotes: sharedNotes.filter((c) => c.agreed).map((c) => c.text),
        learnings: learnings.map((d) => d.text),
      }
      const res = await runTimeTravel(selectedTurn, context)
      if (!cancelled) {
        setResult(res)
        setLoading(false)
      }
    }
    load()

    return () => { cancelled = true }
  }, [selectedTurn, sharedNotes, learnings])

  return (
    <div>
      <p className="text-[13px] app-text-secondary mb-3">
        Pick any past turn and re-read it with what the relationship has learned since then.
      </p>

      <div className="mb-4">
        <label className="block text-[12px] font-medium app-text-primary mb-1.5">Select a historical turn</label>
        <select
          value={selectedTurnId || ''}
          onChange={(e) => setSelectedTurnId(Number(e.target.value) || null)}
          className="w-full px-3 py-2 rounded-xl border app-border bg-transparent app-text-primary text-[13px] outline-none focus:border-neutral-400"
        >
          <option value="">Choose a turn...</option>
          {sortedTurns.map((t) => {
            const user = participants.find((p) => p.id === t.user) || { name: 'Unknown' }
            const preview = t.text.length > 60 ? `${t.text.slice(0, 60)}...` : t.text
            return (
              <option key={t.id} value={t.id}>
                {user.name}: {preview}
              </option>
            )
          })}
        </select>
      </div>

      {selectedTurn && (
        <div className="rounded-2xl border app-border app-surface-secondary p-4 mb-4">
          <div className="text-[11px] uppercase tracking-wide app-text-secondary mb-1">Original signal</div>
          <div className="text-[15px] italic app-text-primary leading-relaxed">"{selectedTurn.text}"</div>
        </div>
      )}

      {loading && (
        <div className="text-[13px] app-text-secondary">Looking back with current understanding...</div>
      )}

      {result && (
        <div className="space-y-3">
          <RetrospectiveCard title="What they were probably trying to say" text={result.likelyIntention} />
          <RetrospectiveCard title="What the other person(s) might have heard" text={result.likelyReceived} />
          <RetrospectiveCard title="Where the conversation likely diverged" text={result.divergence} />
          {result.compassionNote && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 dark:bg-rose-900/20 p-4">
              <div className="text-[11px] font-medium uppercase tracking-wide text-rose-800 dark:text-rose-200 mb-1">Compassion note</div>
              <div className="text-[14px] text-rose-900 dark:text-rose-100 leading-relaxed italic">"{result.compassionNote}"</div>
            </div>
          )}
        </div>
      )}

      {!selectedTurn && !loading && (
        <div className="rounded-2xl border border-dashed app-border app-surface-secondary px-4 py-8 text-center text-[13px] app-text-secondary">
          Select a turn to travel back in time.
        </div>
      )}
    </div>
  )
}

function RetrospectiveCard({ title, text }) {
  return (
    <div className="rounded-2xl border app-border app-surface p-4">
      <div className="text-[11px] font-medium uppercase tracking-wide app-text-secondary mb-2">{title}</div>
      <div className="text-[14px] app-text-primary leading-relaxed">{text}</div>
    </div>
  )
}
