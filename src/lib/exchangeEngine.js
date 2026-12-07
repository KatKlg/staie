import { callGemini } from './gemini'
import { discoveryContext, freshDiscoveryText } from './discovery'

export const TIERS = ['light', 'medium', 'deep']

export const TIER_COST = { light: 1, medium: 2, deep: 3 }

export const TIER_LABEL = { light: 'Light', medium: 'Medium', deep: 'Deep' }

export const TIER_EMOJI = { light: '✨', medium: '📸', deep: '🌊' }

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

export async function fetchExchangeSuggestions(state, recipientUid, previousSuggestions) {
  const { spaces, threads, exchanges } = state
  const context = discoveryContext(state, recipientUid)
  const openQuestions = threads
    .filter((thread) => thread.analysis?.feelsResolved === false)
    .map((thread) => thread.openQuestion || thread.analysis.openPoint)
    .filter(Boolean)
    .slice(0, 6)
  const recentAsks = exchanges.slice(-10).flatMap((exchange) =>
    [exchange.content, ...Object.values(exchange.options || {})]).filter(Boolean)
  const recentSuggestions = TIERS.flatMap((tier) => previousSuggestions?.[tier] || [])
  const used = [...context.previousPrompts, ...recentAsks, ...recentSuggestions]
  const raw = await callGemini('exchangeGenerator', {
    ...context, now: new Date().toISOString(),
    spaces: spaces.map(({ name, emoji, description }) => ({ name, emoji, description })),
    openQuestions, recentAsks, recentSuggestions,
  })
  const normalized = normalizeSuggestions(raw)
  for (const tier of TIERS) {
    normalized[tier] = normalized[tier].flatMap((suggestion) => {
      const text = freshDiscoveryText(suggestion, state, used)
      if (!text) return []
      used.push(text)
      return [text]
    })
  }
  return normalized
}
