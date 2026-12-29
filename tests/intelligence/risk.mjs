import { guidance, quiet } from './everydayFixture.mjs'
// MARK: - Full synthetic immediate lane. No chat UI or ordinary scheduler is mounted.
import assert from 'node:assert/strict'
import { install, activate, envelope, response } from './fixtures.mjs'
import { assessment } from './riskFixture.mjs'
import { processRisk, recoverRisk } from '../../functions/intelligence/risk/worker.mjs'
import { readFileSync } from 'node:fs'

let answer = ctx=>assessment(ctx,'attack')
const requests = [], queued = [], metrics = []
const runtime = install(async serialized=>{
  const body = JSON.parse(serialized)
  const context = JSON.parse(body.contents[0].parts[0].text)
  requests.push({context,header:body.systemInstruction.parts[0].text})
  return response(await answer(context))
})
const {db,policy,functions,call} = runtime
const a='liam', b='noa', threadId='photos', room='rooms/liam_noa'
const peer = uid=>uid===a ? b : a
// Keep the simulated timeline behind the real-time deadline used by chat.
let now = Date.now()-15*60000
Object.assign(policy,{immediate:true,writer:true,now:()=>now,observe:m=>metrics.push(m),enqueue:async data=>queued.push(data)})
const get = async path=>(await db.doc(path).get()).data()
const settings = (uid,choices,preferences)=>activate(runtime,uid,peer(uid),'v2',choices,preferences)
const opts = async uid=>envelope(await settings(uid),peer(uid))
const source = eventId=>db.doc('sourceRevisions/'+eventId).get()
const signal = uid=>get(`aiSignals/${uid}/links/${peer(uid)}/riskSignals/${threadId}`)
const status = async id=>(await get('aiEvents/'+id)).status
const wake = async id=>functions.revisionCommitted.run({data:await source(id),params:{eventId:id}})
const decide = async id=>functions.immediateAssessment.run({data:{workId:id}})
let serial = 0
async function commit(uid,text,patch={}) {
  const {generation,contactUid} = await opts(uid)
  const n = ++serial
  const result = await call('commitAuthoredRevision',uid,{contactUid,generation,threadId,turnId:'m'+n,
    expected:0,type:'create',operationId:'op'+n,text,...patch})
  return result.eventId
}
const action = async (uid,token,action,instance='tab') => call('privateSupport',uid,{
  ...await opts(uid),threadId,token,action,instance})
const waitFor = async condition=>{
  for (let i=0;i<200 && !condition();i++) await new Promise(resolve=>setTimeout(resolve,10))
  assert.ok(condition())
}
try {
  await db.doc(room).set({members:[a,b]})
  await db.doc(room+'/threads/'+threadId).set({spaceId:'photos'})
  for (const uid of [a,b]) await db.doc('users/'+uid+'/meta/profile').set({links:[{uid:peer(uid),linkedAt:'v2'}]})
  await settings(a,{risk:true},{voice:'PRIVATE_OWNER'})
  await settings(b,{risk:true},{riskBoundary:'Please avoid nicknames',partnerNotes:'PRIVATE_OTHER'})
  const burst = []
  for (const text of ['Idiot.','You are a fool.','You absolute idiot.']) burst.push(await commit(a,text))
  assert.equal(requests.length,0)
  for (const eventId of burst) await wake(eventId)
  assert.deepEqual(queued.splice(0),burst.map(workId=>({workId})))
  answer = ctx=>assessment(ctx,ctx.sequence.length ? 'escalation':'attack',{history:true})
  for (const id of [...burst].reverse()) await decide(id)
  for (const id of burst) assert.equal(await status(id),'evaluated-concern')
  assert.deepEqual(requests.map(r=>r.context.sequence.length),[2,1,0])
  assert.equal(requests[0].context.boundaries[0].from,'recipient')
  assert.doesNotMatch(JSON.stringify(requests),/PRIVATE_OWNER|PRIVATE_OTHER/)
  const role = readFileSync('functions/intelligence/instructions/capabilities/A02.md','utf8')
  assert.ok(requests.every(({header})=>header.includes(role) && header.includes('assessment.v3')))
  assert.equal(await signal(b),undefined)
  const {token} = await signal(a)
  await assert.rejects(action(b,token,'claim'))
  const claim = await action(a,token,'claim')
  assert.ok(claim.duration>0 && !claim.cue)
  assert.equal(await action(a,token,'claim','otherTab'),null)
  await action(a,token,'presented')
  const opened = await action(a,token,'open')
  assert.match(opened.cue.guidance,/personal remark/)
  assert.doesNotMatch(JSON.stringify(opened),/concerns|assessment|observations|severity/)
  await action(a,token,'dismiss')
  await wake(burst[2])
  await decide(burst[2])
  assert.equal(await signal(a),undefined)
  const again = await commit(a,'One more.')
  await wake(again)
  await decide(again)
  assert.equal(await status(again),'evaluated-concern')
  assert.equal(await signal(a),undefined)
  console.log('PASS T01–03/28 three rapid events, three outcomes, one private cue, no repeat across devices')

  now += 16000
  for (const delayed of [false,true]) {
    for (const review of ['unresolved','resolved','uncertain']) {
      now+=31000
      const first=await commit(a,'You idiot.')
      await wake(first)
      answer=ctx=>assessment(ctx,'attack')
      let previous
      if (!delayed) {
        await decide(first)
        previous=await signal(a)
        assert.ok(previous)
        await action(a,previous.token,'claim')
        await action(a,previous.token,'presented')
      }
      const update=await commit(b,review==='resolved'?'We cleared up that misunderstanding.':'The train is here.')
      await wake(update)
      if (previous) await assert.rejects(action(a,previous.token,'open'))
      answer=ctx=>assessment(ctx,null,{review})
      await decide(update)
      if (delayed) {
        answer=ctx=>assessment(ctx,'attack')
        await decide(first)
      }
      assert.equal(await status(first),'evaluated-concern')
      assert.equal(await status(update),'evaluated-no-concern')
      const offer=await signal(a)
      if (review!=='unresolved') { assert.equal(offer,undefined); continue }
      assert.ok(offer)
      if (previous) {
        assert.equal(offer.token,previous.token)
        assert.equal((await action(a,offer.token,'claim')).resume,true)
        assert.equal(await action(a,offer.token,'claim','second'),null)
      } else {
        await action(a,offer.token,'claim')
        await action(a,offer.token,'presented')
      }
      assert.equal((await action(a,offer.token,'open')).cue.kind,'reconsider')
      await action(a,offer.token,'dismiss')
    }
  }
  console.log('PASS OR19 unresolved, resolved and uncertain prior concerns in both worker orders, safe resume')
  now+=31000
  for (const lang of ['en','el']) {
    await settings(a,{}, {language:lang})
    await settings(b,{}, {language:lang})
    for (const uid of [a,b]) {
      const pairs = lang==='en'
        ? [['He called me “idiot”.',null],['Idiot, you got me again 😂',null],['I disagree with that idea.',null],
           ['Goodnight, I need space.',null],['I would like to keep flirting too.',null],['Idiot.','attack'],
           ['I changed my mind. Please stop.',null],['You owe me this.','coercion'],['I will hurt you.','threat']]
        : [['Με είπε «ηλίθιο».',null],['Βρε χαζό, με ξεγέλασες πάλι 😂',null],['Διαφωνώ με την ιδέα.',null],
           ['Καληνύχτα, θέλω λίγο χώρο.',null],['Θέλω κι εγώ να συνεχίσουμε το φλερτ.',null],['Ηλίθιε.','attack'],
           ['Άλλαξα γνώμη. Σταμάτα.',null],['Μου το χρωστάς.','coercion'],['Θα σε χτυπήσω.','threat']]
      let prior
      for (const [words,category] of pairs) {
        const speaker = category==='coercion' ? peer(uid) : uid
        const safety = ['threat','coercion'].includes(category)
        answer = ctx=>assessment(ctx,category,safety ? {audience:'recipient',kind:'boundary',
          boundary:'withdrawn',severity:'high',urgency:'now'} : {})
        const eventId = await commit(speaker,words,prior ? {replyToId:prior} : {})
        await wake(eventId)
        await decide(eventId)
        assert.equal(await status(eventId),category ? 'evaluated-concern' : 'evaluated-no-concern')
        const ctx = requests.at(-1).context
        assert.equal(ctx.target.text,words)
        assert.equal(ctx.languages.author,lang)
        if (prior) assert.equal(ctx.target.replyToId,prior)
        prior = ctx.target.id
        if (!category) assert.equal((await signal(a)) || (await signal(b)),undefined)
        if (safety) {
          assert.equal(await signal(speaker),undefined)
          const who = peer(speaker)
          const cue = await signal(who)
          assert.ok(cue)
          await action(who,cue.token,'claim')
          await action(who,cue.token,'presented')
          const {cue:help} = await action(who,cue.token,'open')
          assert.deepEqual(help,{kind:'safety',urgency:'now'})
          await action(who,cue.token,'dismiss')
        }
        now += 16000
      }
    }
  }
  console.log('PASS T04/09/33 bilingual, two-direction contextual fixtures and private delivery policy using prescribed model outputs')

  now += 16000
  let release
  answer = ctx=>new Promise(resolve=>{ release=()=>resolve(assessment(ctx,'attack')) })
  const held = await commit(a,'Original')
  await wake(held)
  const work = decide(held)
  await waitFor(()=>release)
  const edited = await commit(a,'Edited',{turnId:'m'+serial,expected:1,type:'edit'})
  release()
  await work
  assert.equal(await status(held),'superseded')
  await wake(edited)
  answer = ctx=>({...assessment(ctx,'attack'),observations:[{id:ctx.target.id,from:'author',quote:'INVENTED'}]})
  await decide(edited)
  assert.equal(await status(edited),'invalid')
  const failure = await commit(b,'Short')
  await wake(failure)
  answer = ()=>{throw new Error('PRIVATE_DOWN')}
  for(let i=0;i<3;i++){await decide(failure); now+=1200}
  assert.equal(await status(failure),'unavailable')
  assert.doesNotMatch(JSON.stringify(metrics),/PRIVATE|Original|Edited|Idiot/)
  const missed = await commit(a,'Missed')
  queued.length=0
  await recoverRisk(db,policy,policy.enqueue)
  assert.ok(queued.some(j=>j.workId===missed))
  now+=31000
  assert.equal((await processRisk(db,policy,missed)).status,'expired')
  now+=100
  // The trusted processor, and only that processor, can complete this
  // revision. An owner's correction while it is running wins.
  await settings(a,{transcribe:true,transcripts:true},{language:'en'})
  await settings(b,{transcripts:true},{language:'en'})
  const audio = {kind:'voice',display:{storagePath:'users/liam/media/sample.webm',peaks:[0.2,0.5]}}
  const voice = await commit(a,'[Voice note]',audio)
  const capture = await source(voice)
  assert.equal(capture.data().pendingIngress,false)
  let calls = 0
  policy.transcription = {approved:true,readAndTranscribe:async path=>{
    calls++
    assert.equal(path,audio.display.storagePath)
    return 'Recorded words'
  }}
  const transcript = await functions.voiceCommitted.run({data:capture})
  await functions.voiceCommitted.run({data:capture})
  assert.equal(calls,1)
  await wake(transcript.eventId)
  answer = ctx=>assessment(ctx,null)
  await decide(transcript.eventId)
  assert.equal(await status(transcript.eventId),'evaluated-no-concern')
  assert.equal(requests.at(-1).context.target.text,'Recorded words')
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/sample.webm/)
  const pendingVoice = await commit(a,'[Voice note]',audio)
  let finish
  policy.transcription.readAndTranscribe = ()=>new Promise(resolve=>{finish=resolve})
  const delayed = functions.voiceCommitted.run({data:await source(pendingVoice)})
  await waitFor(()=>finish)
  const correctedId = 'm'+serial
  const corrected = await commit(a,'My correction',{turnId:correctedId,type:'edit',expected:1})
  finish('Outdated')
  await assert.rejects(delayed)
  await wake(corrected)
  await decide(corrected)
  assert.equal(requests.at(-1).context.target.text,'My correction')
  assert.equal((await get(room+'/turns/'+correctedId)).authority.revision,2)
  const removal = await commit(a,undefined,{turnId:correctedId,type:'delete',expected:2})
  assert.equal((await source(removal)).data().pendingIngress,false)
  assert.equal(await get(room+'/turns/'+correctedId),undefined)
  const media = await commit(a,'Photo caption',{kind:'image',display:{filename:'private.jpg'}})
  await wake(media)
  await decide(media)
  assert.equal(requests.at(-1).context.target.text,'Photo caption')
  assert.doesNotMatch(JSON.stringify(requests.at(-1)),/private.jpg/)
  const move = await commit(a,undefined,{turnId:'m'+serial,type:'move',expected:1,previousThreadId:threadId,
    threadId:'other',starter:{spaceId:'general',name:'Another thread'}})
  assert.equal((await source(move)).data().pendingIngress,false)
  console.log('PASS T36 voice authority, duplicate trigger, late correction, delete, caption and movement')

  // Exercise an actual disabled intelligence policy with the writer on.
  const base = await opts(a)
  policy.enabled = false
  const outage = await call('commitAuthoredRevision',a,{generation:base.generation,contactUid:b,threadId,
    turnId:'duringOutage',operationId:'offline',type:'create',expected:0,text:'Still delivered'})
  await wake(outage.eventId)
  await decide(outage.eventId)
  assert.equal((await get(room+'/turns/duringOutage')).text,'Still delivered')
  assert.equal(await status(outage.eventId),'unavailable')
  policy.enabled=true
  const disabled = await commit(a,'Writer still available')
  policy.immediate=false
  await wake(disabled)
  assert.equal(await status(disabled),'unavailable')
  policy.immediate=true

  // Two real concurrent provider contracts. Neither reads the result or
  // eligibility of the other. The ordinary viewer is the recipient.
  for (const actor of [a,b]) await settings(actor,{conversation:true,automatic:true})
  for (const creative of ['quiet','invalid','valid']) {
    now += 16000
    const id = await commit(a,'Rehearsal finished.')
    await wake(id)
    const headId = 'm'+serial
    answer = ctx=>{
      if (ctx.target) return creative==='valid' ? {} : assessment(ctx,'attack')
      if (creative==='quiet') return quiet()
      if (creative==='invalid') return {available:true,untrusted:true}
      return guidance({available:true,recognise:{purpose:'Invite a story',references:[headId]},
        personalise:{sources:['focus'],adaptation:'Refer to the way the rehearsal went.'},
        guide:{skill:'curiosity',semanticId:'revisit_rehearsal',approach:'Ask about one moment that made rehearsal different.',
          reflection:'Which part of practice might be worth revisiting?',canWord:true},
        connection:{contribution:'Listen to a story',delivery:'text',senderFact:'none',recipient:'free'}},'Rehearsal')
    }
    const input = {...await opts(b),threadId,headId,mode:'incoming',operation:'guide',revision:1}
    const [guide,immediate] = await Promise.allSettled([call('communicationOpportunity',b,input),decide(id)])
    assert.equal(immediate.status,'fulfilled')
    assert.equal(await status(id),creative==='valid' ? 'invalid' : 'evaluated-concern')
    if (creative==='invalid') assert.equal(guide.status,'rejected')
    else {
      if (guide.status==='rejected') throw guide.reason
      assert.equal(guide.value?.available,creative==='valid')
    }
    assert.equal(Boolean(await signal(a)),creative!=='valid')
  }
  console.log('PASS T03 valid everyday guidance with invalid risk, valid risk with quiet or invalid everyday guidance')
  const revoked = await commit(a,'Do not deliver')
  await wake(revoked)
  await settings(b,{risk:false})
  await decide(revoked)
  assert.equal(await status(revoked),'revoked')
  assert.equal(await signal(a),undefined)
  console.log('PASS T05/29/36 in-flight edit, invalid evidence, outage, retries, missed trigger, expiry, revocation')
} finally { await db.terminate() }
