import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const app = 'https://getstaie.web.app/app/'
const data = {
  kind: 'message', title: 'Rin', body: 'See you soon', roomId: 'private-room', recipientUid: 'sam',
  threadId: 'test-thread', turnId: 'test-message', replyTicket: 'private', action: 'reply',
}

function fixture() {
  const handlers = {}
  const stored = new Map([['/app/push-owner', new Response('sam')]])
  const cache = {
    match: key => stored.get(key)?.clone(),
    put: (key, value) => stored.set(key, value),
  }
  const state = { windows: [], shown: [], opened: [], stored }
  const self = {
    addEventListener(name, fn) { handlers[name] = fn },
    registration: {
      scope: app,
      showNotification(title, options) { state.shown.push({ title, ...options }) },
    },
    clients: {
      matchAll: () => state.windows,
      openWindow: url => state.opened.push(url),
    },
  }
  runInNewContext(readFileSync('site/staie-sw.js', 'utf8'), { self, crypto, Response, caches: { open: () => cache } })
  function dispatch(type, event) {
    let task
    handlers[type]({ ...event, waitUntil(promise) { task = promise } })
    return task
  }
  state.push = value => dispatch('push', { data: { json: () => ({ data: value }) } })
  state.click = () => dispatch('notificationclick', { notification: { ...state.shown[0], close() {} } })
  return state
}

test('permission is tied to the opted-in account even with a queued push after sign-out', async () => {
  const s = fixture()
  await s.push({ ...data, recipientUid: 'another' })
  assert.equal(s.shown.length, 0)
  await s.push(data)
  s.stored.clear()
  await s.push(data)
  await s.click()
  assert.equal(s.shown.length, 1)
  assert.equal(s.opened.length, 0)
})

test('warm tap reuses the app, skips the landing page and only passes navigation data', async () => {
  const s = fixture()
  const messages = []
  s.windows.push({ url: 'https://getstaie.web.app/' }, { url: app, focus() {}, postMessage: m => messages.push(m) })
  await s.push(data)
  await s.click()
  assert.equal(s.shown[0].title, data.title)
  assert.equal(s.shown[0].body, data.body)
  assert.equal(messages[0].type, 'staie-notification')
  assert.deepEqual({ ...messages[0].route }, {
    kind: data.kind, roomId: data.roomId, recipientUid: data.recipientUid, threadId: data.threadId, turnId: data.turnId,
  })
  assert.equal(s.opened.length, 0)
})

test('cold tap opens only the app with an opaque marker and keeps event details local', async () => {
  const s = fixture()
  await s.push({ ...data, kind: 'exchange', exchangeId: 'ask' })
  await s.click()
  const { id, route } = await s.stored.get('/app/push-route').json()
  assert.equal(s.opened[0], app + '#notification=' + id)
  assert.equal(route.exchangeId, 'ask')
  assert.equal(route.replyTicket, undefined)
  assert.equal(route.body, undefined)
})
