import { callGemini } from './gemini'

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

export async function fetchExchangeSuggestions({ participants, spaces, turns, threads }) {
  const recentTurns = turns
    .slice(-30)
    .map((t) => ({ user: t.user, text: (t.text || '').slice(0, 160), spaceId: t.spaceId }))
  const openQuestions = threads
    .map((t) => t.openQuestion || t.analysis?.openPoint)
    .filter(Boolean)
    .slice(0, 6)

  const payload = {
    participants,
    spaces: spaces.map((s) => ({ name: s.name, emoji: s.emoji, description: s.description })),
    recentMessages: recentTurns,
    openQuestions,
  }

  const raw = await callGemini('exchangeGenerator', payload)
  return normalizeSuggestions(raw)
}
