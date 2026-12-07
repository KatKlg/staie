import { callGemini } from './gemini'
import { useBridgeStore } from '../stores/useBridgeStore'
import { discoveryContext, discoveryScope, freshDiscoveryText } from './discovery'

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

  const context = discoveryContext(s, me)
  const subject = topic.trim()
  let prompts = []
  try {
    const result = await callGemini('teachMe', {
      ...context,
      askingAs: s.participants.find((person) => person.id === partner)?.name,
      topic: subject,
    })
    const used = [...context.previousPrompts]
    for (const item of Array.isArray(result.prompts) ? result.prompts : []) {
      const text = freshDiscoveryText(item, s, used)
      if (!text) continue
      prompts.push(text)
      used.push(text)
      if (prompts.length >= 3) break
    }
  } catch { /* The person's own topic can still start a conversation. */ }
  if (discoveryScope(useBridgeStore.getState()) !== discoveryScope(s)) return false
  if (!prompts.length) prompts = [`What would you most like to show me about ${subject}?`]

  updatePlay({
    teachMe: {
      id: crypto.randomUUID(),
      expertUid: me,
      topic: subject,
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
