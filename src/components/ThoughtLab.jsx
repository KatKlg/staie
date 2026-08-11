import { useBridgeStore } from '../stores/useBridgeStore'
import { useState } from 'react'
import { callGemini } from '../lib/gemini'

export default function ThoughtLab() {
  const { workspaceOpen, toggleWorkspace, setInput, currentUserId, participants } = useBridgeStore()
  const [draft, setDraft] = useState('')
  const [reflection, setReflection] = useState(null)
  const [loading, setLoading] = useState(false)

  const currentUser = participants.find((p) => p.id === currentUserId) || participants[0]

  const runReflection = async () => {
    if (!draft.trim()) return
    setLoading(true)
    const result = await callGemini('reflection', { rawThought: draft })
    setReflection(result)
    setLoading(false)
  }

  const moveToDraft = (text = null) => {
    const content = (text ?? draft).trim()
    if (!content) return

    const existing = useBridgeStore.getState().draftInput.trim()
    const composed = existing ? `${existing}\n\n${content}` : content
    setInput(composed)
    setDraft('')
    setReflection(null)
    if (workspaceOpen) toggleWorkspace()
  }

  return (
    <>
      <div className="mb-2">
        <button
          onClick={toggleWorkspace}
          className="flex items-center gap-1.5 text-[12px] app-text-secondary hover:app-text-primary transition-colors press-scale"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: workspaceOpen ? 'rotate(45deg)' : 'rotate(0deg)', transition: 'transform 0.15s' }}>
            <path d="M12 5v14M5 12h14"/>
          </svg>
          {workspaceOpen ? 'Close thought lab' : 'Open thought lab'}
        </button>
      </div>
      {workspaceOpen && (
        <div className="rounded-[var(--radius)] border border-[var(--border)] app-surface-elevated p-4 mb-3 app-shadow-sm float-up">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[14px] font-semibold app-text-primary">Thought lab</span>
            <span className="text-[11px] app-text-meta">Only {currentUser?.name} can see this</span>
          </div>
          <p className="text-[12px] app-text-secondary mb-3 leading-relaxed">
            Dump raw thoughts here before deciding what to send. The AI can help you find what you are trying to say.
          </p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full min-h-[90px] px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-transparent app-text-primary text-[15px] leading-relaxed outline-none focus:border-[var(--accent)] resize-none mb-3"
            placeholder="I don't know what I want to say yet, but..."
          />
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="flex gap-2">
              <button
                onClick={runReflection}
                disabled={loading || !draft.trim()}
                className="text-[13px] font-medium app-text-primary px-3.5 py-2 rounded-full app-surface-secondary border border-[var(--border)] disabled:opacity-50 transition-all hover:app-surface-tertiary press-scale"
              >
                {loading ? 'Reflecting...' : 'Reflect on this'}
              </button>
              <button onClick={() => setDraft('')} className="text-[13px] app-text-secondary px-3 py-2 rounded-full hover:app-surface-secondary transition-colors press-scale">Clear</button>
            </div>
            <button onClick={() => moveToDraft()} className="text-[13px] font-medium text-white px-4 py-2 rounded-full app-accent-bg hover:app-accent-hover-bg transition-all app-shadow-sm app-glow press-scale">
              Move to draft
            </button>
          </div>

          {reflection && (
            <div className="mt-4 rounded-[var(--radius)] border border-[var(--border)] app-surface-secondary p-3 app-shadow-sm float-up">
              <div className="text-[13px] font-semibold app-text-primary mb-2">Possible meaning underneath</div>
              <div className="grid gap-2 text-[13px] app-text-primary">
                {reflection.emotion && <div><span className="app-text-secondary">Feeling:</span> {reflection.emotion}</div>}
                {reflection.need && <div><span className="app-text-secondary">Need:</span> {reflection.need}</div>}
                {reflection.fear && <div><span className="app-text-secondary">Worry:</span> {reflection.fear}</div>}
                {reflection.request && <div><span className="app-text-secondary">What would help:</span> {reflection.request}</div>}
                {reflection.draft && (
                  <div className="pt-2 border-t border-[var(--border)]">
                    <div className="text-[11px] app-text-secondary mb-1">A possible starting draft</div>
                    <div className="text-[13px] app-text-primary italic">"{reflection.draft}"</div>
                    <button onClick={() => moveToDraft(reflection.draft)} className="mt-2 text-[11px] app-accent hover:opacity-80 font-medium">
                      Use this as a starting draft
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
