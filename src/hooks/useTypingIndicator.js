import { useEffect, useRef, useState } from 'react'
import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { coupleIdFor } from '../lib/firestoreSync'

const IDLE_MS = 2600
const REFRESH_MS = 1300
const EXPIRES_MS = 6000
const SESSION_KEY = 'staie-typing-session'
const ignore = () => {}

function typingSession() {
  const id = crypto.randomUUID()
  try {
    const saved = sessionStorage.getItem(SESSION_KEY)
    if (saved) return saved
    sessionStorage.setItem(SESSION_KEY, id)
  } catch { /* one identifier for this renderer if session storage is disabled */ }
  return id
}

export function useTypingIndicator({ userId, partnerId, spaceId, threadId = null, enabled }) {
  const sessionId = useRef(null)
  const writer = useRef({ note: ignore, stop: ignore })
  const [partnerTypingIn, setPartnerTypingIn] = useState(null)
  const roomId = enabled && userId && partnerId ? coupleIdFor(userId, partnerId) : null
  const scope = roomId && spaceId ? JSON.stringify([roomId, spaceId, threadId]) : null

  useEffect(() => {
    if (!scope) return
    sessionId.current ||= typingSession()
    const typing = collection(db, 'rooms', roomId, 'typing')
    const mine = doc(typing, `${userId}-${sessionId.current}`)
    let idleTimer, expiryTimer
    let published = false
    let lastWrite = 0

    const stop = () => {
      clearTimeout(idleTimer)
      if (!published) return
      published = false
      lastWrite = 0
      deleteDoc(mine).catch(ignore)
    }
    const note = (text) => {
      if (!text.trim() || document.visibilityState === 'hidden') {
        stop()
        return
      }
      clearTimeout(idleTimer)
      idleTimer = setTimeout(stop, IDLE_MS)
      if (Date.now() - lastWrite < REFRESH_MS) return
      lastWrite = Date.now()
      published = true
      setDoc(mine, { uid: userId, spaceId, threadId, updatedAt: serverTimestamp() }).catch(ignore)
    }
    writer.current = { note, stop }

    const unsubscribe = onSnapshot(query(typing, where('uid', '==', partnerId)), (snapshot) => {
      clearTimeout(expiryTimer)
      let until = 0
      for (const entry of snapshot.docs) {
        const signal = entry.data()
        if (signal.spaceId !== spaceId || signal.threadId !== threadId) continue
        const updated = signal.updatedAt?.toMillis()
        if (updated) until = Math.max(until, updated + EXPIRES_MS)
      }
      const remaining = Math.min(EXPIRES_MS, until - Date.now())
      setPartnerTypingIn(remaining > 0 ? scope : null)
      if (remaining > 0) expiryTimer = setTimeout(() => setPartnerTypingIn(null), remaining)
    }, () => {
      clearTimeout(expiryTimer)
      setPartnerTypingIn(null)
    })

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') stop()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', stop)

    return () => {
      unsubscribe()
      clearTimeout(expiryTimer)
      setPartnerTypingIn(null)
      stop()
      writer.current = { note: ignore, stop: ignore }
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', stop)
    }
  }, [scope, roomId, userId, partnerId, spaceId, threadId])

  return {
    partnerTyping: scope != null && partnerTypingIn === scope,
    noteTyping: (text) => writer.current.note(text),
    stopTyping: () => writer.current.stop(),
  }
}
