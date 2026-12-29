// MARK: - E04 and E06 shared foundation. Server-only proposal descriptors,
// never instructions or action identifiers supplied by a client.
import { check, fingerprint, id, only } from '../contracts.mjs'
import { relationship, stamp, projection } from '../auth/access.mjs'
import { day, partition, revision } from './scope.mjs'
import { readClaims } from './claims.mjs'
import { topicId } from './proposal.mjs'

const sources=['S01','S02','S03','S04','S05']
const visible=['presented','opened','accepted','completed','enjoyed','declined','deferred','skipped','cancelled']
const transitions={
  prepared:['dispatched','presented','cancelled','failed'],
  dispatched:['presented','cancelled','failed'],
  presented:['opened','accepted','declined','deferred','skipped','cancelled'],
  opened:['accepted','declined','deferred','skipped','cancelled'],
  accepted:['completed','cancelled'],completed:['enjoyed'],
}
export function descriptor(candidate) {
  check(only(candidate,['id','action','concepts','topic','format','source','requires','benefit','useful','evidence']))
  check(id(candidate.id) && [candidate.action,candidate.topic,candidate.format].every(topicId))
  check(Array.isArray(candidate.concepts) && candidate.concepts.length>0 && candidate.concepts.length<=8 && candidate.concepts.every(topicId))
  check(sources.includes(candidate.source) && ['remote','together'].includes(candidate.requires)
    && ['relevant','strong'].includes(candidate.benefit) && typeof candidate.useful==='boolean')
  check(Array.isArray(candidate.evidence) && candidate.evidence.length<=5 && candidate.evidence.every(id))
  // Deliberately excludes literal wording, surface, format and topic title.
  // Concepts are semantic IDs assigned by the trusted generation adapter.
  const concepts=[...new Set(candidate.concepts)].sort()
  return fingerprint([candidate.action,concepts])
}

export async function history(tx,root,now,limit=32) {
  if (!root) return []
  const docs=await tx.get(root.collection('aiExposures').orderBy('presentedAt','desc').limit(limit))
  return docs.docs.map(d=>d.data()).filter(r=>r.presentedAt>now-90*day)
}

export function select(candidates,claims,exposures,now,{requested=false,blocked=[],excluded=[]}={}) {
  check(Array.isArray(candidates) && candidates.length<=16)
  const ranked=[]
  for (const c of candidates) {
    const key=descriptor(c)
    if (!c.useful || excluded.includes(c.topic) || blocked.includes(key)) continue
    const evidence=c.evidence.map(ref=>claims.find(row=>row.id===ref))
    if (evidence.some(row=>!row) || (['S02','S03'].includes(c.source) && !evidence.length)) continue
    // Unknown proximity never justifies a requirement for in-person contact.
    if (c.requires==='together' && !claims.some(row=>row.domain==='K02' && row.topic==='together'
      && row.confirmedBy.length===2 && row.validUntil>now && row.value==='yes')) continue
    const recent=exposures.filter(e=>e.key===key)
    if (!requested && recent.some(e=>e.deferUntil>now || (e.stage==='declined' && now-e.updatedAt<day))) continue
    const frequency=field=>exposures.filter(e=>!e.requested && e[field]===c[field]).length
    // Explainable tie breaks. No permanent topic ban or novelty quota.
    const rank=requested ? [] : [recent.filter(e=>!e.requested).length,c.benefit==='strong'?0:1,frequency('topic'),frequency('format')]
    ranked.push({id:c.id,key,rank})
  }
  ranked.sort((a,b)=>{
    for (let i=0;i<a.rank.length;i++) if (a.rank[i]!==b.rank[i]) return a.rank[i]-b.rank[i]
    return 0
  })
  return ranked[0] || null
}

async function scopeFor(db,tx,actor,input,now) {
  const {contactUid,generation,visibility,feature}=input
  check(['orb','game','exchange','quest','prompt'].includes(feature))
  const s=await relationship(db,tx,actor,contactUid)
  const view=projection(s,s.index)
  const purpose=feature==='orb'?'conversation':'activities'
  check(s.current && view.generation===generation && view.effective[purpose],'permission-denied')
  const root=partition(db,s,visibility)
  check(root,'permission-denied')
  const claims=await readClaims(tx,s,root,now)
  const validity=fingerprint([root.id,await revision(tx,root),stamp(s,purpose),
    claims.map(c=>[c.id,c.version]),s.records.map(r=>r.exportRevision||0)])
  return {root,claims,validity}
}

export async function reserve(db,actor,input,candidates,now) {
  const {feature,visibility,decision,requested=false}=input
  check(id(decision) && typeof requested==='boolean' && (!requested || candidates.length===1))
  return db.runTransaction(async tx=>{
    const {root,claims,validity}=await scopeFor(db,tx,actor,input,now)
    const reservationId=fingerprint([root.id,decision])
    const ref=root.collection('aiReservations').doc(reservationId)
    const old=(await tx.get(ref)).data()
    if (old) return old.validity===validity && old.expiresAt>now && old.actor===actor &&
      old.stage==='prepared' && old.feature===feature ? {reservationId,ideaId:old.ideaId} : null
    const exposures=await history(tx,root,now)
    const locks=candidates.map(c=>root.collection('aiSlots').doc(descriptor(c)))
    const blocked=[]
    if (locks.length) for (const lock of await tx.getAll(...locks)) {
      const row=lock.data()
      if (row && row.until>now) blocked.push(lock.id)
    }
    check(new Set(candidates.map(c=>c.id)).size===candidates.length)
    const choice=select(candidates,claims,exposures,now,{requested,blocked,excluded:input.excluded})
    if (!choice) return null
    const c=candidates.find(item=>item.id===choice.id)
    const expiresAt=now+180000
    const data={version:1,ideaId:c.id,key:choice.key,feature,visibility,requested,actor,decision,
      topic:c.topic,format:c.format,source:c.source,evidence:c.evidence,validity,stage:'prepared',
      preparedAt:now,expiresAt,purgeAt:new Date(expiresAt)}
    tx.create(ref,data)
    tx.set(root.collection('aiSlots').doc(choice.key),{reservationId,until:expiresAt,purgeAt:new Date(expiresAt)})
    return {reservationId,ideaId:c.id}
  })
}

// Called only after an authenticated surface confirms the actual effect.
// A failed or unseen reservation never contributes to exposure.
export async function recordEffect(db,actor,input,reservationId,stage,now,options={}) {
  check(id(reservationId) && ['dispatched','failed',...visible].includes(stage))
  return db.runTransaction(async tx=>{
    const {root,validity}=await scopeFor(db,tx,actor,input,now)
    const ref=root.collection('aiReservations').doc(reservationId)
    const row=(await tx.get(ref)).data()
    check(row?.actor===actor && row.feature===input.feature && row.validity===validity && row.expiresAt>now,'stale')
    const effect=root.collection('aiOutcomes').doc(fingerprint([reservationId,actor,stage]))
    if ((await tx.get(effect)).exists) return false
    check(transitions[row.stage]?.includes(stage),'stale')
    const slot=root.collection('aiSlots').doc(row.key)
    const before=!row.presentedAt
    if (before) check((await tx.get(slot)).data()?.reservationId===reservationId,'stale')
    const deferUntil=stage==='deferred'?options.until:null
    if (stage==='deferred') check(Number.isSafeInteger(deferUntil) && deferUntil>now && deferUntil<=now+90*day)
    const patch={stage,updatedAt:now,deferUntil}
    const exposure=root.collection('aiExposures').doc(reservationId)
    if (stage==='presented') {
      Object.assign(patch,{presentedAt:now,expiresAt:now+90*day,purgeAt:new Date(now+90*day)})
      tx.create(exposure,{...row,...patch})
      // Guard the instant between confirming one surface and another request.
      tx.set(slot,{reservationId,until:now+1000,purgeAt:new Date(now+1000)})
    } else if (!before) tx.update(exposure,patch)
    else if (stage!=='dispatched') tx.delete(slot)
    tx.update(ref,patch)
    tx.create(effect,{reservationId,stage,at:now,actor,purgeAt:new Date(now+30*day)})
    return true
  })
}
