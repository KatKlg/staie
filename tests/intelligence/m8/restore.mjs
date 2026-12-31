// MARK: - Controlled cutover rehearsal. This runner can target only the guarded demo emulator.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initializeApp } from 'firebase/app'
import { getFirestore,connectFirestoreEmulator,doc,setDoc,getDoc,updateDoc,terminate,setLogLevel } from 'firebase/firestore'
import { activate,install,guard,response } from '../fixtures.mjs'
import { design } from '../engine/fixtures.mjs'
import { fingerprint } from '../../../functions/intelligence/contracts.mjs'
import { currentWeekKey } from '../../../functions/intelligence/experiences/exchange.mjs'
import { core,extras,proposal } from './choices.mjs'

guard()
const members=['restoreA','restoreB'],[a,b]=members,peer=u=>u===a?b:a
const clients=members.map(uid=>{
  const client=getFirestore(initializeApp({projectId:'demo-staie-orb'},uid))
  connectFirestoreEmulator(client,'127.0.0.1',Number(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1]),
    {mockUserToken:{sub:uid,user_id:uid}})
  return client
})
setLogLevel('silent')
let calls=0
const runtime=install(async()=>{
  calls++
  const bundle=design('Our collage',[['photo',{prompt:'Add one colour.'}]],'create')
  return response({offers:[{bundle,premise:{id:'idea',action:'build',topic:'art',format:'collaboration',concepts:['art'],
    requires:'remote',source:'S05',benefit:'strong',useful:true,fit:'direct',timing:'now',uncertainty:'low',evidence:[]}}]})
})
const {db,policy,call}=runtime
Object.assign(policy,{engine:true,writer:true,knowledge:true,initiative:true,perspective:true,immediate:true,enabled:false})
const room=db.doc('rooms/'+members.join('_')),meta=name=>room.collection('meta').doc(name)
const state=(u,choices)=>activate(runtime,u,peer(u),'fresh',choices)
const read=async ref=>(await ref.get()).data()
const rejected=async(promise,code)=>assert.rejects(promise,e=>e.code===code || e.details?.reason===code)
const client=(i,ref)=>doc(clients[i],ref.path)
const turn=room.collection('turns').doc('ordinary')
const legacy=room.collection('threads').doc('past')
const now=new Date(),date='2026-03-20T10:00:00Z'
try {
  assert.equal((await room.get()).exists,false)
  await room.set({members})
  for (const uid of members) await db.doc('users/'+uid+'/meta/profile').set({links:[{uid:peer(uid),linkedAt:'fresh'}]})
  await db.doc('users/'+a+'/communication/'+b).set({reviewed:true,proactive:true,drafts:true})
  const options={light:'A line',medium:'A sketch',deep:'Build together'}
  const exchanges=Array.from({length:121},(_,i)=>({id:'old'+i,status:'completed',fromId:a,toId:b,
    content:'Old '+i,reply:'Reply '+i,completedAt:date,tier:'light',cost:1}))
  await meta('exchange').set({lastAllowanceWeek:currentWeekKey(now),tokenBalances:{[a]:10,[b]:4},exchanges})
  await meta('play').set({archive:[{id:'undated',text:'Survives',answers:{[a]:{text:'Yes'},[b]:{text:'No'}}}],
    question:{id:'today',text:'Your colour?',answers:{}}})
  await legacy.set({name:'Still here',notes:['Handwritten note'],priorAnalysis:'DO NOT LEARN'})
  const savedThread=await read(legacy)
  const {generation,choices}=await state(a)
  assert.deepEqual(choices,proposal(false))
  assert.deepEqual((await state(b)).choices,proposal(false))
  const run=(name,uid,action,payload={},operationId=randomUUID())=>call(name,uid,{contactUid:peer(uid),generation,operationId,action,payload})
  const act=(...args)=>run('experienceAction',...args)
  const play=(...args)=>run('playExperience',...args)
  await setDoc(client(0,turn),{user:a,text:'Old client message',threadId:'past'})
  await updateDoc(client(1,turn),{reactions:{[b]:'🤍'}})
  const original=await read(turn)
  const signal=db.doc('calls/m8call')
  await setDoc(client(0,signal),{callerUid:a,calleeUid:b,status:'ringing'})
  await updateDoc(client(1,signal),{status:'accepted'})
  assert.equal((await getDoc(client(0,signal))).data().status,'accepted')
  await setDoc(doc(clients[1],'calls/m8call/candidates/local'),{candidate:'synthetic'})
  await rejected(updateDoc(client(1,turn),{text:'wrong author'}),'permission-denied')
  await act(a,'sync',{},'adopt')
  await updateDoc(client(0,meta('play')),{nudges:[{type:'love',from:a,to:b}]})
  await rejected(updateDoc(client(1,meta('exchange')),{tokenBalances:{[b]:900}}),'permission-denied')
  await act(a,'answer',{id:'today',text:'Silver'})
  await act(b,'answer',{id:'today',text:'Blue'})
  assert.equal((await read(meta('play'))).nudges[0].type,'love')
  assert.equal(calls,0)
  console.log('PASS M8-A T25/35 AI off, legacy grant ignored, chat, reactions, call signaling, gesture and human answers')

  const root=db.doc('playSpaces/'+generation)
  const count=async()=> (await root.collection('completed').get()).size
  assert.equal((await play(a,'preserve')).more,true)
  const marker=db.doc('playImports/'+fingerprint(room.path))
  assert.equal((await read(marker)).offset,60)
  // Stop mid-job. Reload from the database, with a different caller and no prior cursor.
  policy.engine=false
  await rejected(play(b,'preserve'),'unavailable')
  assert.equal((await read(marker)).offset,60)
  policy.engine=true
  assert.equal((await play(b,'preserve')).more,true)
  assert.equal((await play(a,'preserve')).more,false)
  const total=await count()
  await play(a,'preserve')
  assert.equal(await count(),total)
  assert.equal(total,123)
  const browse=async()=>{
    let cursor,entries=[]
    do {
      const result=await play(b,'history',{month:'2026-03',zone:'UTC',...(cursor&&{cursor})})
      entries.push(...result.items.filter(i=>i.kind==='exchange'))
      cursor=result.cursor
    } while(cursor)
    return entries
  }
  assert.equal(new Set((await browse()).map(i=>i.key)).size,121)
  assert.equal((await play(a,'history',{month:'2026-03',zone:'UTC',undated:true})).items.length,1)
  await act(a,'invite',{id:'shared',options},'shared')
  await act(b,'accept',{id:'shared',tier:'light',expected:1})
  const settle=()=>act(b,'complete',{id:'shared',expected:2,text:'A cloud'},'settled')
  await settle()
  await act(a,'invite',{id:'standing',options},'standing')
  const ledger=await read(meta('exchange'))
  assert.deepEqual(ledger.tokenBalances,{[a]:8,[b]:5})
  assert.equal(ledger.exchanges.find(e=>e.id==='standing').status,'pending')
  assert.ok((await settle()).replay)
  assert.equal(calls,0)
  console.log('PASS M8-B T20/29/35 resume 60 + 60 + 1, undated preservation, manual Exchange and replay')

  policy.enabled=true
  await state(a,proposal(true))
  const pending=await state(a)
  for(const [k,[,both]] of Object.entries({...core,...extras})) assert.equal(pending.effective[k],!both,k)
  await state(b,proposal(true))
  const agreed=await state(a)
  for(const k of Object.keys(core)) assert.equal(agreed.effective[k],true,k)
  for(const k of Object.keys(extras)) assert.equal(agreed.effective[k],true,k)
  await state(b,{history:false,notifications:false})
  await state(a,{history:true,learning:false})
  assert.equal((await state(b)).effective.history,false)
  assert.equal((await state(a)).effective.learning,false)
  assert.equal((await state(a)).effective.history,true)
  const {key}=await play(a,'design',{request:'A shared colour'})
  await play(a,'start',{key,expected:1})
  const body='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZsAAAAASUVORK5CYII='
  const files=[]
  for(const [i,uid] of members.entries()) {
    const expected=2+i
    if (i===1) {
      const duplicate=await play(uid,'upload',{key,body,mime:'image/png',expected})
      await rejected(play(uid,'submit',{expected,key,values:[duplicate.file]}),'permission-denied')
    }
    const second='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const {file}=await play(uid,'upload',{key,body:i?second:body,mime:'image/png',expected})
    files.push(file)
    await play(uid,'submit',{expected,key,values:[file]})
  }
  assert.equal(calls,1)
  const receipt=db.doc('experienceEffects/'+fingerprint([generation,b,'settled']))
  const refs=[legacy,turn,meta('exchange'),meta('play'),receipt,root.collection('creations').doc(key),
    root.collection('completed').doc(key),root.collection('sessions').doc(key),
    ...files.flatMap(id=>[root.collection('media').doc(id),root.collection('media').doc(id).collection('parts').doc('0')])]
  const snapshot=await db.getAll(...refs)
  assert.ok(snapshot.every(d=>d.exists))
  const backupGrant=await state(a)
  await state(b,{risk:false,activities:false,sharedLearning:false})
  await state(a,{history:false})
  const revoked=await state(a)
  assert.notEqual(backupGrant.scopeRevision,revoked.scopeRevision)
  assert.ok(!revoked.effective.risk && !revoked.effective.activities && !revoked.effective.sharedLearning)
  console.log('PASS M8-C T25/28/29 mutual activation, independent controls, revocation after synthetic backup')

  // Only these exact in-memory demo snapshots are eligible. No grant, work, revoked
  // knowledge, private history or new record can ever be written by this simulation.
  const interrupted=[1,2,3,4,5,6,9,11]
  const lost=new Set(interrupted.map(i=>snapshot[i].ref.path))
  const fault=db.batch()
  for (const i of interrupted) fault.delete(snapshot[i].ref)
  await fault.commit()
  const restore=async range=>db.runTransaction(async tx=>{
    const docs=await tx.getAll(...range.map(d=>d.ref))
    const result=[]
    docs.forEach((current,i)=>{
      const copy=range[i]
      if (!current.exists && lost.has(copy.ref.path)) {
        tx.create(copy.ref,copy.data())
        result.push('restored')
      } else result.push(current.exists && fingerprint(current.data())===fingerprint(copy.data())?'intact':'hold')
    })
    return result
  })
  const changed=await legacy.update({notes:['Handwritten note','Later human edit']})
  assert.ok(changed.writeTime)
  const first=await restore(snapshot.slice(0,5))
  assert.deepEqual(first,['hold','restored','restored','restored','restored'])
  const resumed=await restore(snapshot)
  assert.equal(resumed.filter(x=>x==='restored').length,4)
  assert.deepEqual(await restore(snapshot),snapshot.map((_,i)=>i?'intact':'hold'))
  assert.deepEqual((await read(legacy)).notes,[...savedThread.notes,'Later human edit'])
  assert.deepEqual(await read(turn),original)
  assert.deepEqual(await read(meta('exchange')),ledger)
  assert.deepEqual(await state(a),revoked)
  assert.ok((await settle()).replay)
  assert.deepEqual(await read(meta('exchange')),ledger)
  assert.equal((await play(b,'media',{key,file:files[0]})).body,body)
  assert.equal((await play(b,'get',{key})).creation,true)
  assert.equal((await browse()).length,121)
  for (const flag of ['initiative','engine','immediate','knowledge','everyday','perspective']) {
    policy[flag]=false
    const off=await state(a)
    assert.equal(off[flag],false)
    assert.deepEqual(off.choices,revoked.choices)
    if(flag==='engine')await rejected(play(a,'get',{key}),'unavailable')
    assert.deepEqual(await read(turn),original)
    policy[flag]=true
    assert.equal((await state(a))[flag],true)
  }
  policy.enabled=false
  await rejected(play(a,'design',{request:'No permission'}),'permission-denied')
  await act(a,'serve',{text:'Who?'},'ballAfter')
  await act(b,'return',{id:'ballAfter',text:'A friend'})
  await act(a,'reflect',{id:'ballAfter',text:'An old friend'})
  await updateDoc(client(0,turn),{text:'Human message after rollback'})
  assert.equal((await read(turn)).text,'Human message after rollback')
  assert.equal((await state(a)).effective.risk,false)
  assert.equal(calls,1)
  console.log('PASS M8-D T05/25/29/35/36 bounded restore, conflict held, grants fenced, media and creation, settlement preserved, six switches and AI-off play')
} finally {await Promise.all(clients.map(terminate));await db.terminate()}
