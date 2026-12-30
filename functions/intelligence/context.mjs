import { QUESTS } from './experiences/quests.mjs'
import { currentWeekKey } from './experiences/exchange.mjs'
import { knowledgeView } from './knowledge/view.mjs'
import { requireContribution } from './knowledge/activity.mjs'
import { learnContext } from './knowledge/claims.mjs'
import { riskContext } from './risk/context.mjs'
import { assistanceContext } from '../assistance/context.mjs'
import { clean, preferencesFor } from '../assistance/contract.mjs'
import { check, Fault, fingerprint, id, text } from './contracts.mjs'
import { relationship, permit, projection, stamp } from './auth/access.mjs'
import { scopedTurn } from './events/revisions.mjs'

// A query can select only current, authenticated source records. No shared meta,
// historical turn, nested comment, answer, media URL or private archive lookup.
export function sources(tx, scope, view) {
  const turns = scope.room.collection('turns')
  const kinds = view.effective.transcripts ? ['text','voice'] : ['text']
  const query = turns.where('authority.generation','==',view.generation).where('kind','in',kinds)
    .select('user','text','threadId','createdAt','kind','private','visibility','transcript','replyToId','authority','senderUtcOffsetMinutes')
  async function single(turnId) {
    check(id(turnId))
    const ref = turns.doc(turnId)
    const [meta] = await tx.getAll(ref,{ fieldMask:['authority','kind'] })
    if (meta.data()?.authority?.generation !== view.generation || !kinds.includes(meta.data().kind)) return null
    const [doc] = await tx.getAll(ref,{ fieldMask:['user','text','threadId','createdAt','kind','private','visibility','transcript',
      'replyToId','authority','senderUtcOffsetMinutes'] })
    return scopedTurn(doc.data(),scope) ? doc : null
  }
  return { query, read:q => tx.get(q), single }
}

// Owner preferences and an explicit, current export. No partner-private record.
export async function privatePreferences(db,tx,scope,view,uid,contactUid,includeExport=true) {
  const settings = { language:'en' }
  let receiving = ''
  const record = (await tx.get(db.doc(`aiViews/${uid}/preferences/${contactUid}`))).data()
  if (record?.generation === view.generation) {
    const prefs = preferencesFor(record,view.linkVersion)
    Object.assign(settings,{ language:prefs.language, voice:prefs.voice, partnerNotes:prefs.partnerNotes, situation:prefs.situation })
  }
  const peer = scope.records[1-scope.index]
  if (includeExport && peer.exportDigest) {
    const grant = (await tx.get(db.doc(`aiViews/${contactUid}/exports/${uid}`))).data()
    if (grant?.generation === view.generation && grant.allowed && text(grant.text,600) && fingerprint(grant.text) === peer.exportDigest)
      receiving = clean(grant.text,600)
  }
  return {settings,receiving}
}

async function chatView(db, tx, scope, view, uid, input, own) {
  const { contactUid } = input
  const settings = { reviewed:true, proactive:view.effective.automatic, drafts:!own && view.effective.drafts, language:'en' }
  let receiving = ''
  // A deliberate request can start with the user's goal alone. Do not query
  // unrelated rooms to manufacture context when there is no selected turn.
  const empty=input.headId==null && input.threadId==null
  if (own || empty) {
    check(['manual','refine'].includes(input.mode) && (text(input.instruction) || text(input.original))
      && !input.threadId && !input.headId && !input.focusId && !input.earlierIds?.length && input.draft == null)
  } else check(id(input.threadId) && id(input.headId))
  if (own) {
    settings.language = input.language === 'el' ? 'el' : 'en'
  } else {
    const profile = await privatePreferences(db,tx,scope,view,uid,contactUid)
    Object.assign(settings,profile.settings)
    receiving = profile.receiving
  }
  const context = await assistanceContext({ uid,input,fail:code => new Fault(code),
    authorize:() => ({ own:own || empty, settings, receiving, watermark:stamp(scope,'automatic').watermark,
      ...(!own && !empty && sources(tx,scope,view)) }) })
  check(context,'stale')
  return context
}

// Each internal task gets only its authorized evidence and dependencies.
async function internal(db, tx, scope, view, uid, input, task, now) {
  if (task.view === 'commitment') {
    check(id(input.planId))
    const plan = (await tx.get(db.doc('aiCommitments/' + input.planId))).data()
    check(plan?.generation === view.generation && plan.recipient === uid && plan.status === 'active'
      && text(plan.terms) && plan.revision === input.revision && plan.expiresAt > now
      && scope.members.every(m => plan.assent?.[m] === input.revision), 'stale')
    return { id:input.planId, status:plan.status, terms:plan.terms, expiresAt:plan.expiresAt }
  }
  check(id(input.eventId))
  if (task.view==='revision' && input.contribution) {
    const event=input.contribution
    check(event.eventId===input.eventId && event.generation===view.generation,'stale')
    const row=(await tx.get(requireContribution(db,scope,event))).data()
    check(row && row.purgeAt.toMillis()>now,'stale')
    return {id:event.eventId,revision:event.revision,from:'author',text:row.text,
      provenance:'revealed-contribution',activity:event.activity.kind,frame:row.frame,
      occurredAt:event.occurredAt,revealedAt:event.revealedAt,...await learnContext(db,tx,scope,event,now)}
  }
  const event = (await tx.get(db.doc('sourceRevisions/' + input.eventId))).data()
  const grant = stamp(scope,task.purpose)
  check(event?.generation === view.generation && event.actor === uid && event.sequence > grant.watermark
    && (!event.voice || (view.effective.transcripts && event.type !== 'create'
      && event.sequence > stamp(scope,'transcripts').watermark)), 'stale')
  check(!event.excluded && ['create','edit','transcript','reveal'].includes(event.type),'permission-denied')
  const turn = (await sources(tx,scope,view).single(event.turnId))?.data()
  check(turn?.authority.eventId === input.eventId && turn.user === uid, 'stale')
  let revealed=false
  if (turn.replyToId && id(turn.replyToId)) {
    const [parent]=await tx.getAll(scope.room.collection('turns').doc(turn.replyToId),
      {fieldMask:['authority','threadId','promptSource']})
    const prompt=parent.data()
    revealed=!!(prompt?.promptSource && prompt.authority?.generation===view.generation &&
      prompt.authority.sequence>grant.watermark && prompt.threadId===turn.threadId)
  }
  return { id:event.turnId, revision:event.revision, from:'author', text:turn.text, kind:turn.kind,
    provenance:revealed?'revealed-answer':event.voice?'transcript':event.type,occurredAt:event.occurredAt,
    ...await learnContext(db,tx,scope,event,now) }
}

export function snapshot(db, task, uid, input, now, knowledgeEnabled=false) {
  return db.runTransaction(async tx => {
    const scope = await relationship(db,tx,uid,input.contactUid)
    // Internal committed tasks use the exact lease and risk stamp. Changing
    // an unrelated preference cannot cancel an eligible sent assessment.
    const view = task.purpose === 'risk' ? projection(scope,scope.index) : permit(scope,task.purpose,input)
    if (task.purpose === 'risk') check(scope.current && view.effective.risk && input.draft == null
      && view.generation === input.generation,'permission-denied')
    if (task.view === 'risk') return riskContext(db,tx,scope,view,input,now)
    if (['chat','own'].includes(task.view)) {
      const current=await chatView(db,tx,scope,view,uid,input,task.view==='own')
      if (task.view==='chat' && knowledgeEnabled && scope.state.knowledge)
        Object.assign(current,await knowledgeView(db,tx,scope,uid,now,{privateHelp:true,focus:current.focus?.text}))
      // Used only by the transactional presentation fence, never model input.
      Object.defineProperty(current,'sequenceAtRead',{value:scope.state.sequence})
      return current
    }
    if (task.view==='negotiation') {
      const key=fingerprint([view.generation,input.exchangeId])
      const ex=(await tx.get(db.doc('experienceInvitations/'+key))).data()
      check(ex && ex.revision===input.expected && (ex.status!=='pending' || ex.sender!==uid)
        && (!ex.expiresAt || Date.parse(ex.expiresAt)>now),'stale')
      const role=u=>u===uid?'me':'partner'
      return {task:input.task,invitation:{from:role(ex.sender),status:ex.status,options:ex.options,
        content:ex.content,discussion:ex.discussion.map(m=>({from:role(m.by),text:m.text}))},
        ...(input.instruction && {instruction:input.instruction}),
        ...(input.history && {privateHistory:input.history}),
        ...(knowledgeEnabled && await knowledgeView(db,tx,scope,uid,now,{privateHelp:true,focus:ex.content}))}
    }
    if (['experience','week'].includes(task.view)) {
      const {query} = sources(tx,scope,view)
      const recent = query.orderBy('createdAt','desc')
      const week = task.view === 'week'
      const docs = (await tx.get((week ? recent.where('createdAt','>=',new Date(now-7*86400000).toISOString()) : recent).limit(16))).docs
      const messages = docs.reverse().map(doc => {
        const turn = doc.data()
        return { id:doc.id, from:turn.user === uid ? 'me' : 'partner', at:turn.createdAt, text:clean(turn.text,480) }
      })
      check(!week || messages.length,'unavailable')
      const context={messages,...(knowledgeEnabled && await knowledgeView(db,tx,scope,uid,now,{focus:input.topic}))}
      if (week) return context
      const pending=(await tx.get(db.doc('experienceActive/'+view.generation))).data()
      Object.assign(context,{task:input.task,pending:pending||{},...(input.topic && {request:input.topic}),
        ...(input.format && {requestedFormat:input.format})})
      if (input.task==='questIdea') {
        const quests=(await tx.get(scope.room.collection('meta').doc('quests'))).data()
        check(quests?.week===currentWeekKey(new Date(now)) && quests.items.some(q=>q.id===input.questId && !q.done),'stale')
        context.quest=QUESTS[input.questId].text
      }
      Object.defineProperty(context,'sequenceAtRead',{value:scope.state.sequence})
      return context
    }
    return internal(db,tx,scope,view,uid,input,task,now)
  })
}

// Changing relative-time display strings does not change content identity.
export function identity(context) {
  return fingerprint(JSON.parse(JSON.stringify(context,(key,v) => ['now','age'].includes(key) ? undefined : v)))
}
