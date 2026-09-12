import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

const NUDGES = [
  { type: 'wave', emoji: '👋', label: 'Wave' },
  { type: 'hug', emoji: '🤗', label: 'Hug' },
  { type: 'thinking', emoji: '💭', label: 'Thinking of you' },
  { type: 'miss', emoji: '🌙', label: 'Miss you' },
]

export default function NudgeBar() {
  const sendNudge = useBridgeStore((s) => s.sendNudge)
  const participants = useBridgeStore((s) => s.participants)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const partner = participants.find((p) => p.id !== currentUserId)
  const [lastTapped, setLastTapped] = useState(null)

  const handleTap = (type) => {
    sendNudge(type)
    setLastTapped(type)
    setTimeout(() => setLastTapped((cur) => (cur === type ? null : cur)), 600)
  }

  return (
    <div className="flex flex-wrap justify-center gap-2 sm:gap-2.5">
      {NUDGES.map((n) => (
        <button
          key={n.type}
          onClick={() => handleTap(n.type)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] app-text-secondary hover:app-text-primary border border-transparent hover:border-[var(--border)] transition-all press-scale ${
            lastTapped === n.type ? 'scale-110 app-text-primary' : ''
          }`}
          title={partner ? `${n.label} — for ${partner.name}` : n.label}
        >
          <span className="text-[14px]">{n.emoji}</span>
          <span>{n.label}</span>
        </button>
      ))}
    </div>
  )
}
