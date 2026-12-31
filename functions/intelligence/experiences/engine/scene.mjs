// MARK: - Scene graph constraints. Nodes can reference only earlier parents.
import { check } from '../../contracts.mjs'
import { bytes, colour, integer, label, list, point, row, pin } from './types.mjs'

export const shapes=['sphere','box','cone','ring','star','leaf','path','sprite','crystal','cylinder','plane']
export const finishes=['matte','glass','glow','stripes','dots','metal']
export const motions=['still','drift','pulse','spin','flutter']
export const ambiences=['silent','wind','rain','hum','chime','click','water']

export function sceneBudget(scene) {
  row(scene,'dimension sky light weather terrain nodes','particles sound camera')
  check([2,3].includes(scene.dimension) && list(scene.sky,3,2) && scene.sky.every(colour)
    && point(scene.light) && ['clear','rain','snow','dust'].includes(scene.weather)
    && ['none','hills','water','grid'].includes(scene.terrain) && list(scene.nodes,48,1)
    && integer(scene.particles??0,0,96) && ambiences.includes(scene.sound??'silent')
    && integer(scene.camera??0,-180,180))
  let faces=0,strokes=0
  scene.nodes.forEach((node,i)=>{
    row(node,'shape label position size colour','parent rotation motion material interactive hidden path sprite')
    check(shapes.includes(node.shape) && label(node.label,48) && point(node.position)
      && point(node.size) && [node.size.x,node.size.y,node.size.z??1].every(n=>n>0)
      && colour(node.colour) && integer(node.rotation??0,-360,360)
      && finishes.includes(node.material??'matte') && motions.includes(node.motion??'still')
      && typeof (node.interactive??false)==='boolean' && typeof (node.hidden??false)==='boolean')
    if (node.parent!==undefined) check(integer(node.parent,0,i-1) && !scene.nodes[node.parent].hidden)
    if (node.hidden) check(!node.interactive)
    if (node.shape==='path') check(list(node.path,32,2) && node.path.every(point))
    else check(node.path===undefined)
    if (node.shape==='sprite') check(['moon','sun','heart','spark','petal'].includes(node.sprite))
    else check(node.sprite===undefined)
    faces+=({sphere:96,cylinder:24,ring:32,box:6,cone:16,crystal:8})[node.shape] || 1
    strokes+=node.path?.length || 0
  })
  check(faces<=2400 && strokes<=256)
  bytes(scene,24576)
  return {faces,strokes,objects:scene.nodes.length,particles:scene.particles||0}
}

// Stable asset versions are data, never import paths or shader source.
export function describeScene(scene,{audience,origin,license,tags}) {
  check(['global','shared','private'].includes(audience) && ['curated','procedural'].includes(origin)
    && label(license,100) && list(tags,8,1) && tags.every(t=>label(t,40)))
  const resources=sceneBudget(scene)
  const digest=pin('scene',scene)
  return {v:1,id:digest,version:digest,type:'scene',category:scene.dimension===3?'model':'illustration',tags,
    capabilities:['canvas2d','keyboard',...(scene.dimension===3?['webgl-depth']:[])],parameters:scene.nodes.map(n=>({colour:n.colour,scale:1,range:{min:0.5,max:2}})),
    dimensions:{width:200,height:200,depth:200},coordinates:'centered-y-up',layers:['sky','world','weather'],
    attachments:scene.nodes.map((n,i)=>({node:i,parent:n.parent??null,position:n.position,size:n.size,
      material:n.material||'matte',motion:n.motion||'still',rotation:n.rotation||0,interactive:!!n.interactive})),
    dependencies:[],origin,license,audience,validated:true,digest,resources,preview:scene,fallback:'object-list'}
}
