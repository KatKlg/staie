// Guidance stays visible through both optional writing steps. Text only
// leaves the panel on an explicit composer transfer or refinement request.
import { useLayoutEffect, useRef, useState } from 'react'
import { AssistanceIcon } from './LivingOrb'

const chip = 'assist-chip app-surface-secondary press-scale'
const primary = 'assist-primary press-scale font-semibold'

function RefreshIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 5v5h-5m5 0A8 8 0 0 0 5 8M4 19v-5h5m-5 0a8 8 0 0 0 15 2" />
    </svg>
  )
}

function WordingOffer({ busy, onClick, submit = false }) {
  return (
    <button type={submit ? 'submit' : 'button'} className="assist-offer press-scale"
      aria-label="Help me find the words" disabled={busy} onClick={onClick}>
      <AssistanceIcon name="feather" />
      <span>
        <span className="block font-semibold text-[15px]">Help me find the words</span>
        <span className="assist-hint">I know what I'd like to express.</span>
      </span>
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m6 3.5 4.5 4.5L6 12.5" />
      </svg>
    </button>
  )
}

// Scroll just this panel when a new step appears. Leave the transcript alone.
function revealStep(element) {
  const body = element?.closest('.assist-body')
  const panel = body?.scrollHeight > body?.clientHeight ? body : body?.closest('.assistance-panel')
  if (!panel) return
  const step = element.getBoundingClientRect()
  const bounds = panel.getBoundingClientRect()
  if (step.bottom > bounds.bottom || step.top < bounds.top) {
    panel.scrollTop += step.top - bounds.top
  }
}

function Wording({ initial, ownWords, ask, busy, hasDraft, transfer }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(initial)
  const [refining, setRefining] = useState(false)
  const [intent, setIntent] = useState('')
  const [choice, setChoice] = useState('')
  const step = useRef(null)
  const disabled = busy || !text.trim()
  const bring = value => hasDraft ? setChoice(value) : transfer(value, false)
  const update = event => {
    event.preventDefault()
    if (!disabled && intent.trim()) ask('personalize', intent, text)
  }

  useLayoutEffect(() => {
    if (refining && !choice) step.current.querySelector('.assist-own textarea').focus({ preventScroll: true })
    revealStep(step.current.querySelector(choice ? '.assist-row' : refining ? '.assist-own' : '.assist-expression'))
  }, [refining, editing, choice])

  return (
    <div className="assist-writing" ref={step}>
      <div className="assist-expression">
        <div className="assist-caption-row">
          <span className="assist-caption text-[12px]">One way to express it</span>
          {choice || refining ? (
            <button type="button" className="assist-link" disabled={busy}
              onClick={() => choice ? setChoice('') : setRefining(false)}>Cancel</button>
          ) : (
            <>
              <button type="button" className="assist-icon" aria-label="Another version" title="Another version"
                disabled={disabled} onClick={() => ask('rewrite', '', text)}><RefreshIcon /></button>
              <button type="button" className="assist-icon" aria-label="Edit" title="Edit" disabled={busy}
                aria-pressed={editing} onClick={() => setEditing(!editing)}><AssistanceIcon name="feather" /></button>
            </>
          )}
        </div>
        {editing && !choice ? (
          <textarea aria-label="Edit wording" rows={3} maxLength={1200} value={text} onChange={event => setText(event.target.value)} />
        ) : <p className="assist-example">{choice || text}</p>}
        {choice ? (
          <div className="assist-row">
            <button type="button" className={primary} onClick={() => transfer(choice, true)}>Add to my draft</button>
            <button type="button" className={chip} onClick={() => transfer(choice, false)}>Replace my draft</button>
          </div>
        ) : refining ? (
          <form className="assist-own" onSubmit={update}>
            <textarea aria-label="What do you want to say?" placeholder="Your own words or how you'd like it changed…"
              rows={2} maxLength={750} value={intent} readOnly={busy} enterKeyHint="done"
              onChange={event => setIntent(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) update(event)
              }} />
            <div className="assist-writing-actions">
              <button type="submit" className={primary} disabled={disabled || !intent.trim()}>Update wording</button>
              <button type="button" className="assist-reword" disabled={busy || !intent.trim()}
                onClick={() => bring(intent)}>Use my own words</button>
            </div>
          </form>
        ) : (
          <>
            <button type="button" className={primary} disabled={disabled} onClick={() => bring(text)}>Bring into chat</button>
            <div className="assist-writing-actions">
              <button type="button" className="assist-reword" disabled={disabled}
                onClick={() => { setEditing(false); setRefining(true) }}>I'd like to say it differently</button>
              {ownWords && (
                <button type="button" className="assist-reword" disabled={busy}
                  onClick={() => bring(ownWords)}>Use my own words</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function IdeaPanel({ idea, ask, dismiss, status, transfer, hasDraft, ownWords, focus, showSource, jump, question, canAsk }) {
  const [intent, setIntent] = useState('')
  const [more, setMore] = useState(false)
  const [asking,setAsking] = useState(false)
  const busy = status === 'loading'
  const guidance = useRef(null)
  const options = useRef(null)
  useLayoutEffect(() => {
    if (more && options.current) revealStep(options.current)
  }, [more])
  useLayoutEffect(() => {
    const panel = guidance.current?.closest('.assistance-panel')
    if (panel && !idea?.wording) panel.scrollTop = 0
  }, [idea])
  return (
    <>
      {busy && <p role="status" className="assist-secondary">Thinking…</p>}
      {status === 'error' && <p role="alert">Ideas are unavailable right now. You can still chat.</p>}
      {status === 'stale' && <p role="status">This chat is still syncing. Try again in a moment.</p>}
      {status === 'empty' && <p className="assist-secondary">{idea ? 'No other idea right now.' : 'No suggestion right now.'}</p>}
      {question && <p role="status" className="assist-reflection">{question}</p>}
      {idea && !asking && !question ? (
        <>
          <div className="assist-body assist-stack app-scrollbar">
            {!idea.standalone && <div className="assist-guidance" ref={guidance}>
              <p className="assist-caption text-[12px]">An opportunity to connect</p>
              {idea.readings?.map(reading=><p key={reading} className="assist-secondary">{reading}</p>)}
              <p className="assist-approach">{idea.approach}</p>
              {idea.reflection && <p className="assist-reflection">{idea.reflection}</p>}
            </div>}
            {idea.wording ? (
              <Wording initial={idea.wording} ask={ask} busy={busy} hasDraft={hasDraft} transfer={transfer} ownWords={ownWords} />
            ) : idea.canWord && (
              <WordingOffer busy={busy} onClick={() => ask('wording')} />
            )}
            {more && idea.actions.length > 0 && (
              <div className="assist-row" ref={options}>
                {idea.actions.map(action => (
                  <button type="button" disabled={busy} className={chip} key={action} onClick={() => ask('different', action)}>{action}</button>
                ))}
              </div>
            )}
          </div>
          <div className="assist-footer">
            <div className="assist-alternatives">
              {!idea.standalone && <button type="button" disabled={busy} className="press-scale" onClick={() => ask('different')}><RefreshIcon />Different approach</button>}
              {canAsk && <button type="button" className="assist-link" disabled={busy} onClick={()=>setAsking(true)}>Ask</button>}
              {idea.actions.length > 0 && (
                <button type="button" aria-expanded={more} aria-label="More approaches" disabled={busy} onClick={() => setMore(!more)}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    <path d="m3 10 5-5 5 5" />
                  </svg>
                </button>
              )}
            </div>
            <button type="button" className="assist-dismiss" onClick={dismiss}>Not this time</button>
          </div>
        </>
      ) : !busy && (
        <form className="assist-stack assist-form" onSubmit={event => {
          event.preventDefault()
          if (intent.trim()) ask('wording', intent.trim())
        }}>
          <textarea aria-label="What do you want to say?" placeholder={asking?'What would you like to understand or express?':'What do you want to say?'} rows={2}
            maxLength={800} value={intent} onChange={event => setIntent(event.target.value)} />
          <WordingOffer submit busy={!intent.trim()} />
          {canAsk && !question && <button type="button" className={chip} disabled={!intent.trim()}
            onClick={()=>ask('guide',intent.trim())}>{focus?'Help me understand':'Explore an idea'}</button>}
          {asking && <button type="button" className="assist-link" onClick={()=>setAsking(false)}>Back</button>}
          {(status === 'error' || status === 'stale') &&
            <button type="button" className="assist-link" onClick={() => ask('guide')}>Try again</button>}
        </form>
      )}
      {showSource && focus && <button className="app-text-secondary text-[12px] truncate text-left" onClick={() => jump(focus.id)}>↗ {focus.text || 'View message'}</button>}
    </>
  )
}
