import { useCallback } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { analyzeTurn, analyzeWithClarification, continueReply } from '../lib/agentOrchestrator'
import { calculateHealth } from '../lib/healthCalculator'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { contextTurn, contextFacts, spaceContextOf } from '../lib/aiContext'

export function useTurnAnalysis() {
  const updateTurnAnalysis = useBridgeStore((s) => s.updateTurnAnalysis)
  const addHealthSnapshot = useBridgeStore((s) => s.addHealthSnapshot)

  // Everything the analyst sees about a thread: names, timestamps, memory,
  // per-person profiles. Built from live state so drafts and fresh turns see
  // the same world.
  const buildFullContext = useCallback((threadId, extraContext = {}, excludeTurnId = null) => {
    const state = useBridgeStore.getState()
    const thread = state.threads.find((t) => t.id === threadId)
    const threadTurns = sortByCreatedAt(
      state.turns.filter((t) => t.threadId === threadId && t.id !== excludeTurnId)
    ).slice(-8)

    return {
      ...extraContext,
      spaceContext: spaceContextOf(state.spaces, thread?.spaceId || state.selectedSpaceId),
      threadId,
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
  }, [])

  const runAnalysis = useCallback(async (turnLike, fullContext, clarification = null) => {
    const result = clarification
      ? await analyzeWithClarification(turnLike, fullContext, clarification)
      : await analyzeTurn(turnLike, fullContext)
    return result
  }, [])

  const recordHealth = useCallback(() => {
    const state = useBridgeStore.getState()
    const previousHealth = state.healthSnapshots.length > 0 ? state.healthSnapshots[state.healthSnapshots.length - 1] : null
    const health = calculateHealth(state.turns, state.threads, previousHealth)
    addHealthSnapshot({ ...health, timestamp: new Date().toISOString() })
  }, [addHealthSnapshot])

  const analyze = useCallback(async (turn, context, clarification = null) => {
    try {
      const state = useBridgeStore.getState()
      const fullContext = buildFullContext(turn.threadId, context, turn.id)
      const turnForAi = {
        kind: turn.kind,
        ...contextTurn(turn, state.participants),
      }
      const result = await runAnalysis(turnForAi, fullContext, clarification)
      updateTurnAnalysis(turn.id, result)
      recordHealth()
      return result
    } catch (err) {
      console.error('Turn analysis failed:', err)
      throw err
    }
  }, [buildFullContext, runAnalysis, recordHealth, updateTurnAnalysis])

  // Analyzes a not-yet-sent draft against the current thread — the pre-send
  // guardrail. Returns the full analysis (never written to the store) or null
  // when the check can't run; callers must treat null as "send normally".
  const analyzeDraft = useCallback(async (draftText, threadId) => {
    try {
      const state = useBridgeStore.getState()
      const me = state.participants.find((p) => p.id === state.currentUserId)
      const fullContext = buildFullContext(threadId)
      fullContext.isDraft = true
      return await runAnalysis(
        { kind: 'text', from: me?.name || 'me', text: draftText, age: 'not sent yet — a draft being checked' },
        fullContext
      )
    } catch (err) {
      console.warn('Draft check failed:', err)
      return null
    }
  }, [buildFullContext, runAnalysis])

  // Reply autocomplete for the composer suggestion bar: a tap on a starter
  // or continuation asks for the next few pieces. Returns [] on failure so
  // chip taps can never break the composer.
  const continueReplyDraft = useCallback(async (draftText, strategyLabel, threadId) => {
    try {
      const fullContext = buildFullContext(threadId)
      return await continueReply({ context: fullContext, strategyLabel, draft: draftText })
    } catch (err) {
      console.warn('Reply continuation failed:', err)
      return []
    }
  }, [buildFullContext])

  return { analyze, analyzeDraft, continueReplyDraft }
}
