// MARK: - One draft across all public scenes. Submit changes together.
import { useState } from 'react'
import { World } from './Interaction'

function resized(part,style) {
  if (!style) return part
  const size=Object.fromEntries(Object.entries(part.size).map(([k,v])=>[k,Math.min(100,Math.max(1,Math.round(v*style.scale/100)))]))
  return {...part,...style,size}
}

export default function Studio({kit,edit}) {
  const {scenes,shapes,finishes,motions}=kit
  const [which,chooseScene]=useState(0),[index,choosePart]=useState(0)
  const [draft,setDraft]=useState({})
  const {stage,round,scene}=scenes[which]
  const current=draft[which]||{stage,round,parts:[]}
  const look=i=>current.parts.find(p=>p.node===i)
  const part=scene.nodes[index]
  const style=look(index)||{node:index,scale:100,shape:part.shape,colour:part.colour,material:part.material||'matte',motion:part.motion||'still'}
  function update(patch) {
    const next={...draft,[which]:{...current,...patch}}
    setDraft(next)
    edit(Object.values(next))
  }
  const environment=current.environment||{sky:scene.sky,weather:scene.weather,terrain:scene.terrain}
  const finish=change=>update({parts:[...current.parts.filter(p=>p.node!==index),{...style,...change}]})
  const setting=change=>update({environment:{...environment,...change}})
  const choice=(name,field,options,env=false)=><label className="xp-row">{name}
    <select aria-label={name} value={(env?environment:style)[field]} className="app-surface-secondary p-2 rounded-xl"
      onChange={e=>(env?setting:finish)({[field]:e.target.value})}>
      {options.map(o=><option key={o}>{o}</option>)}
    </select></label>
  return <section className="xp-stack">
    {scenes.length>1 && <label>Scene <select aria-label="Scene" className="app-surface-secondary p-2 rounded-xl" value={which}
      onChange={e=>{chooseScene(+e.target.value);choosePart(0)}}>
      {scenes.map((s,i)=><option key={i} value={i}>Stage {s.stage+1} · Round {s.round+1}</option>)}
    </select></label>}
    <World key={which} scene={{...scene,...environment,nodes:scene.nodes.map((n,i)=>({...resized(n,look(i)),interactive:true}))}}
      mode="select" change={choosePart} value={index} studio/>
    <label className="xp-row">Part
      <select aria-label="Part" value={index} className="app-surface-secondary p-2 rounded-xl" onChange={e=>choosePart(+e.target.value)}>
        {scene.nodes.map((n,i)=><option value={i} key={i}>{i+1} · {n.label}</option>)}
      </select>
    </label>
    <div className="xp-row">
      <label>Colour <input type="color" value={style.colour} onChange={e=>finish({colour:e.target.value})}/></label>
      <label>Size <input type="range" min="50" max="200" value={style.scale} onChange={e=>finish({scale:+e.target.value})}/></label>
      {shapes.includes(part.shape) && choice('Shape','shape',shapes)}
      {choice('Finish','material',finishes)}
      {choice('Motion','motion',motions)}
    </div>
    <details><summary>Environment</summary><div className="xp-row">
      {environment.sky.map((c,i)=><label key={i}>Sky {i+1} <input type="color" value={c}
        onChange={e=>setting({sky:environment.sky.map((x,j)=>i===j?e.target.value:x)})}/></label>)}
      {choice('Weather','weather',['clear','rain','snow','dust'],true)}
      {choice('Terrain','terrain',['none','hills','water','grid'],true)}
    </div></details>
  </section>
}
