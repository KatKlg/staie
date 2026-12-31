// MARK: - Authorize all play reads outside the broad room membership rules.
import { check, id, fingerprint, only } from '../../contracts.mjs'
import { relationship, stamp } from '../../auth/access.mjs'
import { studio } from './compile.mjs'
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

// The chain is bounded at authoring. Every parent must still exist at the pinned version.
export async function validSources(tx,access,items) {
  const keys=[...new Set(items.flatMap(i=>Object.keys(i.lineage||{})))]
  const versions=new Map(keys.length?(await tx.getAll(...keys.map(k=>access.ref('creations',k)))).map(d=>[d.id,d.data()?.version]):[])
  return item=>Object.entries(item.lineage||{}).every(([id,version])=>versions.get(id)===version)
}

export async function session(tx,access,key,removal=false) {
  const ref=access.ref('sessions',key)
  const entry=(await tx.get(ref)).data()
  check(entry && entry.state.key===key,'stale')
  if (entry.from && !removal) check(entry.lineage?.[entry.from]===entry.fromVersion &&
    (await validSources(tx,access,[entry]))(entry),'stale')
  const source=(await tx.get(access.ref('versions',entry.state.pins.contentId))).data()
  check(source && source.pins.definitionId===entry.state.pins.definitionId,'stale')
  return {...entry,ref,bundle:source.bundle}
}

export async function readSession(tx,access,key,now,data) {
  const {state,bundle}=data
  const output=project(state,bundle,access.player,now)
  const creation=state.status==='complete' && bundle.mechanic.result==='create' && (await tx.get(access.ref('creations',key))).exists
  let resource=null
  if (data.from) {
    const original=await session(tx,access,data.from)
    const source=project(original.state,original.bundle,access.player,now)
    resource={key:source.key,title:source.definition.title,roles:source.definition.roles,
      rows:source.rows.filter(r=>r.public && ['text','line','draw','colour','photo','audio','song'].includes(r.control))}
  }
  const defaults=(bundle.definition.parameters||[]).map(({stage,field})=>bundle.mechanic.stages[stage][field])
  const kit=['ready','complete'].includes(state.status) && !data.from && !data.exchangeId ? studio(bundle,state):null
  return {...output,creation,resource,kit,defaults,createdBy:data.creator,from:data.from||null,origin:data.origin,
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
    lineage:extra.lineage||{},status:state.status,origin:extra.origin||'direct'})
  access.signal()
  return access.commit({key})
}
