import { useEffect, useRef } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useTurnAnalysis } from '../hooks/useTurnAnalysis'
import { ANALYSIS_VERSION } from '../lib/agentOrchestrator'

export default function QuestionsPanel({ turn, active }) {
  const { spaces, selectedSpaceId, setView, setInput } = useBridgeStore()
  const { analyze } = useTurnAnalysis()
  const attempted = useRef(null)
  const currentAnalysis = turn?.analysis?.version === ANALYSIS_VERSION ? turn.analysis : null
  const currentSpace = spaces.find((s) => s.id === selectedSpaceId)
  const questions = currentAnalysis?.curiosityQuestions || []
  const suggestions = currentAnalysis?.suggestions || []

  useEffect(() => {
    if (!active || !turn || currentAnalysis || attempted.current === turn.id) return
    attempted.current = turn.id
    analyze(turn).catch(() => { attempted.current = null })
  }, [active, turn, currentAnalysis, analyze])

  const insertIntoReply = (text) => {
    setInput((prev) => {
      const separator = prev.trim().length > 0 ? '\n\n' : ''
      return `${prev.trim()}${separator}${text}`.trimStart()
    })
    setView('talk')
  }

  if (questions.length === 0 && suggestions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] app-surface-secondary px-4 py-8 text-center text-[13px] app-text-secondary">
        No suggestions yet. Send a few more messages and the AI will pick up the context.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {questions.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] app-text-meta uppercase tracking-wide">
            {currentSpace?.id === 'music' ? 'Ask about this' : 'Questions to ask'}
          </div>
          <div className="flex flex-col gap-2">
            {questions.map((q, i) => (
              <button
                key={`q-${i}`}
                onClick={() => insertIntoReply(q)}
                className="text-left rounded-xl border border-[var(--border)] app-surface-secondary p-3 flex items-start gap-2.5 hover:app-surface-tertiary transition-colors press-scale app-shadow-sm"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-text-ai flex-shrink-0 mt-0.5">
                  <circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>
                </svg>
                <span className="text-[13px] app-text-primary leading-snug">{q}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] app-text-meta uppercase tracking-wide">What you could try</div>
          <div className="flex flex-col gap-2">
            {suggestions.slice(0, 3).map((s, i) => (
              <button
                key={`s-${i}`}
                onClick={() => insertIntoReply(s)}
                className="text-left rounded-xl border border-[var(--border)] app-surface-secondary p-3 flex items-start gap-2.5 hover:app-surface-tertiary transition-colors press-scale app-shadow-sm"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-text-secondary flex-shrink-0 mt-0.5">
                  <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
                </svg>
                <span className="text-[13px] app-text-primary leading-snug">{s}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
