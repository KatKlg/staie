import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import MeaningPanel from './MeaningPanel'
import QuestionsPanel from './QuestionsPanel'
import PatternsPanel from './PatternsPanel'
import MemoryPanel from './MemoryPanel'
import FrameworksPanel from './FrameworksPanel'
import TimeTravelPanel from './TimeTravelPanel'
import HealthBars from './HealthBars'
import { useTurnAnalysis } from '../hooks/useTurnAnalysis'

const subtabs = [
  { key: 'meaning', label: 'Meaning', icon: MeaningIcon },
  { key: 'questions', label: 'Questions', icon: QuestionsIcon },
  { key: 'patterns', label: 'Patterns', icon: PatternsIcon },
  { key: 'memory', label: 'Memory', icon: MemoryIcon },
  { key: 'frameworks', label: 'Frameworks', icon: FrameworksIcon },
  { key: 'time-travel', label: 'Time travel', icon: TimeTravelIcon },
]

export default function CoachSheet({ onClose }) {
  const { selectedTurnId, selectedThreadId, selectedVersionId, activeSubtab, setSubtab, turns, threads, selectThread, setSpace, closeCoach, addClarificationAnswer, currentUserId, participants } = useBridgeStore()
  const { analyze } = useTurnAnalysis()
  const [answerText, setAnswerText] = useState('')

  const selectedTurn = turns.find((t) => t.id === selectedTurnId)
  const selectedThread = threads.find((t) => t.id === selectedThreadId)
    || threads.find((t) => t.id === selectedTurn?.threadId)
    || threads[0]
  const selectedVersion = Array.isArray(selectedTurn?.versions)
    ? selectedTurn.versions.find((v) => v.id === selectedVersionId)
      || selectedTurn.versions[selectedTurn.versions.length - 1]
    : null

  const user = selectedTurn ? (participants.find((p) => p.id === selectedTurn.user) || { name: 'Unknown', initial: '?' }) : null
  const isOwnTurn = selectedTurn && selectedTurn.user === currentUserId
  const needsClarification = selectedTurn && (selectedTurn.analysis?.status === 'clarification_needed' || selectedTurn.clarification)
  const hasAnswered = selectedTurn?.clarification?.answers?.length > 0

  const handleClose = () => {
    if (onClose) onClose()
    else closeCoach()
  }

  const submitClarification = async () => {
    if (!selectedTurn || !answerText.trim()) return
    addClarificationAnswer(selectedTurn.id, currentUserId, answerText.trim())
    setAnswerText('')

    const store = useBridgeStore.getState()
    const updatedTurn = store.turns.find((t) => t.id === selectedTurn.id)
    const context = {
      constitution: store.constitution.filter((c) => c.agreed).map((c) => c.text),
      discoveries: store.discoveries.map((d) => d.text),
    }
    await analyze(updatedTurn, context, updatedTurn.clarification)
  }

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div className="absolute inset-0 bg-black/20 dark:bg-black/40" onClick={handleClose} />
      <div className="relative h-full w-full sm:w-[min(640px,90vw)] app-surface border-l app-border app-shadow overflow-y-auto app-scrollbar">
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-3 app-surface-glass border-b app-border backdrop-blur">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full app-accent-bg text-white flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            </div>
            <div>
              <h2 className="text-[15px] font-semibold app-text-primary">Coach</h2>
              <p className="text-[11px] app-text-secondary">{selectedTurn ? 'Reading the selected message' : 'Relationship overview'}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-full app-text-secondary hover:app-text-primary hover:app-surface-secondary transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
          </button>
        </div>

        <div className="px-4 sm:px-6 py-5 pb-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {selectedTurn ? (
              <SignalCard
                turn={selectedTurn}
                thread={selectedThread}
                version={selectedVersion}
                user={user}
                onContinue={() => { selectThread(selectedThread.id); setSpace('talk'); handleClose() }}
              />
            ) : (
              <EmptyCoachState onTalk={() => { setSpace('talk'); handleClose() }} />
            )}

            {selectedTurn && needsClarification && (
              <ClarificationCard
                turn={selectedTurn}
                isOwnTurn={isOwnTurn}
                hasAnswered={hasAnswered}
                answerText={answerText}
                setAnswerText={setAnswerText}
                onSubmit={submitClarification}
                participants={participants}
                currentUserId={currentUserId}
              />
            )}

            <div>
              <div className="flex gap-1 overflow-x-auto app-scrollbar pb-2 -mx-4 px-4 sm:-mx-6 sm:px-6">
                {subtabs.map((sub) => {
                  const Icon = sub.icon
                  return (
                    <button
                      key={sub.key}
                      onClick={() => setSubtab(sub.key)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors ${
                        activeSubtab === sub.key
                          ? 'app-accent-bg text-white'
                          : 'app-surface-secondary app-text-primary border app-border hover:app-surface-tertiary'
                      }`}
                    >
                      <Icon width="14" height="14" />
                      {sub.label}
                    </button>
                  )
                })}
              </div>

              <div className="min-h-[200px] pt-2">
                {activeSubtab === 'meaning' && <MeaningPanel turn={selectedTurn} />}
                {activeSubtab === 'questions' && <QuestionsPanel turn={selectedTurn} />}
                {activeSubtab === 'patterns' && <PatternsPanel />}
                {activeSubtab === 'memory' && <MemoryPanel />}
                {activeSubtab === 'frameworks' && <FrameworksPanel turn={selectedTurn} />}
                {activeSubtab === 'time-travel' && <TimeTravelPanel />}
              </div>
            </div>

            <div className="pt-4 border-t app-border">
              <HealthBars />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function SignalCard({ turn, thread, version, user, onContinue }) {
  const confidence = turn.analysis?.confidence
  const lowConfidence = typeof confidence === 'number' && confidence < 70

  return (
    <div className="rounded-2xl app-surface border app-border p-4 app-shadow">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-full app-surface-secondary border app-border flex items-center justify-center text-sm font-semibold app-text-primary">
          {user?.initial || '?'}
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold app-text-primary truncate">{user?.name || 'Unknown'}</div>
          <div className="text-[11px] app-text-secondary">{thread?.name} · {turn.time}</div>
        </div>
        {version && version.kind !== 'original' && (
          <span className="ml-auto text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full app-surface-tertiary app-text-secondary">{version.kind}</span>
        )}
      </div>

      <div className="text-[15px] app-text-primary leading-relaxed italic mb-3">
        "{turn.text}"
      </div>

      {turn.kind === 'voice' && (
        <div className="text-[12px] app-accent mb-3">Voice note</div>
      )}

      {Array.isArray(turn.analysis?.moves) && turn.analysis.moves.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {turn.analysis.moves.map((m) => (
            <span key={m} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium app-surface-secondary app-text-primary border app-border">{m}</span>
          ))}
        </div>
      )}

      {typeof confidence === 'number' && (
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[11px] app-text-secondary">Confidence</span>
          <div className="flex-1 h-1.5 app-surface-tertiary rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${lowConfidence ? 'bg-amber-500' : 'app-accent-bg'}`} style={{ width: `${confidence}%` }} />
          </div>
          <span className={`text-[11px] font-medium min-w-[32px] text-right ${lowConfidence ? 'text-amber-500' : 'app-text-primary'}`}>{confidence}%</span>
        </div>
      )}

      <button
        onClick={onContinue}
        className="text-[13px] font-medium app-accent hover:opacity-80 underline underline-offset-2"
      >
        Continue this thread in Talk
      </button>
    </div>
  )
}

function ClarificationCard({ turn, isOwnTurn, hasAnswered, answerText, setAnswerText, onSubmit, participants, currentUserId }) {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 p-4">
      <div className="flex items-center gap-2 mb-2">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-amber-600 dark:text-amber-300"><path d="M12 9v2m0 4h.01"/><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
        <div className="text-[13px] font-semibold app-text-primary">Clarification needed</div>
      </div>
      <div className="text-[14px] app-text-primary mb-3">
        {turn.clarification?.question || 'What did you mean here?'}
      </div>

      {hasAnswered ? (
        <div className="space-y-2">
          <div className="text-[12px] font-semibold app-text-secondary">Answers</div>
          {turn.clarification.answers.map((a, i) => {
            const answerer = participants.find((p) => p.id === a.user) || { name: a.user }
            return (
              <div key={i} className="rounded-xl app-surface border border-amber-300 dark:border-amber-700 p-2.5 text-[13px] app-text-primary">
                <span className="font-semibold">{answerer.name}:</span> {a.text}
              </div>
            )
          })}
          <div className="text-[12px] text-amber-700 dark:text-amber-300">Re-analysis complete.</div>
        </div>
      ) : (
        <div>
          <div className="text-[12px] app-text-secondary mb-1.5">
            {isOwnTurn
              ? 'Answer to help the coach understand what your partner might have heard.'
              : `Answer as ${participants.find((p) => p.id === turn.user)?.name}'s partner to help the coach understand what you heard.`}
          </div>
          <div className="flex gap-2">
            <textarea
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Type a clarifying answer..."
              className="flex-1 min-h-[56px] px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-transparent app-text-primary text-[13px] leading-relaxed outline-none focus:border-amber-500 resize-none"
            />
            <button
              onClick={onSubmit}
              disabled={!answerText.trim()}
              className="px-3 py-2 rounded-xl bg-amber-600 text-white text-[13px] font-medium disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function EmptyCoachState({ onTalk }) {
  return (
    <div className="rounded-2xl app-surface border app-border p-6 text-center">
      <div className="w-10 h-10 rounded-full app-surface-secondary border app-border flex items-center justify-center mx-auto mb-3">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-text-secondary"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
      </div>
      <div className="text-[15px] font-semibold app-text-primary mb-1">No message selected</div>
      <div className="text-[13px] app-text-secondary mb-4">Tap a message in Talk to see its coach reading.</div>
      <button
        onClick={onTalk}
        className="px-4 py-2 rounded-full app-accent-bg text-white text-[13px] font-medium"
      >
        Go to Talk
      </button>
    </div>
  )
}

function MeaningIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg> }
function QuestionsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg> }
function PatternsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> }
function MemoryIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> }
function FrameworksIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg> }
function TimeTravelIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> }
