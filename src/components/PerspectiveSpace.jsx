import { useState, useEffect } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useThreadAnalysis } from '../hooks/useThreadAnalysis'
import MeaningPanel from './MeaningPanel'
import QuestionsPanel from './QuestionsPanel'
import PatternsPanel from './PatternsPanel'
import MemoryPanel from './MemoryPanel'
import FrameworksPanel from './FrameworksPanel'

const subtabs = [
  { key: 'meaning', label: 'Meaning', icon: MeaningIcon },
  { key: 'questions', label: 'Questions', icon: QuestionsIcon },
  { key: 'patterns', label: 'Patterns', icon: PatternsIcon },
  { key: 'memory', label: 'Notes', icon: MemoryIcon },
  { key: 'frameworks', label: 'Lenses', icon: FrameworksIcon },
]

export default function PerspectiveSpace() {
  const { turns, threads, selectedTurnId, selectedThreadId, perspectiveMode, setPerspectiveMode, participants } = useBridgeStore()
  const [activeSubtab, setActiveSubtab] = useState('meaning')
  const { analyze } = useThreadAnalysis()
  const [analyzing, setAnalyzing] = useState(false)

  const selectedTurn = turns.find((t) => t.id === selectedTurnId)
  const selectedThread = threads.find((t) => t.id === selectedThreadId)
  const threadForTurn = selectedTurn ? threads.find((t) => t.id === selectedTurn.threadId) : selectedThread
  const threadTurns = threadForTurn
    ? turns.filter((t) => t.threadId === threadForTurn.id).sort((a, b) => a.id - b.id)
    : []

  const isThreadMode = perspectiveMode === 'thread'

  useEffect(() => {
    if (!isThreadMode || !threadForTurn || threadTurns.length === 0) return
    if (threadForTurn.analysis && threadForTurn.lastAnalyzedAt) return
    setAnalyzing(true)
    analyze(threadForTurn).finally(() => setAnalyzing(false))
  }, [isThreadMode, threadForTurn, threadTurns.length, analyze])

  const handleAnalyzeThread = async () => {
    if (!threadForTurn || threadTurns.length === 0) return
    setAnalyzing(true)
    await analyze(threadForTurn)
    setAnalyzing(false)
  }

  const turnUser = selectedTurn ? participants.find((p) => p.id === selectedTurn.user) : null

  return (
    <div className="h-full flex flex-col overflow-hidden app-surface-elevated">
      <div className="flex-shrink-0 px-4 py-3 border-b border-[var(--border)] app-surface-glass-strong">
        {/* Mode toggle */}
        <div className="flex items-center gap-1 p-1 rounded-full app-surface-secondary border border-[var(--border)] mb-3 w-fit">
          <button
            onClick={() => setPerspectiveMode('turn')}
            disabled={!selectedTurn}
            className={`px-3 py-1 rounded-full text-[12px] font-medium transition-all ${
              perspectiveMode === 'turn'
                ? 'app-accent-bg text-white app-shadow-sm'
                : 'app-text-secondary hover:app-text-primary disabled:opacity-40'
            }`}
          >
            Message
          </button>
          <button
            onClick={() => setPerspectiveMode('thread')}
            className={`px-3 py-1 rounded-full text-[12px] font-medium transition-all ${
              perspectiveMode === 'thread'
                ? 'app-accent-bg text-white app-shadow-sm'
                : 'app-text-secondary hover:app-text-primary'
            }`}
          >
            Thread
          </button>
        </div>

        {isThreadMode ? (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center text-xs font-semibold app-text-primary">
                #
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold app-text-primary truncate">{threadForTurn?.name || 'Thread'}</div>
                <div className="text-[11px] app-text-meta">{threadTurns.length} message{threadTurns.length !== 1 ? 's' : ''}</div>
              </div>
            </div>
            <div className="text-[13px] sm:text-[14px] app-text-secondary leading-snug line-clamp-3">
              {threadForTurn?.analysis?.summary || (analyzing ? 'Reading the thread…' : 'Tap Analyze to get a perspective on this thread.')}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center text-xs font-semibold app-text-primary">
                {turnUser?.initial || '?'}
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold app-text-primary truncate">{turnUser?.name || 'Unknown'}</div>
                <div className="text-[11px] app-text-meta">Selected message</div>
              </div>
            </div>
            {selectedTurn ? (
              <div className="text-[13px] sm:text-[14px] app-text-secondary leading-snug line-clamp-3">
                “{selectedTurn.text}”
              </div>
            ) : (
              <div className="text-[13px] app-text-secondary">Tap a message to see its perspective.</div>
            )}
          </div>
        )}

        {isThreadMode && (
          <button
            onClick={handleAnalyzeThread}
            disabled={analyzing || !threadForTurn || threadTurns.length === 0}
            className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium border border-[var(--border-ai)] app-surface-ai app-text-ai hover:opacity-80 transition-opacity press-scale disabled:opacity-40"
          >
            {analyzing ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v18"/><path d="M3 12h18"/></svg>
                Analyze thread
              </>
            )}
          </button>
        )}
      </div>

      <div className="flex-shrink-0 px-3 py-2 border-b border-[var(--border)]">
        <div className="flex gap-1.5 overflow-x-auto app-scrollbar pb-0.5">
          {subtabs.map((sub) => {
            const Icon = sub.icon
            const active = activeSubtab === sub.key
            return (
              <button
                key={sub.key}
                onClick={() => setActiveSubtab(sub.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-all press-scale ${
                  active
                    ? 'app-surface-ai app-text-ai border border-[var(--border-ai)] app-shadow-sm'
                    : 'app-text-secondary hover:app-text-primary hover:app-surface-secondary'
                }`}
              >
                <Icon width="13" height="13" />
                {sub.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto app-scrollbar p-4 sm:p-5">
        {isThreadMode ? (
          threadForTurn ? (
            <ThreadPerspectivePanel thread={threadForTurn} turns={threadTurns} analyzing={analyzing} />
          ) : (
            <EmptyPerspective message="Select a thread to see its perspective." />
          )
        ) : selectedTurn ? (
          <div className="space-y-4">
            {activeSubtab === 'meaning' && <MeaningPanel turn={selectedTurn} thread={threadForTurn} threadTurns={threadTurns} />}
            {activeSubtab === 'questions' && <QuestionsPanel turn={selectedTurn} thread={threadForTurn} threadTurns={threadTurns} />}
            {activeSubtab === 'patterns' && <PatternsPanel thread={threadForTurn} threadTurns={threadTurns} />}
            {activeSubtab === 'memory' && <MemoryPanel />}
            {activeSubtab === 'frameworks' && <FrameworksPanel turn={selectedTurn} thread={threadForTurn} threadTurns={threadTurns} />}
          </div>
        ) : (
          <EmptyPerspective message="Tap a message in Talk to see different ways to understand it." />
        )}
      </div>
    </div>
  )
}

function ThreadPerspectivePanel({ thread, turns, analyzing }) {
  const analysis = thread?.analysis

  if (analyzing && !analysis) {
    return <EmptyPerspective message="Reading the thread…" />
  }

  if (!analysis) {
    return <EmptyPerspective message="Tap Analyze thread above to get a perspective." />
  }

  const fields = [
    { label: 'Summary', value: analysis.summary },
    { label: 'Open need', value: analysis.openNeed },
    { label: 'Tension', value: analysis.tension },
    { label: 'Pattern', value: analysis.pattern },
    { label: 'Suggested focus', value: analysis.suggestedFocus },
  ].filter((f) => f.value)

  return (
    <div className="space-y-3">
      {fields.map((field) => (
        <div key={field.label} className="rounded-[var(--radius)] border border-[var(--border)] app-surface-secondary p-4 app-shadow-sm">
          <div className="text-[11px] app-text-meta uppercase tracking-wide mb-1.5">{field.label}</div>
          <div className="text-[14px] app-text-primary leading-snug">{field.value}</div>
        </div>
      ))}
      {typeof analysis.confidence === 'number' && (
        <div className="rounded-[var(--radius)] border border-[var(--border)] app-surface-secondary p-4 app-shadow-sm">
          <div className="text-[11px] app-text-meta uppercase tracking-wide mb-2">Confidence</div>
          <div className="h-2 rounded-full bg-[var(--border)] overflow-hidden">
            <div
              className="h-full rounded-full app-accent-bg"
              style={{ width: `${Math.max(0, Math.min(100, analysis.confidence))}%` }}
            />
          </div>
          <div className="text-[12px] app-text-meta mt-1.5">{analysis.confidence}%</div>
        </div>
      )}
    </div>
  )
}

function EmptyPerspective({ message }) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
      <div className="w-12 h-12 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center mb-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-text-secondary">
          <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
        </svg>
      </div>
      <div className="text-[15px] font-semibold app-text-primary">No perspective yet</div>
      <div className="text-[13px] app-text-secondary mt-1">{message}</div>
    </div>
  )
}

function MeaningIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg> }
function QuestionsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg> }
function PatternsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> }
function MemoryIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> }
function FrameworksIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg> }
