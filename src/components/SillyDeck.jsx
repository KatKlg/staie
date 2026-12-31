import { useSharedCard } from './experiences/useSharedCard'
import { useExperience, acknowledge } from '../hooks/useExperience'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { callActivity } from '../lib/gemini'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { discoveryContext, discoveryScope, freshDiscoveryText } from '../lib/discovery'

export default function SillyDeck() {
  const shared=useSharedCard()
  const { spaces, threads, currentUserId, addTurn, participants } = useBridgeStore()
  const partnerUid = participants.find((person) => person.id !== currentUserId)?.id
  const [cards, setCards] = useState([])
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const inFlight = useRef(false)
  const shown = useRef([])
  const card = cards[index]
  const ref=useExperience(card?.ticket)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    const state = useBridgeStore.getState()
    const scope = discoveryScope(state)
    const context = discoveryContext(state, partnerUid)
    const used = [...context.previousPrompts, ...shown.current]
    inFlight.current = true
    setLoading(true)
    setFailed(false)
    try {
      const result = await callActivity('sillyPrompts',state)
      if (discoveryScope(useBridgeStore.getState()) !== scope) return
      const next = []
      for (const candidate of result.offers) {
        const text = freshDiscoveryText(candidate?.steps, state, used)
        if (!text) continue
        next.push({ ticket:candidate.ticket, emoji: typeof candidate.emoji === 'string' ? candidate.emoji : '✨', text })
        used.push(text)
        if (next.length >= 5) break
      }
      if (!next.length) { setFailed(true); return }
      shown.current = [...shown.current, ...next.map(({ text }) => text)].slice(-25)
      setCards(next)
      setIndex(0)
    } catch {
      setFailed(true)
    } finally {
      inFlight.current = false
      setLoading(false)
    }
  }, [partnerUid])

  useEffect(() => { refresh() }, [refresh])

  const send = () => {
    if (shared.enabled) return shared.open({source:'playful',text:card.text},card.ticket)
    const targetSpace = spaces.some((sp) => sp.id === 'life') ? 'life' : spaces[0]?.id
    const latestThread = sortByCreatedAt(threads.filter((t) => t.spaceId === targetSpace), 'desc')[0]
    acknowledge(card.ticket,'accepted')
    addTurn({
      user: currentUserId,
      threadId: latestThread?.id ?? null,
      spaceId: targetSpace,
      kind: 'text',
      promptSource: 'playful',
      text: `${card.emoji} ${card.text}`,
      dateLabel: 'Today',
      editType: 'original',
    })
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
      {shared.failed && <p role="alert">Couldn’t open this prompt. Try again.</p>}
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
        Playful prompts
      </div>
      {card && (
        <div ref={ref} className="text-center mb-5">
          <div className="text-3xl mb-2.5">{card.emoji}</div>
          <div className="font-display text-[17px] sm:text-[19px] app-text-primary leading-snug">{card.text}</div>
        </div>
      )}
      {failed && <p role="status" className="mb-3 text-center text-[12px] app-text-meta">Couldn’t find any fresh prompts. Try again shortly.</p>}
      <div className="flex items-center justify-center gap-2.5 flex-wrap">
        {card && <button
          onClick={send} disabled={shared.busy}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg press-scale"
        >
          {shared.enabled?'Share & play':'Send to chat →'}
        </button>}
        {cards.length > 1 && <button
          onClick={() => { acknowledge(card.ticket,'skipped'); setIndex(i => (i + 1) % cards.length) }}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary transition-colors press-scale"
        >
          Another
        </button>}
        <button
          onClick={refresh}
          disabled={loading}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary transition-colors press-scale disabled:opacity-50"
        >
          {loading ? 'Finding prompts…' : 'Fresh prompts'}
        </button>
      </div>
    </div>
  )
}
