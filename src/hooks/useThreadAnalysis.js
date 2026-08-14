import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeThread } from '../lib/agentOrchestrator'

export function useThreadAnalysis() {
  const updateThreadAnalysis = useBridgeStore((s) => s.updateThreadAnalysis)
  const turns = useBridgeStore((s) => s.turns)
  const spaces = useBridgeStore((s) => s.spaces)

  const buildSpaceContext = (spaceId) => {
    const space = spaces.find((s) => s.id === spaceId)
    if (!space) return 'general chat'
    return `${space.id}: ${space.name} — ${space.description}`
  }

  const analyze = useCallback(async (thread) => {
    const threadTurns = turns
      .filter((t) => t.threadId === thread.id)
      .sort((a, b) => a.id - b.id)

    const context = {
      spaceContext: buildSpaceContext(thread.spaceId),
    }

    const result = await analyzeThread(thread, threadTurns, context)
    updateThreadAnalysis(thread.id, result)
    return result
  }, [updateThreadAnalysis, turns, spaces])

  return { analyze }
}
