// MARK: - Authorize all play reads outside the broad room membership rules.
import { check, id, fingerprint, only } from '../../contracts.mjs'
import { relationship, stamp } from '../../auth/access.mjs'
import { project } from './play.mjs'

export async function scope(db,tx,uid,input,policy) {
  check(policy.engine===true && policy.experiences===true,'unavailable')
  check(only(input,['version','generation','contactUid','operationId','action','payload']) &&
    input.version===1 && id(input.generation) && id(input.operationId) && id(input.action))
  const s=await relationship(db,tx,uid,input.contactUid)
  check(s.current && input.generation===s.state.generation,'stale')
  const root=db.doc('playSpaces/'+s.state.generation)
  const ref=(group,key)=>{ check(id(key)); return root.collection(group).doc(key) }
  const key=fingerprint(['play',uid,input.operationId])
  const receipt=ref('receipts',key)
  const prior=(await tx.get(receipt)).data()
  const digest=fingerprint(input)
  if (prior) check(prior.digest===digest,'stale')
  const commit=result=>{ tx.create(receipt,{digest,result}); return result }
  function signal() {
    for(const person of s.members) tx.set(db.doc('aiViews/'+person+'/plays/'+s.members.find(u=>u!==person)),
      {revision:key,generation:input.generation})
  }
  return {s,root,ref,key,prior:prior?.result,commit,signal,uid,player:s.index}
}

export function aiEpoch(s) {
  return s.records.every(r=>r.permissions.activities) ? fingerprint(stamp(s,'activities')):null
}

export async function session(tx,access,key) {
  const ref=access.ref('sessions',key)
  const entry=(await tx.get(ref)).data()
  check(entry && entry.state.key===key,'stale')
  if (entry.from) {
    const source=(await tx.get(access.ref('creations',entry.from))).data()
    check(source && source.version===entry.fromVersion,'stale')
  }
  const source=(await tx.get(access.ref('versions',entry.state.pins.contentId))).data()
  check(source && source.pins.definitionId===entry.state.pins.definitionId,'stale')
  return {...entry,ref,bundle:source.bundle}
}

export async function readSession(tx,access,key,now,data) {
  const {state,bundle}=data
  const output=project(state,bundle,access.player,now)
  const creation=state.status==='complete' && bundle.mechanic.result==='create' && (await tx.get(access.ref('creations',key))).exists
  const defaults=(bundle.definition.parameters||[]).map(({stage,field})=>bundle.mechanic.stages[stage][field])
  return {...output,creation,defaults,createdBy:data.creator,from:data.from||null,origin:data.origin,
    canReplay:!!data.epoch && data.epoch===aiEpoch(access.s),ai:!!aiEpoch(access.s),exchangeId:data.exchangeId||null,exchangePaused:!!data.exchangePaused}
}

export function publish(tx,access,bundle,state,now,extra={}) {
  const {pins,key}=state
  state.status='ready'
  state.deadline=null
  state.available=null
  state.started=null
  // Canonical data has no timestamps or mutable fields. The same digest can
  // only be written with the same bytes. Session and content evolve separately.
  tx.set(access.ref('versions',pins.contentId),{v:1,pins,bundle})
  tx.create(access.ref('sessions',key),{v:1,state,creator:access.uid,origin:'direct',...extra})
  tx.create(access.ref('collection',key),{v:1,key,pins,at:now,title:bundle.definition.title,
    premise:bundle.definition.premise,needs:bundle.definition.needs,minutes:bundle.definition.minutes,
    from:extra.from||null,fromVersion:extra.fromVersion||null,status:state.status,origin:extra.origin||'direct'})
  access.signal()
  return access.commit({key})
}
