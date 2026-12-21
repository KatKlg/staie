// Staie Astral Nebula final. Rendering math and timings from the supplied renderer.
// StaieOrb.js owns the element lifecycle and accessible controls.
import { paths } from "./assistanceIcons.js"

// Keep the app's original 17px icon inside the 32px sphere (radius 35 in scene units).
const glyphRadius = 35 * 17 / 32
const TAU=Math.PI*2, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)},ease=x=>1-Math.pow(1-clamp(x),3);
const norm=p=>{const n=Math.hypot(...p)||1;return p.map(x=>x/n)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rx=(p,a)=>[p[0],p[1]*Math.cos(a)-p[2]*Math.sin(a),p[1]*Math.sin(a)+p[2]*Math.cos(a)],ry=(p,a)=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],-p[0]*Math.sin(a)+p[2]*Math.cos(a)],rz=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a),p[2]];
function noise(j,s){const x=Math.sin(j*127.1+s*311.7)*43758.5453;return x-Math.floor(x)}
function orbit(a,r,s){return s.u.map((u,i)=>r*(u*Math.cos(a)+s.v[i]*Math.sin(a)))}
function line(c,p,col,w){if(p.length<2)return;c.beginPath();c.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)c.lineTo(p[i][0],p[i][1]);c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke()}
function curve(c,fn,a,b,n,side,col,w){let seg=[],prev=fn(a);if(prev[2]*side>=0)seg.push(prev);for(let i=1;i<=n;i++){const q=fn(mix(a,b,i/n)),pv=prev[2]*side>=0,qv=q[2]*side>=0;if(pv!==qv){const f=prev[2]/(prev[2]-q[2]),edge=[mix(prev[0],q[0],f),mix(prev[1],q[1],f),0];if(pv){seg.push(edge);line(c,seg,col,w);seg=[]}else seg=[edge]}if(qv)seg.push(q);prev=q}line(c,seg,col,w)}
const STAIE_ICONS = {
  sparkles:'<path d="M12 2c.8 6.1 3.9 9.2 10 10-6.1.8-9.2 3.9-10 10C11.2 15.9 8.1 12.8 2 12c6.1-.8 9.2-3.9 10-10Z"/><path d="M20 2v4m-2-2h4"/>',
  heart:'<path d="M20.8 8.5c0 4.4-8.8 10-8.8 10s-8.8-5.6-8.8-10a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3 5.3-2.3Z"/>',
  moon:'<path d="M20.5 15.2A8.9 8.9 0 0 1 8.8 3.5a9 9 0 1 0 11.7 11.7Z"/>',
  feather:'<path d="M4 20 17 7M7 17C3 8 12 3 21 3c0 9-5 18-14 14ZM12 12h5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  shield:'<path d="M12 3 20 6v5c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z"/><path d="m9 12 2 2 4-4"/>',
  orbit:'<ellipse cx="12" cy="12" rx="10" ry="4.6" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.6" transform="rotate(-45 12 12)"/><circle cx="12" cy="12" r="1.5"/>',
  coffee:'<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Zm13 1h2a3 3 0 0 1 0 6h-2M8 3v3m5-3v3"/>',
  lightbulb:'<path d="M9 18h6m-5 3h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7l-1 1H9l-1-1Z"/>'
};
// Preserve the supplied glyphs. Additional opportunity icons come exclusively
// from the local Staie registry, never from model-supplied markup.
for (const [id, path] of Object.entries(paths)) {
  if (!Object.hasOwn(STAIE_ICONS, id)) STAIE_ICONS[id] = '<path d="' + path + '"/>'
}

export class AstralNebulaRenderer {
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.rgb=[225,165,208];this.icon='heart';this.opening=.23;this.drift=1.2;this.layers=[true,true,true];this.images=new Map();}
  configure(color,icon){const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color:'#b4a6dd';this.rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));this.icon=Object.hasOwn(STAIE_ICONS,icon)?icon:'sparkles';}
  rgba(a,white=0){return `rgba(${this.rgb.map(n=>Math.round(mix(n,255,white))).join(',')},${clamp(a)})`}
  dot(c,x,y,r,a,glow=false){if(a<=.002||r<=0)return;c.save();if(glow){c.shadowColor=this.rgba(a,.55);c.shadowBlur=6}c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=this.rgba(a,.43);c.fill();c.restore()}
  glyph(c,icon,size,alpha,idle=false){const key=icon+'|'+(idle?'#9183a5':this.rgba(1,.5));if(!this.images.has(key)){const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="${key.split('|')[1]}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${STAIE_ICONS[icon]||STAIE_ICONS.sparkles}</svg>`);if(this.images.size>32)this.images.clear();this.images.set(key,img)}const img=this.images.get(key);c.save();c.globalAlpha*=alpha;if(img.complete&&img.naturalWidth)c.drawImage(img,-size,-size,size*2,size*2);else{c.beginPath();c.moveTo(0,-size*.8);c.quadraticCurveTo(1,-1,size*.8,0);c.quadraticCurveTo(1,1,0,size*.8);c.quadraticCurveTo(-1,1,-size*.8,0);c.quadraticCurveTo(-1,-1,0,-size*.8);c.strokeStyle=idle?'#9183a5':this.rgba(1,.5);c.lineWidth=1.5;c.stroke()}c.restore()}
  sphere(c,r,t,spin,alpha,worldY){if(r<.5||alpha<=0)return;const col=(a,w=0)=>this.rgba(a,w);c.save();c.globalAlpha*=alpha;
    // The blurred reflection is anchored to the canvas (not the orb).
    // In local sphere coordinates, subtract its full vertical displacement.
    const lightX=-13,lightY=-18-worldY,lightRadius=23;
    const base=c.createRadialGradient(-r*.14,-r*.10,r*.03,0,0,r*1.14);base.addColorStop(0,col(.17));base.addColorStop(.7,col(.075));base.addColorStop(1,col(.24,.09));c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle=base;c.fill();
    c.save();c.beginPath();c.arc(0,0,r-.3,0,TAU);c.clip();const turn=spin+t*.50,trans=p=>rz(rx(ry(p,turn),.34+.16*Math.sin(t*.30)),-.12);
    for(let j=0;j<3;j++){const lo=j*Math.PI/3;curve(c,a=>trans([r*Math.cos(a)*Math.cos(lo),r*Math.sin(a),r*Math.cos(a)*Math.sin(lo)]),0,TAU,120,1,col(.20,.12),.8)}
    for(const lat of [-.47,.40])curve(c,a=>trans([r*Math.cos(lat)*Math.cos(a),r*Math.sin(lat),r*Math.cos(lat)*Math.sin(a)]),0,TAU,110,1,col(.14,.08),.65);
    for(let j=0;j<16;j++){const la=Math.asin(1-2*(j+.5)/16),lo=j*2.399963,p=trans([r*Math.cos(la)*Math.cos(lo),r*Math.sin(la),r*Math.cos(la)*Math.sin(lo)]);if(p[2]>0){const z=p[2]/r;this.dot(c,p[0],p[1],(.43+(j%4)*.21)*(.5+.5*z),smooth(z/.18)*(.19+.49*z))}}
    const shine=c.createRadialGradient(lightX,lightY,0,lightX,lightY,lightRadius);shine.addColorStop(0,col(.27,.65));shine.addColorStop(.4,col(.13,.35));shine.addColorStop(1,col(0));c.fillStyle=shine;c.fillRect(-r,-r,r*2,r*2);c.restore();
    c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=col(.64,.17);c.lineWidth=1.05;c.stroke();
    // Rim illumination points toward the same fixed off-centre light.
    const angle=Math.atan2(-49-worldY,-33);for(let j=0;j<32;j++){const u=(j+.5)/32,a=angle-.64+1.28*j/32,b=a+1.28/32;c.beginPath();c.arc(0,0,Math.max(.1,r-1.6),a,b);c.strokeStyle=col(.65*Math.sin(Math.PI*u),.45);c.lineWidth=1.3;c.stroke()}c.restore();
  }
  aura(c,r,t,a){const g=c.createRadialGradient(0,0,r*.3,0,0,r*2.6);g.addColorStop(0,this.rgba(.19*a));g.addColorStop(.43,this.rgba(.09*a));g.addColorStop(1,this.rgba(0));c.fillStyle=g;c.beginPath();c.arc(0,0,r*2.6,0,TAU);c.fill()}
  specs(t){const v=[0,Math.sin(this.opening),Math.cos(this.opening)],rock=.245*Math.sin(t*.57);return [-Math.PI/4+rock,Math.PI/4+rock,0].map((az,i)=>{const u=norm([Math.cos(az),Math.sin(az),-Math.sin(az)*v[1]/v[2]]);return {r:62,u,v,normal:norm(cross(u,v)),rate:[.47,-.36,.87][i],phase:[.5,2.6,4.2][i],alpha:[.96,.89,.96][i],seed:i+1,count:[36,32,0][i]}})}
  particles(s,m,age){const arr=[],appear=smooth(age/.10),phase=s.phase+m.t*s.rate;for(let j=0;j<s.count;j++){const seed=s.seed,n=noise(j,seed),a=phase+j/s.count*TAU+this.drift*Math.sin(m.t*(.65+.65*noise(j,seed+7))+j*2.399)*.034,rr=s.r+this.drift*(1.55*Math.sin(j*5.93+seed*2+m.t*.85)+1.2*Math.cos(j*2.2)),target=orbit(a,rr,s),wander=this.drift*2.1*Math.sin(m.t*(.55+n*.5)+j*3.1);for(let k=0;k<3;k++)target[k]+=s.normal[k]*wander;const f=smooth((age-n*.17)/.88),theta=j*2.399963+seed*1.71+(1-f)*m.t*(1.9+noise(j,seed+4))+f*Math.PI*.85*(1-f),radius=78+29*noise(j,seed+8),source=[radius*Math.cos(theta),radius*Math.sin(theta)*(.73+.24*noise(j,seed+9)),(noise(j,seed+10)-.5)*80],p=rz(source.map((v,k)=>mix(v,target[k],f)),Math.sin(Math.PI*f)*.68*(seed===1?1:-1)),cluster=.61+.39*Math.pow(.5+.5*Math.cos(a-phase),2.6),twinkle=.82+.18*Math.sin(j*3.1+m.t*.85+seed)**2,alpha=appear*mix(.37+.53*noise(j,seed+2),.92*s.alpha*cluster*twinkle,f),r=(.95+1.05*noise(j,seed+5))*mix(1,.83+.17*Math.abs(clamp(p[2]/s.r,-1,1)),f);arr.push({p,r,alpha,glow:j%13===0&&alpha>.45})}return arr}
  dust(c,s,particles,age,side){const f=smooth((age-.4)/.65);if(f>0)curve(c,a=>orbit(a,s.r,s),0,TAU,90,side,this.rgba(f*.075),.5);for(const d of particles)if((d.p[2]>=0?1:-1)===side)this.dot(c,d.p[0],d.p[1],d.r,d.alpha,d.glow)}
  silk(c,s,m,age,side){const f=smooth((age-.10)/.82);if(f<=0)return;const r=s.r+6*(1-f),a=s.phase+m.t*s.rate,fn=x=>orbit(x,r,s),alpha=s.alpha*f,length=2.65*f;curve(c,fn,0,TAU,90,side,this.rgba(.19*alpha),.60);for(let j=0;j<72;j++){const x=j/72,y=(j+1)/72,e=Math.sin(Math.PI*(.03+.94*x));curve(c,fn,a-x*length,a-y*length,2,side,this.rgba(alpha*(.22+.56*e),.17),.65+3.55*e*f);curve(c,fn,a-x*length,a-y*length,2,side,this.rgba(alpha*.8*e,.62),.56)}const lead=fn(a);if(lead[2]*side>=0)this.dot(c,lead[0],lead[1],1.85,.9*alpha,true)}
  motion(age){const p=clamp(age/1.4),settle=smooth((p-.72)/.28),k=mix(clamp(.12+.88*(1-Math.exp(-7*p)*Math.cos(14.5*p)),.12,1.22),1,settle);let bounce=0,start=0;for(const [duration,height] of [[.80,25],[.38,7.8],[.22,2.1]]){if(age<start+duration){const u=clamp((age-start)/duration);bounce=-4*height*u*(1-u);break}start+=duration}const f=Math.max(0,age-1.4);return {p,k,bounce,float:-2.8*Math.sin(f*1.15)*smooth(f/.70),t:age+(1-Math.exp(-4*age))/4,spin:ease(p)*TAU*1.35,alpha:smooth(p/.25)}}
  draw(age,active=true,fade=1){const c=this.c,scale=this.canvas.width/260;c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,260,260);c.save();c.translate(130,130);if(!active||age<0){this.glyph(c,'sparkles',glyphRadius,.85,true);c.restore();return}const m=this.motion(age);c.globalAlpha*=fade;c.translate(0,m.float);if(m.p<.24)this.glyph(c,'sparkles',glyphRadius,1-smooth(m.p/.24),true);const r=35*m.k*(1+.018*Math.sin(m.t*1.08)),rings=this.specs(m.t),particles=rings.slice(0,2).map(s=>this.particles(s,m,age));c.save();c.translate(0,m.bounce);this.aura(c,r,m.t,m.alpha*(.84+.16*Math.sin(m.t*1.1)));c.restore();const orbits=side=>{for(let i=0;i<2;i++)if(this.layers[i])this.dust(c,rings[i],particles[i],age,side);if(this.layers[2])this.silk(c,rings[2],m,age,side)};
    c.save();c.beginPath();c.rect(-180,-180,360,360);c.moveTo(r,m.bounce);c.arc(0,m.bounce,r,0,TAU);c.clip('evenodd');orbits(-1);c.restore();c.save();c.beginPath();c.arc(0,m.bounce,r,0,TAU);c.clip();c.globalAlpha*=mix(1,.055,m.alpha);orbits(-1);c.restore();c.save();c.translate(0,m.bounce);this.sphere(c,r,m.t,m.spin,m.alpha,m.float+m.bounce);c.restore();orbits(1);c.save();c.translate(0,m.bounce);this.glyph(c,this.icon,glyphRadius*m.k,smooth((m.p-.16)/.41));c.restore();c.restore();if(fade<1){c.save();c.translate(130,130);this.glyph(c,'sparkles',glyphRadius,1-fade,true);c.restore()}
  }
}
