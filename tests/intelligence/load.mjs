// T24. Fake ten-minute clock and bounded in-process dispatch, real transactions
// and handler contracts. No deployed scheduling, paid inference or M3 writes.
import assert from 'node:assert/strict'
import { install, activate, envelope, response } from './fixtures.mjs'
import { assessment } from './riskFixture.mjs'
import { guidance, wording } from './everydayFixture.mjs'
import { runTask } from '../../functions/intelligence/service.mjs'
import { processDue } from '../../functions/intelligence/initiative/worker.mjs'
import { local } from '../../functions/intelligence/initiative/state.mjs'
import { processRisk } from '../../functions/intelligence/risk/worker.mjs'
import { ingest } from '../../functions/intelligence/events/revisions.mjs'
import { Fault } from '../../functions/intelligence/contracts.mjs'

const delayed = new Set(), commits = [], elapsed = [], explicit = [], observed = []
const everyday = [], rephrase = []
const ids = new Set()
const runtime = install(async body=>{
  const ctx = JSON.parse(JSON.parse(body).contents[0].parts[0].text)
  if (ctx.target) {
    if (!ctx.target.id.includes('_comparison_') && ctx.target.id.endsWith('_0') && !delayed.has(ctx.target.id)) {
      delayed.add(ctx.target.id)
      throw new Fault('timeout')
    }
    const prefix = ctx.target.id.split('_')[0]+'_'
    assert.ok(ctx.sequence.every(line=>line.id.startsWith(prefix)))
    return response(assessment(ctx,null))
  }
  if (ctx.privateSession) return response({reflection:'What do you want to explore?'})
  if (ctx.terms) return response({followup:null,references:[ctx.id]})
  if (ctx.operation) {
    const owner=ctx.focus.id.split('_')[0]
    assert.ok(ctx.messages.every(t=>t.id.startsWith(owner+'_')))
    if (ctx.operation==='rephrase') return response(wording({express:{
      wording:'Here’s another possibility.',intent:'Offer an idea',angle:'Plain language'}}))
    assert.equal(ctx.mode,'sent')
    return response(guidance({
      recognise:{purpose:'Share a starting point',references:[ctx.focus.id]},
      personalise:{sources:['focus'],adaptation:'Leave the other person room to build on it.'},
      guide:{skill:'inspiration',semanticId:'sketch',approach:'Sketch the first step and invite a variation.',canWord:true},
    },'another idea','A06'))
  }
  return response({id:ctx.id,revision:ctx.revision,proposals:[]})
})
const {db,policy,call} = runtime
let now = Date.now()
Object.assign(policy,{initiative:true,immediate:true,writer:true,now:()=>now,observe:x=>observed.push(x)})
const limited = async (rows,limit,run)=>{
  const pending = rows.slice()
  await Promise.all(Array.from({length:limit},async ()=>{
    while (pending.length) await run(pending.shift())
  }))
}
const stats = values=>{
  const sorted = [...values].sort((a,b)=>a-b)
  return [sorted.length,...[.5,.95].map(n=>Math.ceil(sorted[Math.ceil(sorted.length*n)-1]))]
}
const grant = {risk:true,own:true,initiative:true,receiveInitiative:true,sharedLearning:true,conversation:true,automatic:true}
async function pair(i) {
  const author = 'unit'+i, peer = 'view'+i
  const room = db.doc('rooms/'+author+'_'+peer)
  await Promise.all([room.set({members:[author,peer]}),room.collection('threads').doc('chat').set({spaceId:'general'}),
    ...[author,peer].map(uid=>db.doc('users/'+uid+'/meta/profile').set({links:[{uid:uid===author?peer:author,linkedAt:'load'}]}))])
  await activate(runtime,author,peer,'load',grant)
  await activate(runtime,peer,author,'load',grant)
  const scope = envelope(await activate(runtime,author,peer,'load'),peer)
  const session = {owner:author,generation:scope.generation,expiresAt:now+700000,messages:['Private']}
  return {i,author,peer,scope,session}
}

try {
  const people = await Promise.all(Array.from({length:20},(_,i)=>pair(i)))
  const plans = await Promise.all(Array.from({length:30},async (_,i)=>{
    const row = people[i%20], planId = 'due_'+i
    const at=now+1000+Math.floor(i/3)*60000
    const plan=await call('manageInitiative',row.author,{generation:row.scope.generation,contactUid:row.peer,
      action:'remind',terms:'Private for '+row.author,operationId:planId,timing:{at,expression:local(at,'UTC'),zone:'UTC'}})
    const workId=(await db.doc('aiCommitments/'+plan.id).get()).data().work
    return {...row,workId}
  }))
  now+=1000
  const queue = []
  async function send(person,n) {
    const {author,peer,scope} = person
    const turnId = author+'_'+n
    const start = performance.now()
    const {eventId} = await call('commitAuthoredRevision',author,{contactUid:peer,generation:scope.generation,
      threadId:'chat',turnId,expected:0,type:'create',operationId:turnId,text:'Here is another idea.'})
    commits.push(performance.now()-start)
    assert.ok(!ids.has(eventId))
    ids.add(eventId)
    const at = performance.now()
    assert.equal(await ingest(db,eventId,now),'pending')
    queue.push({...person,eventId,at,n})
  }
  let due = 0, learned = 0
  for (let minute=0;minute<10;minute++) {
    await Promise.all(people.map(async person=>{
      if (minute===0) for (let n=0;n<3;n++) await send(person,n)
      else await send(person,minute+2)
    }))
    const retry = []
    const assess = async row=>{
      const result = await processRisk(db,policy,row.eventId)
      if (result?.status==='ready') retry.push(row)
      else {
        assert.equal(result?.status,minute===9 && row.i===0 ? 'revoked' : 'evaluated-no-concern')
        elapsed.push(performance.now()-row.at)
      }
    }
    if (minute===9) {
      const {author,peer}=people[0]
      await activate(runtime,peer,author,'load',{risk:false})
      // The revoked risk work must keep its original stamp. A separate
      // learning request needs the new envelope even though learning is on.
      const changed=queue.find(row=>row.author===author)
      await assert.rejects(runTask(db,policy,author,'learn',{...changed.scope,eventId:changed.eventId}),
        error=>error.code==='stale')
      changed.scope=envelope(await activate(runtime,author,peer,'load'),peer)
    }
    await Promise.all([
      limited(queue,8,assess),
      limited(people.slice(minute*2,minute*2+2),2,async ({author,scope})=>{
        const headId=author+'_'+(minute+2)
        const start=performance.now()
        await Promise.all(['guide','rephrase'].map(async operation=>{
          const manual=operation==='rephrase'
          const result=await call('communicationOpportunity',author,{...scope,operation,headId,focusId:headId,
            threadId:'chat',revision:1,mode:manual?'manual':'sent'})
          assert.ok(result.available)
          assert.equal(!!result.wording,manual)
          assert.equal(!!result.delivery,!manual)
          const times=manual?rephrase:everyday
          times.push(performance.now()-start)
        }))
      }),
      limited(people.slice(minute*2,minute*2+2),2,async ({author,scope,session})=>{
        const start = performance.now()
        await runTask(db,policy,author,'perspective',{...scope,session,request:'Help me reflect'})
        explicit.push(performance.now()-start)
      }),
      limited(plans.splice(0,3),2,async ({author,peer,scope,workId})=>{
        assert.equal(await processDue(db,policy,workId),'offered')
        const input={generation:scope.generation,contactUid:peer}
        const {offer}=await call('manageInitiative',author,{...input,action:'list'})
        const revealed=await call('manageInitiative',author,{...input,action:'reveal',reference:offer.reference,instance:'phone'})
        assert.equal(revealed.idea,'Private for '+author)
        for (const action of ['presented','declinedOffer'])
          await call('manageInitiative',author,{...input,action,reference:offer.reference,instance:'phone'})
        due++
      }),
      limited(queue.slice().sort((a,b)=>a.i-b.i).slice(0,4),2,async ({author,scope,eventId})=>{
        await runTask(db,policy,author,'learn',{...scope,eventId})
        learned++
      }),
    ])
    now += 1000
    await limited(retry,8,assess)
    queue.length = 0
    now += 59000
  }
  const receipts = await db.getAll(...Array.from(ids,id=>db.doc('aiEvents/'+id)))
  assert.equal(receipts.filter(x=>x.data().status==='evaluated-no-concern').length,239)
  assert.equal(receipts.filter(x=>x.data().status==='revoked').length,1)
  assert.deepEqual([elapsed.length,delayed.size,explicit.length,learned,due],[240,20,20,40,30])
  assert.deepEqual([everyday.length,rephrase.length],[20,20])
  console.log('PASS T24 20 pairs, 240/240 accounted, 20 injected timeouts, 1 revoked, 30 due, 40 learning')
  console.log('Local [n,p50,p95] ms',{commit:stats(commits),commitToOutcome:stats(elapsed),explicit:stats(explicit),
    everyday:stats(everyday),rephrase:stats(rephrase),
    simulatedQueue:stats(observed.filter(x=>x.queueMs!=null).map(x=>x.queueMs))})

  // Paired writer-only timings. Alternate order and exclude inference,
  // dispatch and cold starts from both sides of the comparison.
  const baseline = await pair(20)
  const enabled = await pair(21)
  await activate(runtime,baseline.peer,baseline.author,'load',{risk:false})
  const timings = [[],[]], controls = []
  for (let n=0;n<65;n++) {
    for (const index of n%2 ? [0,1] : [1,0]) {
      const {author,peer,scope} = index ? enabled : baseline
      const turnId = author+'_comparison_'+n
      const start = performance.now()
      const {eventId} = await call('commitAuthoredRevision',author,{contactUid:peer,generation:scope.generation,
        threadId:'chat',turnId,expected:0,type:'create',operationId:turnId,text:'Another message.'})
      if (n>=5) timings[index].push(performance.now()-start)
      controls.push({eventId,index})
    }
  }
  console.log('Warm handler commit [n,p50,p95] ms',{off:stats(timings[0]),on:stats(timings[1])})
  await limited(controls,8,async ({eventId,index})=>{
    assert.equal(await ingest(db,eventId,now),index ? 'pending' : 'ineligible')
    if (index) assert.equal((await processRisk(db,policy,eventId)).status,'evaluated-no-concern')
  })
} catch (error) { console.error(error); process.exitCode = 1; await new Promise(resolve=>setTimeout(resolve,2000)) }
finally { await db.terminate() }
