import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeThread, distillMemory } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { spaceContextOf, contextTurn } from '../lib/aiContext'

const inFlight = new Set()

export function useThreadAnalysis() {
  const analyze = useCallback(async (thread) => {
    try {
      const state = useBridgeStore.getState()
      const threadTurns = sortByCreatedAt(
        state.turns.filter((t) => t.threadId === thread.id)
      )

      const context = {
        spaceContext: spaceContextOf(state.spaces, thread.spaceId),
      }

      const namedTurns = threadTurns.map((t) => contextTurn(t, state.participants))
      const result = await analyzeThread(thread, namedTurns, context)

      // Read fresh state after the await: new turns may have arrived mid-analysis.
      const after = useBridgeStore.getState()
      after.updateThreadAnalysis(thread.id, result)

      // Update health after thread analysis because thread tension/needs affect it
      const previousHealth = after.healthSnapshots.length > 0 ? after.healthSnapshots[after.healthSnapshots.length - 1] : null
      const health = calculateHealth(after.turns, after.threads, previousHealth)
      after.addHealthSnapshot({ ...health, timestamp: new Date().toISOString() })

      // Distill durable memory from what this thread just taught us. Failure
      // here must never block the analysis path.
      const existingProfiles = {}
      for (const p of after.participants) {
        const entries = Object.entries(after.profiles[p.id] || {})
        if (entries.length === 0) continue
        existingProfiles[p.name] = Object.fromEntries(
          entries.map(([fwId, d]) => [after.frameworks.find((f) => f.id === fwId)?.name || fwId, d.note])
        )
      }
      distillMemory({
        thread,
        turns: threadTurns.map((t) => ({
          ...t,
          user: after.participants.find((p) => p.id === t.user)?.name || t.user,
        })),
        existingFacts: after.memoryFacts,
        threadAnalysis: result,
        participants: after.participants,
        enabledFrameworks: (after.frameworks || []).filter((f) => f.enabled),
        existingProfiles,
        recentOutcomes: after.outcomes.map((o) => ({ label: o.label, action: o.action, at: o.at })),
      })
        .then((ops) => {
          const store = useBridgeStore.getState()
          if (ops.add.length > 0 || ops.update.length > 0) {
            store.upsertMemoryFacts(ops)
          }
          if (ops.profiles.length > 0) {
            store.upsertFrameworkProfiles(ops.profiles)
          }
        })
        .catch((err) => console.warn('Memory distillation failed:', err))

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
