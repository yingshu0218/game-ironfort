import {fullDeck} from './growth.js'
import {newHealth} from './service.js'
import {Simulation} from './simulation.js'
import {catalog,legions,isSea,isAir,planWave} from './legions.js'
import {spawn,patterns,alignArrivals} from './invasion.js'
import {giantFrame} from './flightCam.js'
import {front,isGiant} from './airspace.js'
import {attackOf} from './enemyAttacks.js'
import {units} from './rules.js'
import {PI,clamp} from './mesh.js'
import {rigs} from './mechs.js'
import {height,terrainSurface} from './terrain.js'
import {hulls} from './waves.js'
export const fleetOrder=[17,3,16,27,28,29]
export const walkerOrder=[24,25,21,26]
// Cross-country demonstration. Each machine keeps its own army colours.
// Use the active landscape, with a hilly test course for flat city maps.
export function walkerDrill(battle,emit){
 const s=battle.state,map=s.map>=4?3:s.map
 const g=new Simulation({...s,...fullDeck(),map,integrity:newHealth(),outages:[],levels:s.levels.slice(),fit:s.fit.slice(),tiers:s.tiers.slice(),
  wave:1,record:1,elapsed:0,hp:12000,time:973,weather:0,auto:false,
  raidGroup:-1,raidLeft:0,cool:0,attack:0,autoLevel:false,autoBurst:false},emit)
 g.practice=true;g.enemies=[];g.next=999;g.distance=map===s.map?battle.distance:0
 g.showcase={walkers:true,name:'机甲越野',duration:24}
 g.plan={...g.plan,giant:null,kinds:walkerOrder,roster:walkerOrder}
 for(const [i,k] of walkerOrder.entries()){
  const e=spawn(g,-.398-i*.178,front(k)-[34,26,19,21][i],k)
  e.legion=[0,3,3,4][i]
 }
 return g
}

export const showDuration=16
// A separate practice simulation, with the city's batteries at rest.
// Advance the walk-in so the first attack starts shortly after opening.
export function showcase(battle,id,kind,emit){
 if(!legions[id]||!catalog(id).includes(kind))throw Error('Unknown guide entry')
 const s=battle.state,sea=isSea(kind)
 const map=sea?1:s.map
 const g=new Simulation({...s,...fullDeck(),integrity:newHealth(),outages:[],levels:s.levels.slice(),fit:s.fit.slice(),tiers:s.tiers.slice(),
  map,wave:1,record:1,elapsed:0,hp:12000,time:1024,weather:0,auto:false,
  raidGroup:-1,raidLeft:0,cool:0,attack:0,autoLevel:false,autoBurst:false},emit)
 g.practice=true;g.distance=battle.distance;g.next=999;g.t=battle.t
 g.showcase={id,kind,name:units[kind][0],attack:attackOf(kind,id),duration:showDuration}
 g.enemies=[]
 g.plan={...planWave(id+1,map),kinds:[kind],roster:[kind],lead:kind,mono:true,
  label:'攻击演示',mode:'攻击演示',elite:kind===4,weights:[1],sum:1,airOnly:isAir(kind),waterOnly:sea,raids:[[kind],[kind]]}
 if(s.map===map)g.nearbyRoofs=battle.nearbyRoofs||(()=>battle.props)
 const count=kind===4||isGiant(kind)||[24,25,26,29,32].includes(kind)?1:[2,7,9,12,14,16,27].includes(kind)?5:3
 for(const side of [1,-1])for(let i=0;i<count;i++){
  const slot=[0,-1,1,-2,2][i],d=front(kind)+Math.abs(slot)*(kind===30?10.3:3.4)
  const lane=kind===5?13:sea?Math.max(4,hulls[kind].length*1.17):kind===31?10:rigs[kind]?8.7:kind===10?6.31:4.83
  const x=sea?(kind===29?34:22)+(slot+Math.floor(count/2))*lane:slot*lane-(rigs[kind]?.265*d:0)
  const angle=Math.asin(x/d)
  const e=spawn(g,side===1?angle:PI-angle,d,kind,slot,side)
  if(!rigs[kind])e.entryX=x
  e.fire=999
 }
 alignArrivals(g)
 const first=g.enemies[0]
 for(let i=0;i<240&&Math.hypot(first.p.x,first.p.z)>patterns[kind].range+4;i++)g.advance(.05)
 for(const e of g.enemies){
  e.fire=.42+Math.abs(e.slot)*.19+(e.arrival<0?.35:0)
  if(kind===15&&e.slot===1)e.hp=e.max*.62
 }
 g.state.elapsed=0
 return g
}

// Keep the camera just behind the demonstration leader, independent of
// the direction it faces during a bank. A side offset keeps the city in view.
export function followCamera(sim,look,aspect){
 const e=(sim.showcase.walkers&&sim.enemies.find(a=>a.kind===look.walker))||sim.enemies[0],{x,y,z}=e.p
 if(e.walk||e.kind>=24){
  const k=e.kind,t=sim.state.elapsed
  const base=({21:24,24:6.52,25:11.2,26:20.8,27:5.7,28:14.5,29:25,30:5.2,31:14.7,32:33})[k]
  const distance=base*clamp(look.zoom,.65,2.4)*Math.max(1,(e.walk?.68:.88)/aspect)
  const orbit=k===32?2.36+.45*Math.sin(.53*t):k===30?1.99+.51*Math.sin(.47*t):e.walk?1.36+.88*Math.cos(t*.32):e.water?1.38+.96*Math.cos(.32*t):.82+.56*Math.sin(.51*t)
  const yaw=(k===31?e.turn+PI:Math.atan2(x,z))+look.yaw-orbit
  const focus=y+(({21:4.48,24:1.55,25:2.08,26:3.34,27:.42,28:1.78,29:2.05})[k]||.09)
  const angle=k===32?.26:k===29?.182:k===30?.137:e.air?clamp(-e.vy/Math.max(4,e.velocity)*.44,-.25,.39):.051
  const elev=clamp(look.elev+angle,-.31,1.42)
  const floor=height(x+distance*Math.sin(yaw)*Math.cos(elev),z+sim.distance+distance*Math.cos(yaw)*Math.cos(elev),sim.state.map)
  let eye=Math.max(focus,floor+1.31-distance*Math.sin(elev))
  if(e.walk){
   // Test each sight line back from the feet, so a ridge between the
   // subject and the camera can lift the boom before hiding the chassis.
   const dx=distance*Math.sin(yaw)*Math.cos(elev),dz=distance*Math.cos(yaw)*Math.cos(elev)
   let rise=0
   for(const f of e.walk.feet){
    for(let i=3;i<13;i++){
     const a=i/13
     const px=f.p.x+(x+dx-f.p.x)*a,pz=f.p.z+(z+sim.distance+dz-f.p.z)*a
     const gap=terrainSurface(px,pz,sim.state.map,sim.distance)+.18-f.p.y
     rise=Math.max(rise,gap/a+f.p.y-eye-distance*Math.sin(elev))
    }
   }
   const dt=clamp(sim.t-(look.stamp??sim.t),0,.21)
   look.stamp=sim.t
   rise=Math.min(rise,distance*.79)
   look.rise??=rise
   look.rise+=(rise-look.rise)*(1-Math.exp(-dt*(rise>look.rise?9.8:2.68)))
   eye+=look.rise
  }
  return {yaw,elev,distance,focus,eye,cx:x,cz:z,fov:clamp(48/aspect,46,74)}
 }
 if(isGiant(e.kind))return giantFrame(sim,e,look,aspect)
 const yaw=Math.atan2(x,z)+look.yaw
 const wide=e.kind===4||e.kind===5||e.kind===17
 const d=(wide?24:16.5)*clamp(look.zoom,.88,2.4)*Math.max(1,.64/aspect)
 const dx=(e.water?6.3:e.air?5.8:4.1)*clamp(aspect*.88,.51,1)
 const elev=look.elev+clamp(Math.atan2(y,Math.hypot(x,z))*.78,0,.49)
 return {yaw,elev,distance:d,eye:y+(wide?4.1:1.55),cx:x+Math.cos(yaw)*dx,
  cz:z-Math.sin(yaw)*dx,focus:y+(e.air?1.32:1.51),fov:clamp(48/aspect,48,77)}
}

// A standalone coastal engagement. Only a copy of the active loadout is
// used. All six hulls steer and fight through the normal simulation.
export function fleetDrill(battle,emit){
 const s=battle.state
 const g=new Simulation({...s,...fullDeck(),map:1,integrity:newHealth(),outages:[],levels:s.levels.map(()=>3),
  fit:s.fit.slice(),tiers:s.tiers.map(()=>0),wave:12,record:12,elapsed:0,hp:12000,time:1021,
  auto:false,weather:0,raidGroup:-1,raidLeft:0,cool:0,attack:0,autoLevel:false,autoBurst:false},emit)
 g.practice=true;g.next=999;g.enemies=[]
 if(s.map===1)g.distance=battle.distance
 g.showcase={fleet:true,id:5,kind:17,name:'霜潮编队',attack:{name:'海战演练'},duration:24}
 const array=[
  [17,45,117],[17,27,132],[17,67,125],[29,83,133],
  [3,32,125],[28,59,117],[28,74,103],[3,24,107],
  [16,36,136],[16,54,132],[27,26,145],[27,67,137],[27,91,109]
 ]
 for(const side of [1,-1])for(const [kind,x,z] of array){
  const e=spawn(g,Math.atan2(x,side*z),Math.hypot(x,z),kind,0,side)
  e.entryX=x;e.fire=999
 }
 for(let i=0;i<96;i++)g.advance(.025)
 for(const e of g.enemies)e.fire=.42+g.rand()*1.7
 for(let j=0;j<7;j++)spawn(g,Math.PI*.32-.33+.12*j,189+4*(j%3),7)
 g.next=1.6;g.state.elapsed=0
 return g
}

export function fleetCamera(sim,look,aspect){
 const {enemies}=sim
 let target=enemies.find(e=>e.uid===look.target&&e.hp>0)
 if(!target){
  // Cut to a nearby survivor on loss instead of swinging through the fleet.
  let score=Infinity
  for(const e of enemies){
   if(!e.water||e.hp<=0)continue
   const gap=look.anchor?e.p.distanceTo(look.anchor):0
   const cost=(e.kind===look.hull?0:280)+gap
   if(cost<score){score=cost;target=e}
  }
  if(!target)return null
  look.target=target.uid;look.anchor=target.p.clone()
 }
 const dt=clamp(sim.t-(look.stamp??sim.t),0,.22)
 look.stamp=sim.t
 const {x,z}=target.p
 // Float the camera independently of pitch and wave-induced heave.
 look.anchor.lerp(target.p,1-Math.exp(-dt*11))
 const size=hulls[target.kind].length,wide=size>6,t=sim.state.elapsed
 const yaw=Math.atan2(x,z)+look.yaw+.48+.58*Math.sin(.28*t-.83)
 const high=clamp(look.elev+.064*Math.sin(.46*t-.5),.062,1.42)
 const d=(wide?5+size*1.32:4.7+size*1.44)*clamp(look.zoom,.54,3)*Math.max(1,.79/aspect)
 const dx=(wide?1.38:.79)*clamp(aspect*.84,.44,1)
 const u=Math.sin(yaw),v=Math.cos(yaw),cx=look.anchor.x+v*dx,cz=look.anchor.z-u*dx
 // Ease up over nearby traffic, then return to the waterline. Tracking
 // stays in scene space so a turn of the bow never rotates the camera.
 let rise=0
 if(high<.52)for(const e of enemies){
  if(e===target||!e.water)continue
  const x=e.p.x-cx,z=e.p.z-cz,a=x*u+z*v
  if(a<1.6||a>d+6)continue
  const width=2.7+hulls[e.kind].length*.52
  const f=clamp(1.48-Math.abs(x*v-z*u)/width)*clamp((d+6-a)/5)*clamp((a-1.6)/3)
  rise=Math.max(rise,f*(2.2+hulls[e.kind].length*.47))
 }
 look.boom??=rise
 look.boom+=(rise-look.boom)*(1-Math.exp(-dt*(rise>look.boom?6.8:2.16)))
 return {yaw,elev:high,distance:d,eye:(wide?.63+size*.14:1.04)+look.boom*(1-clamp((high-.25)/.27)),
  cx,cz,focus:wide?size*.137:.463,fov:clamp(46/aspect,45,73)}
}
