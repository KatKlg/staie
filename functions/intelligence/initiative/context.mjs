// E02. Read dependency metadata before fetching any authored content.
import { projection, relationship, stamp } from '../auth/access.mjs'
import { check, fingerprint } from '../contracts.mjs'
import { knowledgeView } from '../knowledge/view.mjs'
import { activePlans } from './plans.mjs'
import { attention, foreground, grant, live, listening, planRef, quiet, schedule, space, workRef } from './state.mjs'

async function evidence(tx,s,source) {
  const ref=s.room.collection('turns').doc(source.turnId)
  const [meta]=await tx.getAll(ref,{fieldMask:['authority','user','kind','visibility','private','promptSource']})
  const m=meta.data()
  if (m?.authority?.eventId!==source.eventId || m.authority.generation!==s.state.generation || (source.voice ? m.kind!=='voice' || !s.records.every(r=>r.permissions.transcripts)
        || source.voice!==fingerprint(stamp(s,'transcripts')) : m.kind!=='text') ||
      m.private || m.promptSource || (m.visibility && m.visibility!=='shared') || !s.members.includes(m.user)) return null
  return ref
}

export async function inspect(db,tx,policy,work,now,offered=false) {
  const w=(await tx.get(workRef(db,work.id))).data()
  check(w && w.expiresAt>now && (offered ? w.status==='offered' :
    w.status==='leased' && w.lease===work.lease && w.nextEligibleAt>now),'stale')
  const s=await relationship(db,tx,w.owner,w.contact)
  const view=projection(s,s.index)
  check(policy.initiative && s.current && view.initiative && view.generation===w.generation,'permission-denied')
  const mine=s.records[s.index]
  const personal=w.kind==='reminder', assessment=w.kind==='observe'
  if (!personal) {
    check(policy.enabled && listening(s) && w.permission===grant(s) &&
      (assessment || view.effective.receiveInitiative && !space(s) && mine.timing?.role!=='participate'),'permission-denied')
    if (w.gate) {
      const purpose=w.claim?'sharedLearning':w.source?'automatic':'activities'
      if (w.claim) check(policy.knowledge,'permission-denied')
      check(view.effective[purpose] && fingerprint(stamp(s,purpose))===w.gate,'permission-denied')
    }
    if (w.source) check(await evidence(tx,s,w.source),'stale')
  }
  let p
  if (w.planId) {
    p=(await tx.get(planRef(db,w.planId))).data()
    check(p?.generation===w.generation && p.revision===w.revision && live(p) && p.work===w.id
      && (personal?p.owner===w.owner:!p.owner),'stale')
    if (p.parent) {
      const parent=(await tx.get(planRef(db,p.parent.id))).data()
      check(parent?.generation===w.generation && parent.revision===p.parent.revision && live(parent),'stale')
    }
  }
  const track=personal?{}:(await tx.get(schedule(db,s))).data() || {}
  if (track.assessedGrant!==w.permission || track.assessedAutomatic!==fingerprint(stamp(s,'automatic'))) {
    track.distance={}
    track.intents=[]
    track.through=0
  }
  if (w.window && !offered) check(track.windows?.[w.window]===w.id,'stale')
  if (assessment) check(track.latest===w.source.eventId && track.grant===w.permission,'stale')
  let defer=0
  if (!assessment) {
    if (quiet(mine.timing,now)) defer=now+15*60000
    const load=(await tx.get(attention(db,w.owner))).data()
    if (!offered && load?.until>now) defer=Math.max(defer,load.until)
    if (!personal) {
      if (track.grant===w.permission) {
        check(!Object.values(track.distance||{}).some(Boolean),'permission-denied')
        if (track.latest && track.checked!==track.latest && view.effective.automatic && track.at+86400000>now)
          defer=Math.max(defer,now+Math.min(15*60000,Math.max(60000,now-track.at)))
        if (track.at+120000>now) defer=Math.max(defer,track.at+120000)
      }
      const fg=(await tx.get(foreground(db,s))).data()
      if (fg?.until>now && fg.work!==w.id) defer=Math.max(defer,fg.until)
      if (policy.immediate && view.effective.risk) {
        const risk=await tx.get(db.collection('aiSignals/'+w.owner+'/links/'+w.contact+'/riskSignals')
          .where('expiresAt','>',now).limit(1))
        if (risk.size) defer=Math.max(defer,risk.docs[0].data().expiresAt)
      }
    }
  }
  return {s,w,view,p,track,defer,personal,assessment}
}

async function messages(db,tx,s,state) {
  if (!state.view.effective.automatic) return []
  const start=Math.max(stamp(s,'automatic').watermark,stamp(s,'initiative').watermark)
  const recent=await tx.get(db.collection('sourceRevisions').where('generation','==',s.state.generation)
    .where('sequence','>',start).orderBy('sequence','desc').limit(16))
  const rows=[]
  for (const doc of recent.docs.reverse()) {
    const event=doc.data()
    if (!['create','edit','transcript'].includes(event.type)) continue
    if (event.voice) {
      const current=stamp(s,'transcripts')
      if (!state.view.effective.transcripts || event.type==='create' || event.sequence<=current.watermark) continue
      event.voice=fingerprint(current)
    }
    const ref=await evidence(tx,s,event)
    if (!ref) continue
    const [current]=await tx.getAll(ref,{fieldMask:['text','senderTimeZone','user']})
    const t=current.data()
    if (t?.user!==event.actor || !t.text) continue
    rows.push({id:event.eventId,assisted:!!event.assisted,transcript:!!event.voice,text:t.text.slice(0,800),from:t.user===state.w.owner?'me':'partner',
      at:event.occurredAt,zone:t.senderTimeZone||null,fresh:event.sequence>(state.track.through||0)})
  }
  return rows
}

export async function context(db,tx,policy,state) {
  const {s,w,p,track,assessment}=state
  const lines=await messages(db,tx,s,state)
  const role=uid=>uid===w.owner?'me':'partner'
  const project=p=>({id:p.id,revision:p.revision,terms:p.terms,timing:p.timing,
    status:p.status,proposedBy:role(p.author),volunteer:p.volunteer?role(p.volunteer):null})
  if (assessment) {
    const plans=(await activePlans(db,tx,s)).map(project)
    for (const point of track.intents||[]) {
      const ref=await evidence(tx,s,point.source)
      if (!ref || point.source.sequence<=stamp(s,'automatic').watermark) continue
      const [snap]=await tx.getAll(ref,{fieldMask:['text']})
      plans.push({id:point.source.eventId,status:point.kind,terms:snap.data().text.slice(0,360),at:point.at,zone:point.zone})
    }
    return {task:'significance',messages:lines,plans}
  }
  let focus=null
  if (p?.origin==='exchange') {
    const row=(await tx.get(db.doc('experienceInvitations/'+fingerprint([w.generation,p.exchangeId])))).data()
    check(row?.status==='accepted' && row.revision===p.revision,'stale')
    focus={id:p.id,status:'accepted',terms:row.content,proposedBy:role(p.author)}
  } else if (p) focus=project(p)
  else if (w.kind==='creative' && w.source) {
    const current=lines.find(m=>m.id===w.source.eventId)
    check(current,'stale')
    focus={id:current.id,kind:w.origin}
  } else if (w.source) {
    const intent=track.intents?.find(i=>i.source.eventId===w.source.eventId)
    check(intent && intent.source.sequence>stamp(s,'automatic').watermark,'stale')
    const ref=await evidence(tx,s,w.source)
    const [snap]=await tx.getAll(ref,{fieldMask:['text','user']})
    focus={id:w.source.eventId,kind:intent.kind,at:intent.at,zone:intent.zone,
      expression:intent.expression,text:snap.data().text.slice(0,800),from:role(snap.data().user)}
  }
  const prefs=(await tx.get(db.doc('aiViews/'+w.owner+'/preferences/'+w.contact))).data()
  const pending=state.view.effective.activities && (await tx.get(db.doc('experienceActive/'+w.generation))).data()
  const view=policy.knowledge ? await knowledgeView(db,tx,s,w.owner,policy.now?.()??Date.now(),{claimId:w.claim?.id}) : {}
  if (w.claim) {
    const claim=['K01','K02','K03','K04'].flatMap(k=>view.knowledge?.[k]||[])
      .find(c=>c.id===w.claim.id && c.version===w.claim.version)
    check(claim && !view.knowledge.excluded.includes(claim.topic),'stale')
    focus={id:claim.id,kind:w.origin}
  }
  return {task:w.kind==='follow'?'followThrough':'initiative',focus,messages:lines,...view,
    origin:w.origin,role:s.records[s.index].timing?.role||'open',outcome:'unknown',pending:pending||{},
    language:prefs?.generation===w.generation && prefs.language==='el'?'el':'en'}
}

export function binding(state,ctx) {
  const {w,s,view}=state
  return fingerprint([view.scopeRevision,s.records.map(r=>r.timingRevision||0),
    w.permission,s.state.sequence,ctx && {...ctx,knowledge:ctx.knowledge?.versions}])
}
