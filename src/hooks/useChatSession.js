// Device session only. A draft belongs to this user, link, room and thread.
// Keeping the scroll offset separate avoids persisting it in shared Firestore.
import { useLayoutEffect, useRef } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

const positions = new Map()
const assisted = new Set()

export function chatKey(owner,spaceId,threadId) {
  return JSON.stringify([owner.uid,owner.contactUid,owner.version,spaceId,threadId])
}

// The approved preview is the only Perspective text that can reach Chat.
export function appendAssistedDraft(owner,thread,text) {
  const key=chatKey(owner,thread.spaceId,thread.id)
  const store=useBridgeStore.getState()
  const draft=store.chatDrafts[key]
  assisted.add(key)
  store.setChatDraft(key,draft ? draft+'\n\n'+text : text)
}

export function useChatSession(key, scrollRef, turns, currentUserId) {
  const draftInput = useBridgeStore(s => s.chatDrafts[key] ?? '')
  const update = useBridgeStore(s => s.setChatDraft)
  const head = turns.at(-1)
  const opened = useRef(null)

  useLayoutEffect(() => {
    const node = scrollRef.current
    if (!node) return
    const saved = positions.get(key)
    const jumping = useBridgeStore.getState().jumpToTurnId != null
    if (!jumping) node.scrollTop = saved?.atEnd === false ? saved.offset : node.scrollHeight
    const remember = () => {
      if (!node.clientHeight) return
      positions.set(key, {
        offset: node.scrollTop,
        atEnd: node.scrollHeight - node.clientHeight - node.scrollTop < 50,
      })
    }
    node.addEventListener('scroll', remember, { passive: true })
    const observer = new ResizeObserver(() => {
      if (node.clientHeight && positions.get(key)?.atEnd !== false && !useBridgeStore.getState().jumpToTurnId) {
        node.scrollTop = node.scrollHeight
      }
    })
    observer.observe(node)
    return () => {
      remember()
      observer.disconnect()
      node.removeEventListener('scroll', remember)
    }
  }, [key, scrollRef])

  useLayoutEffect(() => {
    const changed = opened.current === key
    opened.current = key
    const node = scrollRef.current
    if (!changed || !node || useBridgeStore.getState().jumpToTurnId != null) return
    if (head?.user === currentUserId || positions.get(key)?.atEnd !== false) {
      node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
    }
  }, [key, head?.id, currentUserId, scrollRef])

  function setInput(text,fromAssistant=false) {
    if (fromAssistant) assisted.add(key)
    if (!text) assisted.delete(key)
    update(key,text)
  }
  return { draftInput, setInput, assisted:assisted.has(key), clearInput: () => setInput('') }
}
