// MARK: - Trusted, unit-sized meshes. No vertex or shader programs cross the wire.
const tau=Math.PI*2
const norm=p=>{
  const n=Math.hypot(...p)||1
  return p.map(x=>x/n)
}
const vector=(a,b)=>a.map((v,i)=>v-b[i])
function normal(a,b,c) {
  const [x,y,z]=vector(b,a),[u,v,w]=vector(c,a)
  return norm([y*w-z*v,z*u-x*w,x*v-y*u])
}
function lathe(kind) {
  const vertices=[]
  const segments={sphere:28,ring:56,cylinder:20,cone:20,box:4,crystal:6,plane:4}[kind]
  const bands=kind==='sphere'?16:kind==='ring'?8:kind==='crystal'?2:3
  const point=(i,j)=>{
    const a=i/segments*tau+(segments===4?Math.PI/4:0)
    const c=Math.cos(a),s=Math.sin(a)
    if (kind==='ring') {
      const t=j/bands*tau, r=1+.022*Math.cos(t)
      return [c*r,.022*Math.sin(t),s*r]
    }
    const b=j/bands*Math.PI-Math.PI/2
    if (kind==='sphere') return [c*Math.cos(b),Math.sin(b),s*Math.cos(b)]
    if (kind==='crystal') return [j===1?c:0,j-1,j===1?s:0]
    const radius=j===0||j===3||kind==='cone'&&j===2?0:segments===4?Math.SQRT2:1
    return [c*radius,(j<2?-1:1)*(kind==='plane'?.035:1),s*radius]
  }
  for(let i=0;i<segments;i++) for(let j=0;j<bands;j++) {
    const a=point(i,j),b=point(i,j+1),c=point(i+1,j+1),d=point(i+1,j)
    for (const tri of [[a,b,c],[a,c,d]]) {
      const n=normal(...tri)
      if (!Math.hypot(...n)) continue
      for (const p of tri) vertices.push(...p,...(kind==='sphere'?p:n))
    }
  }
  return new Float32Array(vertices)
}
export const meshes=['sphere','ring','box','crystal','cylinder','cone','plane']
export function geometry(shape) {
  if (!meshes.includes(shape)) throw Error('Unsupported geometry')
  return lathe(shape)
}
