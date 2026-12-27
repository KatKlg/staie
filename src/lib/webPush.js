import { arrayRemove, arrayUnion, doc, setDoc } from 'firebase/firestore'
import { auth, db, firebaseApp } from './firebase'

// One installation is shared by tabs on this origin. Remember consent only
// for the account that turned it on, even if the browser permission persists.
const ownerKey = '/app/push-owner'
const tokenKey = 'staie-web-push-token'
const pushDoc = uid => doc(db, 'users', uid, 'meta', 'push')
const supported = () => window.isSecureContext && 'serviceWorker' in navigator &&
  'caches' in window && 'PushManager' in window && 'Notification' in window

let registration
function worker() {
  registration ||= navigator.serviceWorker.register('/staie-sw.js', { scope: '/app/' })
    .then(() => navigator.serviceWorker.ready)
    .catch(error => { registration = null; throw error })
  return registration
}

async function owner() {
  const cache = await caches.open('staie-push')
  return (await cache.match(ownerKey))?.text()
}

export async function webPushStatus(uid) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (ios && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches) return 'install'
  if (!supported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.permission === 'granted' && await owner() === uid ? 'on' : 'off'
}

function removeToken(uid, token) {
  return setDoc(pushDoc(uid), { tokens: arrayRemove(token) }, { merge: true })
}

let generation = 0

async function subscribe(uid) {
  const request = ++generation
  const [serviceWorkerRegistration, messaging] = await Promise.all([worker(), import('firebase/messaging')])
  if (!await messaging.isSupported()) throw new Error('Unsupported browser')
  if (request !== generation || auth.currentUser?.uid !== uid || Notification.permission !== 'granted') return
  const token = await messaging.getToken(messaging.getMessaging(firebaseApp), {
    serviceWorkerRegistration,
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
  })
  if (!token) throw new Error('Missing notification token')
  if (request !== generation || auth.currentUser?.uid !== uid) return
  const previous = localStorage.getItem(tokenKey)
  await setDoc(pushDoc(uid), {
    tokens: arrayUnion(token), updatedAt: new Date().toISOString(),
  }, { merge: true })
  if (request !== generation || auth.currentUser?.uid !== uid) {
    if (auth.currentUser?.uid === uid && !await owner()) await removeToken(uid, token)
    return
  }
  localStorage.setItem(tokenKey, token)
  const cache = await caches.open('staie-push')
  await cache.put(ownerKey, new Response(uid))
  if (previous && previous !== token) await removeToken(uid, previous)
}

export async function enableWebPush(uid) {
  // Safari requires the permission call to be in the button's activation.
  if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return
  await subscribe(uid)
}

export async function disableWebPush(uid) {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return
  ++generation
  const previousOwner = await owner()
  if (!previousOwner || (uid && previousOwner !== uid)) return
  const token = localStorage.getItem(tokenKey)
  localStorage.removeItem(tokenKey)
  await caches.delete('staie-push')
  const reg = await navigator.serviceWorker.getRegistration('/app/')
  const tasks = []
  if (reg?.pushManager) {
    tasks.push(reg.getNotifications().then(items => items.forEach(item => item.close())))
    tasks.push(reg.pushManager.getSubscription().then(subscription => subscription?.unsubscribe()))
  }
  if (token && auth.currentUser?.uid === previousOwner) tasks.push(removeToken(previousOwner, token))
  // Losing connectivity must never hold sign-out open. The worker's account
  // check already prevents queued notifications from reaching this device.
  await Promise.race([Promise.allSettled(tasks), new Promise(resolve => setTimeout(resolve, 2500))])
}

export async function refreshWebPush(uid) {
  if (!supported()) return
  const previous = await owner()
  if (!previous) return
  if (previous !== uid || Notification.permission !== 'granted') return disableWebPush(previous)
  await subscribe(uid)
}

export function startWebPush() {
  if (!('serviceWorker' in navigator)) return
  worker().catch(error => console.warn('[push] worker unavailable', error.code))
  auth.onAuthStateChanged(user => {
    if (!user || user.isAnonymous) disableWebPush().catch(() => {})
  })
  const open = async route => {
    if (!route?.recipientUid || !route.kind || route.action || route.recipientUid !== await owner()) return
    const { queueDeepLink } = await import('./deepLinks')
    queueDeepLink(route)
  }
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'staie-notification') void open(event.data.route)
  })
  async function openPending() {
    const prefix = '#notification='
    if (!location.hash.startsWith(prefix)) return
    const id = location.hash.slice(prefix.length)
    history.replaceState(history.state, '', location.pathname + location.search)
    const cache = await caches.open('staie-push')
    const pending = await (await cache.match('/app/push-route'))?.json()
    if (pending?.id !== id) return
    await cache.delete('/app/push-route')
    await open(pending.route)
  }
  window.addEventListener('hashchange', openPending)
  void openPending()
}
