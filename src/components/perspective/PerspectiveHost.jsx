// MARK: - Foreground navigation. Preserve the mounted room and its scroll,
// reply and unsent draft while removing it from sight and keyboard navigation.
import { createContext, lazy, Suspense, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { reference, watchPerspective } from '../../lib/intelligence/perspective'

const Screen=lazy(()=>import('./PerspectiveScreen'))
const Navigation=createContext({})
export const usePerspective=()=>useContext(Navigation)

export default function PerspectiveHost({owner,partner,children}) {
  const {uid,contactUid,version}=owner
  const [authority,setAuthority]=useState(null)
  const [entry,setEntry]=useState(null)
  const space=useBridgeStore(s=>s.activeSpace)
  const thread=useBridgeStore(s=>s.selectedThreadId)
  const ready=useBridgeStore(s=>s.currentUserId===uid && s.participants.some(person=>person.id===contactUid))
  const key=JSON.stringify([uid,contactUid,version])
  const view=ready && authority?.key===key ? authority.view:null
  const offline=!!authority?.offline
  const origin=JSON.stringify([key,view?.generation,space,thread])
  const visible=!!entry && !!view && entry.origin===origin
  useEffect(()=>{
    if (!uid || !contactUid || !ready) return
    return watchPerspective({uid,contactUid,version},(view,offline)=>setAuthority(old=>
      offline && old?.key===key?{...old,offline:true}:{key,view}))
  },[uid,contactUid,version,ready,key])
  useLayoutEffect(()=>{
    if (entry && !visible) setEntry(null)
  },[visible,entry])
  useEffect(()=>{
    if (!entry) return
    const back=()=>setEntry(null)
    const escape=e=>{ if (e.key==='Escape') back() }
    document.addEventListener('keydown',escape)
    window.addEventListener('popstate',back)
    const handle=Capacitor.isNativePlatform() && App.addListener('backButton',back)
    return ()=>{
      document.removeEventListener('keydown',escape)
      window.removeEventListener('popstate',back)
      if (handle) handle.then(h=>h.remove()).catch(()=>{})
      if (history.state?.overlay===entry.id) history.back()
      if (entry.trigger?.isConnected) entry.trigger.focus({preventScroll:true})
    }
  },[entry])

  function open(turn,guidance) {
    if (!view || offline || entry) return
    const id=crypto.randomUUID()
    history.pushState({overlay:id},'')
    const source=reference(turn,view,guidance)
    setEntry({origin,id,fromChat:space!=='home',trigger:document.activeElement,threadId:space==='home'?null:thread,
      source,unavailable:!!turn && !source})
  }
  return <Navigation.Provider value={{open:view && !offline?open:null,visible,view}}>
    {children}
    {visible && <Suspense fallback={<p role="status" className="m-auto">Opening Perspective…</p>}>
      {offline && <div role="status" className="m-auto text-center p-4">
        <p>Reconnect to resume this private session.</p>
        <button className="assist-chip mt-3 min-h-[44px]" onClick={()=>setEntry(null)}>End session</button>
      </div>}
      <div className={offline?'hidden':'h-full'}>
        <Screen {...{owner,partner,entry,view}} exit={()=>setEntry(null)} />
      </div>
    </Suspense>}
  </Navigation.Provider>
}
