// MARK: - Owner archives. A separate generation namespace supports the same
// unlink erasure as learning without ever making an archive a knowledge source.
import { check, fingerprint, id, only, text } from '../contracts.mjs'
import { forget } from './retry.mjs'
import { envelope } from './contracts.mjs'

export function journalRoot(db,s,uid) {
  return db.doc('aiKnowledge/'+fingerprint(['perspective',s.state.generation,uid]))
}

export function recordTurn(tx,root,input,answer,now) {
  // Save just this completed interaction. Never backfill previous turns,
  // attachments, edited previews, transient wording or the chat draft.
  const key=fingerprint(['history',input.sessionId,input.turnId])
  tx.create(root.collection('perspectiveEntries').doc(key),{
    session:input.sessionId,kind:'history',at:now,question:input.latest,answer:answer.answer,
  })
}

export async function journal(tx,root,input,now) {
  const entries=root.collection('perspectiveEntries')
  const {action,entryId,cursor,note}=input
  if (action==='saveNote') {
    check(only(input,[...envelope,'entryId','note']) && id(entryId) && text(note,3000))
    const ref=entries.doc(fingerprint(['note',entryId]))
    const prior=(await tx.get(ref)).data()
    if (prior) check(prior.note===note,'stale')
    else tx.create(ref,{kind:'note',at:now,note})
    return {saved:true}
  }
  if (action==='delete') {
    check(only(input,[...envelope,'entryId']) && id(entryId))
    const entry=entries.doc(entryId)
    if ((await tx.get(entry)).data()?.kind==='history') forget(tx,root,entryId)
    tx.delete(entry)
    return {deleted:true}
  }
  check(action==='review' && only(input,[...envelope,'cursor']) && (cursor===undefined || id(cursor)))
  let page=entries.orderBy('at','desc')
  if (cursor) {
    const after=await tx.get(entries.doc(cursor))
    check(after.exists,'stale')
    page=page.startAfter(after)
  }
  const {docs}=await tx.get(page.limit(13))
  return {entries:docs.slice(0,12).map(row=>({id:row.id,...row.data()})),cursor:docs.length>12?docs[11].id:null}
}
