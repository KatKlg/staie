import { callGemini } from './gemini'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from './sortByCreatedAt'
import { relativeAge, contextDuoAnswers, quietPartnerAudience } from './aiContext'

// Generates the Home playground content (duo question + prompt deck) once per
// local day, personalized from the couple's recent activity. Keeps yesterday's
// content on failure; falls back to a built-in deck when there is nothing at all.

let inflight = false

const FALLBACK = {
  question: 'What is one tiny thing you are looking forward to this week?',
  deck: [
    { type: 'question', emoji: '🎲', text: 'What is your current unpopular opinion?' },
    { type: 'thisOrThat', emoji: '⚖️', text: 'Slow morning together or spontaneous night out?' },
    { type: 'dare', emoji: '📸', text: 'Dare: send a photo of your exact view right now' },
    { type: 'song', emoji: '🎧', text: 'Send a song that sounds like your mood today' },
    { type: 'photo', emoji: '🌇', text: 'Photo prompt: something small that made you smile' },
  ],
}

const VALID_TYPES = new Set(['question', 'dare', 'thisOrThat', 'song', 'photo'])

function localDateKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function withIds(cards) {
  return cards.map((c) => ({
    id: crypto.randomUUID(),
    type: VALID_TYPES.has(c.type) ? c.type : 'question',
    emoji: typeof c.emoji === 'string' && c.emoji ? c.emoji : '✨',
    text: String(c.text).slice(0, 120),
  }))
}

// Draws a fresh duo question on demand (the "draw another" button). Resets
// answers on both sides since it syncs through meta/play like everything else.

// Moves the answered current question into the archive instead of
// overwriting it. Unanswered questions are simply replaced.
function archiveCurrentQuestion(s) {
  const q = s.play?.question
  if (!q?.text || !q.answers || Object.keys(q.answers).length === 0) return s.play?.archive || []
  const entry = { id: crypto.randomUUID(), text: q.text, answers: q.answers, closedAt: new Date().toISOString() }
  return [...(s.play?.archive || []), entry].slice(-90)
}

export async function drawDuoQuestion() {
  const s = useBridgeStore.getState()
  try {
    const recentTexts = [s.play?.question?.text, ...(s.play?.deck || []).map((c) => c.text)].filter(Boolean)
    const result = await callGemini('playGenerator', {
      participants: s.participants.map((p) => p.name),
      now: new Date().toISOString(),
      spaces: s.spaces.map((sp) => ({ id: sp.id, name: sp.name, emoji: sp.emoji })),
      recentTurns: [],
      memoryFacts: (s.memoryFacts || []).map((f) => ({ text: f.text, kind: f.kind, status: f.status, date: f.dateText || null })),
      learnings: (s.learnings || []).map((l) => l.text).slice(0, 5),
      previousDeck: recentTexts,
    })
    const text = typeof result.question === 'string' ? result.question.trim() : ''
    if (!text || text === s.play?.question?.text) return false
    useBridgeStore.getState().setPlayContent({
      date: s.play?.date || localDateKey(),
      question: { text, answers: {} },
      deck: s.play?.deck || [],
      archive: archiveCurrentQuestion(s),
    })
    return true
  } catch (err) {
    console.warn('[playGenerator] duo redraw failed', err)
    return false
  }
}

export async function ensureDailyPlay() {
  const s = useBridgeStore.getState()
  const today = localDateKey()
  if (s.play?.date === today && s.play.question && s.play.deck?.length > 0) return
  if (inflight) return
  inflight = true

  try {
    const recentTurns = sortByCreatedAt([...s.turns], 'desc')
      .slice(0, 15)
      .map((t) => {
        const thread = s.threads.find((th) => th.id === t.threadId)
        const space = s.spaces.find((sp) => sp.id === thread?.spaceId)
        return {
          space: space?.name || 'Chat',
          from: s.participants.find((p) => p.id === t.user)?.name || t.user,
          text: (t.text || t.transcript || '').slice(0, 120),
          age: relativeAge(t.createdAt),
        }
      })
      .filter((t) => t.text)

    const previousDeck = (s.play?.deck || []).map((c) => c.text).filter(Boolean)

    const result = await callGemini('playGenerator', {
      participants: s.participants.map((p) => p.name),
      now: new Date().toISOString(),
      spaces: s.spaces.map((sp) => ({ id: sp.id, name: sp.name, emoji: sp.emoji })),
      recentTurns,
      memoryFacts: (s.memoryFacts || []).map((f) => ({ text: f.text, kind: f.kind, status: f.status, date: f.dateText || null })),
      learnings: (s.learnings || []).map((l) => l.text).slice(0, 5),
      previousDeck,
      duoAnswers: contextDuoAnswers(s.play, s.participants),
      audience: quietPartnerAudience(s.play, s.participants),
    })

    const deck = Array.isArray(result.deck)
      ? withIds(result.deck.filter((c) => c && c.text)).slice(0, 7)
      : []
    const questionText = typeof result.question === 'string' ? result.question.trim() : ''

    if (!questionText && deck.length === 0) throw new Error('empty playGenerator result')

    useBridgeStore.getState().setPlayContent({
      date: today,
      question: { text: questionText || FALLBACK.question, answers: {} },
      deck: deck.length > 0 ? deck : withIds(FALLBACK.deck),
      archive: archiveCurrentQuestion(s),
    })
  } catch (err) {
    console.warn('[playGenerator] using fallback content', err)
    const cur = useBridgeStore.getState().play
    // Keep yesterday's content if we have any; only seed when completely empty.
    if (!cur.question && (!cur.deck || cur.deck.length === 0)) {
      useBridgeStore.getState().setPlayContent({
        date: today,
        question: { text: FALLBACK.question, answers: {} },
        deck: withIds(FALLBACK.deck),
      })
    }
  } finally {
    inflight = false
  }
}
