import { processDue } from '../functions/intelligence/initiative/worker.mjs'
import { local as wallTime } from '../functions/intelligence/initiative/state.mjs'
import { pack as experiencePack } from './intelligence/experienceFixture.mjs'
import { guidance, wording } from './intelligence/everydayFixture.mjs'
// Exercise the real entry point, login, room hydration, callable and renderer.
// Run through emulators:exec with --only auth,firestore on demo-staie-orb.
// Only synthetic accounts and messages are used. No live mode.
import { assessment } from './intelligence/riskFixture.mjs'
import { install, seedLinked, activate, response } from './intelligence/fixtures.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { checkPerspective, privateResponse, cancelObserved } from './perspective.preview.mjs'
import { checkChatLinks, sampleAudio } from './chatLinks.preview.mjs'
import { mockShareInbox, checkIncomingShares } from './incomingShares.preview.mjs'

const projectId = 'demo-staie-orb'
const emulators = { auth: process.env.FIREBASE_AUTH_EMULATOR_HOST, firestore: process.env.FIRESTORE_EMULATOR_HOST }
for (const host of Object.values(emulators)) assert.match(host || '', /^(127\.0\.0\.1|localhost):\d+$/)
import { twist, idea } from './intelligence/engine/fixtures.mjs'
import { designResponse, playScreens } from './engine.preview.mjs'
const engine=process.argv.includes('--engine')
const perspective=process.argv.includes('--perspective')
const initiative = process.argv.includes('--initiative')
const experiences = process.argv.includes('--experiences')
const risk = process.argv.includes('--risk')
const memory = process.argv.includes('--memory')
const commits = new Set(), waiting = [], evaluated = []
let disconnected = false, interrupted, attempts = 0, releaseDraft, holdDraft = false, offset = 0
const runtime = install(async body => {
  if (perspective) return privateResponse(body)
  if (engine) {
    const data=JSON.parse(JSON.parse(body).contents[0].parts[0].text)
    if(data.intent==='shared offer') return designResponse({request:'together'})
    if(data.intent==='create') return designResponse(data)
    if(data.title==='Lost minutes') {
      assert.ok(data.contributions.some(r=>r.value==='A clockmaker'))
      return response(data.host?idea():twist())
    }
    if(data.title==='Tandem tales') {
      const guest=data.contributions.find(c=>c.value==='A clockmaker')
      assert.ok(guest)
      return response({text:data.host?'The clockmaker opened the last drawer.':
        'A clockmaker has lost a minute. Where does it turn up?'})
    }
    if(data.task) return response(experiencePack(data.task))
    return response({text:'Together',highlights:['Practice'],moment:'Music',question:'Next time?'})
  }
  if (experiences) {
    const data=JSON.parse(JSON.parse(body).contents[0].parts[0].text)
    if (data.task==='negotiation' && data.privateHistory?.[0]?.question==='Something different' && data.instruction==='Shorter please')
      return response({guidance:'Keep your boundary clear.',wording:'Thanks, I’ll pass.'})
    if (data.task==='negotiation') return response({guidance:'Consider what you want to share.',wording:'I appreciate you asking.'})
    if (data.task) return response(experiencePack(data.task))
    return response({text:'Together',highlights:['Practice'],moment:'Music',question:'Next time?'})
  }
  if (!risk) return syntheticResponse()
  const ctx = JSON.parse(JSON.parse(body).contents[0].parts[0].text)
  evaluated.push(ctx)
  if (holdDraft && ctx.mode==='draft') await new Promise(resolve=>{ releaseDraft = resolve })
  return response(assessment(ctx,'attack'))
})
if (perspective) Object.assign(runtime.policy,{writer:true,knowledge:true,perspective:true})
runtime.policy.initiative=initiative||engine
runtime.policy.experiences=experiences||engine
runtime.policy.engine=engine
if (!risk) runtime.policy.now=()=>Date.now()+offset
if (memory) Object.assign(runtime.policy,{writer:true,knowledge:true})
if (risk) Object.assign(runtime.policy,{writer:true,immediate:true,now:()=>Date.now()+offset,enqueue:async data=>waiting.push(data)})
const load = createRequire(new URL('../functions/index.js', import.meta.url))
const { communicationOpportunity, intelligenceControls, getContactAvatar, chatLinkPreview } = runtime.functions
const links = process.argv.includes('--links')
const shares = process.argv.includes('--shares')
const store = load('firebase-admin/firestore').getFirestore()
const auth = load('firebase-admin/auth').getAuth()
const email = 'preview@example.test'
const password = 'staie-test-only-' + Date.now()
const contactUid = 'previewContact'
const uid = 'previewAuthor'
const people = [{id:uid,name:'Rin', initial:'R'}, {id:contactUid,name:'Jstel',initial:'J'}]
const room = 'rooms/' + [uid,contactUid].sort().join('_')
const linkedAt = new Date(Date.now() - 86400000).toISOString()
const threadId = crypto.randomUUID()
const turnId = crypto.randomUUID()
const incoming = "It's been such a tiring day. Finally on the couch at home."
async function seed() {
  await auth.createUser({uid,email,password})
  const writes = store.batch()
  const put = (path, fields) => writes.set(store.doc(path), fields)
  for(const person of people) {
    const other = people.find(p=>p.id!==person.id)
    put('users/'+person.id+'/meta/profile', {username:person.name.toLowerCase(),displayName:person.name,
      links:[{uid:other.id,linkedAt,username:other.name.toLowerCase(),name:other.name}]})
  }
  put('users/'+uid+'/communication/'+contactUid,{reviewed:true,proactive:true,drafts:false,linkVersion:linkedAt,language:'en'})
  put('users/'+contactUid+'/communicationSharing/'+uid,{allowed:true,linkVersion:linkedAt,text:'After a hard day I like being asked about it and being listened to.'})
  put(room,{members:[uid,contactUid]})
  put(room+'/meta/config',{participants:people,conversationName:'staie'})
  put(room+'/threads/'+threadId,{id:threadId,spaceId:'deep',name:'Little things',createdAt:linkedAt})
  if (engine) {
    const d=new Date()
    const archive=[2,5,8,11,14,18,21,24,27].map((day,i)=>({
      id:'legacy'+i,kind:['question','twoTruths','passBall'][i%3],
      text:'A shared memory '+day,closedAt:new Date(d.getFullYear(),d.getMonth()-1,day,[7,16,13,9,20,11,5,13,9][i]).toISOString(),
      answers:{[contactUid]:{text:'The lake at sunrise'},[uid]:{text:'That long walk home'}}}))
    put(room+'/meta/play',{archive})
  }
  await writes.commit()
  await seedLinked(runtime,[{uid,linkVersion:linkedAt,preferences:{language:'en'}},
    {uid:contactUid,linkVersion:linkedAt,preferences:{receiving:'After a hard day I like being asked about it and being listened to.'}}],
    [...(perspective?Array.from({length:14},(_,i)=>({id:'m7past'+i,threadId,user:i%2?uid:contactUid,
      text:'An earlier shared thought '+i,createdAt:new Date(Date.now()-(16-i)*60000).toISOString()})):[]),
      {id:turnId,threadId,user:contactUid,text:incoming,createdAt:new Date().toISOString()}])
  if (perspective) for (const [actor,peer] of [[uid,contactUid],[contactUid,uid]])
    await activate(runtime,actor,peer,linkedAt,{automatic:false,own:true})
  if (experiences || engine) for (const [actor,peer] of [[uid,contactUid],[contactUid,uid]])
    await activate(runtime,actor,peer,linkedAt,{activities:true,automatic:false,...(engine && {initiative:true,receiveInitiative:true})})
  if (engine) {
    const {generation}=await activate(runtime,uid,contactUid,linkedAt)
    const play=(person,action,payload)=>runtime.call('playExperience',person,{contactUid:person===uid?contactUid:uid,generation,
      operationId:crypto.randomUUID(),action,payload})
    const {key}=await play(uid,'card',{source:'playful',text:'Pair two colours.'})
    await play(uid,'start',{key,expected:1})
    await play(uid,'submit',{key,expected:2,values:['Rose']})
    await play(contactUid,'submit',{key,expected:3,values:['Plum']})
    const due=(await store.collection('aiWork').where('origin','==','activity').get()).docs[0]
    offset+=61000
    assert.equal(await processDue(store,runtime.policy,due.id),'offered')
  }
  if (memory) {
    await activate(runtime,contactUid,uid,linkedAt,{sharedLearning:true})
    await activate(runtime,uid,contactUid,linkedAt,{learning:true,sharedLearning:true})
  }
  if (risk) for (const [actor,peer] of [[uid,contactUid],[contactUid,uid]])
    await activate(runtime,actor,peer,linkedAt,{risk:true,automatic:false,conversation:false})
}

let payload
function syntheticResponse() {
  const output = payload.operation === 'rewrite' ? {available:true,express:{
    directTerm:'',angle:'Look for a moment that stuck with them',wording:'Which moment is still on your mind?'}} :
    payload.operation === 'personalize' ? {available:true,express:{
      directTerm:'',intent:'A short invitation to talk',angle:'Open offer to listen',wording:'Want to talk about it?'}} :
    payload.operation === 'wording' ? {available:true,express:{choice:'what made today so tiring',wording:'Want to talk about what made today so tiring?'}} : payload.operation === 'different' ? {
    available:true,recognise:{purpose:'Show affection',references:[turnId]},
    personalise:{sources:['focus'],adaptation:'Mark the homecoming.'},
    guide:{skill:'affection',semanticId:'small_welcome',approach:'Choose a warm gesture to welcome them home.',reflection:'What small gesture would feel personal to you both?',canWord:true},
  } : {
    available:true,recognise:{purpose:'Invite them to talk',references:[turnId]},
    personalise:{sources:['focus','sharedPreference'],adaptation:'They enjoy talking things through.'},
    guide:{skill:'listen',semanticId:'hear_about_their_day',approach:'Give them a chance to tell you what took the most energy today.',
      reflection:'What part of their day might they want to talk through?',canWord:true,
      actions:['Focus on getting home', 'Try offering a little warmth']},
  }
  output.connection = {contribution:output.recognise?.purpose || 'Invite them to talk',delivery:'text',senderFact:'none',recipient:'free'}
  const result = output.express ? wording(output) : guidance(output,'tiring day')
  if (payload.operation==='guide' && payload.instruction) {
    const option=result.candidates[0]
    option.role='A03'
    option.guide={skill:'clarity',semanticId:'check_in',canWord:true,
      approach:'Check whether they want to talk about the day or to take a break.'}
    option.clarification={point:'p',readings:['They may want to tell you more.','They may be settling in.']}
  }
  return {candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]}
}

const dev = 'http://localhost:' + (process.env.PREVIEW_PORT || 5173)
const assetHost = 'http://127.0.0.1:5174'
const mime = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.woff2':'font/woff2', '.png':'image/png', '.svg':'image/svg+xml' }
const assets = createServer((req,res)=>{
  const {pathname} = new URL(req.url,assetHost)
  const root=resolve(pathname.startsWith('/app/')?'site/app':'dist')
  const path = pathname.replace(/^\/app\//,'/')
  const file=resolve(root,'.'+(path==='/'?'/index.html':path))
  if (!file.startsWith(root+'/') || !existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200,{'content-type':mime[extname(file)] || 'application/octet-stream'})
  res.end(readFileSync(file))
})
const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
let browser
async function exercise(target) {
  const built = target !== 'dev'
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'})
  page.setDefaultTimeout(18000)
  let lostPrivateTurn
  const history = []
  const effects = []
  async function waitForEffect(stage) {
    for (let i=0;i<100 && !effects.some(effect=>effect.stage===stage);i++) await page.waitForTimeout(50)
    assert.ok(effects.some(effect=>effect.stage===stage && effect.changed),JSON.stringify(effects))
  }
  const previews = []
  if (shares) await page.addInitScript(mockShareInbox)
  if (links) {
    // Attribute third-party errors to the frame that raised them. The
    // isolated preview deliberately blocks analytics and ad requests.
    page.on('console', message => {
      if (message.text().startsWith('Preview frame:')) console.log(message.text())
    })
    await page.addInitScript(() => {
      window.addEventListener('unhandledrejection', event => console.warn('Preview frame:', location.host, event.reason?.name))
      window.addEventListener('error', event => console.warn('Preview frame:', location.host, event.error?.name))
    })
  }
  page.on('requestfailed',req=>{const url=new URL(req.url()); if(Object.values(emulators).includes(url.host)) console.log('emulator',url.pathname,req.failure().errorText)})
  page.on('pageerror', e=>console.error('Page error',e.message,e.stack?.split('\n').slice(1,4).join('\n')))
  await page.addInitScript(emulatorHosts => { window.__FIREBASE_DEFAULTS__ = {emulatorHosts} }, emulators)
  await page.route('**/*',async route=>{
    const req = route.request()
    const url = new URL(req.url())
    if (Object.values(emulators).includes(url.host)) return route.continue()
    const identity = url.pathname.endsWith('/getContactAvatar')
    if (links && url.hostname === 'sample.example' && url.pathname === '/clip.wav') return route.fulfill(sampleAudio())
    if (links && ['fonts.gstatic.com','www.gstatic.com'].includes(url.hostname)) return route.continue()
    if (links && /(^|\.)(?:youtube-nocookie\.com|youtube\.com|ytimg\.com|googlevideo\.com|ggpht\.com|youtubei\.googleapis\.com)$/.test(url.hostname)) return route.continue()
    const preview = url.pathname.endsWith('/chatLinkPreview')
    const controls = url.pathname.endsWith('/intelligenceControls')
    const endpoint = url.pathname.split('/').at(-1)
    const immediate = (perspective && ['privatePerspective','manageKnowledge'].includes(endpoint))
      || (initiative && endpoint==='manageInitiative') || ((experiences || engine) && ['playExperience','experienceAction','experiencePresentation','callAgent'].includes(endpoint))
      || endpoint==='assistancePresentation' || (memory && endpoint==='manageKnowledge') || risk && ['commitAuthoredRevision','assessDraft','privateSupport'].includes(endpoint)
    if (immediate || identity || preview || controls || url.pathname.endsWith('/communicationOpportunity')) {
      const headers = {'access-control-allow-origin':url.origin===dev?dev:req.headers().origin,'access-control-allow-methods':'POST, OPTIONS',
        'access-control-allow-headers':'authorization,content-type,x-firebase-appcheck,x-firebase-gmpid,x-firebase-client'}
      if(req.method()==='OPTIONS') return route.fulfill({status:204,headers})
      const {data} = req.postDataJSON()
      const token = await auth.verifyIdToken(req.headers().authorization.slice(7))
      assert.equal(token.uid,uid)
      try {
        if (immediate) {
          if (endpoint==='commitAuthoredRevision' && disconnected) {
            interrupted = data.operationId
            return route.abort()
          }
          if (interrupted && endpoint==='commitAuthoredRevision') assert.equal(data.operationId,interrupted)
          const result = await runtime.call(endpoint,uid,data)
          if (perspective && endpoint==='privatePerspective' && data.action==='cancel') cancelObserved()
          if (perspective && endpoint==='privatePerspective' && data.latest==='A private question') {
            if (!lostPrivateTurn) { lostPrivateTurn=data.turnId; return route.abort() }
            assert.equal(data.turnId,lostPrivateTurn)
          }
          if (['assistancePresentation','experiencePresentation'].includes(endpoint)) effects.push({stage:data.stage,id:data.reservationId,changed:result.changed})
          if (endpoint==='commitAuthoredRevision') {
            const {eventId} = result
            if (!commits.has(eventId)) {
              commits.add(eventId)
              await runtime.functions.revisionCommitted.run({data:await store.doc('sourceRevisions/'+eventId).get(),params:{eventId}})
            }
            if (++attempts===1) return route.abort() // lost acknowledgment after commit
          }
          return route.fulfill({headers,json:{result}})
        }
        if (controls) {
          const result = await intelligenceControls.run({auth:{uid:token.uid,token},data})
          return route.fulfill({headers,json:{result}})
        }
        if (preview) {
          previews.push(data.href)
          const result = await chatLinkPreview.run({auth:{uid:token.uid,token},data})
          return route.fulfill({headers,json:{result}})
        }
        if (identity) {
          const result = await getContactAvatar.run({auth:{uid:token.uid,token},data})
          return route.fulfill({headers,json:{result}})
        }
        payload = data
        const result = await communicationOpportunity.run({auth:{uid:token.uid,token},data})
        history.push({operation:data.operation,mode:data.mode,skill:result.skill,colour:result.colour,canWord:result.canWord,
          reflection:Boolean(result.reflection),actions:result.actions?.length,stale:result.stale,available:result.available})
        console.log(target,history.at(-1))
        return route.fulfill({headers,json:{result}})
      } catch(e) {
        console.log('Callable error',e.code)
        return route.fulfill({headers,status:500,json:{error:{status:'INTERNAL'}}})
      }
    }
    // Only the SDK project identifier changes. All app entry points, styles,
    // component code and the real client transport run as built.
    const demoConfig = source=>source.replace(/projectId:\s*['"]getstaie['"]/, 'projectId:"demo-staie-orb"')
    if(url.origin===(built ? assetHost : dev)) {
      if(url.pathname!=='/src/lib/firebase.js' && !url.pathname.includes('/firebase-')) return route.continue()
      const response = await route.fetch()
      return route.fulfill({response,body:demoConfig(await response.text())})
    }
    if (links) console.log('Blocked external request',url.hostname,req.resourceType())
    return route.abort()
  })
  const button = name=>page.getByRole('button',{name,exact:true})
  const orb = page.locator('.living-orb')
  const panel = page.locator('.assistance-panel')
  const reflection = panel.locator('.assist-reflection')
  const capture = async stage=>{
    await page.evaluate(()=>document.fonts.ready)
    if (stage==='guide' || stage==='blank') await page.waitForTimeout(1400)
    await page.screenshot({path:resolve(process.env.TMPDIR || '/tmp','staie-')+target+'-'+stage+'.png'})
  }
  try {
    await page.goto(built?assetHost+(target==='web'?'/app/':'/'):dev)
    await page.getByPlaceholder('Email').fill(email)
    await page.getByPlaceholder('Password').fill(password)
    await button('Sign in').click()
    await page.getByText('Jstel',{exact:true}).first().click()
    if (engine) return await playScreens({page,target,capture,button,other:async(auto=false)=>{
      const {generation}=await activate(runtime,contactUid,uid,linkedAt)
      const act=(action,payload)=>runtime.call('playExperience',contactUid,
        {generation,contactUid:uid,operationId:crypto.randomUUID(),action,payload})
      const {key}=(await act('list',{})).items.find(i=>i.title===(auto?'Lost minutes':'Tandem tales') && i.status==='playing')
      await act('submit',{key,expected:3,values:['A clockmaker']})
      if (auto) {
        const job=(await store.collection('playHostJobs').where('key','==',key).get()).docs[0]
        await runtime.functions.adaptivePlay.run({data:job})
      }
    }})
    if (perspective) {
      await checkPerspective({page,target,button,capture,incoming,room:store.doc(room)})
      return
    }
    if (shares) {
      await checkIncomingShares({ page, target, room:store.doc(room), threadId, uid })
      return
    }
    if (initiative) {
      const section=page.locator('section[data-activity-section="plans"]')
      await section.getByRole('button',{name:/^Plans/}).click()
      await section.getByText('Private visit '+target,{exact:true}).first().waitFor()
      await section.getByRole('button',{name:'Dismiss'}).click()
      await section.getByText('Your private reminder').waitFor({state:'detached'})
      await section.getByRole('button',{name:'Remove',exact:true}).click()
      await section.getByText('Private visit '+target,{exact:true}).waitFor({state:'detached'})
      await section.getByText('Invite to a plan').click()
      await section.getByLabel('Invitation for both of us').fill('Make a map '+target)
      await section.getByLabel('Rough timing').fill('Next weekend')
      await section.getByText('Send invitation').click()
      await section.getByText('Invitation sent · Next weekend').waitFor()
      const {generation}=await activate(runtime,contactUid,uid,linkedAt)
      const act=(action,data={})=>runtime.call('manageInitiative',contactUid,{contactUid:uid,generation,action,...data})
      const [p]=(await act('list')).plans
      assert.equal(p.status,'pending')
      await act('accept',{planId:p.id,expected:p.revision,operationId:'yes'+target})
      await section.getByText('Agreed together · Next weekend').waitFor()
      await section.getByText('Remind me',{exact:true}).click()
      await section.getByLabel('Private reminder').fill('Prepare paper')
      await section.locator('input[type=datetime-local]').first().fill(wallTime(runtime.policy.now()+5*86400000,'UTC'))
      await section.getByText('Save reminder').click()
      await section.getByText('Prepare paper').waitFor()
      assert.equal((await act('list')).plans.length,1)
      await section.getByText('Done',{exact:true}).first().click()
      await section.getByText('Prepare paper').waitFor({state:'detached'})
      assert.equal((await act('list')).plans.length,0)
      await section.getByText('Ideas and quiet hours').click()
      await section.getByLabel('Offer me private ideas').check()
      await section.getByText('Save choices').click()
      await section.getByText('Choices saved.').waitFor()
      console.log('PASS',target,'M6 Home invitation, second participant acceptance, private reminder, completion and controls')
      return
    }
    if (experiences) {
      const ledger=store.doc(room+'/meta/exchange')
      const find=async()=> (await ledger.get()).data().exchanges.find(e=>e.id===target)
      const open=button('Exchange')
      await open.click()
      const article=page.locator('article[data-activity-target="'+target+'"]')
      const input=article.getByLabel('Your response')
      await input.fill('Something different')
      assert.equal(await article.locator('textarea').count(),1)
      await article.getByRole('button',{name:/Get private AI help/}).click()
      await article.getByText('Consider what you want to share.').waitFor()
      assert.equal(await input.inputValue(),'Something different')
      assert.equal(await article.getByText('Send response · Free').count(),0)
      await input.fill('Shorter please')
      await article.getByRole('button',{name:/Get private AI help/}).click()
      await article.getByText('Keep your boundary clear.').waitFor()
      await article.getByText('Use as draft').click()
      assert.equal(await input.inputValue(),'Thanks, I’ll pass.')
      assert.equal((await find()).status,'pending')
      await input.fill('Thanks for inviting me. I’d prefer something else.')
      await article.getByText('Send response · Free').click()
      await article.getByText(/negotiating/).waitFor()
      assert.deepEqual((await find()).assent,{})
      const before=(await ledger.get()).data()
      assert.equal(before.tokenBalances[uid],3)
      await button('Ask').click()
      await button('Suggest ideas').click()
      await page.getByText('Staie idea · Private preview').first().waitFor()
      assert.equal(await button('Use this idea').count(),3)
      await waitForEffect('presented')
      assert.equal((await ledger.get()).data().exchanges.length,before.exchanges.length)
      await button('Use this idea').first().click()
      await page.getByLabel('Medium invitation').fill('Invent a new festival')
      await page.getByLabel('Deep invitation').fill('Design its first parade')
      await page.getByRole('button',{name:/Send invitation/}).click()
      await page.locator('[data-activity-section="exchange"]').waitFor({state:'hidden'})
      assert.equal((await ledger.get()).data().tokenBalances[uid],2)
      assert.equal((await ledger.get()).data().exchanges.at(-1).options.deep,'Design its first parade')
      await button('Question').click()
      const answer=page.getByLabel('Your answer',{exact:true})
      await answer.fill('A first line')
      await answer.press('Enter')
      assert.equal(await answer.inputValue(),'A first line\n')
      const lines='A first line\n'+'Stories and illustrations from home. '.repeat(19)+'\n'+'x'.repeat(115)
      await answer.fill(lines)
      assert.ok(await answer.evaluate(el=>el.clientHeight>=el.scrollHeight-1 && el.scrollWidth<=el.clientWidth+1))
      await button('Answer').click()
      await page.locator('[data-activity-section="question"]').waitFor({state:'hidden'})
      await button('Question').click()
      await page.getByText(/Waiting for/).first().waitFor()
      const sealed=(await store.doc(room+'/meta/play').get()).data().question
      assert.equal(sealed.answers[uid].sealed,true)
      const {generation}=await activate(runtime,contactUid,uid,linkedAt)
      await runtime.call('experienceAction',contactUid,{generation,contactUid:uid,operationId:'second'+target,
        action:'answer',payload:{id:sealed.id,text:'Second\nanswer'}})
      await page.getByText('Second answer',{exact:true}).waitFor()
      const revealed=page.getByText(/A first line/).first()
      assert.equal(await revealed.textContent(),lines)
      assert.ok(await revealed.evaluate(el=>getComputedStyle(el).whiteSpace==='pre-wrap' && el.scrollWidth<=el.clientWidth+1))
      console.log('PASS',target,'Question multiline editing, wrapping, explicit send and reveal')
      console.log('PASS',target,'M5 Home, private preview, visible effect, single field, optional help, human edit, response and invitation')
      return
    }
    await button('Deep').click()
    await orb.waitFor()
    // A freshly seeded turn can raise the normal foreground banner directly
    // above the mobile thread picker. Use its visible dismissal control.
    const dismiss=button('Dismiss notification')
    if (await dismiss.isVisible()) await dismiss.click()
    assert.equal(await orb.evaluate(el=>el.localName),'staie-orb')
    assert.equal(await orb.locator('canvas').count(),1)
    assert.equal(await orb.evaluate(el=>el.getBoundingClientRect().height),44)
    assert.equal(history.length,0)
    if (risk) {
      await page.getByRole('main').getByRole('button',{name:'1',exact:true}).click()
      await page.getByText('Little things',{exact:true}).first().click()
      await page.getByText(incoming,{exact:true}).waitFor()
      const input = page.getByPlaceholder('Message as Rin...')
      const start = Date.now()
      for (const line of ['You fool.', 'Idiot.', 'You are an idiot.']) {
        await input.fill(line)
        await input.press('Enter')
        assert.equal(await input.inputValue(),'')
      }
      console.log(target,'optimistic burst ms',Date.now()-start)
      for (let n=0;n<150 && waiting.length<3;n++) await page.waitForTimeout(100)
      assert.equal(waiting.length,3)
      assert.equal(attempts,4)
      assert.equal(evaluated.length,0)
      const released = Date.now()
      for (const data of waiting.splice(0).reverse()) await runtime.functions.immediateAssessment.run({data})
      assert.equal(evaluated.length,3)
      assert.equal(history.length,0)
      const cue = button('Private support')
      await cue.waitFor({timeout:6000})
      console.log(target,'worker release to visible cue ms',Date.now()-released)
      if (target==='mobile') await page.emulateMedia({reducedMotion:'reduce',forcedColors:'active'})
      await capture('private')
      await cue.click()
      await page.getByText(/leave the personal remark out/).waitFor()
      await capture('support')
      await button('Dismiss').focus()
      await page.keyboard.press('Enter')
      await cue.waitFor({state:'hidden'})
      const shared = await store.collection(room+'/turns').get()
      assert.equal(shared.size,4)
      assert.doesNotMatch(JSON.stringify(shared.docs.map(d=>d.data())),/private support|personal remark|urgency|assessment/i)
      assert.equal((await store.doc('aiSignals/'+contactUid+'/links/'+uid+'/riskSignals/'+threadId).get()).exists,false)
      await activate(runtime,uid,contactUid,linkedAt,{drafts:true,draftRisk:true})
      await input.fill('You idiot.')
      await button('Before sending').waitFor({timeout:5000})
      await button('Before sending').click()
      await input.fill('I disagree.')
      assert.equal(await input.inputValue(),'I disagree.')
      await button('Before sending').waitFor({state:'hidden'})
      assert.equal(evaluated.at(-1).mode,'draft')
      assert.equal(commits.size,3)
      holdDraft = true
      await input.fill('Idiot.')
      for (let n=0;n<40 && !releaseDraft;n++) await page.waitForTimeout(100)
      assert.ok(releaseDraft)
      await input.press('Enter')
      assert.equal(await input.inputValue(),'')
      releaseDraft()
      holdDraft = false
      releaseDraft = null
      for (let n=0;n<40 && !waiting.length;n++) await page.waitForTimeout(100)
      assert.equal(waiting.length,1)
      await runtime.functions.immediateAssessment.run({data:waiting.shift()})
      assert.equal(await button('Before sending').count(),0)
      assert.equal(evaluated.at(-1).mode,'committed')
      assert.equal(evaluated.at(-1).target.text,'Idiot.')
      if (target==='dev') {
        disconnected = true
        await input.fill('Test connection recovery.')
        await input.press('Enter')
        for (let n=0;n<40 && !interrupted;n++) await page.waitForTimeout(100)
        assert.ok(interrupted)
        assert.equal(commits.size,4)
        await page.evaluate(async () => {
          const sync = await import('/src/lib/firestoreSync.js')
          sync.stopSync()
        })
        disconnected = false
        await page.evaluate(async ({uid,email,contactUid})=>{
          const sync = await import('/src/lib/firestoreSync.js')
          await sync.startSync(uid,email,contactUid)
        },{uid,email,contactUid})
        for (let n=0;n<60 && !waiting.length;n++) await page.waitForTimeout(100)
        assert.equal(waiting.length,1)
        await runtime.functions.immediateAssessment.run({data:waiting.shift()})
        assert.equal(commits.size,5)
        assert.equal(evaluated.at(-1).target.text,'Test connection recovery.')
        interrupted = null
        console.log('PASS T36 operation survived offline Sync restart with same identifier')
      }
      console.log('PASS',target,'optimistic burst, lost acknowledgement, private cue, keyboard dismissal, stale draft and independent send')
      return
    }
    await orb.click()
    await panel.getByLabel('What do you want to say?').waitFor()
    if (memory) {
      await button('Preferences').click()
      await button('Review private memory').click()
      await button('Add a preference').click()
      await panel.getByLabel('Private preference for this chat').fill('I like shorter explanations.')
      await button('Save privately').click()
      await button('Review private memory').click()
      await panel.getByText('I like shorter explanations.').waitFor()
      await capture('private-review')
      await button('Correct').click()
      await panel.getByRole('textbox',{name:'Correction'}).fill('Leave room for detail.')
      await button('Save privately').click()
      await button('Review private memory').click()
      await panel.getByText('Leave room for detail.').waitFor()
      await button('Remove memory').click()
      await button('Review private memory').click()
      await panel.getByText('No saved entries on this page.').waitFor()
      await button('Close private memory').click()
      await button('Review shared memory').click()
      await panel.getByText('No saved entries on this page.').waitFor()
      await button('Close shared memory').click()
      assert.equal(history.length,0)
      console.log('PASS',target,'private and shared memory review, save, correction, removal, no incidental inference')
      return
    }
    assert.equal(history.length,0)
    assert.equal(await button('Bring into chat').count(),0)
    await capture('blank')
    await button('Close assistance').click()
    history.length = 0
    await page.getByRole('main').getByRole('button',{name:'1',exact:true}).click()
    await page.getByText('Little things',{exact:true}).first().click()
    await page.getByText(incoming,{exact:true}).waitFor()
    if (links) {
      await checkChatLinks({page, target, previews, capture})
      return
    }
    // ADR-022. The host preference must leave the approved animation intact.
    if (target==='mobile') await page.emulateMedia({reducedMotion:'reduce'})
    await page.locator('.orb-label').waitFor()
    await waitForEffect('cue')
    assert.deepEqual(effects.map(e=>e.stage),['cue'])
    const colour = await orb.locator('.orb-label').evaluate(e=>getComputedStyle(e).color)
    const label = await orb.locator('.orb-label').innerText()
    assert.equal(await orb.evaluate(el=>el.shadowRoot.querySelector('.symbol').offsetWidth),32)
    assert.ok(await orb.evaluate(el=>el.hasAttribute('active') && el.renderer.drift===1.2))
    const control=orb.getByRole('button',{name:label,exact:true})
    assert.ok(await orb.evaluate(el=>!!el.frame && el.renderer.motion(.4).bounce===-25))
    await control.focus()
    await page.keyboard.press('Enter')
    await button('Help me find the words').waitFor()
    assert.equal(await orb.locator('.orb-label').count(),0)
    assert.equal(await panel.locator('.assist-heading span').innerText(),label)
    await button('Close assistance').click()
    assert.equal(await orb.locator('.orb-label').innerText(),label)
    await orb.click()
    await button('Help me find the words').waitFor()
    assert.equal(await orb.locator('.orb-label').count(),0)
    if(history[0].actions) {
      assert.equal(await panel.locator('.assist-row').count(),0)
      await button('More approaches').click()
      assert.equal(await panel.locator('.assist-row button').count(),history[0].actions)
      await button('More approaches').click()
    }
    await capture('guide')
    await waitForEffect('opened')
    assert.deepEqual(effects.map(e=>e.stage),['cue','presented','opened'])
    assert.equal(new Set(effects.map(e=>e.id)).size,1)
    assert.doesNotMatch(await panel.locator('.assist-approach').textContent(), /[?？;]/u)
    const question = await reflection.textContent()
    assert.match(question,/^[^?]+\?$/)
    assert.equal(colour,await reflection.evaluate(e=>getComputedStyle(e).color))
    assert.ok(await reflection.evaluate(e=>{
      const {x,y,width,height} = e.getBoundingClientRect()
      return e.contains(document.elementFromPoint(x+width/2,y+height/2))
    }))
    await button('Help me find the words').click()
    await button("I'd like to say it differently").waitFor()
    assert.equal(await reflection.textContent(),question)
    await capture('wording')
    await button("I'd like to say it differently").click()
    await button('Use my own words').waitFor()
    assert.equal(await reflection.textContent(),question)
    await capture('own')
    assert.deepEqual(history.map(entry=>entry.operation),['guide','wording'])
    assert.equal(history[0].skill,history[1].skill)
    assert.equal(await orb.getAttribute('data-colour'),history[0].colour)
    assert.equal(await panel.locator('.assist-caption').count(),2)
    assert.equal(colour,await panel.locator('.assist-heading').evaluate(e=>getComputedStyle(e).color))
    assert.equal(colour,await panel.locator('.assist-caption-row .assist-link').evaluate(e=>getComputedStyle(e).color))
    const previous = await panel.locator('.assist-example').innerText()
    const instruction = 'Make this a short, informal question.'
    await panel.getByLabel('What do you want to say?').fill(instruction)
    assert.equal(history.length,2)
    await button('Update wording').click()
    await button('Bring into chat').waitFor()
    assert.equal(history.at(-1).operation,'personalize')
    assert.equal(payload.instruction,instruction)
    assert.equal(payload.previous,previous)
    assert.equal(payload.draft,undefined)
    assert.equal(await panel.locator('textarea').count(),0)
    assert.ok(await button('Use my own words').isEnabled())
    assert.ok(await button("I'd like to say it differently").isEnabled())
    assert.notEqual(await panel.locator('.assist-example').innerText(),previous)
    assert.equal(await reflection.textContent(),question)
    assert.equal(await orb.locator('.orb-label').count(),0)
    await capture('updated')
    const updated = await panel.locator('.assist-example').innerText()
    await button('Another version').click()
    await page.waitForFunction(old=>{
      const text = document.querySelector('.assist-example')?.innerText
      return text && text !== old
    },updated)
    assert.equal(history.at(-1).operation,'rewrite')
    assert.equal(payload.previous,updated)
    assert.equal(payload.trail.examples.at(-1).wording,updated)
    assert.equal(payload.selected.trail,undefined)
    assert.equal(payload.instruction,undefined)
    assert.equal(await reflection.textContent(),question)
    assert.ok(await button('Use my own words').isEnabled())
    await button('Different approach').click()
    await page.waitForFunction(old=>document.querySelector('.assist-reflection')?.textContent !== old,question)
    const alternate = await reflection.textContent()
    const nextColour = await reflection.evaluate(e=>getComputedStyle(e).color)
    assert.doesNotMatch(await panel.locator('.assist-approach').textContent(), /[?？;]/u)
    assert.match(alternate,/^[^?]+\?$/)
    assert.notEqual(question,alternate)
    assert.equal(await button('Use my own words').count(),0)
    assert.equal(payload.trail,undefined)
    assert.ok(!JSON.stringify(payload).includes(instruction))
    assert.notEqual(colour,nextColour)
    console.log('PASS',target,'full app and linked room',colour,question,nextColour,alternate)
    await capture('alternate')
    await button('Ask').click()
    const aim='What could I check before offering help?'
    await panel.getByLabel('What do you want to say?').fill(aim)
    await button('Help me understand').click()
    await panel.locator('.assist-approach').filter({hasText:'Check whether'}).waitFor()
    assert.equal(await panel.locator('.assist-guidance .assist-secondary').count(),2)
    assert.equal(payload.instruction,aim)
    assert.equal(payload.selected,undefined)
    assert.equal(await panel.locator('.assist-example').count(),0)
    await button('Ask').click()
    await panel.getByLabel('What do you want to say?').fill('Offer to listen.')
    await button('Help me find the words').click()
    await button('Bring into chat').waitFor()
    assert.equal(await panel.locator('.assist-approach').count(),0)
    assert.equal(payload.operation,'wording')
    assert.equal(payload.instruction,'Offer to listen.')
    console.log('PASS',target,'T06/08 direct understanding and separate writing without a lesson')
    if (target === 'mobile') {
      await page.emulateMedia({reducedMotion:'reduce',forcedColors:'active'})
      await button('Preferences').focus()
      await page.keyboard.press('Enter')
      const auto = page.getByRole('checkbox',{name:'Look for ideas automatically as we chat'})
      await auto.focus()
      await page.keyboard.press('Space')
      assert.equal(await auto.isChecked(),false)
      assert.equal(await page.getByRole('checkbox',{name:'Transcribe voice notes I send'}).isChecked(),false)
      await button('Save preferences').focus()
      await page.keyboard.press('Enter')
      await panel.waitFor({state:'hidden'})
      const view = (await store.doc('aiViews/'+uid+'/links/'+contactUid).get()).data()
      assert.equal(view.choices.automatic,false)
      assert.equal(view.choices.conversation,true)
      console.log('PASS T35 keyboard discovery and independent revocation under forced colors with full orb motion')
    }
  } catch(e) {
    console.error((await page.locator('body').innerText()).slice(-660))
    await capture('failure')
    throw e
  } finally { await page.close() }
}
try {
  await seed()
  await new Promise(resolve=>assets.listen(5174,'127.0.0.1',resolve))
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN || (existsSync(mac)?mac:undefined)})
  for (const target of process.argv.includes('--all')?['dev','web','mobile']:['dev']) {
    if (initiative) {
      const {generation}=await activate(runtime,uid,contactUid,linkedAt)
      const at=runtime.policy.now()+60000
      const plan=await runtime.call('manageInitiative',uid,{contactUid,generation,action:'remind',
        operationId:'closed'+target,terms:'Private visit '+target,timing:{at,zone:'UTC',expression:wallTime(at,'UTC')}})
      offset+=61000
      const {work}=(await store.doc('aiCommitments/'+plan.id).get()).data()
      assert.equal(await processDue(store,runtime.policy,work),'offered')
    }
    if (experiences) {
      const {generation}=await activate(runtime,contactUid,uid,linkedAt)
      const command=(action,payload,operationId)=>runtime.call('experienceAction',contactUid,
        {generation,contactUid:uid,operationId,action,payload})
      await command('sync',{},'sync'+target)
      await store.doc(room+'/meta/play').set({date:new Date().toISOString().slice(0,10),promptVersion:3,
        question:{id:'question'+target,text:'What did you make?',answers:{}}},{mergeFields:['date','promptVersion','question']})
      await store.doc(room+'/meta/exchange').update({tokenBalances:{[uid]:3,[contactUid]:3}})
      await command('invite',{id:target,tier:'light',content:'Draw a tiny map together'},target)
    }
    if (engine && target==='dev') {
      const {generation}=await activate(runtime,contactUid,uid,linkedAt)
      const action=(operation,name,payload,id=crypto.randomUUID())=>runtime.call(operation,contactUid,
        {generation,contactUid:uid,operationId:id,action:name,payload})
      await action('experienceAction','sync',{})
      const {key}=await action('playExperience','design',{request:'quest'})
      await action('experienceAction','invite',{id:'mediaOffer',options:{light:'Paint',medium:'Photograph',deep:'Build'},
        playKeys:{medium:key}},'mediaOffer')
    }
    await exercise(target)
    if (!risk) offset+=181000 // Next independent visit follows expiry of the prior cue.
    if (risk) {
      offset += 40000
      attempts = 0
      commits.clear()
      evaluated.length = 0
      await activate(runtime,uid,contactUid,linkedAt,{drafts:false,draftRisk:false})
    }
    if (links || shares || risk) {
      const turns = await store.collection(room+'/turns').get()
      for (const doc of turns.docs) if (doc.id !== turnId) await doc.ref.delete()
      if (shares) {
        const threads = await store.collection(room+'/threads').get()
        for (const doc of threads.docs) if (doc.id !== threadId) await doc.ref.delete()
      }
    }
  }
} finally {
  await browser?.close()
  assets.close()
  await store.terminate()
}
