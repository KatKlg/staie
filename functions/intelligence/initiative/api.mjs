import { check, fingerprint, id, only, reason, text } from '../contracts.mjs'
import { projection, relationship, stamp } from '../auth/access.mjs'
import { clock, day } from '../knowledge/scope.mjs'
import { available, respond, notice } from './delivery.mjs'
import { list, mutate } from './plans.mjs'
import { grant, listening, schedule, space } from './state.mjs'

async function review(db,tx,s,uid,now) {
  const view=projection(s,s.index)
  if (!listening(s) || !view.effective.receiveInitiative || !view.effective.automatic || space(s)) return []
  const track=(await tx.get(schedule(db,s))).data()
  if (track?.assessedGrant!==grant(s) || Object.values(track.distance||{}).some(Boolean)) return []
  const eligible=(track.intents||[]).filter(i=>i.owner===uid && i.at+30*day>now &&
    i.source.sequence>stamp(s,'automatic').watermark &&
    (!i.source.voice || view.effective.transcripts && i.source.voice===fingerprint(stamp(s,'transcripts'))))
  if (!eligible.length) return []
  const docs=await tx.getAll(...eligible.map(i=>s.room.collection('turns').doc(i.source.turnId)),{fieldMask:['authority']})
  return eligible.flatMap((item,i)=>docs[i].data()?.authority?.eventId===item.source.eventId?
    [{kind:item.kind,expression:item.expression,zone:item.zone,turnId:item.source.turnId,at:item.at}]:[])
}

export async function initiative(db,policy,uid,input) {
  check(policy.initiative,'unavailable')
  const now=clock(policy)
  const {contactUid,action,reference,token,generation}=input
  const fields=['version','generation','contactUid','action']
  if (action==='open') {
    check(only(input,['version','action','reference','token']) && text(token,4096))
    return notice(db,policy,uid,reference,token)
  }
  if (['reveal','presented','declinedOffer','deferred','accepted'].includes(action)) {
    check(only(input,[...fields,'reference','instance']) && id(reference))
    const s=await db.runTransaction(tx=>relationship(db,tx,uid,contactUid))
    check(s.current && s.state.generation===generation,'stale')
    return respond(db,policy,uid,s,{...input,action:action==='declinedOffer'?'declined':action},now)
  }
  if (!['list','device'].includes(action)) return mutate(db,policy,uid,input,now)
  check(only(input,action==='device'?[...fields,'token']:fields))
  return db.runTransaction(async tx=>{
    const s=await relationship(db,tx,uid,contactUid)
    const v=projection(s,s.index), mine=s.records[s.index]
    check(s.current && v.generation===generation && v.initiative,'stale')
    if (action==='device') {
      check(v.effective.notifications && (token===null || text(token,4096)),'permission-denied')
      if (token) {
        const push=(await tx.get(db.doc('users/'+uid+'/meta/push'))).data()
        check(push?.tokens?.includes(token),'permission-denied')
      }
      tx.update(s.grants[s.index],{notifyDevice:token?{key:fingerprint(token),until:now+30*day}:null})
      return {ok:true}
    }
    const plans=await list(db,tx,s,uid,now)
    const intents=policy.enabled ? await review(db,tx,s,uid,now) : []
    let offer=null
    try {
      const current=await available(db,tx,policy,uid,s,now)
      if (current) {
        const {reference,until,personal}=current.offer
        offer={reference,until,personal}
      }
    }
    catch (error) { if (!['permission-denied','stale'].includes(reason(error))) throw error }
    return {plans,offer,intents,settings:mine.timing||null,view:v}
  })
}
