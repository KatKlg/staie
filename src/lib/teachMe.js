import { sendCommand } from './experienceActions'
import { callActivity } from './gemini'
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
  const prompts = [], tickets = []
  try {
    const result = await callActivity('teachMe',s,subject)
    const used = [...context.previousPrompts]
    for (const item of result.offers) {
      const text = freshDiscoveryText(item.steps, s, used)
      if (!text) continue
      prompts.push(text)
      tickets.push(item.ticket)
      used.push(text)
      if (prompts.length >= 3) break
    }
  } catch { /* The person's own topic can still start a conversation. */ }
  if (discoveryScope(useBridgeStore.getState()) !== discoveryScope(s)) return false
  if (s.experienceSession) {
    if (await sendCommand(s.experienceSession,'teach',{topic:subject,prompts,tickets})) return true
    if (!prompts.length) return false
    return sendCommand(s.experienceSession,'teach',{topic:subject,prompts:[]})
  }
  updatePlay({
    teachMe: {
      id: crypto.randomUUID(),
      expertUid: me,
      topic: subject,
      prompts,tickets,
      createdAt: new Date().toISOString(),
    },
    teachMeLog: [...(s.play?.teachMeLog || []), new Date().toISOString()].slice(-30),
  })
  return true
}

export function clearTeachMe() {
  const {experienceSession,play}=useBridgeStore.getState()
  if (experienceSession) return sendCommand(experienceSession,'clearTeach',{id:play.teachMe.id})
  updatePlay({ teachMe: null })
}
