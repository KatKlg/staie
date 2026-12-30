import { arrangeTruths } from '../../functions/intelligence/experiences/truths.mjs'
import { sendCommand } from './experienceActions'
import { useBridgeStore } from '../stores/useBridgeStore'

// Two truths & a lie: one writes three statements and marks the lie, the
// other guesses. Reveal is instant for both; rounds archive into the
// calendar like duo questions and pass-the-ball.

function updatePlay(patch) {
  const s = useBridgeStore.getState()
  useBridgeStore.setState({ play: { ...s.play, ...patch } })
}

export function startTwoTruths(statements, lieIndex) {
  const s = useBridgeStore.getState()
  const me = s.currentUserId
  const partner = s.participants.find((p) => p.id !== me)?.id
  if (!partner) return false
  if (s.experienceSession) return sendCommand(s.experienceSession,'truths',{statements,lieIndex})
  updatePlay({
    twoTruths: {
      id: crypto.randomUUID(),
      fromUid: me,
      toUid: partner,
      ...arrangeTruths(statements.map((x) => x.trim()), lieIndex),
      guess: null,
      state: 'guessing',
      createdAt: new Date().toISOString(),
    },
  })
  return true
}

export function guessTwoTruths(index) {
  const s = useBridgeStore.getState()
  const tt = s.play?.twoTruths
  if (!tt || tt.state !== 'guessing' || tt.toUid !== s.currentUserId) return
  if (s.experienceSession) return sendCommand(s.experienceSession,'guess',{id:tt.id,index})
  const correct = index === tt.lieIndex
  const now = new Date().toISOString()
  const round = { ...tt, guess: index, guessedAt: now, state: 'revealed' }
  const entry = {
    id: tt.id,
    kind: 'twoTruths',
    round,
    text: `Two truths & a lie: ${tt.statements.map((x, i) => `${i + 1}) ${x}`).join('  ')}`,
    answers: {
      [tt.fromUid]: { text: `The lie was #${tt.lieIndex + 1}`, createdAt: tt.createdAt },
      [tt.toUid]: { text: `Guessed #${index + 1} ${correct ? '✓' : '✗'}`, createdAt: now },
    },
    closedAt: now,
  }
  updatePlay({
    twoTruths: round,
    archive: [...(s.play?.archive || []), entry].slice(-90),
  })
}
