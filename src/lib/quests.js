import { currentWeekKey } from './exchangeEngine'
import { useBridgeStore } from '../stores/useBridgeStore'

// Cooperative weekly quests: things the couple wins together, never
// competitions between them. Three are drawn per week, one per category,
// so every week practices a different connection skill without ever
// calling it a lesson: curiosity, safety, responsiveness, and play.
// Completion pays diamonds to BOTH partners (minted, like ask rewards).

const CATEGORIES = {
  curiosity: ['askQuestions', 'duo3', 'passBall1', 'teachMe1'],
  safety: ['duo1', 'thanks1'],
  responsiveness: ['voice2', 'reactChat'],
  play: ['callPhoto', 'photos3', 'nudgeEach', 'askEach'],
}

const QUESTS = {
  duo3: { id: 'duo3', emoji: '❓', text: 'Both answer the Question for both 3 days in a row', target: 3, reward: 2 },
  duo1: { id: 'duo1', emoji: '💬', text: 'Answer the Question for both together', target: 1, reward: 1 },
  askQuestions: { id: 'askQuestions', emoji: '🧐', text: 'Ask each other 3 curious questions', target: 3, reward: 1 },
  passBall1: { id: 'passBall1', emoji: '🏀', text: 'Pass the ball and get curious about the answer', target: 1, reward: 2 },
  teachMe1: { id: 'teachMe1', emoji: '🌍', text: 'Be each other\'s expert for a day', target: 1, reward: 2 },
  thanks1: { id: 'thanks1', emoji: '💜', text: 'Say thank you for something specific', target: 1, reward: 1 },
  voice2: { id: 'voice2', emoji: '🎤', text: 'Send 2 voice notes instead of typing', target: 2, reward: 1 },
  reactChat: { id: 'reactChat', emoji: '😊', text: 'React to 3 messages with an emoji', target: 3, reward: 1 },
  callPhoto: { id: 'callPhoto', emoji: '📸', text: 'Take a photo together during a call', target: 1, reward: 1 },
  photos3: { id: 'photos3', emoji: '🖼️', text: 'Share 3 photos with each other', target: 3, reward: 1 },
  nudgeEach: { id: 'nudgeEach', emoji: '👋', text: 'Nudge each other once', target: 2, reward: 1 },
  askEach: { id: 'askEach', emoji: '💎', text: 'Each of you completes one ask', target: 2, reward: 2 },
}

function weekStartMs() {
  const now = new Date()
  const day = (now.getDay() + 6) % 7 // Monday = 0
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day)
  return monday.getTime()
}

// Days (local YYYY-MM-DD) this week when both partners answered the duo
// question: from the archive plus today's live question.
function duoAnsweredDaysThisWeek(play, participants) {
  const start = weekStartMs()
  const ids = participants.map((p) => p.id)
  const days = new Set()
  const check = (answers, closedAt) => {
    if (!answers || ids.some((id) => !answers[id])) return
    const t = closedAt ? new Date(closedAt).getTime() : Date.now()
    if (t >= start) days.add(new Date(t).toISOString().slice(0, 10))
  }
  for (const e of play?.archive || []) check(e.answers, e.closedAt)
  if (play?.question?.answers) check(play.question.answers, null)
  return days
}

function turnsThisWeek(turns) {
  const start = weekStartMs()
  return (turns || []).filter((t) => t.createdAt && new Date(t.createdAt).getTime() >= start)
}

// Progress for one quest from live store data. Deliberately simple
// measurable conditions: no scores, no comparisons, just "did we do it".
export function questProgress(questId, s) {
  const me = s.currentUserId
  const partner = s.participants.find((p) => p.id !== me)?.id
  switch (questId) {
    case 'duo3':
      return Math.min(3, duoAnsweredDaysThisWeek(s.play, s.participants).size)
    case 'duo1':
      return Math.min(1, duoAnsweredDaysThisWeek(s.play, s.participants).size)
    case 'callPhoto':
      return Math.min(1, s.turns.filter((t) => t.fromCallPhoto).length)
    case 'askEach': {
      const start = weekStartMs()
      const done = new Set(
        (s.exchanges || [])
          .filter((e) => e.status === 'completed' && new Date(e.updatedAt).getTime() >= start)
          .map((e) => e.toId)
      )
      return Math.min(2, done.size)
    }
    case 'photos3':
      return Math.min(3, turnsThisWeek(s.turns).filter((t) => t.user && t.user !== me && (t.mediaType || '').startsWith('image/')).length)
    case 'voice2':
      return Math.min(2, turnsThisWeek(s.turns).filter((t) => (t.mediaType || '').startsWith('audio/')).length)
    case 'askQuestions':
      return Math.min(3, turnsThisWeek(s.turns).filter((t) => (t.text || '').includes('?')).length)
    case 'thanks1':
      return Math.min(1, turnsThisWeek(s.turns).filter((t) => /thank/i.test(t.text || '')).length)
    case 'reactChat':
      return Math.min(3, turnsThisWeek(s.turns).filter((t) => t.reactions && Object.keys(t.reactions).length > 0).length)
    case 'passBall1': {
      const start = weekStartMs()
      const done = (s.play?.archive || []).filter(
        (e) => e.kind === 'passBall' && e.closedAt && new Date(e.closedAt).getTime() >= start
      )
      const live = s.play?.passBall?.state === 'reflected' ? 1 : 0
      return Math.min(1, done.length + live)
    }
    case 'teachMe1': {
      const start = weekStartMs()
      const done = (s.play?.teachMeLog || []).filter((d) => new Date(d).getTime() >= start).length
      return Math.min(1, done)
    }
    case 'nudgeEach': {
      const start = weekStartMs()
      const sentBy = new Set(
        (s.play?.nudges || [])
          .filter((n) => new Date(n.createdAt).getTime() >= start)
          .map((n) => n.from)
      )
      return Math.min(2, partner ? sentBy.size : 0)
    }
    default:
      return 0
  }
}

function pickThree(seed) {
  // Deterministic weekly draw so both partners see the same three: three of
  // the four categories, one quest from each.
  let s = 0
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) | 0
  const hash = Math.abs(s)
  const catKeys = Object.keys(CATEGORIES)
  const start = hash % catKeys.length
  const chosenCats = [0, 1, 2].map((i) => catKeys[(start + i) % catKeys.length])
  return chosenCats.map((cat, i) => {
    const pool = CATEGORIES[cat]
    const id = pool[(hash + i * 3) % pool.length]
    return { ...QUESTS[id], done: false, rewardedAt: null }
  })
}

// Like ensureDailyPlay: whoever opens the app first in a week rolls the
// quests; the doc syncs so both sides see identical state.
export function ensureWeeklyQuests() {
  const s = useBridgeStore.getState()
  const week = currentWeekKey()
  if (s.quests?.week === week && s.quests.items?.length > 0) return
  useBridgeStore.getState().setQuests({ week, items: pickThree(week) })
}

// Recompute progress and pay out rewards on completion. Runs after quest
// state or relevant data changes; reward payouts are idempotent.
export function refreshQuests() {
  const s = useBridgeStore.getState()
  if (!s.quests?.items?.length) return
  let changed = false
  const balances = { ...s.tokenBalances }
  const items = s.quests.items.map((q) => {
    if (q.done) return q
    const progress = questProgress(q.id, s)
    if (progress < q.target) return q
    changed = true
    for (const p of s.participants) {
      balances[p.id] = (balances[p.id] || 0) + q.reward
    }
    return { ...q, done: true, rewardedAt: new Date().toISOString() }
  })
  if (changed) {
    useBridgeStore.getState().setQuests({ week: s.quests.week, items }, balances)
  }
}

// Streak chips for the "Our story" row: consecutive days (ending today) with
// any shared moment, and the duo-answer streak.
export function streaks(s) {
  const day = (t) => new Date(t).toISOString().slice(0, 10)
  const momentDays = new Set((s.turns || []).filter((t) => t.createdAt).map((t) => day(t.createdAt)))
  const duoDays = new Set((s.play?.archive || []).map((e) => day(e.closedAt)))
  const count = (days) => {
    let streak = 0
    const d = new Date()
    for (;;) {
      const key = day(d)
      if (!days.has(key)) break
      streak += 1
      d.setDate(d.getDate() - 1)
    }
    return streak
  }
  return {
    moments: count(momentDays),
    duo: count(duoDays),
  }
}
