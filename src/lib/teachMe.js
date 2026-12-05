import { callGemini } from './gemini'
import { useBridgeStore } from '../stores/useBridgeStore'

// Teach me your world: one partner picks something they love and becomes the
// expert; staie writes three curiosity prompts for the other to ask in chat.
// Being known is safety practice, disguised as show-and-tell.

function updatePlay(patch) {
  const s = useBridgeStore.getState()
  useBridgeStore.setState({ play: { ...s.play, ...patch } })
}

export async function startTeachMe(topic) {
  const s = useBridgeStore.getState()
  const me = s.currentUserId
  const partner = s.participants.find((p) => p.id !== me)?.id
  if (!partner || !topic.trim()) return false

  let prompts = null
  try {
    const result = await callGemini('teachMe', {
      topic: topic.trim(),
      participants: s.participants.map((p) => p.name),
    })
    prompts = Array.isArray(result.prompts) ? result.prompts.filter(Boolean).slice(0, 3) : null
  } catch { /* fall back below */ }
  if (!prompts?.length) {
    prompts = [
      `What's your favorite thing about ${topic.trim()}?`,
      `How did you get into ${topic.trim()}?`,
      `What's something about ${topic.trim()} most people get wrong?`,
    ]
  }

  updatePlay({
    teachMe: {
      id: crypto.randomUUID(),
      expertUid: me,
      topic: topic.trim(),
      prompts,
      createdAt: new Date().toISOString(),
    },
    teachMeLog: [...(s.play?.teachMeLog || []), new Date().toISOString()].slice(-30),
  })
  return true
}

export function clearTeachMe() {
  updatePlay({ teachMe: null })
}
