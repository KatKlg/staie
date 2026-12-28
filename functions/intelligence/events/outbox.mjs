// MARK: - Durable work. The queue receives a reference, never conversation data.
import { randomUUID } from 'node:crypto'
import { relationship, stamp } from '../auth/access.mjs'
import { id, check, Fault, fingerprint } from '../contracts.mjs'

const finalStates = ['evaluated-concern','evaluated-possible','evaluated-no-concern','uncertain','unavailable','invalid','expired','superseded','revoked']
async function invalidation(db,tx,event) {
  try {
    const s = await relationship(db,tx,event.actor,event.contact)
    if (!s.current || fingerprint(stamp(s,'risk')) !== fingerprint(event.grant)
      || (event.voice && fingerprint(stamp(s,'transcripts')) !== fingerprint(event.voiceGrant))) return 'revoked'
    const turn = (await tx.get(s.room.collection('turns').doc(event.turnId))).data()
    if (turn?.authority?.eventId !== event.eventId) return 'superseded'
  } catch (e) {
    if (e instanceof Fault && e.code === 'permission-denied') return 'revoked'
    throw e
  }
}

// A completion can only win while its lease is current. Reconciliation can
// retry a missing dispatch or a crashed worker without repeating the effect.
export function transition(db, workId, completion = null, now = Date.now()) {
  check(id(workId))
  return db.runTransaction(async tx => {
    const work = db.doc('aiWork/' + workId)
    const receipt = db.doc('aiEvents/' + workId)
    const [job,source] = (await tx.getAll(work,receipt)).map(s => s.data())
    if (!job || !source || source.status !== 'pending') return null
    if (completion && (job.status !== 'leased' || job.lease !== completion.lease || job.nextEligibleAt <= now)) return null
    if (!completion && job.nextEligibleAt > now) return null
    let status = await invalidation(db,tx,source)
    if (!status && now >= job.expiresAt) status = 'expired'
    if (!status && completion && completion.status !== 'retry') {
      check(finalStates.includes(completion.status))
      status = completion.status
    }
    if (!status && job.attempts >= 3) status = 'unavailable'
    if (status) {
      if (completion?.commit && status === completion.status) await completion.commit(tx,source)
      tx.update(work,{status,lease:null,finishedAt:now})
      tx.update(receipt,{status,finishedAt:now,...(completion?.reason && {reason:completion.reason})})
      return {status}
    }
    if (completion) {
      tx.update(work,{status:'ready',lease:null,nextEligibleAt:Math.min(job.expiresAt,now+500*job.attempts)})
      return {status:'ready'}
    }
    const lease = randomUUID()
    tx.update(work,{status:'leased',lease,attempts:job.attempts+1,nextEligibleAt:Math.min(job.expiresAt,now+6000)})
    return {status:'leased',lease,workId,attempt:job.attempts+1,occurredAt:source.occurredAt}
  })
}

// The dispatcher also fences stale jobs. A worker still has to claim the
// lease itself, so a revocation between this check and dispatch is safe.
function dispatchable(db,work,now) {
  return db.runTransaction(async tx => {
    const receipt = db.doc('aiEvents/' + work.id)
    const [job,event] = (await tx.getAll(work,receipt)).map(s=>s.data())
    if (event?.status !== 'pending' || !job || job.nextEligibleAt > now) return false
    const status = await invalidation(db,tx,event) || (job.expiresAt <= now && 'expired')
    if (!status) return true
    tx.update(receipt,{status,finishedAt:now})
    tx.update(work,{status,lease:null,finishedAt:now})
    return false
  })
}

export async function reconcile(db, enqueue, now = Date.now()) {
  const due = await db.collection('aiWork').where('lane','==','immediate')
    .where('status','in',['ready','leased']).where('nextEligibleAt','<=',now).orderBy('nextEligibleAt').limit(50).get()
  return Promise.allSettled(due.docs.map(async doc => {
    if (await dispatchable(db,doc.ref,now)) return enqueue({workId:doc.id})
  }))
}
