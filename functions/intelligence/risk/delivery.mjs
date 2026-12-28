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
    tx.delete(slot(db,generation,uid,threadId))
  }
}

export async function arbitrate(db,tx,scope,event,result,now) {
  const {generation,threadId,eventId} = event
  const roles = ['author','recipient']
  const [latest,...pacing] = await tx.getAll(head(db,generation,threadId),
    ...roles.map(role=>db.doc('aiAttention/'+fingerprint([generation,audience(event,role)[0],threadId]))))
  const decisions = {}
  for (const [index,role] of roles.entries()) {
    const [uid,peer] = audience(event,role)
    const cue = candidate(result,role)
    const prior = pacing[index].data()
    if (latest.data()?.eventId !== eventId) decisions[role] = 'superseded'
    else if (!cue) decisions[role] = result.support.some(s=>s.audience===role) ? 'suppressed' : 'quiet'
    else if (prior && now-prior.at < regroupMs && !(cue.urgency === 'now' && prior.urgency !== 'now')) {
      decisions[role] = 'grouped'
    } else {
      const token = randomUUID()
      const expiresAt = event.occurredAt+windowMs
      const record = {token,expiresAt,purgeAt:new Date(expiresAt)}
      tx.set(slot(db,generation,uid,threadId),{...record,owner:uid,eventId,stamp:riskStamp(scope),cue,state:'offered'})
      tx.set(signal(db,uid,peer,threadId),record)
      decisions[role] = 'offered'
    }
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
      && record.stamp === riskStamp(scope) && latest?.eventId === record.eventId,'stale')
    if (action === 'claim') {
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
