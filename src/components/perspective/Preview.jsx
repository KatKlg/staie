// MARK: - The preview is a separate editable artifact, never a transcript export.
import { useLayoutEffect, useRef, useState } from 'react'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { appendAssistedDraft, chatKey } from '../../hooks/useChatSession'
import { AssistanceIcon } from '../assistance/LivingOrb'

export default function Preview({owner,partner,initial,threadId,checkTarget,exit,cancel}) {
  const threads=useBridgeStore(s=>s.threads)
  const spaces=useBridgeStore(s=>s.spaces)
  const [destination,setDestination]=useState(threadId || '')
  const target=threads.find(t=>t.id===destination)
  const hasDraft=useBridgeStore(s=>target && !!s.chatDrafts[chatKey(owner,target.spaceId,target.id)])
  const [text,setText]=useState(initial)
  const [editing,setEditing]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)

  const active=useRef(false)
  useLayoutEffect(()=>{ active.current=true; return ()=>{ active.current=false } },[])
  async function confirm() {
    setBusy(true)
    try {
      const {spaceId}=await checkTarget(destination)
      if (!active.current) return
      const store=useBridgeStore.getState()
      if (store.currentUserId!==owner.uid || !store.participants.some(p=>p.id===owner.contactUid)
        || !store.threads.some(t=>t.id===destination && t.spaceId===spaceId && t.name===target.name)
        || spaceId!==target.spaceId) throw new Error('Destination changed')
      appendAssistedDraft(owner,target,text)
      exit()
      if (store.activeSpace!==spaceId) store.setSpace(spaceId)
      store.setView('talk')
      store.selectThread(destination)
    } catch { setError(true); setBusy(false) }
  }

  return <section className="my-auto glass-card-strong p-4 sm:p-6 rounded-[var(--radius)] assist-stack">
    <h2 className="font-display text-lg flex items-center gap-2"><AssistanceIcon name="feather"/>Preview for chat</h2>
    <label className="assist-secondary flex flex-wrap items-center gap-2">{partner} ·
      <select aria-label="Destination thread" className="assist-chip app-surface-secondary min-h-[44px] max-w-full" value={destination}
        disabled={busy} onChange={e=>setDestination(e.target.value)}>
        <option value="">Choose a thread</option>
        {threads.map(t=><option key={t.id} value={t.id}>{spaces.find(s=>s.id===t.spaceId)?.name} · {t.name}</option>)}
      </select>
    </label>
    {editing?<div className="assist-writing">
      <textarea aria-label="Edit preview" rows={4} maxLength={3000} value={text} onChange={e=>setText(e.target.value)}/>
    </div>:<p className="app-bubble-own rounded-[var(--radius)] rounded-br-md px-4 py-3 whitespace-pre-wrap">{text}</p>}
    <p>Only this text goes into your draft. You decide when to send it.</p>
    {hasDraft && <p className="assist-secondary">Your existing draft will stay above it.</p>}
    {error && <p role="alert">This destination or session changed. Your draft is unchanged.</p>}
    <button className="app-accent-bg rounded-full font-semibold" disabled={busy || !text.trim() || !target}
      onClick={editing?()=>setEditing(false):confirm}>{editing?'Review changes':'Add to my draft'}</button>
    <div className="flex items-center justify-between">
      {!editing && <button className="assist-link" disabled={busy} onClick={()=>setEditing(true)}>Edit</button>}
      <button className="assist-link" onClick={cancel}>Keep private</button>
    </div>
  </section>
}
