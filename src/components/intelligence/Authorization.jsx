import { useLayoutEffect, useState, useRef } from 'react'
import { Capacitor } from '@capacitor/core'
import OrbField from '../OrbField'
import { AssistanceIcon as Icon } from '../assistance/LivingOrb'
import { MemoryList } from '../assistance/KnowledgeSettings'
import { core, extras, proposal } from './choices'
import { updateChoices } from '../../lib/communicationAssistance'
import { bindDevice } from '../../lib/intelligence/initiative'
import './authorization.css'

function requestDevice(uid) {
  if (Capacitor.getPlatform()==='android') {
    return import('../../lib/pushNotifications').then(async m=>{
      if(!await m.initiativeToken(uid))await m.setupPushNotifications(uid,true)
      await import('../../lib/reminders').then(reminders=>reminders.refreshReminders())
    })
  }
  if(import.meta.env.BASE_URL!=='/app/' || !('Notification' in window))return Promise.resolve(false)
  const permission=Notification.permission==='default'?Notification.requestPermission():Promise.resolve(Notification.permission)
  return permission.then(async result=>{
    if(result!=='granted')return false
    const {enableWebPush}=await import('../../lib/webPush')
    await enableWebPush(uid)
    return true
  })
}

export default function Authorization({owner,partner,settings,close}){
  const first=!settings.reviewed
  const [page,show]=useState(first?'intro':'choices')
  const [checked,ack]=useState(false)
  const [draft,set]=useState(settings.choices)
  const [busy,lock]=useState(false)
  const [error,warn]=useState('')
  const frame=useRef(null)
  useLayoutEffect(()=>{
    const dialog=frame.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  useLayoutEffect(()=>{
    frame.current.scrollTop=0
    frame.current.querySelector('h1')?.focus()
  },[page])
  async function submit(action,choices){
    if(busy || (action==='full' && !checked))return
    if(!first && (settings.choices.learning && !choices.learning ||
      settings.choices.sharedLearning && !choices.sharedLearning) && page!=='confirm'){
      set(choices)
      show('confirm')
      return
    }
    lock(true)
    warn('')
    try {
      const notify=action==='device' ||
        (action==='settings' && choices.notifications && !settings.choices.notifications)
      const device=notify?requestDevice(owner.uid).catch(()=>false):null
      if(action!=='device')await updateChoices(owner,settings,choices,action)
      if(notify){
        const ready=await device
        if(ready===false || !await bindDevice({...owner,generation:settings.generation}).catch(()=>false)){
          close('Saved. Notifications are unavailable on this device.')
          return
        }
      }
      close()
    } catch(error) {
      console.error('Failed to save intelligence choices',error)
      const code=typeof error?.code==='string'?` (${error.code})`:''
      warn(code
        ?`Couldn’t save your choices${code}. Please try again.`
        :'Couldn’t save your choices. Check the browser console for details.')
    }
    finally {lock(false)}
  }
  const header=(title,text)=><><h1 tabIndex="-1" className="font-display">{title}</h1><p>{text}</p></>
  const item=(icon,title,copy)=><div className="item"><i><Icon name={icon}/></i><div><strong>{title}</strong><p>{copy}</p></div></div>
  const group=(title,choices)=><fieldset className="glass-card" disabled={busy}>
    <legend className="font-display">{title}</legend>
    {Object.entries(choices).map(([key,[label,both]])=><label key={key}>
      <span>{label}{both && <small>Needs both of you</small>}</span>
      <input type="checkbox" checked={!!draft[key]} disabled={key==='draftRisk'&&!draft.drafts}
        onChange={e=>set({...draft,[key]:e.target.checked,...(key==='drafts'&&!e.target.checked&&{draftRisk:false})})}/>
    </label>)}
  </fieldset>
  return <dialog ref={frame} className="intelligence-overlay aurora-bg" aria-label="Staie intelligence"
    onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <OrbField/>
    <article className="intelligence-card">
      <img alt="staie" src={import.meta.env.BASE_URL+'staie-wordmark.png'}/>
      {page==='intro'?<>
        {header('More to share with '+partner,'The more Staie learns about you both, the more personal your moments can be.')}
        <section className="glass-card">
          {item('orbit','Discover a new side of '+partner,'Play a game built around your interests, or try something neither of you has thought of yet.')}
          {item('message','Find the words that feel like you','Talk things through privately in Perspective. Get a fresh angle while you type. You choose what to send.')}
          {item('clock','Remember the little things','Get a timely nudge to ask how that big day went or pick up a plan you made together.')}
        </section>
        <button className="link" onClick={()=>show('context')}>How Staie uses your context</button>
        <div className="agreement">
          <input type="checkbox" id="consent" required aria-labelledby="agree-text" checked={checked} onChange={e=>ack(e.target.checked)}/>
          <span id="agree-text"><label htmlFor="consent">I understand and have read the </label><button className="link" onClick={()=>show('terms')}>terms</button>.</span>
        </div>
        <button className="primary" disabled={!checked||busy} onClick={()=>submit('full',proposal(true))}>Turn on the full experience</button>
        <p className="fine">Includes AI learning, drafts, saved Perspective chats, voice transcription and notifications. Device notifications can be enabled later in Settings.</p>
        <button className="secondary" disabled={busy} onClick={()=>submit('skip',proposal(false))}>Continue without AI</button>
      </>:page==='choices'?<>
        {header('Intelligence with '+partner,'Choose what works for this connection.')}
        {group('Core help',core)}
        {group('Optional',extras)}
        <button className="link" onClick={()=>show('context')}>How Staie uses your context</button>
        <button className="primary" disabled={busy} onClick={()=>submit('settings',draft)}>Save my choices</button>
        {settings.choices.notifications && <button disabled={busy} onClick={()=>submit('device',settings.choices)}>Enable notifications on this device</button>}
        {settings.knowledge && <div className="assist-stack">
          <MemoryList {...{owner,settings,partner}} visibility="private"/>
          <MemoryList {...{owner,settings,partner}} visibility="shared"/>
        </div>}
        <button disabled={busy} onClick={()=>submit('settings',proposal(false))}>Turn off AI with {partner}</button>
        <button disabled={busy} onClick={()=>close()}>Cancel</button>
      </>:page==='confirm'?<>
        {header('Turn off learning?','This removes the memories for the learning you turn off. Your messages, games and saved Perspective chats stay in place.')}
        <button className="primary" disabled={busy} onClick={()=>submit('settings',draft)}>Save and remove memories</button>
        <button disabled={busy} onClick={()=>show('choices')}>Cancel</button>
      </>:<>
        {header(page==='terms'?'Terms for Staie AI':'How context helps','A plan you mention today could become just the right question next week.')}
        <section className="glass-card">
          {item('orbit','Shared help','When you both agree, Staie can use your messages, edits, plans and revealed game answers for ideas, learning, reminders and checks for hurtful language or pressure. AI can get things wrong.')}
          {item('shield','Private help','Saved Perspective chats and your personal memories stay out of your partner’s assistance. You decide what to send.')}
          {item('message','While you type or speak','AI can receive unsent drafts after a pause. Voice transcription processes audio and adds visible text to Chat. Shared use of transcripts needs both of you.')}
          {item('clock','Your control','Change any feature, review or delete memories in Settings. Device permission is needed for alerts. You can chat, call and play without AI.')}
          {item('shield','Processing','Staie sends relevant context to paid Google Gemini when available. Google can retain inputs and outputs for up to 55 days for abuse checks. Flagged content may be reviewed.')}
        </section>
        <button className="primary" onClick={()=>show(first?'intro':'choices')}>Back</button>
      </>}
      {busy&&<p role="status">Saving…</p>}{error&&<p role="alert">{error}</p>}
    </article>
  </dialog>
}
