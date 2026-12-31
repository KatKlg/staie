// MARK: - E07 asynchronous work. The queue holds only the work ID.
import { contributionRef, requireContribution } from './activity.mjs'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { check, reason, transient, id } from '../contracts.mjs'
import { relationship, projection } from '../auth/access.mjs'
import { runTask } from '../service.mjs'
import { clock, partition, change, day, evidenceRef } from './scope.mjs'
import { learnContext, persistProposals } from './claims.mjs'

async function authorize(db,tx,job) {
  const event=job.contribution || (await tx.get(db.doc('sourceRevisions/'+job.eventId))).data()
  check(event?.learningScope && event.eventId===job.eventId,'stale')
  const s=await relationship(db,tx,event.actor,event.contact)
  const root=partition(db,s)
  check(s.current && root?.id===event.learningScope,'permission-denied')
  if (event.activity) {
    const ref=requireContribution(db,s,event)
    return {s,event,root,current:(await tx.get(ref)).exists}
  }
  const [meta]=await tx.getAll(s.room.collection('turns').doc(event.turnId),{fieldMask:['authority','user']})
  const current=meta.data()
  return {s,event,root,current:current?.authority?.eventId===event.eventId && current.user===event.actor}
}

async function clearObsolete(tx,root,event,now) {
  if (event.type==='create') return
  const rows=await tx.get(root.collection('aiClaims').where('source.turnId','==',event.turnId).limit(64))
  for (const row of rows.docs) {
    const c=row.data()
    if (c.source.sequence>=event.sequence || !c.evidenceId) continue
    tx.delete(evidenceRef(root,c.visibility,c.evidenceId))
    tx.set(row.ref,{id:row.id,status:'withdrawn',version:c.version+1,purgeAt:new Date(now+30*day)})
  }
  if (rows.size) change(tx,root)
}

function removeExcerpt(db,tx,job) {
  if (job.contribution) tx.delete(contributionRef(db.doc('aiKnowledge/'+job.contribution.learningScope),job.eventId))
}

export async function processLearning(db,policy,workId) {
  check(id(workId))
  const ref=db.doc('aiWork/'+workId)
  const start=clock(policy)
  const claim=await db.runTransaction(async tx=>{
    const job=(await tx.get(ref)).data()
    if (job?.lane!=='learning' || !['ready','leased'].includes(job.status) || job.nextEligibleAt>start) return
    if (job.expiresAt<=start || job.attempts>=3) {
      removeExcerpt(db,tx,job)
      tx.update(ref,{status:'expired',finishedAt:start,lease:null})
      return
    }
    const next={status:'leased',attempts:job.attempts+1,lease:randomUUID(),nextEligibleAt:start+20000}
    tx.update(ref,next)
    return {...job,...next}
  })
  if (!claim) return
  const finish=(status,apply)=>db.runTransaction(async tx=>{
    const job=(await tx.get(ref)).data(), now=clock(policy)
    if (job?.lease!==claim.lease || job.nextEligibleAt<=now) return
    if (status==='ready' && job.attempts>=3) status='unavailable'
    if (job.expiresAt<=now) status='expired'
    const count=apply && status==='completed' ? await apply(tx,job,now) : 0
    if (status!=='ready') removeExcerpt(db,tx,job)
    tx.update(ref,{status,lease:null,count,...(status==='ready'?{nextEligibleAt:now+2000}:{finishedAt:now})})
    return status
  })
  try {
    check(policy.enabled && policy.knowledge,'unavailable')
    const {s,event,current}=await db.runTransaction(async tx=>{
      const state=await authorize(db,tx,claim)
      await clearObsolete(tx,state.root,state.event,start)
      return state
    })
    if (!current || event.excluded) return await finish('invalidated')
    const view=projection(s,s.index)
    const input={version:1,...(event.activity && {contribution:event}),eventId:event.eventId,generation:event.generation,
      contactUid:event.contact,controlRevision:view.scopeRevision}
    const result=await runTask(db,policy,event.actor,'learn',input)
    return await finish('completed',async(tx,job,now)=>{
      check(policy.knowledge && policy.enabled,'unavailable')
      const state=await authorize(db,tx,job)
      check(state.current,'stale')
      const {knowledgeRevision,priorKnowledge}=await learnContext(db,tx,state.s,event,now)
      check(result.dependency===knowledgeRevision && isDeepStrictEqual(result.source.priorKnowledge,priorKnowledge),'stale')
      return persistProposals(db,tx,state.s,event,result.source,result.answer,now,policy)
    })
  } catch (error) {
    const code=reason(error)
    const status=code==='permission-denied'?'revoked':transient.has(code)||code==='stale'?'ready':'invalid'
    return finish(status)
  } finally {
    policy.observe?.({lane:'learning',task:'learn',attempt:claim.attempts,elapsedMs:clock(policy)-start})
  }
}

export async function recoverLearning(db,policy,enqueue) {
  if (!policy.knowledge) return
  const rows=await db.collection('aiWork').where('lane','==','learning').where('status','in',['ready','leased'])
    .where('nextEligibleAt','<=',clock(policy)).orderBy('nextEligibleAt').limit(50).get()
  return Promise.allSettled(rows.docs.map(row=>enqueue({workId:row.id})))
}
