import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

// Simulate the Android inbox. Auth and Firestore run against the same
// isolated linked accounts as the chat tests.
export function mockShareInbox() {
  const queue = [{ id:'cold', text:'A shared post', files:[] }]
  const listeners = new Map()
  window.enqueueShare = share => {
    queue.push(share)
    for (const listener of listeners.values()) listener()
  }
  window.Capacitor = {
    PluginHeaders:[{name:'IncomingShare',methods:[
      {name:'current',rtype:'promise'}, {name:'finish',rtype:'promise'},
      {name:'addListener',rtype:'callback'}, {name:'removeListener',rtype:'promise'},
    ]}],
    nativeCallback(name, method, options, callback) {
      const id = crypto.randomUUID()
      listeners.set(id, callback)
      return id
    },
    async nativePromise(name, method, options) {
      if (method === 'current') return queue[0] || {}
      if (method === 'finish' && queue[0]?.id === options.id) queue.shift()
      if (method === 'removeListener') listeners.delete(options.callbackId)
    },
    convertFileSrc: uri => uri.replace('content://', location.origin + '/_capacitor_content_/'),
  }
}

async function persisted(collection, text) {
  for (let i=0; i<50; i++) {
    const rows = await collection.where('text','==',text).get()
    if (rows.size) {
      assert.equal(rows.size,1)
      return rows.docs[0].data()
    }
    await delay(150)
  }
  assert.fail('Share was not persisted')
}

export async function checkIncomingShares({ page, target, room, threadId, uid }) {
  // The Firebase emulator injects a fixed banner over bottom-sheet buttons.
  await page.locator('.firebase-emulator-warning').evaluateAll(nodes => nodes.forEach(node => node.remove()))
  const dialog = page.getByRole('dialog',{ name:'Share to Jstel' })
  const choose = name => dialog.getByText(name,{exact:true}).first().click()
  const send = async () => {
    await choose('Send')
    await dialog.waitFor({state:'hidden'})
  }
  const enqueue = share => page.evaluate(item => window.enqueueShare(item),share)
  const newThread = async name => {
    await choose('Photos')
    await choose('+ New thread in Photos')
    await dialog.getByPlaceholder('Thread name').fill(name)
    await choose('Next')
  }
  await choose('Deep')
  await choose('Little things')
  const message = dialog.getByLabel('Shared message')
  assert.equal(await message.inputValue(),'A shared post')
  await message.fill('Edited post')
  await send()
  await page.getByText('Edited post',{exact:true}).first().waitFor()
  const first = await persisted(room.collection('turns'),'Edited post')
  assert.equal(first.threadId,threadId)
  assert.equal(first.user,uid)
  const draft = page.getByPlaceholder(/Message as/)
  await draft.fill('Unsent draft')
  await enqueue({ id:'cancel', text:'Never send', files:[] })
  await newThread('Discard me')
  await enqueue({ id:'bad', unavailable:true })
  await enqueue({ id:'next', text:'New photo thread', files:[] })
  const close = dialog.getByRole('button',{name:'Close'})
  await close.click()
  await dialog.getByRole('alert').waitFor()
  await close.click()
  assert.equal(await draft.inputValue(),'Unsent draft')
  await newThread('Shared memories')
  assert.equal(await message.inputValue(),'New photo thread')
  await send()
  await page.getByText('New photo thread',{exact:true}).first().waitFor()
  const last = await persisted(room.collection('turns'),'New photo thread')
  assert.equal(last.spaceId,'photos')
  const threads = await room.collection('threads').get()
  assert.equal(threads.size,2)
  assert.equal(threads.docs.find(t => t.id === last.threadId)?.data().name,'Shared memories')
  assert.equal((await room.collection('turns').get()).size,3)

  // Keep the Storage SDK and uploader, intercept only the HTTP boundary.
  const image = { contentType:'image/png', path:'site/assets/ic_launcher_round.png' }
  const uploaded = []
  await page.route('**/_capacitor_content_/**', route => route.fulfill(image))
  await page.route('https://firebasestorage.googleapis.com/**', route => {
    const request = route.request()
    const url = new URL(request.url())
    const headers = {
      'access-control-allow-origin':'*',
      'access-control-allow-methods':'GET,POST,OPTIONS',
      'access-control-allow-headers':request.headers()['access-control-request-headers'] || '*',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status:204, headers })
    if (url.searchParams.get('alt') === 'media') return route.fulfill({...image,headers})
    const name = url.searchParams.get('name') || decodeURIComponent(url.pathname.split('/o/')[1])
    if (request.method() === 'POST') uploaded.push(name)
    return route.fulfill({headers,json:{ name, bucket:url.pathname.split('/')[3], contentType:'image/png', downloadTokens:'example' }})
  })
  const photo = name => ({uri:'content://test/' + name,name,type:'image/png'})
  await enqueue({ id:'photos',text:'Pair',files:[photo('one.png'),photo('two.png')] })
  await choose('Deep')
  await choose('Little things')
  await dialog.getByAltText('two.png').waitFor()
  assert.equal(uploaded.length,0)
  await send()
  const pair = await persisted(room.collection('turns'),'Pair')
  assert.equal(pair.threadId,threadId)
  assert.equal(uploaded.length,2)
  assert.ok(uploaded.every(path => path.startsWith('users/' + uid + '/media/')))
  const photos = (await room.collection('turns').get()).docs.map(doc => doc.data()).filter(t => t.kind === 'image')
  assert.equal(photos.length,2)
  assert.ok(photos.every(t => uploaded.includes(t.storagePath) && t.threadId === threadId))
  assert.deepEqual(photos.map(t => t.text).sort(),['','Pair'])
  assert.equal(await draft.inputValue(),'Unsent draft')
  console.log('PASS',target,'share after login, existing thread, draft, queued shares, cancel, invalid share, new Photos thread, captioned pair')
}
