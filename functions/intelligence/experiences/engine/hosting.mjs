// MARK: - A single durable host opportunity follows an eligible round.
// The human move never waits for a model. An earlier move wins over late help.
import { randomUUID } from 'node:crypto'
import { fingerprint, reason } from '../../contracts.mjs'
import { aiEpoch } from './store.mjs'
import { creativeRound } from './composition.mjs'
import { designOrAssist } from './intelligence.mjs'

export function scheduleHost(db,tx,a,entry,next,policy) {
  const {bundle,state}=entry
  if (!policy.enabled || !entry.epoch || entry.epoch!==aiEpoch(a.s) ||
      next.status!=='playing' || !next.hostAt || next.hostAt===state.hostAt ||
      bundle.mechanic.stages[state.stage].host!=='adaptive' || !creativeRound(bundle,next)) return
  const generation=a.root.id
  const id=fingerprint(['adaptive',generation,next.key,next.events.length])
  tx.create(db.doc('playHostJobs/'+id),{generation,uid:a.uid,contactUid:a.s.members[1-a.player],
    key:next.key,expected:next.revision,at:next.available,attempts:0})
}

export async function hostEvent(db,policy,ref) {
  const now=policy.now||Date.now
  if (!policy.engine || !policy.enabled) return
  const token=randomUUID()
  const job=await db.runTransaction(async tx=>{
    const j=(await tx.get(ref)).data()
    if (!j || j.at>now()) return
    if (j.attempts>=2) {tx.delete(ref);return}
    tx.update(ref,{lease:token,at:now()+30000,attempts:j.attempts+1})
    return j
  })
  if (!job) return
  const {uid,contactUid,generation,key,expected}=job
  let retry=false
  try {
    await designOrAssist(db,policy,uid,{version:1,action:'host',operationId:ref.id,contactUid,generation,payload:{key,expected}})
  } catch(error) {
    retry=job.attempts===0 && ['unavailable','timeout'].includes(reason(error))
    policy.observe?.({lane:'host',reason:reason(error)})
  }
  await db.runTransaction(async tx=>{
    if ((await tx.get(ref)).data()?.lease!==token) return
    if (retry) tx.update(ref,{lease:null,at:now()+15000})
    else tx.delete(ref)
  })
}

export async function recoverHosts(db,policy) {
  if (!policy.enabled) return
  const due=await db.collection('playHostJobs').where('at','<=',(policy.now||Date.now)()).limit(4).get()
  for (const doc of due.docs) await hostEvent(db,policy,doc.ref)
}
