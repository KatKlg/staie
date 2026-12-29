// MARK: - Private delivery
// Opaque signals wake just the intended account. No text, verdict, exposure
// or indication of the other viewer's experience goes through a room record.
import { randomUUID } from 'node:crypto'
import { check, fingerprint, id, only } from '../contracts.mjs'
import { permit, relationship } from '../auth/access.mjs'
import { candidate } from './assessment.mjs'
import { riskStamp } from './context.mjs'

const slot = (db,gen,uid,thread) => db.doc('aiSupport/'+fingerprint([gen,uid,thread]))
const signal = (db,uid,peer,thread) => db.doc(`aiSignals/${uid}/links/${peer}/riskSignals/${thread}`)
const head = (db,gen,thread) => db.doc('aiHeads/'+fingerprint([gen,thread]))
const windowMs = 30000
const regroupMs = 15000
const audience = (event,role) => role === 'author' ? [event.actor,event.contact] : [event.contact,event.actor]

// This is only an invalidation fence. Sending never waits for a decision.
export function advanceHead(db,tx,scope,threadId,eventId,now) {
  const {generation} = scope.state
  tx.set(head(db,generation,threadId),{eventId,purgeAt:new Date(now+windowMs)})
  for (const [i,uid] of scope.members.entries()) {
    tx.delete(signal(db,uid,scope.members[1-i],threadId))
    // Suspend display until the new evidence is assessed. Keep the candidate.
  }
}

export async function arbitrate(db,tx,scope,event,result,now) {
  const {generation,threadId,eventId} = event
  const roles = ['author','recipient']
  const headRef = head(db,generation,threadId)
  const [latest,...records] = await tx.getAll(headRef,
    ...roles.map(role=>db.doc('aiAttention/'+fingerprint([generation,audience(event,role)[0],threadId]))),
    ...roles.map(role=>slot(db,generation,audience(event,role)[0],threadId)))
  const current = latest.data()?.eventId === eventId
  const stamp = riskStamp(scope)
  // The head owns the review of intervening evidence. This works in either
  // completion order without relabeling the earlier assessment as quiet.
  const reviews = current ? (result.continuity || []).map(({id,revision,status})=>({id,revision,status}))
    : latest.data()?.stamp === stamp ? latest.data().reviews || [] : []
  const limited = current ? ['space','withdrawn'].includes(result.boundary) : latest.data()?.limited
  if (current) tx.update(headRef,{reviews,stamp,limited})
  const relevance = item=>item.eventId===latest.data()?.eventId ? 'current'
    : reviews.find(row=>row.id===item.turnId && row.revision===item.revision)?.status || 'deferred'
  const decisions = {}
  for (const [index,role] of roles.entries()) {
    const [uid,peer] = audience(event,role)
    const previous = records[2+index].data()
    const prior = records[index].data()
    const ref = slot(db,generation,uid,threadId)
    const pointer = signal(db,uid,peer,threadId)
    const valid = previous && previous.expiresAt>now && previous.stamp===stamp
    const state = valid && relevance(previous)
    const eligible = state==='current' || state==='unresolved'
    const fresh = relevance(event)
    const cue = candidate(result,role)
    const rank = item=>item.urgency==='now' ? 2 : 1
    let selected = valid && state!=='resolved' ? previous : null
    if (!cue) decisions[role] = result.support.some(s=>s.audience===role) ? 'suppressed' : 'quiet'
    else if (fresh==='resolved' || fresh==='uncertain') decisions[role]=fresh
    else if (prior && now-prior.at < regroupMs && !(cue.urgency === 'now' && prior.urgency !== 'now')) {
      decisions[role] = 'grouped'
    } else if (selected && (eligible || fresh==='deferred') &&
        (rank(selected.cue)>rank(cue) || (rank(selected.cue)===rank(cue) && selected.sequence>event.sequence))) {
      decisions[role] = 'grouped'
    } else {
      const expiresAt = event.occurredAt+windowMs
      selected = {token:randomUUID(),expiresAt,purgeAt:new Date(expiresAt),owner:uid,eventId,
        turnId:event.turnId,revision:event.revision,sequence:event.sequence,stamp,cue,state:'offered',role}
      decisions[role] = fresh==='deferred' ? 'deferred' : 'offered'
    }
    if (!selected) {
      if (previous) { tx.delete(ref); tx.delete(pointer) }
      continue
    }
    const reviewed = relevance(selected)
    if (reviewed==='current' || reviewed==='unresolved') {
      // A later withdrawal takes precedence over any older suggestion to engage.
      if (limited && reviewed==='unresolved' && selected.cue.kind!=='safety')
        selected.cue = {kind:selected.role==='author'?'pause':'distance',urgency:selected.cue.urgency}
      selected.checkedThrough = latest.data().eventId
      const {token,expiresAt,purgeAt} = selected
      tx.set(pointer,{token,expiresAt,purgeAt})
    }
    tx.set(ref,selected)
  }
  tx.set(db.doc('aiDecisions/'+eventId),{decisions,at:now,purgeAt:new Date(now+86400000)})
  return decisions
}

// Separate claim, visible cue, actual opening and dismissal. A short claim
// can be recovered after a crash. A confirmed presentation is never replayed.
export async function privateSupport(db,uid,input,now) {
  check(only(input,['version','generation','controlRevision','contactUid','threadId','action','token','instance']))
  const {contactUid,threadId,generation,action,token,instance} = input
  check([threadId,instance,token].every(id) && ['claim','presented','open','dismiss'].includes(action))
  return db.runTransaction(async tx => {
    const scope = await relationship(db,tx,uid,contactUid)
    permit(scope,'risk',input)
    const ref = slot(db,generation,uid,threadId)
    const [record,latest] = (await tx.getAll(ref,head(db,generation,threadId))).map(d=>d.data())
    check(record?.owner === uid && record.token === token && record.expiresAt > now
      && record.stamp === riskStamp(scope) && latest?.eventId && latest.eventId === record.checkedThrough,'stale')
    const [turn] = await tx.getAll(scope.room.collection('turns').doc(record.turnId),{fieldMask:['authority','threadId']})
    check(turn.data()?.authority?.eventId===record.eventId && turn.data().threadId===threadId,'stale')
    if (action === 'claim') {
      if (record.state !== 'offered' && record.instance===instance)
        return {duration:record.expiresAt-now,urgency:record.cue.urgency,resume:true}
      if (record.state !== 'offered' || (record.instance && record.instance !== instance && record.until > now)) return null
      tx.update(ref,{instance,until:now+4000})
      return {duration:record.expiresAt-now,urgency:record.cue.urgency}
    }
    check(instance === record.instance,'permission-denied')
    const outcome = db.doc('aiOutcomes/'+fingerprint([token,uid]))
    if (action === 'presented') {
      check(record.state === 'offered' && record.until > now,'stale')
      tx.update(ref,{state:'presented'})
      tx.set(outcome,{presentedAt:now,purgeAt:new Date(now+86400000)})
      tx.set(db.doc('aiAttention/'+fingerprint([generation,uid,threadId])),
        {at:now,urgency:record.cue.urgency,purgeAt:new Date(now+regroupMs)})
    } else {
      check(['presented','opened'].includes(record.state),'stale')
      if (action === 'open') {
        if (record.state !== 'opened') {
          tx.update(ref,{state:'opened'})
          tx.update(outcome,{openedAt:now})
        }
        return {cue:record.cue,duration:record.expiresAt-now}
      }
      tx.delete(ref)
      tx.delete(signal(db,uid,contactUid,threadId))
      tx.update(outcome,{dismissedAt:now})
    }
    return {ok:true}
  })
}
