import {skyWatchView} from './skyWatch.js'
import {straitView} from './strait.js'
import {clamp,cos,sin,PI,hypot} from './mesh.js'
import {isGiant,isFlyby} from './airspace.js'
import {height} from './terrain.js'
import {pickRound,lockRound,releaseRound,chaseLabel,chaseView} from './tracking.js'
import {drivePose} from './walk.js'
import {units,frames} from './rules.js'
import {smooth} from './motion.js'

// Shots use a private presentation clock. No simulation entities, orders,
// saved camera preferences or random number streams are modified here.
const durations={city:6.8,salvo:5.1,sky:6.3,giant:6.7,wing:4.7,sea:5.7,march:5.5,deck:5.8,fall:4}
const diff=(a,b)=>Math.atan2(sin(a-b),cos(a-b))
const angle=e=>Math.atan2(e.p.x,e.p.z)
const alive=e=>e&&e.hp>0
const broad=e=>isGiant(e.kind)||e.kind===4
function strongest(list,score){
 let best=-Infinity,result
 for(const item of list){
  const n=score(item)
  if(n>best){result=item;best=n}
 }
 return result
}
function mainCue(sim,g){
 // Prefer an active corner with a window coming up, or one in recoil.
 if(g.type!==1||g.swap||g.disabled||!alive(g.focus)&&!g.kick)return -Infinity
 const waiting=g.delay>0?g.delay:g.window>0?0:sim.salvo
 return 5*g.kick+Number(g.aligned)*1.25-waiting*.49
}
function skyBearing(contacts,from){
 // Keep the densest moving group in the sky beyond the fortress.
 const buckets=new Float32Array(12),step=PI/6
 for(const e of contacts){
  const i=Math.round((PI+angle(e))/step)%12
  const rank=(e.raid!=null?2:1)+(broad(e)?3:0)+(isFlyby(e)?1:0)
  buckets[i]+=rank;buckets[(i+11)%12]+=.68*rank;buckets[(i+1)%12]+=.68*rank
 }
 let best=0
 for(let i=1;i<12;i++)if(buckets[i]>buckets[best])best=i
 const wanted=best*step
 return from+diff(wanted,from)
}
function choose(film,sim,fx){
 const all=sim.enemies.filter(alive)
 const aircraft=all.filter(e=>e.air)
 const ship=strongest(all.filter(e=>e.water),e=>(e.kind===29?6:e.kind===28?4:Number(e.kind===17)*3)+e.hp/e.max-e.age*.02)
 const giant=strongest(all.filter(broad),e=>(e.kind===4?1:0)+e.hp/e.max+e.charge*.7)
 const wing=strongest(aircraft.filter(e=>!broad(e)),e=>(isFlyby(e)?3:0)+(e.mode==='cross'?2:0)+Math.abs(e.vy)*.055+e.hp/e.max+(e.raid!=null?1:0))
 const tower=strongest(sim.guns,g=>mainCue(sim,g))
 const wreck=fx.wrecks.find(w=>w.giant&&w.t<1.6&&w.p.y>10&&w.uid!==film.subject)
 const picks=[]
 function offer(type,priority,target,yaw=film.heading){
  if(type===film.shot?.type)return
  const gap=film.take-(film.seen[type]??-3)
  const freshness=gap<3?-12:Math.min(11,gap)*1.83
  picks.push({type,priority:priority+freshness,target,yaw})
 }
 offer('city',film.take?3:40,null,film.heading+.59)
 offer('march',sim.state.chassis===2?5:3.3)
 offer('deck',sim.repair?24:2.6)
 if(tower)offer('salvo',7+Math.max(0,1.8-sim.salvo)*2.1,tower)
 if(aircraft.length)offer('sky',6+Math.min(3,aircraft.length/9),null,skyBearing(aircraft,film.heading))
 if(giant)offer('giant',8.4,giant)
 if(wing)offer('wing',isFlyby(wing)?10:5.7,wing)
 if(ship)offer('sea',9.5,ship)
 if(wreck)offer('fall',22,wreck)
 if(sim.polar){
  const cue=['sky','giant','sky','wing','march'][film.take%5]
  const next=picks.find(p=>p.type===cue)
  if(next){
   if(!film.take)next.yaw=.88
   return next
  }
 }
 // A moving city remains an occasional point of reference between chases.
 if(film.away>=2)for(const p of picks)if(!['wing','giant','sea','fall'].includes(p.type))p.priority+=18
 return strongest(picks,p=>p.priority)
}
const nearCity=type=>['city','march','deck','sky','salvo'].includes(type)
function begin(film,sim,fx){
 const {type,target,yaw}=choose(film,sim,fx)
 film.seen[type]=film.take++
 film.away=nearCity(type)?0:film.away+1
 const side=film.take%2?1:-1
 const shot=film.shot={type,age:0,length:durations[type],side,yaw,travel:sim.distance,missing:0}
 if(sim.polar)shot.length=[5.55,5.3,5.85,4.1,4.1][(film.take-1)%5]
 film.subject=target?.uid
 if(type==='salvo'){
  shot.id=target.id
  shot.yaw=Math.atan2(target.x,target.z)
  shot.side=Math.sign(target.x*target.z)
 }else if(target){
  shot.kind=target.kind;shot.uid=target.uid;shot.pos=target.p.clone()
  shot.yaw=type==='wing'?target.turn+PI:angle(target)
 }
 return shot
}
function framing(shot,sim,fx,dt,aspect,reduced){
 const {type,side,age}=shot
 const t=reduced?.45:smooth(age,0,shot.length)
 const drive=drivePose(sim).elevation,ver=Math.max(1,1.02/aspect)
 const phone=clamp(1.13-aspect)
 let cx=0,cz=0,focus=6.9+drive,eye=focus
 let yaw=shot.yaw,elev=.183,distance=34*ver,fov=44+12*phone
 if(type==='city'){
  yaw+=side*(t-.5)*.81
  elev=.354-.201*t;distance=(42.4-8.8*t)*ver
  focus=6.51+drive;eye=focus-1.6
 }else if(type==='deck'){
  elev=.96-.29*t;yaw+=side*(t-.5)*.65
  distance=(34.9-3.1*t)*ver;focus=eye=4.18+drive
 }else if(type==='march'){
  yaw=side*(.56+.77*t);distance=(21.5+3*t)*ver
  elev=.061;eye=1.1;focus=4.28+drive;fov=47+phone*11
 }else if(type==='sky'){
  yaw+=side*(t-.49)*.47
  elev=.083;distance=(36+4*t)*Math.max(1,.83/aspect)
  eye=1.67+drive;focus=eye+distance*(.24+.07*t)
  fov=55+phone*12
 }else if(type==='salvo'){
  // Track the fixed mounting rather than spinning the camera with the barrel.
  const g=sim.guns[shot.id]
  yaw+=side*(.84+.54*t)
  cx=g.x;cz=g.z;focus=eye=g.y+drive+.58
  distance=(17.2-3.42*t)*Math.max(1,.83/aspect);elev=.34-.132*t
  fov=40+phone*13
 }else{
  const actor=sim.enemies.find(e=>e.uid===shot.uid&&alive(e))
  const wreck=!actor&&fx.wrecks.find(e=>e.uid===shot.uid)
  const target=actor||wreck
  if(target){
   shot.pos.copy(target.p)
   if(wreck?.water)shot.pos.y=Math.max(-.51,shot.pos.y)
   if(wreck&&!shot.falling){
    shot.falling=wreck.water?'沉没':wreck.surface?'倒塌':'坠落'
    // Keep falling hulls in shot through their impact.
    shot.length=Math.max(shot.length,age+(wreck.giant?5.5:2.3))
   }
  }else{
   shot.missing+=dt
   shot.pos.z-=sim.distance-shot.travel
  }
  shot.travel=sim.distance
  const wing=type==='wing',ship=type==='sea',ground=shot.kind===4||shot.kind===21
  let course=shot.yaw
  if(actor){
   course=wing?Math.atan2(-actor.vx,-actor.vz):angle(actor)
   const gap=diff(course,shot.yaw)
   shot.yaw+=clamp(gap*(1-Math.exp(-dt*3.5)),-1.23*dt,1.23*dt)
  }
  const p=shot.pos,range=hypot(p.x,p.z)
  yaw=shot.yaw+side*(wing?.23+.36*t:ship?.94+.62*t:.89-.72*t)
  const wide=shot.kind===19||shot.kind===23
  const base=ground?24:wide?31:ship?(shot.kind===29?27:shot.kind===28?16:shot.kind===17?11.2:8.2):wing?(shot.kind===32?34:shot.kind===5?18:14.2):24.6
  distance=base*Math.max(1,.8/aspect)*(1.12-.11*t)
  const slide=(wing?.83:1.55)*side
  cx=p.x+slide*cos(yaw);cz=p.z-slide*sin(yaw)
  const slope=Math.atan2(p.y,Math.max(1,range))
  const pitch=actor&&wing?clamp(-actor.vy/Math.max(12,hypot(actor.vx,actor.vz))*.45,-.33,.46):0
  const ideal=ship?.185:ground?.163:wing?.134+pitch:clamp(slope*.83,.132,.7)
  shot.tilt??=ideal
  shot.tilt+=(ideal-shot.tilt)*(1-Math.exp(-dt*2.7))
  elev=shot.tilt
  focus=p.y+(ground?(shot.kind===4?2.45:5.32):ship?.84:wing?.15:.37)
  eye=focus+(ship?.45:.18)
  fov=(wing?49:ship?47:44)+phone*17
 }
 const x=cx+distance*sin(yaw)*cos(elev),z=cz+distance*cos(yaw)*cos(elev)
 const floor=height(x,z+sim.distance,sim.state.map)
 eye=Math.max(eye,Math.max(0,floor)+1.42-distance*sin(elev))
 // Never place a low chase camera inside a tower when the subject passes overhead.
 if(!nearCity(type)&&hypot(x,z)<13.7)eye=Math.max(eye,13.8+drive-distance*sin(elev))
 return {yaw,elev,distance,cx,cz,eye,focus,fov}
}
export function shotLabel(sim,shot){
 if(!shot)return '移动要塞'
 if(shot.type==='strait'||shot.type==='canopy')return shot.label
 if(shot.type==='chase')return chaseLabel(shot)
 if(shot.kind!=null)return units[shot.kind][0]+(shot.falling?' · '+shot.falling:'')
 if(shot.type==='salvo')return sim.state.orders[0]?'舰炮轮射':'舰炮齐射'
 if(shot.type==='march')return frames[sim.state.chassis][0]
 return ({sky:'防空火网',city:'移动要塞',deck:'主甲板'})[shot.type]
}
export class Director{
 constructor(yaw=.78,reduced=false){
  this.heading=yaw;this.reduced=reduced;this.take=0;this.away=0;this.seen={}
  this.slow=false;this.skip=false;this.tracking=false;this.wait=0
 }
 get trackingRate(){
  return this.shot?.type==='chase'?(this.slow?.18:.35):this.slow?.35:1
 }
 view(sim,fx,dt,aspect){
  if(this.skyWatch)return skyWatchView(this,sim,fx,dt,aspect)
  if(sim.strait)return straitView(this,sim,fx,dt,aspect)
  if(this.shot?.type==='chase'){
   if(!this.skip&&this.tracking&&!releaseRound(this,sim,dt)){
    return chaseView(this.shot,sim,aspect,this.reduced)
   }
   this.wait=this.skip?-1.35:-.78;this.skip=true
  }
  if(this.tracking&&!this.skip&&!sim.repair){
   this.wait+=dt
   const b=this.wait>=0&&pickRound(this,sim)
   if(b){
    lockRound(this,sim,b)
    return chaseView(this.shot,sim,aspect,this.reduced)
   }
  }
  if(!this.shot||this.skip||this.wave!==sim.state.wave||this.shot.age>=this.shot.length||
   this.shot.missing>.79&&this.shot.age>=2.1){
   begin(this,sim,fx)
   this.skip=false;this.wave=sim.state.wave;dt=0
  }
  const shot=this.shot
  shot.age+=dt
  const view=framing(shot,sim,fx,dt,aspect,this.reduced)
  this.heading=view.yaw
  return view
 }
}
