import { callGemini } from './gemini'
import { currentWeekKey } from './exchangeEngine'
import { useBridgeStore } from '../stores/useBridgeStore'
import { contextDuoAnswers, contextFacts } from './aiContext'
import { streaks } from './quests'

// "Your week" card: a short celebratory digest generated once per week
// (Sunday evening local time; first opener after that rolls it). Written
// under the hard guardrails in functions/aiPrompts.cjs — celebrate first,
// never describe a person, delicate things only as a curiosity question.

function weekStartMs() {
  const now = new Date()
  const day = (now.getDay() + 6) % 7
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - day).getTime()
}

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

  const start = weekStartMs()
  const weekTurns = (s.turns || []).filter((t) => t.createdAt && new Date(t.createdAt).getTime() >= start)
  const daysActive = new Set(weekTurns.map((t) => t.createdAt.slice(0, 10))).size
  const weekArchive = (s.play?.archive || []).filter((e) => new Date(e.closedAt).getTime() >= start)

  const payload = {
    participants: s.participants.map((p) => p.name),
    daysActive,
    moments: {
      messages: weekTurns.filter((t) => t.text).length,
      photos: weekTurns.filter((t) => (t.mediaType || '').startsWith('image/')).length,
      voiceNotes: weekTurns.filter((t) => (t.mediaType || '').startsWith('audio/')).length,
      callsThisWeek: null, // call docs are not in the store; keep the input honest
    },
    exchangesCompleted: (s.exchanges || [])
      .filter((e) => e.status === 'completed' && new Date(e.updatedAt).getTime() >= start)
      .map((e) => e.content || '').filter(Boolean).slice(0, 5),
    questsCompleted: (s.quests?.items || []).filter((q) => q.done).map((q) => q.text),
    duoAnswers: contextDuoAnswers({ ...s.play, archive: weekArchive }, s.participants, 6),
    streaks: streaks(s),
    memoryFacts: contextFacts(s.memoryFacts, 10),
  }

  const result = await callGemini('weeklyDigest', payload)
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
