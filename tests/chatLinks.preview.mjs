// Run tests/assistance.preview.mjs --all --links with the existing isolated
// Firebase demo. Requests use public documentation samples, never real turns.
import assert from 'node:assert/strict'

// MARK: - A one-second silent WAV for testing native media playback locally
export function sampleAudio() {
  const size = 8000
  const body = Buffer.alloc(44 + size,128)
  body.write('RIFF',0)
  body.writeUInt32LE(size + 36,4)
  body.write('WAVEfmt ',8)
  for (const [offset, value] of [[16,16],[24,size],[28,size],[40,size]]) body.writeUInt32LE(value, offset)
  for (const [offset, value] of [[20,1],[22,1],[32,1],[34,8]]) body.writeUInt16LE(value,offset)
  body.write('data',36)
  return { status:200, contentType:'audio/wav', body }
}

export async function checkChatLinks({page,target,previews,capture}) {
  if (target === 'web') await page.setViewportSize({width:1150,height:800})
  const composer = page.locator('.chat-composer textarea').last()
  const url = 'https://youtu.be/M7lc1UVf-VE?t=12'
  const text = 'Take a look (' + url + ').'
  await composer.fill(text)
  await page.locator('.chat-composer').getByText('YouTube',{exact:true}).waitFor()
  assert.equal(previews.length,0)
  await capture('draft-link')
  await composer.press('Enter')
  const link = page.locator('a.chat-link').first()
  await link.waitFor()
  assert.equal(await link.getAttribute('href'), url)
  assert.equal(await link.evaluate(a=>a.parentElement.textContent), text)
  const card = page.locator('.chat-link-card').first()
  await card.locator('img').waitFor()
  assert.ok(previews.includes(url))
  assert.equal(await card.locator('iframe').count(),0)
  assert.match(await card.textContent(), /YouTube/)
  await capture('sent-link')
  const play = page.getByRole('button',{name:'Play YouTube in chat'})
  await play.tap()
  const frame = page.locator('.chat-link-player iframe')
  await frame.waitFor()
  assert.match(await frame.getAttribute('src'),/youtube-nocookie\.com\/embed\/M7lc1UVf-VE.*start=12/)
  assert.ok((await frame.boundingBox()).width >= 200)
  await frame.contentFrame().locator('#movie_player').waitFor()
  const player = page.frames().find(item=>item.url().includes('youtube-nocookie.com/embed/'))
  await player.waitForFunction(()=>document.querySelector('video')?.currentTime > 12)
  await capture('youtube-link')
  assert.equal(await page.getByText(/^Local /).count(),0)
  await page.getByRole('button',{name:'Close player'}).tap()
  assert.equal(await frame.count(),0)
  await composer.fill('https://example.com/ more here https://sample.example/clip.wav')
  await composer.press('Enter')
  await page.getByText('Example Domain',{exact:true}).first().waitFor()
  assert.equal(await page.locator('a.chat-link').count(),3)
  const original = page.url()
  const [outside] = await Promise.all([page.waitForEvent('popup'),page.locator('a.chat-link').nth(1).tap()])
  assert.equal(outside.url(),'https://example.com/')
  await outside.close()
  assert.equal(page.url(),original)
  await page.getByRole('button',{name:'Play audio in chat'}).tap()
  await page.waitForFunction(()=>document.querySelector('.chat-link-player audio')?.currentTime > 0)
  await capture('playing-link')
  for (const width of [320,375,430,1160]) {
    await page.setViewportSize({width,height:760})
    await page.waitForTimeout(220)
    assert.ok(await page.locator('.chat-link-card').evaluateAll(cards=>cards.every(card=>{
      const rect=card.getBoundingClientRect()
      return rect.left >= 0 && rect.right <= innerWidth && card.scrollWidth <= card.clientWidth + 1
    })), 'Preview fits at ' + width)
  }
  const row = page.locator('[data-turn-id]').last()
  await row.locator('.chat-link').first().click({button:'right'})
  await page.getByRole('button',{name:'Edit',exact:true}).click()
  await row.locator('textarea').fill('Revised text')
  await row.getByRole('button',{name:'Save',exact:true}).click()
  await page.locator('.chat-link-player').waitFor({state:'detached'})
  assert.equal(await row.locator('a.chat-link, .chat-link-card').count(),0)
  await link.click({button:'right'})
  await page.getByRole('button',{name:'Select messages',exact:true}).click()
  await page.getByText('1 selected',{exact:true}).waitFor()
  assert.equal(await page.locator('a.chat-link, .chat-link-card').count(),0)
  console.log('PASS',target,'draft isolation, sent metadata, playback, external navigation, sizing, edits and selection')
}
