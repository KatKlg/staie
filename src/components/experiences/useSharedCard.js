import { useState, useRef } from 'react'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { acknowledge } from '../../hooks/useExperience'
import { current, playCall } from './useExperiencePlay'

export function useSharedCard() {
  const owner=useBridgeStore(s=>s.experienceSession)
  const [failed,setFailed]=useState(false)
  const [busy,setBusy]=useState(false)
  const retry=useRef(null)
  const open=async(payload,ticket)=>{
    if (busy) return
    const signature=JSON.stringify(payload)
    if (retry.current?.signature!==signature) retry.current={id:crypto.randomUUID(),signature}
    setBusy(true)
    setFailed(false)
    try {
      const {key}=await playCall(owner,'card',payload,retry.current.id)
      if (!current(owner)) return
      acknowledge(ticket,'accepted')
      useBridgeStore.getState().openHomeActivity({section:'silly',id:key})
    } catch {setFailed(true)}
    finally {setBusy(false)}
  }
  return {open,busy,failed,enabled:owner?.engine}
}
