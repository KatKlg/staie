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
  useLayoutEffect(()=>()=>{ serial.current++ },[])
  const scope={sessionId,...(source && {source}),...(turns.length && {dependency:turns.at(-1).dependency})}
  async function ask() {
    if (!input.trim() || pending) return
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
        ...scope,previous,intent,latest:input,turnId:crypto.randomUUID(),
      })
      if (ticket!==serial.current) return
      setTurns([...turns,{...turn,...result}])
      setIntent('ask')
    } catch (e) {
      if (ticket!==serial.current) return
      setInput(turn.question)
      setError(e.details?.reason==='stale'?'This context has changed. Start fresh to continue.':
        'Staie couldn’t respond. Your words are still here. Try again.')
    } finally { if (ticket===serial.current) setPending(null) }
  }
  async function checkTarget(destination) {
    const ticket=++serial.current
    const result=await privateRequest(owner,view,'transfer',{...scope,destination})
    if (ticket!==serial.current) throw new Error('Cancelled')
    return result
  }
  return {input,setInput,intent,setIntent,turns,pending,error,ask,checkTarget}
}
