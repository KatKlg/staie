import { sortByCreatedAt } from './sortByCreatedAt'
import { filterSuggestions } from './suggestionFilter'

export function discoveryScope(state) {
  return JSON.stringify([state.currentUserId, state.participants.map((person) => person.id).sort()])
}

// Local duplicate checks are limited to prompts already shown on this surface.
export function discoveryContext({turns,play}) {
  const ordered = sortByCreatedAt(turns, 'desc')
  const previousPrompts = [
    play?.question?.text, play?.passBall?.question, ...(play?.teachMe?.prompts || []),
    ...(play?.archive || []).slice(-20).map((round) => round.text),
    ...(play?.deck || []).map((card) => card.text),
    ...ordered.filter(turn => turn.promptSource && !turn.private && (!turn.visibility || turn.visibility === 'shared')).slice(0, 16).map((turn) => turn.text),
  ].filter(Boolean)
  return { previousPrompts }
}

export function freshDiscoveryText(value, state, used = []) {
  if (typeof value !== 'string' || !value.trim()) return null
  const text = value.trim().slice(0, 200)
  const normalized = (item) => item.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const key = normalized(text)
  if (!key || used.some((item) => normalized(item) === key)) return null
  return filterSuggestions([text], used)[0] || null
}
