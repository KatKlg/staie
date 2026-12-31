import { observe } from '../initiative/state.mjs'
import { recordLearning } from '../knowledge/ingress.mjs'
// MARK: - Canonical source adapter
// Enabled for compatible workspaces only. No inference runs in this transaction.
import { advanceHead } from '../risk/delivery.mjs'
import { relationship, stamp } from '../auth/access.mjs'
import { check, fingerprint, id, only, text, version } from '../contracts.mjs'

const sourceKey = (scope, turnId) => fingerprint([scope.state.generation, scope.room.path, turnId])
const identity = (source, type, revision) => fingerprint([source, type, revision])
export function scopedTurn(turn, scope) {
  return turn?.authority?.generation === scope.state.generation && scope.members.includes(turn.user)
    && !turn.private && (!turn.visibility || turn.visibility === 'shared')
}

// The change record contains no text. Its sequence fences revisions that
// predate authorization, even when dispatch is delayed until after opt-in.
export function recordRevision(db, tx, scope, turn, type, revision, now, assisted=false) {
  const { state, room } = scope
  const source = sourceKey(scope, turn.id)
  const eventId = identity(source, type, revision)
  const sequence = state.sequence + 1
  const pendingIngress = !['delete','move'].includes(type) && scope.records.every(r=>r.permissions.risk)
    && (turn.kind !== 'voice' || (type !== 'create' && scope.records.every(r=>r.permissions.transcripts)))
    && (!!turn.text?.trim() || type === 'edit' || type === 'transcript')
  const metadata = { version, eventId, type, revision, sequence, actor: turn.user, threadId:turn.threadId,
    pendingIngress, purgeAt:new Date(now+30*86400000),
    contact: scope.members.find(uid => uid !== turn.user), generation: state.generation,
    ...(turn.kind === 'voice' && type === 'create' && scope.records[scope.index].permissions.transcribe
      && !turn.localTranscript && turn.storagePath && { processorRevision:scope.records[scope.index].revisions.transcribe }),
    turnId: turn.id, room: room.id, occurredAt: now, voice: turn.kind === 'voice' }
  if (pendingIngress || (type !== 'create' && scope.records.every(r=>r.permissions.risk)))
    advanceHead(db,tx,scope,turn.threadId,eventId,now)
  tx.update(scope.ref, { sequence })
  recordLearning(db,tx,scope,metadata,turn,assisted)
  observe(db,tx,scope,metadata,turn)
  tx.create(db.doc('sourceRevisions/' + eventId), metadata)
  return { generation: state.generation, revision, eventId, sequence,
    at:now,
    ...(turn.kind === 'voice' && {transcribed:type === 'transcript' || type === 'edit'}) }
}

// Only ordinary display and media fields can accompany an authored message.
// Never accept actor, clock, authority, private state or version history.
function metadata(uid, fields = {}) {
  const strings = ['time','dateLabel','senderTimeZone','mediaUrl','mediaType','storagePath','filename','promptSource']
  check(only(fields,[...strings,'senderUtcOffsetMinutes','durationSeconds','peaks']))
  for (const k of strings) if (fields[k] != null) check(typeof fields[k] === 'string' && fields[k].length <= 4096)
  if (fields.storagePath) check(fields.storagePath.startsWith('users/'+uid+'/media/')
    && /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,159}$/.test(fields.storagePath.split('/').slice(3).join('/')))
  if (fields.mediaUrl) check(fields.mediaUrl.startsWith('https://'))
  for (const key of ['senderUtcOffsetMinutes','durationSeconds']) if (fields[key] != null) check(Number.isFinite(fields[key]))
  if (fields.peaks != null) check(Array.isArray(fields.peaks) && fields.peaks.length <= 2048 && fields.peaks.every(Number.isFinite))
  return fields
}

export function commitRevision(db, uid, input, now = Date.now(), transcriptJob = null) {
  const { operationId, contactUid, turnId, threadId, type, expected, generation } = input
  check(only(input,['operationId','contactUid','turnId','threadId','type','expected','generation','text','kind','replyToId','display','editType','previousThreadId','starter','localTranscript','assisted']))
  check([operationId,turnId,threadId].every(id) && Number.isSafeInteger(expected) && expected >= 0)
  check(['create','edit','transcript','move','delete'].includes(type))
  check(['delete','move'].includes(type) || text(input.text,10000)
    || (type === 'create' && ['image','video'].includes(input.kind) && input.text === ''))
  if (type === 'move') check(id(input.previousThreadId))
  if (input.editType) check(['surface-edit','meaning-edit'].includes(input.editType))
  const display = metadata(uid,input.display)
  if (type === 'create' && input.kind === 'voice') check(input.text === '[Voice note]')
  check(input.replyToId == null || id(input.replyToId))
  return db.runTransaction(async tx => {
    const scope = await relationship(db,tx,uid,contactUid)
    check(scope.current && generation === scope.state.generation,'stale')
    const op = db.doc('sourceOperations/' + fingerprint([generation,uid,operationId]))
    const turnRef = scope.room.collection('turns').doc(turnId)
    const thread = scope.room.collection('threads').doc(threadId)
    const [prior,current,target] = await tx.getAll(op,turnRef,thread)
    const key = fingerprint(input)
    if (prior.exists) {
      check(prior.data().key === key,'stale')
      return prior.data().receipt
    }
    const original = current.data()
    let destination = target.data()
    if (!destination && ['create','move'].includes(type) && input.starter) {
      const {name,spaceId} = input.starter
      check(text(name,200) && id(spaceId))
      destination = {id:threadId,spaceId,name,topic:name,kind:'thread',state:'open',
        openQuestion:null,lastDiscussed:'just now',createdAt:new Date(now).toISOString()}
    }
    check(type === 'delete' || destination?.spaceId,'stale')
    if (type === 'create') {
      check(!current.exists && expected === 0 && ['text','voice','image','video'].includes(input.kind || 'text'),'stale')
      if (input.replyToId) {
        const quote = (await tx.get(scope.room.collection('turns').doc(input.replyToId))).data()
        check(quote?.threadId === threadId && !quote.private && (!quote.visibility || quote.visibility === 'shared'),'stale')
      }
    } else {
      check(scopedTurn(original,scope) && original.user === uid && original.threadId === (type === 'move' ? input.previousThreadId : threadId),'permission-denied')
      check(original.authority.revision === expected,'stale')
    }

    if (type === 'transcript') {
      const owner = scope.records[scope.index]
      check(original.kind === 'voice' && owner.permissions.transcribe && transcriptJob?.source === original.authority.eventId
        && transcriptJob.revision === owner.revisions.transcribe, 'permission-denied')
    }
    // Keep assistance provenance out of the shared turn. Edits and moves
    // cannot turn generated text into independent evidence. Missing source
    // history fails closed for learning alone.
    let assisted=input.assisted===true
    if (original?.kind==='text' && type!=='delete' && scope.state.knowledge) {
      const [source]=await tx.getAll(db.doc('sourceRevisions/'+original.authority.eventId),{fieldMask:['assisted']})
      assisted ||= !source.exists || source.data()?.assisted===true
    }
    if (!target.exists && destination) tx.create(thread,destination)
    const turn = original || { ...display, ...(input.localTranscript === true && {localTranscript:true}), id:turnId, user:uid, threadId, spaceId:destination.spaceId, editType:'original', kind:input.kind || 'text', text:input.text,
      createdAt:new Date(now).toISOString(), replyToId:input.replyToId || null, versions:[], reactions:{}, comments:[] }
    if (type === 'move') {
      if (scope.records.every(r=>r.permissions.risk)) advanceHead(db,tx,scope,original.threadId,null,now)
      Object.assign(turn,{threadId,spaceId:destination.spaceId})
    }
    const revision = expected + 1
    const receipt = recordRevision(db,tx,scope,turn,type,revision,now,assisted)
    if (type === 'delete') tx.delete(turnRef)
    else if (type === 'move') tx.set(turnRef,{...turn,authority:{...receipt,sequence:original.authority.sequence,
      ...(original.kind === 'voice' && {transcribed:original.authority.transcribed === true})}})
    else {
      const change = { id:revision, kind:type === 'create' ? 'original' : input.editType || type, text:input.text, createdAt:new Date(now).toISOString() }
      tx.set(turnRef,{ ...turn, text:input.text, authority:receipt, versions:[...turn.versions,change],
        ...(input.editType && {editType:input.editType}),
        ...(turn.kind === 'voice' ? {transcript:input.text} : {}) })
    }
    tx.create(op,{key,receipt})
    return receipt
  })
}

// MARK: - At-least-once ingest. No provider or queue call in the writer.
export function ingest(db, eventId, now = Date.now()) {
  check(id(eventId))
  return db.runTransaction(async tx => {
    const ref = db.doc('aiEvents/' + eventId)
    const [source,existing] = await tx.getAll(db.doc('sourceRevisions/' + eventId),ref)
    if (existing.exists) return existing.data().status
    const event = source.data()
    check(event?.eventId === eventId,'stale')
    if (event.type === 'delete' || event.type === 'move') return 'invalidated'
    if (!event.pendingIngress) return 'ineligible'
    const acknowledge = () => tx.update(source.ref,{pendingIngress:false})
    let s
    try { s = await relationship(db,tx,event.actor,event.contact) }
    catch (error) {
      if (error.code !== 'permission-denied') throw error
      acknowledge()
      tx.create(ref,{...event,status:'revoked',finishedAt:now})
      return 'revoked'
    }
    const grant = stamp(s,'risk')
    if (!s.current || grant.generation !== event.generation || grant.watermark >= event.sequence
      || !s.records.every(r => r.permissions.risk) || (event.voice && (event.type === 'create'
        || !s.records.every(r => r.permissions.transcripts && r.watermarks.transcripts < event.sequence)))) {
      acknowledge()
      tx.create(ref,{...event,status:'revoked',finishedAt:now})
      return 'revoked'
    }
    const current = (await tx.get(s.room.collection('turns').doc(event.turnId))).data()
    const status = current?.authority?.eventId !== eventId ? 'superseded'
      : now >= event.occurredAt + 30000 ? 'expired' : 'pending'
    acknowledge()
    tx.create(ref,{ ...event, pendingIngress:false, status, grant, ...(event.voice ? {voiceGrant:stamp(s,'transcripts')} : {}) })
    if (status === 'pending') tx.create(db.doc('aiWork/' + eventId),{
      version, purgeAt:event.purgeAt, lane:'immediate', status:'ready', nextEligibleAt:now, expiresAt:event.occurredAt + 30000, attempts:0 })
    return status
  })
}
