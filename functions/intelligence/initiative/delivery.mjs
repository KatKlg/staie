import { projection } from '../auth/access.mjs'
import { check, fingerprint, id, reason } from '../contracts.mjs'
import { clock, day } from '../knowledge/scope.mjs'
import { reserve, recordEffect } from '../knowledge/ledger.mjs'
import { attention, foreground, inbox, queue, wake, workRef } from './state.mjs'
import { binding, context, inspect } from './context.mjs'

const basis=(w,policy)=>({contactUid:w.contact,generation:w.generation,feature:'initiative',visibility:'private',
  learning:!!policy.knowledge,decision:w.id,until:w.expiresAt})
const ttl=until=>({until,purgeAt:new Date(until)})
const pointer=(db,s)=>inbox(db,s)

export async function publish(db,policy,work,identity,items) {
  const now=clock(policy)
  async function guard(tx) {
    const state=await inspect(db,tx,policy,work,clock(policy))
    const {w,s,personal,view}=state
    check(!state.defer,'capacity')
    const ref=pointer(db,s)
    const [priorMeta]=await tx.getAll(ref,{fieldMask:['id','until','personal']})
    const previous=priorMeta.data()
    if (previous?.until>now && (!personal || previous.personal)) {
      try {
        check(!await available(db,tx,policy,w.owner,s,now),'capacity')
      } catch (error) {
        if (!['stale','permission-denied'].includes(reason(error))) throw error
      }
    }
    if (!personal) check(binding(state,await context(db,tx,policy,state))===identity,'stale')
    return {binding:{work:w.id},claim:(ticket,until,idea)=>{
      const reference=fingerprint([w.id,w.owner,w.generation])
      const chosen=items.find(i=>i.meta.id===idea)
      tx.set(ref,{id:w.id,reference,ticket,identity,personal,card:chosen?.card||null,...ttl(until)})
      tx.update(workRef(db,w.id),{status:'offered',lease:null,reference,ticket,offeredAt:now})
      // An interruption consumes a short aggregate slot, never a relationship score.
      tx.set(attention(db,w.owner),ttl(now+(personal?120000:30*60000)))
      if (!personal) tx.set(foreground(db,s),{work:w.id,revision:view.scopeRevision,...ttl(Math.min(until,now+180000))})
      tx.set(db.doc('aiDeliveries/'+reference),{owner:w.owner,contactUid:w.contact,generation:w.generation,
        id:w.id,reference,expiresAt:until,purgeAt:new Date(until)})
      wake(db,tx,s,w.owner)
    }}
  }
  if (work.kind==='reminder') {
    await db.runTransaction(async tx=>(await guard(tx)).claim(null,work.expiresAt))
    return true
  }
  return !!await reserve(db,work.owner,{...basis(work,policy),guard},items.map(i=>i.meta),now)
}

export async function available(db,tx,policy,uid,s,now) {
  const ref=pointer(db,s)
  const [meta]=await tx.getAll(ref,{fieldMask:['id','until','reference','identity']})
  const header=meta.data()
  if (!header || header.until<=now) return
  const state=await inspect(db,tx,policy,header,now,true)
  const {w,p,personal}=state
  check(w.owner===uid && w.generation===s.state.generation && w.reference===header.reference && !state.defer,'stale')
  if (!personal) check(binding(state,await context(db,tx,policy,state))===header.identity,'stale')
  const row=(await tx.get(ref)).data()
  return {row,state,offer:{reference:row.reference,until:row.until,personal,
    ...(personal?{idea:p.terms,planId:p.id}:row.card)}}
}

export async function respond(db,policy,uid,s,input,now) {
  const {reference,instance,action}=input
  if (action==='reveal') return db.runTransaction(async tx=>{
    const current=await available(db,tx,policy,uid,s,clock(policy))
    check(id(instance) && current?.row.reference===reference,'stale')
    const {row}=current
    check(!row.instance || row.instance===instance || row.leaseUntil<=now,'stale')
    tx.update(pointer(db,s),{instance,leaseUntil:now+60000})
    return current.offer
  })
  check(id(reference) && id(instance) && ['presented','declined','deferred','accepted'].includes(action))
  const snapshot=await db.runTransaction(tx=>available(db,tx,policy,uid,s,now))
  check(snapshot?.row.reference===reference,'stale')
  const {row,state:{w,personal}}=snapshot
  const until=now+3600000
  const validate=async tx=>{
    const current=await available(db,tx,policy,uid,s,clock(policy))
    check(current?.row.reference===reference,'stale')
    const {row,state}=current
    const ref=pointer(db,s)
    if (action==='presented') {
      check(row.instance===instance,'stale')
      return ()=>tx.update(ref,{instance,presentedAt:row.presentedAt||now})
    }
    check(row.instance===instance,'stale')
    return ()=>{
      tx.delete(ref)
      tx.update(workRef(db,w.id),{status:action,finishedAt:now})
      if (action==='deferred' && until<w.expiresAt) {
        const next=queue(db,tx,state.s,{...w,window:null,key:[w.id,'defer'],due:until,expires:w.expiresAt,plan:state.p})
        if (state.p) tx.update(db.doc('aiCommitments/'+state.p.id),{work:next})
      }
      if (!personal) tx.set(foreground(db,s),{revision:state.view.scopeRevision,...ttl(now+90000)})
      wake(db,tx,s,uid)
    }
  }
  if (personal || (action==='presented' && row.presentedAt)) await db.runTransaction(async tx=>(await validate(tx))())
  else await recordEffect(db,uid,{...basis(w,policy),validate},row.ticket,action,now,{until})
  return {ok:true}
}

// Push contains an opaque reference only. Revalidate the authenticated device,
// the latest registration and the underlying work both on dispatch and on tap.
export async function notice(db,policy,uid,reference,token,send) {
  check(id(reference))
  const result=await db.runTransaction(async tx=>{
    const now=clock(policy)
    const ref=db.doc('aiDeliveries/'+reference)
    const d=(await tx.get(ref)).data()
    check(d?.expiresAt>now && (!uid || d.owner===uid),'stale')
    const state=await inspect(db,tx,policy,d,now,true)
    const {s}=state
    const index=s.members.indexOf(d.owner)
    check(index>=0,'stale')
    const view=projection(s,index)
    const mine=s.records[index]
    const device=mine.notifyDevice
    check(view.effective.notifications && device && device.until>now && !state.defer,'permission-denied')
    const registration=(await tx.get(db.doc('users/'+d.owner+'/meta/push'))).data()
    const active=registration?.tokens?.find(t=>fingerprint(t)===device.key)
    check(active && (send || token===active && d.device===device.key),'permission-denied')
    let presented=false
    if (d.play) {
      const {offeredPlay}=await import('../experiences/engine/offers.mjs')
      check(await offeredPlay(db,tx,policy,d.generation,now,d.play),'stale')
    } else {
      const current=await available(db,tx,policy,d.owner,s,now)
      check(current?.row.reference===reference,'stale')
      presented=current.row.presentedAt
    }
    if (!send) return {contactUid:d.contactUid,reference,...(d.play && {play:d.play})}
    check(!d.attemptedAt && !presented && mine.changedAt.notifications<=now,'stale')
    tx.update(ref,{attemptedAt:now,device:device.key,transport:'ambiguous'})
    return {token:active,seconds:Math.min(300,Math.floor((d.expiresAt-now)/1000)),
      data:{kind:'initiative',recipientUid:d.owner,reference,title:'Staie',body:d.play?'A shared experience is ready.':'You have a private Staie update.'}}
  })
  if (!send) return result
  if (result.seconds>0) {
    await send(result)
    await db.doc('aiDeliveries/'+reference).update({transport:'dispatched'})
  }
}
