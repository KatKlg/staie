// MARK: - Owner design study only. No Firebase, persistence, OS prompts or runtime imports of this entry.
import React,{useState,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fredoka'
import '../../../src/index.css'
import OrbField from '../../../src/components/OrbField'
import {AssistanceIcon as Icon} from '../../../src/components/assistance/LivingOrb'
import './study.css'
import {core,extras,proposal} from './choices.mjs'

const features=[
  ['message','In conversation','Get private ideas as you chat, including a heads-up about hurtful language or pressure. Nothing sends automatically.'],
  ['orbit','Across your days','Discover games and follow up on plans. Staie learns from new messages and revealed answers.'],
  ['shield','Just for you','Talk privately in Perspective. Staie can remember details for you without sharing them with Alex. History is optional.']
]
function Study(){
  const [page,go]=useState('intro')
  const [saved,save]=useState(proposal(false))
  const [draft,set]=useState(proposal(true))
  const [back,from]=useState('intro')
  const [memory,edit]=useState('I prefer a quiet check-in after work.')
  function open(source){from(source);set(source==='intro'?proposal(true):saved);go('choices')}
  function apply(values){save(values);go(Object.keys(core).some(k=>values[k] && core[k][1])?'waiting':'settings')}
  useLayoutEffect(()=>{document.querySelector('main').scrollTop=0;document.querySelector('h1')?.focus()},[page])
  const heading=(name,sub)=><><h1 tabIndex="-1" className="font-display">{name}</h1><p>{sub}</p></>
  const button=(label,click,kind='')=><button className={kind} onClick={click}>{label}</button>
  const row=([icon,title,detail])=><div key={title} className="item"><i><Icon name={icon}/></i><div><strong>{title}</strong><p>{detail}</p></div></div>
  const group=(title,fields)=><fieldset className="glass-card"><legend className="font-display">{title}</legend>
    {Object.entries(fields).map(([id,[label,both]])=><label key={id}><span>{label}{both && <small>Needs both of you</small>}</span>
      <input type="checkbox" checked={draft[id]} disabled={id==='draftRisk'&&!draft.drafts}
        onChange={e=>set({...draft,[id]:e.target.checked,...(id==='drafts'&&!e.target.checked&&{draftRisk:false})})}/></label>)}</fieldset>
  return <><OrbField/><article className="study">
    <img alt="staie" src='/staie-wordmark.png'/>
    {page==='intro'?<>
      {heading('A little help with Alex','Shared AI help starts only when you both agree.')}
      <section className="glass-card">{features.map(row)}</section>
      <p className="fine">Staie sends relevant text to Google Gemini, which may keep it for 55 days for abuse checks. AI can be wrong. Drafts, voice, media, saved history and alerts stay off. Change your mind anytime in Settings.</p>
      {button('How your data is used',()=>go('privacy'),'link')}
      {button('Accept core AI and learning',()=>apply(proposal(true)),'primary')}
      <footer>{button('Choose individually',()=>open('intro'))}{button('Continue without AI',()=>apply(proposal(false)))}</footer>
    </>:page==='choices'?<>
      {heading('Choose what works','These choices apply only to Alex. Your changes take effect when you save.')}
      {group('Core help',core)}
      {group('Optional',extras)}
      <p className="fine">Draft help sends text after a pause or on request. Voice transcription sends audio and adds text to the shared message. Other media analysis is unavailable. Alerts also need device permission.</p>
      {button('Save my choices',()=>apply(draft),'primary')}{button('Cancel',()=>go(back))}
    </>:page==='privacy'?<>
      {heading('Where your words go','Only relevant information for the help you allow is sent for AI processing.')}
      <section className="glass-card">{[
        ['message','Shared help','Recent messages, edits, replies, shared preferences and revealed activities may inform suggestions, safety checks and reminders. Each shared use needs both people’s permission.'],
        ['shield','Private help','Your own words, private memories and Perspective requests stay out of Alex’s assistance. You choose what goes into Chat.'],
        ['clock','Processing and retention','Google Gemini is under review. Its paid service excludes training, but abuse checks can retain content for 55 days. Reviewers may see flagged content. Staie will confirm the provider and retention before activation.'],
        ['leaf','Your control','Review, correct or delete memories in Settings. Stop new processing at any time. Turning off AI leaves messages and games in place.']
      ].map(row)}</section>
      {button('Back',()=>go('intro'),'primary')}
    </>:page==='waiting'?<>
      {heading('Your choices are saved','Alex can decide in their own time.')}
      <section className="glass-card">{row(['clock','Waiting for both of you','Shared AI and learning stay off wherever you haven’t both agreed.'])}
      {row(['shield','Your private choices',saved.own?'You can ask for help with your own words.':'Your own wording help is off.'])}</section>
      <p>Keep chatting, calling and playing as usual. You don’t need to ask Alex to turn anything on.</p>
      {button('View my settings',()=>go('settings'),'primary')}
    </>:page==='stop'?<>
      {heading('Turn off AI with Alex?', 'New processing stops. Turning off learning removes the memories it uses. You keep your messages, games and saved Perspective history.')}
      {button('Turn off and remove memories',()=>{edit('');apply(proposal(false))},'primary')}
      {button('Cancel',()=>go('settings'))}
    </>:page==='memory'?<>
      {heading('What Staie remembers','Private · Only you can use this detail.')}
      {memory?<><label>From your own words<textarea value={memory} onChange={e=>edit(e.target.value)}/></label>
        {button('Save correction',()=>go('settings'),'primary')}{button('Delete this memory',()=>edit(''))}</>:<p role="status">Memory removed</p>}
      {button('Back to settings',()=>go('settings'))}
    </>:<>
      {heading('Intelligence with Alex','Your choices for this connection')}
      <section className="glass-card">{row(['orbit','Shared assistance',Object.keys(core).some(k=>saved[k]&&core[k][1])?'Waiting for mutual permission':'Off'])}
        {row(['shield','Private learning',saved.learning?'On · For you only':'Off'])}
        {row(['clock','Perspective history',saved.history?'On · Review or delete saved conversations':'Off · Session only'])}</section>
      {button('Change my choices',()=>open('settings'),'primary')}
      {saved.learning && button('Review or remove memories',()=>go('memory'))}
      {Object.values(saved).some(Boolean)&&button('Turn off AI with Alex',()=>go('stop'))}
      <p className="fine">Chat, calls, gestures and games you play yourselves stay available.</p>
    </>}
  </article></>
}
createRoot(document.getElementById('root')).render(<Study/>)
