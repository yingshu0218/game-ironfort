import {PI,TAU,sin,cos,vec,clamp,mix} from './mesh.js'
import {smooth,framePose} from './motion.js'
import {shoulder} from './terrain.js'

// Distances are in the same scene units as the moving landscape. One full
// gait takes four seconds at 1x. Each diagonal pair lands slightly apart.
export const stride=2.48,stance=.72,ride=1.38,upper=2.62,lower=1.745
export const footX=9.57
const beat=[0,2,1,3]
export const stations=Array.from({length:8},(_,id)=>{
 const side=id<4?-1:1,j=id%4
 const pair=beat[side<0?j:3-j]
 return {id,side,j,pair,hipZ:(j-1.5)*4.16,footZ:(j-1.5)*4.39,
  phase:pair*.25+(side>0?.027:0)}
})
const wrap=x=>x-Math.floor(x)
export const gaitPhase=(distance,leg)=>wrap(distance/stride-leg.phase)
export const anchorZ=(leg,step)=>stride*(step+leg.phase+stance*.5)+leg.footZ
const loadPulse=t=>t<0?0:Math.sin(17*t)*Math.exp(-t*7.9)

export function drivePose(sim){
 const c=sim.conversion,d=sim.distance
 const {lift,fold,brace,next}=c?framePose(c.t):{lift:0,fold:0,brace:0}
 const active=c&&!next?c.from:sim.state.chassis
 const entering=c?.to===2,leaving=c?.from===2
 const elevation=entering?smooth(c.t,.72,1.98):leaving?1-smooth(c.t,2.13,3.54):active===2?1:0
 const weight=active!==2||sim.practice?0:entering?smooth(c.t,3.82,4.27):leaving?1-smooth(c.t,.13,.715):1
 const pose={active,brace,fold,lift,elevation,x:0,ride:elevation*ride,roll:0,pitch:0,weight}
 if(!weight){pose.pitch=(sim.surge||0)*-.009*(1-brace);return pose}
 const cycle=d/stride,phase=cycle*TAU
 let settle=0,roll=0,pitch=0
 for(const leg of stations){
  const t=wrap(cycle-leg.phase)*4
  if(t>.84)continue
  const impulse=loadPulse(t)
  settle+=impulse;roll-=leg.side*impulse;pitch+=Math.sign(leg.hipZ)*impulse
 }
 // The central frame sinks under a planted pair and recovers more slowly
 // than the ankle dampers. The upper city follows with a slight lag.
 pose.x=weight*.071*sin(phase*2-.5)
 pose.ride+=weight*(.032*cos(4*phase+.86)-.15*settle)
 pose.roll=weight*(.0105*sin(phase*2-1.21)+.012*roll)
 pose.pitch-=.004*(sim.surge||0)*(1-brace)
 pose.pitch+=weight*(.0068*sin(phase-.61)+.009*pitch)
 return pose
}
export function deckPoint(p,pose){
 const {roll,pitch}=pose
 const x=p.x*cos(roll)-p.y*sin(roll),y=p.x*sin(roll)+p.y*cos(roll)
 return p.set(x+pose.x,pose.ride+pose.lift+y*cos(pitch)-p.z*sin(pitch),p.z*cos(pitch)+y*sin(pitch))
}

// Fit the rigid shoe to a patch instead of sampling only its center.
// The supporting plane rests on the highest point within the footprint.
export function patch(x,z,map,out={}){
 const dx=(shoulder(x+.75,z,map)-shoulder(x-.75,z,map))/1.5
 const dz=(shoulder(x,z+.94,map)-shoulder(x,z-.94,map))/1.88
 let y=-Infinity
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const u=i*.81,v=j*1.02
  y=Math.max(y,shoulder(x+u,z+v,map)-dx*u-dz*v)
 }
 out.y=y+.008;out.pitch=-Math.atan(dz);out.roll=Math.atan(dx)
 return out
}

export const jointState=()=>({hip:vec(),knee:vec(),ankle:vec(),shoe:vec(),surface:{}})

export function solveLeg(sim,pose,leg,state=jointState()){
 const {hip,knee,ankle,shoe}=state
 const {side:s,hipZ,footZ}=leg,d=sim.distance
 const step=Math.floor(d/stride-leg.phase)
 const u=gaitPhase(d,leg),swing=clamp((u-stance)/(1-stance))
 const f=smooth(pose.fold,leg.pair*.026,.9+leg.pair*.026)
 const carry=smooth(pose.lift,.001,.53)
 const advance=smooth(swing,.13,.87)
 // The world Z value of a planted foot is exactly constant. Only a
 // foot that has cleared the surface advances to the following anchor.
 const wz=anchorZ(leg,step)+stride*advance
 const lift=pose.weight*smooth(swing,.015,.43)*(1-smooth(swing,.69,1))
 const heel=pose.weight*sin(swing*TAU)*.138
 const x=s*(footX+.29*lift)
 const plane=patch(x,wz,sim.state.map,state.surface)
 const base=pose.ride+pose.lift
 const impact=pose.weight*loadPulse(u*4)
 const lifted=lift*.678+Math.abs(heel)*1.1
 const raised=plane.y+lifted+Math.max(0,pose.lift-.025)*.78
 const xf=mix(x,s*6.23,f)
 const zf=mix(hipZ,wz-d,(1-f)**2)
 // Fold the assemblies into separate bays beneath the armored sill.
 shoe.set(xf,mix(raised,base-1.02,f),zf)
 state.pitch=(plane.pitch+heel)*(1-f)**2
 state.roll=plane.roll*(1-f)
 state.compression=sim.practice?.36:clamp(.24+.78*impact+.14*sin(PI*Math.min(1,u/stance))-lift*.55-carry*.45+Math.max(0,-pose.lift)*6)
 const ankleHeight=.576+.093*(1-state.compression)
 ankle.set(xf-ankleHeight*sin(state.roll),shoe.y+ankleHeight*cos(state.pitch)*cos(state.roll),
  zf+ankleHeight*sin(state.pitch)*cos(state.roll))
 deckPoint(hip.set(6.23*s,.687,hipZ),pose)
 // Two rigid links in the vertical plane through the hip and foot. The
 // transport cylinders retract only during the chassis conversion.
 const dx=ankle.x-hip.x,dy=ankle.y-hip.y,dz=ankle.z-hip.z
 const span=Math.hypot(dx,dz),len=Math.hypot(span,dy)
 const along=(upper*upper-lower*lower+len*len)/(2*len)
 const above=Math.sqrt(Math.max(0,upper*upper-along*along))
 const radial=(along*span-above*dy)/len
 const ky=hip.y+(along*dy+above*span)/len
 const start=smooth(f,0,.53)
 // Keep both links in one plane through the vertical position.
 const reach=mix(radial,2.47-1.39*f,start)
 const alongX=span<1e-6?s:dx/span,alongZ=span<1e-6?0:dz/span
 knee.set(hip.x+alongX*reach,mix(ky,base+1.04-.37*f,start),hip.z+alongZ*reach)
 state.phase=u;state.step=step;state.swing=swing
 state.loaded=(!pose.weight||u<=stance)&&carry<.001&&!f
 state.fold=f
 return state
}

// Emit once on each crossing, even if a frame spans two landings.
export function footfalls(g,prev){
 const d=g.distance
 if(d<=prev||g.state.chassis!==2||g.conversion||g.practice)return
 for(const leg of stations){
  const a=prev/stride-leg.phase,b=d/stride-leg.phase
  const liftAt=stance+.018
  if(Math.floor(b-liftAt)>Math.floor(a-liftAt)){
   const z=anchorZ(leg,Math.floor(b-liftAt))
   g.emit('unload',{id:leg.id,p:vec(leg.side*footX,1,z-d)})
  }
  for(let step=Math.floor(a)+1;step<=Math.floor(b);step++){
   const x=leg.side*footX,z=anchorZ(leg,step)
   const {y}=patch(x,z,g.state.map)
   g.emit('footfall',{id:leg.id,side:leg.side,pair:leg.pair,p:vec(x,y,z-d),z})
  }
 }
}
