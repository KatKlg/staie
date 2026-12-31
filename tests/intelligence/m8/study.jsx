// MARK: - Owner design study only. No Firebase, persistence, OS prompts or runtime imports of this entry.
import React,{useState,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fredoka'
import '../../../src/index.css'
import OrbField from '../../../src/components/OrbField'
import {AssistanceIcon as Icon} from '../../../src/components/assistance/LivingOrb'
import './study.css'
import {core,extras,purposes,proposal} from './choices.mjs'

const features=[
  ['orbit','Discover a new side of Alex','Play a game built around your interests, or try something neither of you has thought of yet.'],
  ['message','Find the words that feel like you','Talk things through privately in Perspective. Get a fresh angle while you type. You choose what to send.'],
  ['clock','Remember the little things','Get a timely nudge to ask how that big day went or pick up a plan you made together.']
]
function Study(){
  const [accepted,acknowledge]=useState(false)
  const [page,go]=useState('intro')
  const [saved,save]=useState(proposal(false))
  const [draft,set]=useState(proposal(true))
  const [memory,edit]=useState('I prefer a quiet check-in after work.')
  function open(){set(saved);go('choices')}
  function apply(values){save(values);go(Object.keys(purposes).some(k=>values[k] && purposes[k][1])?'waiting':'settings')}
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
      {heading('More to share with Alex','The more Staie learns about you both, the more personal your moments can be.')}
      <section className="glass-card">{features.map(row)}</section>
      {button('How Staie uses your context',()=>go('privacy'),'link')}
      <div className="agreement">
        <input id="agree" type="checkbox" aria-labelledby="agreement-text" required checked={accepted} onChange={e=>acknowledge(e.target.checked)}/>
        <span id="agreement-text"><label htmlFor="agree">I understand and have read the </label><button type="button" className="link" onClick={()=>go('terms')}>terms</button>.</span>
      </div>
      <button className="primary" disabled={!accepted} onClick={()=>apply(proposal(true))}>Turn on the full experience</button>
      <p className="fine">Includes AI learning, drafts, saved Perspective chats, voice transcription and notifications. Change anything in Settings.</p>
      {button('Continue without AI',()=>apply(proposal(false)),'secondary')}
    </>:page==='terms'?<>
      {heading('Terms for Staie AI','Preview for review · No permissions are saved on your device.')}
      <section className="glass-card">{[
        ['orbit','What you turn on','Staie uses AI to personalize games, suggest ways to connect, remember details and flag language that could feel hurtful. It can get things wrong. You decide what to share.'],
        ['message','Your words','This includes AI help with unsent drafts, saved private conversations, voice transcription, learning and a request for notifications. Shared processing starts when you both agree.'],
        ['shield','Your choice','You can change each feature in Settings, or use Staie without AI. Read how your context is used for processing and retention details.']
      ].map(row)}</section>
      {button('How Staie uses your context',()=>go('privacy'),'link')}
      {button('Back',()=>go('intro'),'primary')}
    </>:page==='choices'?<>
      {heading('Choose what works','These choices apply only to Alex. Your changes take effect when you save.')}
      {group('Core help',core)}
      {group('Optional',extras)}
      <p className="fine">Draft help sends text after a pause or on request. Voice transcription sends audio and adds text to the shared message. Other media analysis is unavailable. Alerts also need device permission.</p>
      {button('Save my choices',()=>apply(draft),'primary')}{button('Cancel',()=>go('settings'))}
    </>:page==='privacy'?<>
      {heading('How context helps','A plan you mention today could become just the right question next week.')}
      <section className="glass-card">{[
        ['message','Shared help','Recent messages, edits, replies, shared preferences and revealed activities may inform suggestions, safety checks and reminders. Each shared use needs both people’s permission.'],
        ['shield','Private help','Your own words, private memories and Perspective requests stay out of Alex’s assistance. You choose what goes into Chat.'],
        ['message','While you type or speak','AI can check unsent drafts after a pause and transcribe voice notes you send. Transcripts are visible in Chat. Using them for shared help needs both of you. Other media analysis is off.'],
        ['orbit','History and notifications','Keep your private Perspective chats and get discreet alerts if your device allows them. Turn off history, learning or alerts separately in Settings.'],
        ['clock','Processing and retention','Google Gemini is under review. Its paid service excludes training, but abuse checks can retain content for 55 days. Reviewers may see flagged content. Staie will confirm the provider and retention before activation.'],
        ['leaf','Your control','Review, correct or delete memories in Settings. Stop new processing at any time. Turning off AI leaves messages and games in place.']
      ].map(row)}</section>
      {button('Back',()=>go('intro'),'primary')}
    </>:page==='waiting'?<>
      {heading('Your choices are saved','Alex can decide in their own time.')}
      <section className="glass-card">{row(['clock','Waiting for both of you','Shared AI and learning stay off wherever you haven’t both agreed.'])}
      {row(['shield','Your private choices',saved.own?'You can ask for help with your own words.':'Your own wording help is off.'])}</section>
      <p>Keep chatting, calling and playing as usual.</p>
      {saved.notifications && <p className="fine">Notifications also need your phone’s permission.</p>}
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
      <section className="glass-card">{row(['orbit','Shared assistance',Object.keys(purposes).some(k=>saved[k]&&purposes[k][1])?'Waiting for mutual permission':'Off'])}
        {row(['shield','Private learning',saved.learning?'On · For you only':'Off'])}
        {row(['clock','Perspective history',saved.history?'On · Review or delete saved conversations':'Off · Session only'])}</section>
      {button('Change my choices',open,'primary')}
      {saved.learning && button('Review or remove memories',()=>go('memory'))}
      {Object.values(saved).some(Boolean)&&button('Turn off AI with Alex',()=>go('stop'))}
      <p className="fine">Chat, calls, gestures and games you play yourselves stay available.</p>
    </>}
  </article></>
}
createRoot(document.getElementById('root')).render(<Study/>)
