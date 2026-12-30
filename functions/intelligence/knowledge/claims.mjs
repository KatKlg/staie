// MARK: - Evidence and claim lifecycle
import { check, fingerprint, id, only, text } from '../contracts.mjs'
import { relationship, permit, stamp } from '../auth/access.mjs'
import { change, day, notifyChange, partition, evidenceRef, revision } from './scope.mjs'
import { discovery } from '../initiative/state.mjs'
import { activityEpoch } from './activity.mjs'
import { predicates, topicId, validateProposals } from './proposal.mjs'

const domain = predicate => ({exclude:'K02',circumstance:'K02',experience:'K03',openPoint:'K04'}[predicate] || 'K01')
const role = (actor,uid)=>actor===uid?'author':'contact'
const claimRef = (root,key)=>root.collection('aiClaims').doc(key)
const serialize = (c,uid)=>({
  id:c.id,version:c.version,subject:role(c.subject,uid),speaker:role(c.author,uid),domain:c.domain,
  topic:c.topic,predicate:c.predicate,value:c.value,kind:c.kind,authority:c.authority,
  status:c.status,uncertainty:c.uncertainty,observedAt:c.observedAt,validUntil:c.validUntil,
  ...(c.source?.activity && {activity:c.source.activity.kind}),
  confirmedBy:c.confirmedBy.map(person=>role(person,uid)),visibility:c.visibility,
})

export function applicable(rows) {
  return rows.filter(c=>!rows.some(d=>d!==c && c.subject===d.subject && c.topic===d.topic
    && c.predicate===d.predicate && c.kind!=='temporary' && d.kind==='temporary'))
}

export async function readClaims(tx,s,root,now,{review=false,cursor,source}={}) {
  if (!root) return []
  let query = root.collection('aiClaims').orderBy('observedAt','desc').limit(48)
  if (cursor) {
    check(id(cursor))
    const after=await tx.get(claimRef(root,cursor))
    check(after.exists,'stale')
    query=query.startAfter(after)
  }
  // Check dependency metadata before fetching excerpts or values. Tombstones
  // and former generations cannot be used even if cleanup has not run.
  const refs = await tx.get(query.select('source','status','validUntil','voice','observedAt'))
  const meta=new Map(refs.docs.map(d=>[d.id,d]))
  if (!review && !source && refs.size===48) {
    // A long history must not push an explicit exclusion out of scope.
    const boundaries=await tx.get(root.collection('aiClaims').where('predicate','==','exclude')
      .select('source','status','validUntil','voice','observedAt').limit(49))
    check(boundaries.size<=48,'capacity')
    for (const row of boundaries.docs) meta.set(row.id,row)
  }
  const rows = [...meta.values()].filter(doc=>{
    const row=doc.data()
    return (row.status==='active' || (review && ['disputed','candidate'].includes(row.status)))
      && (!row.validUntil || row.validUntil>now) && (!source || !row.source || row.source.sequence<source.sequence)
      && (!row.voice || (s.records.every(r=>r.permissions.transcripts) && row.voice===fingerprint(stamp(s,'transcripts'))))
  })
  const turns = [...new Set(rows.map(d=>d.data().source?.turnId).filter(Boolean))]
  const current = new Map()
  if (turns.length) for (const doc of await tx.getAll(...turns.map(key=>s.room.collection('turns').doc(key)),{fieldMask:['authority']}))
    current.set(doc.id,doc.data()?.authority?.eventId)
  const eligible = rows.filter(doc=>{
    const src = doc.data().source
    if (src?.activity) return src.activity.epoch===activityEpoch(s,root)
    return !src || !src.turnId || current.get(src.turnId)===src.eventId
  })
  const claims = eligible.length ? (await tx.getAll(...eligible.map(d=>d.ref))).map(d=>d.data()) : []
  if (review && !source) return {claims,cursor:refs.size===48 ? refs.docs.at(-1).id : null}
  return claims
}

export async function learnContext(db,tx,s,event,now) {
  const root=partition(db,s)
  if (!root) return {priorKnowledge:[]}
  check(root.id===event.learningScope,'stale')
  const rows=await readClaims(tx,s,root,now,{source:event,review:true})
  // Only the learner may reconcile an earlier attributed hypothesis.
  // Ordinary projections continue to require active evidence.
  const prior=rows.filter(c=>c.status==='active' || (c.status==='candidate' && c.author===event.actor && c.subject===event.actor))
  return {priorKnowledge:prior.slice(0,12).map(c=>serialize(c,event.actor)),knowledgeRevision:await revision(tx,root)}
}

function retireClaim(tx,root,c,status,now) {
  // Retain a bounded suppression marker without the removed assertion.
  tx.set(claimRef(root,c.id),{id:c.id,status,version:c.version+1,source:c.source || null,
    observedAt:c.observedAt,purgeAt:new Date(now+30*day)})
  tx.delete(evidenceRef(root,c.visibility,c.evidenceId))
}

export async function persistProposals(db,tx,s,event,ctx,answer,now,policy) {
  validateProposals(answer,ctx)
  const root = partition(db,s)
  check(root && root.id===event.learningScope && ctx.knowledgeRevision===await revision(tx,root),'stale')
  const {claims:prior} = await readClaims(tx,s,root,now,{review:true})
  const writes=[]
  let opening
  for (const p of answer.proposals) {
    const key=fingerprint([root.id,event.eventId,p.topic])
    // Exact evidence can be consumed only once even after a deletion.
    if ((await tx.get(claimRef(root,key))).exists) continue
    const author=event.actor, subject=p.subject==='author'?author:event.contact
    const relevant=prior.filter(c=>c.subject===subject && c.topic===p.topic && c.predicate===p.predicate)
    const previous=relevant.find(c=>c.id===p.prior)
    if (p.prior) check(previous && previous.author===author && ['candidate','active'].includes(previous.status),'stale')
    const protectedClaim = relevant.some(c=>c.author===subject && c.authority==='owner-control' && c.status==='active')
    const tentative = (event.activity && p.uncertainty==='high') || ['hypothesis','report'].includes(p.kind) ||
      (p.kind==='observation' && domain(p.predicate)==='K01')
    const authority = p.kind==='report'?'other-report':tentative?'inference':
      ['statement','correction'].includes(p.kind)?'self-report':'contextual'
    const status = protectedClaim || p.kind==='contradiction' || tentative ? 'candidate':'active'
    const validUntil= p.kind==='temporary' || p.predicate==='circumstance' ? event.occurredAt+day :
      tentative || ['experience','openPoint'].includes(p.predicate) ? event.occurredAt+90*day : null
    const source={eventId:event.eventId,...(event.activity?{activity:event.activity}:{turnId:event.turnId}),revision:event.revision,sequence:event.sequence}
    const claim={id:key,version:1,subject,author,visibility:'shared',topic:p.topic,domain:domain(p.predicate),
      predicate:p.predicate,value:p.value,kind:p.kind,authority,uncertainty:p.uncertainty,
      confirmedBy:[],status,source,observedAt:event.occurredAt,recordedAt:now,validUntil,
      evidenceId:key,prior:p.prior,voice:event.voice?fingerprint(stamp(s,'transcripts')):null,
      ...(validUntil && {purgeAt:new Date(validUntil)})}
    // With automatic chat assessment, significance already owns the same source.
    // One revealed source can seed at most one contextual window.
    if (policy?.initiative && (event.activity || !s.records.every(r=>r.permissions.automatic)) &&
        status==='active' && !relevant.some(c=>c.status==='active' && c.value===p.value) &&
        (!opening || p.predicate==='circumstance')) opening=claim
    writes.push(()=>{
      if (previous && !protectedClaim) {
        if (p.kind==='correction') retireClaim(tx,root,previous,'superseded',now)
        else tx.update(claimRef(root,previous.id),{status:'disputed',version:previous.version+1})
      }
      tx.create(evidenceRef(root,'shared',key),{...source,author,access:root.id,at:event.occurredAt,
        provenance:ctx.provenance,observedAt:now,...(validUntil && {purgeAt:new Date(validUntil)})})
      tx.create(claimRef(root,key),claim)
    })
  }
  if (writes.length) {
    for (const write of writes) write()
    change(tx,root)
    if (opening) discovery(db,tx,s,opening,now)
    if (event.activity) notifyChange(db,tx,s,'shared')
  }
  return writes.length
}

// Public operations derive audience, speaker and subject from authenticated
// membership and the stored claim. No API accepts model proposals.
export async function manage(db,uid,input,now,policy) {
  check(only(input,['version','generation','controlRevision','contactUid','visibility','action','claimId',
    'expected','topic','predicate','value','until','cursor','operationId']))
  const {visibility,action,claimId,expected,value,until,operationId} = input
  check(['private','shared'].includes(visibility))
  return db.runTransaction(async tx=>{
    const s=await relationship(db,tx,uid,input.contactUid)
    permit(s,visibility==='private'?'learning':'sharedLearning',input)
    const root=partition(db,s,visibility)
    check(root,'permission-denied')
    if (action==='review') {
      const {claims:rows,cursor}=await readClaims(tx,s,root,now,{review:true,cursor:input.cursor})
      return {cursor,claims:rows.map(c=>serialize(c,uid)),revision:await revision(tx,root)}
    }
    check(['declare','correct','confirm','contest','delete','withdraw'].includes(action) && id(operationId))
    const key=fingerprint([root.id,uid,operationId])
    const receipt=root.collection('aiEffects').doc(key)
    const digest=fingerprint(input)
    const stored=(await tx.get(receipt)).data()
    if (stored) {
      check(stored.digest===digest,'stale')
      return {ok:true}
    }
    let old, opening
    if (action!=='declare') {
      check(id(claimId))
      old=(await tx.get(claimRef(root,claimId))).data()
      check(old && old.version===expected && ['active','candidate','disputed'].includes(old.status)
        && (!old.validUntil || old.validUntil>now),'stale')
      check(old.subject===uid || old.author===uid || (action==='confirm' && old.domain==='K02'),'permission-denied')
      if (old.voice) check(s.records.every(r=>r.permissions.transcripts) &&
        old.voice===fingerprint(stamp(s,'transcripts')),'stale')
      if (old.source?.activity) check(old.source.activity.epoch===activityEpoch(s,root),'stale')
      if (old.source?.turnId) {
        const [turn]=await tx.getAll(s.room.collection('turns').doc(old.source.turnId),{fieldMask:['authority']})
        check(turn.data()?.authority?.eventId===old.source.eventId,'stale')
      }
    }
    if (['declare','correct'].includes(action)) {
      check(!old || old.subject===uid,'permission-denied')
      const topic=old?.topic || input.topic, predicate=old?.predicate || input.predicate
      check(topicId(topic) && (predicates.includes(predicate) || predicate==='exclude') && text(value,220))
      check(until==null || (Number.isSafeInteger(until) && until>now && until<=now+365*day))
      if (old) retireClaim(tx,root,old,'superseded',now)
      const ttl=until ? {purgeAt:new Date(until)} : {}
      tx.create(evidenceRef(root,visibility,key),{author:uid,at:now,provenance:action,access:root.id,...ttl})
      opening={id:key,version:1,subject:uid,author:uid,confirmedBy:[uid],visibility,
        domain:visibility==='private'?'K08':domain(predicate),topic,predicate,value:value.trim(),
        kind:until?'temporary':'statement',authority:'owner-control',uncertainty:'low',status:'active',
        observedAt:now,recordedAt:now,validUntil:until || null,evidenceId:key,prior:old?.id || null,...ttl}
      tx.create(claimRef(root,key),opening)
    } else if (action==='confirm') {
      check(old.status!=='disputed' && !old.confirmedBy.includes(uid) &&
        (old.subject===uid || old.domain==='K02' && old.confirmedBy.includes(old.author)),'permission-denied')
      const confirmed={confirmedBy:[...old.confirmedBy,uid],status:'active',version:old.version+1}
      if (old.status==='candidate') opening={...old,...confirmed}
      tx.update(claimRef(root,old.id),confirmed)
    } else if (action==='contest') {
      tx.update(claimRef(root,old.id),{status:'disputed',version:old.version+1})
    } else retireClaim(tx,root,old,action==='withdraw'?'withdrawn':'deleted',now)
    change(tx,root)
    if (policy?.initiative && opening) discovery(db,tx,s,opening,now)
    notifyChange(db,tx,s,visibility)
    tx.create(receipt,{digest,purgeAt:new Date(now+30*day)})
    return {ok:true}
  })
}

export const projectClaim = serialize
