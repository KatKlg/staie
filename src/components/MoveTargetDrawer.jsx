import { useState, useMemo, useEffect, useRef } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

export default function MoveTargetDrawer({ selectedTurnIds, onClose }) {
  const { spaces, threads, turns, moveTurns } = useBridgeStore()
  const [selectedSpaceId, setSelectedSpaceId] = useState(null)
  const [creatingForSpace, setCreatingForSpace] = useState(null)
  const [newThreadName, setNewThreadName] = useState('')
  const inputRef = useRef(null)

  const selectedTurns = useMemo(
    () => sortByCreatedAt(turns.filter((t) => selectedTurnIds.includes(t.id))),
    [turns, selectedTurnIds]
  )

  const autoName = useMemo(() => {
    const first = selectedTurns[0]
    if (!first) return 'New thread'
    let text = first.text
      .replace(/^\[(Photo|Video)]\s?/, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (text.length > 42) text = text.slice(0, 42).trim() + '…'
    return text || 'New thread'
  }, [selectedTurns])

  useEffect(() => {
    if (creatingForSpace) {
      setNewThreadName(autoName)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [creatingForSpace, autoName])

  const handleCreate = (spaceId) => {
    const name = newThreadName.trim() || autoName
    moveTurns({ turnIds: selectedTurnIds, newThread: { spaceId, name } })
    onClose()
  }

  const handleMoveToExisting = (threadId) => {
    moveTurns({ turnIds: selectedTurnIds, targetThreadId: threadId })
    onClose()
  }

  const threadsBySpace = useMemo(() => {
    return spaces.map((space) => ({
      space,
      threads: sortByCreatedAt(threads.filter((t) => t.spaceId === space.id)),
    }))
  }, [spaces, threads])

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full sm:w-[min(520px,92vw)] max-h-[85dvh] sm:max-h-[80vh] flex flex-col rounded-t-[var(--radius-xl)] sm:rounded-[var(--radius-xl)] glass-card-strong app-shadow-xl float-up">
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
          <div>
            <div className="text-[17px] font-semibold app-text-primary">Move {selectedTurnIds.length} message{selectedTurnIds.length !== 1 ? 's' : ''}</div>
            <div className="text-[12px] app-text-meta">Choose a room and thread</div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary flex items-center justify-center press-scale"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Rooms / Threads */}
        <div className="flex-1 overflow-y-auto app-scrollbar p-5 space-y-5">
          {threadsBySpace.map(({ space, threads }) => (
            <div key={space.id}>
              <button
                onClick={() => setSelectedSpaceId(selectedSpaceId === space.id ? null : space.id)}
                className="w-full flex items-center gap-2.5 mb-2 px-1 py-1.5 rounded-xl hover:app-surface-secondary transition-colors text-left press-scale"
              >
                <span className="text-xl">{space.emoji}</span>
                <span className="text-[14px] font-semibold app-text-primary">{space.name}</span>
                <span className="ml-auto text-[12px] app-text-meta">{threads.length} thread{threads.length !== 1 ? 's' : ''}</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className={`app-text-secondary transition-transform ${selectedSpaceId === space.id ? 'rotate-180' : ''}`}
                >
                  <path d="M6 9l6 6 6-6"/>
                </svg>
              </button>

              {selectedSpaceId === space.id && (
                <div className="space-y-1.5 pl-2">
                  {threads.map((thread) => (
                    <button
                      key={thread.id}
                      onClick={() => handleMoveToExisting(thread.id)}
                      className="w-full text-left rounded-[var(--radius)] px-4 py-2.5 app-surface-secondary/50 hover:app-surface-tertiary border border-transparent hover:border-[var(--border)] transition-all press-scale"
                    >
                      <div className="text-[13px] font-medium app-text-primary truncate">{thread.name}</div>
                      <div className="text-[11px] app-text-meta truncate">{thread.topic || 'No topic'}</div>
                    </button>
                  ))}

                  {creatingForSpace === space.id ? (
                    <div className="flex items-center gap-2 rounded-[var(--radius)] px-3 py-2 app-surface-secondary border border-[var(--border)]">
                      <input
                        ref={inputRef}
                        value={newThreadName}
                        onChange={(e) => setNewThreadName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(space.id) }}
                        placeholder="Thread name"
                        className="flex-1 bg-transparent text-[13px] app-text-primary outline-none"
                      />
                      <button
                        onClick={() => handleCreate(space.id)}
                        className="px-3 py-1.5 rounded-full app-accent-bg text-white text-[12px] font-medium press-scale"
                      >
                        Move
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setCreatingForSpace(space.id)}
                      className="w-full text-left rounded-[var(--radius)] px-4 py-2.5 text-[13px] app-text-secondary hover:app-text-primary hover:app-surface-secondary transition-all press-scale"
                    >
                      + New thread in {space.name}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
