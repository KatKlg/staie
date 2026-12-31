import { Capacitor } from '@capacitor/core'
import { useBridgeStore } from '../stores/useBridgeStore'
import { getSelectedContactUid } from './workspaceSelection'
import { coupleIdFor } from './firestoreSync'

// "Unanswered moment" reminders — fully local, no server. When a partner
// message sits without a reply for REMINDER_DELAY_MS, the OS fires one quiet
// notification on the reminders channel. Replying (any new turn from me)
// cancels everything pending; notifications already fired are history.
//
// Pending reminders are reconciled against the store on every change, so an
// app restart never leaves a stale reminder behind: anything scheduled whose
// turn has since been answered is cancelled on the next sweep.

const REMINDER_DELAY_MS = 24 * 3600 * 1000
const CHANNEL_ID = 'staie_reminders'
let refreshActiveReminders = null

// Stable per-turn id inside the local-notification id space (ongoing call
// uses 42001, so reminders take their own band).
function notifIdFor(turnId) {
  let h = 0
  for (let i = 0; i < turnId.length; i++) h = (h * 31 + turnId.charCodeAt(i)) | 0
  return 100000 + Math.abs(h % 900000)
}

async function reconcile(LocalNotifications) {
  const { turns, currentUserId, participants, managedReminders } = useBridgeStore.getState()
  if (!currentUserId) return
  const contactUid = getSelectedContactUid(currentUserId)
  const roomId = contactUid ? coupleIdFor(currentUserId, contactUid) : ''

  const myLatest = turns.reduce((max, t) => {
    const at = t.user === currentUserId && t.createdAt ? new Date(t.createdAt).getTime() : 0
    return at > max ? at : max
  }, 0)

  // Partner turns newer than my last reply, oldest first.
  const managed = managedReminders?.uid===currentUserId && managedReminders.contactUid===contactUid
  const unanswered = (managed ? [] : turns)
    .filter((t) => t.user && t.user !== currentUserId && t.createdAt && new Date(t.createdAt).getTime() > myLatest)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
  const unansweredIds = new Set(unanswered.map((t) => t.id))

  const pending = (await LocalNotifications.getPending()).notifications
    .filter((n) => n.channelId === CHANNEL_ID)

  // Cancel reminders for turns that got answered.
  const stale = pending.filter((n) => !unansweredIds.has(n.extra?.turnId))
  if (stale.length) await LocalNotifications.cancel({ notifications: stale.map((n) => ({ id: n.id })) })

  // One reminder per unanswered turn, at message-time + delay. Turns whose
  // moment already passed stay silent — the bell feed shows them instead.
  const pendingIds = new Set(pending.map((n) => n.id))
  const now = Date.now()
  const toSchedule = []
  for (const turn of unanswered) {
    const fireAt = new Date(turn.createdAt).getTime() + REMINDER_DELAY_MS
    if (fireAt <= now) continue
    const id = notifIdFor(turn.id)
    if (pendingIds.has(id)) continue
    const name = participants.find((p) => p.id === turn.user)?.name || 'Your person'
    toSchedule.push({
      id,
      channelId: CHANNEL_ID,
      title: `${name} is waiting 💜`,
      body: turn.text ? `“${turn.text.slice(0, 80)}”` : 'They sent you something — a moment to reconnect.',
      schedule: { at: new Date(fireAt) },
      extra: { turnId: turn.id, spaceId: turn.spaceId || '', threadId: turn.threadId || '', roomId, recipientUid: currentUserId },
    })
  }
  if (toSchedule.length) await LocalNotifications.schedule({ notifications: toSchedule })
}

export async function listenToReminderActions() {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.addListener('localNotificationActionPerformed', async (action) => {
      const extra = action.notification?.extra
      if (!extra?.turnId) return
      const { queueDeepLink } = await import('./deepLinks')
      queueDeepLink({ ...extra, kind: 'message' })
    })
  } catch (error) {
    console.warn('[reminders] could not listen for notification actions', error)
  }
}

export function setupReminders() {
  if (!Capacitor.isNativePlatform()) return () => {}

  let LocalNotifications = null
  let ready = false
  const initialize = async () => {
    try {
      ;({ LocalNotifications } = await import('@capacitor/local-notifications'))
      const perm = await LocalNotifications.checkPermissions()
      if (perm.display !== 'granted') return
      if (!ready) {
        await LocalNotifications.createChannel({
          id: CHANNEL_ID,
          name: 'Reminders',
          description: 'Gentle nudges about unanswered moments',
          importance: 3, // IMPORTANCE_DEFAULT: sound, no heads-up
        })
      }
      await reconcile(LocalNotifications)
      ready = true
    } catch (err) {
      console.warn('[reminders] setup failed', err)
    }
  }
  refreshActiveReminders = initialize
  void initialize()

  const unsubscribe = useBridgeStore.subscribe((state, prev) => {
    if (!ready || (state.turns === prev.turns && state.managedReminders === prev.managedReminders)) return
    reconcile(LocalNotifications).catch((err) => console.warn('[reminders] reconcile failed', err))
  })

  return () => {
    unsubscribe()
    if (refreshActiveReminders === initialize) refreshActiveReminders = null
  }
}

export function refreshReminders() {
  return refreshActiveReminders?.()
}
