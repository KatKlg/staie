import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { callGemini } from '../lib/gemini'
import { contextDuoAnswers } from '../lib/aiContext'

// Silly mode: pure nonsense, no depth allowed. Would-you-rather absurdities,
// ridiculous mini-dares, drawing games. Being ridiculous together without
// judgment is safety practice in disguise.
const FALLBACK_CARDS = [
  { emoji: '🐸', text: 'Would you rather have to hop everywhere or quack instead of laugh?' },
  { emoji: '🎨', text: 'Draw each other badly in 30 seconds and send a photo. No erasing.' },
  { emoji: '🎬', text: 'Describe your day as a dramatic movie trailer in one sentence.' },
  { emoji: '🍕', text: 'Defend pineapple on pizza like it is your job. Even if you hate it.' },
  { emoji: '🦆', text: 'Would you rather fight 100 duck-sized horses or 1 horse-sized duck? Why?' },
  { emoji: '🛸', text: 'Aliens land and only ask you one question. What do you hope it is?' },
  { emoji: '🎤', text: 'Sing your next message instead of typing it. Yes, really.' },
  { emoji: '🧦', text: 'Rank these by how much chaos they cause: socks, spoons, chargers, pens.' },
  { emoji: '🏆', text: 'Invent an award the other person would definitely win and present it.' },
  { emoji: '🐌', text: 'Would you rather be followed everywhere by a snail or narrated by a parrot?' },
  { emoji: '🍳', text: 'Cook the other person an imaginary meal. Describe it in detail. Be fancy.' },
  { emoji: '📦', text: 'You can only keep 3 things from this room. Go.' },
]

export default function SillyDeck() {
  const { spaces, threads, currentUserId, setSpace, addTurn, play, participants } = useBridgeStore()
  const [cards, setCards] = useState(FALLBACK_CARDS)
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(false)

  const card = cards[index % cards.length]

  const refresh = async () => {
    if (loading) return
    setLoading(true)
    try {
      const result = await callGemini('sillyPrompts', {
        participants: participants.map((p) => p.name),
        duoAnswers: contextDuoAnswers(play, participants, 3),
      })
      const next = (result.cards || [])
        .filter((c) => c?.text)
        .map((c) => ({ emoji: c.emoji || '🤪', text: String(c.text).slice(0, 140) }))
      if (next.length) {
        setCards(next)
        setIndex(0)
      }
    } catch { /* keep the current deck */ }
    setLoading(false)
  }

  const send = () => {
    const targetSpace = spaces.some((sp) => sp.id === 'life') ? 'life' : spaces[0]?.id
    const latestThread = sortByCreatedAt(threads.filter((t) => t.spaceId === targetSpace), 'desc')[0]
    setSpace(targetSpace)
    addTurn({
      user: currentUserId,
      threadId: latestThread?.id ?? null,
      spaceId: targetSpace,
      kind: 'text',
      text: `${card.emoji} ${card.text}`,
      dateLabel: 'Today',
      editType: 'original',
    })
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
        Silly mode 🤪
      </div>
      <div className="text-center mb-5">
        <div className="text-3xl mb-2.5">{card.emoji}</div>
        <div className="font-display text-[17px] sm:text-[19px] app-text-primary leading-snug">
          {card.text}
        </div>
      </div>
      <div className="flex items-center justify-center gap-2.5 flex-wrap">
        <button
          onClick={send}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg press-scale"
        >
          Send to chat →
        </button>
        <button
          onClick={() => setIndex((i) => (i + 1) % cards.length)}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary transition-colors press-scale"
        >
          Another
        </button>
        <button
          onClick={refresh}
          disabled={loading}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary transition-colors press-scale disabled:opacity-50"
        >
          {loading ? '…' : 'Fresh batch'}
        </button>
      </div>
    </div>
  )
}
