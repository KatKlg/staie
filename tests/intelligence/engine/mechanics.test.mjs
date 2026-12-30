import test from 'node:test'
import assert from 'node:assert/strict'
import { compile, customize } from '../../../functions/intelligence/experiences/engine/compile.mjs'
import { start, reduce, project, adapt, due } from '../../../functions/intelligence/experiences/engine/play.mjs'
import { quick, puzzle, privatePair, quest, garden, creature, hosted, design } from './fixtures.mjs'

const move=(s,b,i,...values)=>reduce(s,b,i,{action:'submit',expected:s.revision,values},s.updated+1)
const begin=b=>start(b,'demo',1000)
test('X01–04 reject executable and unreachable, invalid state, oversized and incompatible designs',()=>{
  for (const change of [
    b=>b.content.steps[0].cards[0].prompt='<script/>',b=>b.v=2,b=>b.mechanic.stages[0].branch={to:0,if:'match'},
    b=>b.mechanic.stages[0].rounds=800,b=>b.mechanic.stages[0].effects=[{op:'eval'}],
    b=>b.mechanic.stages[0].effects=[{op:'add',slot:1,amount:2}],b=>b.mechanic.variables=[{type:'counter',owner:'peer'}],
    b=>b.mechanic.stages[0].control='order',b=>b.content.steps[0].cards[0].scene.nodes[0].parent=1,
    b=>b.content.steps[0].cards[0].scene.nodes[0].material='shader',b=>b.content.steps[0].cards[0].scene.nodes[1].size.x=500,
  ]) { const b=garden(); change(b); assert.throws(()=>compile(b)) }
})
test('X04 branch, finite rounds, hidden solutions, server scoring and sealed contributions',()=>{
  const b=quick(),s=move(begin(b),b,1,2)
  assert.equal(move(s,b,0,2).status,'complete')
  assert.equal(move(s,b,0,1).stage,1)
  const game=puzzle(),p=move(begin(game),game,0,[2,0,1])
  const other=project(p,game,1,1002)
  assert.deepEqual(other.rows,[])
  assert.equal(other.card.solution,undefined)
  assert.deepEqual(other.score,[0,0])
  assert.throws(()=>move(p,game,0,[0,1,2]))
  assert.throws(()=>move(p,game,1,[2,2,2]))
  assert.throws(()=>reduce(p,game,1,{action:'submit',expected:2,values:[[0,1,2]],score:99},1002))
  const won=move(p,game,1,[0,1,2])
  assert.deepEqual(won.score,[3,0])
  assert.equal(won.winner,0)
  assert.equal(project(won,game,1,1004).rows.length,2)
  assert.throws(()=>move(won,game,1,[2,0,1]))
  const sealed=privatePair(),first=move(begin(sealed),sealed,0,'SENTINEL')
  assert.doesNotMatch(JSON.stringify(project(first,sealed,1,1004)),/SENTINEL/)
  assert.match(JSON.stringify(project(move(first,sealed,1,'other'),sealed,1,1004)),/SENTINEL/)
})
test('X02–04 shared scenes, alternating actions and program composition',()=>{
  const b=garden()
  b.mechanic.variables=[{type:'position',owner:'shared'},{type:'inventory',owner:'player'},{type:'counter',owner:'shared'}]
  b.mechanic.stages[0].effects=[{op:'move',slot:0},{op:'collect',slot:1,amount:8},{op:'add',slot:2,amount:1}]
  const item={node:2,position:{x:36,y:64,z:2}}
  assert.throws(()=>move(begin(b),b,1,item))
  const s=move(move(begin(b),b,0,item),b,1,item)
  assert.deepEqual(s.variables,[{shared:item},{first:[8],second:[8]},{shared:2}])
  const c=creature(),a=move(move(begin(c),c,0,1),c,1,2)
  assert.throws(()=>move(a,c,0,{ink:'#ffffff',path:[{x:0,y:0},{x:0,y:101}]}))
  const stroke={ink:'#aa44ff',path:[{x:0,y:0},{x:21,y:31}]}
  assert.equal(move(move(a,c,0,stroke),c,1,stroke).status,'complete')
})
test('X05 bounded future host and identified editable participant',()=>{
  const b=hosted(),first=move(begin(b),b,0,'A')
  assert.throws(()=>adapt(first,b,{kind:'host',text:'Hi'},1050))
  const s=move(first,b,1,'B')
  const h=adapt(s,b,{kind:'host',text:'Imagine A meeting B.'},1060)
  assert.throws(()=>adapt(h,b,{kind:'host',text:'Again'},1070))
  assert.throws(()=>adapt(h,b,{kind:'participant',score:34,text:'Hi'},1071))
  assert.equal(adapt(h,b,{kind:'participant',text:'From the narrator.'},1080).rows.at(-1).author,'ai')
  assert.throws(()=>adapt(move(h,b,1,'C'),b,{kind:'participant',text:'Too late'},1090))
})
test('X07 five unique finalized files, pause, expiration and stale writes',()=>{
  const b=quest(),assets=new Map(Array.from('abcde',k=>[k.repeat(64),{type:'photo',digest:k,player:0,session:'demo',final:true}]))
  const send=(s,player,values)=>reduce(s,b,player,{action:'submit',expected:s.revision,values},s.updated+1,{assets})
  const keys=[...assets.keys()]
  assert.throws(()=>send(begin(b),1,keys))
  assert.throws(()=>send(begin(b),0,['f'.repeat(64)]))
  const s=send(begin(b),0,keys.slice(0,4))
  assert.equal(s.status,'playing')
  assert.throws(()=>send(s,0,[keys[0]]))
  assert.equal(send(s,0,[keys.at(-1)]).status,'complete')
  assert.equal(due(s,s.deadline).status,'expired')
  const paused=reduce(s,b,0,{action:'pause',expected:s.revision},2000)
  assert.throws(()=>send(paused,0,keys.slice(4)))
  assert.throws(()=>reduce(paused,b,1,{action:'resume',expected:paused.revision},3000))
  assert.equal(reduce(paused,b,0,{action:'resume',expected:paused.revision},3000).deadline,s.deadline+1000)
})
test('X08 fresh content pins, immutable replay and customization',()=>{
  const b=design('Echoes',[['line',[{prompt:'At dusk'},{prompt:'At dawn'}],{mode:'either'}]])
  b.definition.parameters=[{label:'Rounds',stage:0,field:'rounds',min:1,max:2}]
  const tuned=customize(b,[2])
  assert.notEqual(compile(b).mechanicId,compile(tuned).mechanicId)
  assert.equal(move(begin(tuned),tuned,1,'A').round,1)
  assert.equal(move(begin(b),b,1,'B').status,'complete')
  const old=begin(b)
  b.content.steps[0].cards[0].prompt='At midnight'
  assert.equal(compile(b).definitionId,old.pins.definitionId)
  assert.notEqual(compile(b).contentId,old.pins.contentId)
  assert.throws(()=>move(old,b,0,'B'))
})

test('Choice-dependent resources, private inventory and a shared threshold branch',()=>{
  const b=quick()
  const stage=b.mechanic.stages[0]
  b.mechanic.variables=[{type:'counter',owner:'shared'},{type:'inventory',owner:'player',private:true}]
  stage.effects=[{op:'add',slot:0,amount:1,choice:0},{op:'collect',slot:1,amount:42,choice:1}]
  stage.branch={if:'atLeast',slot:0,amount:2,to:2}
  const outcome=(x,y)=>move(move(begin(b),b,0,x),b,1,y)
  assert.equal(outcome(0,0).status,'complete')
  const s=outcome(1,0)
  assert.equal(s.stage,1)
  assert.deepEqual(project(s,b,0,s.updated).variables[1],{yours:[42]})
  assert.deepEqual(project(s,b,1,s.updated).variables[1],{yours:[]})
  stage.branch.amount=3
  assert.throws(()=>compile(b))
  stage.branch={if:'contains',slot:1,amount:42,to:2}
  assert.throws(()=>compile(b))
})
