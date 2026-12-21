// A short, device-local history for this viewer and link across all rooms.
// Keep skill IDs and comparison keys only. No chat, advice, draft or reply text.
import { skillFor } from '../../functions/assistance/skills.mjs'

const hour = 3600000
const week = 168 * hour
const fallback = new Map()
const storageKey = scope => 'staie-ideas-' + JSON.stringify(scope.slice(0, 3))

function signature(text) {
  let key = 0
  for (const char of String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')) {
    key = Math.imul(key, 31) + char.codePointAt(0) | 0
  }
  return key.toString(36)
}

function recent(scope, now) {
  const key = storageKey(scope)
  let entries = fallback.get(key) || []
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(saved)) entries = saved
  } catch { /* private browsing can disable storage */ }
  return entries.filter(item => item && now >= item.at && now - item.at < week).slice(0, 20)
}

function messageKey(head) {
  return head && signature(head.id + ':' + (head.versions?.length || 0))
}

export function recentIdeas(scope, now = Date.now()) {
  const shown = recent(scope, now)
  return {
    skills: [...new Set(shown.map(item => skillFor(item.skill)).filter(Boolean))].slice(0, 5),
    references: new Set(shown.flatMap(item => item.references || [])),
  }
}

export function mayEvaluate(scope, head, mode, now = Date.now()) {
  if (mode === 'draft') return true
  return !recent(scope, now).some(item =>
    (item.skill && now - item.at < 90000) ||
    (head && messageKey(head) === item.head) ||
    (mode === 'pause' && item.pause && now - item.at < (item.skill ? 4 * hour : 15 * 60000)))
}

export function repeatedIdea(scope, idea, focusId, mode, now = Date.now()) {
  const references = (idea.references || []).filter(id => id !== focusId)
  return recent(scope, now).some(item => item.skill && (
    item.text === signature(idea.approach) ||
    (item.semantic === signature(idea.semanticId) && now - item.at < 24 * hour) ||
    (mode === 'pause' && item.references?.some(id => references.includes(id))) ||
    (mode === 'pause' && item.pause && item.skill === idea.skill && now - item.at < 24 * hour)
  ))
}

export function rememberIdea(scope, head, idea, focusId, mode, now = Date.now()) {
  if (mode === 'draft') return
  const key = storageKey(scope)
  const entry = { at: now, head: messageKey(head), pause: mode === 'pause' }
  if (idea?.available) {
    entry.skill = idea.skill
    entry.semantic = signature(idea.semanticId)
    entry.text = signature(idea.approach)
    entry.references = (idea.references || []).filter(id => id !== focusId)
  } else if (!entry.pause) return
  const list = [entry, ...recent(scope, now)].slice(0, 20)
  fallback.set(key, list)
  try { localStorage.setItem(key, JSON.stringify(list)) } catch { /* session only */ }
}
