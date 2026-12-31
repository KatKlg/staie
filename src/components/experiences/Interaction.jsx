// MARK: - Compose the active controls from the server projection.
import { lazy, Suspense, useState } from 'react'
import { Parts, completePart } from './Parts'
import { Upload } from './Media'

const Scene=lazy(()=>import('./SceneViewport.jsx'))
export function World(props) {
  return <Suspense fallback={<p role="status">Opening scene…</p>}><Scene {...props}/></Suspense>
}
export function Drawing({rows,value,change}) {
  const [ink,setInk]=useState('#ccb2f4')
  const [pen,setPen]=useState({x:0,y:0})
  function draw(e,first) {
    if (!change || !first && !e.currentTarget.hasPointerCapture(e.pointerId)) return
    if (first) e.currentTarget.setPointerCapture(e.pointerId)
    const b=e.currentTarget.getBoundingClientRect()
    const axis=n=>Math.max(-100,Math.min(100,Math.round(n*200-100)))
    const p={x:axis((e.clientX-b.left)/b.width),y:axis((e.clientY-b.top)/b.height)}
    change({ink,path:first?[p]:[...value.path,p].slice(0,100)})
  }
  return <div className="xp-stack">
    <svg aria-label="Shared drawing" viewBox="-100 -100 200 200" className="w-full max-w-80 mx-auto rounded-2xl app-surface-secondary touch-none"
      onPointerDown={e=>draw(e,true)} onPointerMove={e=>draw(e,false)}>
      {[...rows.filter(r=>r.control==='draw').map(r=>r.value),value].filter(Boolean).map(({ink,path},i)=>
        <polyline key={i} points={path.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke={ink} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>)}
      {change && <circle cx={pen.x} cy={pen.y} r="2" fill={ink}/>}
    </svg>
    {change && <div className="xp-row">
      <input type="color" aria-label="Ink" value={ink} onChange={e=>setInk(e.target.value)}/>
      {['x','y'].map(axis=><input key={axis} aria-label={'Pen '+axis} type="range" min="-100" max="100" value={pen[axis]}
        onChange={e=>setPen({...pen,[axis]:+e.target.value})}/>)}
      <button onClick={()=>change({ink,path:[...value?.path||[],pen].slice(0,100)})}>Add point</button>
      <button onClick={()=>change(null)}>Undo stroke</button>
    </div>}
  </div>
}

function Choices({mode,card,value,change}) {
  const {choices,pairs}=card
  const many=['order','connect','multi','match'].includes(mode)
  const list=mode==='match'?pairs:choices
  const selected=many?value||[]:value==null?[]:[value]
  const point=i=>[50+34*Math.cos(i*2*Math.PI/list.length),50+34*Math.sin(i*2*Math.PI/list.length)]
  function toggle(i) {
    if (!many) change(i)
    else if (selected.includes(i)) change(selected.filter(v=>v!==i))
    else change(mode==='connect' && selected.length===2?[i]:[...selected,i])
  }
  return <>
    {mode==='match' && <p className="app-accent">{choices[selected.length]?'Match '+choices[selected.length]:'All paired'}</p>}
    {mode==='order' && <p className="app-text-secondary">Choose in order</p>}
    {mode==='connect' && <svg viewBox="0 0 100 100" className="w-44 mx-auto app-accent" aria-hidden="true">
      <polyline points={selected.map(i=>point(i).join(',')).join(' ')} stroke="currentColor" fill="none"/>
      {list.map((_,i)=><g key={i} transform={'translate('+point(i).join(' ')+')'}>
        <circle r="8" stroke="currentColor" fill={selected.includes(i)?'currentColor':'none'}/>
        <text y="3" fontSize="8" textAnchor="middle" fill={selected.includes(i)?'var(--bg)':'currentColor'}>{i+1}</text>
      </g>)}
    </svg>}
    <div className={'xp-options xp-'+mode}>{list.map((item,i)=>{
      const position=selected.indexOf(i)
      return <button key={i} className="glass-card" aria-pressed={position>=0} onClick={()=>toggle(i)}>
        {mode==='connect'?(i+1)+' · ':position>=0 && many?(position+1)+' · ':''}{item}
        {position>=0 && pairs && <span className="block app-accent">{choices[position]}</span>}
      </button>
    })}</div>
  </>
}

export function PartResults({parts,values}) {
  if (!values) return null
  return parts?.map((f,i)=>{
    const value=values['p'+i]
    if (value==null) return null
    return <div key={i} className="mt-2">
      <div className="app-text-secondary text-xs">{f.prompt}</div>
      {f.scene?<World scene={f.scene} mode={f.control} value={value}/>:f.control==='draw'?
        <Drawing rows={[{control:'draw',value}]}/>:f.choices?[value].flat().map(x=>f.choices[x]).join(' → '):String(value)}
    </div>
  })
}

export function Interaction({game,rows}) {
  const {view:v,act,busy}=game
  const {card,control:kind,remaining}=v
  const [value,setValue]=useState(null)
  const [parts,setParts]=useState({})
  const [assisted,setAssisted]=useState(false)
  const numeric=['slider','number'].includes(kind)
  const long=kind==='text'
  const ready=completePart(kind,value,card) && (!numeric||Number.isInteger(value) && value>=v.min && value<=v.max)
    && (card.parts||[]).every((f,i)=>f.optional && parts['p'+i]==null || completePart(f.control,parts['p'+i],f))
  const contribution=rows.find(r=>r.author==='ai')
  const help=v.participant && v.participant!=='none' && (!contribution||v.participant==='editable')
  const media=['audio','photo'].includes(kind)
  const submit=async values=>{
    const result=await act('submit',{key:v.key,expected:v.revision,values,...(Object.keys(parts).length && {parts}),...(assisted && {assisted:true})})
    if (result) {setValue(null);setParts({});setAssisted(false)}
    return result
  }
  const ai=action=>act(action,{key:v.key,expected:v.revision})
  return <div className="xp-stack">
    <h3 className="font-display text-xl">{card.prompt}</h3>
    {v.hosts.filter(h=>h.stage===v.stage && h.round===v.round).map(h=><p key={h.at} className="app-accent">Staie · {h.text}</p>)}
    {card.hint && <details><summary>Clue</summary>{card.hint}</details>}
    {card.scene && <World scene={card.scene} rows={rows} mode={kind} value={value} change={remaining?setValue:null}/>}
    {v.ai && !rows.some(r=>r.author==='human') && <div className="xp-row">
      {v.canHost && <button className="assist-chip" disabled={busy} onClick={()=>ai('host')}>Ask Staie for a twist</button>}
      {help && <button className="assist-chip" disabled={busy} onClick={()=>ai('join')}>{contribution?'Another idea':'Invite Staie'}</button>}
      {contribution && v.participant==='editable' && (contribution.idea || ['line','text'].includes(kind)) && <button className="assist-chip"
        onClick={()=>{setAssisted(true);setValue(contribution.idea?.value??contribution.value.slice(0,long?1200:160));setParts(contribution.idea?.parts||{})}}>Edit Staie’s idea</button>}
    </div>}
    {!remaining?<p role="status" className="app-text-secondary">Waiting for the other move</p>:<>
      {v.sealed && <p className="text-sm app-text-secondary">Private until you both finish this round</p>}
      {card.choices && <Choices mode={kind} card={card} value={value} change={setValue}/>}
      {long && <textarea aria-label="Your contribution" rows={3} maxLength={1200} className="xp-field" placeholder="Your part…"
        value={value||''} onChange={e=>{e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px';setValue(e.target.value)}}/>}
      {['line','song'].includes(kind) && <input aria-label="Your contribution" maxLength={kind==='song'?250:160} className="xp-field"
        placeholder={kind==='song'?'Song and artist or a link…':'Your part…'} value={value||''} onChange={e=>setValue(e.target.value)}/>}
      {numeric && <label className="xp-row">{value??'Pick a value'}
        <input aria-label="Amount" type={kind==='slider'?'range':'number'} className="xp-field" min={v.min} max={v.max}
          value={value??(kind==='slider'?v.min:'')} onChange={e=>setValue(e.target.value===''?null:+e.target.value)}/>
        {kind==='slider' && <button onClick={()=>setValue(v.min)}>Minimum</button>}</label>}
      {kind==='colour' && <label className="xp-row">Pick a colour <input type="color" value={value||'#a68ade'} onChange={e=>setValue(e.target.value)}/></label>}
      {kind==='draw' && <Drawing rows={rows} value={value} change={setValue}/>}
      <Parts parts={card.parts} values={parts} set={setParts} {...{World,Drawing,Choices}}/>
      {assisted && <button className="assist-link" onClick={()=>{setValue(null);setParts({});setAssisted(false)}}>Start my own</button>}
      {media?<Upload game={game} commit={submit}/>:<button className="xp-primary app-accent-bg" disabled={busy||!ready}
        onClick={()=>submit([value])}>{assisted?'Submit with Staie':'Make my move'}</button>}
    </>}
  </div>
}
