// MARK: - History, notes and deliberate private memory have independent lifetimes.
import { useEffect, useState } from 'react'
import AssistanceSettings from '../assistance/AssistanceSettings'
import { watchAssistance, saveAssistance } from '../../lib/communicationAssistance'
import { MemoryList } from '../assistance/KnowledgeSettings'
import { changePrivateChoices, privateRequest } from '../../lib/intelligence/perspective'

function Journal({owner,view}) {
  const [page,setPage]=useState(null)
  const [note,setNote]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  async function run(action,fields={}) {
    setBusy(true)
    setError(false)
    try {
      if (action!=='review') {
        await privateRequest(owner,view,action,fields)
        if (action==='saveNote') setNote('')
      }
      setPage(await privateRequest(owner,view,'review',action==='review'?fields:{}))
    } catch { setError(true); setPage(null) }
    finally { setBusy(false) }
  }
  return <section className="assist-stack">
    <h3 className="font-display text-lg">Private notes and history</h3>
    <p className="assist-secondary">These stay yours. Staie won’t use saved history or notes as memory.</p>
    <label>New private note
      <textarea maxLength={3000} rows={2} value={note} onChange={e=>setNote(e.target.value)}/>
    </label>
    <div className="assist-row">
      <button className="assist-chip" disabled={busy || !note.trim()} onClick={()=>run('saveNote',{entryId:crypto.randomUUID(),note})}>Save note</button>
      <button className="assist-link" disabled={busy} onClick={()=>page?setPage(null):run('review')}>
        {page?'Close archive':'Review saved items'}
      </button>
    </div>
    {busy && <p role="status">Checking your archive…</p>}
    {error && <p role="alert">Couldn’t update your archive. Try again.</p>}
    {page && !page.entries.length && <p>No saved items yet.</p>}
    {page?.entries.map(item=><article key={item.id} className="glass-card rounded-[var(--radius)] p-4">
      <p className="assist-secondary">{item.kind==='note'?'Private note':'Perspective'} · {new Date(item.at).toLocaleString()}</p>
      {item.note?<p className="whitespace-pre-wrap">{item.note}</p>:<>
        <p className="whitespace-pre-wrap my-2"><strong>You </strong>{item.question}</p>
        <p className="whitespace-pre-wrap"><strong>Staie </strong>{item.answer}</p>
      </>}
      <button disabled={busy} className="assist-link" onClick={()=>run('delete',{entryId:item.id})}>Delete {item.kind==='note'?'note':'exchange'}</button>
    </article>)}
    {page?.cursor && <button className="assist-chip" disabled={busy} onClick={()=>run('review',{cursor:page.cursor})}>Older items</button>}
  </section>
}

// The existing controls own exports, shared memory and per-message corrections.
// Never populate any of their fields from a private exchange.
function ChatControls({owner,partner,focus,done}) {
  const [settings,setSettings]=useState(null)
  const [error,setError]=useState(false)
  const {uid,contactUid,version}=owner
  useEffect(()=>watchAssistance({uid,contactUid,version},setSettings,()=>setError(true)),[uid,contactUid,version])
  async function save(values) {
    await saveAssistance(owner,values)
    done()
  }
  return <>
    <button className="assist-link" onClick={done}>Back to Perspective</button>
    <h2 className="font-display text-xl">Chat preferences with {partner}</h2>
    {error?<p role="alert">Preferences are unavailable.</p>:settings?
      <AssistanceSettings {...{owner,partner,settings,save,focus}}/>:<p role="status">Checking preferences…</p>}
  </>
}

export default function PrivateControls({owner,view,partner,done,started,focus}) {
  const [chat,setChat]=useState(false)
  const [changes,setChanges]=useState({})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  const fields=[
    ['own','Ask Staie privately','AI processes what you submit and recent turns in this session. This also allows help with your own words in Chat. Your chat draft stays out of Perspective.'],
    ['conversation','Allow selected chat context','With both people’s permission, AI can consider shared messages and authorized preferences. This also applies to requested Chat help.'],
    ['history','Save Perspective history','Save new questions and answers for this contact until you delete them or unlink. Turning this off stops future saves.'],
    ...(view.knowledge?[['learning','Use private memory','Only preferences you deliberately save here or in Chat. Turning this off removes private memory for this contact.']]:[]),
  ]
  const choices={...view.choices,...changes}
  async function save() {
    setBusy(true)
    try { await changePrivateChoices(owner,view,changes); done() }
    catch { setError(true); setBusy(false) }
  }
  if (chat) return <ChatControls {...{owner,partner,focus,done}}/>
  return <div className="assist-form flex flex-col gap-5">
    <div>
      <h2 className="font-display text-xl">Private with Staie</h2>
      <p className="assist-secondary">For your conversations with {partner}. Your private dialogue stays out of shared suggestions.</p>
    </div>
    {fields.map(([id,label,info])=><div key={id}>
      <label className="assist-option min-h-[44px] font-semibold">
        <input type="checkbox" checked={!!choices[id]} disabled={busy}
          onChange={e=>setChanges({...changes,[id]:e.target.checked})}/>{label}
      </label>
      <p className="assist-secondary">{info}</p>
    </div>)}
    {started && <p className="assist-secondary">Changing access or memory starts a fresh session.</p>}
    <div className="assist-row">
      <button disabled={busy || !Object.keys(changes).length} className="app-accent-bg assist-primary" onClick={save}>Save choices</button>
      <button className="assist-link" onClick={done}>Back to Perspective</button>
    </div>
    {error && <p role="alert">Couldn’t save your choices. Check your connection.</p>}
    {view.knowledge && view.effective.learning && choices.learning &&
      <MemoryList key={view.memoryRevision} owner={owner} settings={view} partner={partner} visibility="private" />}
    <button className="assist-chip" disabled={busy || !!Object.keys(changes).length} onClick={()=>setChat(true)}>
      Chat preferences, corrections and shared memory
    </button>
    <Journal owner={owner} view={view}/>
  </div>
}
