import { callActivity } from './gemini'
import { discoveryContext, discoveryScope, freshDiscoveryText } from './discovery'
import { useBridgeStore } from '../stores/useBridgeStore'

// Pass the ball: one partner serves a question, the other answers, then the
// asker says what surprised them. The ask → receive → get-curious loop is
// the connection practice; no explanation required. Completed rounds archive
// into the same calendar as duo questions.

function mySide() {
  const s = useBridgeStore.getState()
  const me = s.currentUserId
  const partner = s.participants.find((p) => p.id !== me)?.id || null
  return { me, partner }
}

export async function suggestPassBallQuestion(previousQuestion) {
  const state = useBridgeStore.getState()
  const { partner } = mySide()
  if (!partner) return null
  const context = discoveryContext(state, partner)
  if (previousQuestion) context.previousPrompts.push(previousQuestion)
  const result = await callActivity('passTheBall',state)
  if (discoveryScope(useBridgeStore.getState()) !== discoveryScope(state)) return null
  return freshDiscoveryText(result.question, state, context.previousPrompts)
}

export function startPassBall(text) {
  const { me, partner } = mySide()
  const question = text.trim()
  if (!question || !partner || useBridgeStore.getState().play?.passBall) return false
  updatePlay({
    passBall: {
      id: crypto.randomUUID(),
      question,
      fromUid: me,
      toUid: partner,
      state: 'asked',
      answer: null,
      reflection: null,
      createdAt: new Date().toISOString(),
      answeredAt: null,
    },
  })
  return true
}

function updatePlay(patch) {
  const s = useBridgeStore.getState()
  useBridgeStore.setState({ play: { ...s.play, ...patch } })
}

export function answerPassBall(text) {
  const s = useBridgeStore.getState()
  const pb = s.play?.passBall
  if (!pb || pb.state !== 'asked' || pb.toUid !== s.currentUserId) return
  updatePlay({
    passBall: { ...pb, answer: text.trim(), answeredAt: new Date().toISOString(), state: 'answered' },
  })
}

// The asker's curiosity follow-up closes the round and archives it.
export function reflectPassBall(text) {
  const s = useBridgeStore.getState()
  const pb = s.play?.passBall
  if (!pb || pb.state !== 'answered' || pb.fromUid !== s.currentUserId) return
  const now = new Date().toISOString()
  const entry = {
    id: pb.id,
    kind: 'passBall',
    fromUid: pb.fromUid,
    toUid: pb.toUid,
    text: pb.question,
    answers: {
      [pb.toUid]: { text: pb.answer, createdAt: pb.answeredAt || now },
      [pb.fromUid]: { text: text.trim(), createdAt: now },
    },
    closedAt: now,
  }
  updatePlay({
    passBall: null,
    archive: [...(s.play?.archive || []), entry].slice(-90),
  })
}
