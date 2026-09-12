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

  if (!deck || deck.length === 0) return null

  const handleUse = (card) => {
    const meta = TYPE_META[card.type] || TYPE_META.question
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

  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
        Fresh prompts — tap to send
      </div>
      <div
        className="flex gap-3 overflow-x-auto app-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0"
        style={{ scrollSnapType: 'x mandatory' }}
      >
        {deck.map((card) => {
          const meta = TYPE_META[card.type] || TYPE_META.question
          const space = spaces.find((sp) => sp.id === meta.space)
          return (
            <button
              key={card.id}
              onClick={() => handleUse(card)}
              className="flex-shrink-0 w-44 text-left rounded-[var(--radius-lg)] glass-card p-4 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale group"
              style={{ scrollSnapAlign: 'start' }}
            >
              <div className="text-2xl mb-2.5">{card.emoji}</div>
              <div className="text-[13px] app-text-primary leading-snug mb-3 min-h-[3.4em]">
                {card.text}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wide app-text-meta">
                  {meta.label}
                </span>
                <span className="text-[10px] app-text-ai group-hover:opacity-80 transition-opacity truncate">
                  → {space?.name || 'Chat'}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
