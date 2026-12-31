// MARK: - Scope and evidence for a foreground, owner-only conversation.
import { begin, cancel, complete, release, verifyLease } from './retry.mjs'
import { check, id, only } from '../contracts.mjs'
import { permit, projection, relationship } from '../auth/access.mjs'
import { sources, identity, privatePreferences } from '../context.mjs'
import { scopedTurn } from '../events/revisions.mjs'
import { contextConversation, contextTurn } from '../../assistance/conversation.mjs'
import { knowledgeView } from '../knowledge/view.mjs'
import { inference } from '../runtime/provider.mjs'
import { parseResult } from '../runtime/results.mjs'
import { envelope, readAnswer, validate } from './contracts.mjs'
import { journalRoot, journal, recordTurn } from './journal.mjs'

async function authority(db,policy,tx,uid,input) {
  check(policy.enabled && policy.perspective,'unavailable')
  const s=await relationship(db,tx,uid,input.contactUid)
  const view=projection(s,s.index)
  check(s.current && view.perspective && view.generation===input.generation &&
    view.scopeRevision===input.controlRevision,'stale')
  return {s,view,root:journalRoot(db,s,uid)}
}

async function thread(tx,s,threadId) {
  const [doc]=await tx.getAll(s.room.collection('threads').doc(threadId),{fieldMask:['spaceId']})
  check(doc.exists && id(doc.data().spaceId),'stale')
  return doc.data().spaceId
}

// A source is an authorized revision, never arbitrary client-supplied chat.
// The same check protects a direct message link, model input and draft transfer.
async function resolve(tx,s,view,{threadId,messageId,revision}) {
  await thread(tx,s,threadId)
  const {query,single}=sources(tx,s,view)
  const allowed=row=>row && scopedTurn(row,s) && row.threadId===threadId
    && (row.kind==='text' || (row.kind==='voice' && view.effective.transcripts && row.authority.transcribed))
  const selected=(await single(messageId))?.data()
  check(allowed(selected) && selected.authority.revision===revision,'stale')
  return {selected,allowed,query,single}
}

async function exchange(tx,s,view,source) {
  const {threadId,messageId,guidance}=source
  const {selected,allowed,query,single}=await resolve(tx,s,view,source)
  // Include what happened after an older message, e.g. a clarification.
  const around=query.where('threadId','==',threadId).orderBy('authority.sequence','desc')
  const [before,after]=await Promise.all([
    tx.get(around.startAt(selected.authority.sequence).limit(8)),
    tx.get(around.endBefore(selected.authority.sequence).limitToLast(4)),
  ])
  const turns=[...before.docs,...after.docs].map(doc=>({...doc.data(),id:doc.id})).filter(allowed)
  const focus=turns.find(t=>t.id===messageId)
  check(focus,'stale')
  if (id(focus.replyToId) && !turns.some(t=>t.id===focus.replyToId)) {
    const quote=(await single(focus.replyToId))?.data()
    if (allowed(quote)) turns.push({...quote,id:focus.replyToId})
  }
  for (const turn of turns) turn.revision=turn.authority.revision
  const people=s.members.map((id,i)=>({id,name:i===s.index?'me':'partner'}))
  const {messages,replyContext}=contextConversation(turns,people,focus)
  return {messages,replyContext,focus:contextTurn(focus,people),...(guidance && {privateGuidance:guidance})}
}

async function snapshot(db,policy,tx,uid,input,at) {
  const {s,view,root}=await authority(db,policy,tx,uid,input)
  permit(s,'own',input)
  const {source,previous,intent,latest,contactUid,sessionId}=input
  if (source) permit(s,'conversation',input)
  const selected=source?await exchange(tx,s,view,source):null
  const shared=view.effective.conversation
  const {settings,receiving}=await privatePreferences(db,tx,s,view,uid,contactUid,shared)
  const {knowledge,evidence}=policy.knowledge && view.knowledge
    ? await knowledgeView(db,tx,s,uid,at,{privateHelp:true,privateOnly:!shared,trackEvidence:true,focus:latest}) : {}
  const dependency=identity({uid,contactUid,sessionId,scope:view.scopeRevision,source,selected,
    versions:knowledge?.versions,evidence,settings,receiving})
  if (input.dependency) check(input.dependency===dependency,'stale')
  const context={audience:'private owner',language:settings.language,voice:settings.voice,
    ...(shared && {partner:{reportedByMe:settings.partnerNotes,confirmedByPartner:receiving}}),
    ...(source && settings.situation?.id===source.messageId && {situationCorrection:settings.situation.text}),
    selected,knowledge,previous,intent,latest}
  return {context,view,root,s,dependency}
}

// MARK: - Natural follow-ups. No retrieval of stored sessions, shared effects
// or partner-visible receipts. One bounded handoff for a specialist request.
export async function perspective(db,policy,uid,input) {
  const now=policy.now || Date.now
  if (input.action==='cancel') {
    check(only(input,[...envelope,'sessionId','turnId']) && id(input.turnId) && id(input.sessionId))
    return db.runTransaction(async tx=>{
      const {view,root}=await authority(db,policy,tx,uid,input)
      if (view.effective.history) await cancel(tx,root,input)
      return {closed:true}
    })
  }
  if (['review','delete','saveNote'].includes(input.action)) {
    return db.runTransaction(async tx=>{
      const {root}=await authority(db,policy,tx,uid,input)
      return journal(tx,root,input,now())
    })
  }
  check(['ask','transfer','resolve'].includes(input.action))
  validate(input)
  if (input.action==='resolve') return db.runTransaction(async tx=>{
    const {s,view}=await authority(db,policy,tx,uid,input)
    permit(s,'own',input)
    permit(s,'conversation',input)
    await resolve(tx,s,view,input.source)
    return {valid:true}
  })
  const load=tx=>snapshot(db,policy,tx,uid,input,now())
  if (input.action==='transfer') return db.runTransaction(async tx=>{
    const {s}=await load(tx)
    return {spaceId:await thread(tx,s,input.destination)}
  })
  const {context,dependency,lease}=await db.runTransaction(async tx=>{
    const state=await load(tx)
    check(!policy.signal?.aborted,'cancelled')
    return {...state,lease:await begin(tx,state,input,now())}
  })
  if (lease.replay) return lease.replay
  const before=identity(context)
  async function current(tx) {
    const state=await load(tx)
    await verifyLease(tx,lease)
    check(dependency===state.dependency && identity(state.context)===before,'stale')
    return state
  }
  const deadline=now()+11500
  async function request(name) {
    const generate=inference({policy,name,now,validate:()=>db.runTransaction(current)})
    const raw=await generate(JSON.stringify({
      contents:[{role:'user',parts:[{text:JSON.stringify(context)}]}],
      generationConfig:{responseMimeType:'application/json',maxOutputTokens:1800},
    }),deadline)
    return readAnswer(parseResult(raw),name,input.latest)
  }
  try {
    let answer=await request(input.intent==='write'?'expressPrivately':'perspective')
    if (answer.next) answer=await request(answer.next)
    await db.runTransaction(async tx=>{
      const {view,root}=await current(tx)
      check(!policy.signal?.aborted,'cancelled')
      if (view.effective.history) {
        recordTurn(tx,root,input,answer,now())
        complete(tx,lease,answer)
      }
    })
    return {...answer,dependency}
  } catch (error) {
    await release(db,lease).catch(()=>{}) // A crashed worker's lease expires.
    throw error
  }
}
