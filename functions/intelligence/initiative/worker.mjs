import { stamp } from '../auth/access.mjs'
import { randomUUID } from 'node:crypto'
import { check, fingerprint, id, reason, transient } from '../contracts.mjs'
import { inference } from '../runtime/provider.mjs'
import { parseResult } from '../runtime/results.mjs'
import { clock, day } from '../knowledge/scope.mjs'
import { binding, context, inspect } from './context.mjs'
import { interpret, candidates } from './contracts.mjs'
import { notice, publish } from './delivery.mjs'
import { afterDate, creative, planRef, queue, recipient, schedule, workRef, wake } from './state.mjs'

export const lanes=['continuity','significance','initiative']

async function reconcile(db,tx,state,ctx,answer,now) {
  const {w,s,track}=state
  const get=async message=>{
    const row=(await tx.get(db.doc('sourceRevisions/'+message))).data()
    check(row?.generation===w.generation && s.members.includes(row.actor),'stale')
    return row
  }
  const boundary=answer.space && await get(answer.space.message)
  const event=answer.intent && await get(answer.intent.message)
  const opening=answer.opening && await get(answer.opening.message)
  const changed=[]
  let intents=(track.intents||[]).filter(i=>i.at+30*day>now)
  let intent
  for (const update of answer.updates) {
    if (intents.some(i=>i.source.eventId===update.plan)) {
      intents=intents.filter(i=>i.source.eventId!==update.plan)
      continue
    }
    const p=(await tx.get(planRef(db,update.plan))).data()
    if (p?.work && p.generation===w.generation) changed.push(p)
  }
  // Evidence can stop nudges. Only explicit human actions change assent or
  // report the outcome of an actual shared commitment.
  for (const p of changed) tx.set(workRef(db,p.work),{status:'superseded',lease:null,
    finishedAt:now,purgeAt:new Date(now+day)},{merge:true})
  const distance=track.distance || {}
  if (boundary) distance[boundary.actor]=answer.space.requested
  if (opening && !Object.values(distance).some(Boolean)) {
    const source={eventId:opening.eventId,turnId:opening.turnId,sequence:opening.sequence,
      ...(opening.voice && {voice:fingerprint(stamp(s,'transcripts'))})}
    creative(db,tx,s,answer.opening.reason,opening.eventId,now,null,{source})
  }
  if (event && !Object.values(distance).some(Boolean)) {
    const {kind,expression}=answer.intent
    const source={eventId:event.eventId,turnId:event.turnId,sequence:event.sequence,
      ...(event.voice && {voice:fingerprint(stamp(s,'transcripts'))})}
    const zone=ctx.messages.find(m=>m.id===event.eventId).zone
    intent={source,at:event.occurredAt,kind,expression,zone}
    const owner=kind==='personal'?event.actor:recipient(s,event.eventId)
    if (owner && s.records[s.members.indexOf(owner)].permissions.receiveInitiative) {
      // Only a possible follow-up window. A private alarm still needs explicit confirmation.
      const due=expression?afterDate(expression,event.occurredAt,zone):now+day
      intent.owner=owner
      if (['agreement','event'].includes(kind) && due && due>now && due<now+29*day)
        queue(db,tx,s,{kind:'follow',owner,key:event.eventId,source,gate:w.gate,origin:'chat',due,expires:due+day})
    }
  }
  if (intent?.owner) intents=[intent,...intents.filter(i=>i.source.turnId!==intent.source.turnId)].slice(0,12)
  tx.update(schedule(db,s),{distance,intents,assessedGrant:w.permission,assessedAutomatic:w.gate,checked:w.source.eventId,through:w.source.sequence})
  if (intent?.owner) wake(db,tx,s,intent.owner)
  if (boundary || changed.length) wake(db,tx,s)
}

async function generate(db,policy,work,identity,ctx) {
  const validate=()=>db.runTransaction(async tx=>{
    const state=await inspect(db,tx,policy,work,clock(policy))
    check(!state.defer && binding(state,await context(db,tx,policy,state))===identity,'stale')
  })
  const run=inference({policy,name:ctx.task,validate,now:()=>clock(policy)})
  return parseResult(await run(JSON.stringify({contents:[{role:'user',parts:[{text:JSON.stringify(ctx)}]}],
    generationConfig:{responseMimeType:'application/json',maxOutputTokens:3200}})))
}

export async function processDue(db,policy,workId) {
  check(id(workId))
  if (!policy.initiative) return
  const ref=workRef(db,workId), start=clock(policy)
  const job=await db.runTransaction(async tx=>{
    const w=(await tx.get(ref)).data()
    if (!lanes.includes(w?.lane) || w.id!==workId || !['ready','leased'].includes(w.status) || w.nextEligibleAt>start) return
    if (w.expiresAt<=start || w.attempts>=3) {
      tx.update(ref,{status:w.expiresAt<=start?'expired':'unavailable',finishedAt:start,lease:null})
      return
    }
    const next={status:'leased',lease:randomUUID(),attempts:w.attempts+1,nextEligibleAt:start+30000}
    tx.update(ref,next)
    return {...w,...next}
  })
  if (!job) return
  const finish=(status,next,apply)=>db.runTransaction(async tx=>{
    const now=clock(policy), w=(await tx.get(ref)).data()
    if (w?.lease!==job.lease || w.nextEligibleAt<=now) return
    if (w.expiresAt<=now || next>=w.expiresAt) status='expired'
    const retry=status==='defer' || status==='retry' && w.attempts<3
    if (apply && status==='assessed') await apply(tx,now)
    const result=retry?'ready':status==='retry'?'unavailable':status
    tx.update(ref,{status:result,lease:null,...(retry?{nextEligibleAt:next}:{finishedAt:now}),
      ...(status==='defer' && {attempts:w.attempts-1})})
    return result
  })
  try {
    const {state,ctx}=await db.runTransaction(async tx=>{
      const state=await inspect(db,tx,policy,job,start)
      const ctx=state.defer || state.personal ? null : await context(db,tx,policy,state)
      return {state,ctx}
    })
    if (state.defer) return await finish('defer',state.defer)
    const identity=binding(state,ctx)
    const eligible=policy.engine && job.kind==='creative' && await db.runTransaction(async tx=>{
      const {both}=await import('../experiences/engine/offers.mjs')
      return both(db,tx,policy,state,start)
    })
    async function share() {
      const {designOrAssist}=await import('../experiences/engine/intelligence.mjs')
      const result=await designOrAssist(db,policy,job.owner,{version:1,action:'design',generation:job.generation,
        contactUid:job.contact,operationId:job.id,payload:{request:'Consider a fresh, voluntary shared experience. Silence is welcome.'}},
        {...job,identity})
      if (!result.key) return finish('quiet')
      if (policy.notify) for (const user of state.s.members) {
        const ref=fingerprint([job.id,user,job.generation,'play'])
        try { await notice(db,policy,null,ref,null,policy.notify) }
        catch (error) { policy.observe?.({lane:job.lane,notice:reason(error)}) }
      }
      return 'offered'
    }
    if (eligible && job.origin==='activity') return await share()
    let items=[]
    if (!state.personal) {
      const result=await generate(db,policy,job,identity,eligible?{...ctx,sharedPlay:true}:ctx)
      if (state.assessment) {
        const answer=interpret(result,ctx)
        return await finish('assessed',null,async(tx,now)=>{
          const current=await inspect(db,tx,policy,job,now)
          check(binding(current,await context(db,tx,policy,current))===identity,'stale')
          await reconcile(db,tx,current,ctx,answer,now)
        })
      }
      if (result?.decision==='sharedPlay') {
        check(eligible && Object.keys(result).length===2 && Array.isArray(result.offers) && !result.offers.length,'invalid-result')
        return await share()
      }
      const choice=candidates(result,ctx)
      if (choice.decision==='defer') return await finish('retry',clock(policy)+3600000)
      if (choice.decision!=='offer') return await finish(choice.decision)
      items=choice.items
    }
    if (!await publish(db,policy,job,identity,items)) return await finish('quiet')
    if (policy.notify) {
      const {reference}=(await ref.get()).data()
      try { await notice(db,policy,null,reference,null,policy.notify) }
      catch (error) { policy.observe?.({lane:job.lane,notice:reason(error)}) }
    }
    return 'offered'
  } catch (error) {
    const code=reason(error)
    // A fresh message during generation warrants a new look at due plans.
    // Cancellation, re-link and superseded terms still fail the full fence.
    if (code==='stale' && job.kind==='follow' && job.attempts<3) {
      try {
        await db.runTransaction(tx=>inspect(db,tx,policy,job,clock(policy)))
        return finish('retry',clock(policy)+120000)
      } catch { /* The dependency itself was withdrawn. */ }
    }
    return finish(transient.has(code)?'retry':code,clock(policy)+60000*job.attempts)
  } finally {
    policy.observe?.({lane:job.lane,ageMs:start-job.due,attempt:job.attempts,elapsedMs:clock(policy)-start})
  }
}

// One bounded scan per lane. Delayed or duplicate dispatch cannot consume
// a second lease. Never enqueue content, contact identifiers or instructions.
export async function recoverDue(db,policy,enqueue) {
  if (!policy.initiative) return
  const now=clock(policy)
  await Promise.all(lanes.map(async lane=>{
    const rows=await db.collection('aiWork').where('lane','==',lane).where('status','in',['ready','leased'])
      .where('nextEligibleAt','<=',now).orderBy('nextEligibleAt').limit(32).get()
    await Promise.allSettled(rows.docs.map(d=>enqueue(lane,{workId:d.id})))
  }))
}
