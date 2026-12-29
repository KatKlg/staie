// MARK: - Contact-specific learning controls
import { useState } from 'react'
import { knowledgeAction } from '../../lib/intelligence/knowledge'

function MemoryList({owner,settings,visibility,partner}) {
  const [page,setPage]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  const [editing,setEditing]=useState(null)
  const [value,setValue]=useState('')
  const shared=visibility==='shared'
  async function run(action,claim,extra={}) {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      if (action!=='review') {
        await knowledgeAction(owner,settings,visibility,action,{
          ...(claim && {claimId:claim.id,expected:claim.version}),...extra})
        setEditing(null)
        setValue('')
      }
      const result=await knowledgeAction(owner,settings,visibility,'review',action==='review'?extra:{})
      setPage(result)
    } catch { setPage(null); setError(true) }
    finally { setBusy(false) }
  }
  function editor(claim) {
    return <>
      <label>{claim?'Correction':shared?'Share a preference with '+partner:'Private preference for this chat'}
        <textarea maxLength={220} rows={2} value={value} onChange={event=>setValue(event.target.value)} />
      </label>
      <button type="button" className="assist-chip" disabled={busy || !value.trim()}
        onClick={()=>run(claim?'correct':'declare',claim,{value,...(!claim && {topic:'communication',predicate:'communication'})})}>
        {shared?'Save for both of us':'Save privately'}
      </button>
      <button type="button" className="assist-link" onClick={()=>setEditing(null)}>Cancel</button>
    </>
  }
  return <div className="assist-stack">
    <button type="button" className="assist-chip" disabled={busy} aria-expanded={!!page}
      onClick={()=>page?setPage(null):run('review')}>
      {page?'Close':'Review'} {shared?'shared':'private'} memory
    </button>
    {busy && <p role="status">Checking memory…</p>}
    {error && <p role="alert">Memory changed or is unavailable. Try again.</p>}
    {page && <>
      <p className="assist-secondary">{shared?'You both can review these entries.':'Only you can review these entries.'} Removing a memory leaves the original conversation intact.</p>
      {!page.claims.length && <p>No saved entries on this page.</p>}
      {page.claims.map(claim=>{
        const mine=claim.subject==='author'
        const canRemove=mine || claim.speaker==='author'
        const canConfirm=mine || (claim.domain==='K02' && claim.confirmedBy.includes('contact'))
        return <div key={claim.id} className="assist-stack">
          <span className="assist-secondary">{claim.speaker==='author'?'You':partner} · {claim.activity && claim.activity+' · '}{claim.authority.replaceAll('-',' ')} · {claim.status}
            {claim.confirmedBy.length>0 && ' · confirmed by '+claim.confirmedBy.map(w=>w==='author'?'you':partner).join(' and ')}</span>
          <p>{claim.value}</p>
          {editing===claim.id ? editor(claim) : <div className="flex flex-wrap gap-1">
            {mine && <button type="button" className="assist-chip" onClick={()=>{setEditing(claim.id);setValue(claim.value)}}>Correct</button>}
            {canConfirm && claim.status!=='disputed' && !claim.confirmedBy.includes('author') &&
              <button type="button" className="assist-chip" onClick={()=>run('confirm',claim)}>Confirm</button>}
            {canRemove && claim.status!=='disputed' && <button type="button" className="assist-chip" onClick={()=>run('contest',claim)}>Dispute</button>}
            {canRemove && <button type="button" className="assist-chip" onClick={()=>run('delete',claim)}>Remove memory</button>}
          </div>}
        </div>
      })}
      {page.cursor && <button type="button" className="assist-chip" onClick={()=>run('review',null,{cursor:page.cursor})}>Older entries</button>}
      {editing==='new' ? editor(null) : <button type="button" className="assist-chip" onClick={()=>{setEditing('new');setValue('')}}>Add a preference</button>}
    </>}
  </div>
}

export default function KnowledgeSettings({owner,settings,partner,values,change}) {
  return <fieldset className="assist-stack">
    <legend className="font-display">Learning with {partner}</legend>
    {[
      ['learning','Remember my private preferences for this chat','private'],
      ['sharedLearning','Learn from new shared messages and revealed answers','shared'],
    ].map(([key,label,visibility])=><div key={key} className="assist-stack">
      <label className="assist-option">
        <input type="checkbox" checked={!!values.choices[key]}
          onChange={e=>change({choices:{...values.choices,[key]:e.target.checked}})} />
        {label}
      </label>
      <p className="assist-secondary">{visibility==='private'
        ? 'Only preferences you save here are added to private memory. Drafts stay out of memory.'
        : 'When you both agree, AI can remember what you share and which ideas appeared. With activities enabled this includes revealed game answers and shared contributions, subject to your confirmation. Shared entries can guide suggestions for either person.'}</p>
      {settings.effective[key] && values.choices[key] &&
        <MemoryList key={settings.memoryRevision} {...{owner,settings,partner,visibility}} />}
    </div>)}
    <p className="assist-secondary">Turning off learning and saving removes that memory for this chat. You can still chat and play.</p>
  </fieldset>
}
