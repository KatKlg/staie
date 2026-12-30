// MARK: - E04 and E06 shared foundation. Server-only proposal descriptors,
// never instructions or action identifiers supplied by a client.
import { check, fingerprint, id, only } from '../contracts.mjs'
import { relationship, stamp, projection } from '../auth/access.mjs'
import { day, partition, revision } from './scope.mjs'
import { readClaims, applicable } from './claims.mjs'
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
  check(only(candidate,['id','action','concepts','topic','format','source','requires','benefit','useful','evidence','fit','uncertainty','timing']))
  check(id(candidate.id) && [candidate.action,candidate.topic,candidate.format].every(topicId))
  check(Array.isArray(candidate.concepts) && candidate.concepts.length>0 && candidate.concepts.length<=8 && candidate.concepts.every(topicId))
  check(sources.includes(candidate.source) && ['remote','together'].includes(candidate.requires)
    && ['relevant','strong'].includes(candidate.benefit) && typeof candidate.useful==='boolean')
  check((candidate.fit==null || ['direct','compatible'].includes(candidate.fit))
    && (candidate.uncertainty==null || ['low','medium','high'].includes(candidate.uncertainty))
    && (candidate.timing==null || ['now','later'].includes(candidate.timing)))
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
  const last=exposures.reduce((latest,e)=>!e.requested && (!latest || e.presentedAt>latest.presentedAt) ? e : latest,null)
  for (const c of candidates) {
    const key=descriptor(c)
    if (claims.some(row=>row.authority==='owner-control' && row.predicate==='exclude' && row.topic===c.topic)) continue
    if (c.timing==='later' || !c.useful || excluded.includes(c.topic) || blocked.includes(key)) continue
    const evidence=c.evidence.map(ref=>claims.find(row=>row.id===ref))
    if (evidence.some(row=>!row) || (['S02','S03'].includes(c.source) && !evidence.length)) continue
    // Unknown proximity never justifies a requirement for in-person contact.
    if (c.requires==='together' && !claims.some(row=>row.domain==='K02' && row.topic==='together'
      && row.confirmedBy.length===2 && row.validUntil>now && row.value==='yes')) continue
    const recent=exposures.filter(e=>e.key===key)
    if (!requested && recent.some(e=>e.deferUntil>now || (e.stage==='declined' && now-e.updatedAt<day))) continue
    const frequency=field=>exposures.filter(e=>!e.requested && e[field]===c[field]).length
    // A fitting callback outranks filler even when it is familiar. An uncertain
    // or weakly related offer cannot win merely because it has not been seen.
    // Neither topical similarity nor novelty is a substitute for value.
    // Compare the weakest aspect first, then the other aspects. Variety
    // breaks ties between comparably useful, well-grounded opportunities.
    const fit=[c.fit==='compatible'?1:0,c.benefit==='strong'?0:1,
      c.uncertainty==='high'?2:c.uncertainty==='medium'?1:0].sort((a,b)=>b-a)
    const rank=requested ? fit : [...fit,Number(last?.key===key),recent.filter(e=>!e.requested).length,
      frequency('topic'),frequency('format'),frequency('source')]
    ranked.push({id:c.id,key,rank})
  }
  ranked.sort((a,b)=>{
    for (let i=0;i<a.rank.length;i++) if (a.rank[i]!==b.rank[i]) return a.rank[i]-b.rank[i]
    return 0
  })
  return ranked[0] || null
}

async function scopeFor(db,tx,actor,input,now,current) {
  const {contactUid,generation,visibility,feature,automatic=false}=input
  check(['orb','game','exchange','quest','prompt','initiative'].includes(feature))
  const s=current || await relationship(db,tx,actor,contactUid)
  const view=projection(s,s.index)
  const purpose=feature==='initiative'?'initiative':feature==='orb'?(automatic?'automatic':'conversation'):'activities'
  check(s.current && view.generation===generation && view.effective[purpose],'permission-denied')
  if (input.controlRevision) check(view.scopeRevision===input.controlRevision,'stale')
  const personal=visibility==='private'
  check(personal || visibility==='shared')
  const learning=input.learning!==false
  const durable=learning && partition(db,s,visibility)
  // Coordination has its own purpose. Without retention consent only opaque
  // operational keys survive for the lifetime of the live suggestion.
  const owner=personal?actor:null
  const root=durable || db.doc('aiTransient/'+fingerprint([generation,owner,
    (personal?[s.records[s.index]]:s.records).map(r=>r.revisions[personal?'learning':'sharedLearning']||0)]))
  const roots=[personal && learning && partition(db,s),durable].filter(Boolean)
  const rows=[], versions=[]
  for (const ref of roots) {
    rows.push(...await readClaims(tx,s,ref,now))
    versions.push(await revision(tx,ref))
  }
  const claims=applicable(rows)
  const dependencies=fingerprint([root.id,versions,claims.map(c=>[c.id,c.version]),
    s.records.map(r=>r.exportRevision||0)])
  const validity=fingerprint([dependencies,stamp(s,purpose),input.sharedRound ? null : input.controlRevision || null])
  return {root,roots,claims,validity,dependencies,retain:!!durable,s,versions}
}

export async function reserve(db,actor,input,candidates,now) {
  const {feature,visibility,decision,requested=false}=input
  check(id(decision) && typeof requested==='boolean' && Array.isArray(candidates) && candidates.length<=16)
  return db.runTransaction(async tx=>{
    const {root,roots,claims,validity,dependencies,retain,s,versions}=await scopeFor(db,tx,actor,input,now)
    const guard=await input.guard?.(tx,s,versions)
    if (guard?.blocked) return null
    const reservationId=fingerprint([root.id,decision])
    const ref=root.collection('aiReservations').doc(reservationId)
    // A replay, even on a second device before dispatch, cannot win again.
    if ((await tx.get(ref)).exists) return null
    // A private choice can consider authorized shared experiences. Shared
    // choices never see an individual's private exposures or reservations.
    const exposures=[]
    for (const audience of roots) exposures.push(...await history(tx,audience,now))
    const keys=[...new Set(candidates.map(descriptor))]
    const locks=input.explicit?[]:keys.map(key=>root.collection('aiSlots').doc(key))
    // An explicit deferral outlives the recent history window. Only a
    // deliberate request can bypass this pause, never a new surface.
    if (!requested) for (const key of keys) locks.push(root.collection('aiPauses').doc(key))
    const blocked=[]
    if (locks.length) for (const lock of await tx.getAll(...locks)) {
      const row=lock.data()
      if (row && (lock.ref.parent.id==='aiPauses' || row.dependencies===dependencies) && row.until>now) blocked.push(lock.id)
    }
    check(new Set(candidates.map(c=>c.id)).size===candidates.length)
    // A deck or invitation is one decision. Hold every required slot or
    // none, using the same semantic checks as a single everyday suggestion.
    const picked=[]
    for (const group of input.groups || [{ids:candidates.map(c=>c.id),required:true}]) {
      const pool=candidates.filter(c=>group.ids.includes(c.id))
      const choice=select(pool,claims,exposures,now,{requested,blocked,excluded:input.excluded})
      if (!choice) {
        if (group.required) return null
        continue
      }
      blocked.push(choice.key)
      const candidate=pool.find(c=>c.id===choice.id)
      picked.push({candidate,key:choice.key})
      exposures.push({...candidate,key:choice.key,requested,presentedAt:now})
    }
    if (!picked.length) return null
    if (input.beyondQuestions && picked.every(p=>p.candidate.format==='question')) {
      // A complete set of eligible questions must not crowd out the
      // strongest feasible activity when a mix was requested.
      const options=candidates.filter(c=>c.format!=='question')
      const alternative=select(options,claims,exposures,now,{requested,blocked,excluded:input.excluded})
      if (!alternative) return null
      const candidate=options.find(c=>c.id===alternative.id)
      const slot=input.groups.findIndex(g=>g.ids.includes(candidate.id))
      picked[slot]={candidate,key:alternative.key}
    }
    const expiresAt=input.feature==='initiative'?Math.min(input.until,now+day):now+(input.sharedRound?day:180000)
    const result=picked.map(({candidate:c,key},i)=>{
      const ticket=i?fingerprint([root.id,decision,i]):reservationId
      const data={version:1,ideaId:c.id,key,feature,visibility,requested,actor,decision,
        ...(retain && {topic:c.topic,format:c.format,source:c.source,evidence:c.evidence}),
        ...(guard && {binding:guard.bind ? guard.bind(c.id) : guard.binding}),validity,stage:'prepared',
        preparedAt:now,expiresAt,purgeAt:new Date(expiresAt)}
      tx.create(root.collection('aiReservations').doc(ticket),data)
      if (!input.explicit) tx.set(root.collection('aiSlots').doc(key),{reservationId:ticket,dependencies,until:expiresAt,purgeAt:new Date(expiresAt)})
      return {reservationId:ticket,ideaId:c.id}
    })
    guard?.claim?.(reservationId,expiresAt,picked[0].candidate.id)
    return input.groups?result:result[0]
  })
}

// Bind an AI-designed shared round to the exact authorized output at the
// publication transaction. This is separate from a visible impression.
export async function publishRound(db,tx,s,input,items,now) {
  const actor=s.members[s.index]
  const {root,validity}=await scopeFor(db,tx,actor,{...input,visibility:'shared',feature:'game',sharedRound:true},now,s)
  const refs=items.map(({ticket})=>{
    check(id(ticket?.reservationId) && ticket.task===input.task)
    return root.collection('aiReservations').doc(ticket.reservationId)
  })
  check(new Set(refs.map(ref=>ref.id)).size===refs.length)
  const docs=await tx.getAll(...refs)
  docs.forEach((snap,i)=>{
    const row=snap.data()
    check(row?.actor===actor && row.validity===validity && row.stage==='prepared' &&
      row.binding?.task===input.task && row.binding.sharedRound && row.binding.sequence===s.state.sequence &&
      row.binding.content===items[i].digest && row.expiresAt>now &&
      row.decision===docs[0].data().decision,'stale')
  })
  for (const ref of refs) tx.update(ref,{stage:'dispatched'})
}

// Called only after an authenticated surface confirms the actual effect.
// A failed or unseen reservation never contributes to exposure.
export async function recordEffect(db,actor,input,reservationId,stage,now,options={}) {
  check(id(reservationId) && ['dispatched','failed',...visible].includes(stage))
  return db.runTransaction(async tx=>{
    const {root,validity,dependencies,retain,s}=await scopeFor(db,tx,actor,input,now)
    const ref=root.collection('aiReservations').doc(reservationId)
    const row=(await tx.get(ref)).data()
    check((row?.actor===actor || (input.sharedRound && row?.visibility==='shared' && row.binding?.sharedRound)) && row.feature===input.feature && row.validity===validity && row.expiresAt>now,'stale')
    const finish=await input.validate?.(tx,s,row)
    const effect=root.collection('aiOutcomes').doc(fingerprint([reservationId,actor,stage]))
    if (row.stage===stage || (retain && (await tx.get(effect)).exists)) return false
    check(transitions[row.stage]?.includes(stage),'stale')
    const slot=root.collection('aiSlots').doc(row.key)
    const before=!row.presentedAt
    if (before && !input.explicit) check((await tx.get(slot)).data()?.reservationId===reservationId,'stale')
    const deferUntil=stage==='deferred'?options.until:null
    if (stage==='deferred') check(Number.isSafeInteger(deferUntil) && deferUntil>now && deferUntil<=now+90*day)
    if (stage==='deferred' || stage==='declined') {
      const pause=root.collection('aiPauses').doc(row.key)
      const until=Math.max(retain?(deferUntil || now+day):row.expiresAt,(await tx.get(pause)).data()?.until || 0)
      tx.set(pause,{until,purgeAt:new Date(until)})
    }
    const patch={stage,updatedAt:now,deferUntil,...(input.sharedRound && retain && {actor})}
    const exposure=root.collection('aiExposures').doc(reservationId)
    if (stage==='presented') {
      patch.presentedAt=now
      if (retain) {
        const {binding,...safe}=row
        const expiry={expiresAt:now+90*day,purgeAt:new Date(now+90*day)}
        tx.create(exposure,{...safe,...patch,...expiry})
        if (!binding) Object.assign(patch,expiry)
      }
      // Guard the instant between confirming one surface and another request.
      if (!input.explicit) tx.set(slot,{reservationId,dependencies,until:now+1000,purgeAt:new Date(now+1000)})
    } else if (!before && retain) tx.update(exposure,patch)
    else if (before && !input.explicit && stage!=='dispatched') tx.delete(slot)
    finish?.()
    tx.update(ref,patch)
    if (retain) tx.create(effect,{reservationId,stage,at:now,actor,purgeAt:new Date(now+30*day)})
    return true
  })
}
