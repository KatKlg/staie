// MARK: - E02 authority. A private choice never enters a shared partition key.
import { randomUUID } from 'node:crypto'
import { check, fingerprint } from '../contracts.mjs'

export const day = 86400000
export const clock = policy => (policy.now || Date.now)()
export function partition(db,s,audience='shared',index=s.index) {
  const personal = audience==='private'
  check(personal || audience==='shared')
  const rows = personal ? [s.records[index]] : s.records
  const purpose = personal ? 'learning' : 'sharedLearning'
  if (!s.state.knowledge || !rows.every(r=>r.permissions[purpose])) return null
  const owner = personal ? s.members[index] : null
  const key = fingerprint([s.state.generation,audience,owner,rows.map(r=>r.revisions[purpose])])
  return db.doc('aiKnowledge/'+key)
}

export function change(tx,root) {
  tx.set(root,{version:1,revision:randomUUID()},{merge:true})
}
export function notifyChange(db,tx,s,visibility) {
  const members=visibility==='shared' ? s.members : [s.members[s.index]]
  for (const owner of members) {
    const peer=s.members.find(uid=>uid!==owner)
    tx.set(db.doc('aiViews/'+owner+'/links/'+peer),{memoryRevision:randomUUID()},{merge:true})
  }
}
export const revision = async (tx,root)=>(await tx.get(root)).data()?.revision || 'initial'

export function retire(db,tx,root) {
  if (root) tx.set(db.doc('aiInvalidations/'+root.id),{partition:root.id,at:Date.now()})
}

// Cleanup targets an immutable, retired grant namespace, never the active link.
export async function eraseRetired(db,record) {
  if (!record?.exists) return
  const {partition:key} = record.data()
  check(/^[0-9a-f]{64}$/.test(key) && record.id===key)
  await db.recursiveDelete(db.doc('aiKnowledge/'+key))
  await record.ref.delete()
}

export const sharedAllowed = s=>s.records.every(r=>r.permissions.sharedLearning)
export const evidenceRef = (root,visibility,key)=>root.collection(visibility==='private'?'aiPrivateEvidence':'aiSharedEvidence').doc(key)

export function legacy(record) {
  if (record?.generated || record?.analysis || record?.hidden || record?.private) return 'excluded'
  return record?.author && record?.createdAt ? 'tentative' : 'unknown'
}
