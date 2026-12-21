import { useMemo } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import ThreadTargetDrawer from './ThreadTargetDrawer'

export default function MoveTargetDrawer({ selectedTurnIds, onClose }) {
  const { turns, moveTurns } = useBridgeStore()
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

  return (
    <ThreadTargetDrawer
      title={`Move ${selectedTurnIds.length} message${selectedTurnIds.length !== 1 ? 's' : ''}`}
      autoName={autoName}
      action="Move"
      onClose={onClose}
      onPick={({ spaceId, name, threadId }) => {
        const destination = threadId ? { targetThreadId: threadId } : { newThread: { spaceId, name } }
        moveTurns({ turnIds: selectedTurnIds, ...destination })
        onClose()
      }}
    />
  )
}
