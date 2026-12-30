// T27. Real callable, grants, authoritative turns, rules and serialized provider
// boundary. The dialogue below is synthetic, never a production response pool.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, doc, getDoc, getFirestore, terminate, setLogLevel } from 'firebase/firestore'
import { activate, envelope, install, response } from './fixtures.mjs'
import { invalidateProfile } from '../../functions/intelligence/auth/access.mjs'
import { eraseRetired } from '../../functions/intelligence/knowledge/scope.mjs'

const sent=[], metrics=[]
let answers=[], during
const runtime=install(async body=>{
  const data=JSON.parse(body)
  sent.push({header:data.systemInstruction.parts[0].text,ctx:JSON.parse(data.contents[0].parts[0].text)})
  if (during) await during()
  return response(answers.shift())
})
const {db,policy,call}=runtime
Object.assign(policy,{perspective:true,writer:true,knowledge:true,observe:event=>metrics.push(event)})
const a='m7Ada',b='m7Bea',c='m7Cam'
const client=getFirestore(initializeApp({projectId:'demo-staie-orb'}))
connectFirestoreEmulator(client,'127.0.0.1',Number(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1]),
  {mockUserToken:{sub:b,user_id:b}})
setLogLevel('silent')
const link=(uid,peer,choices,preferences)=>activate(runtime,uid,peer,'start',choices,preferences)
const scope=async (uid=a,peer=b)=>envelope(await link(uid,peer),peer)
const act=async (input,uid=a,peer=b)=>call('privatePerspective',uid,{...await scope(uid,peer),...input})
const denied=(request,code='permission-denied')=>assert.rejects(request,e=>e.code===code || e.details?.reason===code)
const room=peer=>db.doc('rooms/'+a+'_'+peer)
const profile=uid=>db.doc('users/'+uid+'/meta/profile')
const source={threadId:'chat',messageId:'same',revision:1}
const question={action:'ask',intent:'ask',sessionId:'private',previous:[],latest:'I’m thinking aloud. PRIVATE_SENTINEL'}
const ask=(input={},uid,peer)=>act({...question,turnId:randomUUID(),...input},uid,peer)
const review=(uid,peer)=>act({action:'review'},uid,peer)
const revision=async(peer,type,text)=>call('commitAuthoredRevision',peer,{
  contactUid:a,generation:(await scope(peer,a)).generation,turnId:'same',threadId:'chat',
  operationId:randomUUID(),type,expected:type==='create'?0:1,text})
const preference=async(uid,peer,value)=>call('manageKnowledge',uid,{...await scope(uid,peer),action:'declare',
  operationId:randomUUID(),visibility:'private',topic:'communication',predicate:'communication',value})
const legacy={sharedNotes:[{text:'unknown provenance',agreed:true}],analysis:'OLD_VERDICT',facts:['EDITED']}
try {
  for (const uid of [a,b,c]) await profile(uid).set({links:(uid===a?[b,c]:[a]).map(uid=>({uid,linkedAt:'start'}))})
  for (const peer of [b,c]) {
    const target=room(peer)
    await target.set({members:[a,peer]})
    await target.collection('threads').doc('chat').set({spaceId:'deep'})
    await target.collection('meta').doc('memory').set(legacy)
    await target.collection('meta').doc('play').set({hidden:'SEALED',archive:[{answers:'HISTORICAL'}]})
    await link(peer,a,{own:true,conversation:true,learning:true},{receiving:'I enjoy surprise endings'})
    await link(a,peer,{conversation:true},{voice:'Keep my dry humour',language:'en'})
    await revision(peer,'create',peer===b?'You pick.':'OTHER_CONTACT')
  }
  await denied(ask())
  await link(a,b,{own:true})
  await preference(b,a,'PARTNER_SECRET')
  const peerView=db.doc('aiViews/'+b+'/links/'+a)
  const before=(await peerView.get()).updateTime
  const resolve={action:'resolve',source}
  assert.deepEqual(await act(resolve),{valid:true})
  await denied(act({...resolve,source:{...source,threadId:'wrong'}}),'stale')
  await denied(act({...resolve,source:{...source,revision:9}}),'stale')
  assert.equal(sent.length,0)
  const attached={...source,guidance:'Consider another reading.'}
  answers=[{answer:'What would you like to decide together?'}]
  const first=await ask({source:attached})
  const request=sent.at(-1)
  assert.match(request.header,/perspective mode/)
  assert.match(request.header,/explicit mode/)
  for (const role of ['A03','A05','A09']) assert.ok(request.header.includes('# '+role))
  assert.ok(!request.header.includes('# A04'))
  assert.equal(request.ctx.selected.focus.text,'You pick.')
  assert.equal(request.ctx.selected.focus.from,'partner')
  assert.equal(request.ctx.selected.privateGuidance,attached.guidance)
  assert.equal(request.ctx.voice,'Keep my dry humour')
  assert.equal(request.ctx.partner.confirmedByPartner,'I enjoy surprise endings')
  assert.doesNotMatch(JSON.stringify(request),/OTHER_CONTACT|PARTNER_SECRET|HISTORICAL|OLD_VERDICT|SEALED/)
  assert.deepEqual((await review()).entries,[])
  assert.equal((await db.collectionGroup('perspectiveEntries').get()).size,0)
  assert.equal((await db.collectionGroup('perspectiveReceipts').get()).size,0)
  const follow={source:attached,dependency:first.dependency,previous:[{intent:'ask',question:question.latest,answer:first.answer}]}
  answers=[{answer:'That changes what matters here.'}]
  await ask({...follow,intent:'correct',latest:'I meant something else.'})
  assert.equal(sent.at(-1).ctx.previous[0].answer,first.answer)
  assert.equal(sent.at(-1).ctx.intent,'correct')
  answers=[{request:'exploration',evidence:'invent'},{answer:'Explore two endings to the same scene.'}]
  await ask({...follow,latest:'Can we invent a way to explore this?'})
  for (const role of ['A06','A07','A08','A09']) assert.ok(sent.at(-1).header.includes('# '+role))
  answers=[{request:'expression',evidence:'words'},{answer:'Here is a possibility.',wording:'Which show caught your eye?'}]
  const draft=await ask({...follow,latest:'Can you help me find the words?'})
  assert.ok(sent.at(-1).header.includes('# A04'))
  assert.equal(draft.wording,'Which show caught your eye?')
  const transfer={action:'transfer',source:attached,sessionId:'private',dependency:draft.dependency,destination:'chat'}
  assert.deepEqual(await act(transfer),{spaceId:'deep'})
  await denied(act({...transfer,destination:'missing'}),'stale')
  await denied(ask({...follow,draft:'AMBIENT'}),'invalid-argument')
  await denied(ask({...follow,source:{...source,threadId:'missing'}}),'stale')
  await denied(ask({source:{...source,revision:0}}),'invalid-argument')
  answers=[{answer:'ok',wording:'UNREQUESTED'},{request:'expression',evidence:'You pick.'}]
  await denied(ask(),'invalid-result')
  await denied(ask({source}),'invalid-result')
  await link(a,c,{own:true})
  await denied(ask(follow,a,c),'stale')
  answers=[{answer:'A separate view.'}]
  await ask({source,latest:'What did we agree?'},a,c)
  assert.equal(sent.at(-1).ctx.selected.focus.text,'OTHER_CONTACT')
  assert.doesNotMatch(JSON.stringify(sent.at(-1)),/PRIVATE_SENTINEL|PARTNER_SECRET/)
  answers=[{answer:'Your own point of view.'}]
  await ask({source,latest:'What can I clarify?'},b,a)
  assert.equal(sent.at(-1).ctx.selected.focus.from,'me')
  assert.doesNotMatch(JSON.stringify(sent.at(-1)),/PRIVATE_SENTINEL/)
  await link(a,b,{history:true})
  answers=[{answer:'Private reply.'}]
  await ask({source})
  const [record]=(await review()).entries
  assert.equal(record.question,question.latest)
  assert.deepEqual((await review(b,a)).entries,[])
  assert.deepEqual((await review(a,c)).entries,[])
  assert.equal((await link(a,b)).effective.learning,false)
  const stored=(await db.collectionGroup('perspectiveEntries').get()).docs[0]
  await denied(getDoc(doc(client,stored.ref.path)))
  assert.doesNotMatch(JSON.stringify(stored.data()),/You pick|guidance|wording/)
  assert.ok(before.isEqual((await peerView.get()).updateTime))
  const retry={turnId:'ackLost',latest:'Can I think this through?'}
  answers=[{answer:'The committed response.',canWord:true}]
  const committed=await ask(retry)
  const count=sent.length
  assert.deepEqual(await ask(retry),committed)
  assert.equal(sent.length,count)
  await denied(ask({...retry,latest:'changed'}),'stale')
  const history=(await review()).entries
  assert.equal(history.length,2)
  await act({action:'delete',entryId:history.find(e=>e.question===retry.latest).id})
  await denied(ask(retry),'cancelled')
  const abort=new AbortController()
  policy.signal=abort.signal
  during=()=>abort.abort()
  answers=[{answer:'Late'}]
  await denied(ask({turnId:'disconnect'}),'cancelled')
  delete policy.signal
  during=async()=>{
    await denied(ask({turnId:'left'}),'capacity')
    await act({action:'cancel',sessionId:'private',turnId:'left'})
  }
  answers=[{answer:'Too late'}]
  await denied(ask({turnId:'left'}),'cancelled')
  during=null
  assert.equal((await review()).entries.length,1)
  await link(a,b,{history:false,learning:true})
  await preference(a,b,'PRIVATE_STYLE')
  await act({action:'saveNote',entryId:'ownNote',note:'NOTE_ONLY'})
  answers=[{answer:'Consider what you want to explore.'}]
  const learned=await ask({latest:'Can I learn from this?'})
  assert.match(JSON.stringify(sent.at(-1).ctx.knowledge.K08),/PRIVATE_STYLE/)
  assert.doesNotMatch(JSON.stringify(sent.at(-1)),/PARTNER_SECRET|NOTE_ONLY|PRIVATE_SENTINEL/)
  assert.equal(sent.at(-1).ctx.selected,null)
  const recall=async()=>call('manageKnowledge',a,{...await scope(),action:'review',visibility:'private'})
  const [claim]=(await recall()).claims
  assert.equal(claim.value,'PRIVATE_STYLE')
  await call('manageKnowledge',a,{...await scope(),visibility:'private',action:'correct',
    operationId:'updateStyle',claimId:claim.id,expected:claim.version,value:'CORRECTED_STYLE'})
  await denied(ask({previous:[{intent:'ask',question:'Can I learn from this?',answer:learned.answer}],
    dependency:learned.dependency}),'stale')
  answers=[{answer:'You can remove that preference.',memory:true}]
  assert.ok((await ask({latest:'Can you forget my preference?'})).memory)
  assert.match(JSON.stringify(sent.at(-1)),/CORRECTED_STYLE/)
  assert.doesNotMatch(JSON.stringify(sent.at(-1)),/PRIVATE_STYLE/)
  const [corrected]=(await recall()).claims
  await call('manageKnowledge',a,{...await scope(),visibility:'private',action:'delete',
    operationId:'forgetStyle',claimId:corrected.id,expected:corrected.version})
  assert.deepEqual((await recall()).claims,[])
  assert.equal((await review()).entries.length,2)
  for (const entry of (await review()).entries) await act({action:'delete',entryId:entry.id})
  assert.equal((await review()).entries.length,0)
  await link(a,b,{history:true})
  answers=[{answer:'Late answer.'}]
  during=()=>revision(b,'edit','A different thought.')
  await denied(ask({source}),'stale')
  during=null
  assert.equal((await review()).entries.length,0)
  await denied(ask({source}),'stale')
  during=()=>link(b,a,{conversation:false})
  answers=[{answer:'Must not land.'}]
  await denied(ask({source:{...source,revision:2}}),'stale')
  during=null
  await denied(ask({source}),'permission-denied')
  answers=[{answer:'Own words only.'}]
  await ask()
  assert.equal(sent.at(-1).ctx.partner,undefined)
  assert.doesNotMatch(JSON.stringify(metrics),/PRIVATE_SENTINEL|You pick|PARTNER_SECRET/)
  assert.deepEqual((await room(b).collection('meta').doc('memory').get()).data(),legacy)
  assert.equal((await room(b).collection('meta').doc('play').get()).data().archive[0].answers,'HISTORICAL')
  assert.equal((await room(b).collection('turns').get()).size,1)
  await denied(act(resolve))
  await link(b,a,{conversation:true})
  await call('commitAuthoredRevision',a,{contactUid:b,generation:(await scope()).generation,
    threadId:'chat',turnId:'clarification',operationId:'clarify',expected:0,type:'create',replyToId:'same',text:'I meant something else.'})
  answers=[{answer:'Take the clarification into account.'}]
  await ask({source:{...source,revision:2}})
  assert.equal(sent.at(-1).ctx.selected.messages.at(-1).text,'I meant something else.')
  assert.equal(sent.at(-1).ctx.selected.messages.at(-1).replyTo.text,'A different thought.')
  const oldLink=await scope()
  policy.perspective=false
  await denied(ask(),'unavailable')
  assert.deepEqual((await room(b).collection('meta').doc('memory').get()).data(),legacy)
  policy.perspective=true
  const prior=(await profile(b).get()).data()
  await profile(b).set({links:[]})
  await invalidateProfile(db,b,prior,{links:[]})
  await denied(review())
  const cleanup=await db.doc('aiInvalidations/'+stored.ref.parent.parent.id).get()
  assert.ok(cleanup.exists)
  await eraseRetired(db,cleanup)
  assert.equal((await stored.ref.parent.get()).size,0)
  await profile(b).set({links:[{uid:a,linkedAt:'new'}]})
  await activate(runtime,b,a,'new',{own:true,conversation:true})
  const fresh=await link(a,b)
  assert.notEqual(fresh.generation,oldLink.generation)
  assert.equal(fresh.effective.history,false)
  assert.deepEqual((await review()).entries,[])
  await denied(call('privatePerspective',a,{...oldLink,...resolve}),'stale')
  console.log('PASS M7 T27 private conversation, grounding, correction, creativity, wording, transfer, two links, grants, archive, unlink and legacy preservation')
} finally { await terminate(client); await db.terminate() }
