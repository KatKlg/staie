// MARK: - Creative media jobs. Requests and caches are isolated by grant and generation.
import { randomUUID } from 'node:crypto'
import { check, fingerprint } from '../../contracts.mjs'
import { bounded } from '../../runtime/provider.mjs'
import { aiEpoch, scope, session } from './store.mjs'
import { inspect } from './media.mjs'
import { integer, label, row } from './types.mjs'

const limit=700*1024
function address(a,key,index) { return a.ref('outputs',fingerprint([key,index])) }

// Approval alone doesn't establish that a specific output can be produced.
export function canGenerate(policy,spec) {
  const adapter=policy.creativeMedia
  return !!(policy.enabled && spec && adapter?.approved===true && label(adapter.version,80) &&
    Array.isArray(adapter.types) && adapter.types.includes(spec.type) && (!adapter.supports || adapter.supports(spec)) && typeof adapter.send==='function' &&
    integer(adapter.dailyLimitMicros,1,Number.MAX_SAFE_INTEGER) &&
    integer(adapter.costMicros?.[spec.type]?.[spec.quality],1,Math.min(adapter.dailyLimitMicros,100000000)))
}

export async function resources(tx,a,entry,policy) {
  const {state,bundle}=entry
  const items=bundle.definition.assets || []
  if (!items.length) return []
  const refs=items.map((_,i)=>address(a,state.key,i))
  return (await tx.getAll(...refs)).map((snap,i)=>{
    const data=snap.data(), {type,purpose,stage,required}=items[i]
    return {type,purpose,stage,required,index:i,...(policy && {available:entry.epoch===aiEpoch(a.s) &&
      !!entry.epoch && canGenerate(policy,items[i])}),status:data?.status||'missing'}
  })
}

export async function assetCommand(db,tx,a,input,entry,policy,at) {
  const {payload:p,action}=input
  row(p,'key index')
  const spec=entry.bundle.definition.assets?.[p.index]
  check(spec && integer(p.index,0,3))
  const ref=address(a,p.key,p.index)
  const old=(await tx.get(ref)).data()
  if (action==='fetchAsset') {
    check(old?.status==='ready' && (entry.state.stage===spec.stage && entry.state.available<=at && entry.state.status==='playing'
      || entry.state.events.some(e=>e.stage===spec.stage)),'permission-denied')
    const data=(await tx.get(a.ref('generated',old.digest))).data()
    check(data && data.meta.digest===inspect(data.bytes,data.meta.mime).digest,'unavailable')
    return {mime:data.meta.mime,body:data.bytes.toString('base64')}
  }
  const task=db.doc('playJobs/'+ref.id)
  if (action==='cancelAsset') {
    check(old?.requestedBy===a.uid && old.status==='pending','stale')
    const lock=a.ref('generating',old.digest)
    if ((await tx.get(lock)).data()?.task===task.id) tx.delete(lock)
    tx.delete(task)
    tx.set(ref,{status:'cancelled'})
  } else {
    const epoch=aiEpoch(a.s)
    check(entry.state.status==='ready' && policy.enabled && epoch && epoch===entry.epoch,'permission-denied')
    const transport=policy.creativeMedia
    check(canGenerate(policy,spec),'unavailable')
    const digest=fingerprint([1,a.root.id,epoch,transport.version,spec])
    const cache=a.ref('generated',digest)
    const cached=await tx.get(cache)
    if (cached.exists) tx.set(ref,{status:'ready',digest})
    else {
      check(!old || ['failed','cancelled'].includes(old.status),'stale')
      const budget=db.doc('playBudgets/'+Math.floor(at/86400000))
      const [spent,lock]=await tx.getAll(budget,a.ref('generating',digest))
      const cost=transport.costMicros[spec.type]?.[spec.quality]
      const total=(spent.data()?.reserved||0)+cost
      check(integer(cost,1,100000000) && integer(total,1,transport.dailyLimitMicros),'capacity')
      check(!lock.exists || lock.data().until<=at,'capacity')
      tx.set(budget,{reserved:total})
      tx.set(lock.ref,{task:task.id,until:at+60000})
      tx.set(ref,{status:'pending',digest,requestedBy:a.uid})
      tx.set(task,{v:1,uid:a.uid,contactUid:input.contactUid,generation:a.root.id,at,epoch,
        adapter:transport.version,key:p.key,index:p.index,digest,token:randomUUID()})
    }
  }
  a.signal()
  return a.commit({key:p.key})
}

// No automatic retries of ambiguous charged work. A lost worker times out closed.
export async function generate(db,policy,ref) {
  const now=policy.now || Date.now
  const adapter=policy.creativeMedia
  const lease=randomUUID()
  const visit=async (tx,phase,result)=>{
    const job=(await tx.get(ref)).data()
    if (!job || phase==='begin' && job.at>now() || phase!=='begin' && job.lease!==lease) return
    const {key,index,uid,contactUid,generation,token,digest}=job
    const root=db.doc('playSpaces/'+generation)
    const lock=root.collection('generating').doc(digest)
    const owner=(await tx.get(lock)).data()
    const output=root.collection('outputs').doc(ref.id)
    const release=()=>{
      if (owner?.task===ref.id) tx.delete(lock)
      tx.delete(ref)
    }
    const fail=()=>{release();tx.set(output,{status:'failed'})}
    let a,entry
    try {
      a=await scope(db,tx,uid,{version:1,contactUid,generation,operationId:token,action:'mediaJob',payload:{}},policy)
      entry=await session(tx,a,key)
    } catch { return fail() }
    const spec=entry.bundle.definition.assets?.[index]
    if (!canGenerate(policy,spec) || job.adapter!==adapter.version || job.epoch!==aiEpoch(a.s) ||
        entry.state.status!=='ready' || !spec || owner?.task!==ref.id || job.lease && phase==='begin') {
      fail(); a.signal(); return
    }
    if (phase==='begin') {
      tx.update(ref,{lease,at:now()+30000})
      return {v:1,idempotencyKey:token,type:spec.type,purpose:spec.purpose,quality:spec.quality,
        brief:spec.brief,maximumBytes:limit,maximumSeconds:15}
    }
    if (result) {
      tx.set(a.ref('generated',digest),result)
      tx.set(output,{status:'ready',digest})
      release()
    } else fail()
    a.signal()
  }
  const request=await db.runTransaction(tx=>visit(tx,'begin'))
  if (!request) return
  let result
  try {
    const out=await bounded(signal=>adapter.send(request,signal),12000)
    check(out?.bytes?.length<=limit && out.safe===true && label(out.license,120))
    const meta=inspect(out.bytes,out.mime)
    check(meta.type===(request.type==='image'?'photo':'audio'))
    if (request.type==='sound') check(Number.isFinite(out.seconds) && out.seconds>0 && out.seconds<=15)
    result={v:1,meta,bytes:out.bytes,provider:adapter.version,license:out.license,scope:'shared',at:now()}
  } catch { result=null }
  await db.runTransaction(tx=>visit(tx,'finish',result))
}
export async function jobs(db,policy) {
  const active=await db.collection('playJobs').where('at','<=',(policy.now||Date.now)()).limit(2).get()
  await Promise.all(active.docs.map(d=>generate(db,policy,d.ref)))
}
