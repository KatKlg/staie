import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeThread, distillMemory } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'
import { spaceContextOf, contextConversation } from '../lib/aiContext'

const inFlight = new Map()

function threadSnapshot(state, threadId) {
  const turns = state.turns.filter((turn) => turn.threadId === threadId)
  const { messages } = contextConversation(turns, state.participants, null, state.turns)
  return { turns, messages }
}

function includesNewReplyEvidence(previous, current) {
  const included = new Map(previous.map((message) => [message.id, message]))
  return current.some((message) => {
    const before = included.get(message.id)
    return (message.replyTo || before?.replyTo) && (
      message.text !== before?.text || message.contentUnavailable !== before?.contentUnavailable
      || message.replyTo?.id !== before?.replyTo?.id || message.replyTo?.text !== before?.replyTo?.text
      || message.replyTo?.contentUnavailable !== before?.replyTo?.contentUnavailable
    )
  })
}

export function useThreadAnalysis() {
  const runAnalysis = useCallback(async (thread) => {
    try {
      const state = useBridgeStore.getState()
      const context = {
        spaceContext: spaceContextOf(state.spaces, thread.spaceId),
      }

      let snapshot = threadSnapshot(state, thread.id)
      let after
      let freshSnapshot
      let result

      // Another part of the same reply can arrive while the summary request
      // is pending. Re-read the exchange before publishing conclusions.
      while (true) {
        result = await analyzeThread(thread, snapshot.messages, context)
        after = useBridgeStore.getState()
        if (after.currentUserId !== state.currentUserId || !after.threads.some((item) => item.id === thread.id)) return result
        freshSnapshot = threadSnapshot(after, thread.id)
        if (!includesNewReplyEvidence(snapshot.messages, freshSnapshot.messages)) break
        snapshot = freshSnapshot
      }
      after.updateThreadAnalysis(thread.id, result)

      // Update health after thread analysis because thread tension/needs affect it
      const updated = useBridgeStore.getState()
      const previousHealth = updated.healthSnapshots[updated.healthSnapshots.length - 1] || null
      const health = calculateHealth(updated.turns, updated.threads, previousHealth)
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
      const analyzedIds = new Set(snapshot.turns.map((turn) => turn.id))
      distillMemory({
        thread,
        turns: freshSnapshot.turns.filter((turn) => analyzedIds.has(turn.id)),
        knownTurns: after.turns,
        existingFacts: after.memoryFacts,
        threadAnalysis: result,
        participants: after.participants,
        enabledFrameworks: (after.frameworks || []).filter((f) => f.enabled),
        existingProfiles,
        recentOutcomes: after.outcomes.map((o) => ({ label: o.label, action: o.action, at: o.at })),
      })
        .then((ops) => {
          const store = useBridgeStore.getState()
          if (store.currentUserId !== state.currentUserId || !store.threads.some((item) => item.id === thread.id)) return
          if (includesNewReplyEvidence(snapshot.messages, threadSnapshot(store, thread.id).messages)) return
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

  const analyze = useCallback((thread) => {
    const active = inFlight.get(thread.id)
    if (active) return active
    const request = runAnalysis(thread).finally(() => inFlight.delete(thread.id))
    inFlight.set(thread.id, request)
    return request
  }, [runAnalysis])

  // Ordinary conversation refreshes in pairs. A new part of a quoted reply
  // can change whether its target was addressed and merits a fresh summary.
  const maybeAnalyze = useCallback((threadId, revisedTurnId = null) => {
    if (!threadId || inFlight.has(threadId)) return
    const s = useBridgeStore.getState()
    const thread = s.threads.find((t) => t.id === threadId)
    if (!thread) return
    const { messages } = threadSnapshot(s, threadId)
    if (messages.length < 2) return
    const analyzedAt = thread.lastAnalyzedAt ? Date.parse(thread.lastAnalyzedAt) : 0
    const newMessages = messages.filter((message) => Date.parse(message.at) > analyzedAt)
    const hasRevisedReply = revisedTurnId != null && messages.some((message) => message.id === revisedTurnId && message.replyTo)
    if (thread.lastAnalyzedAt && newMessages.length < 2 && !hasRevisedReply && !newMessages.some((message) => message.replyTo)) return

    analyze(thread).catch(() => {})
  }, [analyze])

  return { analyze, maybeAnalyze }
}
