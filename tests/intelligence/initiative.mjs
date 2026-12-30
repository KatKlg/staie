// Synthetic clocks, authenticated callables, real transactions and injected transports.
import assert from 'node:assert/strict'
import { activate, install, response, envelope } from './fixtures.mjs'
import { offer } from './experienceFixture.mjs'
import { processDue, recoverDue } from '../../functions/intelligence/initiative/worker.mjs'
import { opportunityFor, afterDate, local, quiet, timing } from '../../functions/intelligence/initiative/state.mjs'
import { fingerprint } from '../../functions/intelligence/contracts.mjs'
import { processLearning } from '../../functions/intelligence/knowledge/worker.mjs'
import { day } from '../../functions/intelligence/knowledge/scope.mjs'
import { commitRevision } from '../../functions/intelligence/events/revisions.mjs'

let now=Date.UTC(2027,0,1,18), serial=0, script, during
const requests=[], pushes=[], events=[]
const runtime=install(async raw=>{
  const body=JSON.parse(raw),ctx=JSON.parse(body.contents[0].parts[0].text)
  const header=body.systemInstruction.parts[0].text
  if (ctx.text==='I like origami') {
    assert.match(header,/# A12/)
    return response({id:ctx.id,revision:ctx.revision,proposals:[{source:ctx.id,kind:'statement',
      subject:'author',predicate:'interest',topic:'origami',value:ctx.text,uncertainty:'low',prior:null}]})
  }
  assert.match(header,/# A10/)
  if (ctx.task!=='significance') assert.match(header,/# A11/)
  if (ctx.task==='initiative') for (const role of ['A06','A07','A08','A09']) assert.ok(header.includes('# '+role))
  requests.push(ctx)
  if (during) {const fn=during; during=null; await fn()}
  return response(script(ctx))
})
const {db,policy,call}=runtime
Object.assign(policy,{initiative:true,writer:true,knowledge:true,now:()=>now,observe:x=>events.push(x),notify:async p=>pushes.push(p)})
const a='planA',b='planB',peer=u=>u===a?b:a
const settings=(u,choices)=>activate(runtime,u,peer(u),'plans',choices)
const run=(u,action,data={})=>call('manageInitiative',u,{generation,contactUid:peer(u),action,
  ...(!['list','reveal','presented','declinedOffer','deferred','accepted','device'].includes(action) && {operationId:'op'+ ++serial}),...data})
const list=u=>run(u,'list')
const clock=at=>({at,expression:local(at,'Europe/Athens'),zone:'Europe/Athens'})
const target=p=>({planId:p.id,expected:p.revision})
const record=async id=>(await db.doc('aiWork/'+id).get()).data()
const work=async p=>(await db.doc('aiCommitments/'+p.id).get()).data().work
const jobs=async lane=>(await db.collection('aiWork').where('lane','==',lane).get()).docs.map(d=>d.data())
  .filter(w=>w.generation===generation && w.status==='ready')
const due=id=>processDue(db,policy,id)
const fails=(promise,reason)=>assert.rejects(promise,e=>e.details?.reason===reason)
const update=async(u,role,extra={})=>run(u,'settings',{controlRevision:(await settings(u)).scopeRevision,
  settings:{start:null,end:null,role,zone:'Europe/Athens',space:false,...extra}})
const tap=(uid,reference)=>call('manageInitiative',uid,{action:'open',reference,token:'synthetic'})
const idea=ctx=>({decision:'offer',offers:[{recipient:'me',objective:'Explore a sound together',
  idea:'Would you like to collect a sound for a tiny duet?',role:'Find a sound',alternative:'Describe one instead',
  mode:'async',safe:true,voluntary:true,cost:'low',requiresPurchase:false,references:ctx.focus?[ctx.focus.id]:[],
  premise:{...offer('duo',ctx.focus?'duet':'sound').premise,format:'collaboration'}}]})
const send=(user,text)=>commitRevision(db,user,{generation,contactUid:peer(user),type:'create',expected:0,
  threadId:'time',turnId:'msg'+ ++serial,operationId:'post'+serial,text,display:{senderTimeZone:'Europe/Athens'},
  starter:{name:'Time',spaceId:'s'}},now)
let generation
try {
  await db.doc('rooms/'+a+'_'+b).set({members:[a,b]})
  for (const uid of [a,b]) await db.doc('users/'+uid+'/meta/profile').set({links:[{uid:peer(uid),linkedAt:'plans'}]})
  generation=(await settings(a)).generation
  assert.equal((await settings(b)).effective.initiative,false)
  const pattern=[{action:'invite',actor:a},{action:'accept',actor:b},{action:'invite',actor:a}]
  assert.equal(opportunityFor({members:[a,b]},pattern),b)
  assert.equal(opportunityFor({members:[a,b]},pattern.slice(1)),undefined)
  assert.equal((await run(a,'visit')).ok,false)
  assert.equal(afterDate('tomorrow',Date.UTC(2027,2,27,19),'Europe/Athens'),Date.UTC(2027,2,28,21))
  assert.equal(afterDate('tomorrow',now,null),null)
  assert.equal(afterDate('2027-02-31',now,'Europe/Athens'),null)
  assert.throws(()=>timing({...clock(now+day),expression:'Sunday'},now))
  assert.equal(quiet({start:'22:00',end:'07:00',zone:'Europe/Athens'},now+3*3600000),true)
  const privatePlan=await run(a,'remind',{terms:'PRIVATE_NOTE',timing:clock(now+60000)})
  assert.deepEqual((await list(b)).plans,[])
  await fails(run(b,'cancelled',target(privatePlan)),'permission-denied')
  const reminder=await work(privatePlan)
  assert.equal(await due(reminder),undefined)
  now+=60000
  const dispatched=[]
  await recoverDue(db,policy,(lane,body)=>{if(body.workId===reminder) dispatched.push({lane,body})})
  assert.deepEqual(dispatched,[{lane:'continuity',body:{workId:reminder}}])
  assert.equal((await Promise.all([due(reminder),due(reminder)])).filter(x=>x==='offered').length,1)
  const privateCard=(await list(a)).offer
  assert.equal(privateCard.idea,undefined)
  assert.equal((await run(a,'reveal',{reference:privateCard.reference,instance:'phone'})).idea,'PRIVATE_NOTE')
  assert.equal((await list(b)).offer,null)
  assert.equal(pushes.length,0)
  assert.equal(requests.length,0)
  await run(a,'completed',target(privatePlan))
  assert.equal((await list(a)).offer,null)
  console.log('PASS T20/23 defaults, private reminder without AI or push, recovered closed-app claim and second-device completion')

  // No Home, chat, learning or completed activity. A real grant transition
  // creates a finite opportunity, independent of both clients' lifetimes.
  await settings(a,{initiative:true,receiveInitiative:true})
  assert.equal((await jobs('initiative')).length,0)
  await settings(b,{initiative:true})
  await settings(a,{receiveInitiative:true})
  const [future]=await jobs('initiative')
  assert.equal((await jobs('initiative')).length,1)
  assert.equal(future.origin,'openness')
  assert.equal(future.owner,a)
  assert.ok(future.due>now && future.expiresAt>future.due)
  assert.equal(await due(future.id),undefined)
  now+=day // still inside the future window, same local hour for the quiet-hours fixture
  const queue=[]
  await recoverDue(db,policy,(lane,body)=>{if(lane==='initiative') queue.push(body)})
  assert.ok(queue.some(body=>body.workId===future.id))
  script=()=>({decision:'quiet',offers:[]})
  assert.equal(await due(future.id),'quiet')
  assert.deepEqual(requests.at(-1).messages,[])
  assert.equal(requests.at(-1).knowledge,undefined)
  assert.equal((await jobs('initiative')).length,0)
  assert.equal((await list(a)).offer,null)
  console.log('PASS independent eligibility without clients, chat or memory, one-shot recovery and silence')

  const choices={initiative:true,receiveInitiative:true,automatic:true,activities:true}
  await settings(a,choices)
  await settings(b,{...choices,notifications:true})
  await db.doc('users/'+b+'/meta/push').set({tokens:['synthetic']})
  await run(b,'device',{token:'synthetic'})
  await update(a,'participate')
  await update(b,'initiate')
  let p=await run(a,'invite',{terms:'Make bread sometime',timing:{expression:'Sunday'}})
  await fails(run(a,'accept',target(p)),'stale')
  await run(b,'accept',target(p))
  assert.equal(await work(p),undefined)
  assert.equal((await list(b)).plans[0].timing.expression,'Sunday')
  p=await run(b,'revise',{...target(p),terms:'Try sourdough',timing:clock(now+day)})
  await fails(run(b,'accept',target(p)),'stale')
  assert.equal((await list(a)).plans[0].agreed,false)
  await run(a,'accept',target(p))
  const id=await work(p)
  assert.equal((await record(id)).owner,b)
  await send(a,'A different subject.')
  now+=31000
  script=()=>({space:null,intent:null,updates:[]})
  assert.equal(await due((await jobs('significance'))[0].id),'assessed')
  script=idea
  now+=day
  await update(b,'initiate',{start:'19:00',end:'21:00'})
  assert.equal(await due(id),'ready')
  await update(b,'initiate')
  now+=16*60000
  assert.equal(await due(id),'offered')
  assert.equal(requests.at(-1).focus.terms,'Try sourdough')
  assert.doesNotMatch(JSON.stringify(requests),/PRIVATE_NOTE/)
  assert.equal(pushes.length,1)
  assert.doesNotMatch(JSON.stringify(pushes),/sourdough|sound|planA/)
  const reference=pushes[0].data.reference
  assert.equal((await tap(b,reference)).contactUid,a)
  await fails(tap(a,reference),'stale')
  assert.equal((await list(a)).offer,null)
  assert.equal((await list(b)).offer.reference,reference)
  const child=await run(b,'remind',{terms:'Bring water',parent:{id:p.id,revision:p.revision},timing:clock(now+60000)})
  const privateJob=await work(child)
  await run(a,'completed',target(p))
  assert.equal((await record(privateJob)).status,'superseded')
  await fails(tap(b,reference),'stale')
  assert.equal((await list(b)).offer,null)
  console.log('PASS T19/20/21/23 uncertain date, revised terms, assent, quiet deferral, unrelated chat, selected role, generic push and stale tap')

  now+=2*day
  await settings(b,{notifications:false,learning:true})
  assert.equal((await run(a,'visit')).ok,true)
  assert.equal((await run(a,'visit')).ok,false)
  const opening=(await jobs('initiative')).find(w=>w.origin==='home')
  now+=61000
  assert.equal(await due(opening.id),'offered')
  assert.equal(pushes.length,1)
  const card=(await list(b)).offer
  const instance={reference:card.reference,instance:'phone'}
  assert.equal(requests.at(-1).task,'initiative')
  assert.equal((await db.collectionGroup('aiExposures').where('decision','==',opening.id).get()).size,0)
  assert.equal((await run(b,'reveal',instance)).idea,idea({}).offers[0].idea)
  await fails(run(b,'reveal',{...instance,instance:'tablet'}),'stale')
  await run(b,'presented',instance)
  await fails(run(b,'presented',{...instance,instance:'other'}),'stale')
  await run(b,'declinedOffer',instance)
  assert.equal((await list(b)).offer,null)
  assert.equal((await list(b)).plans.length,0)
  console.log('PASS T21/34 voluntary private creative initiative with shared learning off, two devices, no dispatch exposure or automatic invitation')

  now+=day
  const assess=async(text,make)=>{
    await send(a,text)
    now+=31000
    script=ctx=>make(ctx.messages.at(-1).id)
    const w=(await jobs('significance')).find(j=>j.nextEligibleAt<=now)
    assert.equal(await due(w.id),'assessed')
  }
  await assess('Maybe make bread someday.',message=>({updates:[],space:null,
    intent:{kind:'tentative',message,quote:'make bread someday',expression:'someday'}}))
  assert.equal((await list(b)).intents[0].kind,'tentative')
  assert.equal((await list(b)).plans.length,0)
  await assess('Recital tomorrow',message=>({updates:[],space:null,
    intent:{kind:'event',message,quote:'Recital tomorrow',expression:'tomorrow'}}))
  assert.equal((await list(b)).intents.length,2)
  assert.equal((await jobs('continuity')).find(w=>w.origin==='chat').due,afterDate('tomorrow',now-31000,'Europe/Athens'))
  await assess('I want some space.',message=>({updates:[],intent:null,space:{message,quote:'some space',requested:true},
    opening:{reason:'change',message,quote:'some space'}}))
  assert.deepEqual((await list(b)).intents,[])
  assert.equal((await jobs('initiative')).some(w=>w.origin==='change'),false)
  assert.equal((await run(b,'visit')).ok,true)
  now+=61000
  assert.equal(await due((await jobs('initiative')).find(w=>w.origin==='home').id),'permission-denied')
  await assess('Ready again.',message=>({updates:[],intent:null,space:{message,quote:'Ready again.',requested:false}}))
  const plan=async()=>{
    const row=await run(a,'invite',{terms:'Try a story',timing:clock(now+180000)})
    await run(b,'accept',target(row))
    now+=181000
    return row
  }
  p=await plan()
  script=idea
  during=()=>run(b,'cancelled',target(p))
  await due(await work(p))
  assert.equal((await list(b)).offer,null)
  p=await plan()
  script=ctx=>({...idea(ctx),send:true})
  assert.equal(await due(await work(p)),'invalid-result')
  p=await plan()
  during=()=>settings(a,{initiative:false})
  assert.equal(await due(await work(p)),'permission-denied')
  assert.equal((await list(b)).offer,null)
  await settings(a,{initiative:true})
  now+=day*3
  const exchange=(uid,action,payload={},operationId='exchange'+ ++serial)=>call('experienceAction',uid,{
    contactUid:peer(uid),generation,action,payload,operationId})
  await exchange(a,'sync')
  await exchange(a,'invite',{id:'round',tier:'light',content:'Make a drawing'},'round')
  await exchange(b,'accept',{id:'round',expected:1})
  const follow=(await jobs('continuity')).find(w=>w.origin==='exchange')
  assert.equal(follow.owner,b)
  await exchange(b,'complete',{id:'round',expected:2,text:'A watercolor'})
  now+=day
  assert.equal(await due(follow.id),'stale')
  const newWindow=(await jobs('initiative')).find(w=>w.origin==='activity')
  assert.ok(newWindow)
  assert.equal((await list(b)).offer,null)
  const note=await send(a,'An idea for Tuesday')
  now+=31000
  const review=(await jobs('significance')).find(w=>w.source.eventId===note.eventId)
  during=()=>commitRevision(db,a,{contactUid:b,generation,threadId:'time',turnId:review.source.turnId,
    operationId:'lateEdit',type:'edit',expected:1,text:'Different subject'},now)
  script=()=>({updates:[],intent:null,space:null})
  assert.equal(await due(review.id),'stale')
  assert.deepEqual((await list(b)).intents,[])
  const revision=(await jobs('significance')).find(w=>w.source.turnId===review.source.turnId)
  now+=31000
  assert.equal(await due(revision.id),'assessed')
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/An idea for Tuesday/)
  now+=day
  p=await plan()
  script=()=>{throw new Error('injected outage')}
  const disrupted=await work(p)
  assert.equal(await due(disrupted),'ready')
  now+=61000
  script=()=>({decision:'quiet',offers:[]})
  assert.equal(await due(disrupted),'quiet')
  assert.ok((await list(b)).plans.some(row=>row.id===p.id && row.status==='active'))
  console.log('PASS T20/22/29/36 activity completion invalidation, late edit, outage recovery, quiet and human plan preservation')
  now+=day
  const occasion='My exhibition opens next week.'
  await assess(occasion,message=>({updates:[],intent:null,space:null,
    opening:{reason:'occasion',message,quote:occasion}}))
  const upcoming=(await jobs('initiative')).find(w=>w.origin==='occasion')
  assert.ok(upcoming)
  const changeText='My evenings have opened up.'
  await assess(changeText,message=>({updates:[],intent:null,space:null,
    opening:{reason:'change',message,quote:changeText}}))
  const shifted=(await jobs('initiative')).find(w=>w.origin==='change' && w.source)
  assert.ok(shifted)
  assert.doesNotMatch(JSON.stringify(shifted),/evenings/)
  now+=121000
  script=()=>({decision:'quiet',offers:[]})
  const calls=requests.length
  assert.equal(await due(upcoming.id),'stale')
  assert.equal(requests.length,calls)
  assert.equal(await due(shifted.id),'quiet')
  assert.equal(requests.at(-1).focus.id,shifted.source.eventId)
  assert.equal(requests.at(-1).knowledge,undefined)
  await settings(a,{sharedLearning:true})
  await settings(b,{sharedLearning:true})
  const memory=async(action,other={})=>call('manageKnowledge',b,{...envelope(await settings(b),a),
    action,visibility:'shared',...(action!=='review' && {operationId:'claim'+ ++serial}),...other})
  const count=(await jobs('initiative')).length
  await memory('declare',{visibility:'private',topic:'journaling',predicate:'interest',value:'PRIVATE_ONLY'})
  assert.equal((await jobs('initiative')).length,count)
  await memory('declare',{topic:'ceramics',predicate:'interest',value:'I started throwing pots'})
  const found=(await jobs('initiative')).find(w=>w.claim && w.origin==='discovery')
  assert.ok(found)
  assert.doesNotMatch(JSON.stringify(found),/pots|ceramics/)
  now+=61000
  assert.equal(await due(found.id),'quiet')
  assert.equal(requests.at(-1).focus.id,found.claim.id)
  assert.equal(requests.at(-1).knowledge.K01[0].value,'I started throwing pots')
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/PRIVATE_ONLY/)
  const c=(await memory('review')).claims[0]
  await memory('correct',{claimId:c.id,expected:c.version,value:'I started painting pots'})
  const corrected=(await jobs('initiative')).find(w=>w.origin==='change' && w.claim)
  const updated=(await memory('review')).claims[0]
  await memory('delete',{claimId:updated.id,expected:updated.version})
  const prior=requests.length
  now+=61000
  assert.equal(await due(corrected.id),'stale')
  await memory('declare',{topic:'travel',predicate:'circumstance',value:'I am away until tomorrow'})
  const changed=(await jobs('initiative')).find(w=>w.origin==='change' && w.claim)
  await settings(a,{sharedLearning:false})
  now+=61000
  assert.equal(await due(changed.id),'permission-denied')
  assert.equal(requests.length,prior)
  console.log('PASS cited change with learning off, shared discovery, private isolation, correction, deletion and revocation')

  await settings(a,{sharedLearning:true,automatic:false})
  const jobsBefore=(await jobs('initiative')).length
  const authored=await send(a,'I like origami')
  assert.equal(await processLearning(db,policy,fingerprint(['learn',authored.eventId])),'completed')
  assert.ok((await memory('review')).claims.some(c=>c.value==='I like origami' && c.status==='active'))
  assert.equal((await jobs('initiative')).length,jobsBefore)
  assert.ok(!(await jobs('significance')).some(w=>w.source.eventId===authored.eventId))
  console.log('PASS authorized chat learning cannot substitute for disabled automatic assessment')

  const later=await run(a,'remind',{terms:'Check the recipe',timing:clock(now+60000)})
  now+=61000
  assert.equal(await due(await work(later)),'offered')
  const ticket={reference:(await list(a)).offer.reference,instance:'phone'}
  for (const stage of ['reveal','presented','deferred']) await run(a,stage,ticket)
  assert.equal((await list(a)).offer,null)
  const postponed=await work(later)
  assert.equal((await record(postponed)).due,now+3600000)
  now+=3600001
  assert.equal(await due(postponed),'offered')
  await run(a,'cancelled',target(later))
  const old=await run(a,'remind',{terms:'Old reminder',timing:clock(now+60000)})
  now+=day*3
  assert.equal(await due(await work(old)),undefined)
  assert.equal((await record(await work(old))).status,'expired')
  assert.ok(events.some(e=>e.lane==='continuity' && e.ageMs>=0))
  console.log('PASS T19/24/29/30/35/36 tentative evidence, distance, cancellation race, rejected model actions, revocation and outage expiry')
} finally { await db.terminate() }
