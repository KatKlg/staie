import { useEffect, useRef, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { playCall } from './useExperiencePlay'
import ActivitySymbol from '../ActivitySymbol'

export default function HomeOffer() {
  const owner=useBridgeStore(s=>s.experienceSession)
  const [offer,set]=useState(null)
  const root=useRef(null)
  useEffect(()=>{
    let revision=0,timer
    set(null)
    const update=async()=>{
      const ticket=++revision
      clearTimeout(timer)
      try {
        const {offer}=await playCall(owner,'offer')
        if (ticket!==revision) return
        set(offer)
        if (offer) timer=setTimeout(()=>set(null),Math.max(1,offer.until-Date.now()))
      } catch { if (ticket===revision) set(null) }
    }
    const off=onSnapshot(doc(db,'aiViews',owner.uid,'plays',owner.contactUid),s=>{
      if (!s.metadata.fromCache && s.data()?.generation===owner.generation) update()
    },()=>set(null))
    const focus=()=>{ if (!document.hidden) update() }
    document.addEventListener('visibilitychange',focus)
    return ()=>{++revision;off();clearTimeout(timer);document.removeEventListener('visibilitychange',focus)}
  },[owner])
  useEffect(()=>{
    if (!offer) return
    const observer=new IntersectionObserver(([entry])=>{
      if (entry.isIntersecting && !document.hidden) {
        observer.disconnect()
        playCall(owner,'presented',{key:offer.key}).catch(()=>{})
      }
    })
    observer.observe(root.current)
    return ()=>observer.disconnect()
  },[owner,offer])
  if (!offer) return null
  return <button ref={root} className="w-full glass-card p-4 my-3 flex items-center text-left gap-3 rounded-[var(--radius-lg)] press-scale"
    onClick={async()=>{
      const {offer:latest}=await playCall(owner,'offer').catch(()=>({}))
      if (latest?.key===offer.key) useBridgeStore.getState().openHomeActivity({section:'silly',id:offer.key})
      else set(null)
    }}>
    <ActivitySymbol name="silly" className="w-6 h-6 shrink-0 app-accent"/>
    <span><span className="font-display text-lg block">{offer.title}</span>
      <span className="text-sm app-text-secondary">{offer.premise}</span></span>
  </button>
}
