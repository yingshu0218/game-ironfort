import {clamp,sin,cos,hypot,vec} from './mesh.js'
import {height,terrainSurface} from './terrain.js'
import {smooth} from './motion.js'
import {isGiant} from './airspace.js'
import {drivePose} from './walk.js'

// The director reads the running battle. It never writes to a round,
// advances combat or spends any of the simulation's random stream.
const labels=['仰望弹幕','机群穿越','远空回望','侧翼长镜']
const lengths=[5.55,4.76,5.63,5.11]
const tau=Math.PI*2
function select(sim,previous){
 const weight=new Map()
 for(const b of sim.shots){
  if(!b.antiAir||!b.target||b.target.hp<=0)continue
  weight.set(b.target,(weight.get(b.target)||0)+(b.passed?.38:1))
 }
 let best=null,high=-Infinity
 for(const e of sim.enemies){
  if(!e.air||e.hp<=0)continue
  const p=e.p,r=hypot(p.x,p.z)
  const score=Math.min(32,weight.get(e)||0)*.68+Math.min(16,p.y*.65)
   +Math.min(11,r*.34)-Math.abs(r-63)*.074+(isGiant(e.kind)?3.7:0)-(e.uid===previous?5:0)
  if(score>high){high=score;best=e}
 }
 return best
}
function cut(film,sim){
 const prior=film.shot
 const k=prior?.type==='canopy'?(prior.k+1)%4:0
 const e=select(sim,prior?.uid)
 const pos=e?.p.clone()||vec(56,24,76)
 const angle=Math.atan2(pos.x,pos.z)
 const side=film.take%2?-1:1
 film.shot={type:'canopy',k,age:0,length:lengths[k],label:labels[!e&&(k===1||k===3)?0:k],
  angle,side,uid:e?.uid,kind:e?.kind,pos,missing:0,wave:sim.state.wave,travel:sim.distance}
 film.skip=false;film.take++
}
export function skyWatchView(film,sim,fx,dt,aspect){
 const prev=film.shot
 if(!prev||prev.type!=='canopy'||film.skip||prev.age>=prev.length||prev.wave!==sim.state.wave||
    prev.k===1&&prev.missing>.81&&prev.age>1.31)cut(film,sim)
 const q=film.shot,step=Math.min(.18,dt)
 q.age+=dt
 const e=q.uid==null?null:sim.enemies.find(a=>a.uid===q.uid)||fx.wrecks.find(a=>a.uid===q.uid)
 if(e){
  q.pos.z-=sim.distance-q.travel
  q.pos.lerp(e.p,1-Math.exp(-step*(q.k===1?10:4)))
  const gap=Math.atan2(q.pos.x,q.pos.z)-q.angle
  if(hypot(q.pos.x,q.pos.z)>8){
   const cap=step*(film.reduced?.24:q.k===1?.71:.36)
   q.angle+=clamp(Math.atan2(sin(gap),cos(gap))*(1-Math.exp(-step*3)),-cap,cap)
  }
 }else q.missing+=dt
 q.travel=sim.distance
 const t=film.reduced?.5:smooth(q.age,0,q.length)
 const narrow=clamp(1.13-aspect),wide=Math.max(1,.79/aspect)
 const lift=drivePose(sim).elevation,side=q.side
 let cx=0,cz=0,focus=8+lift,eye=2.1,distance=34,yaw=q.angle+Math.PI,fov=54
 if(q.k===1&&q.uid!=null){
  // Stay beside the aircraft. Preserve enough sky beyond the silhouette
  // to see the older rounds continue behind it.
  cx=q.pos.x;cz=q.pos.z;focus=Math.max(5,q.pos.y)
  const big=isGiant(q.kind)
  yaw=q.angle+side*(1.85-.73*t)
  distance=(big?32:17)*(1.13-.19*t)*Math.max(1,.7/aspect)
  eye=focus+distance*(-.11+.18*t)
  fov=big?53:49
 }else if(q.k===2){
  // From outside the formation, look back down along the luminous fan.
  const altitude=clamp(q.pos.y/Math.max(28,hypot(q.pos.x,q.pos.z)),.19,.86)
  yaw=q.angle+side*(.21-.37*t)
  distance=(97-33*t)*Math.max(1,.68/aspect)
  eye=7+distance*altitude
  focus=10+lift
  fov=55
 }else if(q.k===3&&q.uid!=null){
  const reach=clamp(hypot(q.pos.x,q.pos.z),32,112)
  const offset=reach*(.32+.12*t)/wide
  cx=sin(q.angle)*offset;cz=cos(q.angle)*offset
  focus=9+q.pos.y*.36;eye=6.3+14*t
  distance=(62+.48*reach)*wide
  yaw=q.angle+side*(1.83-.39*t)
  fov=46
 }else{
  yaw+=side*(.62-.92*t)
  distance=(37-6.3*t)*Math.max(1,.78/aspect)
  eye=2.4+lift+1.9*t
  focus=eye+.302*distance
  fov=56
 }
 const x=cx+distance*sin(yaw),z=cz+distance*cos(yaw),map=sim.state.map
 const floor=Math.max(0,height(x,z+sim.distance,map),terrainSurface(x,z+sim.distance,map,sim.distance))
 eye=Math.max(eye,floor+2,hypot(x,z)<13?16+lift:0)
 film.heading=yaw%tau
 return {cx,cz,distance,yaw,elev:0,eye,focus,fov:fov+11*narrow}
}
