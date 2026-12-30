// MARK: - Generic composition receives no relationship, conversation, user seed or uploads.
import { check, fingerprint } from '../../contracts.mjs'
import { validateMechanic } from './compile.mjs'
import { describeScene } from './scene.mjs'
import { integer, list, row } from './types.mjs'

// A bounded procedural source made entirely of project primitives. New generic
// combinations can be proposed only by an injected, separately reviewed source.
function compose(index) {
  const shape=['sphere','crystal','box','cone'][index%4]
  const object=(label,shape,x,y,size,colour)=>({label,shape,position:{x,y,z:0},size:{x:size,y:size,z:size},interactive:true,colour})
  const scene={dimension:3,sky:['#16132c','#45345f'],light:{x:-40,y:70,z:60},
    terrain:'none',weather:'dust',particles:34,nodes:[
      {...object('Core',shape,0,0,38,'#947cce'),material:'stripes'},
      {...object('Orbit','ring',0,0,60,'#f3d09e'),rotation:20+index%40},
      {...object('Satellite','sphere',52,24,9,'#a5e2e4'),motion:'drift'}]}
  const mechanic={v:1,result:'create',variables:[{owner:'shared',type:'position'}],stages:[
    {mode:'alternate',control:'move',count:1,rounds:1+index%3,reveal:'live',effects:[{op:'move',slot:0}]},
    {mode:'both',control:['colour','line','draw'][Math.floor(index/3)%3],count:1,rounds:1,reveal:'together',effects:[]}]}
  return {scene,mechanic,tags:['space','collaboration',shape]}
}

export async function expand(db,policy,index) {
  check(policy.engine && integer(index,0,119))
  const candidate=policy.genericSource ? await policy.genericSource({v:1,index}) : compose(index)
  row(candidate,'mechanic scene tags')
  const {scene,mechanic,tags}=candidate
  check(list(tags,8,1) && tags.every(t=>typeof t==='string' && /^[a-z]{2,24}$/.test(t)))
  const mechanicId=validateMechanic(mechanic)
  const proof=policy.genericSource ? await policy.reviewGeneric?.(candidate) :
    {generic:true,quality:true,safe:true,rights:'Staie original',origin:'procedural'}
  check(proof?.quality===true && proof.generic===true && proof.safe===true && proof.rights,'permission-denied')
  const asset=describeScene(scene,{audience:'global',origin:proof.origin,license:proof.rights,tags})
  const rows=[{id:mechanicId,type:'mechanic',body:mechanic},{id:asset.id,type:'scene',body:asset}]
  return db.runTransaction(async tx=>{
    const refs=rows.map(({id})=>db.doc('playCatalog/'+id))
    const snapshots=await tx.getAll(...refs)
    for (const [i,doc] of snapshots.entries()) if (!doc.exists) {
      tx.create(refs[i],{v:1,...rows[i],tags,license:proof.rights,origin:proof.origin,compatible:1,reviewed:true})
    }
    return refs.map(r=>r.id)
  })
}

export async function discover(db,tx,focus) {
  const words=new Set((focus||'').toLowerCase().split(/[^a-z]+/))
  const hits=(await tx.get(db.collection('playCatalog').limit(80))).docs.map(d=>d.data())
    .filter(r=>r.v===1 && r.compatible===1 && r.reviewed)
  const rank=r=>r.tags.filter(t=>words.has(t)).length
  return hits.sort((a,b)=>rank(b)-rank(a)).slice(0,6).map(({id,type,tags,body})=>({
    id,type,tags,...(type==='mechanic'?{mechanic:body}:{scene:body.preview})}))
}

// Spread reusable compositions across days. Only a generic index reaches the
// source. Concurrent requests share immutable identities and cannot personalize it.
export async function grow(db,policy,now) {
  const index=Math.floor(now/86400000)%120
  const mark=db.doc('playCatalogBuilds/'+fingerprint([1,index]))
  if ((await mark.get()).exists) return
  const ids=await expand(db,policy,index)
  await mark.set({v:1,ids})
}
