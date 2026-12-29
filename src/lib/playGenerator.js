import { sendCommand } from './experienceActions'
import { callActivity } from './gemini'
import { useBridgeStore } from '../stores/useBridgeStore'
import { discoveryContext, freshDiscoveryText, discoveryScope } from './discovery'

const PLAY_PROMPT_VERSION = 3
const VALID_TYPES = new Set(['question', 'thisOrThat', 'song', 'photo', 'dare'])
const inflight = new Set()

function localDateKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function archiveCurrentQuestion(play) {
  const q = play?.question
  if (!q?.text || !Object.keys(q.answers || {}).length) return play?.archive || []
  const entry = { id: q.id || q.date || q.text, text: q.text, answers: q.answers, closedAt: new Date().toISOString() }
  return [...(play.archive || []), entry].slice(-90)
}

export async function drawDuoQuestion() {
  const state = useBridgeStore.getState()
  const scope = discoveryScope(state)
  const context = discoveryContext(state)
  try {
    const result = await callActivity('duo',state)
    const text = freshDiscoveryText(result.offers[0]?.steps, state, context.previousPrompts)
    const current = useBridgeStore.getState()
    if (!text || discoveryScope(current) !== scope || current.play?.question?.text !== state.play?.question?.text) return false
    const q=current.play.question
    if (current.experienceSession) return sendCommand(current.experienceSession,'draw',{
      previous:q?.id || q?.date || q?.text || null,date:localDateKey(),question:text,ticket:result.offers[0].ticket,
    })
    current.setPlayContent({
      date: current.play?.date || localDateKey(),
      question: { id: crypto.randomUUID(), text, ticket:result.offers[0].ticket, answers: {} },
      deck: current.play?.deck || [],
      archive: archiveCurrentQuestion(current.play),
    })
    return true
  } catch {
    return false
  }
}

export async function ensureDailyPlay() {
  const state = useBridgeStore.getState()
  const scope = discoveryScope(state)
  const today = localDateKey()
  if (state.play?.date === today && state.play.promptVersion === PLAY_PROMPT_VERSION && state.play.question) return true
  if (inflight.has(scope)) return false
  inflight.add(scope)

  try {
    const context = discoveryContext(state)
    const result = await callActivity('playGenerator',state)
    const current = useBridgeStore.getState()
    if (discoveryScope(current) !== scope) return false
    const questionText = freshDiscoveryText(result.offers[0]?.steps, state, context.previousPrompts)
    const used = [...context.previousPrompts, ...(questionText ? [questionText] : [])]
    const deck = []
    for (const card of result.offers.slice(1)) {
      const text = freshDiscoveryText(card?.steps, state, used)
      if (!text) continue
      used.push(text)
      deck.push({
        id: crypto.randomUUID(),
        ticket: card.ticket,
        type: VALID_TYPES.has(card.type) ? card.type : 'question',
        emoji: typeof card.emoji === 'string' && card.emoji ? card.emoji : '✨',
        text,
      })
      if (deck.length === 7) break
    }
    const play = current.play
    const keepQuestion = play?.date === today && Boolean(Object.keys(play.question?.answers || {}).length)
    if ((!keepQuestion && !questionText) || !deck.length) return false
    if (current.experienceSession) {
      const q=state.play.question
      return sendCommand(current.experienceSession,'daily',{previous:q?.id || q?.date || q?.text || null,
        date:today,question:questionText,deck,ticket:result.offers[0].ticket})
    }
    current.setPlayContent({
      date: today,
      promptVersion: PLAY_PROMPT_VERSION,
      question: keepQuestion ? play.question : { id: crypto.randomUUID(), text: questionText, ticket:result.offers[0].ticket, answers: {} },
      deck,
      archive: keepQuestion ? play.archive : archiveCurrentQuestion(play),
    })
    return true
  } catch {
    return false
  } finally {
    inflight.delete(scope)
  }
}
