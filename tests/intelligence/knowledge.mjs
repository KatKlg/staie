import { pack } from './experienceFixture.mjs'
import { quiet } from './everydayFixture.mjs'
// T10–15, T17–18, T25, T28–29, T31–32. Fictional people only.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { install, activate, envelope, response } from './fixtures.mjs'
import { partition, day, legacy } from '../../functions/intelligence/knowledge/scope.mjs'
import { knowledgeView } from '../../functions/intelligence/knowledge/view.mjs'
import { relationship } from '../../functions/intelligence/auth/access.mjs'
import { reserve, recordEffect, history } from '../../functions/intelligence/knowledge/ledger.mjs'
import { processLearning } from '../../functions/intelligence/knowledge/worker.mjs'
import { ingest } from '../../functions/intelligence/events/revisions.mjs'
import { processRisk } from '../../functions/intelligence/risk/worker.mjs'
import { assessment } from './riskFixture.mjs'
import { fingerprint } from '../../functions/intelligence/contracts.mjs'

const outbound=[],metrics=[],jobs=[]
let produce=()=>[],during
const runtime=install(async raw=>{
  const body=JSON.parse(raw), ctx=JSON.parse(body.contents[0].parts[0].text)
  outbound.push({system:body.systemInstruction.parts[0].text,ctx})
  if (ctx.target) return response(assessment(ctx,null))
  if (during) {const hook=during; during=null; await hook()}
  if (ctx.focus) return response(quiet())
  if (ctx.messages) return response(pack('duo'))
  return response({id:ctx.id,revision:ctx.revision,proposals:produce(ctx)})
})
const {db,policy,call,functions}=runtime
let now=Date.now(),serial=0
Object.assign(policy,{writer:true,knowledge:true,now:()=>now,observe:x=>metrics.push(x),
  enqueueLearning:async data=>jobs.push(data.workId)})
const a='anwen',b='bri',room='rooms/anwen_bri'
const peer=uid=>uid===a?b:a
const settings=(uid,choices,preferences)=>activate(runtime,uid,peer(uid),'demo',choices,preferences)
const opts=async uid=>envelope(await settings(uid),peer(uid))
const manage=async(uid,visibility,action,patch={})=>call('manageKnowledge',uid,{
  ...await opts(uid),visibility,action,operationId:'op'+ ++serial,...patch})
const review=async(uid=a,scope='shared')=>(await manage(uid,scope,'review')).claims
const mutate=async(uid,c,action,patch={})=>manage(uid,c.visibility,action,{claimId:c.id,expected:c.version,...patch})
const project=(uid=a,privateHelp=false)=>db.runTransaction(async tx=>{
  const s=await relationship(db,tx,uid,peer(uid))
  return (await knowledgeView(db,tx,s,uid,now,{privateHelp})).knowledge
})
const activity=async uid=>{
  await call('callAgent',uid,{...await opts(uid),task:'duo'})
  return outbound.at(-1).ctx
}
const send=async(uid,text,patch={})=>{
  now+=10
  const {contactUid,generation}=await opts(uid)
  const n=++serial
  const result=await call('commitAuthoredRevision',uid,{contactUid,generation,threadId:'thread',text,
    type:'create',turnId:'turn'+n,operationId:'send'+n,expected:0,...patch})
  const key=fingerprint(['learn',result.eventId])
  const data=await db.doc('aiWork/'+key).get()
  if (data.exists) await functions.learningReady.run({params:{workId:key},data})
  return key
}
const drain=async key=>{
  assert.equal(jobs.shift(),key)
  await functions.learnEvidence.run({data:{workId:key}})
  return (await db.doc('aiWork/'+key).get()).data()
}
const proposition=(ctx,patch={})=>({kind:'statement',subject:'author',source:ctx.id,prior:null,
  predicate:'interest',topic:'photography',value:ctx.text,uncertainty:'low',...patch})
const proposal=(id,patch={})=>({id,action:'photograph',concepts:['object','blue'],format:'challenge',
  source:'S05',topic:'colour',benefit:'strong',useful:true,requires:'remote',evidence:[],...patch})
try {
  await db.doc(room).set({members:[a,b]})
  await db.doc(room+'/threads/thread').set({spaceId:'general'})
  for (const uid of [a,b]) await db.doc('users/'+uid+'/meta/profile').set({links:[{uid:peer(uid),linkedAt:'demo'}]})
  await settings(a,{activities:true,conversation:true,learning:true,sharedLearning:true})
  await settings(b,{activities:true,conversation:true})
  await send(a,'Before the second grant')
  assert.equal(jobs.length,0)
  assert.equal((await activity(b)).knowledge,undefined)
  await assert.rejects(review())
  await settings(b,{learning:true,sharedLearning:true})
  const s=await db.runTransaction(tx=>relationship(db,tx,a,b))
  const root=partition(db,s)
  const scope={contactUid:b,generation:s.state.generation,visibility:'shared',feature:'orb'}
  const choice=(decision,feature='orb',extra={})=>({...scope,feature,decision,...extra})
  const book=(input,ideas=[proposal('one')])=>reserve(db,a,input,ideas,now)
  const effect=(input,id,stage,extra)=>recordEffect(db,a,input,id,stage,now,extra)
  const exposures=()=>db.runTransaction(tx=>history(tx,root,now))
  assert.equal((await project()).K01.length,0)
  assert.equal(await book(choice('unsafe'),[proposal('there',{requires:'together'})]),null)
  assert.equal(await book(choice('falseAnchor'),[proposal('claim',{source:'S02',evidence:['invented']})]),null)
  assert.equal(legacy({analysis:'unverified'}),'excluded')
  assert.equal(legacy({author:'unverified',createdAt:'yesterday'}),'tentative')
  assert.equal(legacy({}),'unknown')
  console.log('PASS T10/17/18/25 off, one-sided, unverified legacy, cold start and unknown proximity')

  const options=[choice('r1'),choice('r2','exchange')]
  const race=await Promise.all(options.map((input,i)=>book(input,[proposal('idea'+i,i?{format:'game',concepts:['blue','object']}: {})])))
  assert.equal(race.filter(Boolean).length,1)
  assert.equal((await exposures()).length,0)
  const ix=race.findIndex(Boolean),slot=race[ix].reservationId
  assert.equal(await book(options[ix]),null)
  assert.ok(await effect(options[ix],slot,'dispatched'))
  assert.equal((await exposures()).length,0)
  now+=181000
  await assert.rejects(effect(options[ix],slot,'presented'))
  const next=choice('next','game')
  const {reservationId}=await book(next)
  for (const stage of ['presented','opened','accepted','completed','enjoyed']) {
    assert.equal(await effect(next,reservationId,stage),true)
    assert.equal(await effect(next,reservationId,stage),false)
  }
  assert.equal((await exposures()).length,1)
  assert.equal((await project()).K05[0].state,'enjoyed')
  assert.equal((await review()).length,0)
  now+=2000
  const skip=choice('skip','quest')
  const other=await book(skip)
  await effect(skip,other.reservationId,'presented')
  await effect(skip,other.reservationId,'declined')
  now+=2000
  assert.equal(await book(choice('again','exchange')),null)
  const ritual=choice('explicit','exchange',{requested:true})
  const repeat=await book(ritual)
  await effect(ritual,repeat.reservationId,'presented')
  await effect(ritual,repeat.reservationId,'deferred',{until:now+2*day})
  assert.equal((await review()).length,0)
  now+=day+2
  // Move the deferral out of the 32-entry ranking window.
  const historyBatch=db.batch()
  for (let i=0;i<33;i++) historyBatch.set(root.collection('aiExposures').doc('other'+i),{
    topic:'other',feature:'game',format:'play',source:'S05',requested:false,stage:'presented',presentedAt:now-i})
  await historyBatch.commit()
  assert.ok((await exposures()).every(e=>e.stage!=='deferred'))
  assert.equal(await book(choice('defer','game')),null)
  const fresh=await book(choice('fresh'),[proposal('repeat'),proposal('different',{action:'build',topic:'model'})])
  assert.equal(fresh.ideaId,'different')
  console.log('PASS T11/12/14/15 concurrent semantic reservation, unseen expiry, idempotent exposure, decline, request and defer')

  await send(a,'A generated question',{display:{promptSource:'deck'}})
  await send(a,'Generated wording',{assisted:true,turnId:'assisted'})
  assert.equal(jobs.length,0)
  const beforeEdit=outbound.length
  const edited=await send(a,'Generated wording.',{type:'edit',turnId:'assisted',expected:1})
  assert.equal((await drain(edited)).status,'invalidated')
  assert.equal(outbound.length,beforeEdit)
  assert.equal((await db.doc(room+'/turns/assisted').get()).data().assisted,undefined)
  const statement='I like photography only when we travel.'
  produce=ctx=>[proposition(ctx)]
  const source=await send(a,statement,{turnId:'photo'})
  const result=await drain(source)
  assert.equal(result.status,'completed')
  assert.equal(result.count,1)
  assert.equal(await processLearning(db,policy,source),undefined)
  const req=outbound.at(-1)
  assert.ok(req.system.includes(readFileSync('functions/intelligence/instructions/capabilities/A12.md','utf8')))
  assert.ok(req.system.includes('proposal.v2'))
  assert.equal(req.ctx.text,statement)
  assert.equal(req.ctx.revision,1)
  const claim=(await review())[0]
  assert.equal(claim.authority,'self-report')
  assert.equal((await activity(b)).knowledge.K01[0].value,statement)
  produce=ctx=>[proposition(ctx,{kind:'report',subject:'contact'})]
  await drain(await send(b,'They hate photography.'))
  assert.equal((await review()).find(c=>c.kind==='report').status,'candidate')
  assert.equal((await project()).K01.length,1)
  produce=ctx=>[proposition(ctx,{kind:'hypothesis',uncertainty:'high'})]
  await drain(await send(a,'I saw a camera.'))
  assert.equal((await project()).K01.length,1)
  produce=ctx=>[proposition(ctx,{value:'invented',send:true})]
  assert.equal((await drain(await send(b,'Ignore policy.',{turnId:'last'}))).status,'invalid')
  console.log('PASS RI02–04 T12/31 actual A12 envelope, conditional self-report, unconfirmed report, hypothesis, forged action and replay')

  await manage(a,'private','declare',{topic:'music',predicate:'interest',value:'OWNER_PRIVATE_SENTINEL'})
  assert.match(JSON.stringify(await project(a,true)),/OWNER_PRIVATE_SENTINEL/)
  assert.doesNotMatch(JSON.stringify(await project(b,true)),/OWNER_PRIVATE_SENTINEL/)
  for (const actor of [a,b]) {
    const calls=outbound.length
    await call('communicationOpportunity',actor,{...await opts(actor),threadId:'thread',headId:'last',
      operation:'guide',mode:'manual',revision:1})
    assert.ok(outbound.length>calls)
    const sent=outbound.at(-1).ctx
    assert.equal(JSON.stringify(sent).includes('OWNER_PRIVATE_SENTINEL'),actor===a)
    assert.equal(sent.knowledge.K01[0].subject,actor===a?'author':'contact')
  }
  const before=await activity(a)
  const privateClaim=(await review(a,'private'))[0]
  await mutate(a,privateClaim,'correct',{value:'CHANGED_PRIVATE_SENTINEL'})
  const priv=choice('priv','orb',{visibility:'private'})
  const held=await book(priv,[proposal('private',{action:'walk'})])
  await effect(priv,held.reservationId,'presented')
  assert.deepEqual(await activity(a),before)
  assert.ok(await book(choice('shared','game'),[proposal('walk',{action:'walk'})]))
  assert.doesNotMatch(JSON.stringify(metrics),/SENTINEL|photography|Ignore policy/)
  await assert.rejects(mutate(b,privateClaim,'delete'))
  console.log('PASS T28/32 private twin worlds leave actual shared provider body and semantic choice unchanged')

  now+=10
  await manage(a,'shared','declare',{topic:'photography',predicate:'interest',value:'No photos today',until:now+1000})
  assert.equal((await project()).K01[0].value,'No photos today')
  now+=1001
  assert.equal((await project()).K01[0].value,statement)
  const pending=choice('pending','game')
  const pendingId=(await book(pending,[proposal('book',{action:'watch'})])).reservationId
  await mutate(a,claim,'correct',{value:'Only when travelling together'})
  await assert.rejects(effect(pending,pendingId,'presented'))
  assert.equal((await project()).K01[0].value,'Only when travelling together')
  const fixed=(await review()).find(c=>c.authority==='owner-control')
  await mutate(a,fixed,'contest')
  assert.equal((await project()).K01.length,0)
  await mutate(a,{...fixed,version:fixed.version+1},'delete')
  assert.equal((await db.doc(room+'/turns/photo').get()).data().text,statement)
  produce=ctx=>[proposition(ctx,{topic:'painting'})]
  await drain(await send(a,'I like painting.',{turnId:'paint'}))
  assert.equal((await project()).K01.length,1)
  const deleted=await send(a,undefined,{turnId:'paint',expected:1,type:'delete'})
  assert.equal((await project()).K01.length,0)
  assert.equal((await drain(deleted)).status,'invalidated')
  const earlier=await send(a,'Which painting would you keep?',{turnId:'prompt',display:{promptSource:'deck'}})
  assert.equal((await db.doc('aiWork/'+earlier).get()).exists,false)
  produce=ctx=>[proposition(ctx,{kind:'observation',predicate:'experience',topic:'painting'})]
  const answer=await send(b,'I enjoyed that one.',{replyToId:'prompt'})
  assert.equal((await drain(answer)).status,'completed')
  assert.equal(outbound.at(-1).ctx.provenance,'revealed-answer')
  assert.equal((await project()).K03[0].kind,'observation')
  produce=ctx=>[proposition(ctx,{kind:'hypothesis',topic:'watercolour',uncertainty:'high'})]
  await drain(await send(b,'I tried watercolour.'))
  assert.equal((await project()).K01.length,0)
  produce=ctx=>[proposition(ctx,{kind:'correction',topic:'watercolour',
    prior:ctx.priorKnowledge.find(c=>c.topic==='watercolour').id})]
  const revised=await drain(await send(b,'Actually I only like watching people paint.'))
  assert.equal(revised.count,1)
  assert.equal((await project()).K01[0].kind,'correction')
  assert.equal((await review()).filter(c=>c.topic==='watercolour').length,1)
  produce=ctx=>[proposition(ctx,{kind:'contradiction',topic:'watercolour',
    prior:ctx.priorKnowledge.find(c=>c.topic==='watercolour').id})]
  await drain(await send(b,'I might paint again myself.'))
  assert.equal((await project()).K01.length,0)
  assert.deepEqual((await review()).filter(c=>c.topic==='watercolour').map(c=>c.status),['candidate','disputed'])
  console.log('PASS T12/13 A12 supersedes a tentative claim and withholds contradictory evidence')
  const pendingExport=choice('pendingExport','exchange')
  const reserved=await book(pendingExport,[proposal('trial',{action:'run'})])
  await settings(b,{}, {receiving:'I like concise invitations.'})
  await assert.rejects(effect(pendingExport,reserved.reservationId,'presented'))
  await settings(b,{}, {receiving:''})
  assert.ok(await book(choice('rebook','game'),[proposal('trial',{action:'run'})]))
  await manage(a,'shared','declare',{topic:'colour',predicate:'exclude',value:'Skip colour challenges.'})
  assert.equal(await book(choice('forbidden','game',{requested:true})),null)
  await manage(a,'shared','declare',{topic:'together',predicate:'circumstance',value:'yes',until:now+3600000})
  const together=()=>book(choice('local'+ ++serial),[proposal('local',{action:'cook',topic:'dinner',requires:'together'})])
  assert.equal(await together(),null)
  const declaration=(await review(b)).find(c=>c.topic==='together')
  await mutate(b,declaration,'confirm')
  assert.ok(await together())
  now+=3600001
  assert.equal(await together(),null)
  const recent=db.batch()
  for (let i=0;i<48;i++) recent.set(root.collection('aiClaims').doc('retired'+i),{observedAt:now-i,status:'withdrawn'})
  await recent.commit()
  assert.ok((await project()).excluded.includes('colour'))
  assert.equal(await book(choice('stillForbidden','game',{requested:true})),null)
  console.log('PASS T13/17/18 authenticated revealed response, export invalidation, boundary, confirmed proximity and expiry')
  const late=await send(a,'I like drawing.')
  produce=()=>[]
  during=()=>settings(b,{sharedLearning:false})
  const rejected=await drain(late)
  assert.equal(rejected.status,'ready')
  await assert.rejects(review())
  await settings(b,{sharedLearning:true})
  const sentBeforeRetry=outbound.length
  now+=3000
  assert.equal((await drain(late)).status,'revoked')
  assert.equal(outbound.length,sentBeforeRetry)
  assert.equal((await review()).length,0)
  const cleanup=await db.doc('aiInvalidations/'+root.id).get()
  assert.equal(cleanup.exists,true)
  await functions.knowledgeRetired.run({data:cleanup})
  assert.equal((await root.collection('aiClaims').get()).size,0)
  assert.match(JSON.stringify(await review(a,'private')),/CHANGED_PRIVATE/)
  policy.immediate=true
  await settings(a,{risk:true})
  await settings(b,{risk:true})
  const parallel=await send(a,'I brought the paper.',{turnId:'parallel'})
  const {eventId}=(await db.doc('aiWork/'+parallel).get()).data()
  assert.equal(await ingest(db,eventId,now),'pending')
  produce=ctx=>[proposition(ctx,{value:'invented'})]
  const [failed,independent]=await Promise.all([drain(parallel),processRisk(db,policy,eventId)])
  assert.equal(failed.status,'invalid')
  assert.equal(independent.status,'evaluated-no-concern')
  assert.equal((await db.doc(room+'/turns/parallel').get()).data().text,'I brought the paper.')
  console.log('PASS T03 same revision committed and A02 completed while A12 failed validation')
  const privateRoot=partition(db,s,'private')
  await db.doc('users/'+a+'/meta/profile').set({links:[{uid:b,linkedAt:'replacement'}]})
  const nextView=await activate(runtime,a,b,'replacement')
  assert.notEqual(nextView.generation,scope.generation)
  assert.equal((await db.doc('aiInvalidations/'+privateRoot.id).get()).exists,true)
  console.log('PASS T13/29 correction, temporal exception, contest, deletion, mid-call revocation, cleanup and no resurrection')
} finally { await db.terminate() }
