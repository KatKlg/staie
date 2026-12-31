import { callActivity } from './gemini'
import { currentWeekKey } from './exchangeEngine'
import { useBridgeStore } from '../stores/useBridgeStore'
import { discoveryScope } from './discovery'

export function digestDue() {
  const now = new Date()
  const day = (now.getDay() + 6) % 7 // Monday = 0 … Sunday = 6
  return day === 6 && now.getHours() >= 17
}

export async function ensureWeeklyDigest(force = false) {
  const s = useBridgeStore.getState()
  const week = currentWeekKey()
  if (!force && s.digest?.week === week && s.digest.text) return
  if (!force && !digestDue()) return

  const result = await callActivity('weeklyDigest',s)
  if (discoveryScope(useBridgeStore.getState()) !== discoveryScope(s)) return
  const text = typeof result.text === 'string' ? result.text.trim() : ''
  if (!text) return

  // Push the outgoing digest into the archive (latest 6 kept).
  const prev = s.digest?.text
    ? [{ week: s.digest.week, text: s.digest.text, highlights: s.digest.highlights || [], question: s.digest.question || '' }]
    : []

  useBridgeStore.getState().setDigest({
    week,
    text,
    highlights: Array.isArray(result.highlights) ? result.highlights.slice(0, 3).map(String) : [],
    moment: typeof result.moment === 'string' ? result.moment.trim() : '',
    question: typeof result.question === 'string' ? result.question.trim() : '',
    generatedAt: new Date().toISOString(),
    archive: [...prev, ...(s.digest?.archive || [])].slice(-6),
  })
}
