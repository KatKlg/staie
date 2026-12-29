// MARK: - Observe the visible surface, not the HTTP response.
// An orb is a cue. Only the open guidance panel reveals its premise.
import { useEffect } from 'react'

export function useOpportunityPresentation(receipt,anchor,page,visible,blocked,invalidate) {
  useEffect(()=>{
    if (!receipt || !visible || (page && page!=='idea') || (blocked && !page)) return
    const node=anchor.current?.querySelector(page?'.assist-guidance':'.living-orb[active]')
    if (!node) return
    let cancelled=false,frame
    const observer=new IntersectionObserver(entries=>{
      if (!entries.some(entry=>entry.isIntersecting)) return
      frame=requestAnimationFrame(()=>{
        if (cancelled || document.hidden || !node.isConnected || !node.getClientRects().length) return
        observer.disconnect()
        receipt.show(Boolean(page)).catch(()=>{if (!cancelled) invalidate(receipt)})
      })
    })
    observer.observe(node)
    return ()=>{ cancelled=true; cancelAnimationFrame(frame); observer.disconnect() }
  },[receipt,anchor,page,visible,blocked,invalidate])
  useEffect(()=>{
    if (!receipt) return
    const timer=setTimeout(()=>invalidate(receipt),Math.max(0,receipt.until-performance.now()))
    return ()=>clearTimeout(timer)
  },[receipt,invalidate])
}
