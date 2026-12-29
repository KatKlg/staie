import { sendCommand } from '../lib/experienceActions'
import ExperienceIdea from './ExperienceIdea'
import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { startTwoTruths, guessTwoTruths } from '../lib/twoTruths'

// Two truths & a lie: the writer marks the lie, the partner taps a guess.
export default function TwoTruths({ roundId }) {
  const currentRound = useBridgeStore((s) => s.play.twoTruths)
  const archived = useBridgeStore((s) => roundId && roundId !== s.play.twoTruths?.id
    && s.play.archive?.find((entry) => entry.kind === 'twoTruths' && entry.id === roundId)?.round)
  const tt = archived || currentRound
  const participants = useBridgeStore((s) => s.participants)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const [drafts, setDrafts] = useState(['', '', ''])
  const [lieIndex, setLieIndex] = useState(0)

  const nameOf = (id) => participants.find((p) => p.id === id)?.name || 'Your person'
  const partner = participants.find((p) => p.id !== currentUserId)
  const ready = drafts.every((d) => d.trim().length > 1)

  if (!partner) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 text-center text-[13px] app-text-meta">
        Link your partner to play.
      </div>
    )
  }

  // Idle: the writer form.
  if (!tt) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
        <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
          🤥 Two truths & a lie
        </div>
        <p className="text-[13px] app-text-secondary text-center mb-3">
          Pick a part of your life they haven’t heard much about. Write two true details and one believable invention.
        </p>
        <ExperienceIdea />
        <div className="space-y-2">
          {drafts.map((d, i) => (
            <div key={i} className="flex items-center gap-2">
              <button
                onClick={() => setLieIndex(i)}
                title="This one is the lie"
                className={`w-8 h-8 rounded-full text-[13px] flex-shrink-0 transition-all press-scale ${
                  lieIndex === i ? 'app-accent-bg' : 'app-surface-secondary app-text-secondary'
                }`}
              >
                {i + 1}
              </button>
              <input
                value={d}
                onChange={(e) => setDrafts((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={`Statement ${i + 1}${lieIndex === i ? ' (the lie)' : ''}`}
                className="flex-1 min-h-[38px] px-3.5 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[13px] outline-none focus:border-[var(--accent)]"
              />
            </div>
          ))}
        </div>
        <p className="text-[11px] app-text-meta mt-2 text-center">Tap a number to mark which one is the lie.</p>
        <div className="flex justify-center mt-3">
          <button
            onClick={async () => { if (ready && await startTwoTruths(drafts,lieIndex)) { setDrafts(['', '', '']); setLieIndex(0) } }}
            disabled={!ready}
            className="px-4 py-2 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-40"
          >
            Send to {nameOf(partner.id)}
          </button>
        </div>
      </div>
    )
  }

  const iAmWriter = tt.fromUid === currentUserId
  const revealed = tt.state === 'revealed'

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 float-up">
      <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
        🤥 {iAmWriter ? `${nameOf(tt.toUid)} is guessing` : `Which one is the lie?`}
      </div>
      <div className="space-y-2">
        {tt.statements.map((text, i) => {
          const isLie = i === tt.lieIndex
          const isGuess = i === tt.guess
          return (
            <button
              key={i}
              onClick={() => { if (!iAmWriter && !revealed) guessTwoTruths(i) }}
              disabled={iAmWriter || revealed}
              className={`w-full text-left rounded-[var(--radius-sm)] px-3.5 py-2.5 text-[14px] transition-all press-scale ${
                revealed && isLie
                  ? 'app-accent-bg'
                  : revealed && isGuess
                    ? 'app-surface-tertiary app-text-primary'
                    : 'app-surface-secondary app-text-primary hover:ring-1 hover:ring-[var(--accent)]'
              }`}
            >
              <span className="app-text-meta mr-2">{i + 1}.</span>
              {text}
              {revealed && isLie && <span className="ml-2">🤥</span>}
              {revealed && isGuess && <span className="ml-2">{isLie ? '✓' : '✗'}</span>}
            </button>
          )
        })}
      </div>
      <p className="text-center text-[12px] app-text-meta mt-3">
        {revealed
          ? tt.guess === tt.lieIndex
            ? `${nameOf(tt.toUid)} spotted it!`
            : `Number ${tt.lieIndex + 1} was the invented one.`
          : iAmWriter
            ? 'Waiting for their guess…'
            : 'Tap the one you think is the lie.'}
      </p>
      {(revealed || iAmWriter) && (
        <div className="flex justify-center mt-2">
          <button
            onClick={async () => {
              const {experienceSession, play}=useBridgeStore.getState()
              if (experienceSession && !archived && !await sendCommand(experienceSession,'clearTruths',{id:tt.id})) return
              useBridgeStore.setState({homeActivity:null,...(!archived && !experienceSession && {play:{...play,twoTruths:null}})})
            }}
            className="px-4 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary transition-colors press-scale"
          >
            {archived && currentRound ? 'Current round' : 'New round'}
          </button>
        </div>
      )}
    </div>
  )
}
