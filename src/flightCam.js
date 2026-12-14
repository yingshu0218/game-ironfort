import {clamp,sin,cos,hypot} from './mesh.js'
import {isFlyby,isGiant} from './airspace.js'
import {height} from './terrain.js'

// Keep the selected model at a stable scale even on narrow screens. During
// an overflight never point toward the centre using atan2(0,0): retain
// the last heading and damp toward the next one.
function heading(look,a,dt){
 look.angle??=a
 const gap=Math.atan2(sin(a-look.angle),cos(a-look.angle))
 look.angle+=clamp(gap*(1-Math.exp(-dt*5.4)),-dt*1.72,dt*1.72)
 return look.angle
}
function stamp(sim,look){
 const dt=clamp(sim.t-(look.stamp??sim.t),0,.22)
 look.stamp=sim.t
 return dt
}
function frame(sim,e,look,aspect,heavy){
 const {x,y,z}=e.p,dt=stamp(sim,look),ground=!e.air
 const large=isGiant(e.kind),radial=hypot(x,z)
 const speed=Math.hypot(e.vx,e.vz)
 const chase=heavy?e.kind===23&&isFlyby(e):true
 const course=speed>.3?Math.atan2(-e.vx,-e.vz):e.turn+Math.PI
 const bearing=chase?course:Math.atan2(x,z)
 const base=e.kind===32?34:e.kind===30?7.2:large?(e.kind===23||e.kind===19?29.6:24.8):e.kind===5?22.5:15.8
 const d=base*clamp(look.zoom,.81,2.4)*Math.max(1,.82/aspect)
 const offset=heavy?.58+.52*sin(sim.t*.28):.39
 const yaw=heading(look,bearing,dt)+look.yaw+offset
 const offsetY=ground?4.8:0
 const slope=chase?clamp(-e.vy/Math.max(9,speed)*.64,-.45,.62):
  clamp(y/(radial+1)*.52,.03,.43)
 const elev=clamp(look.elev+slope,-.42,1.37)
 const dx=(heavy?1.77:.85)*clamp(aspect*.93,.37,1)
 const cx=x+dx*cos(yaw),cz=z-dx*sin(yaw)
 const floor=height(cx+d*sin(yaw)*cos(elev),cz+d*cos(yaw)*cos(elev)+sim.distance,sim.state.map)
 const aim=y+offsetY+(heavy?.54:.18)
 const eye=Math.max(floor+2.55-d*sin(elev),aim+(ground?1.82:.42))
 return {yaw,elev,distance:d,cx,cz,eye,focus:aim,fov:clamp(49/aspect,46,74)}
}
export function giantFrame(sim,e,look,aspect){
 return frame(sim,e,look,aspect,true)
}
function score(e,wing){
 if(!wing)return isGiant(e.kind)?400-e.age*.02:e.kind===5?160:-100
 if(!e.air||isGiant(e.kind))return -100
 if(e.mode==='cross')return 251+e.p.y*.12
 if(e.kind===7||e.kind===2){
  return 90+(e.slot?51:0)+(e.mode==='zoom'?0:21)+Math.abs(e.vy)*.38
 }
 return 36+Math.abs(e.vy)
}
// The return state lives in this look. A nested practice flight gets its
// own state without overwriting an active campaign tracking camera.
export function endFlight(game){
 const {previous,orbit}=game.look
 game.look=previous;game.cruise=orbit;game.dirty=true
}
export function cycleFlight(game){
 const from=game.look
 let next=(from.vector||0)+1
 while(next<=2&&!game.sim.enemies.some(e=>e.hp>0&&score(e,next===2)>0))next++
 if(next>2){
  if(from.vector)endFlight(game)
  else game.toast?.('当前没有可跟拍的大型单位或机群')
  return
 }
 game.look={vector:next,zoom:1,yaw:0,elev:next===2?.142:.186,sky:false,
  previous:from.previous||from,orbit:from.orbit??game.cruise}
 game.cruise=false
 game.dirty=true
 flightCamera(game.sim,game.look,game.w/game.h||1)
}
export function flightCamera(sim,look,aspect){
 const wing=look.vector===2
 let current,choice,best=-1
 for(const e of sim.enemies){
  if(e.hp<=0)continue
  const n=score(e,wing)
  if(n>=0&&e.uid===look.target)current=e
  if(n>best){choice=e;best=n}
 }
 if(!choice)return null
 const upgrade=wing?choice.mode==='cross'&&!isFlyby(current||{})&&sim.t-(look.since??0)>3.6:
   isGiant(choice.kind)&&!isGiant(current?.kind)
 if(!current||upgrade){
  current=choice;look.target=current.uid;look.since=sim.t;look.angle=undefined
 }
 return frame(sim,current,look,aspect,!wing)
}
