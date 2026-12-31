// MARK: - Changes to declarative components must leave accepted play intact.
import test from 'node:test'
import assert from 'node:assert/strict'
import { workshop, idea, twist, puzzle, garden, critter } from './fixtures.mjs'
import { start, reduce, adapt, project } from '../../../functions/intelligence/experiences/engine/play.mjs'
import { compile, customize, studio } from '../../../functions/intelligence/experiences/engine/compile.mjs'
import { geometry, meshes } from '../../../src/components/experiences/geometry.js'
const move=(s,b,i,value,parts)=>reduce(s,b,i,{action:'submit',values:[value],expected:s.revision,parts},s.updated+1)
const begin=b=>move(move(start(b,'demo',1),b,0,'Historian'),b,1,'Clockmaker')
test('X05 optional additions never change obligations, scoring or the original definition',()=>{
  const b=workshop(),s=begin(b)
  const host=extra=>adapt(s,b,{kind:'host',...twist(),...extra},4)
  for(const challenge of [[{control:'photo',prompt:'Upload',optional:true}],
    [{control:'tiles',prompt:'Demand',choices:['A','B']}],
    [{...twist().challenge[0],solution:1}],[{...twist().challenge[0],scene:{script:'bad'}}]]) assert.throws(()=>host({challenge}))
  const h=host()
  assert.equal(project(h,b,1,5).card.parts.length,3)
  assert.equal(b.content.steps[1].cards[0].parts.length,1)
  assert.throws(()=>move(h,b,0,'Draft'))
  assert.throws(()=>move(h,b,0,'Draft',{p0:'#000000',p1:true}))
  assert.throws(()=>adapt(h,b,{kind:'participant',text:'Hi',idea:{value:'Try',parts:{p0:'#123456',p2:99}}},6))
  const joined=adapt(h,b,{kind:'participant',...idea()},6)
  assert.equal(joined.rows.at(-1).idea.parts.p2,1)
  const first=move(joined,b,1,'My version',{p0:'#334455'})
  assert.throws(()=>adapt(first,b,{kind:'participant',...idea()},9))
  const done=move(first,b,0,'Another ending',{p0:'#112233'})
  assert.equal(done.status,'complete')
  assert.deepEqual(done.score,[0,0])
  assert.deepEqual(done.pins,compile(b))
  const race=puzzle()
  race.mechanic.stages[0].participant='editable'
  assert.throws(()=>adapt(start(race,'race',1),race,{kind:'participant',...idea()},5))
})
test('X03/08 one variation updates two parts and two environments without exposing future puzzles',()=>{
  const b=garden()
  b.content.steps[1].cards[0].scene=critter()
  assert.equal(studio(b).scenes.length,1)
  b.content.steps[1].cards[0].publicStudio=true
  const part=(node,colour)=>({node,shape:'box',colour,scale:95,material:'glass',motion:'drift'})
  const edit=[{stage:0,round:0,parts:[part(0,'#ffbbaa'),part(1,'#aabbcc')],
    environment:{weather:'rain',sky:['#000000','#ff8833'],terrain:'water'}},
    {stage:1,round:0,parts:[part(2,'#aa3333')],environment:{weather:'snow',sky:['#001122','#223344'],terrain:'grid'}}]
  const [a,c]=studio(customize(b,[],edit)).scenes
  assert.deepEqual(a.scene.nodes.slice(0,2).map(n=>n.colour),['#ffbbaa','#aabbcc'])
  assert.equal(c.scene.nodes[2].material,'glass')
  assert.equal(c.scene.weather,'snow')
  assert.equal(a.scene.terrain,'water')
  assert.throws(()=>customize(b,[],[...edit,edit[0]]))
  edit[1].parts[0].shape='untrusted'
  assert.throws(()=>customize(b,[],edit))
  assert.equal(b.content.steps[0].cards[0].scene.nodes[0].shape,'sphere')
})
test('X03 geometry is bounded, three dimensional and restricted to trusted meshes',()=>{
  assert.throws(()=>geometry('script'))
  for (const shape of meshes) {
    const data=geometry(shape)
    assert.equal(data.length%18,0)
    assert.ok(data.length<=18*1000 && data.every(Number.isFinite))
    assert.ok(data.some((n,i)=>i%6===2 && n>0))
    assert.ok(data.some((n,i)=>i%6===2 && n<0))
  }
})
