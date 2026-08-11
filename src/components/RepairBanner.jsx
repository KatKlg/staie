import { useBridgeStore } from '../stores/useBridgeStore'
import { runRepairMode } from '../lib/agentOrchestrator'
import { useState, useEffect } from 'react'

export default function RepairBanner() {
  const { repairMode, participants, turns, constitution, discoveries, toggleRepairMode } = useBridgeStore()
  const [facilitation, setFacilitation] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!repairMode) {
      setFacilitation(null)
      return
    }

    let cancelled = false
    const load = async () => {
      setLoading(true)
      const context = {
        constitution: constitution.filter((c) => c.agreed).map((c) => c.text),
        discoveries: discoveries.map((d) => d.text),
      }
      const result = await runRepairMode(turns, context, participants)
      if (!cancelled) {
        setFacilitation(result)
        setLoading(false)
      }
    }
    load()

    return () => { cancelled = true }
  }, [repairMode, turns, constitution, discoveries, participants])

  if (!repairMode) return null

  return (
    <div className="flex-shrink-0 border-b app-border app-surface px-3 sm:px-5 py-3 mb-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300 flex items-center justify-center flex-shrink-0">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
            </div>
            <div>
              <div className="text-[14px] font-semibold app-text-primary">Repair mode active</div>
              <p className="text-[12px] app-text-secondary max-w-[520px] mt-0.5">
                The coach is acting as a neutral facilitator. It describes the interaction pattern, not the people.
              </p>
            </div>
          </div>
          <button
            onClick={toggleRepairMode}
            className="px-3 py-1.5 rounded-full text-[12px] font-semibold border border-rose-300 dark:border-rose-700 app-surface text-rose-700 dark:text-rose-200 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors flex-shrink-0"
          >
            Exit repair
          </button>
        </div>

        {loading && (
          <div className="mt-3 text-[12px] app-text-secondary">Reading the conversation...</div>
        )}

        {facilitation && (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl app-surface border border-rose-200 dark:border-rose-800 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300 mb-1.5">Pattern the coach sees</div>
              <div className="text-[14px] app-text-primary leading-relaxed">{facilitation.patternDescription}</div>
            </div>

            {Array.isArray(facilitation.questions) && facilitation.questions.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {facilitation.questions.map((q, i) => (
                  <div key={i} className="rounded-2xl app-surface border border-rose-200 dark:border-rose-800 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300 mb-1.5">For {q.for}</div>
                    <div className="text-[14px] app-text-primary leading-relaxed">{q.question}</div>
                  </div>
                ))}
              </div>
            )}

            {facilitation.suggestedPause && (
              <div className="text-[13px] app-text-secondary italic">{facilitation.suggestedPause}</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
