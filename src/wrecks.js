import {vec,clamp,sin,cos} from './mesh.js'
import {massive} from './impact.js'
import {modelScale} from './legions.js'
import {smooth} from './motion.js'
import {visualFloor} from './fronts.js'
import {waterAt} from './waves.js'

// A visual remnant owns no HP, collision shape, orders or economy. A frozen
// copy of a walker's contacts lets its knees fold while the feet stay planted.
export function surfaceWreck(e){
 const large=massive(e.kind),water=e.water,walk=e.walk
 const span=modelScale[e.kind],life=water?(large?3.7:2.55):large?2.36:1.32
 const hit=water?life*.44:large?.65:.42
 const foot=walk&&{scale:walk.scale,origin:walk.origin,feet:walk.feet.map(f=>({
  p:f.p.clone(),rot:f.rot.clone(),y:f.p.y,ground:f.ground
 }))}
 return {surface:true,kind:e.kind,uid:e.uid,legion:e.legion,side:e.side||1,large,water,
  span,life,hit,t:0,walk:foot,p:e.p.clone(),startY:e.p.y,phase:e.age+e.uid,gait:e.gait+e.uid,
  bank:e.bank+e.grade,heel:e.roll+e.cross,turn:e.turn,pitch:e.bank+e.grade,roll:e.roll+e.cross,
  vx:walk?0:e.vx,vz:walk?0:e.vz,tick:0,smoulder:0}
}
const soot=[.149,.139,.128],fire=[1,.47,.131]
export function afterKill(fx,w,dt,move,sim){
 const {water,p,span,life,hit,side,large}=w
 const prev=w.t,t=w.t+=dt
 const ratio=clamp(t/life),down=smooth(t,.032,hit)
 const drift=water?1.67:4.7,decay=Math.exp(-dt*drift)
 p.x+=w.vx*(1-decay)/drift;p.z+=w.vz*(1-decay)/drift-move
 w.vx*=decay;w.vz*=decay
 if(water){
  w.roll=w.heel+side*(.83*ratio+.51*down)
  w.pitch=w.bank+.41*ratio
  p.y=waterAt(sim,p.x,p.z)+.09-span*(.15*down+3.12*ratio*ratio)
 }else{
  const settle=Math.max(0,t-hit)
  const rebound=.094*span*sin(settle*26)*Math.exp(-settle*8)
  const anchor=w.walk?w.startY:visualFloor(sim,p.x,p.z)
  p.y=anchor-(w.walk?.96:.175)*span*down+rebound
  w.pitch=w.bank+.143*down-rebound*.16
  w.roll=w.heel+side*(w.walk?.23:.39)*down
  if(w.walk){
   w.walk.origin=sim.distance
   for(const f of w.walk.feet)f.p.y=f.y+(f.ground-f.y)*smooth(t,0,.24)
  }
 }
 if(prev<hit&&t>=hit){
  const base=vec(p.x,visualFloor(sim,p.x,p.z)+.17,p.z)
  if(large||water||w.kind===25){
   fx.pulses.push('settle',base,large?.86:.33)
   fx.onSettle?.(w)
   fx.fronts.add(base,span*3.6,water?'sea':sim.state.map===2?'ice':'dry')
  }
  if(water)fx.spray(base,Math.min(1.42,span*.64),sim)
  else fx.aftershock.push({p:base,life:0,tick:0,radius:span*2.7})
  if(large){
   const secondary=base.clone()
   secondary.x+=cos(w.turn)*side*span
   secondary.z-=sin(w.turn)*side*span
   secondary.y+=span*(water?.54:1.46)
   fx.bang(secondary,2.51)
   for(let j=0;j<7;j++)fx.fragment(secondary,1.67)
  }
 }
 if((w.tick-=dt)<=0&&ratio<(water?.57:.9)){
  w.tick=fx.detail===2?.153:.086
  const mount=p.clone()
  mount.y+=span*(w.walk?1.94:water?.72:.86)
  mount.x+=sin(4.21*t)*.38*span
  fx.sprite(mount,4,soot,1.06*span,1.47,1.91*span,.84,vec(1.17,2.22,-.26))
  fx.sprite(mount,2,fire,1.07*span,.38,.49,1.14,vec(.16,1.67,0))
 }
 // Fragment under a final vehicle-sized smoke puff. Ships disappear below
 // the wave surface instead, keeping their full scale as they go down.
 if(!water&&ratio>=.82&&!w.smoulder){
  w.smoulder=1
  const at=p.clone();at.y+=span*(w.walk?1.89:.54)
  fx.bang(at,span*(large?1.77:1.45))
  for(let j=0;j<(large?14:4);j++)fx.fragment(at,span*.89)
  fx.scars.push({p:p.clone(),age:0,r:span*3.1})
 }
 return t>=life
}
