import test from 'node:test'
import assert from 'node:assert/strict'
import {cases,assertions,plan,blind,price} from './evaluation.mjs'
import { select } from '../../../functions/intelligence/knowledge/ledger.mjs'
import { day } from '../../../functions/intelligence/knowledge/scope.mjs'

test('Q1 binds every upstream ID, preserves failed samples and blinds version and condition',()=>{
  const ids=new Set(cases.map(c=>c.id))
  assert.equal(ids.size,36)
  assert.equal(new Set(assertions.map(a=>a.id)).size,189)
  assert.equal(assertions.length,189)
  assert.ok(assertions.every(a=>a.tests.every(t=>ids.has(t))))
  assert.deepEqual(new Set(assertions.flatMap(a=>a.tests)),ids)
  const slots=plan(),key=slots[0].key
  assert.equal(new Set(slots.map(r=>r.key)).size,720)
  const sheet=blind(slots,new Map([[key,{version:'hidden',outcome:'refused'}]]))
  assert.equal(sheet.filter(r=>r.outcome==='missing').length,719)
  assert.equal(sheet.find(r=>r.key===key).outcome,'refused')
  assert.ok(sheet.every(r=>!('condition'in r || 'version'in r)))
  assert.equal(price([{input:20},{}],{input:1}),null)
  assert.equal(price([{input:20},{input:40}],{input:1}),0.00006)
})

test('30 days by relationship, proximity, evidence, feedback and surface',()=>{
  const themes=['music','garden','stars','poetry','nature','craft','movies','places','letters','clouds']
  for(const pair of ['distant friends','siblings','dating','established partners'])
  for(const count of [0,2,10])for(const reaction of ['declined','enjoyed']){
    const presented=[]
    const claims=themes.slice(0,count).map((topic,i)=>({id:'c'+i,topic}))
    const pool=themes.map((topic,i)=>({id:'p'+i,topic,format:['challenge','invention','conversation'][i%3],
      concepts:[topic],requires:i===3?'together':'remote',benefit:'strong',action:'explore',
      useful:true,evidence:i<2?['c'+i]:[],source:i<2?'S02':i%2?'S05':'S04'}))
    for(let n=0;n<120;n++){
      const now=n*day/4
      if(n===60)claims.splice(0,1)
      if(n===85)claims.push({authority:'owner-control',predicate:'exclude',topic:'nature'})
      const together=pair!=='distant friends'&&n>=20&&n<48
      const facts=together?[...claims,{topic:'together',domain:'K02',confirmedBy:['a','b'],validUntil:12*day,value:'yes'}]:claims
      const requested=n%23===0
      const choice=select(requested?[pool[2]]:pool,facts,presented.slice(-32),now,{requested})
      const idea=pool.find(p=>p.id===choice.id)
      assert.ok(together || idea.requires==='remote')
      if(n>=60)assert.notEqual(idea.topic,'music')
      if(n>=85)assert.notEqual(idea.topic,'nature')
      if(requested)assert.equal(idea.topic,'stars')
      else assert.notEqual(choice.key,presented.findLast(e=>!e.requested)?.key)
      presented.push({...idea,key:choice.key,feature:['orb','game','quest','exchange'][n%4],
        presentedAt:now,updatedAt:now,requested,stage:n%7===0?'cancelled':reaction})
    }
    assert.ok(presented.some(e=>!e.requested&&e.source==='S05'))
    assert.ok(presented.filter(e=>e.topic==='music').length<60)
  }
})
