import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

const TYPE_META = {
  question: { label: 'Question', space: 'thoughts' },
  dare: { label: 'Dare', space: 'life' },
  thisOrThat: { label: 'This or that', space: 'thoughts' },
  song: { label: 'Song prompt', space: 'music' },
  // Photos space only renders media turns, so photo prompts go to Life where
  // the text is visible and the reply can carry the actual photo.
  photo: { label: 'Photo prompt', space: 'life' },
}

export default function PromptDeck() {
  const deck = useBridgeStore((s) => s.play.deck)
  const spaces = useBridgeStore((s) => s.spaces)
  const threads = useBridgeStore((s) => s.threads)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const setSpace = useBridgeStore((s) => s.setSpace)
  const addTurn = useBridgeStore((s) => s.addTurn)
  const useDeckCard = useBridgeStore((s) => s.useDeckCard)
  const [index, setIndex] = useState(0)

  if (!deck || deck.length === 0) {
    return (
      <div className="text-center text-[13px] app-text-meta py-2">
        That's all for today — fresh prompts tomorrow ✨
      </div>
    )
  }

  const card = deck[Math.min(index, deck.length - 1)]
  const meta = TYPE_META[card.type] || TYPE_META.question
  const space = spaces.find((sp) => sp.id === meta.space)

  const handleUse = () => {
    const targetSpace = spaces.some((sp) => sp.id === meta.space) ? meta.space : spaces[0]?.id
    const latestThread = sortByCreatedAt(
      threads.filter((t) => t.spaceId === targetSpace),
      'desc'
    )[0]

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
    useDeckCard(card.id)
  }

  const drawAnother = () => {
    setIndex((i) => (deck.length > 1 ? (i + 1) % deck.length : 0))
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
        {meta.label}
      </div>
      <div className="text-center mb-5">
        <div className="text-3xl mb-2.5">{card.emoji}</div>
        <div className="font-display text-[17px] sm:text-[19px] app-text-primary leading-snug">
          {card.text}
        </div>
      </div>
      <div className="flex items-center justify-center gap-2.5">
        <button
          onClick={handleUse}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg text-white press-scale"
        >
          Send to {space?.name || 'Chat'} →
        </button>
        <button
          onClick={drawAnother}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary transition-colors press-scale"
        >
          Draw another
        </button>
      </div>
    </div>
  )
}
