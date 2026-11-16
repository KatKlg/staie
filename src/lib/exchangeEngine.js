import { callGemini } from './gemini'
import { relativeAge } from './aiContext'
import { filterSuggestions, settledFactTexts } from './suggestionFilter'

export const TIERS = ['light', 'medium', 'deep']

export const TIER_COST = { light: 1, medium: 2, deep: 3 }

export const TIER_LABEL = { light: 'Light', medium: 'Medium', deep: 'Deep' }

export const TIER_EMOJI = { light: '✨', medium: '📸', deep: '🌊' }

export const TIER_HINT = {
  light: 'One line or an emoji',
  medium: 'A photo, song, or a few sentences',
  deep: 'Real openness, still under 2 minutes',
}

// Cost for the recipient to decline an ask
export const DECLINE_COST = 1

// Asking always costs exactly this, no matter which question the recipient
// answers — the reward (1/2/3 by depth) is minted, not transferred.
export const ASK_COST = 1

// Weekly refill target: each participant's balance is topped up to this
// (never stacked, never wiping earned tokens)
export const WEEKLY_GRANT = 3

const SUGGESTION_TTL = 6 * 60 * 60 * 1000 // 6h

export function currentWeekKey() {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 1)
  const week = Math.ceil((((now - start) / 86400000) + start.getDay() + 1) / 7)
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`
}

export function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return 'ex-' + Math.random().toString(36).slice(2, 10)
}

export function suggestionsFresh(suggestions) {
  return !!suggestions && (Date.now() - suggestions.fetchedAt) < SUGGESTION_TTL
}

export function normalizeSuggestions(raw) {
  const result = { light: [], medium: [], deep: [] }
  for (const tier of TIERS) {
    const list = raw?.[tier]
    result[tier] = Array.isArray(list) ? list.filter((s) => typeof s === 'string' && s.trim()).slice(0, 4) : []
  }
  return result
}

export async function fetchExchangeSuggestions({ participants, spaces, turns, threads, memoryFacts = [], exchanges = [], exchangeSuggestions = null }) {
  const nameOf = (id) => participants.find((p) => p.id === id)?.name || id
  const recentTurns = turns
    .slice(-30)
    .map((t) => ({
      from: nameOf(t.user),
      text: (t.text || t.transcript || '').slice(0, 160),
      spaceId: t.spaceId,
      age: relativeAge(t.createdAt),
    }))

  // Only threads that are still open may feed suggestions — resolved ones are
  // exactly what we must stop re-asking about.
  const openQuestions = threads
    .filter((t) => t.analysis && t.analysis.feelsResolved === false)
    .map((t) => t.openQuestion || t.analysis?.openPoint)
    .filter(Boolean)
    .slice(0, 6)

  const recentAsks = exchanges.slice(-10).map((e) => e.content).filter(Boolean)
  const recentSuggestions = exchangeSuggestions
    ? TIERS.flatMap((tier) => exchangeSuggestions[tier] || [])
    : []

  const payload = {
    participants: participants.map((p) => p.name || p),
    now: new Date().toISOString(),
    spaces: spaces.map((s) => ({ name: s.name, emoji: s.emoji, description: s.description })),
    recentMessages: recentTurns,
    openQuestions,
    memoryFacts: memoryFacts.map((f) => ({ text: f.text, kind: f.kind, status: f.status, date: f.dateText || null })),
    recentAsks,
    recentSuggestions,
  }

  const raw = await callGemini('exchangeGenerator', payload)
  const normalized = normalizeSuggestions(raw)

  // Safety net: drop anything touching settled plans or repeating past asks.
  const blocked = [...settledFactTexts(memoryFacts), ...recentAsks, ...recentSuggestions]
  for (const tier of TIERS) {
    normalized[tier] = filterSuggestions(normalized[tier], blocked)
  }
  return normalized
}
