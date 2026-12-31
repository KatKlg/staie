// E01. Authority and work references carry no message or reminder text.
import { randomUUID } from 'node:crypto'
import { check, fingerprint, only, text } from '../contracts.mjs'
import { day } from '../knowledge/scope.mjs'
import { stamp, viewPath } from '../auth/access.mjs'

export const planRef=(db,id)=>db.doc('aiCommitments/'+id)
export const workRef=(db,id)=>db.doc('aiWork/'+id)
export const inbox=(db,s)=>db.doc('aiInbox/'+fingerprint([s.state.generation,s.members[s.index]]))
export const schedule=(db,s)=>db.doc('aiSchedule/'+s.state.generation)
export const attention=(db,uid)=>db.doc('aiAttention/'+fingerprint(uid))
export const foreground=(db,s)=>db.doc('aiForeground/'+fingerprint([s.state.generation,s.members[s.index]]))
export const audience=(s,owner=null)=>fingerprint([s.state.generation,owner])
export function wake(db,tx,s,owner) {
  for (const [i,uid] of s.members.entries()) if (!owner || uid===owner)
    tx.set(db.doc(viewPath(uid,s.members[1-i])),{initiativeRevision:randomUUID()},{merge:true})
}
export function local(at,zone) {
  try {
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',
      month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
      .formatToParts(at).map(p=>[p.type,p.value]))
    return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute
  } catch { return null }
}
// Calendar arithmetic in the source zone. Day-level evidence permits
// re-evaluation after that day, never a fabricated appointment time.
export function afterDate(expression,at,zone) {
  if (!zone || !local(at,zone)) return null
  const source=local(at,zone).slice(0,10)
  const relative=new Map([['today',0],['σήμερα',0],['tomorrow',1],['αύριο',1]])
  const offset=relative.get(expression.toLowerCase().trim())
  const target=offset!=null?new Date(Date.parse(source)+offset*day).toISOString().slice(0,10):expression
  if (!/^\d{4}-\d\d-\d\d$/.test(target) || !Number.isFinite(Date.parse(target))
      || new Date(target).toISOString().slice(0,10)!==target) return null
  let next=Date.parse(target)+day
  for (let i=0;i<3;i++) {
    const wall=Date.parse(local(next,zone)+':00Z')
    next+=Date.parse(target)+day-wall
  }
  return local(next,zone).slice(0,10)>target?next:null
}

export function timing(value,now) {
  if (value==null) return null
  const {at,zone,expression,end}=value
  check(only(value,['at','zone','expression','end']) && text(expression,120))
  if (at==null) {
    check(!zone && !end)
    return {expression}
  }
  check(Number.isSafeInteger(at) && at>now && at<=now+730*day && text(zone,80)
    && local(at,zone)===expression && (!end || Number.isSafeInteger(end) && end>at && end<=at+30*day))
  return {at,zone,expression,end:end||null}
}
export function quiet(p,now) {
  if (!p?.start) return false
  const time=local(now,p.zone)?.slice(-5)
  return !time || (p.start<p.end ? time>=p.start && time<p.end : time>=p.start || time<p.end)
}
export function preferences(value) {
  const {role,zone,start,end,space}=value||{}
  const valid=t=>typeof t==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
  check(only(value,['role','zone','start','end','space']) && ['open','initiate','participate'].includes(role)
    && typeof space==='boolean' && text(zone,80) && local(0,zone)
    && (start===null && end===null || valid(start) && valid(end) && start!==end))
  return {role,zone,start,end,space}
}
export const grant=s=>fingerprint([stamp(s,'initiative'),s.records.map(r=>[r.revisions.receiveInitiative||0,r.spaceRevision||0])])
export const listening=s=>s.state.initiative && s.records.every(r=>r.permissions.initiative) &&
  s.records.some(r=>r.permissions.receiveInitiative)
export const space=s=>s.records.some(r=>r.timing?.space)
export const live=p=>p?.status==='active' && (p.owner || p.members.every(uid=>p.assent[uid]===p.revision))

// Scope before choosing a recipient. A volunteered role never falls through
// to the other person. No activity count, responsiveness metric or viewer bias.
export function recipient(s,seed,volunteer,hint) {
  if (!listening(s) || space(s)) return
  const available=s.members.filter((uid,i)=>s.records[i].permissions.receiveInitiative &&
    s.records[i].timing?.role!=='participate' && (!volunteer || volunteer===uid))
  const willing=available.filter(uid=>s.records[s.members.indexOf(uid)].timing?.role==='initiate')
  if (!willing.length && available.includes(hint)) return hint
  const pool=willing.length?willing:available
  return pool[parseInt(fingerprint(seed).slice(0,6),16)%pool.length]
}

export function queue(db,tx,s,{kind,owner,origin,key,due,expires,plan,source,gate,claim,window}) {
  if (!owner || due>=expires) return
  const generation=s.state.generation
  const lane=kind==='reminder' || kind==='follow'?'continuity':kind==='observe'?'significance':'initiative'
  const permission=kind==='reminder'?null:grant(s)
  const id=fingerprint([generation,kind,owner,key,permission])
  const job={id,version:1,lane,generation,owner,contact:s.members.find(uid=>uid!==owner),
    permission,kind,origin,source:source||null,gate:gate||null,
    ...(claim && {claim}),...(window && {window}),
    planId:plan?.id||null,revision:plan?.revision||null,status:'ready',attempts:0,
    due,nextEligibleAt:due,expiresAt:expires,purgeAt:new Date(expires+day)}
  tx.create(workRef(db,id),job)
  return id
}

export function follow(db,tx,s,plan,now) {
  if (!live(plan)) return
  const time=plan.timing
  // An uncertain human expression is kept verbatim for clarification.
  if (time && !time.at) return
  const due=time?.at ?? now+day
  if (due<now && (time?.end || due+day)<=now) return
  const kind=plan.owner?'reminder':'follow'
  const key=[plan.id,plan.revision]
  const owner=plan.owner || recipient(s,key,plan.volunteer,plan.hint)
  return queue(db,tx,s,{kind,key,owner,origin:plan.origin,plan,due,expires:time?.end || due+day,
    gate:plan.origin==='exchange'?fingerprint(stamp(s,'activities')):null})
}

// A message opens a bounded, coalesced assessment, never an unsolicited
// reminder simply because nobody replied. A later source revision fences it.
export function observe(db,tx,s,event,turn) {
  if (!listening(s) || !s.records.every(r=>r.permissions.automatic)) return
  // Edits, moves and removals also invalidate formerly displayed references.
  if (['delete','move'].includes(event.type)) { wake(db,tx,s); return }
  if ((event.voice && (event.type==='create' || !s.records.every(r=>r.permissions.transcripts))) ||
      turn.promptSource || !['create','edit','transcript'].includes(event.type)) return
  const source={eventId:event.eventId,turnId:event.turnId,sequence:event.sequence,
    ...(event.voice && {voice:fingerprint(stamp(s,'transcripts'))})}
  const owner=event.actor
  queue(db,tx,s,{kind:'observe',owner,key:event.eventId,origin:'chat',source,
    gate:fingerprint(stamp(s,'automatic')),due:event.occurredAt+30000,expires:event.occurredAt+day})
  tx.set(schedule(db,s),{latest:event.eventId,at:event.occurredAt,grant:grant(s),
    purgeAt:new Date(event.occurredAt+30*day)},{merge:true})
  wake(db,tx,s)
}
// A pair of independently initiated invitations plus actual participation
// is an opening, never a diagnosis. No private signals or contribution score.
export function opportunityFor(s,items) {
  const starts=items.filter(e=>e.action==='invite').slice(0,2)
  if (starts.length!==2 || starts[0].actor!==starts[1].actor) return
  const other=s.members.find(uid=>uid!==starts[0].actor)
  if (items.some(e=>e.actor===other && ['accept','contribute','complete'].includes(e.action))) return other
}

// Coalesce bursts before inference. A pointer is scoped to the occasion,
// never an activity target or a limit on the number of suggestions.
export function creative(db,tx,s,origin,key,now,hint,{claim,source}={}) {
  const owner=recipient(s,key,null,hint)
  if (!owner) return
  const purpose=claim?'sharedLearning':source?'automatic':origin==='activity'?'activities':null
  const window=claim?.source?.activity?'activity':claim?'knowledge':source?'conversation':origin
  const due=now+(origin==='openness'?6*3600000:60000)
  const expires=Math.min(due+day,claim?.validUntil??Infinity)
  const work=queue(db,tx,s,{kind:'creative',key:[origin,key],owner,origin,due,expires,window,source,
    claim:claim?{id:claim.id,version:claim.version}:null,
    gate:purpose?fingerprint(stamp(s,purpose)):null})
  if (work) tx.set(schedule(db,s),{windows:{[window]:work},purgeAt:new Date(now+30*day)},{merge:true})
  return work
}

// A new grant or explicit openness allows one independent future look.
// No content, recurrence, inference on consent, or dependency on a Home visit.
export function exploration(db,tx,s,now) {
  const key=[grant(s),s.records.map(r=>r.timingRevision||0)]
  return creative(db,tx,s,'openness',key,now)
}

export function discovery(db,tx,s,c,now) {
  if (c?.visibility!=='shared' || c.status!=='active' || c.predicate==='exclude' ||
      c.subject!==c.author || c.observedAt+day<=now ||
      !(c.confirmedBy.length || c.uncertainty!=='high' &&
        (c.authority==='self-report' || c.predicate==='circumstance'))) return
  const origin=c.predicate==='circumstance' || c.prior?'change':'discovery'
  return creative(db,tx,s,origin,[c.id,c.version],now,null,{claim:c})
}

// The canonical Exchange transaction owns terms and assent. This projection
// has no invitation text, cannot modify the account and cannot settle a reward.
export function exchangePlan(db,tx,s,ex,now,hint) {
  if (!s.state.initiative || ex.generation!==s.state.generation) return
  const id=fingerprint([s.state.generation,'exchange',ex.id])
  const plan={id,origin:'exchange',exchangeId:ex.id,generation:ex.generation,members:s.members,
    revision:ex.revision,author:ex.fromId,status:ex.status==='accepted'?'active':ex.status,
    assent:Object.fromEntries(s.members.filter(uid=>ex.assent?.[uid]===(ex.terms||1)).map(uid=>[uid,ex.revision]))}
  if (s.records.every(r=>r.permissions.activities)) {
    const work=follow(db,tx,s,{...plan,hint},now)
    if (work) plan.work=work
  }
  if (!live(plan)) plan.purgeAt=new Date(now+day)
  tx.set(planRef(db,id),plan)
  wake(db,tx,s)
}
