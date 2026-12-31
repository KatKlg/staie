// E01 ordinary human actions. Never depend on inference, an offer, or a
// learning grant. Keep account, round and receipt changes in one transaction.
import { check, fingerprint, id, only, object, text } from '../contracts.mjs'
import { creative, exchangePlan, opportunityFor } from '../initiative/state.mjs'
import { activityWriter } from '../knowledge/activity.mjs'
import { day, partition } from '../knowledge/scope.mjs'
import { relationship } from '../auth/access.mjs'
import { preserve, recordRound } from './engine/history.mjs'
import { bind } from './engine/bindings.mjs'
import { changeExchange, refreshAccount, ongoing } from './exchange.mjs'
import { pickThree, questProgress, QUESTS } from './quests.mjs'
import { truthOrder } from './truths.mjs'
import { playAction, sealLegacy, authorizeRound } from './rounds.mjs'

const moves=['invite','accept','decline','negotiate','agree','acceptCounter','pause','resume','close','complete','contribute']
const validCapsule=c=>only(c,['text','kind','exchangeId','unlockAt']) && text(c.text,4000) && ['message','song'].includes(c.kind)
const changed=(snap,data)=>!snap.exists || fingerprint(snap.data())!==fingerprint(data)

async function capsules(db,tx,room,rows,state,uid,peer,input,at) {
  const {action,payload,operationId}=input
  const list=rows.capsules ||= []
  const secret=key=>db.doc('experienceSecrets/'+fingerprint([room.path,'capsule',key]))
  if (action==='invite' || action==='seal') {
    const c=payload.capsule
    check(validCapsule(c))
    const exchangeId=action==='invite'?payload.id:c.exchangeId
    if (exchangeId) check(state.exchanges.some(e=>e.id===exchangeId && e.fromId===uid && e.toId===peer && ongoing(e)))
    else check(Date.parse(c.unlockAt)>Date.parse(at))
    check(!list.some(item=>item.id===operationId))
    tx.create(secret(operationId),{text:c.text})
    list.push({id:operationId,fromId:uid,toId:peer,kind:c.kind,unlockType:exchangeId?'ask':'time',
      unlockAt:exchangeId?null:c.unlockAt,exchangeId:exchangeId || null,createdAt:at,openedAt:null})
  } else {
    const c=list.find(item=>item.id===payload.id)
    check(c && !c.openedAt,'stale')
    if (action==='unseal') {
      check(c.fromId===uid,'permission-denied')
      rows.capsules=list.filter(item=>item!==c)
    } else {
      check(c.toId===uid && (c.unlockType==='time'?Date.parse(c.unlockAt)<=Date.parse(at):
        state.exchanges.some(e=>e.id===c.exchangeId && e.status==='completed')),'permission-denied')
      c.text=c.text || (await tx.get(secret(c.id))).data()?.text
      check(text(c.text,10000),'stale')
      c.openedAt=at
    }
    tx.delete(secret(c.id))
  }
}

// The outcome is a historical event, never a new interest or an instruction
// to schedule a follow-up. No game answers, reasons or generated text.
async function outcomeWriter(db,tx,s,policy,now,action) {
  if (!policy.enabled || !policy.knowledge || !s.records.every(r=>r.permissions.activities)) return
  const root=partition(db,s)
  if (!root || ![...moves,'guess','answer','reflect','teach'].includes(action)) return
  const ref=root.collection('aiOutcomes').doc('recentActivities')
  const previous=(await tx.get(ref)).data()
  const scope=s.records.map(r=>r.revisions.activities).join('.')
  const rows=previous?.scope===scope?previous.items:[]
  const record=(entry)=>{
    const items=[{...entry,action,at:now,actor:s.members[s.index]},...rows.filter(r=>r.at>now-30*day)].slice(0,12)
    tx.set(ref,{items,scope,purgeAt:new Date(now+30*day)})
  }
  record.hint=opportunityFor(s,rows.filter(r=>r.at>now-30*day))
  return record
}

async function payQuests(tx,s,account,quests,play,now) {
  const date=new Date(now)
  const monday=new Date(date.getFullYear(),date.getMonth(),date.getDate()-(date.getDay()+6)%7)
  const needsTurns=quests.items.some(q=>!q.done &&
    ['callPhoto','photos3','voice2','askQuestions','thanks1','reactChat'].includes(q.id))
  const turns=needsTurns?(await tx.get(s.room.collection('turns').where('createdAt','>=',monday.toISOString())
    .select('user','text','mediaType','fromCallPhoto','createdAt','reactions'))).docs.map(d=>d.data()):[]
  const participants=s.members.map(id=>({id}))
  for (const q of quests.items) {
    const spec=QUESTS[q.id]
    if (q.done || !spec || spec.target!==q.target || spec.reward!==q.reward) continue
    const met=s.members.some(currentUserId=>questProgress(q.id,{currentUserId,participants,play,
      exchanges:account.exchanges,turns},date)>=spec.target)
    if (!met) continue
    Object.assign(q,{done:true,rewardedAt:date.toISOString()})
    for (const uid of s.members) account.tokenBalances[uid]=(account.tokenBalances[uid]||0)+spec.reward
  }
}

export async function command(db,uid,input,now,policy) {
  const {contactUid,operationId,generation,action,payload}=input
  check(only(input,['version','generation','contactUid','operationId','action','payload']) &&
    id(operationId) && id(generation) && id(action) && object(payload))
  const order=action==='truths'?truthOrder():null
  return db.runTransaction(async tx=>{
    const s=await relationship(db,tx,uid,contactUid)
    check(s.current && generation===s.state.generation,'stale')
    const ref=name=>s.room.collection('meta').doc(name)
    const receipt=db.doc('experienceEffects/'+fingerprint([generation,uid,operationId]))
    const [prior,ledger,weekly,games,sealed]=await tx.getAll(receipt,ref('exchange'),ref('quests'),ref('play'),ref('capsules'))
    // No answer, negotiation text or game secret is stored in the receipt.
    if (prior.exists) {
      check(prior.data().digest===fingerprint(input),'stale')
      return {ok:true,replay:true}
    }
    const original=ledger.data() || {}
    const adopting=original.protocol!==1
    check(!adopting || action==='sync','stale')
    const evidence=activityWriter(db,tx,s,policy,operationId,now)
    const record=await outcomeWriter(db,tx,s,policy,now,action)
    let state=refreshAccount(original,s.members,now)
    state.protocol=1
    const play=games.data() || {}
    const cache=sealed.data() || {}
    const week=state.lastAllowanceWeek
    const quests=weekly.data()?.week===week && weekly.data().items?.length ? weekly.data() : {week,items:pickThree(week)}
    const at=new Date(now).toISOString()
    const flush=policy.engine && ['sync','daily','draw','guess','reflect','answer'].includes(action)
      ?await preserve(db,tx,s,play,state):null
    await authorizeRound(db,tx,s,input,now,policy)
    if (adopting) {
      sealLegacy(db,tx,s.room,play)
      for (const c of cache.capsules || []) if (!c.openedAt && c.text) {
        tx.set(db.doc('experienceSecrets/'+fingerprint([s.room.path,'capsule',c.id])),{text:c.text})
        delete c.text
      }
    }
    if (moves.includes(action)) {
      check(only(payload,['id','expected','tier','content','options','playKeys','expectedCharge','text','expiresAt','capsule']) && id(payload.id))
      if (action==='invite') check(payload.id===operationId)
      try { state=changeExchange(state,s.members,uid,{...payload,action},now) }
      catch (error) { if (error instanceof RangeError) check(false,'stale'); throw error }
      const ex=state.exchanges.find(e=>e.id===payload.id)
      if (action==='invite') ex.generation=generation
      else check(!ex.generation || ex.generation===generation,'stale')
      await bind(db,tx,s,input,ex,state,now,policy)
    }
    if (['openCapsule','unseal','seal'].includes(action) || (action==='invite' && payload.capsule)) {
      await capsules(db,tx,s.room,cache,state,uid,contactUid,input,at)
    } else if (action==='refreshQuests') await payQuests(tx,s,state,quests,play,now)
    else if (!moves.includes(action) && action!=='sync')
      await playAction(db,tx,s.room,play,uid,contactUid,input,at,evidence,order)
    flush?.()
    if (policy.engine) recordRound(db,tx,s,action,play,state.exchanges.find(e=>e.id===payload.id))
    for (const [snap,data] of [[ledger,state],[weekly,quests],[games,play],[sealed,cache]])
      if (changed(snap,data)) tx.set(snap.ref,data)
    for (const ex of state.exchanges) {
      if (ex.status==='expired' && ex.updatedAt===at && ex.generation===generation)
        tx.delete(db.doc('experienceInvitations/'+fingerprint([generation,ex.id])))
    }
    if (moves.includes(action)) {
      const ex=state.exchanges.find(e=>e.id===payload.id)
      exchangePlan(db,tx,s,ex,now,record?.hint)
      if (ex.generation===generation && ['contribute','complete'].includes(action) && payload.text)
        evidence.add('exchange',ex.id,uid,{text:payload.text,createdAt:at},ex.content || ex.options?.[ex.tier] || '')
      if (ex.generation===generation) record?.({kind:'exchange',state:ex.status,effort:ex.tier||null})
      const ref=db.doc('experienceInvitations/'+fingerprint([generation,ex.id]))
      if (ongoing(ex) && ex.generation===generation) tx.set(ref,{
        sender:ex.fromId,revision:ex.revision,status:ex.status,options:ex.options||null,
        content:ex.content||'',discussion:(ex.negotiation||[]).slice(-8).map(({by,text})=>({by,text})),
        expiresAt:ex.expiresAt||null,
      })
      else tx.delete(ref)
    }
    if (action==='answer' && Object.keys(play.question.answers).length===2)
      record?.({kind:'duo',state:'completed'})
    if (action==='guess' || action==='reflect')
      record?.({kind:action==='guess'?'twoTruths':'passBall',state:'completed'})
    if (action==='teach') record?.({kind:'teachMe',state:'started'})
    if (s.state.initiative && s.records.every(r=>r.permissions.activities) &&
        (['guess','reflect','complete'].includes(action) || action==='answer' && Object.keys(play.question.answers).length===2))
      creative(db,tx,s,'activity',[uid,operationId],now,record?.hint)
    // Only operational state is projected for the shared designer. Never load
    // raw rounds, responses or participant drafts in a generation request.
    if (moves.includes(action) || changed(games,play) || changed(ledger,state))
      tx.set(db.doc('experienceActive/'+generation),{
        play:['passBall','twoTruths','teachMe'].filter(k=>play[k]),
        invitations:state.exchanges.filter(e=>e.generation===generation && ongoing(e))
          .slice(-12).map(e=>({status:e.status,effort:e.tier||null})),
      })
    if (action!=='sync' && action!=='refreshQuests')
      tx.create(receipt,{digest:fingerprint(input),action,at,purgeAt:new Date(now+30*86400000)})
    return {ok:true}
  })
}
