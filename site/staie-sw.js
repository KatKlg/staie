// The same data-only FCM messages go to Android and the web. Keep only
// navigation fields in the notification, never the Android reply ticket.
const app = self.registration.scope
const icon = '/assets/staie-192.png'
const routeKeys = ['kind', 'recipientUid', 'roomId', 'threadId', 'spaceId', 'turnId',
  'reference', 'exchangeId', 'capsuleId', 'activitySection', 'activityId', 'callId', 'requestId']

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

async function currentOwner() {
  const cache = await caches.open('staie-push')
  return (await cache.match('/app/push-owner'))?.text()
}

self.addEventListener('push', event => {
  const data = event.data?.json()?.data
  if (!data?.kind || !data.recipientUid) return
  event.waitUntil(showPush(data))
})

async function showPush(data) {
  if (data.recipientUid !== await currentOwner()) return
  const route = {}
  for (const key of routeKeys) {
    if (typeof data[key] === 'string') route[key] = data[key]
  }
  await self.registration.showNotification(data.title || 'staie', {
    body: data.body || '', icon, data: route,
  })
}

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(openActivity(event.notification.data))
})

async function openActivity(route) {
  if (!route?.recipientUid || route.recipientUid !== await currentOwner()) return
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const client = windows.find(window => window.url.startsWith(app))
  if (client) {
    try {
      await client.focus()
      client.postMessage({ type: 'staie-notification', route })
      return
    } catch { /* The window was closed during activation. */ }
  }
  // Keep account and room identifiers out of browser history and analytics.
  const cache = await caches.open('staie-push')
  const id = crypto.randomUUID()
  await cache.put('/app/push-route', Response.json({ id, route }))
  await self.clients.openWindow(app + '#notification=' + id)
}
