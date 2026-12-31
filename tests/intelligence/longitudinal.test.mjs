// T10–12, T15, T17 and T18. Deterministic descriptors, not generated
// responses or a claim that semantic quality was evaluated.
import test from 'node:test'
import assert from 'node:assert/strict'
import { select } from '../../functions/intelligence/knowledge/ledger.mjs'
import { day } from '../../functions/intelligence/knowledge/scope.mjs'

import { arrangeTruths, truthOrder } from '../../functions/intelligence/experiences/truths.mjs'

test('All six round orders map the original lie by slot, including identical text',()=>{
  const seen=new Set()
  for (const a of [0,0.4,0.8]) for (const b of [0,0.6]) {
    const values=[a,b]
    const order=truthOrder(()=>values.shift())
    seen.add(order.join(''))
    for (const lie of [0,1,2]) {
      const round=arrangeTruths(['same','same','third'],lie,order)
      assert.equal(order[round.lieIndex],lie)
      assert.deepEqual(round.statements,order.map(i=>['same','same','third'][i]))
    }
  }
  assert.equal(seen.size,6)
})

const topics=['music','coffee','observation','story','design','exploration','recipe','nature','craft','travel']
const surfaces=['orb','game','exchange','quest']
const formats=['collaboration','conversation','challenge','invention']
function fixtures(rows) {
  return topics.map((topic,i)=>({
    id:'idea'+i,topic,format:formats[i%4],action:'explore',concepts:[topic,'together'],
    source:i<2?'S02':i%2?'S04':'S05',requires:'remote',benefit:'strong',
    useful:true,evidence:i<2 && rows[i] ? [rows[i].id] : [],
  }))
}

for (const size of [0,2,10]) for (const history of ['enjoyed','declined']) {
  test('T10–12/15 30 days, '+size+' known subjects, '+history,()=>{
    const claims=topics.slice(0,size).map((topic,i)=>({id:'c'+i,topic}))
    const pool=fixtures(claims)
    const shown=[]
    for (let n=0;n<120;n++) {
      const now=n*day/4
      const requested=!!size && n%19===0
      const choice=select(requested?[pool[0]]:pool,claims,shown.slice(-32),now,{requested})
      assert.ok(choice)
      const idea=pool.find(c=>c.id===choice.id)
      if (requested) assert.equal(idea.topic,'music')
      if (!size) assert.ok(['S04','S05'].includes(idea.source))
      shown.push({...idea,key:choice.key,feature:surfaces[n%4],requested,presentedAt:now,updatedAt:now,
        stage:n%5===1?'presented':n%5===2?'skipped':history})
    }
    const unsolicited=shown.filter(e=>!e.requested)
    const counts=topics.map(t=>unsolicited.filter(e=>e.topic===t).length)
    const repeats=unsolicited.filter((item,i)=>i>0 && item.key===unsolicited[i-1].key).length
    // This fixture always has multiple equally useful independent alternatives.
    assert.equal(repeats,0)
    assert.ok(unsolicited.some(e=>e.source==='S05'))
    assert.ok(counts[1]<unsolicited.length/2)
    assert.equal(new Set(unsolicited.map(e=>e.format)).size,4)
    assert.equal(claims.length,size)
    console.log('Replay',{size,history,eligible:size?10:8,shown:shown.length,
      intentional:shown.length-unsolicited.length,distinct:counts.filter(Boolean).length,
      largest:Math.max(...counts),consecutive:repeats})
  })
}
