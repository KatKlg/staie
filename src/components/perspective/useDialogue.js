// MARK: - Ephemeral conversation. No shared store, typing event or disk cache.
import { useLayoutEffect, useRef, useState } from 'react'
import { privateRequest } from '../../lib/intelligence/perspective'

export default function useDialogue(owner,view,source,{input,setInput}) {
  const [sessionId]=useState(()=>crypto.randomUUID())
  const [turns,setTurns]=useState([])
  const [pending,setPending]=useState(null)
  const [intent,setIntent]=useState('ask')
  const [error,setError]=useState('')
  const serial=useRef(0)
  const retry=useRef(null)
  const active=useRef(null)
  useLayoutEffect(()=>()=>{
    serial.current++
    if (active.current && view.effective.history) {
      privateRequest(owner,view,'cancel',{sessionId,turnId:active.current}).catch(()=>{})
    }
  },[])
  const scope={sessionId,...(source && {source}),...(turns.length && {dependency:turns.at(-1).dependency})}
  async function ask() {
    if (!input.trim() || pending || active.current) return
    const prior=retry.current
    const turnId=prior?.input===input && prior.intent===intent ? prior.turnId:crypto.randomUUID()
    retry.current={turnId,input,intent}
    active.current=turnId
    const ticket=++serial.current
    const turn={question:input,intent}
    setPending(turn)
    setInput('')
    setError('')
    try {
      // Retain the initial goal and the latest exchanges within a bounded window.
      const window=turns.length>6?[turns[0],...turns.slice(-5)]:turns
      const previous=window.map(({question,intent,answer,wording})=>({question,intent,answer,...(wording && {wording})}))
      const result=await privateRequest(owner,view,'ask',{
        ...scope,previous,intent,latest:input,turnId,
      })
      if (ticket!==serial.current) return
      retry.current=null
      setTurns([...turns,{...turn,...result}])
      setIntent('ask')
    } catch (e) {
      if (ticket!==serial.current) return
      setInput(turn.question)
      setError(e.details?.reason==='stale'?'This context has changed. Start fresh to continue.':
        'Staie couldn’t respond. Your words are still here. Try again.')
    } finally {
      if (ticket===serial.current) { active.current=null; setPending(null) }
    }
  }
  async function checkTarget(destination) {
    const ticket=++serial.current
    const result=await privateRequest(owner,view,'transfer',{...scope,destination})
    if (ticket!==serial.current) throw new Error('Cancelled')
    return result
  }
  return {input,setInput,intent,setIntent,turns,pending,error,ask,checkTarget}
}
