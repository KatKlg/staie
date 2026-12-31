// MARK: - Shared designs use an existing creative window and a separate public projection.
import { check, fingerprint } from '../../contracts.mjs'
import { projection } from '../../auth/access.mjs'
import { inspect, context, binding } from '../../initiative/context.mjs'
import { attention, foreground, quiet, workRef } from '../../initiative/state.mjs'
import { aiEpoch } from './store.mjs'

const pointer=(db,id)=>db.doc('playOffers/'+id)
export async function both(db,tx,policy,state,at,offered=false) {
  const {s,w,defer}=state
  if (defer || !policy.engine || !policy.experiences || !aiEpoch(s) ||
      w.kind!=='creative' || !['activity','openness','discovery','occasion','change'].includes(w.origin) ||
      (['activity','openness'].includes(w.origin)?w.claim || w.source:!!w.source===!!w.claim)) return false
  const i=1-s.index, other=s.members[i], peer=s.records[i], view=projection(s,i)
  if (!view.effective.receiveInitiative || peer.timing?.role==='participate' || quiet(peer.timing,at)) return false
  const [load,fg]=await tx.getAll(attention(db,other),foreground(db,{...s,index:i}))
  if (!offered && load.data()?.until>at || fg.data()?.until>at && fg.data()?.work!==w.id) return false
  if (policy.immediate && view.effective.risk && (await tx.get(db.collection('aiSignals/'+other+'/links/'+w.owner+'/riskSignals')
    .where('expiresAt','>',at).limit(1))).size) return false
  return true
}

export async function guardWindow(db,tx,policy,work,at) {
  const state=await inspect(db,tx,policy,work,at)
  check(await both(db,tx,policy,state,at),'stale')
  const ctx=await context(db,tx,policy,state)
  check(binding(state,ctx)===work.identity,'stale')
  // Only an authorized shared source, never A11's private recipient plan or preferences.
  const source=work.source && ctx.messages.find(m=>m.id===work.source.eventId)
  const claim=work.claim && ['K01','K02','K03','K04'].flatMap(k=>ctx.knowledge?.[k]||[]).find(c=>c.id===work.claim.id)
  return {sequence:state.s.state.sequence,opening:{origin:work.origin,...(source && {message:source}),...(claim && {claim})}}
}

export function announce(db,tx,a,work,expiresAt,at) {
  const until=Math.min(expiresAt,work.expiresAt), generation=a.root.id
  const item={key:a.key,id:work.id,until,epoch:aiEpoch(a.s),purgeAt:new Date(until)}
  tx.set(pointer(db,generation),item)
  tx.update(workRef(db,work.id),{status:'offered',lease:null,offeredAt:at})
  for (const [index,owner] of a.s.members.entries()) {
    const stop=at+30*60000
    tx.set(attention(db,owner),{until:stop,purgeAt:new Date(stop)})
    tx.set(foreground(db,{...a.s,index}),{work:work.id,until:stop,purgeAt:new Date(stop)})
    const reference=fingerprint([work.id,owner,generation,'play'])
    tx.set(db.doc('aiDeliveries/'+reference),{owner,contactUid:a.s.members[1-index],id:work.id,
      generation,play:a.key,expiresAt:until,purgeAt:new Date(until)})
  }
}
export async function offeredPlay(db,tx,policy,generation,at,reference) {
  const p=(await tx.get(pointer(db,generation))).data()
  if (!p || p.until<=at || (reference && reference!==p.key)) return null
  const state=await inspect(db,tx,policy,p,at,true)
  if (state.s.state.generation!==generation || aiEpoch(state.s)!==p.epoch ||
      !await both(db,tx,policy,state,at,true)) return null
  if (state.w.claim || state.w.source) await context(db,tx,policy,state)
  const entry=(await tx.get(db.doc('playSpaces/'+generation+'/sessions/'+p.key))).data()
  if (entry?.state.status!=='ready' || entry.exchangeId) return null
  const {title,premise}=(await tx.get(db.doc('playSpaces/'+generation+'/collection/'+p.key))).data()
  return {key:p.key,title,premise,until:p.until}
}
