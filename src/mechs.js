import {Euler,Quaternion,Matrix4} from 'three'
import {vec,clamp,sin,cos,mix,TAU} from './mesh.js'
import {modelScale} from './legions.js'
import {terrainSurface} from './terrain.js'

// Coordinates in the same model frame as the armour. The upper and lower
// links telescope only if a large change in relief puts the ankle out of reach.
export const rigs={
 21:{rows:[-1.77,0,1.77],hip:2,stance:2.66,y:2.24,thigh:1.31,shin:1.57,width:.86,step:.787,lift:.48,time:.49},
 24:{rows:[0],hip:.41,stance:.52,y:1.66,thigh:.93,shin:.99,width:.52,step:.99,lift:.39,time:.23},
 25:{rows:[-1.03,1.03],hip:.83,stance:1.34,y:1.65,thigh:1.03,shin:1.15,width:.73,step:.91,lift:.42,time:.33},
 26:{rows:[-2.16,-.72,.72,2.16],hip:1.32,stance:2.54,y:2.07,thigh:1.51,shin:1.72,width:.74,step:.749,lift:.57,time:.46}
}
for(const [id,r] of Object.entries(rigs)){
 r.kind=Number(id);r.legs=[]
 for(const [row,z] of r.rows.entries())for(const s of [-1,1]){
  const group=(row+Number(s>0))%2
  const spread=id==='26'?1.37:id==='25'?1.41:id==='21'?1.246:1
  const pole=id==='24'?vec(.1*s,0,-1):vec(s,0,z*.19)
  r.legs.push({group,s,pole,hip:vec(s*r.hip,r.y,z),x:s*(r.stance+(r.rows.length>2?(row%2?-.18:.18):0)),z:z*spread})
 }
}
const up=vec(0,1,0),spin=new Quaternion()
function height(x,z,g){return terrainSurface(x,z,g.state.map,g.distance)}
function contact(p,rot,g,yaw,w){
 const {x,z}=p,d=.33*w
 p.y=height(x,z,g)
 const dx=height(x+d,z,g)-height(x-d,z,g)
 const dz=height(x,z+d,g)-height(x,z-d,g)
 const normal=vec(-dx,2*d,-dz).normalize()
 rot.setFromUnitVectors(up,normal).multiply(spin.setFromAxisAngle(up,yaw))
}
function target(g,e,leg,lead,q){
 const turn=e.turn+e.yawRate*lead,u=sin(turn),v=cos(turn),scale=modelScale[e.kind]
 q.x=e.p.x+e.vx*lead+(leg.x*v+leg.z*u)*scale
 q.z=e.p.z+g.distance+e.vz*lead+(leg.z*v-leg.x*u)*scale
 return turn
}
function plant(g,e,r){
 const scale=modelScale[e.kind],width=r.width*scale
 const feet=r.legs.map(leg=>{
  const p=vec(),rot=new Quaternion(),yaw=target(g,e,leg,0,p)
  contact(p,rot,g,yaw,width)
  return {leg,p,rot,yaw,source:p.clone(),goal:p.clone(),from:rot.clone(),to:rot.clone(),swing:false,ground:p.y}
 })
 return e.walk={feet,scale,width,clearance:(r.stance+r.width*.5)*scale,group:e.uid%2,active:false,
  origin:g.distance,elapsed:0,duration:1,drop:0,bob:0,lean:0}
}
const neutral=vec()
function beginStep(g,e,w,r){
 const pace=e.velocity+Math.abs(e.yawRate)*w.clearance
 const duration=clamp(r.step*w.scale/(pace+.01),.106,r.time)
 const limit=w.scale*r.step*(pace>.12?.47:.19)
 let drift=0,other=0
 for(const f of w.feet){
  target(g,e,f.leg,0,neutral)
  const d=Math.hypot(neutral.x-f.p.x,neutral.z-f.p.z)
  if(f.leg.group===w.group)drift=Math.max(d,drift)
  else other=Math.max(d,other)
 }
 if(drift<limit){
  if(other<limit)return
  w.group=1-w.group
 }
 w.duration=duration;w.elapsed=0;w.active=true
 for(const f of w.feet)if(f.leg.group===w.group){
  f.source.copy(f.p);f.from.copy(f.rot);f.swing=true
  const yaw=target(g,e,f.leg,e.braking?.53*duration:1.48*duration,f.goal)
  // Keep the new footprint in its own row, including when a turn makes
  // the outside of the chassis sweep forward faster than the inside.
  const u=sin(e.turn),v=cos(e.turn)
  for(const other of w.feet){
   if(other.leg.group===w.group)continue
   if(other.leg.s!==f.leg.s){
    if(r.rows.length===1){
     const d=(f.goal.x-other.p.x)*v-(f.goal.z-other.p.z)*u
     const push=f.leg.s*Math.max(0,1.6*w.width-d*f.leg.s)
     f.goal.x+=push*v;f.goal.z-=push*u
    }
    continue
   }
   const sign=Math.sign(f.leg.z-other.leg.z)
   const d=(f.goal.x-other.p.x)*u+(f.goal.z-other.p.z)*v
   const push=sign*Math.max(0,1.39*w.width-d*sign)
   f.goal.x+=push*u;f.goal.z+=push*v
  }
  f.yaw=yaw;contact(f.goal,f.to,g,yaw,w.width)
  // Probe the intervening ridge before lifting the foot.
  const a=f.source,b=f.goal
  let ridge=0
  for(const s of [.25,.5,.75])ridge=Math.max(ridge,
   height(mix(a.x,b.x,s),mix(a.z,b.z,s),g)-mix(a.y,b.y,s))
  f.lift=r.lift*w.scale*clamp(a.distanceTo(b)/(w.scale*r.step),.39,1)+ridge
 }
}
// Stance points are in terrain coordinates, including the scrolling road's
// absolute Z. Only the swinging legs change them, even on a pivot or a stop.
export function stepMech(g,e,dt){
 const r=rigs[e.kind]
 if(!r)return
 const w=e.walk||plant(g,e,r)
 w.origin=g.distance
 const lod=Math.floor((g.distance+20)/40)
 if(!w.active&&dt)beginStep(g,e,w,r)
 w.elapsed+=dt
 const t=clamp(w.elapsed/w.duration),s=t*t*(3-2*t),arc=sin(Math.PI*t)**2
 let xz=0,zz=0,xx=0,zx=0,h=0
 const u=sin(e.turn),v=cos(e.turn)
 for(const f of w.feet){
  if(w.lod!=null&&w.lod!==lod){
   if(f.swing)contact(f.goal,f.to,g,f.yaw,w.width)
   else {contact(f.p,f.rot,g,f.yaw,w.width);f.ground=f.p.y}
  }
  if(f.swing){
   f.p.lerpVectors(f.source,f.goal,s)
   if(r.rows.length===1){
    const support=w.feet[1-w.group].p
    const dx=f.p.x-support.x,dz=f.p.z-support.z
    const d=Math.hypot(dx,dz),push=Math.max(0,1.235*w.width-d)/Math.max(d,.0001)
    f.p.x+=dx*push;f.p.z+=dz*push
   }
   f.rot.slerpQuaternions(f.from,f.to,s)
   f.ground=height(f.p.x,f.p.z,g)
   f.p.y=Math.max(f.p.y+arc*f.lift,f.ground+arc*w.width*.12)
   if(t>=1){
    f.swing=false;f.p.copy(f.goal);f.rot.copy(f.to);f.ground=f.p.y
    if(g.showcase||e.p.lengthSq()<105*105)g.emit('mechStep',{p:vec(f.p.x,f.p.y,f.p.z-g.distance),width:w.width,kind:e.kind})
   }
  }
  // Estimate the support plane in chassis axes. Lift height never feeds
  // back into the hull. A planted pad has more weight than a moving one.
  target(g,e,f.leg,0,neutral)
  const ground=height(neutral.x,neutral.z,g)
  const y=mix(ground,f.ground,f.swing?.12:.36)
  const x=f.leg.x*w.scale,z=f.leg.z*w.scale
  h+=y;xz+=x*y;zz+=z*y;xx+=x*x;zx+=z*z
 }
 w.lod=lod
 const a=dt?1-Math.exp(-dt*12):1
 h/=w.feet.length
 const pitch=zx?zz/zx:(height(e.p.x+u*.58,e.p.z+w.origin+v*.58,g)-height(e.p.x-u*.58,e.p.z+w.origin-v*.58,g))/1.16
 const roll=xz/xx
 w.drop*=Math.exp(-dt*11)
 if(w.active&&t>=1){
  w.active=false;w.group=1-w.group;w.drop=.071*w.scale
 }
 w.bob+=((w.active?arc*r.lift*.24*w.scale:0)-w.drop-w.bob)*a
 w.lean+=((w.active?(w.group?1:-1)*arc*(e.kind===24?.048:.017):0)-w.lean)*a
 const base=height(e.p.x,e.p.z+w.origin,g)
 const goal=mix(base,h,.76)+w.bob-e.charge*.097*w.scale
 e.p.y=clamp(mix(e.p.y,goal,a),goal-.19*w.scale,goal+.24*w.scale)
 e.grade=mix(w.grade??0,clamp(-Math.atan(pitch)*.76,-.38,.38),a)
 e.cross=mix(w.cross??0,clamp(Math.atan(roll)*.79,-.41,.41)+w.lean,a)
 w.grade=e.grade;w.cross=e.cross
}
const inv=new Quaternion(),rot=new Quaternion(),angles=new Euler(),basis=new Matrix4()
const pad=vec(),ankle=vec(),knee=vec(),axis=vec(),pole=vec(),side=vec(),front=vec()
export function poseLink(o,layer,t,e){
 const {rig:r,index,mode}=layer,leg=r.legs[index]
 if(e?.walk){
  const w=e.walk,f=w.feet[index]
  inv.setFromEuler(angles.set(e.bank+e.grade,e.turn,e.roll+e.cross,'YXZ')).invert()
  pad.subVectors(f.p,e.p);pad.z-=w.origin
  pad.applyQuaternion(inv).multiplyScalar(1/w.scale)
  rot.multiplyQuaternions(inv,f.rot)
 }else{
  const phase=t*Math.PI/r.time+leg.group*TAU*.5
  pad.set(leg.x,r.lift*Math.max(0,sin(phase))**2,leg.z-r.step*.62*cos(phase))
  rot.setFromAxisAngle(side.set(1,0,0),-.17*Math.max(0,sin(phase)))
 }
 if(mode==='pad'){o.position.copy(pad);o.quaternion.copy(rot);return}
 ankle.copy(up).applyQuaternion(rot).multiplyScalar(.29*r.width).add(pad)
 const dist=Math.max(.001,axis.subVectors(ankle,leg.hip).length())
 axis.normalize()
 pole.copy(leg.pole).addScaledVector(axis,-axis.dot(leg.pole)).normalize()
 const reach=Math.max(dist/(r.thigh+r.shin-.015),1)
 const a=r.thigh*reach,b=r.shin*reach
 const x=(a*a+dist*dist-b*b)/(2*dist)
 knee.copy(leg.hip).addScaledVector(axis,x).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-x*x)))
 side.crossVectors(axis,pole).normalize()
 const upper=mode==='upper'
 o.position.copy(upper?leg.hip:knee)
 axis.subVectors(upper?knee:ankle,o.position)
 o.scale.y=axis.length()
 axis.normalize();front.crossVectors(side,axis)
 o.quaternion.setFromRotationMatrix(basis.makeBasis(side,axis,front))
}
