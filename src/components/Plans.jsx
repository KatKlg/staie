import { useEffect, useRef, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { watchPlans, planAction, saveOptions } from '../lib/intelligence/initiative'

const chip='glass-card rounded-full px-3 py-2 text-[13px] app-text-primary press-scale disabled:opacity-50'
const field='w-full min-w-0 app-surface-secondary rounded-xl p-2 app-text-primary'
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone
const dateLabel=time=>time?.at ? new Date(time.at).toLocaleString() : time?.expression
const targetOf=p=>({planId:p.id,expected:p.revision})
function wall(at) {
  if (!at) return ''
  const date=new Date(at)
  return new Date(at-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}

function Editor({draft,run,busy,close}) {
  const {plan,personal,parent}=draft
  const [terms,setTerms]=useState(draft.text||plan?.terms||parent?.terms||'')
  const [date,setDate]=useState(wall(plan?.timing?.at))
  const [end,setEnd]=useState(wall(plan?.timing?.end))
  const [when,setWhen]=useState(plan?.timing?.expression||'')
  const [volunteer,setVolunteer]=useState(!!plan?.volunteered)
  async function submit(event) {
    event.preventDefault()
    const timing=date?{at:Date.parse(date),expression:date,zone:zone(),...(end && {end:Date.parse(end)})}
      :when.trim()?{expression:when.trim()}:null
    if (await run(plan?'revise':personal?'remind':'invite',{terms,timing,volunteer,
      ...(parent && {parent:{id:parent.id,revision:parent.revision}}),...(plan && targetOf(plan))})) close()
  }
  return <form className="space-y-2" onSubmit={submit}>
    <label className="block">{personal?'Private reminder':'Invitation for both of us'}
      <textarea className={field} required maxLength={400} rows={2} value={terms} onChange={e=>setTerms(e.target.value)}/>
    </label>
    <label className="block">When · {zone()}
      <input className={field} type="datetime-local" value={date} required={personal} onChange={e=>setDate(e.target.value)}/>
    </label>
    {date ? <label className="block">End of window (optional)
      <input className={field} type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/>
    </label> : !personal && <label className="block">Rough timing (optional)
      <input className={field} maxLength={120} value={when} onChange={e=>setWhen(e.target.value)}/>
    </label>}
    {!personal && <label className="block"><input type="checkbox" checked={volunteer}
      onChange={e=>setVolunteer(e.target.checked)}/> I’ll take the lead</label>}
    <div className="flex flex-wrap gap-2">
      <button className={chip} disabled={busy || !terms.trim()}>{personal?'Save reminder':plan?'Propose changes':'Send invitation'}</button>
      <button className={chip} type="button" onClick={close}>Cancel</button>
    </div>
  </form>
}

function Options({data,save,busy,partner}) {
  const [choices,setChoices]=useState(data.view.choices)
  const [timing,setTiming]=useState(data.settings||{start:null,end:null,role:'open',space:false,zone:zone()})
  return <details>
    <summary className="cursor-pointer">Ideas and quiet hours</summary>
    <div className="space-y-3 py-3">
      <p className="app-text-secondary">With both people’s permission, Staie can use shared plans, enabled activities,
        authorized memories and new messages with automatic chat assistance to look for future moments.
        Each person chooses whether to receive private ideas. Private reminders work independently.</p>
      {Object.entries({initiative:'Allow shared planning with '+partner,receiveInitiative:'Offer me private ideas',
        notifications:'Generic notifications on this device for ideas and reminders'}).map(([key,label])=>
        <label key={key} className="block"><input type="checkbox" checked={!!choices[key]}
          onChange={e=>setChoices({...choices,[key]:e.target.checked})}/> {label}</label>)}
      <label className="block">My preferred role
        <select className={field} value={timing.role} onChange={e=>setTiming({...timing,role:e.target.value})}>
          <option value="open">Either role</option><option value="initiate">I like initiating</option>
          <option value="participate">Let me participate without prompts to organize</option>
        </select>
      </label>
      <label className="block"><input type="checkbox" checked={timing.space}
        onChange={e=>setTiming({...timing,space:e.target.checked})}/> Give me space · pause shared initiative</label>
      <p>Quiet hours · {zone()}</p>
      <div className="grid grid-cols-2 gap-2">
        {['start','end'].map(key=><label key={key}>{key==='start'?'From':'Until'}
          <input className={field} type="time" value={timing[key]||''}
            onChange={e=>setTiming({...timing,[key]:e.target.value||null})}/></label>)}
      </div>
      <button className={chip} disabled={busy || !!timing.start!==!!timing.end}
        onClick={()=>save({initiative:choices.initiative,receiveInitiative:choices.receiveInitiative,
          notifications:choices.notifications},{...timing,zone:zone()})}>Save choices</button>
    </div>
  </details>
}

function PrivateOffer({offer,run,edit,instance,busy}) {
  const node=useRef(null)
  const [content,setContent]=useState(null)
  const [ready,setReady]=useState(false)
  const sent=useRef(false)
  const answer=action=>run(action,{instance,reference:offer.reference})
  useEffect(()=>{
    const observer=new IntersectionObserver(async ([entry])=>{
      if (!entry.isIntersecting || sent.current || document.hidden) return
      sent.current=true
      const result=await answer('reveal')
      if (result && !document.hidden) setContent(result)
    })
    observer.observe(node.current)
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{
    if (!content) return
    const observer=new IntersectionObserver(async ([entry])=>{
      if (!entry.isIntersecting || document.hidden) return
      observer.disconnect()
      if (await answer('presented')) setReady(true)
      else setContent(null)
    })
    observer.observe(node.current)
    return ()=>observer.disconnect()
  },[content])
  return <div ref={node} className="space-y-2" data-activity-target={offer.reference}>
    <p className="app-accent font-display">{offer.personal?'Your private reminder':'Private idea from Staie'}</p>
    {content && <><p className="app-text-primary">{content.idea}</p>
    {!offer.personal && <p className="app-text-secondary">{content.role} · {content.alternative}</p>}
    <div className="flex flex-wrap gap-2">
      {!offer.personal && <button className={chip} disabled={!ready || busy} onClick={async()=>{
        if (await answer('accepted')) edit({text:content.idea})
      }}>Draft an invitation</button>}
      {offer.until>Date.now()+3600000 && <button className={chip} disabled={!ready || busy}
        onClick={()=>answer('deferred')}>In an hour</button>}
      <button className={chip} disabled={!ready || busy} onClick={()=>answer('declinedOffer')}>Dismiss</button>
    </div></>}
  </div>
}

export default function Plans({uid,contactUid,partner,target}) {
  const [open,setOpen]=useState(!!target)
  const [data,setData]=useState(null)
  const [draft,setDraft]=useState(null)
  const [busy,setBusy]=useState(false)
  const [note,setNote]=useState('')
  const [instance]=useState(()=>crypto.randomUUID())
  const revision=useRef(0)
  const visited=useRef()
  const owner={uid,contactUid,generation:data?.view.generation}
  useEffect(()=>{ if (target) setOpen(true) },[target])
  async function refresh(generation) {
    const turn=++revision.current
    try {
      const next=await planAction({uid,contactUid,generation},'list')
      if (turn===revision.current) setData(next)
    } catch { if (turn===revision.current) setData(null) }
  }
  useEffect(()=>{
    let current
    function update(view) {
      current=view
      revision.current++
      if (!view || document.hidden || !navigator.onLine) { setData(null); setDraft(null); return }
      refresh(view.generation)
      if (visited.current!==view.scopeRevision && view.effective.initiative && view.effective.receiveInitiative) {
        visited.current=view.scopeRevision
        planAction({uid,contactUid,generation:view.generation},'visit').catch(()=>{})
      }
    }
    const resume=()=>update(current)
    const stop=watchPlans({uid,contactUid},update)
    window.addEventListener('offline',resume)
    window.addEventListener('online',resume)
    document.addEventListener('visibilitychange',resume)
    return ()=>{
      revision.current++
      stop()
      window.removeEventListener('offline',resume)
      window.removeEventListener('online',resume)
      document.removeEventListener('visibilitychange',resume)
    }
  },[uid,contactUid])
  useEffect(()=>{
    if (!data?.offer) return
    const timer=setTimeout(()=>{
      setData(previous=>previous && {...previous,offer:null})
      refresh(owner.generation)
    },Math.max(1000,data.offer.until-Date.now()))
    return ()=>clearTimeout(timer)
  },[data?.offer?.until])
  async function run(action,fields) {
    setBusy(true)
    setNote('')
    try {
      if (action==='reveal') return await planAction(owner,action,fields)
      if (action==='save') {
        const bound=await saveOptions(owner,data.view,fields.choices,fields.timing)
        setNote(bound?'Choices saved.':'Choices saved. Device notifications are unavailable.')
      } else await planAction(owner,action,fields)
      if (action!=='presented') await refresh(owner.generation)
      return true
    } catch {
      setNote('This changed or is unavailable. Check your plans and timing.')
      await refresh(owner.generation)
    } finally {setBusy(false)}
  }
  if (!data) return null
  return <section className="space-y-3 text-sm app-text-primary" data-activity-section="plans"
    data-activity-section-visible={open?'':undefined}>
    <div className="text-center"><button className={chip} aria-expanded={open} onClick={()=>setOpen(!open)}>
      Plans{data.offer?' · '+(data.offer.personal?'Reminder':'Private idea'):data.plans.length?' · '+data.plans.length:''}
    </button></div>
    {open && <div className="glass-card rounded-[var(--radius-lg)] p-4 space-y-4">
      {note && <p role="status">{note}</p>}
      {data.offer && <PrivateOffer key={data.offer.reference} offer={data.offer} run={run}
        busy={busy} instance={instance} edit={setDraft}/>}
      {data.intents.map(intent=><div key={intent.turnId} className="space-y-1">
        <p>From chat · {intent.kind==='personal'?'Possible reminder':'Possible plan'} · {intent.expression||'Timing open'}</p>
        <button className={chip} onClick={()=>useBridgeStore.getState().jumpToTurn(intent.turnId)}>Review message</button>
        {intent.kind==='personal' && <button className={chip} onClick={()=>setDraft({personal:true})}>Set a time</button>}
      </div>)}
      {data.plans.map(p=><div key={p.id} className="space-y-2">
        <p className="app-text-meta">{p.private?'Only you':p.status==='pending'?(p.agreed?'Invitation sent':partner+' invited you'):'Agreed together'}
          {p.timing && ' · '+dateLabel(p.timing)}{p.timing?.end && ' – '+new Date(p.timing.end).toLocaleString()}
          {p.ended && ' · Outcome unknown'}</p>
        <p className="break-words">{p.terms}</p>
        <div className="flex flex-wrap gap-2">
          {p.status==='pending' && !p.agreed && <>
            <button disabled={busy} className={chip} onClick={()=>run('accept',targetOf(p))}>Accept</button>
            <button disabled={busy} className={chip} onClick={()=>run('declined',targetOf(p))}>Decline</button>
          </>}
          {p.status==='active' && <>
            <button disabled={busy} className={chip} onClick={()=>run('completed',targetOf(p))}>Done</button>
            {!p.private && <button className={chip} onClick={()=>setDraft({parent:p,personal:true})}>Remind me</button>}
          </>}
          <button className={chip} onClick={()=>setDraft({plan:p,personal:p.private})}>{p.private?'Edit':'Propose changes'}</button>
          {(p.status==='active' || p.agreed) && <button disabled={busy} className={chip}
            onClick={()=>run('cancelled',targetOf(p))}>{p.private?'Remove':'Cancel plan'}</button>}
        </div>
      </div>)}
      {draft?<Editor key={draft.plan?.id||draft.parent?.id||String(draft.personal)} draft={draft}
        run={run} close={()=>setDraft(null)} busy={busy}/>:<div className="flex flex-wrap gap-2">
        <button className={chip} onClick={()=>setDraft({})}>Invite to a plan</button>
        <button className={chip} onClick={()=>setDraft({personal:true})}>Private reminder</button>
      </div>}
      <Options key={data.view.scopeRevision} data={data} busy={busy} partner={partner}
        save={(choices,timing)=>run('save',{choices,timing})}/>
    </div>}
  </section>
}
