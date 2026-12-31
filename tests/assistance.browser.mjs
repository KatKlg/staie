// Local, isolated UI checks. Stub the callable transport and unrelated network
// side effects only in this test server. See assistance.live.mjs for real inference.
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { skills } from '../functions/assistance/skills.mjs'

const isolated = process.argv.includes('--standalone')
const adapter = `
import { presentation } from '/functions/assistance/skills.mjs'
export function watchAssistance(owner, publish) {
  window.publishSettings = publish
  publish(window.settings)
  return () => {}
}
export async function saveAssistance(owner, record) {
  window.settings = { ...record, reviewed: true }
  window.publishSettings(window.settings)
  await new Promise(resolve => setTimeout(resolve, 50))
}
export async function requestOpportunity(input) {
  window.requests.push(input)
  await new Promise(resolve => setTimeout(resolve, window.delay || 90))
  if (window.fail) throw new Error('test outage')
  if (window.rest || (location.search.includes('lull') && input.mode === 'incoming')) return {available:false}
  const guide = {available:true,semanticId:'fresh_test_id',...presentation(window.skill || 'curiosity',window.settings.language),
    approach:'Ask which part of fishing together still comes to mind. Let them choose the detail they want to share.',
    reflection:'Is there a place you remember them mentioning?',
    canWord:!window.gestureOnly,references:[input.focusId],actions:[]}
  if (input.operation === 'guide') return guide
  if (input.operation === 'different') return {...guide, ...presentation('reciprocate','en'), semanticId:'recall_together',
    approach:'Think of a childhood memory of your own that you might enjoy sharing.'}
  return {...(input.selected || guide), wording:input.instruction ? 'Which lake was it?' : input.previous ? 'What comes to mind?' : 'What was your grandfather like?'}
}
`
const fixture = `
import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fredoka'
import '/src/startup.css'
import '/src/index.css'
import RoomSwipe from '/src/components/RoomSwipe.jsx'
import { TopBar, SpaceView } from '/src/App.jsx'
import { useBridgeStore } from '/src/stores/useBridgeStore.js'
import { useAuthStore } from '/src/stores/useAuthStore.js'
import ChatAssistance from '/src/components/assistance/ChatAssistance.jsx'
import PhotosSpace from '/src/components/PhotosSpace.jsx'
const params = new URLSearchParams(location.search)
const turns = Array.from({length:24}, (_,i) => ({id:'m'+i,user:i%2 ? 'B':'A',threadId:'t', spaceId:'deep',dateLabel:'Today',kind:'text',
  text:i===23?'My grandfather used to take me fishing when I was little.':'Old message '+i,
  createdAt:new Date(Date.now()-(24-i)*1000).toISOString(), versions:[{id:1}],reactions:{}}))
window.settings = {reviewed:!params.has('new'), proactive:params.has('auto'),drafts:false,voice:'',partnerNotes:'',receiving:''}
if (params.has('coordinated')) {
  Object.assign(window.settings,{everyday:true,effective:{conversation:true},generation:'one',scopeRevision:'test'})
  window.changeContact=id=>{
    localStorage.setItem('staie-workspace-A',id)
    useAuthStore.setState({profile:{links:[{uid:'B',linkedAt:'one'},{uid:'C',linkedAt:'two'}]}})
    useBridgeStore.setState({participants:[{id:'A',name:'Rin',initial:'R'},{id,name:id,initial:id}],
      turns:turns.map(t=>t.user==='A'?t:{...t,user:id,text:id==='C'?'Different room':t.text})})
  }
}
window.requests = []
window.store = useBridgeStore
useAuthStore.setState({status:'signed-in',dataStatus:'ready',user:{uid:'A'},profile:{links:[{uid:'B',linkedAt:'one'}]}})
localStorage.setItem('staie-workspace-A','B')
useBridgeStore.setState({activeSpace:'deep',currentUserId:'A',participants:[{id:'A',name:'Rin',initial:'R'},{id:'B',name:'Jstel',initial:'J'}],
  selectedSpaceId:'deep', selectedThreadId:'t', threads:[{id:'t',name:'Little things',spaceId:'deep'},{id:'other',spaceId:'deep',name:'Other'}], turns})
const root = createRoot(document.getElementById('app'))
if (params.has('brand')) {
  document.documentElement.classList.add('native')
  useBridgeStore.setState({turns:turns.slice(-1),selectedTurnId:null})
}
if (params.has('lull')) {
  const burst = turns.slice(-4).map(t=>({...t,text:'Yeah'}))
  const older = {...turns[1],threadId:'other',text:'My first recital is tomorrow!',createdAt:new Date(Date.now()-3*86400000).toISOString()}
  useBridgeStore.setState({turns:[older,...burst]})
}
root.render(params.has('orb') ? <div className="p-5 h-full flex flex-col justify-end">
  <ChatAssistance owner={{uid:'A',contactUid:'B',version:'one'}} spaceId="deep" threadId="t"
    turns={turns} draft="" partner="Jstel" enabled={true} onTransfer={text=>window.transfer=text} />
</div> : <div className="h-full w-full overflow-hidden flex flex-col">
  <RoomSwipe header={<TopBar />}><React.Suspense fallback={null}>
    {params.has('photos') ? <PhotosSpace /> : <SpaceView />}
  </React.Suspense></RoomSwipe>
</div>)
`
const server = await createServer({
  configFile: false, cacheDir:'node_modules/.vite-assistance-test',
  logLevel:'error', server:{host:'127.0.0.1',port:0},
  esbuild:{jsx:'automatic'},
  plugins:[{
    name:'isolated-chat',enforce:'pre',
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        if (req.url.split('?')[0]!=='/') return next()
        res.setHeader('content-type','text/html')
        res.end(readFileSync('index.html','utf8').replaceAll('%BASE_URL%','/')
          .replace(/<div id="staie-startup"[\s\S]*?<\/div>/,'').replace('/src/main.jsx','/fixture.jsx'))
      })
    },
    resolveId(id){ if(id==='/fixture.jsx') return id },
    transform(source,id) {
      if (id.endsWith('/src/App.jsx')) return source + '\nexport { TopBar, SpaceView }'
      if (id.endsWith('/useAuthStore.js')) return source.split('\nonAuthStateChanged(auth,')[0]
    },
    load(id){
      if(id==='/fixture.jsx') return fixture
      if(id.endsWith('/communicationAssistance.js')) return adapter
      if(id.endsWith('/useVisibleMessageReceipts.js')) return 'export function useVisibleMessageReceipts(){}'
      if(id.endsWith('/useTypingIndicator.js')) return 'export function useTypingIndicator(){ return {noteTyping(){},stopTyping(){}} }'
    }
  }]
})
let browser
try {
  await server.listen()
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN || (existsSync(mac)?mac:undefined)})
  const page = await browser.newPage({viewport:{width:375,height:760},hasTouch:true})
  const errors = []
  page.on('pageerror',error=>{ console.error(error.message); errors.push(error.message) })

  await page.route('**/*', route=>route.request().url().startsWith('http://127.0.0.1:') ? route.continue() : route.abort())
  page.setDefaultTimeout(6000)
  const open = async flags => {
    await page.goto(server.resolvedUrls.local[0]+'?'+flags)
    await page.locator('.living-orb').waitFor()
  }
  const button = name => page.getByRole('button',{name,exact:true})
  const panel = page.getByRole('dialog')
  const orb = page.locator('.living-orb')
  const assertFits = async () => {
    const box = await panel.boundingBox()
    const {width,height} = page.viewportSize()
    assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y+box.height <= height+1, JSON.stringify(box))
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    if (height > 600 && await panel.locator('.assist-body').count()) {
      assert.ok(await panel.evaluate(el => {
        const bounds = el.getBoundingClientRect()
        return ['.assist-heading', '.assist-footer', '.assist-body'].every(selector=>{
          const item = el.querySelector(selector)
          const rect = item.getBoundingClientRect()
          return rect.top >= bounds.top && rect.bottom <= bounds.bottom && item.scrollWidth <= item.clientWidth + 1
        })
      }), 'Heading, content and actions must fit inside the panel')
    }
    assert.ok(await panel.evaluate(el => {
      const {x, y, width, height} = el.getBoundingClientRect()
      return [0.1, 0.9].every(fraction => el.contains(document.elementFromPoint(x + width/2, y + height*fraction)))
    }), 'Panel should be reachable inside its scroll containers')
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await open('orb&new')
  assert.equal(await page.locator('staie-orb[active]').count(),0)
  assert.equal(await panel.count(),0)
  await orb.click()
  await assertFits()
  assert.equal(await page.evaluate(()=>window.requests.length),0)
  assert.equal(await page.getByLabel('Assistance language').inputValue(), 'en')
  await button('Continue').click()
  await button('Help me find the words').waitFor()
  await page.waitForFunction(()=>{
    const el = document.querySelector('staie-orb')
    return el.frame && el.renderer.motion(el.age).bounce < -20
  })
  assert.equal(await button('Bring into chat').count(),0)
  assert.equal(await page.evaluate(()=>window.requests.length),1)
  await button('Different approach').click()
  await page.getByRole('dialog',{name:'Reciprocate'}).waitFor()
  assert.equal(await button('Make it more me').count(),0)
  await button('Help me find the words').click()
  await button('Another version').click()
  await page.getByText('What comes to mind?').waitFor()
  await button("I'd like to say it differently").click()
  const changes = panel.getByLabel('What do you want to say?')
  const update = button('Update wording')
  assert.ok(await update.isDisabled())
  assert.equal(await panel.locator('.assist-chip').count(),0)
  assert.equal(await button('Refine wording').count(),0)
  await changes.fill('Ask about the lake')
  assert.equal(await page.evaluate(()=>window.requests.length),4)
  await changes.press('Enter')
  await page.getByText('Which lake was it?').waitFor()
  assert.deepEqual(await page.evaluate(()=>window.requests.map(r=>r.operation)), ['guide','different','wording','rewrite','personalize'])
  assert.equal(await page.evaluate(()=>window.requests.at(-1).selected.label),'Reciprocate')
  assert.equal(await page.evaluate(()=>window.requests.at(-1).previous),'What comes to mind?')
  assert.equal(await changes.count(),0)
  assert.equal(await page.evaluate(()=>window.transfer),undefined)
  assert.ok(await button('Use my own words').isEnabled())
  assert.ok(await button("I'd like to say it differently").isEnabled())
  await assertFits()
  assert.equal(await page.evaluate(()=>window.requests.at(-1).instruction),'Ask about the lake')
  const age = await orb.evaluate(el=>el.age)
  await page.waitForFunction(previous=>document.querySelector('staie-orb').age > previous,age)
  await button('Bring into chat').click()
  assert.equal(await page.evaluate(()=>window.transfer),'Which lake was it?')
  assert.equal(await panel.count(),0)
  console.log('PASS disclosure, manual help, refinement, full bounce under reduced motion, draft-only transfer')
  await open('brand')
  await orb.click()
  await button('Help me find the words').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await assertFits()
  await page.screenshot({path:'/private/tmp/staie-chat-brand.png'})
  const transcript = await page.locator('.space-enter').boundingBox()
  assert.ok(transcript.y+transcript.height <= (await panel.boundingBox()).y)
  const heading = await panel.locator('.assist-heading span').innerText()
  assert.equal(await orb.locator('.orb-label').count(),0)
  const symbol = orb.locator('.symbol')
  const position = await symbol.boundingBox()
  await button('Close assistance').click()
  const label = orb.locator('.orb-label')
  assert.equal(await label.innerText(),heading)
  assert.match(await label.evaluate(el=>getComputedStyle(el).fontFamily),/Inter/)
  const bounds = await label.boundingBox()
  assert.ok((await symbol.boundingBox()).x - bounds.x - bounds.width >= 33)
  assert.equal((await symbol.boundingBox()).x,position.x)
  await page.screenshot({path:'/private/tmp/staie-chat-orb.png'})
  await orb.click()
  await button('Help me find the words').waitFor()
  assert.equal(await label.count(),0)
  assert.equal(await panel.locator('.assist-heading span').innerText(),heading)
  assert.equal((await symbol.boundingBox()).x,position.x)
  const fonts = await page.evaluate(()=>['.assist-heading span','.assist-offer .font-semibold'].map(s=>getComputedStyle(document.querySelector(s)).fontFamily))
  assert.match(fonts[0],/Fredoka/)
  assert.match(fonts[1],/Manrope/)
  console.log('PASS label alternates between orb and heading, gap and orb position, glass and typography')
  const reflection = await panel.locator('.assist-reflection').textContent()
  assert.ok(reflection)
  await button('Help me find the words').click()
  await button("I'd like to say it differently").waitFor()
  assert.equal(await panel.locator('.assist-reflection').textContent(),reflection)
  await assertFits()
  await page.screenshot({path:'/private/tmp/staie-chat-wording.png'})
  await button("I'd like to say it differently").click()
  const own = page.getByLabel('What do you want to say?')
  assert.match(await own.getAttribute('placeholder'),/your own words or how/i)
  assert.ok(await button('Use my own words').isDisabled())
  assert.equal(await panel.locator('.assist-reflection').textContent(),reflection)
  await assertFits()
  await page.screenshot({path:'/private/tmp/staie-chat-own.png'})
  await page.setViewportSize({width:768,height:960})
  await assertFits()
  assert.ok(await panel.locator('.assist-body').evaluate(el=>el.clientHeight >= el.scrollHeight))
  await page.screenshot({path:'/private/tmp/staie-chat-expanded.png'})
  await page.setViewportSize({width:375,height:760})
  await own.fill('Did you have a favourite fishing spot?')
  await button('Use my own words').click()
  assert.equal(await page.getByPlaceholder(/^Message as/).inputValue(), 'Did you have a favourite fishing spot?')
  assert.deepEqual(await page.evaluate(()=>window.requests.map(r=>r.operation)),['guide','wording'])
  assert.equal(await page.evaluate(()=>window.store.getState().turns.length),1)
  console.log('PASS three steps, retained guidance, direct own words to composer without inference or send')
  await open('brand')
  await orb.click()
  await button('Help me find the words').click()
  await button("I'd like to say it differently").click()
  await own.fill('Did you have')
  await own.press('Shift+Enter')
  await own.pressSequentially('a favourite fishing spot?')
  const literal = 'Did you have\na favourite fishing spot?'
  assert.equal(await own.inputValue(),literal)
  await page.evaluate(()=>{window.fail=true})
  await update.click()
  await panel.getByRole('alert').waitFor()
  assert.equal(await own.inputValue(),literal)
  assert.equal(await panel.locator('.assist-example').innerText(),'What was your grandfather like?')
  await page.evaluate(()=>{window.fail=false})
  await update.click()
  await panel.getByText('Which lake was it?').waitFor()
  assert.equal(await own.count(),0)
  assert.equal(await panel.locator('.assist-reflection').textContent(),reflection)
  assert.equal(await page.getByPlaceholder(/^Message as/).inputValue(),'')
  await assertFits()
  await page.screenshot({path:'/private/tmp/staie-chat-updated.png'})
  await button('Close assistance').click()
  await orb.click()
  await button('Another version').click()
  await panel.getByText('What comes to mind?').waitFor()
  assert.ok(!(await page.evaluate(()=>JSON.stringify(window.requests.at(-1)))).includes('favourite fishing spot'))
  await button("I'd like to say it differently").click()
  assert.equal(await own.inputValue(),'')
  await button('Cancel').click()
  await button('Use my own words').click()
  assert.equal(await page.getByPlaceholder(/^Message as/).inputValue(),literal)
  assert.equal(await page.evaluate(()=>window.store.getState().turns.length),1)
  console.log('PASS update, retry, automatic collapse, preserved original, no resubmission or auto-send')
  await orb.click()
  await button('Help me find the words').click()
  await panel.getByRole('button',{name:'Edit',exact:true}).click()
  await panel.getByLabel('Edit wording').fill('Was it near the water?')
  await button("I'd like to say it differently").click()
  await own.fill('do you remember the lake name?')
  await update.click()
  await button('Bring into chat').waitFor()
  assert.equal(await page.evaluate(()=>window.requests.at(-1).previous),'Was it near the water?')
  assert.ok(!await page.evaluate(()=>'draft' in window.requests.at(-1)))
  await button('Use my own words').click()
  await button('Cancel').click()
  assert.equal(await page.getByPlaceholder(/^Message as/).inputValue(),literal)
  await button('Bring into chat').click()
  await button('Add to my draft').click()
  assert.equal(await page.getByPlaceholder(/^Message as/).inputValue(),literal+'\n\nWhich lake was it?')
  assert.equal(await page.evaluate(()=>window.store.getState().turns.length),1)
  console.log('PASS refine manual edits and protect existing draft through either transfer option')
  await open('orb')
  const palette = new Map()
  for (const [skill, {colour, en}] of Object.entries(skills)) {

    await page.evaluate(value=>{window.skill=value;window.delay=10},skill)
    await orb.click()
    await page.getByRole('dialog',{name:en,exact:true}).waitFor()
    assert.equal(await label.count(),0)
    const inks = await page.evaluate(()=>['.living-orb','.assist-heading','.assist-reflection','.assist-offer svg'].map(
      selector=>getComputedStyle(document.querySelector(selector)).color))
    assert.equal(new Set(inks).size,1,skill)
    const visual = await orb.evaluate(el=>({icon:el.renderer.icon, hex:el.getAttribute('color'),colour:'rgb('+el.renderer.rgb.join(', ')+')'}))
    assert.equal(visual.icon,({cup:'coffee',sparkle:'sparkles'}[skills[skill].icon]||skills[skill].icon),skill)
    assert.match(visual.hex,/^#[a-f0-9]{6}$/i)
    if (palette.has(colour)) assert.equal(palette.get(colour),visual.colour)
    palette.set(colour, visual.colour)
    await button('Not this time').click()
  }
  assert.equal(new Set(palette.values()).size,palette.size)
  console.log('PASS distinct visible colour families',Object.fromEntries(palette))
  if(!isolated) {
    await page.emulateMedia({reducedMotion:'no-preference'})
    await open('chat')
    const composer = page.getByPlaceholder(/^Message as/)
    const scroll = page.locator('.space-enter')
    const swipe = async (id, delta) => {
      const row = page.locator('[data-turn-id="'+id+'"]')
      await row.evaluate((el,dx) => {
        for (const [type,x] of [['touchstart',180],['touchmove',180+dx],['touchend',180+dx]]) {
          const point = new Touch({identifier:1,target:el,clientX:x,clientY:100})
          el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[point],changedTouches:[point]}))
        }
      },delta)
    }
    await composer.fill('My unsent draft')
    await scroll.evaluate(el => {el.scrollTop=337})
    const start = await scroll.evaluate(el=>el.scrollTop)
    await swipe('m5',-80)
    await button('Help me find the words').waitFor()
    await assertFits()
    assert.equal(await page.evaluate(()=>window.requests.at(-1).focusId),'m5')
    assert.ok(!await page.evaluate(()=>'draft' in window.requests.at(-1)))
    await page.screenshot({path:'/private/tmp/staie-orb-mobile.png'})
    await button('Close assistance').click()
    assert.equal(await composer.inputValue(),'My unsent draft')
    assert.ok(Math.abs(await scroll.evaluate(el=>el.scrollTop)-start)<2)
    await orb.click()
    assert.equal(await page.evaluate(()=>window.requests.length),1)
    await button('Help me find the words').click()
    await panel.getByRole('button',{name:'Edit',exact:true}).click()
    await page.getByLabel('Edit wording').fill('Edited by me')
    await button('Bring into chat').click()
    await button('Add to my draft').click()
    assert.equal(await composer.inputValue(),'My unsent draft\n\nEdited by me')
    assert.equal(await page.locator('.message-swipe').count(),24)
    await page.evaluate(()=>window.store.getState().selectThread('other'))
    assert.equal(await composer.inputValue(),'')
    await page.evaluate(()=>window.store.getState().selectThread('t'))
    assert.equal(await composer.inputValue(),'My unsent draft\n\nEdited by me')
    assert.ok(Math.abs(await scroll.evaluate(el=>el.scrollTop)-start)<2)
    await swipe('m5',80)
    await button('Cancel reply').waitFor()
    await composer.press('Enter')
    assert.equal(await page.evaluate(()=>window.store.getState().turns.at(-1).replyToId),'m5')
    assert.equal(await page.evaluate(()=>window.requests.length),2)
    assert.equal(await composer.inputValue(),'')
    console.log('PASS swipe focus, no draft disclosure, instant reopen, edit, append, thread restoration, quote and send')
    await page.evaluate(()=>localStorage.clear())
    await open('auto')
    await page.locator('staie-orb[active]').waitFor()
    assert.equal(await panel.count(),0)
    await orb.click()
    const state = await orb.evaluate(el=>{
      const {renderer} = el
      const rings = renderer.specs(0)
      const canvas = renderer.canvas.getBoundingClientRect()
      const symbol = renderer.canvas.parentElement.getBoundingClientRect()
      if (el.offsetHeight !== 44 || Math.abs(canvas.width * 70 / 260 - 32) > .05) throw Error('Orb footprint changed')
      return {counts:rings.map(r=>r.count),rates:rings.map(r=>r.rate),drift:renderer.drift,opening:renderer.opening,
        bounce:renderer.motion(.4).bounce,settle:Math.abs(renderer.motion(1.4).bounce) < 1e-8, width:symbol.width, height:symbol.height,
        icon:renderer.icon,inside:symbol.x>=12 && symbol.right<=innerWidth-12}
    })
    assert.deepEqual(state,{counts:[36,32,0],rates:[.47,-.36,.87],drift:1.2,opening:.23,bounce:-25,settle:true,
      width:32,height:32,icon:'question',inside:true})
    const before = await orb.evaluate(el=>el.renderer.canvas.toDataURL())
    await page.waitForTimeout(300)
    assert.notEqual(await orb.evaluate(el=>el.renderer.canvas.toDataURL()),before)
    if (process.argv.includes('--frames')) {
      for (const ms of [200, 600, 1100, 2450, 3050, 3650]) {
        await orb.evaluate((element,t)=>{
          cancelAnimationFrame(element.frame)
          element.frame=0
          element.renderer.draw(t/1000,true)
        },ms)
        const {x,y,width,height} = await orb.boundingBox()
        await page.screenshot({clip:{x,y:y-18,width:Math.min(width+10,375-x),height:height+36},path:'/private/tmp/staie-orb-'+ms+'.png'})
      }
    }
    await button('Not this time').click()
    await page.waitForFunction(()=>{const el=document.querySelector('staie-orb');return !el.hasAttribute('active') && el.frame===0 && el.age===-1})
    assert.equal(await orb.locator('canvas').count(),1)
    console.log('PASS Astral Nebula drift, orbit speeds, sphere bounce, active motion and stopped rest')
    await page.evaluate(()=>{window.skill='affection'})
    await orb.click()
    await page.getByRole('dialog',{name:'Affection'}).waitFor()
    await button('Close assistance').click()
    await page.locator('.orb-label').getByText('Affection').waitFor()
    await page.waitForTimeout(1950)
    await page.screenshot({path:'/private/tmp/staie-affection.png'})
    assert.deepEqual(await orb.evaluate(el=>[el.renderer.icon,...el.renderer.rgb]),['heart',248,113,113])
    await open('auto')
    await page.waitForTimeout(2100)
    assert.equal(await page.evaluate(()=>window.requests.length),0)
    await page.evaluate(()=>{ window.delay=800 })
    await orb.click()
    await page.evaluate(()=>window.store.getState().surfaceEditTurn('m23','A new direction'))
    await page.waitForTimeout(950)
    assert.equal(await page.locator('staie-orb[active]').count(),0)
    assert.equal(await panel.count(),0)
    await page.evaluate(()=>{window.fail=true; window.delay=60})
    await orb.click()
    await page.getByRole('alert').waitFor()
    await composer.fill('I can still send while ideas are unavailable.')
    await composer.press('Enter')
    assert.equal(await page.locator('.message-swipe').count(),25)
    console.log('PASS auto activation, dismissal across visits, stale edit, AI outage and send')
    await open('coordinated')
    await composer.fill('Draft for B')
    await page.evaluate(()=>{window.delay=800})
    await orb.click()
    await page.waitForFunction(()=>window.requests.length===1)
    await page.evaluate(()=>window.changeContact('C'))
    await page.waitForTimeout(1000)
    assert.equal(await panel.count(),0)
    assert.equal(await page.locator('staie-orb[active]').count(),0)
    assert.equal(await composer.inputValue(),'')
    await composer.fill('Draft for C')
    await page.evaluate(()=>{window.delay=60})
    await orb.click()
    await button('Help me find the words').waitFor()
    assert.deepEqual(await page.evaluate(()=>window.requests.map(r=>[r.contactUid,'draft' in r])),[['B',false],['C',false]])
    await page.evaluate(()=>window.changeContact('B'))
    await panel.waitFor({state:'hidden'})
    assert.equal(await composer.inputValue(),'Draft for B')
    console.log('PASS T26/34 late result dropped on contact switch, drafts isolated with identical thread and message IDs')
    await page.evaluate(()=>localStorage.clear())
    await open('chat')
    await orb.click()
    await button('Preferences').click()
    await page.getByLabel('Assistance language').selectOption('el')
    await page.getByLabel('Include my unsent draft').check()
    await page.getByLabel('Look for ideas automatically as we chat').check()
    await button('Save preferences').click()
    await panel.waitFor({state:'hidden'})
    assert.equal(await page.evaluate(()=>window.settings.language),'el')
    await composer.pressSequentially('Hello world',{delay:40})
    await page.waitForTimeout(1600)
    assert.equal(await page.evaluate(()=>window.requests.filter(r=>r.mode==='draft').length),0)
    await page.waitForFunction(()=>window.requests.some(r=>r.mode==='draft'),null,{timeout:6500})
    assert.equal(await page.evaluate(()=>window.requests.filter(r=>r.mode==='draft').length),1)
    assert.equal(await page.evaluate(()=>window.requests.at(-1).draft),'Hello world')
    await orb.click()
    await button('Preferences').click()
    await page.getByLabel('Look for ideas automatically as we chat').uncheck()
    await button('Save preferences').click()
    await panel.waitFor({state:'hidden'})
    assert.equal(await page.evaluate(()=>window.settings.proactive),false)
    console.log('PASS separate draft consent, debounce, cooldown and disabling automatic ideas')
    const desktop = await browser.newPage({viewport:{width:1280,height:800}})
    desktop.on('pageerror',error=>errors.push(error.message))
    await desktop.route('**/*', route=>route.request().url().startsWith('http://127.0.0.1:') ? route.continue() : route.abort())
    desktop.setDefaultTimeout(5000)
    await desktop.goto(server.resolvedUrls.local[0]+'?chat')
    const row = desktop.locator('[data-turn-id="m22"]')
    await row.hover()
    await row.getByText('Rephrase').click()
    await desktop.getByText('Bring into chat').waitFor()
    assert.equal(await desktop.evaluate(()=>window.store.getState().turns[22].text),'Old message 22')
    assert.equal(await desktop.evaluate(()=>window.requests.at(-1).operation),'rephrase')
    await desktop.screenshot({path:'/private/tmp/staie-orb-desktop.png'})
    await desktop.getByRole('button',{name:'Notes & memory'}).click()
    await desktop.getByText('Earlier patterns and lenses').click()
    await desktop.keyboard.press('Escape')
    await desktop.getByRole('dialog').waitFor({state:'hidden'})
    await desktop.goto(server.resolvedUrls.local[0]+'?photos')
    await desktop.evaluate(()=>{window.gestureOnly=true})
    await desktop.locator('.living-orb').click()
    await desktop.getByText('Different approach').waitFor()
    assert.equal(await desktop.getByText('Help me find the words').count(),0)
    const outline = await desktop.getByRole('dialog').boundingBox()
    assert.ok(outline && outline.y >= 0 && outline.x+outline.width <= 1280)
    await page.setViewportSize({width:320,height:640})
    await page.goto(server.resolvedUrls.local[0]+'?photos')
    await button('Chat').click()
    await orb.click()
    await button('Help me find the words').click()
    await button('Bring into chat').waitFor()
    await assertFits()
    await page.setViewportSize({width:375,height:410})
    await page.screenshot({path:'/private/tmp/staie-orb-short.png'})
    await assertFits()
    await button("I'd like to say it differently").click()
    await own.fill('Ask about the lake')
    await assertFits()
    await update.click()
    await panel.getByText('Which lake was it?').waitFor()
    await assertFits()
    await button('Bring into chat').click()
    assert.equal(await composer.inputValue(), 'Which lake was it?')
    console.log('PASS desktop rephrase, memory review, Escape and responsive Photos')
    await page.evaluate(()=>localStorage.clear())
    await page.setViewportSize({width:375,height:760})
    await page.clock.install()
    await open('auto&lull')
    await page.waitForFunction(()=>window.requests.length===1)
    await page.waitForTimeout(300)
    assert.equal(await page.locator('staie-orb[active]').count(),0)
    await page.clock.fastForward(46000)
    await page.locator('staie-orb[active]').waitFor()
    assert.deepEqual(await page.evaluate(()=>window.requests.map(r=>r.mode)),['incoming','pause'])
    assert.deepEqual(await page.evaluate(()=>window.requests.at(-1).earlierIds),['m1'])
    assert.equal(await panel.count(),0)
    await page.evaluate(()=>window.store.getState().selectThread('other'))
    await page.clock.fastForward(50000)
    assert.equal(await page.evaluate(()=>window.requests.length),2)
    console.log('PASS short exchange, one silent pause evaluation, older subject lookup and no automatic panel')

  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
}
