import {Euler,Matrix4} from 'three'
import {sin,cos,TAU,clamp,vec} from './mesh.js'
import {waterAt} from './waves.js'
import {height} from './terrain.js'
import {entryRange} from './airspace.js'
import {skySpread,skyDistance} from './skyfire.js'

// Rounded hit volumes in scene units. The last column offsets a model's
// origin, e.g. a vehicle's origin is on the road but its body is above it.
const hulls=[
 [.66,.62,1,.57],[.96,.79,1.31,.69],[2.24,.68,1.59,.13],
 [1,1.22,2.38,.8],[3.6,2.72,4.1,2.54],[4.79,1.64,3.54,.12],
 [1,.75,1.44,.64],[2.15,.61,1.49,.12],[1.09,.61,1.24,.51],
 [1.32,.55,.88,.12],[1.86,.97,2.07,.92],[1.4,1.36,1.52,1.29],
 [1.92,.83,1.56,.12],[1.17,.54,1.16,.5],[1.41,1.43,.71,.04],
 [1.36,1.35,1.36,1.28],[1.13,.87,2.15,.66],[1.3,1.97,3.53,1.86],
 [6.25,2.18,7.72,.05],[10.23,2.37,7.8,0],[6.71,2.19,5.13,.14],
 [5.61,4.71,6.2,4.78],[6.86,6.86,3.02,0],[10.21,1.76,5.24,.03],
 [1,1.34,.93,1.52],[2.26,2,2.76,2.01],[4.69,3.49,5.52,3.78],
 [.59,.57,1.32,.42],[1.37,2.01,4.9,1.85],[3.28,3.04,8.85,2.27],
 [.73,.42,.67,.02],[3.17,.86,2.84,.12],[10.78,2.84,7.58,.22]
].map(([x,y,z,offset])=>({x:1/x,y:1/y,z:1/z,offset,bound:Math.max(x,y,z)}))

// Move the turret with the animated craft. This sample is never consulted
// by a round after it has left the barrel.
export function followPose(out,e,m,q,game){
 out.copy(e.p)
 out.y+=hulls[e.kind].offset
 if(e.motion){
  const time=out.distanceTo(m)/q.speed
  out.addScaledVector(e.motion,Math.min(q.zone?2.36:1.46,time*(q.zone?.91:.98)))
  if(!e.air&&!e.water&&game&&!q.zone){
   const h=height(out.x,out.z+game.distance,game.state.map)
   out.y=h+hulls[e.kind].offset+(e.kind===13||e.kind===15?.26:0)
  }
 }
 return out
}

// A salvo samples one patch of the ground, with separate points for
// all the shells. The blast radius is independent of the patch size.
export function launchArea(b,q,game){
 const rand=game.salvoRandom,center=b.end
 const distance=b.start.distanceTo(center)
 const zone=q.zone*(.72+.28*clamp(distance/q.reach))
 const a=rand()*TAU,r=zone*rand()**.67
 center.x+=cos(a)*r;center.z+=sin(a)*r
 center.y=surfaceY(center,game)
 b.zone=zone;b.radius=q.splash
 b.life=Math.max(.085,b.start.distanceTo(center)/q.speed)
 b.rise=b.type===1?distance*.112:Math.max(1.42,distance*.046)
}
export function surfaceY(p,game){
 const h=height(p.x,p.z+game.distance,game.state.map)
 return .13+(h<0&&game.state.map<2?Math.max(h,waterAt(game,p.x,p.z)):h)
}

// Small contacts have a central full-damage region. The outer ring
// deals reduced damage, with no exception for the selected target.
export function blastScale(distance,radius,core=0){
 if(distance>radius)return 0
 return distance<=core?1:1-.74*(distance-core)/(radius-core)
}

// The fortress occupies a rounded footprint on the scrolling map.
// Enemy heavy effects use the same fixed ground points and edge falloff.
function hullGap(x,z){
 const dx=Math.max(0,Math.abs(x)-4.5),dz=Math.max(0,Math.abs(z)-6.4)
 return Math.max(0,Math.sqrt(dx*dx+dz*dz)-1.77)
}
export function incomingArea(b,pattern,game,evade){
 const rand=game.incomingRandom
 const a=rand()*TAU,r=rand()**.63
 b.radius=pattern.splash
 b.end.x=cos(a)*r*12.7
 b.end.z=sin(a)*r*15.3
 // A successful wheel evasion is shown as a near miss outside the hull.
 if(evade)b.end.x=Math.sign(b.end.x||1)*(7.2+b.radius+rand()*2.2)
 b.end.y=hullGap(b.end.x,b.end.z)===0?2.45:surfaceY(b.end,game)
 b.life=Math.max(.24,b.start.distanceTo(b.end)/pattern.speed)
}
export function hullImpact(b,game){
 const gap=hullGap(b.p.x,b.p.z)
 b.p.y=gap?surfaceY(b.p,game):2.45
 return blastScale(gap,b.radius)
}

export function launchLine(b,m,q,rand){
 b.antiAir=b.k===2&&b.target.air
 const phase=rand()*TAU,disk=Math.sqrt(rand())*q.scatter*(b.antiAir?skySpread[b.type]:1)
 const yaw=m.yaw+cos(phase)*disk,pitch=m.pitch+sin(phase)*disk
 b.burst=q.splash>0
 b.straight=true
 const mark=Math.min(q.reach,b.p.distanceTo(b.end))
 const length=b.antiAir?skyDistance(phase):b.burst?mark:Math.min(entryRange[1],q.reach*1.95)
 if(b.antiAir){
  b.crossing=mark/q.speed
  b.passed=false
  b.bloom=q.splash
 }
 b.life=Math.max(.001,length/q.speed)
 b.rise=0
 b.end.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(length).add(b.p)
}

const angles=new Euler()
function prepare(box,e,animated){
 const shape=hulls[e.kind]

 box.e=e
 box.shape=shape
 if(animated&&e.lastPose)box.delta.subVectors(e.p,e.lastPose)
 else box.delta.set(0,0,0)
 box.start.copy(e.p).sub(box.delta)
 box.start.y+=shape.offset
 // Same YXZ rotation order as the animated flight models.
 box.axis.makeRotationFromEuler(angles.set(e.bank||0,e.turn||0,e.roll||0,'YXZ'))
 box.axis.scale(shape)
 box.pad=shape.bound+Math.max(Math.abs(box.delta.x),Math.abs(box.delta.y),Math.abs(box.delta.z))
 return box
}

// Relative swept segment against a moving ellipsoid. Testing the whole
// interval catches even a fast projectile that crosses a wing between frames.
function contact(box,p,dx,dy,dz,fraction){
 const x=p.x-box.start.x,y=p.y-box.start.y,z=p.z-box.start.z
 const u=dx-box.delta.x*fraction,v=dy-box.delta.y*fraction,w=dz-box.delta.z*fraction
 const a=box.axis.elements
 const X=x*a[0]+y*a[1]+z*a[2],Y=x*a[4]+y*a[5]+z*a[6],Z=x*a[8]+y*a[9]+z*a[10]
 const A=u*a[0]+v*a[1]+w*a[2],B=u*a[4]+v*a[5]+w*a[6],C=u*a[8]+v*a[9]+w*a[10]
 const c=X*X+Y*Y+Z*Z-1
 if(c<=0)return 0
 const b=X*A+Y*B+Z*C
 if(b>=0)return Infinity
 const aa=A*A+B*B+C*C,d=b*b-aa*c
 return d<0?Infinity:c/(-b+Math.sqrt(d))
}

export class FlightContacts{
 constructor(){
  this.air=[];this.surface=[];this.pool=[];this.next=vec()
 }
 sync(enemies,animated){
  this.air.length=this.surface.length=0
  let limit=0
  for(let i=0;i<enemies.length;i++){
   const e=enemies[i],box=this.pool[i]??={axis:new Matrix4(),delta:vec(),start:vec()}
   const lane=e.air?this.air:this.surface
   lane.push(prepare(box,e,animated))
   if(e.air)limit=Math.max(limit,box.start.length()+box.delta.length()+box.shape.bound)
  }
  this.skyEdge=limit*limit
 }
 advance(b,dt,move){
  // Scrolling is just a shift of the scene origin. It changes neither
  // the direction nor the speed of a projectile in the world.
  b.p.z-=move
  const p=b.p,t=clamp(b.age/b.life),next=this.next.lerpVectors(b.start,b.end,t)
  const dx=next.x-p.x,dy=next.y-p.y,dz=next.z-p.z
  const sx=Math.abs(dx),sy=Math.abs(dy),sz=Math.abs(dz)
  const fraction=clamp(1+(b.life-b.age)/dt)
  const candidates=b.antiAir?this.air:this.surface
  // Far tracers still fly at full speed. Outside the entire flock there
  // is nothing to intersect while a tracer is moving farther out.
  if(b.passed&&p.lengthSq()>this.skyEdge&&p.x*dx+p.y*dy+p.z*dz>=0){
   p.copy(next)
   return t>=1
  }
  let first=Infinity,direct=null
  for(let i=0;i<candidates.length;i++){
   const box=candidates[i]
   if(box.e.hp<=0||Math.abs(box.start.x-p.x)>sx+box.pad||
      Math.abs(box.start.z-p.z)>sz+box.pad||Math.abs(box.start.y-p.y)>sy+box.pad)continue
   const time=contact(box,p,dx,dy,dz,fraction)
   if(time<=1&&time<first){first=time;direct=box.e}
  }
  if(b.antiAir&&!b.passed&&b.age>=b.crossing){
   // The crossing can occur well inside a long frame. Sample the actors
   // at that instant before accepting a later contact on the same line.
   const at=clamp(1+(b.crossing-b.age)/dt,0,fraction)
   const along=fraction?at/fraction:0
   if(first>along){
    if(b.burst){
     const x=p.x+along*dx,y=p.y+along*dy,z=p.z+along*dz
     for(const box of candidates){
      if(box.e.hp<=0)continue
      const u=x-box.start.x-at*box.delta.x,v=y-box.start.y-at*box.delta.y,w=z-box.start.z-at*box.delta.z
      if(u*u+v*v+w*w>b.bloom*b.bloom)continue
      p.set(x,y,z);b.direct=null;b.frameFraction=at
      return true
     }
    }
    b.passed=true
   }
  }
  if(!direct&&t<1){p.copy(next);return false}
  p.lerp(next,direct?first:1)
  b.direct=direct
  b.frameFraction=fraction*(direct?first:1)
  return true
 }
 // Each shell counts once, even if several actors move into its footprint.
 groundBurst(b,dt,radius,damage){
  const at=clamp(1+(b.life-b.age)/dt)
  let result='miss'
  for(const lane of [this.surface,this.air])for(const box of lane){
   const e=box.e
   if(e.hp<=0)continue
   const center=this.next.copy(box.start).addScaledVector(box.delta,at)
   const dx=center.x-b.p.x,dz=center.z-b.p.z
   const bound=radius+box.shape.bound
   if(Math.abs(dx)>bound||Math.abs(dz)>bound)continue
   const dy=Math.max(0,Math.abs(center.y-b.p.y)-1/box.shape.y)
   // A footprint can clip the end of a long ship even with its center
   // outside the disc. Use the same oriented volume as the tracer test.
   const a=box.axis.elements
   const x=dx*a[0]+dz*a[2],z=dx*a[8]+dz*a[10]
   const horizontal=Math.sqrt(dx*dx+dz*dz)
   const reach=horizontal>0?Math.min(box.shape.bound,horizontal/Math.sqrt(x*x+z*z)):0
   const distance=Math.hypot(Math.max(0,horizontal-reach),dy)
   const scale=blastScale(distance,radius-Math.min(1,reach))
   if(!scale)continue
   if(scale===1)result='direct'
   else if(result==='miss')result='burst'
   damage(e,b.damage*scale)
  }
  return result
 }
 // Sample the nearby actors at the instant of the burst, not at the
 // end of the frame. One shell can affect a group, but counts only once.
 resolve(b,radius,damage){
  if(b.passed&&!b.direct)return 'miss'
  if(b.direct)damage(b.direct,b.damage)
  if(!b.burst)return b.direct?'direct':'miss'
  let hurt=false
  for(const box of b.antiAir?this.air:this.surface){
   if(box.e===b.direct||box.e.hp<=0)continue
   const dist=this.next.copy(box.start).addScaledVector(box.delta,b.frameFraction).distanceTo(b.p)
   if(dist>radius)continue
   damage(box.e,b.damage*blastScale(dist,radius));hurt=true
  }
  return b.direct?'direct':hurt?'burst':'miss'
 }
}

export const emptyRecord=()=>({direct:0,burst:0,miss:0})
export function hitRate(record){
 const {direct,burst,miss}=record,hits=direct+burst
 return hits+miss?(hits*100/(hits+miss)).toFixed(1)+'%':'—'
}
