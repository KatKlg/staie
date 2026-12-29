import { manage } from './knowledge/claims.mjs'
// MARK: - One server router
import { privateSupport } from './risk/delivery.mjs'
import { candidate } from './risk/assessment.mjs'
import { controls, permit, projection, relationship } from './auth/access.mjs'
import { check, Fault, id, only, reason, text, version } from './contracts.mjs'
import { commitRevision } from './events/revisions.mjs'
import { snapshot, identity } from './context.mjs'
import { route } from './runtime/registry.mjs'
import { inference, bounded } from './runtime/provider.mjs'
import { result } from './runtime/results.mjs'
import { authorizedSources } from '../assistance/pipeline.mjs'
import { generateOpportunity } from '../assistance/generate.mjs'
import { operations, requestsWording } from '../assistance/contract.mjs'

const envelope = ['version','generation','controlRevision','contactUid']
function select(operation,input) {
  if (operation === 'activity') {
    check(only(input,[...envelope,'task',...(input.task === 'teachMe' ? ['topic'] : [])]))
    check(typeof input.task === 'string' && route(input.task).purpose === 'activities')
    if (input.task === 'teachMe') check(text(input.topic,280))
    return input.task
  }
  check(operation === 'chat' && only(input,[...envelope,'mode','operation','headId','focusId','threadId',
    'focusRevision','revision','draft','earlierIds','recentSkills','instruction','original','selected','previous','trail','own','language']))
  check(operations.includes(input.operation))
  if (input.own === true) {
    check(requestsWording(input.operation) && input.operation !== 'rephrase')
    return 'own'
  }
  if (['incoming','pause','draft'].includes(input.mode)) {
    check(input.operation === 'guide')
    return 'incoming'
  }
  return requestsWording(input.operation) ? 'express' : 'guide'
}

// Validate evidence before handing a model response to the existing chat
// renderer. Its older compatibility parser strips unsupported references.
function checkedChat(context) {
  const sources = authorizedSources(context)
  const ids = new Set([...context.messages,...context.earlier,context.focus,context.replyContext?.target]
    .filter(Boolean).map(turn => turn.id))
  return json => {
    const raw = JSON.parse(json)
    check(only(raw,['available','recognise','personalise','guide','express','connection','candidates']),'invalid-result')
    if (raw.recognise) check(Array.isArray(raw.recognise.references)
      && raw.recognise.references.every(id => ids.has(id)),'invalid-result')
    if (raw.personalise) check(Array.isArray(raw.personalise.sources)
      && raw.personalise.sources.every(key => sources.includes(key)),'invalid-result')
    return json
  }
}

async function execute(db, policy, uid, name, input) {
  const task = route(name)
  const now = policy.now || Date.now
  check(policy.enabled && input.version === version, 'unavailable')
  const load = () => snapshot(db,task,uid,input,now(),policy.knowledge===true)
  let fingerprint
  const validate = async () => {
    check(policy.enabled && identity(await load()) === fingerprint, 'stale')
  }
  const generate = inference({ policy, name, validate, now })
  const context = await load()
  fingerprint = identity(context)
  let output, failure
  try {
    if (['chat','own'].includes(task.view)) {
      const { evidence, ...idea } = await generateOpportunity(context,generate,checkedChat(context),now)
      output = idea
    } else {
      const response = await generate(JSON.stringify({
        contents:[{role:'user',parts:[{text:JSON.stringify(context)}]}],
        generationConfig:{ responseMimeType:'application/json', maxOutputTokens:task.view === 'risk' ? 2400 : 1200 },
      }))
      output = result(task.schema,response,context)
    }
    if (name==='learn' && policy.knowledge) return {source:context,answer:output,dependency:context.knowledgeRevision}
    return name === 'risk' ? { assessment:output, identity:fingerprint } : output
  } catch (error) {
    failure = error instanceof Fault ? reason(error) : 'invalid-result'
    throw new Fault(failure)
  } finally {
    policy.observe?.({ task:name, schema:task.schema, outcome:output?.available === false ? 'quiet'
      : output ? 'validated' : failure })
  }
}

// Future workers enter here with trusted event/session references. A client
// cannot name any of these lanes via the generic callable.
export function runTask(db, policy, uid, name, input) {
  check(['risk','learn','perspective','continuity'].includes(name),'invalid-route')
  return execute(db,policy,uid,name,input)
}

// Separate processor. Only a file in the authenticated uploader's private
// storage tree can be requested. No chat, inference pack or transcript grant.
async function transcribe(db, policy, uid, input) {
  check(only(input,[...envelope,'file']) && typeof input.file === 'string'
    && /^[A-Za-z0-9_-]{1,160}\.[a-zA-Z0-9]{1,8}$/.test(input.file))
  const processor = policy.transcription
  check(processor?.approved === true,'unavailable')
  const validate = () => db.runTransaction(async tx => {
    check(policy.enabled && processor.approved,'unavailable')
    permit(await relationship(db,tx,uid,input.contactUid),'transcribe',input)
  })
  await validate()
  const transcript = await bounded(signal => processor.readAndTranscribe(
    `users/${uid}/media/${input.file}`,signal),11500)
  await validate()
  check(transcript === null || text(transcript,10000),'invalid-result')
  return { text:transcript }
}

// The source service, never a public caller, can turn an authorized audio
// result into a new revision. Both reads and the final write fence edits.
export async function completeVoice(db,policy,event) {
  if (!event?.processorRevision || !policy.enabled || !policy.writer || !policy.transcription?.approved) return
  const {actor,contact,threadId,turnId,generation,eventId,revision} = event
  const input = await db.runTransaction(async tx => {
    const scope = await relationship(db,tx,actor,contact)
    const view = projection(scope,scope.index)
    if (!scope.current || generation !== view.generation || !view.effective.transcribe
      || scope.records[scope.index].revisions.transcribe !== event.processorRevision) return
    const turn = (await tx.get(scope.room.collection('turns').doc(turnId))).data()
    if (turn?.authority?.eventId !== eventId || !turn.storagePath?.startsWith('users/'+actor+'/media/')) return
    return {version,generation,controlRevision:view.scopeRevision,contactUid:contact,file:turn.storagePath.split('/').at(-1)}
  })
  if (!input) return
  const result = await transcribe(db,policy,actor,input)
  if (result.text && policy.enabled && policy.writer) return commitRevision(db,actor,{
    generation,threadId,turnId,type:'transcript',expected:revision,contactUid:contact,
    operationId:'audio_'+eventId,text:result.text,
  },(policy.now || Date.now)(),{source:eventId,revision:event.processorRevision})
}

export async function handle(db, policy, operation, uid, input) {
  check(uid,'unauthenticated')
  check(policy.enabled || operation === 'revision','unavailable')
  check(input?.version === version)
  if (operation === 'knowledge') {
    check(policy.knowledge,'unavailable')
    return manage(db,uid,input,(policy.now || Date.now)())
  }
  if (operation === 'support') {
    check(policy.immediate,'unavailable')
    return privateSupport(db,uid,input,(policy.now || Date.now)())
  }
  if (operation === 'draftRisk') {
    check(policy.immediate && only(input,[...envelope,'draft','draftRevision','threadId','replyToId'])
      && text(input.draft,10000) && Number.isSafeInteger(input.draftRevision)
      && (input.threadId == null || id(input.threadId)) && (input.replyToId == null || id(input.replyToId)))
    const result = await execute(db,policy,uid,'draftRisk',input)
    return {revision:input.draftRevision, cue:candidate(result,'author')}
  }
  if (operation === 'revision') {
    check(policy.writer && input.type !== 'transcript','permission-denied')
    const { version: schema, ...change } = input
    return commitRevision(db,uid,change,(policy.now || Date.now)())
  }
  if (operation === 'controls') {
    const { version: schema, ...change } = input
    return controls(db,uid,change,policy)
  }
  if (operation === 'transcription') return transcribe(db,policy,uid,input)
  const name = select(operation,input)
  try {
    return await execute(db,policy,uid,name,input)
  } catch (error) {
    if (reason(error) === 'stale' && operation === 'chat') return { available:false, stale:true }
    throw error
  }
}
