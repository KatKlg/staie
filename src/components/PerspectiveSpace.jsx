import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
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
  const { turns, selectedTurnId, participants } = useBridgeStore()
  const [activeSubtab, setActiveSubtab] = useState('meaning')

  const selectedTurn = turns.find((t) => t.id === selectedTurnId)
  const user = selectedTurn ? participants.find((p) => p.id === selectedTurn.user) : null

  return (
    <div className="h-full flex flex-col overflow-hidden app-surface-elevated">
      <div className="flex-shrink-0 px-4 py-3 border-b border-[var(--border)] app-surface-glass-strong">
        <div className="flex items-center gap-2 mb-2.5">
          <div className="w-7 h-7 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center text-xs font-semibold app-text-primary">
            {user?.initial || '?'}
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold app-text-primary truncate">{user?.name || 'Unknown'}</div>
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
        {selectedTurn ? (
          <div className="space-y-4">
            {activeSubtab === 'meaning' && <MeaningPanel turn={selectedTurn} />}
            {activeSubtab === 'questions' && <QuestionsPanel turn={selectedTurn} />}
            {activeSubtab === 'patterns' && <PatternsPanel />}
            {activeSubtab === 'memory' && <MemoryPanel />}
            {activeSubtab === 'frameworks' && <FrameworksPanel turn={selectedTurn} />}
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
            <div className="w-12 h-12 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center mb-3">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-text-secondary">
                <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
              </svg>
            </div>
            <div className="text-[15px] font-semibold app-text-primary">No message selected</div>
            <div className="text-[13px] app-text-secondary mt-1">Tap a message in Talk to see different ways to understand it.</div>
          </div>
        )}
      </div>
    </div>
  )
}

function MeaningIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg> }
function QuestionsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg> }
function PatternsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> }
function MemoryIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> }
function FrameworksIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg> }
