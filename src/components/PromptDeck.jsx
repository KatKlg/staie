import { useSharedCard } from './experiences/useSharedCard'
import { useExperience, acknowledge } from '../hooks/useExperience'
import { sendCommand } from '../lib/experienceActions'
import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { ensureDailyPlay } from '../lib/playGenerator'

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
  const shared=useSharedCard()
  const deck = useBridgeStore((s) => s.play.deck)
  const spaces = useBridgeStore((s) => s.spaces)
  const threads = useBridgeStore((s) => s.threads)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const addTurn = useBridgeStore((s) => s.addTurn)
  const useDeckCard = useBridgeStore((s) => s.useDeckCard)
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  const session=useBridgeStore(s=>s.experienceSession)
  const ref=useExperience(deck?.[Math.min(index,deck.length-1)]?.ticket)
  if (!deck || deck.length === 0) {
    return (
      <div className="text-center text-[13px] app-text-meta py-2 space-y-3">
        <button type="button" disabled={loading} onClick={async () => {
          setLoading(true)
          setFailed(!(await ensureDailyPlay()))
          setLoading(false)
        }} className="rounded-full px-4 py-2 app-surface-secondary app-text-primary press-scale disabled:opacity-50">
          {loading ? 'Finding prompts…' : 'Find prompts'}
        </button>
        {failed && <p role="status">Couldn’t find any fresh prompts. Try again shortly.</p>}
      </div>
    )
  }

  const card = deck[Math.min(index, deck.length - 1)]
  const meta = TYPE_META[card.type] || TYPE_META.question
  const space = spaces.find((sp) => sp.id === meta.space)

  const handleUse = async () => {
    if (shared.enabled) return shared.open({source:'deck',id:card.id},card.ticket)
    const targetSpace = spaces.some((sp) => sp.id === meta.space) ? meta.space : spaces[0]?.id
    const latestThread = sortByCreatedAt(
      threads.filter((t) => t.spaceId === targetSpace),
      'desc'
    )[0]

    if (session && !await sendCommand(session,'useCard',{id:card.id})) return
    addTurn({
      user: currentUserId,
      threadId: latestThread?.id ?? null,
      spaceId: targetSpace,
      kind: 'text',
      promptSource: 'deck',
      text: `${card.emoji} ${card.text}`,
      dateLabel: 'Today',
      editType: 'original',
    })
    if (!session) useDeckCard(card.id)
    acknowledge(card.ticket,'accepted')
  }

  const drawAnother = () => {
    acknowledge(card.ticket,'skipped')
    setIndex((i) => (deck.length > 1 ? (i + 1) % deck.length : 0))
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
      {shared.failed && <p role="alert">Couldn’t open this prompt. Try again.</p>}
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
        {meta.label}
      </div>
      <div ref={ref} className="text-center mb-5">
        <div className="text-3xl mb-2.5">{card.emoji}</div>
        <div className="font-display text-[17px] sm:text-[19px] app-text-primary leading-snug">
          {card.text}
        </div>
      </div>
      <div className="flex items-center justify-center gap-2.5">
        <button
          onClick={handleUse} disabled={shared.busy}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg press-scale"
        >
          {shared.enabled?'Play together':'Send to '+(space?.name || 'Chat')+' →'}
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
