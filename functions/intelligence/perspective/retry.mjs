// MARK: - History-only retry arbitration. No dialogue in the receipt.
import { randomUUID } from 'node:crypto'
import { check, fingerprint } from '../contracts.mjs'

const keyFor=input=>fingerprint(['history',input.sessionId,input.turnId])
const receipt=(root,key)=>root.collection('perspectiveReceipts').doc(key)
const leaseMs=30000 // Callable timeout, longer than the entire generation budget.

export async function begin(tx,state,input,now) {
  if (!state.view.effective.history) return {}
  const key=keyFor(input)
  const ref=receipt(state.root,key)
  const request=fingerprint([input,state.dependency])
  const prior=(await tx.get(ref)).data()
  if (prior) {
    check(!prior.closed,'cancelled')
    check(prior.request===request,'stale')
    if (prior.done) {
      const row=(await tx.get(state.root.collection('perspectiveEntries').doc(key))).data()
      check(row?.kind==='history','stale')
      // Optional expression text is transient, even with history enabled.
      return {replay:{answer:row.answer,...prior.flags,dependency:state.dependency}}
    }
    check(prior.until<=now,'capacity')
  }
  const token=randomUUID()
  tx.set(ref,{request,token,until:now+leaseMs})
  return {ref,token,request}
}

export async function verifyLease(tx,lease) {
  if (lease.ref) check((await tx.get(lease.ref)).data()?.token===lease.token,'cancelled')
}

export function complete(tx,lease,answer) {
  const {canWord,memory,wording}=answer
  const flags={...(canWord && {canWord}),...(memory && {memory}),...(wording && {regenerate:true})}
  tx.set(lease.ref,{request:lease.request,done:true,flags})
}

export async function release(db,lease) {
  if (!lease.ref) return
  await db.runTransaction(async tx=>{
    if ((await tx.get(lease.ref)).data()?.token===lease.token) tx.delete(lease.ref)
  })
}

// A cancellation that wins the race with a pending write fences that writer.
// A completed answer is removed only through the owner's delete control.
export async function cancel(tx,root,input) {
  const ref=receipt(root,keyFor(input))
  if (!(await tx.get(ref)).data()?.done) tx.set(ref,{closed:true})
}
export function forget(tx,root,key) {
  tx.set(receipt(root,key),{closed:true})
}
