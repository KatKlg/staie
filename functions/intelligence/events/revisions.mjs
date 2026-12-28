// MARK: - Canonical source adapter
// M1 exercises this server writer in isolated integrations. Production clients
// keep ordinary sync until all writers can participate in the M2 cutover.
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
export function recordRevision(db, tx, scope, turn, type, revision, now) {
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
    turnId: turn.id, room: room.id, occurredAt: now, voice: turn.kind === 'voice' }
  advanceHead(db,tx,scope,turn.threadId,eventId)
  tx.update(scope.ref, { sequence })
  tx.create(db.doc('sourceRevisions/' + eventId), metadata)
  return { generation: state.generation, revision, eventId, sequence,
    ...(turn.kind === 'voice' && {transcribed:type === 'transcript' || type === 'edit'}) }
}

export function commitRevision(db, uid, input, now = Date.now(), transcriptJob = null) {
  const { operationId, contactUid, turnId, threadId, type, expected, generation } = input
  check(only(input,['operationId','contactUid','turnId','threadId','type','expected','generation','text','kind','replyToId']))
  check([operationId,turnId,threadId].every(id) && Number.isSafeInteger(expected) && expected >= 0)
  check(['create','edit','transcript','delete'].includes(type))
  check(type === 'delete' || text(input.text,10000))
  if (type === 'create' && input.kind === 'voice') check(input.text === '[Voice note]')
  check(input.replyToId == null || id(input.replyToId))
  return db.runTransaction(async tx => {
    const scope = await relationship(db,tx,uid,contactUid)
    check(scope.current && generation === scope.state.generation,'stale')
    const op = db.doc('sourceOperations/' + fingerprint([generation,uid,operationId]))
    const turnRef = scope.room.collection('turns').doc(turnId)
    const thread = scope.room.collection('threads').doc(threadId)
    const [prior,current,target] = await tx.getAll(op,turnRef,thread)
    const key = fingerprint([type,turnId,threadId,expected,input.text,input.kind,input.replyToId])
    if (prior.exists) {
      check(prior.data().key === key,'stale')
      return prior.data().receipt
    }
    const original = current.data()
    check(target.exists && target.data().spaceId,'stale')
    if (type === 'create') {
      check(!current.exists && expected === 0 && ['text','voice'].includes(input.kind || 'text'),'stale')
      if (input.replyToId) {
        const quote = (await tx.get(scope.room.collection('turns').doc(input.replyToId))).data()
        check(scopedTurn(quote,scope) && quote.threadId === threadId,'stale')
      }
    } else {
      check(scopedTurn(original,scope) && original.user === uid && original.threadId === threadId,'permission-denied')
      check(original.authority.revision === expected,'stale')
    }
    if (type === 'edit') check(original.kind === 'text','permission-denied')
    if (type === 'transcript') {
      const owner = scope.records[scope.index]
      check(original.kind === 'voice' && owner.permissions.transcribe && transcriptJob?.source === original.authority.eventId
        && transcriptJob.revision === owner.revisions.transcribe, 'permission-denied')
    }
    const turn = original || { id:turnId, user:uid, threadId, spaceId:target.data().spaceId, kind:input.kind || 'text', text:input.text,
      createdAt:new Date(now).toISOString(), replyToId:input.replyToId || null, versions:[], reactions:{}, comments:[] }
    const revision = expected + 1
    const receipt = recordRevision(db,tx,scope,turn,type,revision,now)
    if (type === 'delete') tx.delete(turnRef)
    else {
      const change = { id:revision, kind:type === 'create' ? 'original' : type, text:input.text, createdAt:new Date(now).toISOString() }
      tx.set(turnRef,{ ...turn, text:input.text, authority:receipt, versions:[...turn.versions,change],
        ...(turn.kind === 'voice' && type !== 'create' ? {transcript:input.text} : {}) })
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
