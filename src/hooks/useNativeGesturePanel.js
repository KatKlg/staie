// Mirror the active shared space for Android only. No chat or draft data is
// passed to Android, and the gesture ticket stays out of application stores.
import { useEffect, useState } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import { gestures } from '../../functions/gestures.mjs'

const panel = Capacitor.isPluginAvailable('GesturePanel') ? registerPlugin('GesturePanel') : null
const colors = { wave:0xf5cb79, hug:0xc4a0f3, thinking:0xbfc9fc, miss:0xababef, kiss:0xed91bd, love:0xf0d7fa }
const buttons = gestures.map(g => ({...g, color:colors[g.type]}))
let generation = 0

export async function clearGesturePanel() {
  generation++
  if (panel) await panel.sync({}).catch(() => {})
}

export function useNativeGesturePanel(partner) {
  const uid = useAuthStore(s => s.user?.uid)
  const status = useAuthStore(s => s.status)
  const profile = useAuthStore(s => s.profile)
  const identity = useAuthStore(s => s.contactIdentities[partner])
  const latest = useBridgeStore(s => panel && partner && s.play.nudges?.find(n =>
    (n.from === uid && n.to === partner) || (n.from === partner && n.to === uid)))
  const [access, setAccess] = useState(null)
  const linked = Boolean(uid && partner && !profile?.deletionAt && !profile?.blocked?.includes(partner))

  useEffect(() => {
    if (!panel || status === 'loading' || (status === 'signed-in' && !profile)) return
    if (!linked) {
      setAccess(null)
      void clearGesturePanel()
      return
    }
    const current = ++generation
    void panel.select({uid, partner}).catch(() => {})
    const refresh = async () => {
      try {
        const { fetchContactIdentity } = await import('../lib/accountSettings')
        const result = await fetchContactIdentity(partner, true)
        if (current !== generation) return
        if (!result.gestureTicket) return clearGesturePanel()
        setAccess({ ...result, uid, partner, current })
      } catch { /* Keep the last working pair offline. */ }
    }
    void refresh()
    const timer = setInterval(refresh, 12 * 3600000)
    window.addEventListener('online', refresh)
    return () => {
      generation++
      clearInterval(timer)
      window.removeEventListener('online', refresh)
    }
  }, [status, linked, uid, partner, !!profile])

  useEffect(() => {
    if (!linked || access?.current !== generation || access.uid !== uid || access.partner !== partner) return
    panel.sync({
      uid, partner, room:[uid,partner].sort().join('_'), ticket:access.gestureTicket,
      me:profile.displayName || profile.username, mine:profile.photoURL || '',
      name:identity?.name || access.name, photo:(identity || access).photoURL || '',
      gestures:buttons, type:latest?.type || '', incoming:latest?.to === uid,
      at:Date.parse(latest?.createdAt) || 0, event:latest?.id || '',
    }).catch(() => {})
  }, [linked, uid, partner, profile, identity, access, latest])
}
