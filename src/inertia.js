import {clamp,sin,cos,hypot} from './mesh.js'
import {shore,farBank,height} from './terrain.js'
import {battlefieldRadius} from './airspace.js'
import {buoyancy,hulls} from './waves.js'

// Scene-scale handling per chassis. Seconds to reach cruise, stop, change
// heading (max rate and spool time), and bleed off transverse momentum.
// A course changes before the velocity vector does, especially on water.
const profiles=[
 [.78,.44,2.38,.22,.11], [1.32,.81,1.36,.34,.14], [.98,1.25,1.66,.26,.136],
 [1.85,1.36,1.02,.52,.45],[2.25,1.26,.71,.46,.17],[2.9,2.3,.382,.71,.62],
 [.82,.61,2.28,.19,.16],[1.28,1.17,1.31,.28,.181],[.42,.3,4.23,.14,.12],
 [.55,.39,3.54,.18,.22],[1.26,.81,1.42,.32,.14],[1.68,.98,1.16,.41,.13],
 [1.07,.72,1.92,.31,.36],[.95,.72,2.44,.37,.45],[1.29,.87,2.56,.36,.33],
 [1.29,.87,1.54,.33,.31],[1.14,1.01,2.02,.38,.32],[3.24,2.52,.47,.86,.84],
 [2.91,2.14,.42,.71,.67],[3.68,2.59,.36,.83,.76],[1.94,1.39,.95,.48,.46],
 [2.8,1.42,.63,.54,.24],[2.25,1.83,.81,.56,.61],[1.85,1.47,.94,.46,.39],
 [.69,.43,2.63,.19,.09],[1.41,.84,1.35,.4,.14],[2.25,1.62,.75,.53,.28],
 [.92,.78,2.45,.32,.31],[2.81,2.34,.57,.72,.69],[4.51,3.62,.29,1.05,.95],
 [.46,.38,3.17,.23,.22],[1.26,1.18,1.42,.34,.23],[3.86,2.95,.32,.94,.79]
]
const fixed=k=>k===2||k===5||k===7||k===18||k===19||k===23||k===31||k===32
const track=k=>k===0||k===1||k===4||k===6||k===11||k===21||k===24
const faceCenter=k=>k===25||k===26||k===20||k===22||k===10||k===12||k===13||k===15
export const parkToAct=k=>k===25||k===21||k===1||k===4||k===10||k===11||k===12||k===15
const ease=(t,dt)=>1-Math.exp(-dt/t)
export function initialMotion(e){
 const speed=e.speed*(e.water?.8:e.air?.91:.78)
 Object.assign(e,{vx:speed*sin(e.turn),vz:speed*cos(e.turn),vy:0,velocity:speed,yawRate:0,
  pitchV:0,rollV:0,lateral:0,thrust:0,gait:0,grade:0,cross:0,braking:false})
}
export function planar(g,e,dx,dz,dt,hold){
 const {kind:k,p}=e,map=g.state.map
 const [start,brake,rate,spool,slip]=profiles[k]
 const old=e.velocity
 // Look past the bow rather than steering only once a hull touches land.
 if(e.water){
  dx+=clamp(e.avoidX||0,-.96,.96);dz+=clamp(e.avoidZ||0,-.96,.96)
  const approach=Math.max(0,-e.vx)
  const room=p.x-17.5-Math.max(0,hulls[k].length*.52-3.5)-approach*(.3+slip+1.12/rate)
  if(room<6.2&&(dx<.14||approach>.2)){
   const t=clamp((6.2-room)*.32)
   const side=Math.abs(e.vz)>1.1?Math.sign(e.vz):p.z<0?1:-1
   dx+=(.44-dx)*t;dz+=(side*.94-dz)*t
  }
 }else if(!e.air&&map<2){
  const z=p.z+g.distance+e.vz*.55,sign=e.across?1:-1
  const gap=(p.x-(e.across?farBank(z):shore(z,map)))*sign
  if(gap<4.2&&dx*sign<.14){
   const f=clamp((4.2-gap)/3.2)
   dx+=(sign*.42-dx)*f;dz+=f*.45*(p.z<0?1:-1)
  }
 }
 if(hold)dx=dz=0
 const mag=hypot(dx,dz),cruise=e.speed,rigid=fixed(k)||track(k)||e.water
 let dir=mag>.025?Math.atan2(dx,dz):e.turn
 let reverse=false
 if(track(k)&&mag>.025){
  // Reverse in the current gear until the command lies clearly in front.
  const forward=(sin(e.turn)*dx+cos(e.turn)*dz)/mag
  reverse=e.reverse?forward<.12:forward<-.35
  if(reverse)dir+=Math.PI
  e.reverse=reverse
 }
 if(faceCenter(k))dir=Math.atan2(-p.x,-p.z)
 const error=Math.atan2(sin(dir-e.turn),cos(dir-e.turn))
 const limit=rate*(e.water?.37+.63*clamp(old/cruise):1)
 const goal=clamp(error*(1.9/spool),-limit,limit)
 const last=e.yawRate
 // Velocity-limited steering with bounded angular acceleration. A lightly
 // damped rudder overshoots a little, then settles onto the new bearing.
 const change=(goal-last)*ease(.31*spool,dt)
 e.yawRate+=clamp(change,-dt*rate/spool,dt*rate/spool)
 e.turn+=.5*(last+e.yawRate)*dt
 const u=sin(e.turn),v=cos(e.turn)
 const speed=cruise*Math.min(mag,e.water?1.18:1.32)
 const side=e.vx*v-e.vz*u,along=e.vx*u+e.vz*v
 const traction=track(k)?clamp(cos(error)*1.12,.15,1):e.water?1-.37*clamp(Math.abs(error)*.68):1
 const forward=rigid?(reverse?-1:1)*speed*traction:(dx*u+dz*v)*cruise
 const across=rigid?0:(dx*v-dz*u)*cruise
 let du,dv
 if(hold||mag<.006){
  const stop=clamp(dt*cruise/brake/Math.max(.0001,old))
  du=-along*stop;dv=-side*stop
 }else{
  const time=forward*along<0||Math.abs(forward)<Math.abs(along)?brake:start
  const acc=cruise/time
  du=clamp((forward-along)*ease(time*.29,dt),-dt*acc,dt*acc)
  const grip=rigid?Math.max(cruise/slip*.69,rate*cruise):cruise/brake
  dv=clamp((across-side)*ease(slip,dt),-dt*grip,dt*grip)
 }
 const prevX=e.vx,prevZ=e.vz
 e.vx+=du*u+dv*v;e.vz+=du*v-dv*u
 if((hold||mag<.006)&&hypot(e.vx,e.vz)<.004)e.vx=e.vz=0
 p.x+=(prevX+e.vx)*dt*.5;p.z+=(prevZ+e.vz)*dt*.5
 // Last-resort contact constraints remove only the component into the bank.
 if(!e.air&&map<2){
  const z=p.z+g.distance,sign=e.across||e.water?1:-1
  const edge=e.across?farBank(z):shore(z,map)
  const gap=(p.x-edge)*sign
  const clearance=e.water?Math.max(2.45,hulls[k].length*.53):e.walk?e.walk.clearance:1.11
  if(gap<clearance){
   p.x=edge+sign*clearance
   if(e.vx*sign<0)e.vx=0
  }
 }
 const radius=hypot(p.x,p.z)
 if(radius>battlefieldRadius){
  const a=p.x/radius,b=p.z/radius,out=Math.max(0,e.vx*a+e.vz*b)
  p.x=a*battlefieldRadius;p.z=b*battlefieldRadius;e.mode='approach'
  e.vx-=out*a;e.vz-=out*b
 }
 e.velocity=hypot(e.vx,e.vz)
 e.gait+=dt*(old+e.velocity)*.5/cruise
 e.lateral+=(dv/dt-e.lateral)*ease(.16,dt)
 e.thrust+=(du/dt-e.thrust)*ease(.14,dt)
 e.braking=hold&&e.velocity>0
}
export function attitude(g,e,dt,y,lean){
 if(e.water){buoyancy(g,e,dt);return}
 const {p,kind:k}=e
 const u=ease(.195,dt)
 if(e.air){
  const heavy=k===5||k===18||k===19||k===32,swift=k===31||k===2||k===7||k===23
  const accel=heavy?9:k===14?31:k===23?29:swift?47:k===22?21:24
  const limit=heavy?9:swift?27:k===14||k===22?21:16
  // Slow the vertical velocity before meeting a flight level. Otherwise a
  // sharp pull-up overshoots, then cuts back below the assigned altitude.
  const gap=y-p.y
  const ideal=Math.sign(gap)*Math.min(limit,Math.sqrt(Math.abs(gap)*1.78*accel),Math.abs(gap)*(heavy?2.9:7.3))
  const old=e.vy
  e.vy+=clamp((ideal-e.vy)*ease(heavy?.225:.105,dt),-dt*accel,dt*accel)
  p.y+=(e.vy+old)*dt*.5
  const nose=heavy?.34:k===22?.12:k===20?.55:.98
  const pitch=clamp(-nose*Math.atan2(e.vy,Math.max(e.velocity,4))+(k===12?.011*e.thrust:0),-.93,.86)
  const roll=clamp(-Math.atan2(e.lateral,heavy?32:18)+lean*.19,-1.12,1.12)
  e.bank+=(pitch-e.bank)*u;e.roll+=(roll-e.roll)*u
 }else{
  const z=p.z+g.distance,m=g.state.map
  const dx=height(p.x+.67,z,m)-height(p.x-.67,z,m)
  const dz=height(p.x,z+.67,m)-height(p.x,z-.67,m)
  const sx=sin(e.turn),sz=cos(e.turn),d=e.age<=dt?1:ease(.092,dt)
  e.grade+=(-Math.atan(.54*(dz*sz+dx*sx))-e.grade)*d
  e.cross+=(Math.atan(.54*(dx*sz-dz*sx))-e.cross)*d
  const hover=k===13||k===15
  if(k===8){
   if(!e.jump&&e.velocity>1&&Math.sin(e.gait*5)>0&&Math.sin((e.gait-dt*e.velocity/e.speed)*5)<=0){
    e.vy=3.63;e.jump=true
   }
   if(e.jump){
    p.y+=dt*(e.vy-7.3*dt);e.vy-=14.6*dt
    if(p.y<=y){e.jump=false;e.vy=0}
   }
   if(!e.jump)p.y=y
  }else{
   // Follow relief with a damped suspension. Floaters ride softer and
   // retain clearance, while wheeled and tracked units settle quickly.
   const rate=hover?10:29,u=Math.exp(-rate*dt)
   const offset=p.y-y,j=e.vy+rate*offset
   p.y=clamp(y+(offset+j*dt)*u,y-(hover?.18:.043),y+(hover?.39:.091))
   e.vy=(e.vy-j*rate*dt)*u
  }
  const pitch=clamp(e.thrust*(hover?.014:-.008),-.122,.122)
  const roll=clamp(e.lateral*(hover?-.015:.007),-.155,.155)
  e.bank+=(pitch-e.bank)*u;e.roll+=(roll-e.roll)*u
 }
}

// A convoy can contain slow, long hulls and lightweight cutters. Predict
// closest passage before changing headings. Exchange only closing momentum
// on contact. Faster cutters yield more, leaving the heavier hull on course.
export function convoy(g,dt){
 const boats=g.enemies.filter(e=>e.water&&e.hp>0)
 for(const a of boats){
  a.avoidX=a.avoidZ=0
  a.size=Math.max(1.35,hulls[a.kind].length*.465)
  a.mass=({3:1.66,16:1,17:4.6,27:.49,28:6.8,29:17.3})[a.kind]
 }
 for(let i=0;i<boats.length;i++)for(let j=i+1;j<boats.length;j++){
  const a=boats[i],b=boats[j],x=a.p.x-b.p.x,z=a.p.z-b.p.z
  const dd=x*x+z*z
  if(dd>32*32)continue
  const vx=a.vx-b.vx,vz=a.vz-b.vz,r=a.size+b.size
  const t=clamp(-(vx*x+vz*z)/(.01+vx*vx+vz*vz),0,1.56)
  const px=x+t*vx,pz=z+t*vz
  const nearest=px*px+pz*pz
  if(nearest>(r+3.8)**2)continue
  const d=Math.sqrt(dd),nx=d>.0001?x/d:1,nz=d>.0001?z/d:0
  const wa=b.mass/(a.mass+b.mass),wb=1-wa
  const turn=clamp((r+3.8-Math.sqrt(nearest))*.21)*(1-.39*t)
  const side=vx*nz-vz*nx>0?1:-1
  const sx=turn*(nx-t*.96*nz*side),sz=turn*(nz+t*.96*nx*side)
  a.avoidX+=wa*sx;a.avoidZ+=wa*sz
  b.avoidX-=wb*sx;b.avoidZ-=wb*sz
  const gap=d-r
  const closing=-(nx*vx+nz*vz)
  const safe=gap>0?gap*1.65:Math.max(-2.65,gap*5)
  if(closing<=safe)continue
  const impulse=Math.min(closing-safe,gap<.46?Math.max(dt*28,closing-Math.max(0,gap)/dt):dt*17)
  a.vx+=wa*impulse*nx;a.vz+=wa*impulse*nz
  b.vx-=wb*impulse*nx;b.vz-=wb*impulse*nz
 }
 for(const a of boats)a.velocity=hypot(a.vx,a.vz)
}
