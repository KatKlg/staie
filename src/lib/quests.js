import { sendCommand } from './experienceActions'
import { currentWeekKey } from './exchangeEngine'
import { useBridgeStore } from '../stores/useBridgeStore'

import { pickThree, questProgress } from '../../functions/intelligence/experiences/quests.mjs'
export { questProgress }

// Like ensureDailyPlay: whoever opens the app first in a week rolls the
// quests; the doc syncs so both sides see identical state.
export function ensureWeeklyQuests() {
  const s = useBridgeStore.getState()
  if (s.experienceSession) return sendCommand(s.experienceSession,'sync')
  const week = currentWeekKey()
  if (s.quests?.week === week && s.quests.items?.length > 0) return
  useBridgeStore.getState().setQuests({ week, items: pickThree(week) })
}

// Recompute progress and pay out rewards on completion. Runs after quest
// state or relevant data changes; reward payouts are idempotent.
export function refreshQuests() {
  const s = useBridgeStore.getState()
  if (!s.quests?.items?.length) return
  if (s.experienceSession) {
    if (s.quests.items.some(q=>!q.done && questProgress(q.id,s)>=q.target))
      return sendCommand(s.experienceSession,'refreshQuests')
    return
  }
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
