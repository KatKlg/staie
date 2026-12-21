// Run with node --test tests/chatLinks.test.mjs. No network or real users.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { linkPlayer, messageLinks } from '../functions/links/messageLinks.mjs'
import { readPublic, resolvePublic } from '../functions/links/publicPage.mjs'
import { messagePreview, previewPage } from '../functions/links/preview.mjs'
import { fixture } from './assistanceFixture.mjs'

test('keeps message text intact around links, punctuation, query strings and Unicode', () => {
  const text = 'Να ❤️ (https://example.com/ένα_(δύο)).\nwww.staie.app/a?x=3&y=4! example.org'
  const items = messageLinks(text)
  assert.deepEqual(items.map(i => text.slice(i.index,i.lastIndex)),
    ['https://example.com/ένα_(δύο)','www.staie.app/a?x=3&y=4','example.org'])
  assert.equal(items[1].href,'https://www.staie.app/a?x=3&y=4')
  assert.equal(items[2].href,'https://example.org/')
  assert.equal(messageLinks('a.com a.com b.com c.com d.com').filter(i=>i.card).length,3)
  assert.equal(messageLinks('a.com a.com b.com c.com d.com').length,5)
})
test('links admit only web schemes without credentials', () => {
  assert.deepEqual(messageLinks('data:text/html,hi file:///etc/passwd javascript:alert(1) ftp://bad.com user@mail.com http://a:b@bad.com'),[])
})
test('embeds use only supported provider IDs, media links and trusted hosts', () => {
  const videos = ['youtu.be/M7lc1UVf-VE','m.youtube.com/watch?v=M7lc1UVf-VE','youtube.com/shorts/M7lc1UVf-VE']
  for (const address of videos) assert.equal(linkPlayer('https://' + address).id,'M7lc1UVf-VE')
  assert.match(linkPlayer('https://youtu.be/M7lc1UVf-VE?t=1m5s').src,/start=65$/)
  assert.equal(linkPlayer('https://youtube.com.example.org/watch?v=M7lc1UVf-VE'),null)
  assert.equal(linkPlayer('https://youtube.com/watch?v=%22onload=3'),null)
  assert.equal(linkPlayer('https://open.spotify.com/intl-el/track/1abc?si=xyz').src,'https://open.spotify.com/embed/track/1abc')
  assert.equal(linkPlayer('https://vimeo.com/123456').provider,'Vimeo')
  assert.equal(linkPlayer('https://www.tiktok.com/@name/video/123456').provider,'TikTok')
  assert.equal(linkPlayer('https://soundcloud.com/user/song').provider,'SoundCloud')
  assert.equal(linkPlayer('https://example.com/abc.MP4?version=1').kind,'video')
  assert.equal(linkPlayer('https://example.com/abc.m4a#t=12').kind,'audio')
  assert.equal(linkPlayer('https://example.com/a?file=song.mp3'),null)
})

test('filters private networks, unusual ports and sensitive actions before fetching', async()=>{
  for (const href of ['file:///tmp/a','http://[::1]/','http://2130706433/','http://169.254.169.254/',
    'http://site.local/','https://example.org:3456/','https://example.org/?token=value','https://example.org/unsubscribe']) {
    await assert.rejects(resolvePublic(new URL(href),async()=>['8.8.8.8']))
  }
  await assert.rejects(resolvePublic(new URL('https://example.org'), async()=>['8.8.8.8','192.168.10.11']))
})

test('pins the public address and checks redirects before making another request',async()=>{
  let calls = 0
  const get = async (url,address) => {
    calls++
    assert.equal(address,'8.8.8.8')
    return Object.assign(Readable.from([]),{statusCode:302, headers:{location:'http://127.0.0.1/'}})
  }
  await assert.rejects(readPublic('https://example.org',new AbortController().signal,get,async()=>['8.8.8.8']))
  assert.equal(calls,1)
})

test('Open Graph data stays text and remote images must be bounded raster data',async()=>{
  const read = async href => href.endsWith('art.jpg')
    ? {href,type:'image/jpeg',body:Buffer.from([255,216,255,1])}
    : {href,type:'text/html',body:Buffer.from('<title>Title</title><meta property="og:title" content="One &amp; two"><meta name="description" content="Hello"><meta property="og:image" content="./art.jpg"><body><script>Hello()</script>')}
  const result = await previewPage('https://example.org/article',read)
  assert.deepEqual(result,{title:'One & two',description:'Hello',image:'data:image/jpeg;base64,/9j/AQ=='})
  const denied = await previewPage('https://example.org/art.jpg',async()=>({type:'image/jpeg',body:Buffer.from('<html>')}))
  assert.equal(denied.image,'')
  const over = await readPublic('https://example.org',new AbortController().signal,
    async()=>Object.assign(Readable.from([Buffer.alloc(500000)]),{statusCode:200,headers:{'content-type':'image/png'}}),async()=>['8.8.8.8'])
  assert.equal(over,null)
})

test('previews use only links from the signed-in viewer’s stored turn in the active room',async()=>{
  const href = 'https://example.com/story'
  const {db, records} = fixture([['B',href]])
  const calls = []
  const run = (input={},uid='A') => messagePreview({uid,db,input:{contactUid:'B',turnId:'m0',href,...input},
    fail:code=>new Error(code),fetchPreview:async address=>{calls.push(address);return {title:'Story'}}})
  await assert.rejects(run({},null),/unauthenticated/)
  await assert.rejects(run({turnId:'../m0'}),/invalid-argument/)
  await assert.rejects(run({contactUid:'C'}),/permission-denied/)
  assert.deepEqual(await run({href:'https://example.com/unsent'}),{pending:true})
  assert.deepEqual(await run(),{title:'Story'})
  records['rooms/A_B/turns/m0'].text = 'edited'
  assert.deepEqual(await run(),{pending:true})
  records['users/B/meta/profile'].blocked = ['A']
  await assert.rejects(run(),/permission-denied/)
  assert.deepEqual(calls,[href])
})
