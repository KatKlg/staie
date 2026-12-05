import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { startPassBall, answerPassBall, reflectPassBall } from '../lib/passBall'

// Pass the ball: one serves a question, the other answers, the asker says
// what surprised them. Three tiny states, all in one card.
export default function PassBall() {
  const pb = useBridgeStore((s) => s.play.passBall)
  const participants = useBridgeStore((s) => s.participants)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)

  const nameOf = (id) => participants.find((p) => p.id === id)?.name || 'Your person'
  const partner = participants.find((p) => p.id !== currentUserId)

  const serve = async () => {
    if (busy) return
    setBusy(true)
    await startPassBall().catch(() => {})
    setBusy(false)
  }

  const submit = () => {
    const text = draft.trim()
    if (!text || !pb) return
    if (pb.state === 'asked' && pb.toUid === currentUserId) answerPassBall(text)
    else if (pb.state === 'answered' && pb.fromUid === currentUserId) reflectPassBall(text)
    setDraft('')
  }

  if (!partner) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 text-center text-[13px] app-text-meta">
        Link your partner to pass the ball.
      </div>
    )
  }

  // No live round: the serve button.
  if (!pb) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 text-center float-up">
        <div className="text-3xl mb-2.5">🏀</div>
        <div className="font-display text-[17px] app-text-primary mb-4">Pass the ball</div>
        <button
          onClick={serve}
          disabled={busy}
          className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-50"
        >
          {busy ? 'Thinking of a question…' : `Serve a question to ${nameOf(partner.id)}`}
        </button>
      </div>
    )
  }

  const iAmAsker = pb.fromUid === currentUserId
  const waitingForPartner = iAmAsker && pb.state === 'asked'
  const showReflection = iAmAsker && pb.state === 'answered'

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-2 text-center">
        🏀 {iAmAsker ? 'You passed the ball' : `${nameOf(pb.fromUid)} passed you the ball`}
      </div>
      <div className="font-display text-[18px] app-text-primary text-center leading-snug mb-4">
        {pb.question}
      </div>

      {waitingForPartner && (
        <p className="text-center text-[13px] app-text-meta">Waiting for {nameOf(pb.toUid)}…</p>
      )}

      {showReflection && (
        <>
          <div className="rounded-[var(--radius-sm)] app-surface-secondary px-3.5 py-2.5 mb-3">
            <span className="text-[11px] app-text-meta block mb-0.5">{nameOf(pb.toUid)} answered</span>
            <span className="text-[14px] app-text-primary">{pb.answer}</span>
          </div>
          <p className="text-[13px] app-text-secondary mb-2 text-center">What surprised you about their answer?</p>
        </>
      )}

      {((pb.state === 'asked' && pb.toUid === currentUserId) || showReflection) && (
        <div className="flex flex-col gap-2.5">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            rows={2}
            placeholder={showReflection ? 'One line is plenty…' : 'Your answer…'}
            className="w-full rounded-[var(--radius-sm)] app-surface-secondary border border-[var(--border)] px-3.5 py-2.5 text-[14px] app-text-primary placeholder:app-text-meta focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none"
          />
          <button
            onClick={submit}
            disabled={!draft.trim()}
            className="self-end px-4 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-40"
          >
            {showReflection ? 'Done' : 'Answer'}
          </button>
        </div>
      )}
    </div>
  )
}
