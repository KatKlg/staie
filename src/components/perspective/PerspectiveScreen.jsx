// MARK: - Perspective is a private surface on the existing atmospheric background.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { privateRequest, reference } from '../../lib/intelligence/perspective'
import { sortByCreatedAt } from '../../lib/sortByCreatedAt'
import { getResolvedTheme } from '../../lib/theme'
import PersonAvatar from '../PersonAvatar'
import ActivitySymbol from '../ActivitySymbol'
import { AssistanceIcon as Glyph } from '../assistance/LivingOrb'
import PrivateControls from './PrivateControls'
import Preview from './Preview'
import { Conversation, MessagePicker, Source } from './Conversation'
import useDialogue from './useDialogue'
import './perspective.css'

function Composer({dialogue,inputRef,history,controls}) {
  const {input,intent,pending,setInput,setIntent,ask,turns}=dialogue
  useLayoutEffect(()=>{
    const node=inputRef.current
    node.style.height='auto'
    node.style.height=node.scrollHeight+'px'
  },[input])
  return <form className="shrink-0" onSubmit={e=>{ e.preventDefault(); ask() }}>
    <div className="flex items-center justify-center flex-wrap gap-2 text-[12px] app-text-secondary">
      <button type="button" className="inline-flex items-center gap-1.5" onClick={controls} disabled={!!pending}>
        <Glyph name="clock"/>History {history?'on':'off'}
      </button>
      {intent!=='ask' && <button type="button" onClick={()=>setIntent('ask')} disabled={!!pending}>
        {intent==='write'?'Find the words':'Correct Staie'} ×
      </button>}
    </div>
    <div className="glass-card rounded-[32px] p-1.5 sm:p-2 flex items-center gap-2">
      <textarea aria-label="Private message to Staie" ref={inputRef} rows={1} maxLength={2000}
        className="min-w-0 flex-1 pl-3.5 py-2 text-[16px] resize-none bg-transparent app-text-primary placeholder:app-text-secondary"
        placeholder={intent==='correct'?'What did Staie miss?':intent==='write'?'What would you like to express?':
          turns.length?'Continue privately…':'Ask Staie privately…'}
        value={input} readOnly={!!pending} onChange={e=>setInput(e.target.value)}
        onKeyDown={e=>{
          if (e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia('(pointer: coarse)').matches) {
            e.preventDefault()
            ask()
          }
        }}/>
      <button aria-label="Ask Staie" disabled={!!pending || !input.trim()}
        className="w-11 h-11 rounded-full app-accent-bg flex items-center justify-center flex-shrink-0 app-shadow-sm">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M22 2L11 13M22 2L15 22 11 13 2 9l20-7z"/>
        </svg>
      </button>
    </div>
  </form>
}

function Session({owner,view,partner,entry,exit,source,notice,message,changeSource,threads,turns,draft}) {
  const dialogue=useDialogue(owner,view,source,draft)
  const [page,setPage]=useState('dialogue')
  const [preview,setPreview]=useState('')
  const [removing,setRemoving]=useState(false)
  const title=useRef(null)
  const inputRef=useRef(null)
  const theme=useBridgeStore(s=>s.theme)
  const done=()=>setPage('dialogue')
  const controls=()=>setPage('controls')
  const allowed=view.effective.own
  const started=!!dialogue.turns.length || !!dialogue.pending
  const reset=()=>{ if (started) dialogue.setInput(''); changeSource(null) }
  const name=threads.find(t=>t.id===source?.threadId)?.name
  useLayoutEffect(()=>{ title.current?.focus({preventScroll:true}) },[page])
  const choose=view.effective.conversation && allowed ? ()=>setPage('picker'):null
  return <div className="perspective mx-auto w-full max-w-[840px] px-4 sm:px-7 pb-4 pt-3 sm:py-6 flex flex-col h-full app-text-primary">
    <header className="flex items-center justify-between mb-2 sm:mb-5">
      <button onClick={exit} className="text-[13px] flex items-center gap-1 dark:app-accent">
        <ActivitySymbol name="previous" className="w-5 h-5"/>{entry.fromChat?'Chat':'Home'}
      </button>
      <img alt="staie" src={import.meta.env.BASE_URL+(getResolvedTheme(theme)==='dark'?'staie-wordmark.png':'staie-wordmark-purple.png')} className="h-7"/>
      <button className="w-14 flex items-center justify-end dark:app-accent" disabled={!!dialogue.pending}
        aria-label="Session settings" aria-expanded={page==='controls'} onClick={page==='controls'?done:controls}>
        <span className="w-11 h-11 flex justify-center items-center rounded-full glass-card">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>
          </svg>
        </span>
      </button>
    </header>
    <div className="flex items-center gap-3 py-2 sm:py-3">
      <PersonAvatar uid={owner.contactUid} name={partner} className="w-10 h-10 text-lg app-surface-tertiary dark:app-accent font-display border app-border-ai"/>
      <div className="flex-1 min-w-0">
        <h1 className="font-display text-[20px] outline-none" tabIndex={-1} ref={title}>Perspective</h1>
        <p className="text-[12px] app-text-secondary truncate">{partner} · {name || 'No chat selected'}</p>
      </div>
      <span className="dark:app-accent flex items-center gap-1.5 text-[12px] font-medium">
        <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>
        </svg>Private
      </span>
    </div>
    <main key={page} aria-label="Private Perspective" className="perspective-content app-scrollbar flex flex-col py-4 px-1 sm:px-3 flex-1 min-h-0 overflow-auto gap-4 text-[14px] sm:text-[15px] leading-relaxed">
      {page==='controls'?<PrivateControls {...{owner,view,partner,done,started}} focus={source?message:null}/>:
        page==='preview'?<Preview {...{owner,partner,exit}} initial={preview} threadId={source?.threadId || entry.threadId}
          checkTarget={dialogue.checkTarget} cancel={done}/>:
        page==='picker'?<MessagePicker {...{owner,partner,threads}} cancel={done}
          messages={sortByCreatedAt(turns.filter(t=>reference(t,view))).reverse()} choose={t=>changeSource(reference(t,view))}/>:
        <>
          {source && <Source {...{owner,partner,message,source}} remove={()=>started?setRemoving(true):reset()}/>}
          {removing && <div role="alert">Removing the message clears this private session.
            <button onClick={reset} className="assist-link">Start fresh</button>
            <button onClick={()=>setRemoving(false)} className="assist-link">Cancel</button>
          </div>}
          <Conversation {...{dialogue,partner,source,controls,choose,reset,allowed,notice}}
            focusInput={()=>allowed?inputRef.current?.focus():controls()}
            preview={text=>{setPreview(text);setPage('preview')}}/>
        </>}
    </main>
    {page==='dialogue' && allowed && <Composer {...{dialogue,inputRef,controls}} history={view.effective.history}/>}
  </div>
}

// Revalidate on every render. Replacing a source or changing grants ends the
// dependent conversation before any earlier response can reach this screen.
export default function PerspectiveScreen(props) {
  const {entry,view}=props
  const threads=useBridgeStore(s=>s.threads)
  const turns=useBridgeStore(s=>s.turns)
  const access=JSON.stringify([view.scopeRevision,view.memoryRevision])
  const [selection,setSelection]=useState({ref:entry.source,unavailable:entry.unavailable,revision:0,access})
  const [resolved,setResolved]=useState(null)
  const [draft,setDraft]=useState(null)
  const input=draft?.access===access?draft.text:''
  const ref=selection.ref
  const message=ref && turns.find(t=>String(t.id)===ref.messageId && t.threadId===ref.threadId)
  const valid=reference(message,view)
  const eligible=ref && valid?.revision===ref.revision && view.effective.own && threads.some(t=>t.id===ref.threadId)
  const check=eligible && JSON.stringify([access,selection.revision])
  useEffect(()=>{
    if (!check) return
    let cancelled=false
    const {threadId,messageId,revision}=ref
    privateRequest(props.owner,view,'resolve',{source:{threadId,messageId,revision}})
      .then(result=>{ if (!cancelled) setResolved({check,valid:result.valid}) })
      .catch(()=>{ if (!cancelled) setResolved({check,valid:false}) })
    return ()=>{ cancelled=true }
  },[check,ref])
  if (check && resolved?.check!==check) return <div className="m-auto text-center">
    <p role="status">Checking selected message…</p>
    <button className="assist-chip mt-3 min-h-[44px]" onClick={props.exit}>Back</button>
  </div>
  // Once private preferences change, earlier guidance is no longer a valid source.
  const source=check && resolved?.valid ? selection.access===access?ref:valid : null
  const notice=selection.unavailable || ref && !source?'This chat reference is unavailable. You can start with your own words.':''
  const changeSource=ref=>setSelection({ref,revision:selection.revision+1,access})
  const key=JSON.stringify([access,selection.revision,source?.messageId])
  return <Session key={key} draft={{input,setInput:text=>setDraft({access,text})}} {...props} {...{source,message,notice,changeSource,threads,turns}}/>
}
