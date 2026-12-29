import { useExperience, acknowledge } from '../hooks/useExperience'
import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { startPassBall, suggestPassBallQuestion, answerPassBall, reflectPassBall } from '../lib/passBall'

// Pass the ball: one serves a question, the other answers, the asker says
// what surprised them. Three tiny states, all in one card.
export default function PassBall({ roundId }) {
  const pb = useBridgeStore((s) => s.play.passBall)
  const archive = useBridgeStore((s) => s.play.archive)
  const participants = useBridgeStore((s) => s.participants)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const [draft, setDraft] = useState('')
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const nameOf = (id) => participants.find((p) => p.id === id)?.name || 'Your person'
  const partner = participants.find((p) => p.id !== currentUserId)
  const pastRounds = (archive || []).filter((entry) => entry.kind === 'passBall')
  const pastRound = roundId ? pastRounds.find((entry) => entry.id === roundId) : !pb && pastRounds.at(-1)

  const [ticket,setTicket] = useState()
  const ref = useExperience(ticket)
  const suggest = async () => {
    if (busy) return
    setBusy(true)
    setMessage('')
    const suggested = await suggestPassBallQuestion(question).catch(() => null)
    if (suggested) {
      acknowledge(ticket,'skipped')
      setQuestion(suggested.text)
      setTicket(suggested.ticket)
    }
    else setMessage('Couldn’t find a fresh question. Try again or write your own.')
    setBusy(false)
  }

  const serve = async () => {
    if (await startPassBall(question)) {
      acknowledge(ticket,'accepted')
      setTicket(undefined)
      setQuestion('')
      useBridgeStore.setState({ homeActivity: null })
    }
  }

  const submit = async () => {
    const text = draft.trim()
    if (!text || !pb) return
    if (pb.state === 'asked' && pb.toUid === currentUserId) { if (await answerPassBall(text)===false) return }
    else if (pb.state === 'answered' && pb.fromUid === currentUserId) { if (await reflectPassBall(text)===false) return }
    setDraft('')
  }

  if (!partner) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 text-center text-[13px] app-text-meta">
        Link your partner to pass the ball.
      </div>
    )
  }

  const questionForm = (
    <div className="space-y-2">
      <textarea ref={ref} aria-label="Question to pass" value={question} onChange={(event) => setQuestion(event.target.value)} rows={2}
        placeholder={`What would you like to ask ${nameOf(partner.id)}?`}
        className="w-full rounded-[var(--radius-sm)] app-surface-secondary border border-[var(--border)] px-3.5 py-2.5 text-[14px] app-text-primary placeholder:app-text-meta outline-none" />
      {message && <p role="status" className="text-[12px] app-text-meta">{message}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={suggest} disabled={busy} className="rounded-full px-3 py-2 text-[12px] app-surface-secondary app-text-primary press-scale disabled:opacity-50">
          {busy ? 'Finding a question…' : 'Suggest a question'}
        </button>
        <button type="button" onClick={serve} disabled={!question.trim() || busy} className="rounded-full px-4 py-2 text-[12px] app-accent-bg press-scale disabled:opacity-50">
          Pass the ball
        </button>
      </div>
    </div>
  )

  if (pastRound) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 space-y-3">
        <div className="font-display text-[17px] app-text-primary">{pastRound.text}</div>
        {Object.entries(pastRound.answers || {}).sort(([, a], [, b]) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).map(([uid, answer]) => (
          <div key={uid} className="rounded-[var(--radius-sm)] app-surface-secondary px-3.5 py-2.5">
            <div className="text-[11px] app-text-meta mb-1">{uid === currentUserId ? 'You' : nameOf(uid)}</div>
            <div className="whitespace-pre-wrap break-words text-[14px] app-text-primary">{answer.text}</div>
          </div>
        ))}
        {pb ? (
          <button type="button" onClick={() => useBridgeStore.setState({ homeActivity: null })}
            className="rounded-full px-4 py-2 text-[12px] font-medium app-accent-bg press-scale">
            Current round
          </button>
        ) : questionForm}
      </div>
    )
  }

  if (!pb) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 text-center float-up">
        <div className="text-3xl mb-2.5">🏀</div>
        <div className="font-display text-[17px] app-text-primary mb-4">Pass the ball</div>
        {questionForm}
      </div>
    )
  }

  const iAmAsker = pb.fromUid === currentUserId
  const waitingForPartner = iAmAsker && pb.state === 'asked'
  const showReflection = iAmAsker && pb.state === 'answered'
  const waitingForReflection = !iAmAsker && pb.state === 'answered'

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

      {(showReflection || waitingForReflection) && (
        <>
          <div className="rounded-[var(--radius-sm)] app-surface-secondary px-3.5 py-2.5 mb-3">
            <span className="text-[11px] app-text-meta block mb-0.5">{waitingForReflection ? 'Your answer' : `${nameOf(pb.toUid)} answered`}</span>
            <span className="text-[14px] app-text-primary">{pb.answer}</span>
          </div>
          <p className="text-[13px] app-text-secondary mb-2 text-center">
            {waitingForReflection ? `Waiting for ${nameOf(pb.fromUid)}’s follow-up…` : 'What did you learn? You can also ask them a follow-up.'}
          </p>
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
            {showReflection ? 'Send follow-up' : 'Answer'}
          </button>
        </div>
      )}
    </div>
  )
}
