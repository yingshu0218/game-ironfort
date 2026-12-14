import {fleetDrill} from './showcase.js'
import {presets,snapshot} from './deckPlans.js'
import {spawn} from './invasion.js'
import {height,terrainSurface} from './terrain.js'
import {clamp,sin,cos,hypot} from './mesh.js'
import {smooth} from './motion.js'
import {drivePose} from './walk.js'

// Independent showcase with a predictable 4-tower formation. The current
// chassis remains on screen. No inventory or campaign cooldown is borrowed.
export function straitDrill(battle,emit){
 const state={...battle.state,...snapshot(presets[0]),map:1,history:[],tally:null,regenLevel:1,droneLevel:1,priority:0}
 const g=fleetDrill({state,distance:0})
 if(emit)g.emit=emit
 g.strait=true
 g.showcase={...g.showcase,name:'海峡夜战',duration:30}
 Object.assign(g.state,{time:1314,weather:0,elapsed:0,kills:0,attack:0,cool:0})
 g.plan.capacity=65
 g.salvo=1.36
 // A second line out to sea keeps both sides of the deck active.
 for(const side of [-1,1]){
  for(const [k,x,z] of [[17,82,61],[28,69,48],[3,52,53],[16,47,38],[27,64,76]]){
   const e=spawn(g,Math.atan2(x,side*z),hypot(x,z),k,0,side)
   e.fire=.42+g.rand()*.83
  }
  for(const j of [0,1,-1])spawn(g,side>0?1.06+j*.093:2.41+j*.093,158+5*j,7,j,side)
 }
 return g
}

// All reinforcements, aircraft and shells run through the campaign's
// motion, damage, destruction and sound. Shots never depend on the camera.
export function straitCues(g,previous){
 const t=g.state.elapsed
 if(previous<9.5&&t>=9.5){
  for(const side of [-1,1]){
   spawn(g,side>0?.96:2.23,178,23,0,side)
   for(let j=-2;j<=2;j++)spawn(g,(side>0?.86:2.41)+j*.086,164+4*Math.abs(j),7,j,side)
  }
 }
 if(previous<14.22&&t>=14.22)g.overdrive()
 if(previous<20.5&&t>=20.5){
  for(const side of [-1,1]){
   for(const [k,x,z] of [[29,104,121],[17,87,104],[3,56,94],[16,51,82]]){
    spawn(g,Math.atan2(x,side*z),hypot(x,z),k,0,side)
   }
  }
 }
}
const names=['岸线齐射','舰队交锋','主甲板','交叉火网','掠浪追击','海峡全景']
const times=[0,4.72,9.43,14.05,19.36,24.51,30]
function chooseHull(g,close){
 let choice,best=-Infinity
 for(const e of g.enemies){
  if(!e.water||e.hp<=0)continue
  const dist=hypot(e.p.x,e.p.z)
  const score=(e.kind===29?4.6:e.kind===28?2.8:e.kind===17?2.1:0)
   +(e.p.x>35?1:0)+e.hp/e.max-Math.abs(dist-(close?65:108))*.071+(e.charge||0)
  if(score>best){choice=e;best=score}
 }
 return choice
}
function cut(film,sim,k){
 const duration=times[k+1]-times[k]
 const hull=k===1||k===4?chooseHull(sim,k===4):null
 film.shot={type:'strait',label:names[k],k,age:0,length:duration,at:sim.state.elapsed,
  uid:hull?.uid,kind:hull?.kind,where:hull?.p.clone(),distance:sim.distance,
  bearing:hull?Math.atan2(hull.p.x,hull.p.z):0}
 film.take++;film.skip=false
}
export function straitView(film,sim,fx,dt,aspect){
 const clock=sim.state.elapsed
 const prev=film.shot
 if(!prev||prev.type!=='strait'||clock<prev.at)cut(film,sim,0)
 else if(film.skip||clock-prev.at>=prev.length-1e-6)cut(film,sim,(prev.k+1)%6)
 const q=film.shot,k=q.k
 q.age=clock-q.at
 const t=film.reduced?.48:smooth(q.age,0,q.length)
 const portrait=clamp(1.05-aspect),wide=Math.max(1,.9/aspect)
 const rise=drivePose(sim).elevation
 let cx=0,cz=0,focus=6+rise,eye=2.3,distance=40,yaw=1.52,elev=.06,fov=46
 if(q.where){
  const actor=sim.enemies.find(e=>e.uid===q.uid)||fx.wrecks.find(w=>w.uid===q.uid)
  if(actor){
   const response=1-Math.exp(-dt*12)
   q.where.lerp(actor.p,response)
   const a=Math.atan2(q.where.x,q.where.z)-q.bearing
   q.bearing+=clamp(Math.atan2(sin(a),cos(a)),-dt*.32,dt*.32)
  }else q.where.z-=sim.distance-q.distance
  q.distance=sim.distance
  const big=q.kind===29,close=k===4
  cx=q.where.x;cz=q.where.z
  const side=Math.sign(cz)||1
  const arc=close?-.24+.54*t:.78-.48*t
  yaw=q.bearing+side*arc
  distance=(big?32:close?18:24)*(1.13-.19*t)*Math.max(1,.77/aspect)
  elev=close?.066+.12*t:.286-.144*t
  eye=big?1.34:.77
  focus=big?3.42:2.23;fov=close?53:47
 }else if(k===2){
  // Shoulder of the forward deck. Clear the superstructure on every chassis.
  cx=5.1;cz=3.4;focus=6.7+rise;eye=8.08+rise
  yaw=-.89+.31*t;distance=(20-2.8*t)*Math.max(1,.7/aspect);elev=.42-.14*t;fov=51
 }else if(k===3){
  yaw=1.84+.81*t;distance=(34.8+5.3*t)*Math.max(1,.84/aspect)
  eye=1.63+rise;focus=eye+.24*distance;fov=55;elev=.057
 }else if(k===5){
  cx=7;cz=-1;eye=5.7;focus=7.6+rise
  yaw=.21-.67*t;distance=(46+13*t)*wide;elev=.288+.13*t;fov=46
 }else{
  yaw=1.08+.64*t;distance=(46-7.9*t)*wide;eye=1.57;focus=5.47+rise
  elev=.078+.055*t;fov=40.5
 }
 fov+=12*portrait
 const x=cx+distance*sin(yaw)*cos(elev),z=cz+distance*cos(yaw)*cos(elev)
 const floor=Math.max(0,height(x,z+sim.distance,1),terrainSurface(x,z+sim.distance,1,sim.distance))
 eye=Math.max(eye,floor+1.25-distance*sin(elev))
 if(hypot(x,z)<13.4)eye=Math.max(eye,14.8+rise-distance*sin(elev))
 film.heading=yaw
 return {cx,cz,distance,yaw,elev,eye,focus,fov}
}
