// MARK: - Authenticated private binary store. Byte payloads never enter room state or AI.
import { createHash } from 'node:crypto'
import { check, fingerprint } from '../../contracts.mjs'
import { media, row } from './types.mjs'
import { session } from './store.mjs'
import { ruleAt } from './play.mjs'

const megabyte=1024*1024
const chunk=384*1024
const matches=(data,signature,offset=0)=>data.subarray(offset,offset+signature.length).equals(Buffer.from(signature,'latin1'))
export function inspect(data,mime) {
  check(Buffer.isBuffer(data) && data.length>=32 && data.length<=4*megabyte)
  const png=mime==='image/png' && matches(data,'\x89PNG\r\n\x1a\n') && matches(data,'IHDR',12) &&
    matches(data,'IEND',data.length-8) && data.readUInt32BE(16)*data.readUInt32BE(20)<=16000000
  const jpeg=mime==='image/jpeg' && matches(data,'\xff\xd8\xff') && matches(data,'\xff\xd9',data.length-2)
  const webp=mime==='image/webp' && matches(data,'RIFF') && matches(data,'WEBP',8)
  const audio=mime==='audio/wav' && matches(data,'RIFF') && matches(data,'WAVE',8)
    || mime==='audio/webm' && matches(data,'\x1aE\xdf\xa3') && data.subarray(0,128).includes('webm')
    || mime==='audio/ogg' && matches(data,'OggS')
    || mime==='audio/mpeg' && (matches(data,'ID3') || data[0]===255 && (data[1]&224)===224)
    || mime==='audio/mp4' && matches(data,'ftyp',4)
  check(png || jpeg || webp || audio)
  return {type:audio?'audio':'photo',mime,digest:createHash('sha256').update(data).digest('hex'),size:data.length}
}

function chunks(ref,size) {
  return Array.from({length:Math.ceil(size/chunk)},(_,i)=>ref.collection('parts').doc(String(i)))
}

export async function upload(tx,a,p,now) {
  row(p,'key mime body expected')
  const {bundle,state}=await session(tx,a,p.key)
  check(state.status==='playing' && state.available<=now && (!state.deadline || now<state.deadline)
    && p.expected===state.revision && typeof p.body==='string' && p.body.length<6*megabyte,'stale')
  const data=Buffer.from(p.body,'base64')
  check(data.toString('base64')===p.body)
  const meta=inspect(data,p.mime)
  check(ruleAt(state,bundle).control===meta.type)
  const ref=a.ref('media',a.key)
  chunks(ref,data.length).forEach((part,i)=>tx.create(part,{bytes:data.subarray(i*chunk,(i+1)*chunk)}))
  queueDisposal(tx,a,a.key,now+86400000)
  tx.create(ref,{...meta,v:1,session:p.key,player:a.player,stage:state.stage,round:state.round,final:true,at:now})
  return a.commit({file:a.key})
}

export async function files(tx,a,state,bundle,input) {
  if (input.action!=='submit' || !media.includes(ruleAt(state,bundle).control)) return new Map()
  check(Array.isArray(input.values) && input.values.length>0 && input.values.length<=8)
  const rows=await tx.getAll(...input.values.map(key=>a.ref('media',key)))
  return new Map(rows.map(d=>{
    const f=d.data()
    check(f?.final && f.stage===state.stage && f.round===state.round && !f.used,'stale')
    return [d.id,f]
  }))
}

export async function download(tx,a,p) {
  row(p,'key file')
  const {state}=await session(tx,a,p.key)
  const item=state.rows.find(r=>r.media && r.value===p.file)
  check(item && (item.public || item.player===a.player),'permission-denied')
  const ref=a.ref('media',p.file)
  const file=(await tx.get(ref)).data()
  check(file?.session===p.key && file.final && file.used && file.digest===item.media,'stale')
  const parts=await tx.getAll(...chunks(ref,file.size))
  const data=Buffer.concat(parts.map(doc=>doc.data().bytes))
  check(inspect(data,file.mime).digest===file.digest)
  return {mime:file.mime,body:data.toString('base64')}
}

const cleanup=(db,generation,key)=>db.doc('playDisposals/'+fingerprint([generation,key]))
function queueDisposal(tx,a,key,at) {
  tx.set(cleanup(a.root.firestore,a.root.id,key),{generation:a.root.id,key,at})
}
export function attach(tx,a,key) {
  tx.delete(cleanup(a.root.firestore,a.root.id,key))
  tx.update(a.ref('media',key),{used:true})
}
// An upload abandoned before commit or removed on withdrawal/expiry cannot
// stay orphaned. Deletion of its chunks and the index is a single transaction.
export function discardSealed(tx,a,state,now) {
  for (const r of state.rows) if (r.media && !r.public) queueDisposal(tx,a,r.value,now)
}
export async function collect(db,now) {
  const expired=await db.collection('playDisposals').where('at','<=',now).limit(16).get()
  for (const item of expired.docs) await db.runTransaction(async tx=>{
    const row=(await tx.get(item.ref)).data()
    if (!row || row.at>now) return
    const ref=db.doc('playSpaces/'+row.generation+'/media/'+row.key)
    const file=(await tx.get(ref)).data()
    if (file) destroy(tx,ref,file)
    tx.delete(item.ref)
  })
}

export function destroy(tx,ref,meta) {
  for (const part of chunks(ref,meta.size)) tx.delete(part)
  tx.delete(ref)
}
