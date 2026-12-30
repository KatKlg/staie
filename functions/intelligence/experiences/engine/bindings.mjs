// MARK: - An invitation references an existing play. Only the ledger can settle diamonds.
import { check, id, only } from '../../contracts.mjs'
import { TIERS, ongoing } from '../exchange.mjs'
import { session } from './store.mjs'
import { reduce } from './play.mjs'
import { schedule } from './schedule.mjs'
import { resources } from './generation.mjs'

export async function bind(db,tx,s,input,ex,account,now,policy) {
  const {action,payload}=input
  check(action==='invite' || !Object.hasOwn(payload,'playKeys'))
  const root=db.doc('playSpaces/'+s.state.generation)
  const ref=(group,key)=>{check(id(key));return root.collection(group).doc(key)}
  const a={s,root,ref,player:s.index,uid:s.members[s.index]}
  async function ready(key) {
    check(policy.engine && policy.experiences,'unavailable')
    const entry=await session(tx,a,key)
    check(entry.state.status==='ready' && !entry.exchangeId,'stale')
    check(!(await resources(tx,a,entry)).some(r=>r.required && r.status!=='ready'),'unavailable')
    return entry
  }
  if (action==='invite' && payload.playKeys) {
    const keys=payload.playKeys
    check(ex.options && only(keys,TIERS) && Object.keys(keys).length)
    for (const [tier,key] of Object.entries(keys)) {
      check(!account.exchanges.some(e=>e.id!==ex.id && ongoing(e) && e.generation===input.generation &&
        (e.playKey===key || e.status==='pending' && Object.values(e.playKeys||{}).includes(key))),'stale')
      const entry=await ready(key)
      const d=entry.bundle.definition
      // The recipient always sees which actual experience the tier would accept.
      ex.options[tier]=d.title+' · '+d.premise+'\n'+d.objective+(d.needs.length?' · '+d.needs.join(', '):'')
    }
    ex.playKeys=keys
    return
  }
  if (action==='accept' && ex.playKeys?.[ex.tier]) {
    ex.playKey=ex.playKeys[ex.tier]
    const entry=await ready(ex.playKey)
    tx.update(entry.ref,{exchangeId:ex.id})
  } else if (ex.playKey) {
    const key=ex.playKey
    if (action==='close' || action==='negotiate') {
      // Removing terms must remain possible after a source was revoked.
      const doc=await tx.get(ref('sessions',key))
      if (doc.data()?.exchangeId===ex.id) {
        const {state}=doc.data()
        if (state.status==='paused') {
          if (state.deadline) state.deadline+=now-state.updated
          if (state.available>state.updated) state.available+=now-state.updated
          Object.assign(state,{status:'playing',updated:now,revision:state.revision+1})
          delete state.by
          schedule(db,tx,a,state,now)
          tx.update(ref('collection',key),{status:state.status})
        }
        tx.update(doc.ref,{exchangeId:null,exchangePaused:false,state})
      }
      delete ex.playKey
    } else {
      const entry=await session(tx,a,key)
      const {state,bundle}=entry
      check(entry.exchangeId===ex.id,'stale')
      if (action==='complete') {
        check(state.status==='complete' && !payload.text,'stale')
        tx.update(ref('completed',key),{exchangeId:ex.id})
      } else {
        check(['pause','resume'].includes(action),'stale')
        if (state.status!=='ready') {
          const next=reduce(state,bundle,a.player,{action,expected:state.revision},now)
          tx.update(entry.ref,{state:next})
          tx.update(ref('collection',key),{status:next.status})
          schedule(db,tx,a,next,now)
        }
        tx.update(entry.ref,{exchangePaused:action==='pause'})
      }
    }
  } else return
  for (const [i,uid] of s.members.entries())
    tx.set(db.doc('aiViews/'+uid+'/plays/'+s.members[1-i]),{generation:input.generation,revision:input.operationId})
}
