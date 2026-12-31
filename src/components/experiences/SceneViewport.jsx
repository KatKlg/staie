// MARK: - One lazy viewport per active stage. The object list is also the keyboard surface.
import { useEffect, useRef, useState } from 'react'
import { paint } from './scene'
import { listen } from './sound'

const bound=n=>Math.max(-100,Math.min(100,Math.round(n)))
export default function Scene({scene,rows=[],mode,value,change,studio}) {
  const canvas=useRef(null),hits=useRef([]),sound=useRef(null),drag=useRef(null)
  const gpu=useRef(null)
  useEffect(()=>{
    if (scene.dimension!==3) return
    let live=true
    import('./world3d').then(mod=>{if(live) gpu.current=mod.acquire()}).catch(()=>{})
    return ()=>{live=false;gpu.current?.release();gpu.current=null}
  },[scene.dimension])
  const [angle,setAngle]=useState(scene.camera||0)
  const nodes=scene.nodes.map((node,i)=>{
    const last=rows.findLast(r=>r.control==='move' && r.value?.node===i)
    const moved=value?.node===i?value:last?.value
    return node && moved?{...node,position:moved.position}:node
  })
  const selected=mode==='move'?value?.node:value
  const choose=i=>change?.(mode==='move'?{node:i,position:nodes[i].position}:i)
  const interactive=change && ['move','select'].includes(mode)
  useEffect(()=>{
    const node=canvas.current
    let frame,last=-100,visible=true
    const tick=at=>{
      if (visible && !document.hidden && at-last>=40) {
        hits.current=paint(node,{...scene,nodes},at/1000,angle,selected,gpu.current)
        last=at
      }
      frame=requestAnimationFrame(tick)
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting})
    observer.observe(node)
    frame=requestAnimationFrame(tick)
    return ()=>{cancelAnimationFrame(frame);observer.disconnect()}
  },[scene,angle,selected,rows,value])
  useEffect(()=>()=>sound.current?.(),[])
  const coords=e=>{
    const rect=canvas.current.getBoundingClientRect()
    return {u:((e.clientX-rect.left)/rect.width-.5)*280,v:((e.clientY-rect.top)/rect.height-.5)*200}
  }
  function down(e) {
    if (!interactive && scene.dimension!==3) return
    const {u,v}=coords(e)
    const hit=hits.current.filter(p=>nodes[p.i].interactive)
      .map(p=>({...p,d:Math.hypot(u-p.u,v-p.v)})).sort((a,b)=>a.d-b.d)
      .find(p=>p.d<=Math.max(10,p.k*nodes[p.i].size.x))
    if (!hit || !interactive) {
      if (scene.dimension===3) {
        drag.current={orbit:true,angle,u}
        canvas.current.setPointerCapture(e.pointerId)
      }
      return
    }
    choose(hit.i)
    if (mode!=='move') return
    drag.current={...hit,u,v,start:nodes[hit.i].position}
    canvas.current.setPointerCapture(e.pointerId)
  }
  function move(e) {
    const p=drag.current
    if (!p) return
    if (p.orbit) return setAngle(Math.round(((p.angle+(coords(e).u-p.u)*1.5+900)%360)-180))
    const {u,v}=coords(e),delta=(u-p.u)/p.k,a=scene.dimension===3?angle*Math.PI/180:0
    change({node:p.i,position:{x:bound(p.start.x+delta*Math.cos(a)),y:bound(p.start.y-(v-p.v)/p.k),z:bound((p.start.z||0)-delta*Math.sin(a))}})
  }
  return <section className="xp-scene">
    <canvas width="840" height="600" ref={canvas} aria-label={nodes.filter(Boolean).map(n=>n.label).join(', ')}
      className={interactive || scene.dimension===3?'touch-none':''} onPointerDown={down} onPointerMove={move}
      onLostPointerCapture={()=>drag.current=null}/>
    <div className="xp-row">
      {scene.dimension===3 && <label>Orbit <input aria-label="Orbit camera" type="range" min="-180" max="180" value={angle}
        onChange={e=>setAngle(+e.target.value)}/></label>}
      {scene.sound && scene.sound!=='silent' && <button className="assist-chip" onClick={()=>{sound.current?.();sound.current=listen(scene.sound)}}>Hear {scene.sound}</button>}
    </div>
    {interactive && !studio && <div className="xp-row">{nodes.map((n,i)=>n?.interactive && <button className="assist-chip"
      key={i} aria-pressed={i===selected} onClick={()=>choose(i)}>{n.label}</button>)}</div>}
    {mode==='move' && value && change && <details><summary>Fine-tune position</summary><div className="xp-row">{(scene.dimension===2?['x','y']:['x','y','z']).map(axis=>
      <label key={axis}>{axis.toUpperCase()} <input type="range" min="-100" max="100" value={value.position[axis]||0}
        onChange={e=>change({...value,position:{...value.position,[axis]:+e.target.value}})}/></label>)}</div></details>}
  </section>
}
