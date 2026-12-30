// MARK: - Only trusted server results update shared play. A signal contains no game data.
import { useState, useRef, useCallback, useEffect } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, db, firebaseApp } from '../../lib/firebase'
import { getSelectedContactUid } from '../../lib/workspaceSelection'
import { useBridgeStore } from '../../stores/useBridgeStore'

const invoke=httpsCallable(getFunctions(firebaseApp,'europe-west1'),'playExperience')
export const current=({uid,contactUid,generation})=>auth.currentUser?.uid===uid &&
  getSelectedContactUid(uid)===contactUid && useBridgeStore.getState().experienceSession?.generation===generation

export async function playCall(owner,action,payload={},operationId=crypto.randomUUID()) {
  const {contactUid,generation}=owner
  const body={version:1,contactUid,generation,action,operationId,payload}
  for(let n=0;n<2 && current(owner);n++) {
    try {
      const result=await invoke(body)
      if (current(owner)) return result.data
      break
    } catch (e) {
      if (n || !['functions/unavailable','functions/internal','functions/deadline-exceeded'].includes(e.code)) throw e
    }
  }
  throw new Error('Session changed')
}

export function useExperiencePlay(owner,initial) {
  const [key,setKey]=useState(initial||null)
  const [view,setView]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const retry=useRef(null),active=useRef(false),serial=useRef(0)
  const refresh=useCallback(async()=>{
    const ticket=++serial.current
    try {
      const result=await playCall(owner,key?'get':'list',key?{key}:{})
      if (ticket===serial.current) setView(result)
    } catch {
      if (ticket===serial.current) {
        setView(null)
        setError('This experience is unavailable. Check your connection or return to Experiences.')
      }
    }
  },[key,owner])
  useEffect(()=>{
    const off=onSnapshot(doc(db,'aiViews',owner.uid,'plays',owner.contactUid),()=>refresh(),()=>setView(null))
    const resume=()=>{ if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange',resume)
    window.addEventListener('online',resume)
    return ()=>{++serial.current;off();window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume)}
  },[refresh])
  useEffect(()=>{
    if (view?.status!=='playing') return
    const time=[view.available,view.deadline].find(v=>v>Date.now())
    if (time) {
      const timer=setTimeout(refresh,Math.min(time-Date.now()+100,2147483640))
      return ()=>clearTimeout(timer)
    }
  },[view,refresh])
  const open=id=>{ setView(null); setError(''); setKey(id) }
  async function act(action,payload) {
    if (active.current) return false
    active.current=true
    setBusy(true);setError('')
    const signature=JSON.stringify([action,payload])
    if (retry.current?.signature!==signature) retry.current={signature,id:crypto.randomUUID()}
    try {
      const result=await playCall(owner,action,payload,retry.current.id)
      retry.current=null
      if (result.quiet) setError('No new idea this time.')
      if (result.key && result.key!==key) open(result.key)
      else await refresh()
      return result
    } catch(e) {
      if (e.details?.reason==='stale') await refresh()
      setError(e.details?.reason==='permission-denied'?'This action isn’t available with the current permissions.':
        e.details?.reason==='stale'?'The game changed. Check the latest move.':'Couldn’t finish that. Please try again.')
      return false
    } finally {active.current=false;setBusy(false)}
  }
  return {owner,key,open,view,setView,act,busy,error,setError,refresh}
}
