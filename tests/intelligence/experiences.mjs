// M5. Real callable, Firestore and client rule paths. No provider or production project.
import { processLearning } from '../../functions/intelligence/knowledge/worker.mjs'
import assert from 'node:assert/strict'
import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, doc, getDoc, getFirestore, updateDoc, deleteDoc, terminate, setLogLevel } from 'firebase/firestore'
import { install, activate, envelope, response } from './fixtures.mjs'
import { offer, pack } from './experienceFixture.mjs'
import { currentWeekKey, changeExchange } from '../../functions/intelligence/experiences/exchange.mjs'
import { QUESTS } from '../../functions/intelligence/experiences/quests.mjs'
import { relationship } from '../../functions/intelligence/auth/access.mjs'
import { partition, day } from '../../functions/intelligence/knowledge/scope.mjs'
import { reserve, history, recordEffect } from '../../functions/intelligence/knowledge/ledger.mjs'
import { exchangeEvent } from '../../functions/activityEvents.mjs'

let now=Date.now(), seq=0, script, during
const requests=[]
const runtime=install(async raw=>{
  const body=JSON.parse(raw),ctx=JSON.parse(body.contents[0].parts[0].text)
  const system=body.systemInstruction.parts[0].text
  requests.push(ctx)
  if (ctx.activity) {
    assert.match(system,/# A12/)
    const p={source:ctx.id,kind:'statement',subject:'author',predicate:'taste',
      topic:'prints',value:ctx.text,uncertainty:'low',prior:null}
    assert.match(system,/fiction/i)
    const proposals=ctx.text.startsWith('I like')?[p]:
      ctx.text==='I tried etching once'?[{...p,kind:'observation',predicate:'experience',topic:'etching'},
        {...p,kind:'hypothesis',topic:'etching_taste',uncertainty:'medium'}]:[]
    return response({id:ctx.id,revision:1,proposals})
  }
  if (ctx.task!=='negotiation') for (const role of ['A07','A08','A09']) assert.ok(system.includes('# '+role))
  else assert.match(system,/A04/)
  if (during) { const action=during; during=null; await action() }
  return response(script||pack(ctx.task))
})
const {db,policy,call}=runtime
Object.assign(policy,{experiences:true,knowledge:true,writer:true,everyday:false,now:()=>now})
const a='iona',b='teo',members=[a,b],peer=u=>u===a?b:a
const room=db.doc('rooms/'+members.join('_'))
const meta=name=>room.collection('meta').doc(name)
const read=async name=>(await meta(name).get()).data()
const account=()=>read('exchange')
const play=()=>read('play')
const settings=(u,choices)=>activate(runtime,u,peer(u),'demo',choices)
const scope=async u=>envelope(await settings(u),peer(u))
const ai=async(u,task,data={})=>call('callAgent',u,{...await scope(u),task,...data})
const effect=async(u,ticket,stage)=>call('experiencePresentation',u,{...await scope(u),...ticket,stage})
const rejection=code=>error=>error.details?.reason===code || error.code===code
const stale=p=>assert.rejects(p,rejection('stale'))
const deny=p=>assert.rejects(p,rejection('permission-denied'))
const client=getFirestore(initializeApp({projectId:'demo-staie-orb'}))
connectFirestoreEmulator(client,'127.0.0.1',Number(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1]),
  {mockUserToken:{sub:a,user_id:a}})
setLogLevel('silent')
const today=new Date(now).toISOString()
const week=currentWeekKey(new Date(now))
let generation
const action=(uid,action,payload={},operationId='step'+ ++seq)=>call('experienceAction',uid,{
  contactUid:peer(uid),generation,operationId,action,payload})
const options={light:'Compare clouds',medium:'Make a drawing together',deep:'Build a shared travelogue'}
const invite=(id,extra={})=>action(a,'invite',{id,options,...extra},id)
const ex=async id=>(await account()).exchanges.find(e=>e.id===id)
const root=()=>db.runTransaction(async tx=>partition(db,await relationship(db,tx,a,b),'private'))
const past=async ref=>db.runTransaction(tx=>history(tx,ref,now))
try {
  await room.set({members})
  for (const uid of members) await db.doc('users/'+uid+'/meta/profile').set({links:[{uid:peer(uid),linkedAt:'demo'}]})
  for (const u of members) await settings(u,{activities:true})
  generation=(await scope(a)).generation
  const legacy={id:'legacy',status:'countered',fromId:a,toId:b,cost:3,tier:'deep',
    content:'Old',counter:{content:'Shorter',tier:'light'}}
  await meta('exchange').set({lastAllowanceWeek:week,tokenBalances:{[a]:8,[b]:1},exchanges:[legacy],
    exchangeSuggestions:{historical:'UNSHARED'},declineAllowance:{week,used:[]}})
  await meta('play').set({archive:[{id:'memory',text:'ARCHIVE'}],nudges:[{type:'wave'}],
    question:{id:'old',text:'A question',answers:{[a]:{text:'SECRET',createdAt:today}}},
    twoTruths:{id:'hidden',state:'guessing',fromUid:a,toUid:b,statements:['A','B','C'],lieIndex:2,createdAt:today}})
  await meta('quests').set({week,items:[{...QUESTS.passBall1,done:false}]})
  await action(a,'sync')
  await action(b,'sync')
  await deny(updateDoc(doc(client,meta('exchange').path),{tokenBalances:{[a]:900}}))
  for (const name of ['exchange','play','capsules','quests']) await deny(deleteDoc(doc(client,meta(name).path)))
  await deny(updateDoc(doc(client,meta('play').path),{question:{answers:{}}}))
  await updateDoc(doc(client,meta('play').path),{nudges:[{type:'love'}]})
  for (const name of ['experienceInvitations','experienceSecrets','experienceEffects','experienceActive'])
    await deny(getDoc(doc(client,name,'any')))
  assert.equal((await play()).question.answers[a].sealed,true)
  assert.equal((await play()).twoTruths.lieIndex,undefined)
  await stale(action(a,'guess',{id:'hidden',index:0}))
  await action(b,'guess',{id:'hidden',index:2})
  assert.equal((await play()).twoTruths.lieIndex,2)
  await action(a,'clearTruths',{id:'hidden'})
  await action(b,'answer',{id:'old',text:'Reply'})
  assert.equal((await play()).question.answers[a].text,'SECRET')
  assert.equal((await play()).archive[0].id,'memory')
  assert.equal((await account()).exchangeSuggestions.historical,'UNSHARED')
  await action(a,'acceptCounter',{id:'legacy',expected:0})
  assert.equal((await account()).tokenBalances[a],10)
  await action(a,'close',{id:'legacy',expected:1})
  assert.equal((await account()).tokenBalances[a],11)
  console.log('PASS T28/35 adoption, archive, legacy counter, sealed answers, reveal and rules')

  await Promise.all([invite('first'),invite('first')])
  assert.equal((await account()).tokenBalances[a],10)
  await stale(invite('first',{options:{...options,deep:'Changed'}}))
  await stale(action(a,'accept',{id:'first',tier:'deep',expected:1}))
  await invite('second')
  const decline=(id,expectedCharge)=>action(b,'decline',{id,expected:1,expectedCharge})
  const race=await Promise.allSettled([decline('first',0),decline('second',0)])
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1)
  assert.equal((await account()).tokenBalances[b],1)
  const remaining=(await ex('first')).status==='pending'?'first':'second'
  await decline(remaining,1)
  assert.deepEqual((await account()).tokenBalances,{[a]:11,[b]:0})
  await invite('change',{capsule:{kind:'message',text:'CAPSULE'}})
  await deny(action(b,'openCapsule',{id:'change'}))
  assert.doesNotMatch(JSON.stringify(await read('capsules')),/CAPSULE/)
  const ask={exchangeId:'change',expected:1,instruction:'PRIVATE_GOAL'}
  script={guidance:'Consider what you want to share.',wording:'I appreciate you asking.'}
  await stale(ai(a,'negotiation',ask))
  assert.deepEqual(await ai(b,'negotiation',ask),script)
  assert.equal(requests.at(-1).invitation.options.deep,options.deep)
  assert.equal(requests.at(-1).instruction,ask.instruction)
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/CAPSULE|SECRET|ARCHIVE|UNSHARED/)
  assert.equal((await ex('change')).status,'pending')
  const history=[{question:ask.instruction,...script}]
  script={guidance:'Consider a boundary.',wording:'No thanks.'}
  await ai(b,'negotiation',{...ask,instruction:'Can we refine that?',history})
  assert.deepEqual(requests.at(-1).privateHistory,history)
  assert.doesNotMatch(JSON.stringify(await account()),/PRIVATE_GOAL|refine/)
  await assert.rejects(ai(b,'negotiation',{...ask,history:[{...history[0],send:true}]}),rejection('invalid-argument'))
  script={...script,send:true}
  await assert.rejects(ai(b,'negotiation',ask),rejection('invalid-result'))
  script=null
  await stale(action(b,'decline',{id:'change',expected:1,expectedCharge:1}))
  await action(b,'negotiate',{id:'change',expected:1,text:'Not this. Thank you for thinking of me.'})
  await stale(ai(b,'negotiation',ask))
  assert.equal((await account()).tokenBalances[b],0)
  assert.equal(exchangeEvent(await ex('change'),members.map(id=>({id})),now).to,a)
  await action(a,'agree',{id:'change',expected:2,tier:'medium'})
  await stale(action(b,'complete',{id:'change',expected:3}))
  await action(b,'negotiate',{id:'change',expected:3,text:'Instead let’s trade imaginary band names.'})
  assert.deepEqual((await ex('change')).assent,{})
  await action(b,'agree',{id:'change',expected:4,tier:'light'})
  await stale(action(a,'agree',{id:'change',expected:5,tier:'deep'}))
  await action(a,'agree',{id:'change',expected:5,tier:'light'})
  await action(b,'pause',{id:'change',expected:6})
  await stale(action(a,'resume',{id:'change',expected:7}))
  await stale(action(b,'complete',{id:'change',expected:7}))
  await action(b,'resume',{id:'change',expected:7})
  await action(a,'contribute',{id:'change',expected:8,text:'Velvet Spoons'})
  const complete=()=>action(b,'complete',{id:'change',expected:9,text:'Lunar Toast'},'report')
  await Promise.all([complete(),complete()])
  assert.equal((await account()).tokenBalances[b],1)
  await stale(action(b,'complete',{id:'change',expected:9}))
  await action(b,'openCapsule',{id:'change'})
  assert.equal((await read('capsules')).capsules[0].text,'CAPSULE')
  await invite('expires',{expiresAt:new Date(now+10000).toISOString()})
  now+=11000
  await Promise.all([action(b,'sync'),action(a,'sync')])
  assert.equal((await ex('expires')).status,'expired')
  assert.equal((await account()).tokenBalances[a],10)
  await invite('leave')
  await action(b,'negotiate',{id:'leave',expected:1,text:'No thanks.'})
  await action(b,'close',{id:'leave',expected:2})
  assert.equal((await account()).tokenBalances[a],10)
  assert.deepEqual((await account()).declineAllowance.used,[b])
  for (const [i,tier] of ['light','medium','deep'].entries()) {
    const id='tier'+i
    let s=changeExchange(await account(),members,a,{action:'invite',id,options},now)
    s=changeExchange(s,members,b,{action:'accept',id,expected:1,tier},now)
    s=changeExchange(s,members,b,{action:'complete',id,expected:2},now)
    assert.equal(s.tokenBalances[b],2+i)
  }
  console.log('PASS EX17/18 retries, raced declines, zero-balance response, unrelated terms, fresh consent, pause, report, rewards, expiry and refunds')

  const renegotiated=changeExchange({...(await account()),exchanges:[{...legacy,cost:1}]},members,b,
    {action:'negotiate',expected:0,id:'legacy',text:'Try another idea'},now)
  assert.equal(renegotiated.exchanges[0].price,1)
  assert.equal(renegotiated.exchanges[0].counter,null)
  const result=await ai(a,'playGenerator')
  assert.equal(result.offers.length,2)
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/CAPSULE|PRIVATE_GOAL|ARCHIVE|SECRET|UNSHARED|Lunar Toast/)
  const [duo,card]=result.offers
  await stale(effect(a,duo.ticket,'presented'))
  await stale(action(a,'draw',{previous:'old',date:today.slice(0,10),question:duo.steps,ticket:{...duo.ticket,task:'duo'}}))
  await stale(action(a,'daily',{previous:'old',date:today.slice(0,10),question:'Forged',ticket:duo.ticket,
    deck:[{id:'card',text:card.steps,type:card.type,emoji:card.emoji,ticket:card.ticket}]}))
  await action(a,'daily',{previous:'old',date:today.slice(0,10),question:duo.steps,ticket:duo.ticket,
    deck:[{id:'card',text:card.steps,type:card.type,emoji:card.emoji,ticket:card.ticket}]},'daily')
  const staleDraw=(await ai(a,'duo')).offers[0]
  await settings(b,{activities:false})
  await deny(action(a,'draw',{previous:'daily',date:today.slice(0,10),question:staleDraw.steps,ticket:staleDraw.ticket}))
  await settings(b,{activities:true})
  await stale(action(a,'draw',{previous:'daily',date:today.slice(0,10),question:staleDraw.steps,ticket:staleDraw.ticket}))
  await stale(effect(b,duo.ticket,'presented'))
  const freshDraw=(await ai(a,'duo')).offers[0]
  await action(a,'draw',{previous:'daily',date:today.slice(0,10),question:freshDraw.steps,ticket:freshDraw.ticket},'redraw')
  await effect(b,freshDraw.ticket,'presented')
  await effect(b,freshDraw.ticket,'skipped')
  await action(b,'useCard',{id:'card'})
  await action(a,'answer',{id:'redraw',text:'NEW_SECRET'})
  assert.doesNotMatch(JSON.stringify(await play()),/NEW_SECRET/)
  await action(b,'answer',{id:'redraw',text:'Done'})
  assert.equal((await play()).question.answers[a].text,'NEW_SECRET')
  await action(a,'truths',{statements:['A','B','C'],lieIndex:0},'newRound')
  assert.equal((await play()).twoTruths.lieIndex,undefined)
  await action(a,'clearTruths',{id:'newRound'})
  assert.ok((await ai(b,'truthsTheme')).offers.length)
  const quest=await ai(a,'questIdea',{questId:'passBall1'})
  assert.ok(quest.offers[0].stretch.alternative)
  assert.equal(requests.at(-1).quest,QUESTS.passBall1.text)
  await stale(ai(a,'questIdea',{questId:'voice2'}))
  assert.equal(await root(),null)
  policy.enabled=false
  await action(a,'serve',{text:'How was it?'},'ball')
  await stale(action(a,'return',{id:'ball',text:'self'}))
  await action(b,'return',{id:'ball',text:'Nice'})
  await action(a,'reflect',{id:'ball',text:'What stood out?'})
  assert.equal((await play()).archive.at(-1).answers[b].text,'Nice')
  await Promise.all([action(a,'refreshQuests'),action(b,'refreshQuests')])
  assert.deepEqual((await account()).tokenBalances,{[a]:12,[b]:3})
  await action(a,'teach',{topic:'Printmaking',prompts:[]},'lesson')
  await action(b,'clearTeach',{id:'lesson'})
  policy.enabled=true
  await stale(ai(a,'questIdea',{questId:'passBall1'}))
  console.log('PASS T10/16/18/22 shared game, optional stretch, no learning, chat off, provider off, quest race and manual play')

  policy.initiative=true
  await settings(a,{sharedLearning:true,learning:true,conversation:true,initiative:true,receiveInitiative:true})
  await settings(b,{sharedLearning:true,conversation:true,initiative:true})
  await invite('outcome')
  await action(b,'accept',{id:'outcome',expected:1,tier:'medium'})
  await action(b,'complete',{id:'outcome',expected:2,text:'SHARED_RESULT'})
  await ai(a,'truthsTheme')
  assert.deepEqual(requests.at(-1).knowledge.K05.map(e=>e.state),['completed','accepted','pending'])
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/SHARED_RESULT|NEW_SECRET/)
  assert.equal(requests.at(-1).knowledge.K01.length,0)
  const work=async()=> (await db.collection('aiWork').where('lane','==','learning').get()).docs
    .filter(d=>d.data().contribution && d.data().status==='ready')
  const manage=async(uid,action,claim,extra={})=>call('manageKnowledge',uid,{...await scope(uid),
    visibility:'shared',action,...(claim && {operationId:'mem'+ ++seq,claimId:claim.id,expected:claim.version}),...extra})
  const drain=async n=>{
    const jobs=await work()
    assert.equal(jobs.length,n)
    for (const job of jobs) {
      assert.equal(await processLearning(db,policy,job.id),'completed')
      assert.equal(await processLearning(db,policy,job.id),undefined)
    }
  }
  await drain(1)
  assert.equal(requests.at(-1).text,'SHARED_RESULT')
  const next=(await ai(a,'duo')).offers[0]
  await action(a,'draw',{previous:'redraw',date:today.slice(0,10),question:next.steps,ticket:next.ticket},'learnable')
  await action(a,'answer',{id:'learnable',text:'I like linocuts'})
  const original={statements:['I like prints','FICTION_SENTINEL','I like paper'],lieIndex:1}
  await action(b,'truths',original,'reveal')
  const initial=(await play()).twoTruths
  assert.equal(initial.lieIndex,undefined)
  assert.deepEqual(initial.statements.slice().sort(),original.statements.slice().sort())
  assert.equal((await action(b,'truths',original,'reveal')).replay,true)
  const otherDevice=(await getDoc(doc(client,meta('play').path))).data().twoTruths
  assert.deepEqual(otherDevice,initial)
  const lie=initial.statements.indexOf('FICTION_SENTINEL')
  await drain(0)
  await action(b,'answer',{id:'learnable',text:'I like sketching'})
  assert.deepEqual((await play()).twoTruths,initial)
  const wrong=(lie+1)%3
  await action(a,'guess',{id:'reveal',index:wrong})
  const revealed=(await play()).twoTruths
  assert.deepEqual(revealed.statements,initial.statements)
  assert.equal(revealed.lieIndex,lie)
  assert.equal(revealed.guess,wrong)
  assert.deepEqual((await play()).archive.at(-1).round,revealed)
  await drain(4)
  assert.doesNotMatch(JSON.stringify(requests.slice(-4)),/FICTION_SENTINEL|PRIVATE_GOAL|SHARED_RESULT/)
  const claims=(await manage(a,'review')).claims
  assert.equal(claims.length,4)
  const windows=(await db.doc('aiSchedule/'+generation).get()).data().windows
  const latest=(await db.doc('aiWork/'+windows.activity).get()).data()
  assert.equal(latest.origin,'discovery')
  assert.ok(claims.some(c=>c.id===latest.claim.id))
  assert.doesNotMatch(JSON.stringify(latest),/prints|paper|sketching|linocuts|FICTION_SENTINEL/)
  assert.ok(claims.every(c=>c.status==='active' && c.authority==='self-report' && !c.confirmedBy.length &&
    c.kind==='statement' && c.uncertainty==='low' &&
    c.speaker===(c.value==='I like linocuts'?'author':'contact')))
  const mine=claims.find(c=>c.speaker==='author')
  await deny(manage(b,'correct',mine,{value:'Fake'}))
  for (const uid of [a,b]) {
    await ai(uid,'truthsTheme')
    const rows=requests.at(-1).knowledge.K01
    assert.deepEqual(rows.map(c=>c.value).sort(),claims.map(c=>c.value).sort())
    assert.equal(rows.find(c=>c.value===mine.value).subject,uid===a?'author':'contact')
  }
  await manage(a,'confirm',mine)
  await manage(a,'correct',{...mine,version:2},{value:'Only sometimes'})
  const edited=(await manage(a,'review')).claims.find(c=>c.value==='Only sometimes')
  await manage(a,'delete',edited)
  await action(a,'serve',{text:'What did you try?'},'moment')
  await action(b,'return',{id:'moment',text:'I tried etching once'})
  await action(a,'reflect',{id:'moment',text:'In my story the dragon loves etching'})
  await drain(2)
  const reviewed=(await manage(b,'review')).claims
  assert.equal(reviewed.find(c=>c.topic==='etching_taste').status,'candidate')
  assert.ok(reviewed.find(c=>c.topic==='etching').validUntil)
  await ai(b,'truthsTheme')
  const projected=requests.at(-1).knowledge
  assert.equal(projected.K03.find(c=>c.topic==='etching').authority,'contextual')
  assert.doesNotMatch(JSON.stringify(projected),/dragon|etching_taste|linocuts|Only sometimes/)
  await action(a,'serve',{text:'How was it?'},'stop')
  await action(b,'return',{id:'stop',text:'I like stones'})
  await settings(b,{activities:false})
  const before=requests.length
  assert.equal(await processLearning(db,policy,(await work())[0].id),'revoked')
  assert.equal(requests.length,before)
  await settings(b,{activities:true})
  assert.deepEqual((await manage(a,'review')).claims,[])
  assert.equal((await db.collectionGroup('aiContributions').get()).size,0)
  console.log('PASS M5 corrections private follow-up, revealed attribution, fiction exclusion, confirmation, correction, deletion and revocation')
  const base=offer('light','contrast','Compare different kinds of illustration.')
  const [_,medium,deep]=pack('exchangeGenerator').offers
  const request=()=>ai(a,'exchangeGenerator')
  script={offers:[{...base,mode:'together'},{...base,mode:'live'},{...base,requiresPurchase:true},
    {...base,safe:false},{...base,audience:'adult'},{...base,prerequisites:['tickets']},medium,deep]}
  assert.deepEqual((await request()).offers,[])
  script={offers:[base,medium,deep].map(o=>({...o,format:'question'}))}
  assert.deepEqual((await request()).offers,[])
  assert.equal((await ai(a,'exchangeGenerator',{format:'question'})).offers.length,3)
  const extra=offer('light','newmedium','Try a shared print.')
  script.offers.push(extra)
  assert.equal((await request()).offers[0].steps,extra.steps)
  script={offers:[base,medium,deep]}
  const preview=await request()
  const ref=await root()
  assert.equal((await past(ref)).length,0)
  const ticket=preview.offers[0].ticket
  await stale(effect(b,ticket,'presented'))
  await stale(effect(a,{...ticket,task:'questIdea'},'presented'))
  await effect(a,ticket,'presented')
  assert.equal((await effect(a,ticket,'presented')).changed,false)
  assert.equal((await past(ref)).length,1)
  await effect(a,ticket,'declined')
  await effect(a,preview.offers[1].ticket,'presented')
  await effect(a,preview.offers[1].ticket,'deferred')
  assert.deepEqual((await request()).offers,[])
  assert.equal((await ai(a,'exchangeGenerator',{topic:'contrast'})).offers.length,3)
  script={offers:[{...base,slot:'duo',format:'question'}]}
  assert.equal((await ai(a,'duo')).offers.length,1)
  assert.equal(requests.at(-1).knowledge.K06.length,0)
  const orb={...await scope(a),visibility:'private',feature:'orb',decision:'sameInOrb'}
  const candidate={...base.premise,id:'orb',format:'other',requires:'remote'}
  assert.equal(await reserve(db,a,orb,[candidate],now),null)
  now+=day+50
  const fresh=await reserve(db,a,orb,[candidate],now)
  await recordEffect(db,a,orb,fresh.reservationId,'presented',now)
  script={offers:[base,offer('light','sculpture'),medium,deep]}
  assert.equal((await request()).offers[0].steps,offer('light','sculpture').steps)
  for (const [uid,value] of [[a,'I like quiet prints'],[b,'I like bold prints']]) {
    await call('manageKnowledge',uid,{...await scope(uid),visibility:'shared',action:'declare',
      operationId:'prints'+uid,topic:'prints',predicate:'taste',value})
  }
  await request()
  const tastes=requests.at(-1).knowledge.K01.filter(c=>c.topic==='prints')
  assert.equal(new Set(tastes.map(c=>c.subject)).size,2)
  const contrast=offer('light','prints','Try making separate prints from opposite palettes.')
  Object.assign(contrast.premise,{source:'S03',evidence:tastes.map(c=>c.id)})
  contrast.stretch={aim:'Look for what each notices',alternative:'Keep the original palettes',voluntary:true}
  script={offers:[contrast,medium,deep]}
  assert.equal((await request()).offers[0].stretch.alternative,contrast.stretch.alternative)
  contrast.premise.evidence=['invented']
  assert.deepEqual((await request()).offers,[])
  during=()=>settings(b,{activities:false})
  await stale(request())
  await deny(request())
  now+=7*day
  await action(a,'sync')
  assert.deepEqual((await account()).declineAllowance.used,[])
  assert.equal((await account()).tokenBalances[a],11)
  await db.doc('users/'+b+'/meta/profile').update({blocked:[a]})
  await deny(action(b,'sync'))
  console.log('PASS T11/14/15/17/28/34 feasibility, no automatic all-question bundle, deliberate callback, cross-surface exposures, private isolation, revoke and block')
} finally {
  await terminate(client)
  await db.terminate()
}
