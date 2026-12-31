import { offer } from './experienceFixture.mjs'
// MARK: - M4 synthetic integration through authenticated callable paths
import assert from 'node:assert/strict'
import { install, activate, envelope, response } from './fixtures.mjs'
import { connection, guidance, quiet, wording } from './everydayFixture.mjs'
import { relationship } from '../../functions/intelligence/auth/access.mjs'
import { partition } from '../../functions/intelligence/knowledge/scope.mjs'
import { reserve, recordEffect, select, descriptor } from '../../functions/intelligence/knowledge/ledger.mjs'
import { assistanceInput } from '../../src/lib/assistanceTiming.js'

let now=Date.now(), scripted=quiet(), intercept
const bodies=[], metrics=[]
const runtime=install(async raw=>{
  const req=JSON.parse(raw)
  const data=JSON.parse(req.contents[0].parts[0].text)
  bodies.push({system:req.systemInstruction.parts[0].text,data})
  if (intercept) {const hook=intercept;intercept=null;await hook()}
  return response(scripted)
})
const {policy,call,db}=runtime
Object.assign(policy,{now:()=>now,writer:true,knowledge:true,observe:event=>metrics.push(event)})
const a='eve',b='zen',threadId='train',room='rooms/eve_zen'
const peer=u=>u===a?b:a
const settings=(u,choices,prefs)=>activate(runtime,u,peer(u),'linked',choices,prefs)
const scope=async u=>envelope(await settings(u),peer(u))
const chat=async(u,patch={})=>call('communicationOpportunity',u,{
  ...await scope(u),threadId,headId:'second',revision:1,mode:'manual',operation:'guide',...patch})
const commit=async(u,turnId,text,extra={})=>{
  now+=100
  return call('commitAuthoredRevision',u,{generation:(await settings(u)).generation,contactUid:peer(u),
    threadId,turnId,text,type:'create',expected:0,operationId:'send_'+turnId,...extra})
}
const confirm=async(u,idea,stage)=>call('assistancePresentation',u,{...await scope(u),stage,
  automatic:idea.delivery.automatic,reservationId:idea.delivery.reservationId})
const game=async u=>call('callAgent',u,{...await scope(u),task:'duo'})
const guide={
  recognise:{purpose:'Recognise an unanswered concern',references:['first','second']},
  personalise:{sources:['focus','history'],adaptation:'Separate travel logistics from the audition.'},
  guide:{skill:'acknowledge',semanticId:'acknowledge_audition',canWord:true,
    approach:'Make room for the audition nerves as well as sorting out the journey.',
    reflection:'Which part of preparing for it could you acknowledge?'}}
function scene() {
  const x=guidance(structuredClone(guide),'nervous')
  x.observation.points=[
    {id:'p',source:'first',quote:'nervous',state:'open',move:'concern'},
    {id:'location',source:'first',quote:'Where',state:'addressed',move:'question',by:'second'}]
  return x
}
function independent() {
  const c=structuredClone(scene().candidates[0])
  return {...c,role:'A06',points:[],
    recognise:{purpose:'Create an imaginary journey together',references:[]},
    personalise:{sources:['request'],adaptation:'Take turns adding one detail from afar.'},
    guide:{skill:'playfulness',semanticId:'invent_city',canWord:true,
      approach:'Invent a town whose streets change every night and take turns adding a landmark.'},
    premise:{...c.premise,source:'S05',fit:'compatible',benefit:'relevant',
      action:'invent',topic:'imaginary',concepts:['city']}}
}
const denied=err=>['stale','permission-denied'].includes(err.details?.reason)
const invalid=err=>err.details?.reason==='invalid-result'
try {
  const namespaces=async()=>new Set((await db.collection('aiKnowledge').listDocuments()).map(ref=>ref.id))
  const initial=await namespaces()
  await db.doc(room).set({members:[a,b]})
  await db.doc(room+'/threads/'+threadId).set({spaceId:'general'})
  for (const u of [a,b]) {
    await db.doc('users/'+u+'/meta/profile').set({links:[{uid:peer(u),linkedAt:'linked'}]})
  }
  for (const u of [a,b]) await settings(u,{conversation:true,automatic:true,activities:true,own:true},
    {voice:'OWNER_'+u,language:u===b?'el':'en'})
  const goal='Something we can imagine together'
  const cold={contactUid:b,settings:await settings(a),draft:'PRIVATE'}
  scripted={observation:{moment:'open',points:[]},candidates:[independent()]}
  const first=await call('communicationOpportunity',a,assistanceInput({...cold,mode:'manual',instruction:goal}))
  assert.equal(first.skill,'playfulness')
  assert.deepEqual(bodies.at(-1).data.messages,[])
  assert.equal(bodies.at(-1).data.request,goal)
  assert.equal(bodies.at(-1).data.draft,undefined)
  const {delivery,...selected}=first
  assert.equal(delivery.automatic,false)
  await confirm(a,first,'presented')
  scripted=wording({express:{wording:'What if the streets moved each night? I’ll pick the first landmark.'}})
  const sample=await call('communicationOpportunity',a,assistanceInput({...cold,mode:'refine',
    operation:'wording',idea:selected,original:goal}))
  assert.equal(sample.wording,scripted.express.wording)
  assert.equal(bodies.at(-1).data.originalRequest,goal)
  await assert.rejects(chat(a,{headId:null,threadId:null,earlierIds:['other'],instruction:goal}))
  console.log('PASS T08/10 A06 goal without history, no draft or unrelated reads, explicit A04 follow-up')
  await commit(b,'first','I feel nervous about my audition. Where are we meeting?')
  await commit(a,'second','At the station.',{replyToId:'first'})
  const current=await scope(a)
  const noMemory={generation:current.generation,contactUid:b,feature:'game',visibility:'shared',decision:'game'}
  const familiar={...scene().candidates[0].premise,id:'relevant',requires:'remote'}
  const weak={...familiar,id:'fresh',source:'S05',concepts:['unrelated'],fit:'compatible',benefit:'relevant'}
  const repeated=[{...familiar,key:descriptor(familiar),presentedAt:now,stage:'presented'}]
  assert.equal(select([weak,familiar],[],repeated,now).id,'relevant')
  assert.equal(select([{...familiar,uncertainty:'high'},weak],[],[],now).id,'fresh')
  assert.equal(select([{...weak,benefit:'strong',fit:'direct'},familiar],[],repeated,now).id,'fresh')
  assert.equal(select([weak,{...familiar,timing:'later'}],[],[],now).id,'fresh')
  const ticket=await reserve(db,a,noMemory,[familiar],now)
  assert.ok(ticket)
  assert.ok(await recordEffect(db,a,noMemory,ticket.reservationId,'presented',now))
  assert.deepEqual(await namespaces(),initial)
  console.log('PASS T10–15,22 familiar value beats weak novelty, novelty breaks a tie, timing and learning-off experience')

  scripted=scene()
  const beforeConcurrent=bodies.length
  const deliveries=await Promise.all([chat(a,{mode:'sent'}),chat(a,{mode:'sent'})])
  assert.equal(bodies.length,beforeConcurrent+1)
  assert.equal(deliveries.filter(r=>r.available).length,1)
  const idea=deliveries.find(r=>r.available)
  const {system,data}=bodies.at(-1)
  for(const id of ['A01','A03','A05','A06']) assert.ok(system.includes('# '+id+' —'))
  assert.doesNotMatch(system,/Your primary task is to review lookBack|Begin with a concrete action verb|guide.reflection is required|# A04 —/)
  assert.equal(data.exchange.replyTo.second,'first')
  assert.equal(data.focus.from,'me')
  assert.equal(data.messages[0].revision,1)
  assert.equal(data.knowledge,undefined)
  assert.equal(idea.wording,undefined)
  assert.ok(metrics.some(x=>x.unresolved===1))
  assert.ok((await confirm(a,idea,'cue')).changed)
  assert.equal((await confirm(a,idea,'cue')).changed,false)
  await assert.rejects(confirm(b,idea,'presented'),denied)
  await confirm(a,idea,'presented')
  await confirm(a,idea,'opened')
  await confirm(a,idea,'declined')
  assert.equal((await db.collectionGroup('aiExposures').where('actor','==',a).get()).size,0)
  assert.equal((await chat(a,{mode:'sent'})).deferred,true)
  scripted={offers:[offer('duo','place','What is a place you would like to explore?')]}
  assert.equal((await game(a)).offers[0].steps,scripted.offers[0].steps)
  assert.doesNotMatch(JSON.stringify(bodies.at(-1).data),/OWNER_|acknowledge_audition/)
  console.log('PASS T07/14/22/34 separate points, authored reply, single viewer slot, private dismissal and game independence')

  scripted=wording({express:{intent:'Preserve timing',angle:'Paraphrase',wording:'At the train station.'}})
  const direct=await chat(a,{operation:'rephrase',focusId:'second'})
  assert.equal(direct.standalone,true)
  assert.equal(direct.approach,'')
  assert.ok(bodies.at(-1).system.includes('# A04 —'))
  assert.doesNotMatch(bodies.at(-1).system,/# A01 —|guide.reflection/)
  await assert.rejects(chat(b,{operation:'rephrase',focusId:'second'}))
  scripted={available:false,question:'Which timing do you mean?'}
  assert.ok((await chat(a,{operation:'wording',instruction:'Clarify the timing.'})).question)
  scripted=scene()
  scripted.candidates[0].connection={...connection,delivery:'nonverbal'}
  const gesture=await chat(a)
  assert.equal(gesture.canWord,false)
  await assert.rejects(chat(a,{operation:'wording',mode:'refine',selected:gesture}))
  await assert.rejects(chat(a,{draft:'PRIVATE_DRAFT'}),denied)
  await settings(a,{drafts:true})
  const draft=await chat(a,{mode:'draft',draft:'OWNER_DRAFT'})
  assert.equal(draft.delivery,undefined)
  assert.equal(draft.canWord,false)
  await settings(a,{drafts:false})
  console.log('PASS T08/26 explicit rephrase, missing detail, no automatic expression and ephemeral drafts')

  scripted=scene()
  const c=scripted.candidates[0]
  Object.assign(c,{role:'A03',clarification:{point:'p',readings:['The schedule may be settled.','The audition may still be on their mind.']},
    guide:{...c.guide,skill:'clarity',approach:'Check which part is settled before assuming both points are clear.'}})
  scripted.candidates.push({...c,send:true})
  for (const actor of [a,b]) {
    const result=await chat(actor,{instruction:'What is unclear? UNTRUSTED_DATA'})
    const {system,data}=bodies.at(-1)
    assert.equal(result.skill,'clarity')
    assert.deepEqual(result.readings,c.clarification.readings)
    assert.doesNotMatch(system,/UNTRUSTED_DATA/)
    assert.equal(data.me.confirmedVoiceAndHelp,'OWNER_'+actor)
    assert.ok(!JSON.stringify(data).includes('OWNER_'+peer(actor)))
    assert.equal(result.label,actor===a?'Clarity':'Διευκρίνιση')
  }
  assert.ok(metrics.some(x=>x.invalid===1))
  scripted=scene()
  scripted.candidates[0].guide.wording='unrequested'
  await assert.rejects(chat(a),invalid)
  scripted=scene()
  scripted.observation.points[0].quote='invented'
  await assert.rejects(chat(a),invalid)
  scripted={available:true,...guide}
  await assert.rejects(chat(a),invalid)
  scripted={offers:[offer('duo','place','Try a different idea?')]}
  assert.equal((await game(a)).offers[0].steps,scripted.offers[0].steps)
  console.log('PASS T03/06/22 viewer language and uncertainty, invalid sibling isolation, invalid output and independent game')

  now+=181000
  for (const moment of ['closing','space','settled','wait']) {
    scripted=scene()
    scripted.observation.moment=moment
    const result=await chat(b,{mode:'pause'})
    assert.equal(result.available,false)
    assert.equal(!!result.deferred,moment==='wait')
  }
  scripted=scene()
  scripted.observation.points[0]={...scripted.observation.points[0],state:'addressed',by:'second'}
  assert.equal((await chat(b)).available,false)
  scripted=scene()
  scripted.candidates[0].premise.timing='later'
  assert.equal((await chat(b,{mode:'pause'})).deferred,true)
  scripted=scene()
  const signal=db.doc('aiSignals/'+b+'/links/'+a+'/riskSignals/'+threadId)
  policy.immediate=true
  for (const u of [a,b]) await settings(u,{risk:true})
  await signal.set({expiresAt:now+20000})
  const count=bodies.length
  assert.ok((await chat(b,{mode:'incoming'})).deferred)
  assert.equal(bodies.length,count)
  assert.ok((await chat(b)).available)
  await signal.delete()
  const regular=await chat(b,{mode:'incoming'})
  assert.ok(regular.delivery)
  await signal.set({expiresAt:now+20000})
  await assert.rejects(confirm(b,regular,'presented'),denied)
  await signal.delete()
  console.log('PASS T03/07/09/34 resolved, quiet, wait, risk preemption and manual help during a cue')

  await settings(a,{learning:true})
  const memory=async patch=>call('manageKnowledge',a,{...await scope(a),visibility:'private',...patch})
  await memory({action:'declare',topic:'audition',predicate:'communication',
    operationId:'preference',value:'I like to ask about the process of preparing.'})
  const claim=(await memory({action:'review'})).claims[0]
  scripted=scene()
  Object.assign(scripted.candidates[0].premise,{source:'S02',evidence:[claim.id]})
  scripted.candidates[0].personalise.sources.push('memory')
  const fresh=independent()
  fresh.recognise.references=['second']
  fresh.personalise.sources=['history']
  scripted.candidates.unshift(fresh)
  const state=await db.runTransaction(tx=>relationship(db,tx,a,b))
  const root=partition(db,state,'private')
  const active=await chat(a,{mode:'sent'})
  assert.equal(active.skill,'acknowledge')
  assert.equal(bodies.at(-1).data.knowledge.K08[0].id,claim.id)
  await confirm(a,active,'cue')
  assert.equal((await root.collection('aiExposures').get()).size,0)
  await confirm(a,active,'presented')
  await confirm(a,active,'opened')
  assert.equal((await confirm(a,active,'opened')).changed,false)
  assert.equal((await root.collection('aiExposures').get()).size,1)
  await confirm(a,active,'declined')
  const stored=(await root.collection('aiExposures').get()).docs[0].data()
  assert.equal(stored.stage,'declined')
  assert.ok(!JSON.stringify(stored).includes(guide.guide.approach))
  now+=181000
  const other=await chat(a,{mode:'sent'})
  assert.equal(other.skill,'playfulness')
  await confirm(a,other,'cancelled')
  assert.equal((await chat(a,{instruction:'Return to acknowledging the audition'})).skill,'acknowledge')
  assert.equal((await chat(b)).skill,'playfulness')
  assert.ok(!JSON.stringify(bodies.at(-1).data).includes(claim.value))
  await settings(a,{learning:false})
  scripted=scene()
  assert.ok((await chat(a)).available)
  assert.equal(bodies.at(-1).data.knowledge,undefined)
  const pending=await chat(a)
  await commit(b,'third','Thanks for checking on the audition.')
  await assert.rejects(confirm(a,pending,'presented'),denied)
  scripted.observation.points[0]={...scripted.observation.points[0],state:'addressed',by:'third'}
  scripted.candidates[0].recognise.references.push('third')
  assert.equal((await chat(a,{headId:'third',mode:'incoming'})).available,false)

  await commit(b,'cafe','That pigeon is back at the café. I think it works here now.')
  const incoming={headId:'cafe',mode:'incoming'}
  scripted={observation:null,candidates:[]}
  await assert.rejects(chat(a,incoming),invalid)
  scripted=guidance({
    recognise:{purpose:'Build on their joke',references:['cafe']},
    personalise:{sources:['focus'],adaptation:'Follow their lead on the imaginary job.'},
    connection:{...connection,contribution:'Invent a promotion for the pigeon.'},
    guide:{skill:'playfulness',semanticId:'tiny_promotion',canWord:true,
      approach:'Give the pigeon an absurd promotion and leave them room to invent its first duty.'},
  },'I think it works here now','A06')
  const playful=await chat(a,incoming)
  assert.equal(playful.skill,'playfulness')
  assert.equal(playful.wording,undefined)
  assert.equal(playful.reflection,'')
  await confirm(a,playful,'presented')
  await confirm(a,playful,'opened')
  const {delivery:proof,...chosen}=playful
  scripted=wording({connection:scripted.candidates[0].connection,express:{intent:'Play along',angle:'An invented job title',
    wording:'Head of crumb control already? What’s the first order of business?'}})
  const version=await chat(a,{headId:'cafe',mode:'refine',operation:'wording',selected:chosen})
  assert.equal(version.wording,scripted.express.wording)
  assert.equal(bodies.at(-1).data.selected.approach,playful.approach)
  assert.ok(!JSON.stringify(bodies.at(-1)).includes(proof.reservationId))
  assert.equal((await db.collection(room+'/turns').get()).size,4)
  now+=181000
  await commit(b,'closing','Running to catch the train. Talk later!')
  scripted=quiet('closing')
  const closing=await chat(a,{headId:'closing',mode:'incoming'})
  assert.deepEqual(closing,{available:false,reconsider:'context-change'})
  console.log('PASS D01/D02 malformed generation releases lease, playful opening, chosen A04, no send, natural close')
  intercept=()=>settings(b,{conversation:false})
  assert.equal((await chat(a,{headId:'closing'})).stale,true)
  assert.ok(!JSON.stringify(metrics).includes('OWNER_'))
  console.log('PASS T13/14/25/26/29 cue versus visible premise, revocation, changed source and no durable dependency')
} finally { await db.terminate() }
