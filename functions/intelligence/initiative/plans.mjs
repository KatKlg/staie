// E01 human actions. The model has no route to this module.
import { check, fingerprint, id, only, text } from '../contracts.mjs'
import { relationship, projection } from '../auth/access.mjs'
import { day, partition } from '../knowledge/scope.mjs'
import { audience, creative, exploration, opportunityFor, follow, live, planRef, preferences, timing, wake, workRef, listening, space } from './state.mjs'

const closed=['completed','cancelled','declined']
const directory=(db,s,owner)=>db.collection('aiCommitments').where('audience','==',audience(s,owner)).limit(33)
// MARK: - Admission is serialized per private audience. A transactional
// collection query locks unrelated creators against each other's inserts.
// The versioned slot document is written atomically with every new reminder.
// A first-use lookup imports existing IDs only. Removals can free slots
// concurrently and never increase the count. Recheck full lists before denial.
async function reminderSlot(db,tx,s,owner,key) {
  const scope=audience(s,owner)
  const ref=db.doc('aiReminderSlots/'+scope)
  const snapshot=await tx.get(ref)
  let ids=snapshot.data()?.ids
  if (!ids) ids=(await directory(db,s,owner).select().get()).docs.map(doc=>doc.id)
  if (ids.length>=32) {
    const docs=await tx.getAll(...ids.map(id=>planRef(db,id)),{fieldMask:['audience']})
    ids=docs.filter(d=>d.data()?.audience===scope).map(d=>d.id)
  }
  check(ids.length<32,'capacity')
  return ()=>tx.set(ref,{v:1,ids:[...ids,key]})
}

export async function activePlans(db,tx,s,owner=null) {
  const docs=await tx.get(directory(db,s,owner))
  return docs.docs.map(d=>d.data()).filter(p=>p.generation===s.state.generation && p.owner===owner)
}

export async function list(db,tx,s,uid,now) {
  const plans=[...await activePlans(db,tx,s),...await activePlans(db,tx,s,uid)]
  const visible=[]
  for (const p of plans) {
    if (p.parent) {
      const parent=plans.find(row=>row.id===p.parent.id)
      if (!live(parent) || parent.revision!==p.parent.revision) continue
    }
    const {id,revision,origin,terms,status,timing,volunteer}=p
    visible.push({id,revision,origin,terms,status,timing,volunteered:volunteer===uid,
      agreed:p.assent[uid]===revision,mine:p.author===uid,private:!!p.owner,
      ended:!!timing?.at && (timing.end || timing.at+day)<=now})
  }
  return visible
}

export async function mutate(db,policy,uid,input,now) {
  const {contactUid,generation,operationId,action,planId,expected,terms,parent}=input
  check(only(input,['version','generation','contactUid','operationId','action','planId','expected',
    'terms','timing','settings','parent','volunteer','controlRevision']) && id(operationId))
  return db.runTransaction(async tx=>{
    const s=await relationship(db,tx,uid,contactUid)
    const v=projection(s,s.index)
    check(s.current && generation===v.generation && v.initiative,'stale')
    const key=fingerprint([generation,uid,operationId])
    const receipt=db.doc('aiPlanEffects/'+key)
    const prior=(await tx.get(receipt)).data(), digest=fingerprint(input)
    if (prior) {
      check(prior.digest===digest,'stale')
      return prior.result
    }
    const finish=result=>{
      tx.create(receipt,{digest,result,purgeAt:new Date(now+30*day)})
      return result
    }
    if (action==='settings') {
      check(v.scopeRevision===input.controlRevision,'stale')
      const options=preferences(input.settings)
      const mine=s.records[s.index], before=mine.timing
      s.records[s.index]={...mine,version:1,timing:options,
        spaceRevision:(mine.spaceRevision||0)+Number(!!before?.space!==options.space),
        timingRevision:(mine.timingRevision||0)+1}
      tx.set(s.grants[s.index],s.records[s.index])
      if (policy.enabled && v.effective.receiveInitiative && options.role!=='participate' &&
          (before?.space || before?.role!==options.role)) exploration(db,tx,s,now)
      wake(db,tx,s,uid)
      return finish({ok:true})
    }
    if (action==='visit') {
      if (!policy.enabled || !listening(s) || space(s) || !v.effective.receiveInitiative) return {ok:false}
      const ref=db.doc('aiWindows/'+generation)
      const previous=(await tx.get(ref)).data()
      if (previous?.until>now && previous.sequence===s.state.sequence) return {ok:false}
      const root=policy.knowledge && v.effective.activities && partition(db,s)
      const ledger=root && (await tx.get(root.collection('aiOutcomes').doc('recentActivities'))).data()
      const current=s.records.map(r=>r.revisions.activities).join('.')
      const hint=ledger?.scope===current?opportunityFor(s,ledger.items.filter(e=>e.at>now-30*day)):null
      if (!creative(db,tx,s,'home',key,now,hint)) return {ok:false}
      tx.set(ref,{sequence:s.state.sequence,until:now+30*60000,purgeAt:new Date(now+day)})
      return finish({ok:true})
    }
    let p,reserve
    if (['invite','remind'].includes(action)) {
      const owner=action==='remind'?uid:null
      check(text(terms,400))
      const time=timing(input.timing,now)
      check(!owner || time?.at)
      if (owner) reserve=await reminderSlot(db,tx,s,owner,key)
      else check((await activePlans(db,tx,s,owner)).length<32,'capacity')
      p={id:key,origin:owner?'personal':'human',revision:1,members:s.members,generation,owner,author:uid,
        terms:terms.trim(),timing:time,status:owner?'active':'pending',assent:{[uid]:1},
        volunteer:!owner && input.volunteer===true?uid:null,audience:audience(s,owner)}
      if (parent) {
        check(owner && only(parent,['id','revision']) && id(parent.id))
        const [meta]=await tx.getAll(planRef(db,parent.id),{fieldMask:['audience','revision','members','owner','assent','status']})
        const original=meta.data()
        check(original?.audience===audience(s) && live(original) && original.revision===parent.revision,'stale')
        p.parent=parent
      }
    } else {
      check(id(planId))
      const ref=planRef(db,planId)
      const [meta]=await tx.getAll(ref,{fieldMask:['generation','audience','owner','origin']})
      p=meta.data()
      check(p?.generation===generation && p.audience===audience(s,p.owner) && (!p.owner || p.owner===uid)
        && ['personal','human'].includes(p.origin),'permission-denied')
      p=(await tx.get(ref)).data()
      check(p.revision===expected && !closed.includes(p.status),'stale')
      if (action==='accept') {
        check(!p.owner && p.status==='pending' && p.assent[uid]!==p.revision,'stale')
        p.assent[uid]=p.revision
        p.status='active'
        check(live(p),'stale')
      } else if (action==='revise') {
        check(text(terms,400))
        p.timing=timing(input.timing,now)
        check(!p.owner || p.timing?.at)
        p.terms=terms.trim()
        p.revision++
        p.author=uid
        p.volunteer=!p.owner && input.volunteer===true?uid:null
        p.assent={[uid]:p.revision}
        p.status=p.owner?'active':'pending'
      } else {
        check(closed.includes(action) && (action!=='completed' || live(p))
          && (action!=='declined' || p.status==='pending' && p.author!==uid))
        p.status=action
        p.revision++
        delete p.audience
        delete p.terms
        delete p.timing
        p.purgeAt=new Date(now+day)
      }
    }
    // A material change invalidates attached reminders on both devices.
    // Read only dependency IDs, never the other participant's private terms.
    if (!p.owner && expected && expected!==p.revision) {
      const children=await tx.get(db.collection('aiCommitments').where('parent.id','==',p.id)
        .select('generation','work').limit(64))
      for (const child of children.docs) {
        const c=child.data()
        if (c.generation!==generation) continue
        tx.delete(child.ref)
        if (c.work) tx.set(workRef(db,c.work),{status:'superseded',lease:null,
          finishedAt:now,purgeAt:new Date(now+day)},{merge:true})
      }
    }
    if (p.work) {
      tx.set(workRef(db,p.work),{status:'superseded',lease:null,finishedAt:now,purgeAt:new Date(now+day)},{merge:true})
      delete p.work
    }
    p.changedAt=now
    const work=follow(db,tx,s,p,now)
    if (work) p.work=work
    reserve?.()
    tx.set(planRef(db,p.id),p)
    wake(db,tx,s,p.owner)
    return finish({id:p.id,revision:p.revision,status:p.status})
  })
}
