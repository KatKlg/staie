import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { arrayRemove, arrayUnion, doc, setDoc } from 'firebase/firestore'
import { db } from './firebase'

// Android and opted-in web installations share users/{uid}/meta/push.

// One channel per notification type so each gets its own sound/vibration
// control in the phone's system settings. IDs are stable once shipped:
// Android freezes a channel's settings after creation, so changing defaults
// later means a NEW id.
export const PUSH_CHANNELS = {
  message: { id: 'staie_messages_v2', name: 'Messages', description: 'New messages' },
  exchange: { id: 'staie_exchange_v2', name: 'The Exchange', description: 'New asks and completions' },
  capsule: { id: 'staie_capsules_v2', name: 'Time Capsules', description: 'Sealed time capsules' },
  call: { id: 'staie_calls_v2', name: 'Calls', description: 'Incoming voice and video calls', importance: 5, vibration: true, sound: 'staie_ringtone' },
  reminder: { id: 'staie_reminders', name: 'Reminders', description: 'Gentle nudges about unanswered moments', importance: 4 },
  system: { id: 'staie_system', name: 'System', description: 'Account and pairing events', importance: 3 },
}

let lastToken = null
let actionsListener = null

// Use only an installation with current platform permission. This path
// never requests permission and never enrolls a device by itself.
export async function initiativeToken(uid) {
  if (import.meta.env.BASE_URL==='/app/') {
    const {webPushStatus}=await import('./webPush')
    return await webPushStatus(uid)==='on'?localStorage.getItem('staie-web-push-token'):null
  }
  if (Capacitor.getPlatform()!=='android' || (await PushNotifications.checkPermissions()).receive!=='granted') return null
  return lastToken
}

export function listenToPushActions() {
  if (Capacitor.getPlatform() !== 'android') return
  actionsListener ||= PushNotifications.addListener('pushNotificationActionPerformed', async (action) => {
    const data = action.notification?.data
    if (!data) return
    if (data.kind === 'call' && (data.action === 'answer' || data.action === 'decline')) {
      const { queueCallAction } = await import('./calls')
      queueCallAction(data.callId, data.action)
      return
    }
    const { queueDeepLink, queueQuickReply } = await import('./deepLinks')
    if (data.action === 'reply' && data.replyText) {
      queueQuickReply({ ...data, actionId: action.notification.id })
    } else {
      queueDeepLink(data)
    }
  }).catch((error) => {
    actionsListener = null
    console.warn('[push] could not listen for notification actions', error)
  })
  return actionsListener
}

export async function setupPushNotifications(uid, requestPermission = false) {
  if (import.meta.env.BASE_URL === '/app/') {
    return import('./webPush').then(web => web.refreshWebPush(uid))
      .catch(error => console.warn('[push] web refresh failed', error.code))
  }
  if (Capacitor.getPlatform() !== 'android') return
  try {
    await listenToPushActions()
    let perm = await PushNotifications.checkPermissions()
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
      if (!requestPermission) return
      perm = await PushNotifications.requestPermissions()
    }
    if (perm.receive !== 'granted') return

    for (const channel of Object.values(PUSH_CHANNELS)) {
      await PushNotifications.createChannel({
        id: channel.id,
        name: channel.name,
        description: channel.description,
        importance: channel.importance ?? 5, // IMPORTANCE_HIGH
        visibility: 1, // VISIBILITY_PUBLIC
        vibration: channel.vibration ?? true,
        lights: true,
        lightColor: '#9A7EF4',
        ...(channel.sound ? { sound: channel.sound } : {}),
      })
    }

    PushNotifications.addListener('registration', async (token) => {
      lastToken = token.value
      try {
        await setDoc(
          doc(db, 'users', uid, 'meta', 'push'),
          { tokens: arrayUnion(token.value), platform: 'android', updatedAt: new Date().toISOString() },
          { merge: true }
        )
      } catch (err) {
        console.error('[push] failed to save token', err)
      }
    })

    PushNotifications.addListener('registrationError', (err) => {
      console.error('[push] registration failed', err)
    })

    await PushNotifications.register()
  } catch (err) {
    console.error('[push] setup failed', err)
  }
}

export async function teardownPushNotifications(uid) {
  if (import.meta.env.BASE_URL === '/app/') {
    return import('./webPush').then(web => web.disableWebPush(uid))
      .catch(error => console.warn('[push] web cleanup failed', error.code))
  }
  if (Capacitor.getPlatform() !== 'android') return
  try {
    await PushNotifications.removeAllDeliveredNotifications()
    if (lastToken) {
      await setDoc(
        doc(db, 'users', uid, 'meta', 'push'),
        { tokens: arrayRemove(lastToken), updatedAt: new Date().toISOString() },
        { merge: true }
      )
      lastToken = null
    }
    await PushNotifications.removeAllListeners()
    actionsListener = null
  } catch (err) {
    console.error('[push] teardown failed', err)
  }
}
