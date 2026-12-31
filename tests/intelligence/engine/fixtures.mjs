// Synthetic designs only. Application code never imports these.
export const node=(shape,label,x,y,z,colour,size=18)=>({label,shape,position:{x,y,z},colour,
  size:{x:size,y:size,z:size},material:'matte',interactive:true})
export const planet=()=>({dimension:3,sky:['#19152e','#473966'],terrain:'none',weather:'dust',
  particles:46,light:{x:-40,y:70,z:60},sound:'wind',nodes:[
    {...node('sphere','Vesper',0,0,0,'#a087e8',46),material:'stripes'},
    {...node('ring','Orbit',0,0,0,'#f8cb99',72),rotation:23,motion:'drift'},
    {...node('sphere','Dawn moon',59,27,19,'#9bdece',10),material:'glow'},
    node('crystal','Lantern',-49,-33,45,'#ffd7bc',13)]})
export const critter=()=>({dimension:2,sky:['#211c3e','#515b92'],terrain:'hills',weather:'dust',particles:16,
  light:{x:-30,y:50,z:30},nodes:[node('sphere','Pip',0,1,0,'#9ed0d1',32),
    {...node('cone','Hat',0,39,0,'#ce96c7',23),parent:0},
    ...[-1,1].map(side=>({...node('sphere','Eye',side*13,5,24,'#252341',5),parent:0})),
    {...node('leaf','Wing',28,-4,4,'#a5e1cc',19),parent:0,motion:'flutter'}]})
export function design(title,items,result='share') {
  const stages=items.map(([control,,rule])=>({control,mode:'both',count:1,rounds:1,reveal:'live',effects:[],...rule}))
  return {v:1,definition:{v:1,title,premise:'Combine two perspectives in one tiny world.',
    objective:'Make a move each.',roles:['Explorer','Navigator'],minutes:5,effort:'light',mode:'either',
    needs:stages.flatMap(r=>r.control==='photo'?['camera']:r.control==='audio'?['sound']:[]),resultLabel:'Our discovery'},
    mechanic:{v:1,variables:[],stages,result},content:{v:1,theme:'Twilight',
      steps:items.map(([,card])=>({cards:Array.isArray(card)?card:[card]}))}}
}
export const quick=()=>design('In sync',[['tiles',{prompt:'Which door opens at dusk?',choices:['Tide','Pine','Smoke']},
  {reveal:'together',branch:{if:'match',to:2}}],['colour',{prompt:'Choose the colour of the door.'}]])
export const puzzle=()=>design('Signal tower',[['order',{prompt:'Arrange in order of distance from the Sun.',
  choices:['Earth','Mars','Venus'],solution:[2,0,1]},{reveal:'together',effects:[{op:'score',amount:3,when:'correct'}]}]],'race')
export const privatePair=()=>design('Before the lights',[['text',{prompt:'Which memory comes back when the lights go down?'},{reveal:'together'}]])
export const quest=()=>design('The blue hour',[['photo',{prompt:'Find five different shades of blue on your way.'},{mode:'joint',count:5,deadline:604800}]])
export const garden=()=>design('A borrowed planet',[['move',{prompt:'Move a moon or a lantern around your planet.',scene:planet()},
  {mode:'alternate',host:'after'}],['text',{prompt:'Name the place you just made.'},{participant:'editable'}]],'create')
export const creature=()=>design('The night gardener',[['select',{prompt:'Choose a part to enchant.',scene:critter()}],
  ['draw',{prompt:'Draw a companion for the gardener.'}]],'create')
export const hosted=()=>design('Tandem tales',[['line',{prompt:'Invent a surprising character.'},{host:'after'}],
  ['text',{prompt:'Write the next scene together.'},{participant:'editable'}]],'create')

// A declared host opening, with no dependency on generated content.
export function workshop() {
  const b=hosted()
  b.definition.title='Lost minutes'
  b.mechanic.stages[0].host='adaptive'
  b.mechanic.stages[0].reveal='together'
  b.content.steps[1].cards[0].parts=[{control:'colour',prompt:'Colour the minute'}]
  return b
}
export const twist=()=>({
  text:'The clockmaker left a second moon behind. What happens when its shadow moves?',
  challenge:[{control:'move',prompt:'Place the lost minute in the sky',scene:planet(),optional:true},
    {control:'tiles',prompt:'Pick what time conceals',choices:['A feather','A key'],optional:true}]
})
export const idea=()=>({text:'A key caught in the orbit.',
  idea:{value:'The moon slipped its key into the drawer.',parts:{p0:'#ebb168',
    p1:{node:2,position:{x:-31,y:51,z:40}},p2:1}}})
