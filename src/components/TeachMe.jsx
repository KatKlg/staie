import { useSharedCard } from './experiences/useSharedCard'
import { useExperience, acknowledge } from '../hooks/useExperience'
import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { startTeachMe, clearTeachMe } from '../lib/teachMe'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

// Teach me your world: the expert names their thing; the other partner gets
// three curiosity prompts to ask in chat.
export default function TeachMe() {
  const shared=useSharedCard()
  const tm = useBridgeStore((s) => s.play.teachMe)
  const { participants, currentUserId, spaces, threads, addTurn } = useBridgeStore()
  const [topic, setTopic] = useState('')
  const [busy, setBusy] = useState(false)

  const nameOf = (id) => participants.find((p) => p.id === id)?.name || 'Your person'
  const partner = participants.find((p) => p.id !== currentUserId)

  const start = async () => {
    if (busy || !topic.trim()) return
    setBusy(true)
    if (await startTeachMe(topic).catch(() => false)) setTopic('')
    setBusy(false)
  }

  const ask = (prompt,ticket) => {
    if (shared.enabled) return shared.open({source:'teach',id:tm.id,index:tm.prompts.indexOf(prompt)},ticket)
    acknowledge(ticket,'accepted')
    const targetSpace = spaces.some((sp) => sp.id === 'thoughts') ? 'thoughts' : spaces[0]?.id
    const latestThread = sortByCreatedAt(threads.filter((t) => t.spaceId === targetSpace), 'desc')[0]
    addTurn({
      user: currentUserId,
      threadId: latestThread?.id ?? null,
      spaceId: targetSpace,
      kind: 'text',
      promptSource: 'teachMe',
      text: prompt,
      dateLabel: 'Today',
      editType: 'original',
    })
  }

  if (!partner) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 text-center text-[13px] app-text-meta">
        Link your partner to play.
      </div>
    )
  }

  if (!tm) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
        <div className="text-3xl mb-2.5 text-center">🌍</div>
        <div className="font-display text-[17px] app-text-primary text-center mb-2">Teach me your world</div>
        <p className="text-[13px] app-text-secondary text-center mb-4">
          Be the expert for a day. {nameOf(partner.id)} gets three things to ask you about it.
        </p>
        <div className="flex gap-2">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') start() }}
            placeholder="Your hobby, your work, your music…"
            className="flex-1 min-h-[40px] px-4 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[13px] outline-none focus:border-[var(--accent)]"
          />
          <button
            onClick={start}
            disabled={!topic.trim() || busy}
            className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-40"
          >
            {busy ? '…' : 'Teach'}
          </button>
        </div>
      </div>
    )
  }

  const iAmExpert = tm.expertUid === currentUserId

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-2 text-center">
        🌍 {iAmExpert ? `You're the expert on ${tm.topic}` : `${nameOf(tm.expertUid)} is your expert on ${tm.topic}`}
      </div>

      {iAmExpert ? (
        <p className="text-center text-[13px] app-text-meta mb-2">
          Waiting for {nameOf(partner.id)} to get curious…
        </p>
      ) : (
        <p className="text-center text-[13px] app-text-secondary mb-3">{tm.prompts.length ? 'Ask them one of these' : 'Explore their topic together in chat.'}</p>
      )}

      <div className="space-y-2">
        {shared.failed && <p role="alert">Couldn’t open this prompt. Try again.</p>}
        {tm.prompts.map((prompt, i) => (
          <Prompt key={i} ticket={tm.tickets?.[i]} {...{ask,prompt,iAmExpert}} />
        ))}
      </div>

      <div className="flex justify-center mt-3">
        <button
          onClick={clearTeachMe}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary transition-colors press-scale"
        >
          New topic
        </button>
      </div>
    </div>
  )
}

function Prompt({ticket,ask,prompt,iAmExpert}) {
  const ref=useExperience(ticket)
  return (
          <button
            ref={ref}
            onClick={() => { if (!iAmExpert) { ask(prompt,ticket) } }}
            disabled={iAmExpert}
            className={`w-full text-left rounded-[var(--radius-sm)] px-3.5 py-2.5 text-[14px] transition-all ${
              iAmExpert
                ? 'app-surface-secondary app-text-secondary'
                : 'app-surface-secondary app-text-primary hover:ring-1 hover:ring-[var(--accent)] press-scale'
            }`}
          >
            {prompt}
          </button>
  )
}
