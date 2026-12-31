// MARK: - One continuous Astral Nebula canvas follows the latest private exchange.
import { Fragment, useLayoutEffect, useRef } from 'react'
import LivingOrb, { AssistanceIcon as Glyph } from '../assistance/LivingOrb'

const presence={semanticId:'understand',label:'Focus private message',colour:'violet',icon:'sparkle'}
const bubble='self-end max-w-[90%] sm:max-w-[74%] app-bubble-own rounded-[var(--radius)] rounded-br-md px-4 py-3 whitespace-pre-wrap'

export function Source({owner,partner,message,source,remove}) {
  return <section className="app-surface-secondary rounded-[var(--radius-sm)] py-2.5 pl-3 pr-2 flex items-center gap-2">
    <div className="flex-1 min-w-0 border-l-2 border-[var(--ai-accent)] pl-3 text-[13px]">
      <p className="font-semibold">{message.user===owner.uid?'You':partner} · Selected message</p>
      <p className="max-h-24 overflow-auto whitespace-pre-wrap">{message.text}</p>
      {source.guidance && <p className="mt-2">Private guidance · {source.guidance}</p>}
    </div>
    <button className="w-11 text-lg" aria-label="Remove selected message" onClick={remove}>×</button>
  </section>
}

export function MessagePicker({messages,partner,owner,threads,choose,cancel}) {
  return <section className="assist-stack">
    <div className="flex justify-between items-center">
      <h2 className="font-display text-xl">Choose a message</h2>
      <button className="assist-link" onClick={cancel}>Cancel</button>
    </div>
    <p className="assist-secondary">Staie will use the selected message and nearby context from that thread.</p>
    {!messages.length && <p>No eligible messages are available.</p>}
    {messages.map(m=><button key={m.id} onClick={()=>choose(m)}
      className="p-3 text-left glass-card rounded-[var(--radius-sm)]">
      <span className="assist-secondary block">{m.user===owner.uid?'You':partner} · {threads.find(t=>t.id===m.threadId)?.name}</span>
      <span className="line-clamp-3">{m.text}</span>
    </button>)}
  </section>
}

export function Conversation({dialogue,partner,focusInput,choose,source,controls,preview,reset,allowed,notice}) {
  const {pending,turns,error,setIntent}=dialogue
  const started=!!pending || turns.length>0
  const previous=pending?turns:turns.slice(0,-1)
  const latest=pending || turns.at(-1)
  const orb=useRef(null)
  const last=useRef(null)
  const origin=useRef(null)

  // Measure the actual start and end positions, including any keyboard resize.
  // Only the container moves. The renderer keeps its own timing and dust.
  useLayoutEffect(()=>{
    const node=orb.current
    if (!started) {
      const measure=()=>{ origin.current=node.getBoundingClientRect() }
      measure()
      const observer=new ResizeObserver(measure)
      observer.observe(node.parentElement)
      return ()=>observer.disconnect()
    }
    const start=origin.current
    if (!start) return
    const end=node.getBoundingClientRect()
    node.animate([{transform:'translate('+(start.left-end.left)+'px,'+(start.top-end.top)+'px) scale(var(--welcome-scale))'},
      {transform:'translate(0,0) scale(1)'}],{duration:760,easing:'cubic-bezier(.22,.74,.24,1)'})
    origin.current=null
  },[started])
  useLayoutEffect(()=>{
    if (latest) last.current?.scrollIntoView({block:'nearest'})
  },[latest])

  function prompt(intent) {
    setIntent(intent)
    focusInput()
  }
  return <>
    {previous.map((t,i)=><Fragment key={i}>
      <p className={bubble}>{t.question}</p>
      <div className="sm:pl-16 whitespace-pre-wrap">
        <p className="font-display app-accent">Staie</p>
        <p>{t.answer}</p>
        {t.wording && <p className="mt-2">{t.wording}</p>}
      </div>
    </Fragment>)}
    {latest && <p className={bubble}>{latest.question}</p>}
    <div ref={last} className={started?'flex items-start gap-2 py-2':'my-auto flex flex-col items-center text-center gap-4 py-6'}>
      <div ref={orb} className={'perspective-orb shrink-0 '+(started?'':'perspective-welcome')}>
        <LivingOrb idea={presence} expanded onClick={focusInput}/>
      </div>
      {!started?<div className="flex flex-col items-center gap-4">
        <h2 className="font-display text-2xl leading-tight">What’s on your mind?</h2>
        <p className="max-w-[290px] app-text-secondary">{source?'Talk through this moment or follow a thought of your own.':
          choose?'Start with your own thoughts or bring in a message you shared with '+partner+'.':'Take a moment to think things through with Staie.'}</p>
        {notice && <p className="assist-secondary" role="status">{notice}</p>}
        {choose && !source && <button className="glass-card rounded-full px-5 flex items-center gap-2 text-[13px]" onClick={choose}>
          <Glyph name="message"/>Choose a message</button>}
      </div>:<div className="min-w-0 flex-1 pt-2">
        <div aria-live="polite">
          {pending?<p role="status" className="app-text-secondary">Thinking…</p>:<>
            <p className="whitespace-pre-wrap">{latest.answer}</p>
            {latest.regenerate && <p>The temporary wording was lost in transit. You can ask again.</p>}
            {latest.wording && <p className="glass-card rounded-[var(--radius)] p-3 my-3 whitespace-pre-wrap">{latest.wording}</p>}
          </>}
        </div>
        {!pending && <div className="assist-row mt-3 text-[13px]">
          {latest.memory?<button className="assist-chip" onClick={controls}>Review private memory</button>:
            latest.wording?<button className="assist-chip" onClick={()=>preview(latest.wording)}>Preview for chat</button>:
            latest.canWord && <button className="assist-chip" onClick={()=>prompt('write')}>Help me find the words</button>}
          <button className="assist-link" onClick={()=>prompt('correct')}>That’s not quite it</button>
        </div>}
      </div>}
    </div>
    {!allowed && <button className="assist-chip mx-auto" onClick={controls}>Review private access</button>}
    {error && <div role="alert">{error}<button onClick={reset} className="assist-link">Start fresh</button></div>}
  </>
}
