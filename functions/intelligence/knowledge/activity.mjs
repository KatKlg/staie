// Immutable, single-author evidence. Never re-read a whole play document or archive.
import { check, fingerprint } from '../contracts.mjs'
import { stamp } from '../auth/access.mjs'
import { day, partition } from './scope.mjs'

export function activityEpoch(s,root) {
  return root && s.records.every(r=>r.permissions.activities)
    ? fingerprint([root.id,stamp(s,'activities')]) : null
}
export const contributionRef=(root,id)=>root.collection('aiContributions').doc(id)

export function activityWriter(db,tx,s,policy,operationId,now) {
  const root=policy.enabled && policy.knowledge && partition(db,s)
  const epoch=activityEpoch(s,root)
  const generation=s.state.generation
  const writer=s.members[s.index]
  return {epoch,add(kind,activityId,actor,answer,frame='',slot=0) {
    if (!epoch || !answer?.text || !s.members.includes(actor)) return
    const eventId=fingerprint([generation,writer,operationId,actor,kind,slot])
    const event={type:'create',eventId,actor,contact:s.members.find(id=>id!==actor),
      generation,learningScope:root.id,activity:{id:fingerprint([generation,kind,activityId]),kind,epoch,slot},
      sequence:s.state.sequence,revision:1,occurredAt:Date.parse(answer.createdAt),revealedAt:now}
    tx.create(contributionRef(root,eventId),{text:answer.text,frame:frame.slice(0,800),purgeAt:new Date(now+day)})
    tx.create(db.doc('aiWork/'+fingerprint(['learn',eventId])),{version:1,lane:'learning',eventId,
      contribution:event,status:'ready',attempts:0,nextEligibleAt:now,expiresAt:now+day,purgeAt:new Date(now+30*day)})
    return eventId
  }}
}

export function requireContribution(db,s,event) {
  const root=partition(db,s)
  check(root && s.current && root.id===event.learningScope && event.actor===s.members[s.index]
    && event.activity.epoch===activityEpoch(s,root),'permission-denied')
  return contributionRef(root,event.eventId)
}
