import {clamp,sin,cos,hypot} from './mesh.js'
import {smooth} from './motion.js'
import {height,terrainSurface} from './terrain.js'
import {waterAt} from './waves.js'

// Only an observer. The round stays in the simulation's list and is still
// resolved there, even when the viewer cuts away before it arrives.
const approach=b=>b.crossing??b.life
const sky=b=>b.type===7||b.type===6
const names={1:'舰炮',4:'副炮',6:'重型高炮',7:'防空导弹'}
export function pickRound(film,sim){
 let best,score=-Infinity
 const wait=film.wait||0
 const wantAir=film.lastAir===false
 // Leave room for an upcoming volley before accepting shorter shots.
 const broadside=!wantAir&&wait<1.6&&sim.salvo<1.22&&
  sim.guns.some(g=>g.type===1&&!g.swap&&!g.disabled&&g.focus?.hp>0)
 for(const b of sim.shots){
  if(b.attack||b.k===4||!names[b.type]||b.age>approach(b)*.24||approach(b)-b.age<.52)continue
  if(b.type!==1&&broadside||b.type===4&&wait<1.75)continue
  if(film.lastAir!=null&&sky(b)!==wantAir&&wait<1.32)continue
  const rank=(b.type===1?6:b.type===7?4:b.type===6?2:0)+approach(b)-b.age*3-Math.abs(b.lateral)*.34
  if(rank>score){best=b;score=rank}
 }
 return best
}
export function lockRound(film,sim,b){
 const yaw=Math.atan2(b.start.x-b.end.x,b.start.z-b.end.z)
 const side=Math.sign(b.start.x*cos(yaw)-b.start.z*sin(yaw))||1
 film.lastAir=sky(b);film.take++;film.wait=0;film.wave=sim.state.wave
 film.shot={type:'chase',b,age:0,progress:b.age/b.life,side,yaw,travel:sim.distance,pos:b.p.clone(),after:0}
}
export function releaseRound(film,sim,dt){
 const shot=film.shot,b=shot.b
 if(sim.repair||sim.state.wave!==film.wave)return true
 if(shot.result){
  shot.after+=dt
  shot.pos.z-=sim.distance-shot.travel
 }else{
  shot.pos.copy(b.p)
  if(!sim.shots.includes(b)){
   // Discard a reset or cancelled shot without pretending it exploded.
   if(!b.result&&b.age<b.life)return true
   const sea=sim.state.map<2&&height(b.p.x,b.p.z+sim.distance,sim.state.map)<waterAt(sim,b.p.x,b.p.z)
   shot.result=b.result==='direct'?'直击':b.result==='burst'||b.affected?'波及目标':b.passed?'远空消散':sky(b)?'空爆未中':sea?(sim.state.map===1?'落入海面':'落入河道'):'落空'
  }
 }
 shot.travel=sim.distance
 shot.progress=shot.result?1:clamp(b.age/b.life)
 return shot.after>=1.65
}
export function chaseLabel(shot){
 const b=shot.b
 return names[b.type]+' · '+(shot.result||(b.passed?'飞越机群':b.age/approach(b)>.79?'接近目标':'跟拍'))
}
export function chaseView(shot,sim,aspect,reduced){
 const {b,side,pos:p,progress:t}=shot
 const air=sky(b),vertical=clamp(1.09-aspect)
 const lift=smooth(t,.01,.36),arrive=smooth(t,.62,1),finish=smooth(shot.after,0,1.65)
 const slope=Math.atan2(b.end.y-b.start.y+4*b.rise*(1-2*t),Math.max(1,hypot(b.end.x-b.start.x,b.end.z-b.start.z)))
 const drift=reduced?0:1
 // Start over the shoulder, settle beside the arc, then pull up to
 // reveal the full impact footprint. Keep the projectile off centre.
 const yaw=shot.yaw+side*(.42+(.39*(1-lift)-.16*arrive-.23*finish)*drift)
 const elev=clamp((air?.102:.18)-slope*.74,-.41,.84)*lift+.72*(1-lift)+.11*arrive
 if(shot.giant==null){
  let large=0
  for(const enemy of sim.enemies){
   if(enemy.p.distanceToSquared(b.end)>22*22)continue
   large=Math.max(large,({4:5,21:11,26:7,29:7,19:12,18:9,22:9,23:11,32:11})[enemy.kind]||0)
  }
  shot.giant=large
 }
 const giant=shot.giant
 const distance=(11.5+3.9*(1-lift)+(8.7+giant)*arrive+6*finish)*(1+.59*vertical)
 const lead=distance*(.144-.075*arrive)*(1-finish)
 const slide=side*distance*.117*(1-arrive)
 const cx=p.x-lead*sin(shot.yaw)+slide*cos(yaw)
 const cz=p.z-lead*cos(shot.yaw)-slide*sin(yaw)
 const focus=p.y+lead*Math.sin(slope)+(.91+(air?0:giant*.29))*arrive
 const x=cx+distance*sin(yaw)*cos(elev),z=cz+distance*cos(yaw)*cos(elev)
 const map=sim.state.map
 const floor=Math.max(0,height(x,z+sim.distance,map),terrainSurface(x,z+sim.distance,map,sim.distance))
 const roof=16*(1-smooth(hypot(x,z),8,19))
 let minY=Math.max(floor+2,roof)
 if(!air&&map<4){
  // Lean over the crest rather than flying through it on the final descent.
  for(const u of [.32,.5,.68,.84]){
   const h=terrainSurface(p.x+u*(x-p.x),p.z+u*(z-p.z)+sim.distance,map,sim.distance)
   minY=Math.max(minY,p.y+(h+.51-p.y)/u)
  }
 }
 const eye=Math.max(p.y+.53,minY-distance*sin(elev))
 return {yaw,elev,distance,cx,cz,eye,focus,fov:47+vertical*13+3*(1-lift)-4*arrive}
}
