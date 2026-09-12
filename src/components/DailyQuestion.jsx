import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

export default function DailyQuestion() {
  const question = useBridgeStore((s) => s.play.question)
  const participants = useBridgeStore((s) => s.participants)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const answerDailyQuestion = useBridgeStore((s) => s.answerDailyQuestion)
  const [draft, setDraft] = useState('')

  if (!question) return null

  const me = participants.find((p) => p.id === currentUserId)
  const partner = participants.find((p) => p.id !== currentUserId)
  const answers = question.answers || {}
  const myAnswer = answers[currentUserId]
  const partnerAnswer = partner ? answers[partner.id] : null
  const bothAnswered = Boolean(myAnswer) && (!partner || Boolean(partnerAnswer))

  const submit = () => {
    const text = draft.trim()
    if (!text) return
    answerDailyQuestion(currentUserId, text)
    setDraft('')
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6">
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-2 text-center">
        Question of the day
      </div>
      <div className="font-display text-[18px] sm:text-[20px] app-text-primary text-center leading-snug mb-4">
        {question.text}
      </div>

      {!myAnswer ? (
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
            placeholder="Your answer…"
            className="w-full rounded-[var(--radius-sm)] app-surface-secondary border border-[var(--border)] px-3.5 py-2.5 text-[14px] app-text-primary placeholder:app-text-meta focus:outline-none focus:ring-1 focus:ring-[var(--border-strong)] resize-none"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] app-text-meta">
              {partnerAnswer
                ? `🔒 ${partner?.name} already answered — answer to reveal`
                : partner
                  ? 'Answers stay hidden until you both answer'
                  : 'Invite your partner to unlock duo questions'}
            </span>
            <button
              onClick={submit}
              disabled={!draft.trim()}
              className="px-4 py-1.5 rounded-full text-[12px] font-medium app-accent-bg text-white press-scale disabled:opacity-40 flex-shrink-0"
            >
              Answer
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="rounded-[var(--radius-sm)] app-surface-secondary border border-[var(--border)] px-3.5 py-2.5">
            <div className="text-[11px] app-text-meta mb-0.5">{me?.name || 'You'}</div>
            <div className="text-[14px] app-text-primary">{myAnswer.text}</div>
          </div>
          {partner && (
            <div className="rounded-[var(--radius-sm)] app-surface-secondary border border-[var(--border)] px-3.5 py-2.5">
              <div className="text-[11px] app-text-meta mb-0.5">{partner.name}</div>
              {bothAnswered ? (
                <div className="text-[14px] app-text-primary float-up">{partnerAnswer.text}</div>
              ) : (
                <div className="text-[13px] app-text-meta">🔒 Hidden until {partner.name} answers too</div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
