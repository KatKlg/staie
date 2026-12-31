// MARK: - Completed plays and versioned, jointly authored creations.
import { check } from '../../contracts.mjs'
import { partition, change, notifyChange, evidenceRef } from '../../knowledge/scope.mjs'
import { contributionRef } from '../../knowledge/activity.mjs'
import { cardAt } from './play.mjs'
import { pin } from './types.mjs'
import { aiEpoch } from './store.mjs'
import { destroy } from './media.mjs'

export function finish(tx,a,state,bundle,lineage={}) {
  const {key,pins,finished}=state
  const created=bundle.mechanic.result==='create'
  tx.create(a.ref('completed',key),{v:1,key,kind:'experience',title:bundle.definition.title,
    icon:bundle.definition.needs.includes('camera')?'photos':bundle.definition.needs.includes('sound')?'music':
      created?'teachMe':bundle.mechanic.result==='race'?'prompt':'silly',
    lineage,pins,at:finished,creation:created})
  if (!created) return
  const event=state.events.find(e=>cardAt(e,bundle).scene)
  const scene=event?structuredClone(cardAt(event,bundle).scene):null
  const layers=state.rows.filter(r=>r.public && !r.removed).map(({id,player,author,control,revision})=>
    ({id,owner:author==='human'?player:'ai',control,revision}))
  if (scene) for (const r of state.rows) {
    if (r.control==='move' && r.stage===event.stage && r.round===event.round)
      scene.nodes[r.value.node].position=r.value.position
  }
  tx.create(a.ref('creations',key),{v:1,id:key,version:pin('creation',[pins,layers,scene]),scope:'shared',
    layers,scene,lineage,at:finished,
    epoch:state.rows.every(r=>r.author==='ai'||r.epoch===aiEpoch(a.s))?aiEpoch(a.s):null,title:bundle.definition.title})
}

// Remove the original contribution and its dependent evidence in the same commit.
// Scores remain historical. Removed material cannot become a resource for a new play.
export async function remove(tx,a,entry,contribution) {
  const {state,ref}=entry
  const target=state.rows.find(r=>r.id===contribution)
  check(target && !target.removed && target.player===a.player && target.author==='human','permission-denied')
  check(['complete','withdrawn','expired'].includes(state.status),'stale')
  const root=partition(a.root.firestore,a.s)
  const source=root && target.evidence && target.learning
  const claims=source?await tx.get(root.collection('aiClaims').where('source.eventId','==',target.evidence)) : null
  const media=target.media && a.ref('media',target.value)
  const file=media && (await tx.get(media)).data()
  if (file) destroy(tx,media,file)
  if (source) {
    tx.delete(contributionRef(root,target.evidence))
    for (const snap of claims.docs) {
      const row=snap.data()
      if (row.evidenceId) tx.delete(evidenceRef(root,row.visibility,row.evidenceId))
      tx.delete(snap.ref)
    }
    change(tx,root)
    notifyChange(a.root.firestore,tx,a.s,'shared')
  }
  // A later hosted line could quote this move. Withhold dependent generated
  // material on deletion without rewriting the other person's contribution.
  const later=r=>r.stage>target.stage || r.stage===target.stage && r.round>target.round
  state.hosts=state.hosts.filter(h=>!later(h))
  for (const r of state.rows) if (r.author==='ai' && later(r)) {
    delete r.idea
    r.value=null
    r.removed=true
  }
  // Position slots store a copy of the last resolved move. Drop that copy
  // only if this contribution still owns it, even when two coordinates match.
  if (target.control==='move') {
    const stages=entry.bundle.mechanic.stages
    for (const effect of stages[target.stage].effects) if (effect.op==='move') {
      const slot=state.variables[effect.slot]
      const owner='shared' in slot?'shared':target.player===0?'first':'second'
      const latest=state.rows.findLast(r=>r.control==='move' && (owner==='shared' || r.player===target.player)
        && stages[r.stage].effects.some(e=>e.op==='move' && e.slot===effect.slot)
        && state.events.some(event=>event.stage===r.stage && event.round===r.round))
      if (latest===target) slot[owner]=null
    }
  }
  delete target.parts
  delete target.media
  delete target.evidence
  target.value=null
  target.removed=true
  target.revision=++state.revision
  tx.delete(a.ref('creations',state.key))
  tx.update(ref,{state})
  a.signal()
  return a.commit({key:state.key})
}
