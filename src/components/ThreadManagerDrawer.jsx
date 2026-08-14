import { useBridgeStore } from '../stores/useBridgeStore'

export default function ThreadManagerDrawer({ spaceId, onClose }) {
  const {
    spaces,
    threads,
    turns,
    selectedThreadIds,
    threadSelectionMode,
    enterThreadSelectionMode,
    exitThreadSelectionMode,
    toggleThreadSelection,
    deleteThreads,
    moveThreads,
  } = useBridgeStore()

  const currentSpace = spaces.find((s) => s.id === spaceId)
  const spaceThreads = threads.filter((t) => t.spaceId === spaceId)

  const threadTurnCounts = threads.reduce((acc, thread) => {
    acc[thread.id] = turns.filter((t) => t.threadId === thread.id).length
    return acc
  }, {})

  const handleDelete = () => {
    if (selectedThreadIds.length === 0) return
    deleteThreads(selectedThreadIds)
    onClose()
  }

  const handleMove = (targetSpaceId) => {
    if (selectedThreadIds.length === 0) return
    moveThreads({ threadIds: selectedThreadIds, targetSpaceId })
    onClose()
  }

  const close = () => {
    exitThreadSelectionMode()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={close} />
      <div className="relative w-full sm:w-[min(520px,92vw)] max-h-[85dvh] sm:max-h-[80vh] flex flex-col rounded-t-[var(--radius-xl)] sm:rounded-[var(--radius-xl)] glass-card-strong app-shadow-xl float-up">
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
          <div className="min-w-0">
            <div className="text-[17px] font-semibold app-text-primary truncate">
              {threadSelectionMode ? `${selectedThreadIds.length} selected` : `Threads in ${currentSpace?.name || 'this room'}`}
            </div>
            <div className="text-[12px] app-text-meta">
              {threadSelectionMode ? 'Choose threads to move or delete' : `${spaceThreads.length} thread${spaceThreads.length !== 1 ? 's' : ''}`}
            </div>
          </div>
          <button
            onClick={close}
            className="w-10 h-10 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary flex items-center justify-center press-scale flex-shrink-0"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Thread list */}
        <div className="flex-1 overflow-y-auto app-scrollbar p-5 space-y-2">
          {spaceThreads.length === 0 && (
            <div className="text-center py-8 text-[14px] app-text-secondary">
              No threads in this room yet.
            </div>
          )}
          {spaceThreads.map((thread) => {
            const isSelected = selectedThreadIds.includes(thread.id)
            return (
              <button
                key={thread.id}
                onClick={() => {
                  if (!threadSelectionMode) enterThreadSelectionMode()
                  toggleThreadSelection(thread.id)
                }}
                className={`w-full flex items-center gap-3 text-left rounded-[var(--radius)] px-4 py-3 transition-all border ${
                  isSelected
                    ? 'app-surface-tertiary border-[var(--accent)]/50'
                    : 'app-surface-secondary/50 border-transparent hover:app-surface-tertiary hover:border-[var(--border)]'
                } press-scale`}
              >
                <span
                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center text-[11px] font-bold flex-shrink-0 transition-colors ${
                    isSelected
                      ? 'app-accent-bg border-[var(--accent)] text-white'
                      : 'app-surface-elevated border-[var(--border)] app-text-secondary'
                  }`}
                >
                  {isSelected && '✓'}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium app-text-primary truncate">{thread.name}</div>
                  <div className="text-[12px] app-text-meta truncate">
                    {thread.topic || 'No topic'} · {threadTurnCounts[thread.id] || 0} message{threadTurnCounts[thread.id] !== 1 ? 's' : ''}
                  </div>
                </div>
                <span className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full flex-shrink-0 ${thread.state === 'resolved' ? 'app-surface-tertiary app-text-secondary' : 'app-accent-bg text-white'}`}>
                  {thread.state}
                </span>
              </button>
            )
          })}
        </div>

        {/* Actions */}
        <div className="flex-shrink-0 border-t border-[var(--border)] p-5 space-y-3">
          {threadSelectionMode && selectedThreadIds.length > 0 && (
            <div className="space-y-2">
              <div className="text-[12px] app-text-meta font-medium">Move to room</div>
              <div className="flex flex-wrap gap-2">
                {spaces.map((space) => (
                  <button
                    key={space.id}
                    onClick={() => handleMove(space.id)}
                    disabled={space.id === spaceId}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium border border-[var(--border)] app-surface-secondary hover:app-surface-tertiary app-text-primary transition-all press-scale disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>{space.emoji}</span>
                    <span>{space.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            {threadSelectionMode ? (
              <>
                <button
                  onClick={exitThreadSelectionMode}
                  className="flex-1 px-4 py-2.5 rounded-full text-[13px] font-medium app-surface-secondary border border-[var(--border)] app-text-primary hover:app-surface-tertiary transition-all press-scale"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={selectedThreadIds.length === 0}
                  className="flex-1 px-4 py-2.5 rounded-full text-[13px] font-medium border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition-all press-scale disabled:opacity-40"
                >
                  Delete
                </button>
              </>
            ) : (
              <button
                onClick={() => enterThreadSelectionMode()}
                className="w-full px-4 py-2.5 rounded-full text-[13px] font-medium app-surface-secondary border border-[var(--border)] app-text-primary hover:app-surface-tertiary transition-all press-scale"
              >
                Select threads
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
