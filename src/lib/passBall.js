import { callGemini } from './gemini'
import { contextDuoAnswers, contextFacts, quietPartnerAudience } from './aiContext'
import { useBridgeStore } from '../stores/useBridgeStore'

// Pass the ball: one partner serves a question, the other answers, then the
// asker says what surprised them. The ask → receive → get-curious loop is
// the connection practice; no explanation required. Completed rounds archive
// into the same calendar as duo questions.

const FALLBACK_QUESTIONS = [
  'What is a tiny thing that made you smile this week?',
  'What is something you loved as a kid that you never do anymore?',
  'What song have you had on repeat lately?',
  'What is a place you would take me tomorrow if we could teleport?',
  'What is the best thing you ate this week?',
  'What is something new you would try with me this month?',
  'What was your favorite moment of ours this month?',
  'What is a weird little habit of yours I might not know about?',
]

function mySide() {
  const s = useBridgeStore.getState()
  const me = s.currentUserId
  const partner = s.participants.find((p) => p.id !== me)?.id || null
  return { me, partner }
}

export async function startPassBall() {
  const s = useBridgeStore.getState()
  const { me, partner } = mySide()
  if (!partner) return false

  let question = null
  try {
    const result = await callGemini('passTheBall', {
      participants: s.participants.map((p) => p.name),
      duoAnswers: contextDuoAnswers(s.play, s.participants, 6),
      memoryFacts: contextFacts(s.memoryFacts, 8),
      audience: quietPartnerAudience(s.play, s.participants),
    })
    question = typeof result.question === 'string' ? result.question.trim() : null
  } catch { /* fall back below */ }
  if (!question) {
    question = FALLBACK_QUESTIONS[Math.floor(Math.random() * FALLBACK_QUESTIONS.length)]
  }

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
