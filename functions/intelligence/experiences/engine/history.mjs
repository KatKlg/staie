// MARK: - Keep immutable completion identities outside the legacy rolling projection.
import { check, fingerprint, only } from '../../contracts.mjs'
import { validSources } from './store.mjs'
import { calendar } from './calendar.mjs'

const instant=value=>{
  const ms=typeof value==='string' && /T.*(Z|[+-]\d\d:\d\d)$/.test(value)?Date.parse(value):NaN
  return Number.isFinite(ms)?ms:null
}
const collection=(db,s)=>db.doc('playSpaces/'+s.state.generation).collection('completed')

// Preserve surviving shared data only. An incomplete legacy round is readable
// separately and is never plotted as a win or a completed game.
function legacy(s,item,exchange=false) {
  if (!item || typeof item!=='object') return
  const kind=exchange?'exchange':item.kind||'question'
  if (exchange) {
    if (item.playKey || item.status!=='completed' || !s.members.includes(item.fromId) ||
      !s.members.includes(item.toId) || item.generation && item.generation!==s.state.generation) return
    const key=fingerprint([kind,item.id||item])
    const {fromId,toId,content,reply,tier,progress,options,negotiation}=item
    return {v:1,key,kind,title:'Exchange',at:instant(item.completedAt||item.updatedAt),
      detail:{fromId,toId,text:content||options?.[tier]||'',reply:reply||'',tier:tier||null,
        progress:progress||[],negotiation:negotiation||[],options:options||null}}
  }
  const answers=Object.fromEntries(s.members.filter(uid=>item.answers?.[uid] && !item.answers[uid].sealed)
    .map(uid=>[uid,item.answers[uid]]))
  if (!Object.keys(answers).length) return
  const dates=Object.values(answers).map(a=>instant(a.createdAt))
  const complete=dates.length===2
  const at=kind==='question' && complete && dates.every(t=>t!==null)?Math.max(...dates):
    instant(item.round?.guessedAt||item.closedAt)
  const key=fingerprint([kind,item.id||item.date||item.text,answers])
  const round=item.round
  const detail={text:item.text||'',answers,closedAt:item.closedAt||null}
  if (kind==='twoTruths' && round?.state==='revealed') {
    const {statements,guess,lieIndex,fromUid,toUid}=round
    detail.round={statements:statements||[],guess:guess??null,lieIndex:lieIndex??null,fromUid:fromUid||null,toUid:toUid||null}
  }
  if (s.members.includes(item.fromUid)) detail.fromUid=item.fromUid
  return {v:1,key,kind,at:complete?at:null,partial:!complete,detail,
    title:kind==='twoTruths'?'Two truths and a lie':kind==='passBall'?'Pass ball':'Question'}
}

export function recordRound(db,tx,s,action,play,ex) {
  const item=action==='answer' && Object.keys(play.question.answers).length===2?play.question:
    ['reflect','guess'].includes(action)?play.archive.at(-1):action==='complete'?ex:null
  const entry=legacy(s,item,action==='complete')
  if (entry) tx.set(collection(db,s).doc(entry.key),entry)
}

// Bind the existing archive to the first adopted generation. Never import
// those same historical contributions again after unlink/relink. Each batch
// is transactional and restartable. Exchanges are append-only in the ledger.
export async function preserve(db,tx,s,play,ledger,includeLedger=false) {
  const ref=db.doc('playImports/'+fingerprint(s.room.path))
  const marker=(await tx.get(ref)).data()
  if (marker && marker.generation!==s.state.generation) return ()=>false
  let offset=marker?.offset||0
  const entries=[]
  if (!marker) {
    for (const e of Array.isArray(play.archive)?play.archive:[]) entries.push(legacy(s,e))
    if (Object.keys(play.question?.answers||{}).length===2) entries.push(legacy(s,play.question))
  }
  const old=ledger.exchanges||[]
  if (includeLedger) {
    const batch=old.slice(offset,offset+60)
    for (const e of batch) entries.push(legacy(s,e,true))
    offset+=batch.length
  }
  const unique=new Map(entries.filter(Boolean).map(e=>[e.key,e]))
  const docs=unique.size?await tx.getAll(...[...unique.keys()].map(k=>collection(db,s).doc(k))):[]
  // The caller can finish its transactional reads before flushing.
  return ()=>{
    if (!marker || marker.offset!==offset) tx.set(ref,{generation:s.state.generation,offset})
    for (const d of docs) if (!d.exists) tx.create(d.ref,unique.get(d.id))
    return includeLedger && offset<old.length
  }
}

export async function history(db,tx,a,p) {
  check(only(p,['month','zone','cursor','undated']))
  const {start,end,locate}=calendar(p.month,p.zone)
  const source=collection(db,a.s)
  let query=p.undated?source.where('at','==',null):source.where('at','>=',start).where('at','<',end)
  query=query.orderBy('at','asc')
  if (p.cursor) {
    const cursor=await tx.get(a.ref('completed',p.cursor))
    check(cursor.exists,'stale')
    query=query.startAfter(cursor)
  }
  const docs=(await tx.get(query.limit(41))).docs
  const allowed=await validSources(tx,a,docs.slice(0,40).map(doc=>doc.data()))
  const items=docs.slice(0,40).map(doc=>{
    if (!allowed(doc.data())) return null
    const {key,kind,at,title,exchangeId,partial,icon}=doc.data()
    return {key,kind,at,title,partial:!!partial,icon:exchangeId?'exchange':icon||null,
      ...(at!==null && locate(at))}
  })
  return {items:items.filter(Boolean),cursor:docs.length>40?docs[39].id:null}
}
