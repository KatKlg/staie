import { useExperience, acknowledge } from '../hooks/useExperience'
import { sendCommand } from '../lib/experienceActions'
import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { drawDuoQuestion } from '../lib/playGenerator'

const answerField = 'col-start-1 row-start-1 w-full min-w-0 [overflow-wrap:anywhere] rounded-[var(--radius-sm)] border border-[var(--border)] px-3.5 py-2.5 text-[14px]'

// The duo question: same card for both partners, answers stay sealed until
// both are in, then both reveal. Either side can draw a new one anytime.
export default function DailyQuestion({ questionId }) {
  const currentQuestion = useBridgeStore((s) => s.play.question)
  const archived = useBridgeStore((s) => questionId && s.play.archive?.find((entry) => !entry.kind && entry.id === questionId))
  const question = archived || currentQuestion
  const participants = useBridgeStore((s) => s.participants)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const answerDailyQuestion = useBridgeStore((s) => s.answerDailyQuestion)
  const [draft, setDraft] = useState('')
  const [drawing, setDrawing] = useState(false)
  const [drawFailed, setDrawFailed] = useState(false)

  const me = participants.find((p) => p.id === currentUserId)
  const partner = participants.find((p) => p.id !== currentUserId)
  const answers = question?.answers || {}
  const myAnswer = answers[currentUserId]
  const partnerAnswer = partner ? answers[partner.id] : null
  const bothAnswered = Boolean(myAnswer) && (!partner || Boolean(partnerAnswer))

  const session=useBridgeStore(s=>s.experienceSession)
  const ref=useExperience(question?.ticket)
  const submit = async () => {
    const text = draft.trim()
    if (!text) return
    if (session) {
      if (!await sendCommand(session,'answer',{id:question.id||question.date||question.text,text})) return
    } else answerDailyQuestion(currentUserId, text)
    acknowledge(question.ticket,'accepted')
    if (partnerAnswer) acknowledge(question.ticket,'completed')
    setDraft('')
  }

  const redraw = async () => {
    if (drawing) return
    setDrawing(true)
    const generated = await drawDuoQuestion()
    if (generated && question && !myAnswer) acknowledge(question.ticket,'skipped')
    setDrawFailed(!generated)
    setDrawing(false)
  }

  if (!question) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 text-center space-y-3">
        <div className="font-display app-text-primary">Question for both</div>
        <button type="button" onClick={redraw} disabled={drawing} className="rounded-full px-4 py-2 text-[12px] app-accent-bg disabled:opacity-50">
          {drawing ? 'Finding a question…' : 'Find a question'}
        </button>
        {drawFailed && <p role="status" className="text-[12px] app-text-meta">Couldn’t find a fresh question. Try again shortly.</p>}
      </div>
    )
  }
  if (archived && !bothAnswered) return null

  return (
    <div ref={ref} className={`rounded-[var(--radius-lg)] glass-card ${bothAnswered ? 'p-4 sm:p-5' : 'p-5 sm:p-6'}`}>
      <div className="flex items-center justify-center gap-2 mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider app-text-meta">
          Question for both
        </span>
        {archived ? (
          <button type="button" onClick={() => useBridgeStore.setState({ homeActivity: null })} className="text-[11px] app-accent press-scale">
            Current question
          </button>
        ) : <button
          onClick={redraw}
          disabled={drawing}
          title="Draw a different question"
          className="text-[13px] app-text-meta hover:app-text-primary transition-colors press-scale disabled:opacity-40"
        >
          {drawing ? '…' : '↻'}
        </button>}
      </div>
      <div className={`text-center leading-snug ${bothAnswered ? 'text-[14px] app-text-secondary mb-3' : 'font-display text-[18px] sm:text-[20px] app-text-primary mb-4'}`}>
        {question.text}
      </div>
      {drawFailed && <p role="status" className="mb-2 text-center text-[12px] app-text-meta">Couldn’t find a fresh question. Try again shortly.</p>}

      {!myAnswer && !archived ? (
        <div className="flex flex-col gap-2.5">
          <div className="grid min-w-0">
            {/* Same grid cell and text metrics keep soft wraps and trailing newlines visible. */}
            <span aria-hidden="true" className={`${answerField} invisible whitespace-pre-wrap`}>{draft + ' '}</span>
            <textarea
              aria-label="Your answer"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={2}
              maxLength={1600}
              placeholder="Your answer…"
              className={`${answerField} app-surface-secondary app-text-primary placeholder:app-text-meta focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none`}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] app-text-meta">
              {partnerAnswer
                ? `🔒 ${partner?.name} answered`
                : !partner && 'Invite your partner to unlock duo questions'}
            </span>
            <button
              onClick={submit}
              disabled={!draft.trim()}
              className="px-4 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-40 flex-shrink-0"
            >
              Answer
            </button>
          </div>
        </div>
      ) : myAnswer && partner && !partnerAnswer ? (
        <div className="text-center text-[13px] app-text-meta py-1">
          🔒 Waiting for {partner.name}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="rounded-[var(--radius-sm)] app-surface-secondary border border-[var(--border)] px-3.5 py-2 flex items-baseline gap-2.5">
            <span className="text-[11px] app-text-meta flex-shrink-0">{me?.name || 'You'}</span>
            <span className="text-[13px] app-text-primary min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{myAnswer.text}</span>
          </div>
          {partner && partnerAnswer && (
            <div className="rounded-[var(--radius-sm)] app-surface-secondary border border-[var(--border)] px-3.5 py-2 flex items-baseline gap-2.5 float-up">
              <span className="text-[11px] app-text-meta flex-shrink-0">{partner.name}</span>
              <span className="text-[13px] app-text-primary min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{partnerAnswer.text}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
