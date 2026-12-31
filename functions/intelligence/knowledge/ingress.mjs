import { fingerprint } from '../contracts.mjs'
import { day, partition, change } from './scope.mjs'

// A marker is written with the canonical change. Never derive authorship
// from client-side game state or a legacy array of messages.
export function recordLearning(db,tx,s,event,turn,assisted=false) {
  if (assisted) event.assisted=true
  const root=partition(db,s)
  if (!root) return
  const {type,eventId,occurredAt,sequence}=event
  const invalidate=type!=='create'
  const eligible=!['move','delete'].includes(type) && !assisted && !turn.promptSource
    && (turn.kind==='text' || (event.voice && invalidate && s.records.every(r=>r.permissions.transcripts)))
  if (!eligible && !invalidate) return
  if (invalidate) change(tx,root)
  const workId=fingerprint(['learn',eventId])
  event.learningScope=root.id
  event.excluded=!eligible
  tx.create(db.doc('aiWork/'+workId),{version:1,lane:'learning',eventId,sequence,status:'ready',attempts:0,
    nextEligibleAt:occurredAt,expiresAt:occurredAt+day,purgeAt:new Date(occurredAt+30*day)})
}
