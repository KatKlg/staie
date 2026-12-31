// MARK: - Immediate work, isolated from the everyday scheduler
import { check, reason, transient, version, id } from '../contracts.mjs'
import { ingest } from '../events/revisions.mjs'
import { reconcile, transition } from '../events/outbox.mjs'
import { projection, relationship } from '../auth/access.mjs'
import { identity } from '../context.mjs'
import { riskContext } from './context.mjs'
import { arbitrate } from './delivery.mjs'
import { runTask } from '../service.mjs'

const clock = policy => (policy.now || Date.now)()
const terminal = {supported:'evaluated-concern',possible:'evaluated-possible',
  indeterminate:'uncertain',no_concern:'evaluated-no-concern'}

// Each lease spends at most one processor call. Only separately qualified
// targets are eligible for a retry. Model failures cannot become quiet.
export async function processRisk(db,policy,workId) {
  check(id(workId))
  const claim = await transition(db,workId,null,clock(policy))
  if (!claim?.lease) return claim
  const {lease} = claim
  const started = clock(policy)
  const finish = (status,extra) => transition(db,workId,{lease,status,...extra},clock(policy))
  try {
    if (!policy.enabled || !policy.immediate) return await finish('unavailable')
    const event = (await db.doc('aiEvents/'+workId).get()).data()
    const targets = policy.targets.filter(t=>t.approved && t.tasks.includes('risk'))
    check(targets.length,'unavailable')
    const target = targets[Math.min(claim.attempt-1,targets.length-1)]
    const input = {version,generation:event.generation,eventId:workId,lease,contactUid:event.contact}
    const attempt = Object.create(policy,{targets:{get:()=>policy.immediate && policy.targets.includes(target) ? [target] : []}})
    const result = await runTask(db,attempt,event.actor,'risk',input)
    return await finish(terminal[result.assessment.assessment],{
      async commit(tx,source) {
        check(policy.enabled && policy.immediate && target.approved && policy.targets.includes(target),'cancelled')
        const s = await relationship(db,tx,source.actor,source.contact)
        const now = clock(policy)
        const current = await riskContext(db,tx,s,projection(s,s.index),input,now)
        check(identity(current) === result.identity,'stale')
        await arbitrate(db,tx,s,source,result.assessment,now)
      },
    })
  } catch (error) {
    const code = reason(error)
    const status = code === 'invalid-result' || code === 'invalid-instructions' ? 'invalid'
      : code === 'permission-denied' ? 'revoked'
      : transient.has(code) || code === 'stale' ? 'retry' : 'unavailable'
    return finish(status,{reason:code})
  } finally {
    policy.observe?.({lane:'immediate',task:'risk',attempt:claim.attempt,
      queueMs:started-claim.occurredAt,elapsedMs:clock(policy)-started})
  }
}

export async function receiveRevision(db,policy,eventId,enqueue) {
  const state = await ingest(db,eventId,clock(policy))
  if (state === 'pending') {
    if (!policy.immediate || !policy.enabled) return processRisk(db,policy,eventId)
    await enqueue({workId:eventId})
  }
  return state
}

export async function recoverRisk(db,policy,enqueue) {
  if (!policy.immediate) return
  const pending = await db.collection('sourceRevisions').where('pendingIngress','==',true)
    .orderBy('occurredAt').limit(50).get()
  // Recovery also covers a missed trigger. The outbox remains authoritative
  // if the process exits between ingest and queue submission.
  for (const doc of pending.docs) await ingest(db,doc.id,clock(policy))
  return reconcile(db,enqueue,clock(policy))
}
