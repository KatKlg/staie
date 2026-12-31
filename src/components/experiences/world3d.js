// MARK: - A single bounded WebGL depth buffer shared by visible 3D views.
// The Canvas layer paints the sky, weather, sprites and accessible selection.
import { geometry, meshes } from './geometry'

const vertex=`
attribute vec3 aPosition, aNormal;
uniform vec3 uSize, uCenter;
uniform vec2 uRotation;
varying vec3 vNormal, vPoint;
mat2 turn(float t) { return mat2(cos(t),sin(t),-sin(t),cos(t)); }
vec3 rotate(vec3 v) {
  v.yz=turn(uRotation.y)*v.yz;
  v.xy=turn(uRotation.x)*v.xy;
  return v;
}
uniform float uCamera;
void main(){
  vec3 p=rotate(aPosition*uSize);
  p.xz=turn(uCamera)*p.xz;
  p+=uCenter;
  vPoint=aPosition;
  vNormal=normalize(rotate(aNormal/max(uSize,vec3(0.1))));
  vNormal.xz=turn(uCamera)*vNormal.xz;
  float w=360.0-p.z;
  gl_Position=vec4(p.x*360.0/140.0,p.y*3.6,1.02*w-42.0,w);
}`
const fragment=`
precision mediump float;
uniform vec3 uColour,uLight;
uniform float uFinish;
varying vec3 vNormal,vPoint;
void main(){
  vec3 n=normalize(vNormal);
  vec3 l=normalize(uLight+vec3(0.01));
  float rim=pow(1.0-abs(n.z),2.6);
  float spec=pow(max(0.0,dot(n,normalize(l+vec3(0.0,0.0,1.0)))),uFinish==1.0?20.0:40.0);
  vec3 tint=uColour;
  if(uFinish==2.0) tint+=vec3(.23,.18,.13)*smoothstep(.72,.93,sin(23.0*vPoint.y+vPoint.x*3.0+sin(vPoint.z*3.0)));
  if(uFinish==3.0) tint+=vec3(.34)*smoothstep(.76,.97,sin(vPoint.y*24.0)*sin(vPoint.x*24.0));
  vec3 colour=tint*(.42+.69*max(dot(n,l),0.0))+rim*(tint*.45+.22)+spec*(uFinish==1.0?.8:.25);
  if(uFinish==4.0) colour+=tint*.34;
  if(uFinish==5.0) colour=mix(colour,vec3(.87,.86,1.0),.19+.45*rim);
  gl_FragColor=vec4(colour,1.0);
}`

function create() {
  const surface=document.createElement('canvas')
  surface.width=840
  surface.height=600
  const gl=surface.getContext('webgl',{antialias:true,alpha:true,depth:true})
  if (!gl) return null
  const program=gl.createProgram()
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {gl.deleteProgram(program);return null}
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  const uniforms=Object.fromEntries(['Camera','Size','Center','Rotation','Finish','Light','Colour'].map(k=>[k,gl.getUniformLocation(program,'u'+k)]))
  const attributes=['aPosition','aNormal'].map(key=>gl.getAttribLocation(program,key))
  const buffers=new Map()
  function draw(c,scene,points,time,angle) {
    if (gl.isContextLost()) return false
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(uniforms.Camera,angle)
    const light=scene.light
    gl.uniform3f(uniforms.Light,light.x,light.y,light.z||0)
    for (const point of points) {
      const n=scene.nodes[point.i]
      if (!meshes.includes(n.shape)) continue
      if (!buffers.has(n.shape)) {
        const data=geometry(n.shape), buffer=gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
        buffers.set(n.shape,{buffer,count:data.length/6})
      }
      const {buffer,count}=buffers.get(n.shape)
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      attributes.forEach((loc,i)=>{
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,i*12)
      })
      const k=n.motion==='pulse'?1+.06*Math.sin(time*2):1
      gl.uniform3f(uniforms.Size,n.size.x*k,n.size.y*k,(n.size.z||n.size.x)*k)
      const depth=Math.max(-150,Math.min(point.depth,150))
      gl.uniform3f(uniforms.Center,point.u/point.k,-point.v/point.k,depth)
      const spin=n.motion==='spin'?time*.45:n.motion==='flutter'?Math.sin(time*4)*.24:0
      gl.uniform2f(uniforms.Rotation,(n.rotation||0)*Math.PI/180+spin,n.shape==='ring'?.37:.16)
      gl.uniform1f(uniforms.Finish,['matte','metal','stripes','dots','glow','glass'].indexOf(n.material))
      gl.uniform3fv(uniforms.Colour,n.colour.slice(1).match(/../g).map(s=>parseInt(s,16)/255))
      gl.drawArrays(gl.TRIANGLES,0,count)
    }
    c.drawImage(surface,-140,-100,280,200)
    return true
  }
  return {draw,dispose(){
    for(const {buffer} of buffers.values()) gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }}
}

let renderer,clients=0,timer
export function acquire() {
  clearTimeout(timer)
  if (renderer===undefined) {
    try {renderer=create()} catch {renderer=null}
  }
  clients++
  return {draw:renderer?.draw,release(){
    if (--clients===0) timer=setTimeout(()=>{renderer?.dispose();renderer=undefined},250)
  }}
}
