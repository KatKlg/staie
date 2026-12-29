// MARK: - Viewer attention and actual presentation
// No suggestion text goes to Firestore. Visibility of the skill cue is
// distinct from the user actually seeing a premise in the open panel.
import { randomUUID } from 'node:crypto'
import { check, fingerprint, id, only } from '../contracts.mjs'
import { reserve, recordEffect, select } from '../knowledge/ledger.mjs'
import { clock } from '../knowledge/scope.mjs'
import { permit, projection, relationship } from '../auth/access.mjs'

const foreground=(db,uid,generation)=>db.doc('aiForeground/'+fingerprint([generation,uid]))
const pulse=(db,uid,peer,thread)=>db.doc(`aiSignals/${uid}/links/${peer}/riskSignals/${thread}`)
const priority=async(tx,db,actor,input,now,enabled)=>{
  if (!enabled || !input.threadId) return false
  const cue=(await tx.get(pulse(db,actor,input.contactUid,input.threadId))).data()
  return cue?.expiresAt>now
}
const basis=(input,automatic,policy)=>({
  feature:'orb',visibility:'private',contactUid:input.contactUid,generation:input.generation,
  automatic,explicit:!automatic,controlRevision:input.controlRevision,learning:policy.knowledge===true,
})

// Claim a short evaluation lease before the provider call. Two devices
// observing the same revision should not race two generations. A newer
// revision may supersede pending work. A presentation has its own lifetime.
export async function admit(db,policy,actor,input,ctx,now) {
  const ref=foreground(db,actor,input.generation)
  const decision=randomUUID()
  const admitted=await db.runTransaction(async tx=>{
    const scope=await relationship(db,tx,actor,input.contactUid)
    const view=permit(scope,'automatic',input)
    check(scope.state.sequence===ctx.sequenceAtRead,'stale')
    const row=(await tx.get(ref)).data()
    if (row?.until>now && row.revision===input.controlRevision &&
      (!row.pending || row.sequence===ctx.sequenceAtRead)) return false
    if (await priority(tx,db,actor,input,now,policy.immediate && view.effective.risk)) return false
    if (!ctx.draft) {
      const until=now+10000
      tx.set(ref,{pending:decision,revision:input.controlRevision,sequence:ctx.sequenceAtRead,until,purgeAt:new Date(until)})
    }
    return true
  })
  if (!admitted) return null
  if (ctx.draft) return {decision}
  return {decision,release:()=>db.runTransaction(async tx=>{
    if ((await tx.get(ref)).data()?.pending===decision) tx.delete(ref)
  })}
}

export async function choose(db,policy,actor,input,ctx,proposals,automatic,decision=randomUUID()) {
  const now=clock(policy)
  const candidates=proposals.map(p=>p.candidate)
  // Draft help lasts only in the current client revision. No reservation,
  // draft hash, outcome, premise or reaction to a draft is ever persisted.
  if (ctx.draft) {
    const claims=['K01','K02','K03','K04','K08'].flatMap(k=>ctx.knowledge?.[k]||[])
    const choice=select(candidates,claims,[],now,{requested:!automatic,excluded:ctx.knowledge?.excluded})
    return proposals.find(p=>p.candidate.id===choice?.id)
  }
  const base=basis(input,automatic,policy)
  const ref=foreground(db,actor,input.generation)
  const guard=async(tx,s,versions)=>{
    check(s.state.sequence===ctx.sequenceAtRead && fingerprint(versions)===fingerprint(ctx.knowledge?.versions || []),'stale')
    if (automatic) {
      const row=(await tx.get(ref)).data()
      if (row?.pending!==decision || row.until<=now ||
        await priority(tx,db,actor,input,now,policy.immediate && projection(s,s.index).effective.risk))
        return {blocked:true}
    }
    const binding={automatic,sequence:s.state.sequence,threadId:input.threadId ?? null}
    return {binding,claim:(reservationId,until)=>{
      if (automatic) tx.set(ref,{reservationId,revision:input.controlRevision,until,purgeAt:new Date(until)})
    }}
  }
  const reservation=await reserve(db,actor,{...base,guard,requested:!automatic,decision},candidates,now)
  if (!reservation) return
  const {reservationId,ideaId}=reservation
  const selected=proposals.find(p=>p.candidate.id===ideaId)
  return {...selected,delivery:{reservationId,automatic,duration:180000}}
}

export async function effect(db,policy,actor,input) {
  check(only(input,['version','generation','controlRevision','contactUid','reservationId','automatic','stage']))
  const {automatic,reservationId,stage}=input
  check(typeof automatic==='boolean' && id(input.generation) && id(input.controlRevision) &&
    ['cue','presented','opened','declined','accepted','cancelled'].includes(stage))
  const now=clock(policy)
  const validate=async(tx,s,row)=>{
    const b=row.binding
    check(b && b.automatic===automatic && (b.sequence===s.state.sequence || stage==='cancelled'),'stale')
    if (!automatic) return
    const ref=foreground(db,actor,input.generation)
    const current=(await tx.get(ref)).data()
    check(current?.reservationId===reservationId,'stale')
    if (stage!=='cancelled') check(!await priority(tx,db,actor,{...input,threadId:b.threadId},now,
      policy.immediate && projection(s,s.index).effective.risk),'stale')
    if (['declined','accepted','cancelled'].includes(stage)) return ()=>{
      if (stage==='cancelled' && row.stage==='prepared') tx.delete(ref)
      else {
        const until=Math.min(row.expiresAt,now+90000)
        tx.update(ref,{until,purgeAt:new Date(until)})
      }
    }
  }
  const changed=await recordEffect(db,actor,{...basis(input,automatic,policy),validate},
    reservationId,stage==='cue'?'dispatched':stage,now)
  return {changed}
}
