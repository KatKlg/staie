// MARK: - Generic composition receives no relationship, conversation, user seed or uploads.
import { check, fingerprint } from '../../contracts.mjs'
import { validateMechanic } from './compile.mjs'
import { describeScene } from './scene.mjs'
import { integer, list, row } from './types.mjs'

// A capability gap suggests a purpose, never the shape or rules of a game.
export const vocabulary={
  construction:['build','sculpt','architect','craft','assemble','building'],
  navigation:['journey','map','explore','travel','expedition','path'],
  ecology:['forest','garden','wildlife','plant','gardeners','nature'],
  motion:['dance','movement','orbit','kinetic','wind'],
  mystery:['puzzle','escape','detective','riddle','clues'],
  astronomy:['star','stars','cosmos','galaxy','planet','space'],
  storytelling:['tale','story','characters','fiction','theatre'],
  strategy:['resource','tactics','trade','competitive','duel'],
  art:['paint','color','colour','draw','illustration','sketch'],
  discovery:['curiosity','learn','museum','culture','science'],
  water:['ocean','lake','marine','island','river','sea'],
  music:['rhythm','sound','audio','song']
}
export function concepts(text) {
  const tokens=new Set(text.toLowerCase().split(/[^a-z]+/))
  return Object.keys(vocabulary).filter(k=>tokens.has(k)||vocabulary[k].some(t=>tokens.has(t)))
}

// A bounded procedural source made entirely of project primitives. New generic
// combinations can be proposed only by an injected, separately reviewed source.
function compose(index) {
  // Independent axes describe geometry, setting and mechanics. Seed inputs
  // are global calendar slots and never include a relationship or its data.
  const shape=['sphere','crystal','box','cone','star','leaf'][index%6]
  const terrain=['none','hills','water','grid'][Math.floor(index/6)%4]
  const sky=[['#16132c','#45345f'],['#151831','#525787'],['#161b35','#396071']][Math.floor(index/24)%3]
  const interactive=['move','select','colour','draw'][Math.floor(index/3)%4]
  const challenge=['cards','tiles','order','match','multi','connect'][Math.floor(index/4)%6]
  const shared=index%2===0
  const object=(label,shape,x,y,size,colour)=>({label,shape,position:{x,y,z:0},size:{x:size,y:size,z:size},interactive:true,colour})
  const scene={dimension:index%5?3:2,sky,light:{x:-40,y:70,z:60},terrain,
    weather:['rain','dust','clear','snow'][index%4],particles:34,sound:['wind','rain','hum','water'][index%4],
    nodes:[{...object('Core',shape,0,0,34,'#947cce'),material:index%2?'stripes':'metal'}]}
  const count=3+index%5
  for (let i=0;i<count;i++) {
    const a=2*Math.PI*i/count
    const node=object('Marker '+(i+1),['crystal','leaf','sphere','ring'][(i+index)%4],
      Math.round(63*Math.cos(a)),Math.round(58*Math.sin(a)),8+i,i%2?'#a5e2e4':'#f3d09e')
    scene.nodes.push({...node,rotation:Math.round(a*180/Math.PI),motion:i%2?'drift':'pulse'})
  }
  const mechanic={v:1,result:shared?'create':'cooperate',variables:[{owner:'shared',type:'counter'}],stages:[
    {mode:'both',control:challenge,count:1,rounds:1+index%3,reveal:'together',
      effects:[{op:'add',slot:0,amount:1,...(['cards','tiles'].includes(challenge) && {choice:0})}]},
    {mode:shared?'alternate':'joint',control:interactive,count:1+index%2,rounds:1,reveal:'live',effects:[]},
    {mode:'both',control:['colour','line','draw'][Math.floor(index/3)%3],count:1,rounds:1,reveal:'together',effects:[]}]}
  return {scene,mechanic,tags:[terrain==='none'?'space':terrain,challenge,interactive,shape,shared?'creation':'collaboration']}
}

export async function expand(db,policy,index,authorize) {
  check(policy.engine && integer(index,0,8191))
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
    const commit=await authorize?.(tx,refs.map(r=>r.id))
    commit?.()
    for (const [i,doc] of snapshots.entries()) if (!doc.exists) {
      tx.create(refs[i],{v:1,...rows[i],slot:index,tags,license:proof.rights,origin:proof.origin,compatible:1,reviewed:true})
    } else {
      const current=doc.data()
      check(current.v===1 && current.reviewed && current.compatible===1 && current.type===rows[i].type,'stale')
      // Expand the discovery index only. The originally pinned body is immutable.
      const merged=[...new Set([...current.tags,...tags])]
      if (merged.length>current.tags.length) tx.update(doc.ref,{tags:merged})
    }
    return refs.map(r=>r.id)
  })
}

export async function discover(db,tx,focus) {
  const words=new Set((focus||'').toLowerCase().split(/[^a-z]+/))
  const tags=concepts(focus||'')
  const catalog=db.collection('playCatalog')
  const matched=tags.length?(await tx.get(catalog.where('tags','array-contains-any',tags).limit(24))).docs:[]
  const latest=(await tx.get(catalog.orderBy('slot','desc').limit(48))).docs
  const hits=[...new Map([...matched,...latest].map(d=>[d.id,d.data()])).values()]
    .filter(r=>r.v===1 && r.compatible===1 && r.reviewed)
  const rank=r=>r.tags.filter(t=>words.has(t)).length+3*r.tags.filter(t=>tags.includes(t)).length
  const ordered=hits.sort((a,b)=>rank(b)-rank(a))
  return ['mechanic','scene'].flatMap(type=>ordered.filter(r=>r.type===type).slice(0,3)).map(({id,type,tags,body})=>({
    id,type,tags,...(type==='mechanic'?{mechanic:body}:{scene:body.preview})}))
}

// Spread reusable compositions across days. Only a generic index reaches the
// source. Concurrent requests share immutable identities and cannot personalize it.
export async function grow(db,policy,now) {
  const index=Math.floor(now/86400000)%4096
  const mark=db.doc('playCatalogBuilds/'+fingerprint([1,index]))
  if ((await mark.get()).exists) return
  const ids=await expand(db,policy,index)
  await mark.set({v:1,ids})
}
