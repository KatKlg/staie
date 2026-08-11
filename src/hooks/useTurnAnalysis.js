import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeTurn, analyzeWithClarification } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'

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
    const fullContext = {
      ...context,
      spaceContext: buildSpaceContext(),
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
  }, [updateTurnAnalysis, addHealthSnapshot, turns, threads, spaces, selectedSpaceId, healthSnapshots])

  return { analyze }
}
