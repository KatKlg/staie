import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeThread } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

export function useThreadAnalysis() {
  const updateThreadAnalysis = useBridgeStore((s) => s.updateThreadAnalysis)
  const addHealthSnapshot = useBridgeStore((s) => s.addHealthSnapshot)
  const turns = useBridgeStore((s) => s.turns)
  const threads = useBridgeStore((s) => s.threads)
  const spaces = useBridgeStore((s) => s.spaces)
  const healthSnapshots = useBridgeStore((s) => s.healthSnapshots)

  const buildSpaceContext = (spaceId) => {
    const space = spaces.find((s) => s.id === spaceId)
    if (!space) return 'general chat'
    return `${space.id}: ${space.name} — ${space.description}`
  }

  const analyze = useCallback(async (thread) => {
    try {
      const threadTurns = sortByCreatedAt(
        turns.filter((t) => t.threadId === thread.id)
      )

      const context = {
        spaceContext: buildSpaceContext(thread.spaceId),
      }

      const result = await analyzeThread(thread, threadTurns, context)
      updateThreadAnalysis(thread.id, result)

      // Update health after thread analysis because thread tension/needs affect it
      const previousHealth = healthSnapshots.length > 0 ? healthSnapshots[healthSnapshots.length - 1] : null
      const health = calculateHealth(turns, threads, previousHealth)
      addHealthSnapshot({ ...health, timestamp: new Date().toISOString() })

      return result
    } catch (err) {
      console.error('Thread analysis failed:', err)
      throw err
    }
  }, [updateThreadAnalysis, addHealthSnapshot, turns, threads, spaces, healthSnapshots])

  return { analyze }
}
