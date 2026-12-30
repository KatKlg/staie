// MARK: - Viewer-local memories. Epoch order also distinguishes both sides of a clock change.
import { useState, useEffect, useRef } from 'react'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { playCall } from './useExperiencePlay'
import ActivitySymbol from '../ActivitySymbol'
import Experience from './Experience'
import './constellation.css'

const padded=n=>String(n).padStart(2,'0')
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
const stamp=m=>m.getFullYear()+'-'+padded(m.getMonth()+1)
const icon=item=>item.icon||({passBall:'passball',twoTruths:'twoTruths',question:'question',exchange:'exchange'})[item.kind]||'silly'
const time=item=>item.at===null?'Date unavailable':item.day+' · '+padded(Math.floor(item.minute/60))+':'+padded(item.minute%60)+' '+item.offset
const label=item=>item.title+' · '+time(item)

function Sky({items,days,select}) {
  const x=d=>42+(d-1)*269/(days-1),y=t=>21+t*252/1440
  const groups=[]
  const points=items.map(item=>{
    const a=x(item.day),b=y(item.minute)
    const group=groups.find(g=>Math.hypot(g.x-a,g.y-b)<34)
    if (group) group.rows.push(item)
    else groups.push({x:a,y:b,rows:[item]})
    return a+','+b
  })
  return <svg viewBox="0 0 334 308" className="memory-sky" role="group" aria-label="Day across, time of day down">
    <g className="memory-dust" aria-hidden="true">
      {Array.from({length:94},(_,i)=><circle key={i} cx={30+(i*91.7)%289} cy={8+(i*i*31.4)%275}
        r={i%8===0?1.1:.6} opacity={.16+i%5*.1}/>)}
    </g>
    {[0,6,12,18,24].map(h=><g key={h} className="memory-axis">
      <text x="1" y={y(h*60)+4}>{padded(h)}h</text>
      <path d={'M32 '+y(h*60)+'h287'}/>
    </g>)}
    {[1,5,10,15,20,25,days].map(d=><text className="memory-axis" key={d} x={x(d)} y="301" textAnchor="middle">{d}</text>)}
    <g className="memory-glow">
      <polyline className="memory-thread" points={points.join(' ')} pathLength="1" fill="none"/>
      {groups.map(({x,y,rows})=>{
        const title=rows.length===1?label(rows[0]):'Open memories near '+time(rows[0])
        const open=()=>select(rows)
        return <g key={rows[0].key} transform={'translate('+x+' '+y+')'} onClick={open} role="button"
          className="memory-point" tabIndex={0} aria-label={title} onKeyDown={e=>{
            if (['Enter',' '].includes(e.key)) {e.preventDefault();open()}
          }}>
          <title>{title}</title>
          <circle r="19" fill="transparent"/>
          <g className="memory-bubble">
            <circle className="memory-halo" r="13"/>
            <circle className="memory-core" r="14"/>
            <g transform="translate(-8 -8) scale(.67)"><ActivitySymbol name={icon(rows[0])}/></g>
            {rows.length>1 && <g><circle cx="11" cy="-10" r="4" fill="currentColor"/><circle cx="17" cy="-5" r="2" fill="currentColor"/></g>}
          </g>
        </g>
      })}
    </g>
  </svg>
}

function OldRecord({owner,item,back}) {
  const participants=useBridgeStore(s=>s.participants)
  const name=uid=>participants.find(p=>p.id===uid)?.name||'Unknown participant'
  const [detail,set]=useState(null)
  useEffect(()=>{
    let active=true
    playCall(owner,'record',{key:item.key}).then(r=>active && set(r.detail),()=>active && set(false))
    return ()=>{active=false}
  },[owner,item.key])
  return <section className="experience xp-stack glass-card">
    <button className="app-accent self-start" onClick={back}>‹ Constellation</button>
    <h2 className="text-xl font-display">{item.title}</h2>
    <p className="app-text-secondary text-xs">{time(item)}</p>
    {!detail?<p role="status">{detail===false?'This memory is unavailable.':'Opening…'}</p>:<>
      {detail.fromId && <p className="app-accent">{name(detail.fromId)} · {detail.tier}</p>}
      <p className="whitespace-pre-wrap">{detail.text}</p>
      {detail.options && <details><summary>Original invitation</summary>
        {Object.entries(detail.options).map(([level,value])=><p key={level}>{level} · {value}</p>)}</details>}
      {[...Object.entries(detail.answers||{}).map(([by,r])=>({by,text:r.text})),
        ...detail.negotiation||[],...detail.progress||[],...(detail.reply?[{by:detail.toId,text:detail.reply}]:[])
      ].map(({by,text},i)=><article key={i} className="app-surface-secondary p-3 rounded-2xl whitespace-pre-wrap">
        <p className="text-sm app-accent">{name(by)}</p>{text}
      </article>)}
    </>}
  </section>
}

function Memories({items,select}) {
  return items.map(item=><button key={item.key} className="xp-cover app-surface-secondary"
    onClick={()=>select([item])}>
    <ActivitySymbol name={icon(item)} className="w-6 h-6 app-accent"/>
    <span>{item.title}<span className="block app-text-secondary text-xs">{item.partial?'Earlier answer':time(item)}</span></span>
    <ActivitySymbol name="next" className="w-4 h-4"/>
  </button>)
}

export default function Constellation() {
  const owner=useBridgeStore(s=>s.experienceSession)
  const [month,change]=useState(()=>new Date())
  const [older,switchList]=useState(false)
  const [view,set]=useState(null)
  const [selected,select]=useState(null)
  const [retry,again]=useState(0)
  const top=useRef(null)
  const monthId=stamp(month),tz=zone()
  const step=i=>{switchList(false);change(new Date(month.getFullYear(),month.getMonth()+i,1))}
  useEffect(()=>{
    let active=true
    set(null)
    select(null)
    async function read() {
      while (active && (await playCall(owner,'preserve')).more) { /* bounded migration pages */ }
      if (!active) return
      const result=await playCall(owner,'history',{month:monthId,zone:tz,undated:older})
      if (active) set(result)
    }
    read().catch(()=>active && set(false))
    return ()=>{active=false}
  },[owner,monthId,tz,older,retry])
  useEffect(()=>{ if (selected) top.current?.scrollIntoView({block:'start'}) },[selected])
  const back=()=>select(null)
  const item=selected?.length===1?selected[0]:null
  return <div ref={top} data-activity-section="answers" data-activity-section-visible>
    {item?item.kind==='experience'?<Experience initial={item.key} readOnly back={back}/>:
      <OldRecord {...{owner,item,back}}/>:
    <section className="experience xp-stack glass-card memories">
      <h2 className="font-display text-center text-xl">Constellation</h2>
      {selected?<><button className="app-accent" onClick={back}>‹ Back to the month</button>
        <Memories items={selected} select={select}/></>:<>
        {!older && <div className="flex items-center justify-between">
          <button aria-label="Previous month" onClick={()=>step(-1)}><ActivitySymbol name="previous"/></button>
          <div className="text-center">
            <h3 className="font-display">{month.toLocaleDateString('en',{month:'long',year:'numeric'})}</h3>
            <p className="app-text-meta text-xs">{tz}</p>
          </div>
          <button aria-label="Next month" disabled={monthId>=stamp(new Date())} onClick={()=>step(1)}><ActivitySymbol name="next"/></button>
        </div>}
        {view===false?<button onClick={()=>again(retry+1)}>Try loading memories again</button>:!view?<p role="status">Opening…</p>:<>
          {!older && <Sky key={monthId} items={view.items} select={select} days={new Date(month.getFullYear(),month.getMonth()+1,0).getDate()}/>}
          {!view.items.length?<p className="app-text-meta text-sm text-center">No memories here yet.</p>:
            <details open={older}><summary>{older?'Earlier answers and undated records':'Browse memories'}</summary>
              <div className="xp-stack"><Memories items={view.items} select={select}/></div>
            </details>}
          {view.cursor && <button className="app-accent" onClick={async()=>{
            try {
              const page=await playCall(owner,'history',{month:monthId,zone:tz,undated:older,cursor:view.cursor})
              set(prev=>prev===view?{...page,items:[...view.items,...page.items]}:prev)
            } catch {set(prev=>prev===view?false:prev)}
          }}>Show more memories</button>}
        </>}
        <button className="text-sm app-accent" onClick={()=>switchList(!older)}>{older?'Back to this month':'Earlier answers and undated records'}</button>
      </>}
    </section>}
  </div>
}
