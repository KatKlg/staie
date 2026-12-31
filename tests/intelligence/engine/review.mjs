// MARK: - Exercise the real callables, scheduler and serialized inference requests.
import { inspect } from '../m8/inspect.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { activate, install, response } from '../fixtures.mjs'
import { workshop, idea, twist, quick, garden } from './fixtures.mjs'
import { replenish } from '../../../functions/intelligence/experiences/engine/library.mjs'
import { processDue } from '../../../functions/intelligence/initiative/worker.mjs'
import { commitRevision } from '../../../functions/intelligence/events/revisions.mjs'
import { local } from '../../../functions/intelligence/initiative/state.mjs'

let now=Date.now(),answer,intercept
const sent=[]
const offer=(bundle,name='island')=>({offers:[{bundle,premise:{id:'idea',action:'build',topic:name,format:'collaboration',concepts:[name],
  requires:'remote',source:'S05',benefit:'strong',useful:true,fit:'direct',timing:'now',uncertainty:'low',evidence:[]}}]})
const runtime=install(async raw=>{
  const data=JSON.parse(raw),body=JSON.parse(data.contents[0].parts[0].text)
  sent.push({body,system:data.systemInstruction.parts[0].text})
  if (intercept) await intercept()
  if (body.task==='initiative') return response({decision:body.sharedPlay?'sharedPlay':'quiet',offers:[]})
  if (body.task==='significance') return response({updates:[],intent:null,space:null,
    opening:{reason:answer,message:body.messages.at(-1).id,quote:body.messages.at(-1).text}})
  if (body.intent==='shared offer') return response(offer(quick(),body.opening.origin))
  return response(answer)
})
const {db,policy,call}=runtime
Object.assign(policy,{engine:true,initiative:true,now:()=>now})
const users={}
async function pair(prefix,grants={}) {
  const members=[prefix+'A',prefix+'B']
  await db.doc('rooms/'+members.join('_')).set({members})
  for(const uid of members) {
    const peer=members.find(u=>u!==uid)
    await db.doc('users/'+uid+'/meta/profile').set({links:[{uid:peer,linkedAt:'linked'}]})
  }
  for(const uid of members) {
    const contactUid=members.find(u=>u!==uid)
    const {generation}=await activate(runtime,uid,contactUid,'linked',{activities:true,...grants})
    users[uid]={generation,contactUid}
  }
  return members
}
const play=(uid,action,payload,operationId=randomUUID())=>call('playExperience',uid,{action,payload,operationId,...users[uid]})
const get=(uid,key)=>play(uid,'get',{key})
const move=(uid,key,expected,value,extra)=>play(uid,'submit',{expected,key,values:[value],...extra})
const work=async(uid,origin)=>(await db.collection('aiWork').where('generation','==',users[uid].generation).get()).docs
  .map(d=>d.data()).find(w=>w.origin===origin && w.status==='ready')
try {
  const [a,b]=await pair('review')
  async function opening() {
    answer=offer(workshop())
    const {key}=await play(a,'design',{request:'SENTINEL private creative request'})
    await play(a,'start',{key,expected:1})
    await move(a,key,2,'A historian')
    assert.deepEqual((await get(b,key)).rows,[])
    const jobs=()=>db.collection('playHostJobs').where('key','==',key).get()
    assert.equal((await jobs()).size,0)
    await move(b,key,3,'A clockmaker')
    const job=await jobs()
    assert.equal(job.size,1)
    return {key,trigger:()=>runtime.functions.adaptivePlay.run({data:job.docs[0]})}
  }
  const {key,trigger}=await opening()
  const before=sent.length
  answer=twist()
  await Promise.all([trigger(),trigger()])
  assert.equal(sent.length,before+1)
  assert.match(sent.at(-1).system,/host.v2/)
  assert.deepEqual(sent.at(-1).body.contributions.map(r=>r.value),['A historian','A clockmaker'])
  assert.equal((await get(b,key)).card.parts[1].control,'move')
  answer=idea()
  await play(a,'join',{key,expected:5})
  assert.match(sent.at(-1).system,/participant.v2/)
  assert.equal(sent.at(-1).body.parts.length,3)
  const draft=(await get(a,key)).rows.at(-1).idea
  draft.parts.p2=0
  const payload={key,expected:6,values:['I choose the feather'],parts:draft.parts,assisted:true}
  const first=await play(a,'submit',payload,'editing')
  assert.deepEqual(await play(a,'submit',payload,'editing'),first)
  await move(b,key,7,'I choose dawn',{parts:{p0:'#fff0cc'}})
  const final=await get(b,key)
  assert.equal(final.status,'complete')
  assert.equal(final.rows[2].idea.parts.p2,1)
  assert.equal(final.rows[3].parts.p2,0)
  assert.equal(final.rows[3].assisted,true)
  await play(a,'remove',{key,expected:final.revision,contribution:final.rows[0].id})
  const redacted=await get(b,key)
  assert.equal(redacted.hosts.length,0)
  assert.equal(redacted.rows[2].idea,undefined)
  assert.equal(redacted.rows[0].value,null)
  assert.equal(redacted.rows[3].value,'I choose the feather')

  const retry=await opening()
  answer=twist()
  intercept=async()=>{intercept=null;throw new Error('injected transport failure')}
  const attempts=sent.length
  await retry.trigger()
  assert.equal((await get(a,retry.key)).hosts.length,0)
  await retry.trigger()
  assert.equal(sent.length,attempts+1)
  now+=16000
  await retry.trigger()
  await retry.trigger()
  assert.equal(sent.length,attempts+2)
  assert.equal((await get(a,retry.key)).hosts.length,1)
  const race=await opening()
  intercept=async()=>{intercept=null;await move(b,race.key,4,'A human beat',{parts:{p0:'#9988aa'}})}
  answer=twist()
  await race.trigger()
  assert.equal((await get(a,race.key)).hosts.length,0)
  const revoked=await opening()
  intercept=async()=>{intercept=null;await activate(runtime,a,b,'linked',{activities:false})}
  answer=twist()
  await revoked.trigger()
  assert.equal((await get(b,revoked.key)).hosts.length,0)
  console.log('PASS automatic event, concurrent retries, shaped challenge, human edit, late move and consent revocation')

  const requests=[]
  const generated=garden()
  generated.content.steps[0].cards[0].scene.nodes[0].shape='cylinder'
  generated.mechanic.variables=[{type:'inventory',owner:'player'}]
  generated.mechanic.stages[0].effects=[{op:'collect',slot:0,amount:42}]
  const candidate={tags:['construction'],scene:generated.content.steps[0].cards[0].scene,mechanic:generated.mechanic}
  const proof={generic:true,quality:true,safe:true,origin:'procedural',rights:'Synthetic reviewed'}
  assert.equal(await replenish(db,policy),undefined)
  policy.genericCatalog={enabled:true,approved:true,review:()=>proof,targets:[{tasks:['catalogDesign'],approved:true,model:'fixture',
    adapter:'memory',version:1,send:inspect(async raw=>{
      assert.doesNotMatch(raw,/SENTINEL|reviewA|clockmaker|A historian/)
      requests.push(JSON.parse(raw))
      return response(candidate)
    },['catalogDesign'])}]}
  const firstIds=await replenish(db,policy)
  assert.equal(requests.length,1)
  const genericBody=JSON.parse(requests[0].contents[0].parts[0].text)
  assert.deepEqual(Object.keys(genericBody).sort(),['allowedTags','missing','scope','v'])
  assert.match(requests[0].systemInstruction.parts[0].text,/Generic procedural designer/)
  assert.equal(await replenish(db,policy),undefined)
  const [mechanic,scene]=firstIds
  for(const prefix of ['architect','builder']) {
    const [uid,peer]=await pair(prefix)
    const b=garden()
    b.mechanic={catalogId:mechanic}
    b.content.steps[0].cards[0].scene={catalogId:scene}
    answer=offer(b)
    const {key}=await play(uid,'design',{request:'Sculpt an imaginary object'})
    assert.deepEqual(sent.at(-1).body.catalog.filter(c=>c.type==='scene')[0].id,scene)
    await play(uid,'start',{key,expected:1})
    const view=await get(uid,key)
    assert.equal(view.pins.mechanicId,mechanic)
    assert.equal(view.card.scene.nodes[0].shape,'cylinder')
    for (const [i,actor] of [uid,peer].entries()) await move(actor,key,2+i,{node:0,position:{x:1,y:5,z:7}})
    assert.deepEqual((await get(uid,key)).variables,[{first:[42],second:[42]}])
  }
  now+=3600001
  candidate.tags=['navigation']
  proof.safe=false
  await assert.rejects(replenish(db,policy))
  now+=3600001
  proof.safe=true
  candidate.scene.nodes[0].script='untrusted'
  await assert.rejects(replenish(db,policy))
  delete candidate.scene.nodes[0].script
  now+=3600001
  assert.deepEqual(await replenish(db,policy),firstIds)
  assert.ok((await db.doc('playCatalog/'+scene).get()).data().tags.includes('navigation'))
  policy.genericCatalog.needs=[{tag:'construction',control:'move',dimension:3,result:'create'}]
  now+=3600001
  const count=requests.length
  assert.equal(await replenish(db,policy),undefined)
  assert.equal(requests.length,count)
  policy.genericCatalog.needs[0].dimension=2
  now+=3600001
  candidate.tags=['construction']
  await assert.rejects(replenish(db,policy))
  assert.deepEqual(JSON.parse(requests.at(-1).contents[0].parts[0].text).requirements,{control:'move',dimension:2,result:'create'})
  now+=3600001
  candidate.scene.dimension=2
  const published=await Promise.all([replenish(db,policy),replenish(db,policy)])
  assert.equal(published.filter(Boolean).length,1)
  assert.equal(requests.length,count+2)
  assert.equal(published.find(Boolean)[0],mechanic)
  assert.notEqual(published.find(Boolean)[1],scene)
  policy.genericCatalog.needs=[{tag:'construction',private:'SENTINEL'}]
  await assert.rejects(replenish(db,policy))
  assert.equal(requests.length,count+2)
  console.log('PASS isolated generic inference, review refusal, invalid data, deduplication, semantic retrieval and reuse by two pairs')

  for(const origin of ['openness','discovery','occasion','change']) {
    const [uid,peer]=await pair('trigger'+origin,{initiative:true,receiveInitiative:true,automatic:true})
    if (origin!=='openness') {
      const line='A shared event about '+origin
      await commitRevision(db,uid,{...users[uid],type:'create',expected:0,threadId:'time',turnId:'message',
        operationId:'first',text:line,starter:{name:'Time',spaceId:'s'}},now)
      now+=31000
      answer=origin
      assert.equal(await processDue(db,policy,(await work(uid,'chat')).id),'assessed')
    }
    const job=await work(uid,origin)
    assert.ok(job)
    now=job.due+130000
    assert.equal(await processDue(db,policy,job.id),'offered')
    const design=sent.at(-1).body
    assert.equal(design.opening.origin,origin)
    if (origin!=='openness') assert.equal(design.opening.message.text,'A shared event about '+origin)
    assert.doesNotMatch(JSON.stringify(design),/K08|SENTINEL|recipient|privateHistory/)
    const shared=(await play(uid,'offer',{})).offer
    assert.ok(shared)
    assert.deepEqual((await play(peer,'offer',{})).offer,shared)
  }
  const [initiator,other]=await pair('privateOnly',{initiative:true,receiveInitiative:true,automatic:true})
  const due=await work(initiator,'openness')
  const muted=due.owner===initiator?other:initiator
  await activate(runtime,muted,users[muted].contactUid,'linked',{activities:true,initiative:true,receiveInitiative:false,automatic:true})
  now=due.due+130000
  const prior=sent.length
  assert.notEqual(await processDue(db,policy,due.id),'offered')
  assert.ok(sent.slice(prior).every(s=>!s.body.sharedPlay && s.body.intent!=='shared offer'))
  assert.equal((await play(initiator,'offer',{})).offer,null)
  console.log('PASS peer declined shared initiative, no shared design or promotion')
  console.log('PASS shared generation on discovery, change, occasion and independent future eligibility')

  const [owner]=await pair('capacity',{initiative:true})
  const at=now+120000
  const remind=i=>call('manageInitiative',owner,{...users[owner],operationId:'reminder'+i,action:'remind',
    terms:'Private '+i,timing:{at,zone:'UTC',expression:local(at,'UTC')}})
  const held=[]
  for(let i=0;i<31;i++) held.push(await remind(i))
  const finish=await Promise.allSettled([remind(31),remind(32)])
  assert.equal(finish.filter(r=>r.status==='fulfilled').length,1)
  assert.equal(finish.find(r=>r.status==='rejected').reason.details.reason,'capacity')
  await call('manageInitiative',owner,{...users[owner],operationId:'done',action:'completed',planId:held[0].id,expected:1})
  assert.ok((await remind(33)).id)
  console.log('PASS concurrent final reminder slot and reuse after completion')
} finally {await db.terminate()}
