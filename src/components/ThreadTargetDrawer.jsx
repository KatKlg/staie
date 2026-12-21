import { useState, useMemo, useEffect, useRef } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

// The move action and incoming Android shares choose the same destinations.
// Only the caller decides when a new thread is actually created.
export default function ThreadTargetDrawer({
  title, subtitle = 'Choose a room and thread', autoName, action, onPick, onClose, children,
}) {
  const spaces = useBridgeStore(s => s.spaces)
  const threads = useBridgeStore(s => s.threads)
  const [selectedSpaceId, setSelectedSpaceId] = useState(null)
  const [creatingForSpace, setCreatingForSpace] = useState(null)
  const [newThreadName, setNewThreadName] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    if (creatingForSpace) {
      setNewThreadName(autoName || '')
      const timer = setTimeout(() => inputRef.current?.focus(), 50)
      return () => clearTimeout(timer)
    }
  }, [creatingForSpace, autoName])

  const handleCreate = (spaceId) => {
    const name = newThreadName.trim() || autoName || 'New thread'
    onPick({ spaceId, name })
  }

  const threadsBySpace = useMemo(() => {
    return spaces.map((space) => ({
      space,
      threads: sortByCreatedAt(threads.filter((t) => t.spaceId === space.id)),
    }))
  }, [spaces, threads])

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full sm:w-[min(520px,92vw)] max-h-[85dvh] sm:max-h-[80vh] flex flex-col rounded-t-[var(--radius-xl)] sm:rounded-[var(--radius-xl)] glass-card-strong app-shadow-xl float-up">
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
          <div className="min-w-0">
            <div className="text-[17px] font-semibold app-text-primary break-words">{title}</div>
            <div className="text-[12px] app-text-meta">{subtitle}</div>
          </div>
          <button
            aria-label="Close" disabled={!onClose} onClick={onClose}
            className="w-10 h-10 shrink-0 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary flex items-center justify-center press-scale"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Rooms / Threads */}
        <div className="flex-1 overflow-y-auto app-scrollbar p-5 space-y-5">
          {children ?? threadsBySpace.map(({ space, threads }) => (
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
                      onClick={() => onPick({ spaceId: space.id, threadId: thread.id, name: thread.name })}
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
                        className="min-w-0 flex-1 bg-transparent text-[13px] app-text-primary outline-none"
                      />
                      <button
                        onClick={() => handleCreate(space.id)}
                        className="px-3 py-1.5 rounded-full app-accent-bg text-[12px] font-medium press-scale"
                      >
                        {action}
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
