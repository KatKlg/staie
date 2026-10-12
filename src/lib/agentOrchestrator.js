import { callGemini } from './gemini'
import { filterSuggestions, settledFactTexts } from './suggestionFilter'
import { humanizeText } from './humanizeText'

const CONFIDENCE_THRESHOLD = 70
const MAX_MEMORY_FACTS = 30

/**
 * Analyzes a normal turn with a single consolidated Gemini call. The analyst
 * sees the thread history (with names and timestamps), the space, the couple's
 * memory facts, and the current time — and returns every field the UI needs.
 * Low confidence + a clarification question maps to the clarification flow.
 */
export async function analyzeTurn(turn, context, previousClarifications = []) {
  const result = await callGemini('turnAnalyst', {
    turn,
    context,
    spaceId: context.spaceId,
    previousClarifications,
    now: new Date().toISOString(),
  })

  const confidenceScore = Number(result.confidence) || 50
  const analysis = {
    ...normalizeTurnAnalysis(result),
    confidence: confidenceScore,
  }

  // Safety net: never surface suggestions about settled/past topics.
  const blocked = settledFactTexts(context.memoryFacts)
  analysis.suggestions = filterSuggestions(analysis.suggestions, blocked)
  analysis.curiosityQuestions = filterSuggestions(analysis.curiosityQuestions, blocked)
  analysis.replyStrategies = analysis.replyStrategies
    .map((s) => ({ ...s, starters: filterSuggestions(s.starters, blocked) }))
    .filter((s) => s.starters.length > 0)

  if (confidenceScore < CONFIDENCE_THRESHOLD && result.clarificationQuestion) {
    return {
      status: 'clarification_needed',
      analysis,
      clarification: {
        question: result.clarificationQuestion,
        uncertainAbout: [],
        answers: [],
      },
    }
  }

  return { status: 'complete', analysis }
}

/**
 * Re-runs analysis after a clarification answer has been collected.
 */
export async function analyzeWithClarification(turn, context, clarification) {
  const previousClarifications = clarification?.answers || []
  return analyzeTurn(turn, context, previousClarifications)
}

/**
 * Analyzes a whole thread: its arc, unresolved need, interaction pattern, and next-step suggestion.
 */
export async function analyzeThread(thread, turns, context) {
  return callGemini('threadSummarizer', {
    thread,
    turns: turns.slice(-20),
    context,
    now: new Date().toISOString(),
  })
}

/**
 * Distills durable couple memory from a freshly analyzed thread. Returns
 * normalized ops { add: [...], update: [...] } for the store to apply.
 */
export async function distillMemory({ thread, turns, existingFacts, threadAnalysis, participants = [], enabledFrameworks = [], existingProfiles = {}, recentOutcomes = [] }) {
  const raw = await callGemini('memoryDistiller', {
    now: new Date().toISOString(),
    existingFacts: existingFacts.map((f) => ({ id: f.id, text: f.text, kind: f.kind, status: f.status, dateText: f.dateText })),
    participants: participants.map((p) => p.name),
    enabledFrameworks: enabledFrameworks.map((f) => ({ id: f.id, name: f.name })),
    existingProfiles,
    recentOutcomes: recentOutcomes.slice(-10),
    threadName: thread?.name || null,
    threadSummary: threadAnalysis?.summary || null,
    openPoint: threadAnalysis?.openPoint || null,
    feelsResolved: threadAnalysis?.feelsResolved ?? null,
    recentTurns: turns.slice(-10).map((t) => ({
      user: t.user,
      text: (t.text || t.transcript || '').slice(0, 200),
      at: t.createdAt || null,
      reception: t.analysis?.reception || null,
    })),
  })

  const VALID_KINDS = new Set(['fact', 'plan', 'preference', 'joke'])
  const add = (Array.isArray(raw?.add) ? raw.add : [])
    .filter((f) => f && typeof f.text === 'string' && f.text.trim())
    .slice(0, 5)
    .map((f) => ({
      id: crypto.randomUUID(),
      text: f.text.trim().slice(0, 120),
      kind: VALID_KINDS.has(f.kind) ? f.kind : 'fact',
      status: f.status === 'open' ? 'open' : null,
      dateText: typeof f.dateText === 'string' ? f.dateText.slice(0, 30) : null,
      updatedAt: new Date().toISOString(),
    }))

  const existingIds = new Set(existingFacts.map((f) => f.id))
  const update = (Array.isArray(raw?.update) ? raw.update : [])
    .filter((u) => u && existingIds.has(u.id))
    .slice(0, 10)
    .map((u) => ({
      id: u.id,
      status: ['done', 'past', 'open'].includes(u.status) ? u.status : undefined,
      text: typeof u.text === 'string' && u.text.trim() ? u.text.trim().slice(0, 120) : undefined,
    }))

  const enabledIds = new Set(enabledFrameworks.map((f) => f.id))
  const profiles = (Array.isArray(raw?.profiles) ? raw.profiles : [])
    .map((p) => {
      const participant = participants.find((x) => x.name === p?.who)
      if (!participant || !enabledIds.has(p?.framework)) return null
      const relevance = Number(p.relevance)
      if (!Number.isFinite(relevance) || typeof p.note !== 'string' || !p.note.trim()) return null
      return {
        participantId: participant.id,
        frameworkId: p.framework,
        relevance: Math.max(0, Math.min(100, Math.round(relevance))),
        note: p.note.trim().slice(0, 200),
      }
    })
    .filter(Boolean)
    .slice(0, 4)

  return { add, update, profiles }
}

/**
 * Facilitates a repair conversation when the interaction is stuck.
 */
export async function runRepairMode(turns, context, participants) {
  return callGemini('repair', {
    turns: turns.slice(-8),
    context,
    participants,
  })
}

/**
 * Retrospective analysis of a historical turn using current relationship memory.
 */
export async function runTimeTravel(turn, context) {
  return callGemini('timeTravel', {
    turn,
    context,
  })
}

function normalizeTurnAnalysis(result) {
  return {
    emotion: result.emotion || 'TBD',
    need: result.need || 'TBD',
    fear: result.fear || 'TBD',
    request: result.request || 'TBD',
    moves: Array.isArray(result.moves) && result.moves.length > 0 ? result.moves : ['Sharing experience'],
    neutralTranslation: humanizeText(result.neutralTranslation || ''),
    curiosityQuestions: (Array.isArray(result.curiosityQuestions) ? result.curiosityQuestions : []).map(humanizeText),
    suggestions: (Array.isArray(result.suggestions) ? result.suggestions : []).map(humanizeText),
    replyStrategies: normalizeReplyStrategies(result.replyStrategies),
    reception: result.reception && typeof result.reception === 'object' ? result.reception : null,
    intervention: result.intervention && typeof result.intervention === 'object'
      ? { ...result.intervention, suggestion: humanizeText(result.intervention.suggestion || '') }
      : null,
  }
}

// Per-turn reply strategies power the composer's progressive suggestion bar:
// 4 genuinely different approaches, each with a few openers in the writer's
// own voice. Anything malformed is dropped rather than shown.
function normalizeReplyStrategies(value) {
  if (!Array.isArray(value)) return []
  return value
    .map((s) => {
      if (!s || typeof s.label !== 'string' || !s.label.trim()) return null
      const starters = (Array.isArray(s.starters) ? s.starters : [])
        .filter((x) => typeof x === 'string' && x.trim())
        .slice(0, 3)
        .map((x) => humanizeText(x))
      if (starters.length === 0) return null
      const cleanLabel = humanizeText(s.label).replace(/([a-z])([A-Z])/g, '$1 $2')
      return {
        label: (cleanLabel.charAt(0).toUpperCase() + cleanLabel.slice(1)).slice(0, 24),
        icon: typeof s.icon === 'string' && s.icon.trim() ? s.icon.trim().slice(0, 4) : '💬',
        starters,
      }
    })
    .filter(Boolean)
    .slice(0, 4)
}

/**
 * Keyboard-style reply autocomplete: given the draft so far and the strategy
 * the writer picked, returns a few short pieces that could come next.
 */
export async function continueReply({ context, strategyLabel, draft }) {
  const raw = await callGemini('replyContinuation', {
    context,
    strategy: strategyLabel,
    draftSoFar: draft,
    now: new Date().toISOString(),
  })
  const blocked = settledFactTexts(context?.memoryFacts)
  const pieces = (Array.isArray(raw?.continuations) ? raw.continuations : [])
    .filter((c) => typeof c === 'string' && c.trim())
    .map(humanizeText)
    .slice(0, 4)
  return filterSuggestions(pieces, blocked).slice(0, 3)
}

export { MAX_MEMORY_FACTS }
