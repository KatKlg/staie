import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeThread } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

const inFlight = new Set()

export function useThreadAnalysis() {
  const buildSpaceContext = (spaceId) => {
    const space = useBridgeStore.getState().spaces.find((s) => s.id === spaceId)
    if (!space) return 'general chat'
    return `${space.id}: ${space.name} — ${space.description}`
  }

  const analyze = useCallback(async (thread) => {
    try {
      const state = useBridgeStore.getState()
      const threadTurns = sortByCreatedAt(
        state.turns.filter((t) => t.threadId === thread.id)
      )

      const context = {
        spaceContext: buildSpaceContext(thread.spaceId),
      }

      const result = await analyzeThread(thread, threadTurns, context)

      // Read fresh state after the await: new turns may have arrived mid-analysis.
      const after = useBridgeStore.getState()
      after.updateThreadAnalysis(thread.id, result)

      // Update health after thread analysis because thread tension/needs affect it
      const previousHealth = after.healthSnapshots.length > 0 ? after.healthSnapshots[after.healthSnapshots.length - 1] : null
      const health = calculateHealth(after.turns, after.threads, previousHealth)
      after.addHealthSnapshot({ ...health, timestamp: new Date().toISOString() })

      return result
    } catch (err) {
      console.error('Thread analysis failed:', err)
      throw err
    }
  }, [])

  // Refreshes a thread's open point after new messages: runs for threads with at
  // least 2 turns, at most once per 2 new turns, never concurrently per thread.
  const maybeAnalyze = useCallback((threadId) => {
    if (!threadId || inFlight.has(threadId)) return
    const s = useBridgeStore.getState()
    const thread = s.threads.find((t) => t.id === threadId)
    if (!thread) return
    const threadTurns = s.turns.filter((t) => t.threadId === threadId)
    if (threadTurns.length < 2) return
    const analyzedAt = thread.lastAnalyzedAt ? Date.parse(thread.lastAnalyzedAt) : 0
    const newTurns = threadTurns.filter((t) => Date.parse(t.createdAt) > analyzedAt).length
    if (thread.lastAnalyzedAt && newTurns < 2) return

    inFlight.add(threadId)
    analyze(thread)
      .catch(() => {})
      .finally(() => inFlight.delete(threadId))
  }, [analyze])

  return { analyze, maybeAnalyze }
}
