import { currentWeekKey } from './exchangeEngine'
import { useBridgeStore } from '../stores/useBridgeStore'

// Cooperative weekly quests: things the couple wins together, never
// competitions between them. Three are drawn per week, progress is computed
// from store data, and completion pays diamonds to BOTH partners (minted,
// like ask rewards). The pool is deliberately tiny and doable in small steps.

const QUEST_POOL = [
  {
    id: 'duo3',
    emoji: '❓',
    text: 'Both answer the Question for both 3 days in a row',
    target: 3,
    reward: 2,
  },
  {
    id: 'callPhoto',
    emoji: '📸',
    text: 'Take a photo together during a call',
    target: 1,
    reward: 1,
  },
  {
    id: 'askEach',
    emoji: '💎',
    text: 'Each of you completes one ask',
    target: 2,
    reward: 2,
  },
  {
    id: 'photos3',
    emoji: '🖼️',
    text: 'Share 3 photos with each other',
    target: 3,
    reward: 1,
  },
  {
    id: 'voice2',
    emoji: '🎤',
    text: 'Send 2 voice notes instead of typing',
    target: 2,
    reward: 1,
  },
  {
    id: 'nudgeEach',
    emoji: '👋',
    text: 'Nudge each other once',
    target: 2,
    reward: 1,
  },
]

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
  // Deterministic-ish weekly draw so both partners see the same three.
  const idx = [...QUEST_POOL.keys()]
  let s = 0
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) | 0
  const chosen = []
  for (let i = 0; i < 3; i++) {
    chosen.push(QUEST_POOL[idx[(Math.abs(s) + i * 7) % QUEST_POOL.length]])
    idx.splice(idx[(Math.abs(s) + i * 7) % QUEST_POOL.length], 1)
  }
  return chosen.map((q) => ({ ...q, done: false, rewardedAt: null }))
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
