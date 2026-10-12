import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeTurn, analyzeWithClarification } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { contextTurn, contextFacts, spaceContextOf } from '../lib/aiContext'

export function useTurnAnalysis() {
  const updateTurnAnalysis = useBridgeStore((s) => s.updateTurnAnalysis)
  const addHealthSnapshot = useBridgeStore((s) => s.addHealthSnapshot)
  const turns = useBridgeStore((s) => s.turns)
  const threads = useBridgeStore((s) => s.threads)
  const spaces = useBridgeStore((s) => s.spaces)
  const selectedSpaceId = useBridgeStore((s) => s.selectedSpaceId)
  const healthSnapshots = useBridgeStore((s) => s.healthSnapshots)

  const analyze = useCallback(async (turn, context, clarification = null) => {
    try {
      const state = useBridgeStore.getState()
      const thread = threads.find((t) => t.id === turn.threadId)
      const threadTurns = sortByCreatedAt(
        turns.filter((t) => t.threadId === turn.threadId && t.id !== turn.id)
      ).slice(-8)

      const fullContext = {
        ...context,
        spaceContext: spaceContextOf(spaces, selectedSpaceId),
        threadId: turn.threadId,
        threadName: thread?.name || null,
        threadTurns: threadTurns.map((t) => contextTurn(t, state.participants)),
        memoryFacts: contextFacts(state.memoryFacts),
        people: state.participants
          .map((p) => ({
            name: p.name,
            profile: Object.entries(state.profiles[p.id] || {}).map(([fwId, d]) => ({
              lens: state.frameworks.find((f) => f.id === fwId)?.name || fwId,
              note: d.note,
            })),
          }))
          .filter((p) => p.profile.length > 0),
      }
      const turnForAi = {
        kind: turn.kind,
        ...contextTurn(turn, state.participants),
      }
      const result = clarification
        ? await analyzeWithClarification(turnForAi, fullContext, clarification)
        : await analyzeTurn(turnForAi, fullContext)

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
