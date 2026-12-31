// MARK: - Callable boundary for player intent. Generic clients cannot submit definitions.
import { check, id, only } from '../../contracts.mjs'
import { partition } from '../../knowledge/scope.mjs'
import { activityWriter } from '../../knowledge/activity.mjs'
import { recordEffect } from '../../knowledge/ledger.mjs'
import { creative } from '../../initiative/state.mjs'
import { scope, aiEpoch, validSources, session, readSession, publish } from './store.mjs'
import { scheduleHost } from './hosting.mjs'
import { start, reduce, cardAt } from './play.mjs'
import { row } from './types.mjs'
import { customize } from './compile.mjs'
import { designOrAssist } from './intelligence.mjs'
import { files, upload, download, attach, discardSealed } from './media.mjs'
import { finish, remove } from './records.mjs'
import { resources, assetCommand } from './generation.mjs'
import { history, preserve } from './history.mjs'
import { offeredPlay } from './offers.mjs'
import { playCard } from './cards.mjs'
import { schedule } from './schedule.mjs'

async function page(tx,a,p,section='collection') {
  check(only(p,['cursor']))
  let query=a.root.collection(section).orderBy('at','desc')
  if (p.cursor) {
    const after=await tx.get(a.ref(section,p.cursor))
    check(after.exists,'stale')
    query=query.startAfter(after)
  }
  const {docs}=await tx.get(query.limit(21))
  const items=docs.slice(0,20).map(d=>d.data())
  const allowed=await validSources(tx,a,items)
  return {items:items.filter(allowed).map(({lineage,...summary})=>summary),cursor:docs.length>20?docs[19].id:null}
}

async function visible(db,uid,input,policy,now) {
  const p=input.payload
  row(p,'key')
  const entry=await db.runTransaction(async tx=>{
    const a=await scope(db,tx,uid,input,policy)
    return session(tx,a,p.key)
  })
  if (!entry.reservationId || entry.expiresAt<=now) return {changed:false}
  const changed=await recordEffect(db,uid,{contactUid:input.contactUid,generation:input.generation,feature:'game',
    visibility:'shared',sharedRound:true,learning:!!policy.knowledge,explicit:entry.origin!=='offer',
    validate:(_,s,record)=>check(record.decision===p.key && entry.epoch===aiEpoch(s),'stale')
  },entry.reservationId,'presented',now)
  return {changed}
}

async function mutate(db,tx,a,input,policy,now) {
  const {action,payload:p}=input
  if (action==='history') return history(db,tx,a,p)
  if (action==='preserve') {
    const [play,ledger]=await tx.getAll(...['play','exchange'].map(k=>a.s.room.collection('meta').doc(k)))
    return {more:(await preserve(db,tx,a.s,play.data()||{},ledger.data()||{},true))()}
  }
  if (action==='record') {
    row(p,'key')
    const entry=(await tx.get(a.ref('completed',p.key))).data()
    check(entry?.detail,'stale')
    return entry
  }
  if (action==='offer') return {offer:await offeredPlay(db,tx,policy,a.root.id,now)}
  if (action==='list') return page(tx,a,p)
  if (action==='get') {
    row(p,'key')
    const entry=await session(tx,a,p.key)
    const view=await readSession(tx,a,p.key,now,entry)
    const assets=await resources(tx,a,entry,policy)
    return {...view,assets,generationAvailable:assets.some(r=>r.available)}
  }
  if (action==='media') return download(tx,a,p)
  if (a.prior) return a.prior
  if (action==='card') return playCard(tx,a,p,now)
  if (action==='upload') return upload(tx,a,p,now)
  check(id(p?.key))
  const entry=await session(tx,a,p.key,action==='remove'||action==='forgetCreation')
  const {bundle,state,ref}=entry
  if (['requestAsset','cancelAsset','fetchAsset'].includes(action)) return assetCommand(db,tx,a,input,entry,policy,now)
  if (action==='customize') {
    row(p,'key values','style')
    check(['ready','complete'].includes(state.status) && !entry.exchangeId && !(entry.from && p.style),'stale')
    const result=customize(bundle,p.values,p.style,state)
    return publish(tx,a,result,start(result,a.key,now),now,{origin:'custom',from:entry.from||null,fromVersion:entry.fromVersion||null,lineage:entry.lineage||{},epoch:entry.epoch||null})
  }
  check(p.expected===state.revision,'stale')
  if (action==='remove') {
    row(p,'key expected contribution')
    return remove(tx,a,entry,p.contribution)
  }
  if (action==='forgetCreation') {
    row(p,'key expected')
    check(state.status==='complete')
    tx.delete(a.ref('creations',p.key))
    a.signal()
    return a.commit({key:p.key})
  }
  if (entry.exchangeId) check(!entry.exchangePaused && ['start','submit'].includes(action),'stale')
  const writer=activityWriter(db,tx,a.s,policy,input.operationId,now)
  const opened=action==='start'
  const {key,assisted,...rest}=p
  if (assisted!==undefined) check(action==='submit' && assisted===true)
  const assets=await files(tx,a,state,bundle,{action,...rest})
  let next
  if (opened) {
    row(p,'key expected')
    check(state.status==='ready','stale')
    const items=await resources(tx,a,entry)
    check(!items.some(r=>r.required && r.status!=='ready'),'unavailable')
    next=start(bundle,key,now)
    next.revision=state.revision+1
  } else {
    check(['submit','withdraw','pause','resume'].includes(action) && !Object.hasOwn(rest,'action'))
    next=reduce(state,bundle,a.player,{action,...rest},now,{assets,epoch:aiEpoch(a.s),learning:writer.epoch,assisted})
  }

  const ended=next.status==='complete'
  const root=policy.knowledge && partition(db,a.s)
  const exposure=root && entry.reservationId && entry.epoch===aiEpoch(a.s) && root.collection('aiExposures').doc(entry.reservationId)
  const seen=exposure && (opened||ended||action==='withdraw') && (await tx.get(exposure)).exists
  if (seen) tx.update(exposure,{stage:opened?'accepted':ended?'completed':'cancelled',updatedAt:now,actor:a.uid})
  for (const file of assets.keys()) attach(tx,a,file)
  if (action==='withdraw') discardSealed(tx,a,state,now)
  const revealed=next.rows.filter((r,i)=>r.public && !state.rows[i]?.public)
  for (const r of revealed) {
    const rule=bundle.mechanic.stages[r.stage]
    if (r.author!=='human' || r.assisted || !r.learning || r.learning!==writer.epoch ||
        !['line','text'].includes(r.control) || rule.evidence!=='literal') continue
    r.evidence=writer.add('experience',key,a.s.members[r.player],{text:r.value,createdAt:new Date(r.at).toISOString()},
      cardAt(r,bundle).prompt,next.rows.indexOf(r))
  }
  if (ended) {
    finish(tx,a,next,bundle,entry.lineage)
    if (a.s.state.initiative && aiEpoch(a.s)) creative(db,tx,a.s,'activity',[a.uid,key],now)
  }
  if (action==='submit') scheduleHost(db,tx,a,entry,next,policy)
  schedule(db,tx,a,next,now)
  tx.update(ref,{state:next})
  tx.update(a.ref('collection',key),{status:next.status})
  a.signal()
  return a.commit({key,revision:next.revision})
}

export async function play(db,policy,uid,input) {
  const now=(policy.now||Date.now)()
  if (['design','host','join'].includes(input.action)) return designOrAssist(db,policy,uid,input)
  if (input.action==='presented') return visible(db,uid,input,policy,now)
  return db.runTransaction(async tx=>{
    const a=await scope(db,tx,uid,input,policy)
    return mutate(db,tx,a,input,policy,now)
  })
}
