import { callGemini } from './gemini'
import { filterSuggestions, filterSharedJokes, settledFactTexts } from './suggestionFilter'
import { humanizeText } from './humanizeText'
import { contextConversation } from './aiContext'

// Bump when the prompt or context shape changes in ways that make older
// cached analyses stale. The reply bar re-analyzes turns whose stored
// analysis predates this version.
export const ANALYSIS_VERSION = 14

const CONFIDENCE_THRESHOLD = 70
const MAX_MEMORY_FACTS = 30

/**
 * Analyzes a normal turn with a single consolidated Gemini call. The analyst
 * sees the thread history (with names and timestamps), the space, the couple's
 * memory facts, and the current time — and returns every field the UI needs.
 * Low confidence + a clarification question maps to the clarification flow.
 */
export async function analyzeTurn(turn, context, previousClarifications = []) {
  const { sharedJokes, ...modelContext } = context
  const result = await callGemini('turnAnalyst', {
    turn,
    context: modelContext,
    spaceId: context.spaceId,
    previousClarifications,
    now: new Date().toISOString(),
  })

  const confidenceScore = Number(result.confidence) || 50
  const analysis = {
    ...normalizeTurnAnalysis(result, context, turn),
    confidence: confidenceScore,
  }

  // Safety net: never surface suggestions about settled/past topics.
  const blocked = [...settledFactTexts(context.memoryFacts), ...(context.recentlyShown || [])]
  const fresh = (suggestions) => filterSharedJokes(filterSuggestions(suggestions, blocked), sharedJokes)
  analysis.suggestions = fresh(analysis.suggestions)
  analysis.curiosityQuestions = fresh(analysis.curiosityQuestions)
  analysis.replyStrategies = analysis.replyStrategies
    .map((s) => ({ ...s, starters: fresh(s.starters) }))
    .filter((s) => s.starters.length > 0)
  analysis.replyStrategies = await filterStartersBlindly(analysis.replyStrategies, modelContext)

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
export async function distillMemory({ thread, turns, knownTurns = turns, existingFacts, threadAnalysis, participants = [], enabledFrameworks = [], existingProfiles = {}, recentOutcomes = [] }) {
  const { messages } = contextConversation(turns, participants, null, knownTurns)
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
    recentTurns: messages.slice(-10),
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

function normalizeTurnAnalysis(result, context, turn) {
  return {
    version: ANALYSIS_VERSION,
    emotion: result.emotion || 'TBD',
    need: result.need || 'TBD',
    fear: result.fear || 'TBD',
    request: result.request || 'TBD',
    moves: Array.isArray(result.moves) && result.moves.length > 0 ? result.moves : ['Sharing experience'],
    neutralTranslation: humanizeText(result.neutralTranslation || ''),
    curiosityQuestions: (Array.isArray(result.curiosityQuestions) ? result.curiosityQuestions : []).map(humanizeText),
    suggestions: (Array.isArray(result.suggestions) ? result.suggestions : []).map(humanizeText),
    replyStrategies: normalizeReplyStrategies(result.replyStrategies, context.replyFor),
    reception: normalizeReception(result.reception, context.replyContext, turn),
    intervention: result.intervention && typeof result.intervention === 'object'
      ? { ...result.intervention, suggestion: humanizeText(result.intervention.suggestion || '') }
      : null,
  }
}

function normalizeReception(reception, replyContext, turn) {
  if (!reception || !['full', 'partial', 'missed', 'ignored'].includes(reception.addressed)) return null
  if (replyContext?.ownTarget || replyContext?.target.unavailable || replyContext?.target.contentUnavailable) return null
  if (turn.contentUnavailable && !replyContext?.relatedMessages.some((message) => !message.contentUnavailable)) return null
  const relatedIds = new Set(replyContext?.relatedMessages.map((message) => message.id) || [])
  const evidence = Array.isArray(reception.supportingMessageIds) ? reception.supportingMessageIds : []
  return {
    addressed: reception.addressed,
    tone: typeof reception.tone === 'string' ? reception.tone : null,
    note: typeof reception.note === 'string' ? humanizeText(reception.note) : '',
    ...(replyContext ? {
      replyToId: replyContext.target.id,
      assessedThroughId: replyContext.assessedThroughId,
      ...(replyContext.unavailableMessageIds?.length ? { unavailableMessageIds: replyContext.unavailableMessageIds } : {}),
      supportingMessageIds: [...new Set(evidence.filter((id) => relatedIds.has(id)))],
    } : {}),
  }
}

// A line tagged as naturally spoken by someone other than the intended
// writer is a wrong-side slip (the sender's comeback handed to the replier).
// Same for a stance declaration: "mine" means the line continues the writer's
// own stance, anything else means it continues the partner's. Both judgments
// must clear before a line can reach the bar; a model that lost track of the
// roles tends to contradict itself between the two. Untagged lines (legacy
// shape, mocks) pass through.
function speakerMatches(speaker, expectedName) {
  if (!speaker || !expectedName) return true
  const said = String(speaker).trim().toLowerCase()
  const expected = String(expectedName).trim().toLowerCase()
  return said === expected || said === 'me' || said === 'the replier' || said === 'the writer'
}

function stanceIsOwn(stance) {
  if (!stance) return true
  return ['mine', 'own', 'replier', 'writer'].includes(String(stance).trim().toLowerCase())
}

// Blind second opinion on every starter before it can reach a bar. The judge
// is never told who the lines were written for, so it cannot inherit the
// generator's bias: it reads the thread (with from/to direction and memory)
// and names the natural speaker of each line. Lines attributed to anyone
// other than the intended replier are dropped. When the judge cannot run or
// answers malformed, the generator's own speaker/stance judgments stand.
async function filterStartersBlindly(strategies, context) {
  const replyFor = context?.replyFor
  const flat = strategies.flatMap((s) => s.starters)
  if (!replyFor || flat.length === 0) return strategies
  try {
    const raw = await callGemini('starterValidator', {
      turns: context.threadTurns || [],
      memoryFacts: context.memoryFacts || [],
      lines: flat,
    })
    const speakers = Array.isArray(raw?.speakers) ? raw.speakers : []
    if (speakers.length !== flat.length) return strategies
    const keep = flat.map((_, i) => speakerMatches(speakers[i], replyFor))
    let i = 0
    return strategies
      .map((s) => ({ ...s, starters: s.starters.filter(() => keep[i++]) }))
      .filter((s) => s.starters.length > 0)
  } catch (err) {
    console.warn('Starter validation failed, keeping generator judgments:', err)
    return strategies
  }
}

// Per-turn reply strategies power the composer's progressive suggestion bar:
// 4 genuinely different approaches, each with a few openers in the writer's
// own voice. Anything malformed or wrong-side is dropped rather than shown.
function normalizeReplyStrategies(value, replyFor) {
  if (!Array.isArray(value)) return []
  return value
    .map((s) => {
      if (!s || typeof s.label !== 'string' || !s.label.trim()) return null
      const starters = (Array.isArray(s.starters) ? s.starters : [])
        .map((x) => {
          if (typeof x === 'string') return x.trim() ? { text: humanizeText(x), speaker: null, stance: null } : null
          if (x && typeof x.text === 'string' && x.text.trim()) return { text: humanizeText(x.text), speaker: x.speaker, stance: x.stance }
          return null
        })
        .filter(Boolean)
        .filter((x) => speakerMatches(x.speaker, replyFor))
        .filter((x) => stanceIsOwn(x.stance))
        .slice(0, 3)
        .map((x) => x.text)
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
  const { sharedJokes, ...modelContext } = context
  const raw = await callGemini('replyContinuation', {
    context: modelContext,
    strategy: strategyLabel,
    draftSoFar: draft,
    now: new Date().toISOString(),
  })
  const blocked = settledFactTexts(context?.memoryFacts)
  const pieces = (Array.isArray(raw?.continuations) ? raw.continuations : [])
    .map((c) => {
      if (typeof c === 'string') return c.trim() ? { text: humanizeText(c), speaker: null, stance: null } : null
      if (c && typeof c.text === 'string' && c.text.trim()) return { text: humanizeText(c.text), speaker: c.speaker, stance: c.stance }
      return null
    })
    .filter(Boolean)
    .filter((c) => speakerMatches(c.speaker, context?.writingAs))
    .filter((c) => stanceIsOwn(c.stance))
    .map((c) => c.text)
    .slice(0, 4)
  return filterSharedJokes(filterSuggestions(pieces, blocked), sharedJokes).slice(0, 3)
}

export { MAX_MEMORY_FACTS }
