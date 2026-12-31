import { useEffect, useRef } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { recordExperience } from '../lib/gemini'

// Presentation is a visible effect, not a generation, fetch or mount. Serialize
// follow-up events so a quick action cannot overtake the first impression.
const pending = new Map()
export function acknowledge(ticket, stage) {
  if (!ticket) return
  const state = useBridgeStore.getState()
  const id = ticket.reservationId
  const work = Promise.resolve(pending.get(id))
    .then(() => recordExperience(state,ticket,stage))
    .catch(() => {})
    .finally(() => { if (pending.get(id) === work) pending.delete(id) })
  pending.set(id,work)
}

export function useExperience(ticket) {
  const node = useRef(null)
  const {reservationId,task} = ticket || {}
  useEffect(() => {
    if (!node.current || !reservationId || !window.IntersectionObserver) return
    let visible = false
    const reveal = () => {
      if (!visible || document.hidden) return
      acknowledge({reservationId,task},'presented')
      stop()
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      reveal()
    })
    function stop() {
      observer.disconnect()
      document.removeEventListener('visibilitychange',reveal)
    }
    observer.observe(node.current)
    document.addEventListener('visibilitychange',reveal)
    return stop
  }, [reservationId,task])
  return node
}
