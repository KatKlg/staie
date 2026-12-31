// MARK: - Due work uses the existing recovery tick. No inference and no client heartbeat.
import { fingerprint, Fault } from '../../contracts.mjs'
import { session, scope } from './store.mjs'
import { collect, discardSealed } from './media.mjs'
import { due } from './play.mjs'

export function schedule(db,tx,a,state,now) {
  const ref=db.doc('playDeadlines/'+fingerprint([a.root.id,state.key]))
  const at=state.status==='playing' && (state.available>now?state.available:state.deadline)
  if (at) tx.set(ref,{at,key:state.key,uid:a.uid,contactUid:a.s.members[1-a.player],generation:a.root.id})
  else tx.delete(ref)
}
export async function recover(db,policy) {
  const now=(policy.now||Date.now)()
  await collect(db,now)
  const ready=await db.collection('playDeadlines').where('at','<=',now).limit(32).get()
  for (const candidate of ready.docs) await db.runTransaction(async tx=>{
    const item=(await tx.get(candidate.ref)).data()
    if (!item || item.at>now) return
    const {uid,key,contactUid,generation}=item
    try {
      const a=await scope(db,tx,uid,{contactUid,generation,version:1,action:'timer',
        operationId:fingerprint([candidate.id,item.at]),payload:{}},policy)
      const {state,ref}=await session(tx,a,key)
      if (state.status==='playing' && state.deadline && state.deadline<=now) {
        discardSealed(tx,a,state,now)
        const expired=due(state,now)
        tx.update(ref,{state:expired})
        tx.update(a.ref('collection',key),{status:expired.status})
        tx.delete(candidate.ref)
      } else schedule(db,tx,a,state,now)
      a.signal()
    } catch (error) {
      if (!(error instanceof Fault && ['permission-denied','stale'].includes(error.code))) throw error
      tx.delete(candidate.ref)
    }
  })
}
