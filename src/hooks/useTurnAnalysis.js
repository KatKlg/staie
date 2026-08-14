import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeTurn, analyzeWithClarification } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

export function useTurnAnalysis() {
  const updateTurnAnalysis = useBridgeStore((s) => s.updateTurnAnalysis)
  const addHealthSnapshot = useBridgeStore((s) => s.addHealthSnapshot)
  const turns = useBridgeStore((s) => s.turns)
  const threads = useBridgeStore((s) => s.threads)
  const spaces = useBridgeStore((s) => s.spaces)
  const selectedSpaceId = useBridgeStore((s) => s.selectedSpaceId)
  const healthSnapshots = useBridgeStore((s) => s.healthSnapshots)

  const buildSpaceContext = () => {
    const space = spaces.find((s) => s.id === selectedSpaceId)
    if (!space) return 'general chat'
    return `${space.id}: ${space.name} — ${space.description}`
  }

  const analyze = useCallback(async (turn, context, clarification = null) => {
    try {
      const thread = threads.find((t) => t.id === turn.threadId)
      const threadTurns = sortByCreatedAt(
        turns.filter((t) => t.threadId === turn.threadId && t.id !== turn.id)
      ).slice(-8)

      const fullContext = {
        ...context,
        spaceContext: buildSpaceContext(),
        threadId: turn.threadId,
        threadName: thread?.name || null,
        threadTurns: threadTurns.map((t) => ({
          user: t.user,
          text: t.text,
          analysis: t.analysis,
        })),
      }
      const result = clarification
        ? await analyzeWithClarification(turn, fullContext, clarification)
        : await analyzeTurn(turn, fullContext)

      updateTurnAnalysis(turn.id, result)

      // Compute health based on the updated conversation state
      const previousHealth = healthSnapshots.length > 0 ? healthSnapshots[healthSnapshots.length - 1] : null
      const health = calculateHealth(turns, threads, previousHealth)
      addHealthSnapshot({ ...health, timestamp: new Date().toISOString() })

      return result
    } catch (err) {
      console.error('Turn analysis failed:', err)
      throw err
    }
  }, [updateTurnAnalysis, addHealthSnapshot, turns, threads, spaces, selectedSpaceId, healthSnapshots])

  return { analyze }
}
