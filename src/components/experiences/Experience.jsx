// MARK: - Shared playable surface. Collection, invitation and record all open the same play.
import { useState, useEffect, useRef } from 'react'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { Interaction, World, Drawing } from './Interaction'
import { Media } from './Media'
import { useExperiencePlay, playCall } from './useExperiencePlay'
import ActivitySymbol from '../ActivitySymbol'
import '../assistance/assistance.css'
import './play.css'

function Output({owner,v,row:r,card}) {
  if (r.removed) return 'Removed'
  const value=r.value
  if (['photo','audio'].includes(r.control)) return <Media owner={owner} session={v.key} file={value} type={r.control}/>
  if (r.control==='move') return card?.scene?.nodes[value.node]?.label+' · '+Object.values(value.position).join(', ')
  if (r.control==='select') return card?.scene?.nodes[value]?.label
  if (r.control==='draw') return 'A brushstroke'
  if (r.control==='colour') return <span><svg width="20" height="20" className="inline"><circle cx="10" cy="10" r="9" fill={value}/></svg> {value}</span>
  if (Array.isArray(value)) return value.map((j,i)=>card.pairs?card.choices[i]+' + '+card.pairs[j]:card.choices[j]).join(' → ')
  return card?.choices?.[value]??String(value)
}
function Results({game,rows,card,finished,step}) {
  const {view:v,owner,act,busy}=game
  return <div className="xp-stack">
    {finished && <h3 className="font-display text-lg">{card.prompt}</h3>}
    {finished && v.hosts.filter(h=>h.stage===step.stage && h.round===step.round).map(h=>
      <p className="app-accent" key={h.at}>Staie · {h.text}</p>)}
    {finished && card.scene && <World scene={card.scene} rows={rows}/>}
    {finished && rows.some(r=>r.control==='draw') && <Drawing rows={rows}/>}
    {rows.map(r=><article key={r.id} className="app-surface-secondary p-3 rounded-2xl whitespace-pre-wrap">
      <div className="text-xs mb-1 app-accent">{r.author==='ai'?'Staie':(r.player===v.player?'You':v.definition.roles[r.player])+(r.assisted?' with Staie':'')}
        {r.public?'':' · Private'}{r.correct===undefined?'':r.correct?' · Solved':' · Tried'}</div>
      <Output owner={owner} v={v} row={r} card={card}/>
      {finished && !r.removed && r.player===v.player && v.status==='complete' && <details>
        <summary>Remove my contribution</summary>
        <button className="assist-chip" disabled={busy} onClick={()=>act('remove',{key:v.key,expected:v.revision,contribution:r.id})}>Remove for both</button>
      </details>}
    </article>)}
  </div>
}
function Studio({kit,edit}) {
  const {scene,shapes,finishes,motions}=kit
  const [change,set]=useState(null)
  const index=change?.node??0
  const part=scene.nodes[index]
  const style={node:index,scale:100,shape:part.shape,colour:part.colour,material:part.material||'matte',motion:part.motion||'still',...change}
  const update=value=>{set(value);edit(value)}
  const choice=(name,field,options)=><label className="xp-row">{name}
    <select aria-label={field==='material'?'Finish':name} value={style[field]} className="app-surface-secondary p-2 rounded-xl" onChange={e=>update({...style,[field]:e.target.value})}>
      {options.map(o=><option key={o}>{o}</option>)}
    </select></label>
  const size=Object.fromEntries(Object.entries(part.size).map(([k,value])=>[k,Math.min(100,Math.max(1,Math.round(value*style.scale/100)))]))
  return <section className="xp-stack">
    <World scene={{...scene,nodes:scene.nodes.map((n,i)=>i===index?{...part,...style,size}:n)}}/>
    <label className="xp-row">Part
      <select aria-label="Part" value={index} className="app-surface-secondary p-2 rounded-xl" onChange={e=>{set({node:+e.target.value});edit(null)}}>
        {scene.nodes.map((n,i)=><option value={i} key={i}>{i+1} · {n.label}</option>)}
      </select>
    </label>
    <div className="xp-row">
      <label>Colour <input type="color" value={style.colour} onChange={e=>update({...style,colour:e.target.value})}/></label>
      <label>Size <input type="range" min="50" max="200" value={style.scale} onChange={e=>update({...style,scale:+e.target.value})}/></label>
      {shapes.includes(part.shape) && choice('Shape','shape',shapes)}
      {choice('Finish','material',finishes)}
      {choice('Motion','motion',motions)}
    </div>
  </section>
}

function Tune({game}) {
  const {view:v,act,busy}=game
  const [style,edit]=useState(null)
  const [show,toggle]=useState(false)
  const [values,set]=useState(v.defaults)
  const [request,type]=useState('')
  const fields=v.definition.parameters||[]
  return <details onToggle={e=>{toggle(e.currentTarget.open);if(!e.currentTarget.open)edit(null)}}>
    <summary className="app-accent">Customize</summary>
    <div className="xp-stack">
      {fields.map((f,i)=><label key={i}>{f.label} · {values[i]}
        <input type="range" min={f.min} max={f.max} value={values[i]} onChange={e=>set(values.map((x,j)=>i===j?+e.target.value:x))}/>
      </label>)}
      {v.kit && show && <Studio kit={v.kit} edit={edit}/>}
      {(!!fields.length || style) && <button className="assist-chip" disabled={busy} onClick={()=>act('customize',{key:v.key,values,...(style && {style})})}>Create a variation</button>}
      {v.canReplay && <>
        <textarea className="xp-field" placeholder="How would you like to change the experience?" maxLength={800}
          aria-label="Change the experience" value={request} onChange={e=>type(e.target.value)}/>
        <button className="assist-chip" disabled={busy||!request.trim()} onClick={()=>act('design',{base:v.key,evolve:true,request})}>Design another version</button>
      </>}
    </div>
  </details>
}
function Assets({game}) {
  const {owner,view:v,act,busy}=game
  return v.assets.map(a=>{
    const params={key:v.key,index:a.index}
    if (v.status!=='ready') return a.status==='ready' && (a.stage===v.stage && v.card || v.recorded.some(e=>e.stage===a.stage))?
      <Media key={a.index} owner={owner} session={v.key} index={a.index} type={a.type}/>:null
    return <div key={a.index} className="xp-row">
      {a.purpose} · {a.status==='ready'?'Ready':a.required?'Required to play':'Optional'}
      {a.status==='pending'?<button className="assist-chip" disabled={busy} onClick={()=>act('cancelAsset',params)}>Cancel preparation</button>:
        a.status!=='ready' && (v.generationAvailable?<button className="assist-chip" disabled={busy} onClick={()=>act('requestAsset',params)}>Prepare</button>:'Unavailable')}
    </div>
  })
}

export function Player({game,readOnly=false,settle}) {
  const {owner,view:v,act,busy}=game
  const {definition:d,key,status,revision:expected}=v
  const rowsFor=where=>v.rows.filter(r=>r.round===where.round && r.stage===where.stage)
  const current=rowsFor(v)
  const command=name=>()=>act(name,{key,expected})
  const [seed,setSeed]=useState('')
  const ref=useRef(null)
  useEffect(()=>{
    if (status!=='ready') return
    const observer=new IntersectionObserver(([entry])=>{
      if (entry.isIntersecting && !document.hidden) {
        observer.disconnect()
        playCall(owner,'presented',{key}).catch(()=>{})
      }
    })
    observer.observe(ref.current)
    return ()=>observer.disconnect()
  },[key,status,owner])
  return <section ref={ref} className="xp-stack">
    <div className="xp-row text-xs app-accent">
      <ActivitySymbol name="silly" className="h-5 w-5"/>
      {status==='ready'?d.minutes+' min · '+d.effort:status==='complete'?d.resultLabel:
        status==='playing'?'Stage '+(v.stage+1)+' of '+v.stages+(v.rounds>1?' · Round '+(v.round+1)+' of '+v.rounds:''):status}
    </div>
    <h2 className="text-2xl font-display">{d.title}</h2>
    <p className="app-text-secondary">{status==='ready'?d.premise:d.objective}</p>
    {v.resource && <details>
      <summary>From {v.resource.title}</summary>
      {v.resource.rows.some(r=>r.control==='draw') && <Drawing rows={v.resource.rows}/>}
      {v.resource.rows.filter(r=>r.control!=='draw').map(r=><article key={r.id} className="mb-2">
        <p className="text-xs app-accent">{r.author==='ai'?'Staie':v.resource.roles[r.player]}</p>
        <Output owner={owner} v={v.resource} row={r}/>
      </article>)}
    </details>}
    <Assets game={game}/>
    {v.exchangeId && !settle && status!=='complete' && <button className="assist-chip"
      onClick={()=>useBridgeStore.getState().openHomeActivity({section:'exchange',id:v.exchangeId})}>Open Exchange</button>}
    {status==='complete' && settle}
    {v.exchangePaused && <p>Paused in Exchange</p>}
    {status==='ready' && !v.exchangePaused && <>
      <p>{d.objective}</p>
      <p className="app-accent text-sm">{d.roles.join(' · ')} · {d.mode==='async'?'In your own time':d.mode==='live'?'Live':'Together or later'}</p>
      {d.needs.length>0 && <p>Needs {d.needs.join(', ')}</p>}
      <button className="xp-primary app-accent-bg" disabled={busy||v.assets.some(a=>a.required && a.status!=='ready')} onClick={command('start')}>Start playing</button>
    </>}
    {v.objective==='race' && <p className="font-display text-xl">{d.roles[0]} {v.score[0]} · {d.roles[1]} {v.score[1]}
      {status==='complete' && (v.winner===null?' · Tie':' · '+d.roles[v.winner]+' wins')}</p>}
    {v.variables.map((slot,i)=><p key={i} className="text-sm app-accent">{Object.entries(slot).map(([k,val])=>
      k+' · '+(Array.isArray(val)?val.join(', '):typeof val==='object'?Object.values(val?.position||{}).join(', '):val)).join('  ')}</p>)}
    {v.card && !readOnly && <>
      {v.deadline && <p>Until {new Date(v.deadline).toLocaleString()}</p>}
      <Results {...{game,rows:current,card:v.card}}/>
      <Interaction key={key+':'+v.stage+':'+v.round} game={game} rows={current}/>
    </>}
    {status==='playing' && !v.card && <p>Available {new Date(v.available).toLocaleString()}</p>}
    {!v.exchangeId && status==='playing' && <div className="xp-row"><button disabled={busy} onClick={command('pause')}>Pause</button></div>}
    {!v.exchangeId && status==='paused' && v.by===v.player && <button className="assist-chip" disabled={busy} onClick={command('resume')}>Resume</button>}
    {v.recorded.map(r=><Results key={r.stage+'-'+r.round} game={game} card={r.card} rows={rowsFor(r)} step={r} finished/>)}
    {!v.exchangeId && ['playing','paused'].includes(status) && <details><summary>Leave the game</summary>
      <button className="assist-chip" disabled={busy} onClick={command('withdraw')}>End this play for both</button></details>}
    {!readOnly && ['complete','ready','expired','withdrawn'].includes(status) && <>
      {(!v.exchangeId && (d.parameters?.length>0||v.kit||v.canReplay)) && <Tune game={game}/>}
      {v.canReplay && status!=='ready' && <button className="assist-chip" disabled={busy} onClick={()=>act('design',{base:key,request:'Replay with fresh content'})}>Play with fresh content</button>}
      {status==='complete' && v.creation && <details>
        <summary>Our creation</summary>
        {v.canReplay && <><input className="xp-field" value={seed} onChange={e=>setSeed(e.target.value)} placeholder="Where should we take it next?"/>
          <button className="assist-chip" disabled={!seed.trim()||busy} onClick={()=>act('design',{creation:key,request:seed})}>Build on it</button></>}
        <button className="assist-link" disabled={busy} onClick={command('forgetCreation')}>Stop reusing this creation</button>
      </details>}
    </>}
  </section>
}

function Shelf({game}) {
  const [request,set]=useState('')
  const {view,act,open,busy,setView,setError,owner}=game
  return <div className="xp-stack">
    <h2 className="font-display text-2xl">Experiences</h2>
    <textarea aria-label="Creative request" className="xp-field" maxLength={800} rows={2}
      value={request} onChange={e=>set(e.target.value)} placeholder="What would you like to play or create together?"/>
    <button className="xp-primary app-accent-bg" disabled={busy||!request.trim()} onClick={()=>act('design',{request})}>Create with Staie</button>
    {view.items.map(item=><button key={item.key} className="xp-cover glass-card" onClick={()=>open(item.key)}>
      <ActivitySymbol className="w-8 h-8 app-accent" name="silly"/>
      <span><span className="font-display text-lg block">{item.title}</span>
        <span className="text-xs app-text-secondary">{item.minutes} min · {item.status==='playing'?'Resume':item.status==='complete'?'Play again':item.premise}</span>
      </span><ActivitySymbol name="next" className="w-4 h-4"/></button>)}
    {view.cursor && <button className="assist-chip" onClick={async()=>{
      try {const page=await playCall(owner,'list',{cursor:view.cursor})
        setView({...page,items:[...view.items,...page.items]})}
      catch {setError('Couldn’t load older games.')}
    }}>More experiences</button>}
  </div>
}

export function PlaySurface({owner,initial,back,readOnly,embedded,settle}) {
  const game=useExperiencePlay(owner,initial)
  const {view,key,open,busy,error,refresh}=game
  return <div className="experience glass-card app-text-primary xp-stack float-up" data-activity-section="silly" data-activity-section-visible>
    {key && !embedded && <button className="app-accent self-start" onClick={back||(()=>open(null))}>‹ {back?'Back':'Experiences'}</button>}
    {error && <p role="alert">{error} <button className="assist-link" onClick={refresh}>Refresh</button></p>}
    {busy && <p role="status">Just a moment…</p>}
    {!view?!error && <p role="status">Opening…</p>:key?<Player key={key} game={game} readOnly={readOnly} settle={settle}/>:<Shelf game={game}/>}
  </div>
}

export default function Experience(props) {
  const owner=useBridgeStore(s=>s.experienceSession)
  return owner?.engine?<PlaySurface key={owner.generation+':'+props.initial} owner={owner} {...props}/>:null
}
