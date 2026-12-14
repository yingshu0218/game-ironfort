import {clamp,sin,cos,hypot} from './mesh.js'
import {modelScale} from './legions.js'
import {batteries} from './batteries.js'
import {isGiant} from './airspace.js'
import {smooth} from './motion.js'

// Reactions are a render layer. Do not shift collision volumes or feed
// an animation into navigation, targeting or the campaign random stream.
export const massive=k=>isGiant(k)||k===4||k===26||k===29||k===32
const centreHeight=[.63,.8,0,.7,2.4,0,.77,0,1.12,0,.81,1.53,0,.72,0,1.16,.52,1.73,0,0,0,4.78,0,0,1.64,2.15,3.54,.48,1.18,2.33]
const weight=[.15,1,.43,.69,.58,.21,.79,.69,.14]
const strain=new WeakMap()
export function chipHealth(e){
 const r=strain.get(e)
 if(!r)return e.hp
 return e.hp+Math.max(0,r.high-e.hp)*(1-smooth(e.age-r.at,.105,.55))
}
export function registerHit(e,b,damage){
 if(!b?.start||!b.p||!e.p||!(damage>0))return
 const large=massive(e.kind),scale=modelScale[e.kind],impact=weight[b.type]??.36
 const direct=b.direct===e,finish=damage>=e.hp
 const sideX=e.p.x-b.p.x,sideZ=e.p.z-b.p.z
 const away=!direct&&hypot(sideX,sideZ)>.84
 const dx=away?sideX:b.p.x-b.start.x,dz=away?sideZ:b.p.z-b.start.z
 const span=hypot(dx,dz)||1,x=dx/span,z=dz/span
 const dir=sin(e.turn)*x+cos(e.turn)*z,side=cos(e.turn)*x-sin(e.turn)*z
 const strength=clamp(impact+.52*Math.sqrt(Math.min(1,damage/e.max)),.1,1.27)
 const p=direct?b.p.clone():e.p.clone()
 if(!direct){
  p.y+=centreHeight[e.kind]||0
  const gap=large?2.45:.61*scale
  p.x-=x*gap;p.z-=z*gap
  if(e.air)p.y-=.36*scale
 }
 const list=b.strikes??=[]
 list.push({uid:e.uid,p,x,z,amount:Math.min(damage,e.hp),strength,finish,large,air:e.air,water:e.water})
 const prev=strain.get(e),age=e.age-(prev?.at??-10)
 const high=Math.min(e.max,Math.max(e.hp,chipHealth(e)))
 const power=strength*(large?.58:1)
 // Do not restart a heavy stagger on every light tracer.
 const retain=prev&&e.age-prev.begin<.19&&power<prev.power*.86
 strain.set(e,{at:e.age,high:Math.min(high,e.hp+e.max*.33),
  power:retain?prev.power:Math.min(1.34,power+(prev&&age<.073?prev.power*.19:0)),
  begin:retain?prev.begin:e.age,x:retain?prev.x:x,z:retain?prev.z:z,
  side:retain?prev.side:side,dir:retain?prev.dir:dir,
  flash:Math.min(1.32,strength+(age<.062?.23:0))})
}
export function reaction(e){
 const r=strain.get(e)
 if(!r)return null
 const large=massive(e.kind)
 const duration=e.water?1.13:e.air?(large?.92:.57):large?.84:.49
 const t=(e.age-r.begin)/duration
 if(t>=1&&e.age-r.at>.16)return null
 const flash=r.flash*(1-smooth(e.age-r.at,.028,.147))
 const wave=sin(Math.min(1,t)*Math.PI*2.7)*Math.exp(-3.65*t)*1.8*(1-smooth(t,.63,1))
 const push=r.power*wave,lean=(e.air?.224:e.water?.125:e.walk?.087:.115)*push
 const shift=push*(e.air?.57:e.walk?.18:e.water?.21:.136)
 const heave=e.air?-push*.21:e.water?-.156*push:e.walk?-.148*push:Math.abs(push)*.091
 return {x:r.x*shift,z:r.z*shift,y:heave,roll:-lean*r.side,pitch:lean*r.dir,yaw:lean*r.side*.29,flash}
}

// Fast recoil, a brief stop, then the weight settles into place.
export function slideBack(g){
 if(!g.kick)return 0
 if(g.type!==1&&g.type!==4&&g.type!==6)return g.kick
 const stroke=batteries[g.type].recoil,t=clamp(1-g.kick/stroke)
 const move=.43+.57*smooth(t,0,.081)
 return stroke*move*(1-smooth(t,.153,.955))*(1+.045*sin(t*16.8))
}

// One pulse per group. Salvos stack for weight, with a firm upper bound.
// Sample in presentation time to keep the attack legible at 3x speed.
export class CameraPulses{
 constructor(){this.active=new Map()}
 clear(){this.active.clear()}
 push(key,p,amount){
  const old=this.active.get(key)
  if(old&&old.t<.14){
   if(amount>old.amount){old.p.copy(p);old.amount=amount}
   old.combo=Math.min(1.23,old.combo+.075)
   return
  }
  if(old&&old.t<.25&&amount<=old.amount*.9)return
  this.active.set(key,{t:0,p:p.clone(),amount,combo:1})
 }
 sample(dt,cx,cy,cz,yaw,level=1){
  let x=0,y=0,roll=0,lens=0
  for(const [key,f] of this.active){
   const t=f.t,dx=f.p.x-cx,dz=f.p.z-cz,dy=f.p.y-cy
   const side=Math.tanh((dx*cos(yaw)-dz*sin(yaw))*.17)
   const range=Math.sqrt(dx*dx+dy*dy+dz*dz)
   const near=1/(1+(range/49)**2)
   const strength=f.combo*f.amount*near
   const wave=Math.exp(-10*t)*sin(.49+t*37)*(1-smooth(t,.31,.52))
   const undertone=Math.exp(-8*t)*sin(21*t)*(1-smooth(t,.39,.61))
   const sign=key==='launch'?-1:1
   y+=strength*sign*(wave*.014+undertone*.009)
   x+=strength*side*(wave*.012+undertone*.005)
   roll+=strength*side*wave*.014
   lens+=strength*sign*(wave*1.56+undertone*.57)
   f.t+=dt
   if(f.t>.62)this.active.delete(key)
  }
  return {x:clamp(x,-.013,.013)*level,y:clamp(y,-.017,.017)*level,roll:clamp(roll,-.013,.013)*level,lens:clamp(lens,-1.47,1.47)*level}
 }
}
