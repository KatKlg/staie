// MARK: - Project the approved primitives onto a bounded canvas. All coordinates
// stay in the local scene. A node never supplies a path expression or script.
import { meshes } from './geometry'
const circle=2*Math.PI
const rad=degrees=>degrees*circle/360
const shade=(hex,k,alpha=1)=>{
  const rgb=[1,3,5].map(i=>Math.max(0,Math.min(255,parseInt(hex.slice(i,i+2),16)*k)))
  return 'rgba('+rgb.join(',')+','+alpha+')'
}
function path(c,points,close=true) {
  c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  if (close) c.closePath()
}
function disc(c,x,y,r) {
  c.beginPath()
  c.arc(x,y,r,0,circle)
  c.fill()
}

function sky(c,scene,t) {
  const gradient=c.createLinearGradient(0,-100,0,100)
  scene.sky.forEach((v,i)=>gradient.addColorStop(i/(scene.sky.length-1),v))
  c.fillStyle=gradient
  c.fillRect(-145,-100,290,200)
  const {terrain,particles=0,weather}=scene
  if (terrain==='hills') for(let k=0;k<3;k++) {
    c.fillStyle=shade(scene.sky.at(-1),.84-.18*k)
    path(c,[[-145,100],...Array.from({length:60},(_,i)=>[-145+5*i,42+18*k+12*Math.sin(i/6+k*2)+7*Math.cos(i/4)]),[145,100]])
    c.fill()
  }
  if (terrain==='water'||terrain==='grid') {
    c.strokeStyle='rgba(255,255,255,.2)'
    c.lineWidth=.25
    for (let i=0;i<16;i++) {
      const y=28+i*i/3
      if (terrain==='grid') {path(c,[[0,14],[i*26-195,100]],false); c.stroke()}
      path(c,Array.from({length:40},(_,j)=>[j*8-150,y+(terrain==='water'?Math.sin(j*.8+t+i):0)]),false)
      c.stroke()
    }
  }
  for (let i=0;i<particles;i++) {
    const x=Math.sin(1323.17*i)*138+Math.cos(i+t*.45)*2
    const y=((i*43.1+t*({rain:70,dust:2,snow:12}[weather]||0))%206)-103
    c.fillStyle=shade('#ffffff',1,.36+.29*Math.sin(i+t))
    if (weather==='rain') c.fillRect(x,y,.23,5)
    else disc(c,x,y,.25+(i%6)*.1)
  }
}

function solid(c,n,yaw) {
  const count=n.shape==='box'?4:n.shape==='crystal'?4:12
  const side=n.size.z/n.size.x||1
  const vertices=Array.from({length:count},(_,i)=>{
    const a=i*circle/count+Math.PI/4
    const x=Math.cos(a),z=Math.sin(a)*side
    return [x*Math.cos(yaw)-z*Math.sin(yaw),z*Math.cos(yaw)+x*Math.sin(yaw)]
  })
  const faces=[]
  for(const [i,[x,z]] of vertices.entries()) {
    const [u,v]=vertices[(i+1)%count]
    const bottom=[[x,.76+.26*z],[u,.76+.26*v]],top=[[x,-.76+.26*z],[u,-.76+.26*v]]
    if (n.shape==='crystal') {
      const rim=[[x,z*.28],[u,v*.28]]
      faces.push([z+v,[...rim,[0,-1]],1.2],[z+v,[...rim,[0,1]],.75])
    } else faces.push([z+v,n.shape==='cone'?[...bottom,[0,-1]]:[...bottom,top[1],top[0]],1])
  }
  for (const [depth,points,k] of faces.sort((a,b)=>a[0]-b[0])) {
    path(c,points)
    c.fillStyle=shade(n.colour,k*(.72+depth*.16+points[0][0]*-.27))
    c.fill()
  }
  if (!['crystal','cone'].includes(n.shape)) {
    c.fillStyle=shade(n.colour,1.3)
    path(c,vertices.map(([x,z])=>[x,-.76+.26*z]))
    c.fill()
  }
}

function object(c,n,t,yaw,light) {
  c.scale(n.size.x,n.size.y)
  c.rotate(rad(n.rotation||0)+(n.motion==='spin'?t*.45:n.motion==='flutter'?Math.sin(t*4)*.24:0))
  const k=n.motion==='pulse'?1+.06*Math.sin(t*2):1
  c.scale(k,k)
  if (n.material==='glow') { c.shadowBlur=24; c.shadowColor=n.colour }
  if (n.material==='glass') c.globalAlpha=.7
  c.fillStyle=n.colour
  c.strokeStyle=n.colour
  c.lineWidth=.045
  if (['box','crystal','cylinder','cone'].includes(n.shape)) return solid(c,n,yaw)
  if (n.shape==='sphere') {
    const x=light.x/150,y=-light.y/150
    const g=c.createRadialGradient(x,y,.02,0,0,1.04)
    g.addColorStop(0,shade(n.colour,1.55))
    g.addColorStop(n.material==='metal'?.32:.54,n.colour)
    g.addColorStop(.93,shade(n.colour,.48))
    g.addColorStop(1,shade(n.colour,1.16))
    c.fillStyle=g
    disc(c,0,0,1)
    c.clip()
    c.globalAlpha=.23
    c.fillStyle='#fff'
    c.strokeStyle='#fff'
    if (n.material==='stripes') for(let i=-5;i<=5;i++) {
      c.beginPath()
      c.ellipse(.16*Math.sin(yaw),-.8+.19*i,1.25,.25,rad(-14),0,Math.PI)
      c.lineWidth=.028+.05*Math.abs(Math.sin(i*3))
      c.stroke()
    }
    if (n.material==='dots') for(let i=0;i<40;i++) disc(c,Math.sin(i*7+yaw),Math.cos(i*13),.04)
  } else if (n.shape==='ring') {
    c.beginPath()
    c.ellipse(0,0,1,.28+.15*Math.sin(yaw),0,0,circle)
    c.stroke()
  } else if (n.shape==='path') {path(c,n.path.map(p=>[p.x/100,-p.y/100]),false); c.stroke()}
  else if (n.shape==='leaf') {
    c.beginPath(); c.moveTo(-1,0); c.quadraticCurveTo(.4,-1.7,1,0); c.quadraticCurveTo(-.4,1.7,-1,0); c.fill()
  } else if(n.shape==='plane') c.fillRect(-1,-.8,2,1.6)
  else if(n.shape==='sprite') {
    c.font='1.5px sans-serif'; c.textAlign='center'; c.textBaseline='middle'
    c.fillText({moon:'☾',sun:'☀',heart:'♥',spark:'✦',petal:'✿'}[n.sprite],0,0)
  } else {
    path(c,Array.from({length:10},(_,i)=>[Math.sin(i*circle/10)*(i%2?.43:1),-Math.cos(i*circle/10)*(i%2?.43:1)]))
    c.fill()
  }
}

export function paint(canvas,scene,t,angle,selected,gpu) {
  const c=canvas.getContext('2d')
  if (!c) return []
  const scale=canvas.height/200
  c.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2)
  sky(c,scene,t)
  const yaw=scene.dimension===3?rad(angle):0
  const points=[]
  for (const [i,n] of scene.nodes.entries()) {
    if (!n) continue
    const p=n.position,parent=points[n.parent]
    const x=p.x+(parent?.x||0),y=p.y+(parent?.y||0),z=(p.z||0)+(parent?.z||0)
    const depth=scene.dimension===3?x*Math.sin(yaw)+z*Math.cos(yaw):i
    const k=scene.dimension===3?360/(360-Math.max(-150,Math.min(depth,150))):1
    const drift=n.motion==='drift'?2*Math.sin(t*1.6+i):0
    points[i]={i,x,y,z,depth,k,u:k*(x*Math.cos(yaw)-z*Math.sin(yaw)),v:k*(-y+drift)}
  }
  const visible=points.filter(Boolean).sort((a,b)=>a.depth-b.depth)
  const depth=scene.dimension===3 && gpu?.draw?.(c,scene,visible,t,yaw)
  const mode=depth?'webgl':'canvas'
  if (canvas.dataset.renderer!==mode) canvas.dataset.renderer=mode
  for(const p of visible) {
    const node=scene.nodes[p.i]
    c.save()
    c.translate(p.u,p.v)
    c.scale(p.k,p.k)
    if (selected===p.i) {
      c.strokeStyle='rgba(255,255,255,.75)'
      c.lineWidth=.65; c.setLineDash([1,1.2]); c.beginPath()
      c.arc(0,0,Math.max(node.size.x,node.size.y)+3,0,circle)
      c.stroke(); c.setLineDash([])
    }
    if (!depth || !meshes.includes(node.shape)) object(c,node,t,yaw,scene.light)
    c.restore()
  }
  return visible
}
