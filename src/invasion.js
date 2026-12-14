import {stepMech} from './mechs.js'
import {unitPoint} from './airframe.js'
import {initialMotion,planar,attitude,parkToAct} from './inertia.js'
import {buoyancy} from './waves.js'
import {setAttack} from './enemyAttacks.js'
import {openingRoute,refillRoute,raidRoute} from './approaches.js'
import {vec,clamp,sin,cos,hypot,TAU} from './mesh.js'
import {units,frames} from './rules.js'
import {incomingArea} from './projectiles.js'
import {height,shore,farBank,collapse} from './terrain.js'
import {isAir,isSea,pickKind,planWave} from './legions.js'
import {front,laneHeight,flyingY,alongPass,isFlyby,isGiant,flightAction} from './airspace.js'
export {entryRange} from './airspace.js'
export const separation=(a,b)=>Math.atan2(sin(a-b),cos(a-b))
const stops=[33,102,66,79,128,143,27,93,26,34,71,112,63,51,78,81,50,113,97,111,72,98,93,61,41,88,103,54,94,135,44,74,134]
const pace=[3.04,2.43,2.94,2.49,2.21,2.18,3.54,2.88,2.76,2.63,2.56,2.42,2.61,2.81,2.74,2.96,2.86,2.25,2.58,2.62,2.6,2.43,2.72,2.99,2.36,2.13,2.06,2.86,2.49,2.5,2.8,3.15,2.49]
const patterns=[
 {name:'突击车',style:'连射',count:3,gap:.125,wait:2.86,range:60,rise:.15,speed:34},
 {name:'重装车',style:'抛射',splash:3.35,count:1,gap:0,wait:4.7,range:122,rise:6.7,speed:22},
 {name:'飞翼',style:'掠袭',count:4,gap:.114,wait:4.1,range:113,rise:.02,speed:40},
 {name:'巡航艇',style:'双发',splash:2.15,count:2,gap:.29,wait:3.74,range:107,rise:2.45,speed:27},
 {name:'攻城巨兽',style:'蓄力',splash:4.6,count:5,gap:.185,wait:5.74,range:145,rise:8.1,speed:21},
 {name:'重型空艇',style:'散射',splash:3.24,count:3,gap:.32,wait:4.18,range:168,rise:3.3,speed:19},
 {style:'冲锋',count:2,gap:.16,wait:2.81,range:54,rise:.11,speed:41},
 {style:'弧形掠袭',count:3,gap:.09,wait:3.71,range:138,rise:.37,speed:44},
 {style:'跳跃',count:2,gap:.16,wait:2.64,range:49,rise:1.55,speed:31},
 {style:'折返',count:3,gap:.12,wait:3.33,range:57,rise:.32,speed:36},
 {style:'甲壳脉冲',splash:2.55,count:3,gap:.23,wait:4.34,range:92,rise:3.4,speed:24},
 {style:'连环抛射',splash:3.58,count:2,gap:.48,wait:4.68,range:133,rise:7.25,speed:24},
 {style:'悬停',count:4,gap:.14,wait:4.01,range:86,rise:.78,speed:34},
 {style:'滑行',count:2,gap:.17,wait:3.22,range:78,rise:.86,speed:37},
 {style:'回旋',count:4,gap:.12,wait:3.94,range:111,rise:1.3,speed:38},
 {style:'修复',splash:2.65,count:1,gap:0,wait:4.8,range:115,rise:4.1,speed:24},
 {style:'浪切',count:3,gap:.14,wait:3.46,range:84,rise:.46,speed:36},
 {style:'重击',splash:4.12,count:3,gap:.37,wait:5.1,range:141,rise:4.34,speed:28},
 {style:'双舷流火',splash:3.37,count:4,gap:.26,wait:5.2,range:148,rise:3.81,speed:27},
 {style:'星瀑',splash:3.73,count:3,gap:.34,wait:5.64,range:159,rise:1.75,speed:25},
 {style:'虫潮',splash:2.69,count:2,gap:.41,wait:4.71,range:119,rise:1.16,speed:22},
 {style:'炉心迸发',splash:4.12,count:4,gap:.28,wait:5.48,range:137,rise:7.67,speed:23},
 {style:'棱光分裂',splash:3.01,count:3,gap:.21,wait:4.89,range:148,rise:.93,speed:28},
 {style:'霜翼掠袭',splash:2.54,count:4,gap:.19,wait:4.57,range:129,rise:.51,speed:32},
 {style:'斥候脉冲',count:3,gap:.13,wait:3.26,range:69,rise:.45,speed:41},
 {style:'双峰抛射',splash:3.1,count:2,gap:.43,wait:4.7,range:119,rise:5.52,speed:24},
 {style:'星轨交错',splash:3.4,count:3,gap:.31,wait:5.1,range:136,rise:2.33,speed:28},
 {style:'掠浪',count:2,gap:.11,wait:3.14,range:87,rise:.13,speed:43},
 {style:'侧舷连击',splash:2.76,count:3,gap:.24,wait:4.68,range:127,rise:3.82,speed:33},
 {style:'冰瀑',splash:3.87,count:4,gap:.31,wait:5.76,range:159,rise:5.4,speed:26},
 {style:'飞萤',count:2,gap:.09,wait:3.13,range:78,rise:.62,speed:36},
 {style:'穿云',count:4,gap:.127,wait:4.32,range:124,rise:1.55,speed:44},
 {style:'星尘散落',splash:3.42,count:3,gap:.36,wait:5.4,range:166,rise:2.1,speed:24}
]
patterns.forEach((v,i)=>{
 v.name=units[i][0]
 v.speed*=2.02
 if(v.rise>=2)v.rise*=2.53
})
export {patterns}

const actions={
 approach:'接近',withdraw:'后撤',rush:'加速冲锋',sweep:'弧线掠袭',break:'拉升归队',
 dive:'编队俯冲',hover:'横移',channel:'蓄力',park:'驻停',march:'推进',pass:'沿岸巡航',
 broadside:'转舷',leap:'跳跃突进',spiral:'回旋',shift:'横向换位',burst:'短促连射',
 circle:'高空盘旋',escort:'跟随伤员'
}
export function actionName(e){
 if(isFlyby(e))return flightAction(e)
 if(e.charge>0&&e.kind===26)return '星核聚能'
 if(e.charge>0&&e.kind===29)return '舷侧蓄力'
 if(e.air&&e.charge>0&&(isGiant(e.kind)||e.kind===32))return '空中蓄力'
 if(e.braking)return e.air?'减速悬停':'制动'
 if(e.charge>0)return e.kind===15?'聚能修复':e.kind===12?'悬停':e.kind===17?'转舷蓄力':e.kind===5?'盘旋蓄力':'驻停蓄力'
 if(e.remaining>0)return patterns[e.kind].style==='蓄力'?'连续重击':patterns[e.kind].style
 if(e.air&&Math.abs(e.vy)>6)return flightAction(e)
 if(e.mode==='withdraw')return e.air?'转弯爬升':'侧向后撤'
 if(e.mode==='approach'&&[2,7,9].includes(e.kind))return '编队接近'
 if(e.mode==='sweep'&&e.kind===9)return '低空绕飞'
 if(e.water&&e.timer>0)return e.kind===16?'快速折返':'转舷换向'
 if(e.mode==='spiral'&&e.kind===14)return e.fire>2.65?'回旋拉升':'回旋俯冲'
 return actions[e.mode]||'接近'
}
const windups=[0,.62,0,0,1.64,.77,0,0,0,0,1.14,.91,.36,0,0,1.15,0,1.02,.53,.55,.35,1.42,.42,0,0,.79,.53,0,0,.87,0,0,.69]
function altitude(g,e){
 const z=e.p.z+g.distance
 if(e.water)return e.p.y
 let y=height(e.p.x,z,g.state.map)
 if(!e.air)return y+(e.kind===13||e.kind===15?.36+.079*sin(e.age*3.1):0)
 let v=flyingY(e,hypot(e.p.x,e.p.z),g.t)
 // Look along the velocity vector. A low flyer must start climbing before
 // its center reaches a ridge or the next block of tall buildings.
 if(v<22&&g.state.map<4){
  const high=height(e.p.x+e.vx*.31,z+e.vz*.31,g.state.map)
  const next=height(e.p.x+e.vx*.61,z+e.vz*.61,g.state.map)
  y=Math.max(y,high,next-.95)
 }
 if((g.state.map===4||g.state.map===5)&&v<22){
  const roofs=g.nearbyRoofs?.(e.p.x,z)??g.props
  for(const a of roofs)if(a.hp>0){
   const dx=a.x-e.p.x,dz=a.z-z
   if(Math.abs(dx)>21||Math.abs(dz)>21)continue
   const ahead=clamp((dx*e.vx+dz*e.vz)/(1+e.velocity*e.velocity),0,.46)
   const d=hypot(dx-ahead*e.vx,dz-ahead*e.vz),u=clamp((21-d)/15)
   v=Math.max(v,(a.h+a.y+2.6)*u*u*(3-2*u))
  }
 }
 return Math.max(y+1.79,v)
}
// The campaign or exercise may attach its terrain after creating its
// initial flight. Sample the correct roofline before the first motion step.
export function alignArrivals(g){
 for(const e of g.enemies)if(e.air&&e.age===0)e.p.y=altitude(g,e)
}
// Every newcomer appears on the outer circumference, even in narrow coastal maps.
export function spawn(g,a,d,k=null,squad=0,dir=0){
 const r=g.rand,s=g.state
 const plan=g.plan||planWave(s.wave,s.map)
 if(k==null)k=pickKind(plan,r())
 const air=isAir(k),water=isSea(k)
 let x=d*sin(a),z=d*cos(a)
 if(water){
  if(s.map!==1)throw Error('Sea units require a coast')
  x=Math.max(19.5,Math.abs(x))
  z=(z<0?-1:1)*Math.sqrt(Math.max(0,d*d-x*x))
 }else if(!air&&x>shore(z+g.distance,s.map)-1.5&&(s.map!==0||x<farBank(z+g.distance)+1.5)){
  const limit=s.map===1?6.4:14.2
  x=limit*(.17+.8*r());z=(z<0?-1:1)*Math.sqrt(d*d-x*x)
 }
 const max=units[k][1]*1.067**(Math.min(1000,s.wave)-1)
 const side=cos(a*3+g.t)>0?1:-1
 const e={uid:g.uid++,p:vec(x,0,z),kind:k,air,water,across:!air&&s.map===0&&x>farBank(z+g.distance),legion:plan.legion,max,hp:max,turn:Math.atan2(-x,-z),roll:0,bank:0,
  speed:units[k][3]*(.92+r()*.16)*pace[k],stop:stops[k]+r()*5.75,side,hit:0,fly:laneHeight(k,r(),squad),
  slot:squad,arrival:dir,run:0,fire:.49+r()*.85,remaining:0,mode:'approach',timer:0,windup:0,charge:0,age:0,phase:0,committed:0}
 initialMotion(e)
 if(water)buoyancy(g,e,0)
 else e.p.y=altitude(g,e)
 stepMech(g,e,0)
 g.enemies.push(e);return e
}
function entryAngle(g,k,a){
 if(isSea(k))return .39+((a%TAU+TAU)%TAU)/TAU*2.35
 if(isAir(k)||g.state.map!==1)return a
 return -.11-(a%TAU+TAU)%TAU/TAU*2.93
}
export function enterWave(g){
 const s=g.state,plan=g.plan=planWave(s.wave,s.map)
 const n=Math.min(60,plan.capacity-6),initial=[]
 // Weighted sampling without replacement keeps even the rarest models in view.
 for(let i=0;i<n;i++)initial.push(pickKind(plan,(i+.5)/n))
 for(let i=n-1;i>0;i--){
  const j=Math.floor(g.rand()*(i+1))
  ;[initial[i],initial[j]]=[initial[j],initial[i]]
 }
 const wings=new Map(),totals=new Map(),seen=new Map()
 for(const k of initial)totals.set(k,(totals.get(k)||0)+1)
 for(const k of initial){
  const seed=g.rand(),d=front(k)+g.rand()*14
  const i=seen.get(k)||0
  seen.set(k,i+1)
  const route=index=>openingRoute(k,index,totals.get(k),s.map,s.wave,seed)
  if(k===2||k===7||k===9){
   if(i%3===0)wings.set(k,{...route(i/3),d})
   const wing=wings.get(k),slot=[0,-1,1][i%3]
   const e=spawn(g,wing.a+slot*.056,wing.d+Math.abs(slot)*2.1,k,slot,wing.dir)
   if(wing.lead)joinWing(e,wing.lead)
   else wing.lead=e
  }else{
   const {a,dir}=route(i)
   spawn(g,a,d,k,0,dir)
  }
 }
 if(plan.elite)spawn(g,-1.14,front(4),4)
 // One signature chassis per mixed wave. It does not enter the ordinary
 // reinforcement lottery or turn a single-type wave into a mixed one.
 if(plan.giant!=null){
  const k=plan.giant
  spawn(g,-2.36+(s.wave%3-1)*.164,front(k),k)
  plan.nextGiant=g.t+17
 }
}
export function heavyArrivals(g){
 const plan=g.plan,k=plan.giant
 if(k==null||g.showcase)return
 if(g.t>=plan.nextGiant&&g.enemies.filter(e=>e.kind===k&&e.hp>0).length<2){
  const a=k===21?-1.67:g.state.elapsed<35?.68:-2.09
  spawn(g,a,front(k)+5,k)
  plan.nextGiant=g.t+18
 }
 if(k!==19&&k!==20)return
 // Launch real, independently simulated escorts from both sides of the
 // parent craft. Their descent begins at the carrier's current altitude.
 for(const e of g.enemies){
  if(e.kind!==k||e.hp<=0||e.age<(e.nextEscort??3.7)||hypot(e.p.x,e.p.z)>157)continue
  if(g.enemies.length>plan.capacity+5)break
  e.nextEscort=e.age+12.6
  const wing=k===19?2:9
  for(const s of [-1,1]){
   const unit=spawn(g,Math.atan2(e.p.x,e.p.z),hypot(e.p.x,e.p.z),wing,s)
   if(k===19)unitPoint(e,2.52*s,-.68,1.56,unit.p)
   else unitPoint(e,1.39*s,-.91,.54,unit.p)
   unit.turn=e.turn+s*.28;unit.vx=e.vx+sin(unit.turn)*5;unit.vz=e.vz+cos(unit.turn)*5
   unit.velocity=hypot(unit.vx,unit.vz);unit.vy=Math.min(-2,e.vy)
   unit.carrier=e.uid;unit.fire=1.36
   g.emit('launchWing',unit)
  }
 }
}
function joinWing(e,lead){
 e.leadId=lead.uid;e.side=lead.side
 e.speed=lead.speed*(1+e.slot*.006)
 e.stop=lead.stop+e.slot*1.14
}
// Incoming flights fill the widest gap in their layer. Keep each wing
// together while keeping the whole horizon active, even in a solo wave.
function flightRoute(g,k,seed){
 const angles=[]
 for(const e of g.enemies)if(e.kind===k)angles.push(Math.atan2(e.p.x,e.p.z))
 if(!angles.length)return seed*TAU
 angles.sort((a,b)=>a-b)
 let gap=0,from=0
 for(let i=0;i<angles.length;i++){
  const arc=(angles[i+1]??(angles[0]+TAU))-angles[i]
  if(arc>gap){from=angles[i];gap=arc}
 }
 return from+gap*(.39+seed*.22)
}
export function reinforcements(g){
 const plan=g.plan,r=g.rand,count=g.enemies.length
 if(count>=plan.capacity)return
 // Replenish the most depleted group instead of letting the slowest survivors
 // gradually turn a combined wave into a single unit type.
 let group=plan.kinds[0],best=-Infinity
 for(const [i,k] of plan.kinds.entries()){
  let have=0
  for(const e of g.enemies)if(e.kind===k)have++
  const desired=plan.weights[i]*plan.capacity/plan.sum
  const deficit=desired-have+(have?r()*2:plan.capacity+r()*.02)
  if(deficit>best){best=deficit;group=k}
 }
 const n=[26,28,29,32].includes(group)?1:[1,5,10,11,15,17,25,31].includes(group)?2:isAir(group)?3:4
 const seed=r(),d=front(group)+14*r()
 const ordinary=isAir(group)?flightRoute(g,group,seed):entryAngle(g,group,TAU*seed)
 const {a,dir}=refillRoute(g,group,seed,ordinary)
 let lead
 for(let j=0;j<Math.min(n,plan.capacity-count);j++){
  const slot=n===3?[0,-1,1][j]:j-(n-1)*.5
  const separation=dir?(isSea(group)?.046:.054):isAir(group)?.056:.084
  const e=spawn(g,a+slot*separation,d+Math.abs(slot)*1.9,group,slot,dir)
  if(lead&&[2,7,9].includes(group))joinWing(e,lead)
  else lead=e
 }
}
function restoreAllies(g,e){
 const allies=g.enemies.filter(f=>f!==e&&f.hp>0&&f.hp<f.max&&e.p.distanceToSquared(f.p)<676)
 allies.sort((a,b)=>a.hp/a.max-b.hp/b.max)
 for(const target of allies.slice(0,3)){
  target.hp=Math.min(target.max,target.hp+target.max*.12)
  g.emit('mend',{from:e.p.clone(),to:target.p.clone()})
 }
}
function enemyBurst(g,e,dist,dt){
 const k=e.kind,p=patterns[k]
 e.fire-=dt
 if(e.fire>0||g.state.hp<=0)return
 if(e.remaining<=0){
  if(isFlyby(e)||e.phase&&[2,7,23,31].includes(k))return
  const aiding=k===15&&(e.windup>0||g.enemies.some(f=>f!==e&&f.hp>0&&f.hp<f.max&&e.p.distanceToSquared(f.p)<676))
  if((dist>p.range&&!aiding)||e.mode==='break'||e.mode==='withdraw'||(k===2&&e.mode!=='dive'))return
  if(parkToAct(k)&&!e.windup&&e.velocity>0)return
  if(windups[k]){
   const wait=windups[k]
   e.windup+=dt;e.charge=clamp(e.windup/wait)
   if(e.windup<wait)return
   e.windup=e.charge=0
  }
  if(k===15){
   restoreAllies(g,e)
   if(dist>p.range){e.fire=p.wait;return}
  }
  e.remaining=p.count
  if(k===0)e.mode='burst'
  if(k===1||k===4)e.mode='park'
 }
 const r=g.rand,s=g.state
 let start=e.p.clone()
 start.y+=({24:2.12,25:3.21,26:4.36,27:.51,28:1.89,29:2.64,30:-.14,31:-.29,32:-1.6})[k]??(k===21?6.42:isGiant(k)?-1.14:e.air?-.35:k===4?2.36:e.water?.95:k===11||k===15?1.76:.76)
 let end=p.splash?vec():vec(clamp(start.x*.14+(r()-.5)*5,-5.7,5.7),1.85+1.79*r(),clamp(start.z*.2+(r()-.5)*5,-7.2,7.2))
 let shot={p:start.clone(),start,end,k:4,origin:k,legion:e.legion,age:0,life:Math.max(.24,start.distanceTo(end)/p.speed),rise:p.rise*(.88+.24*r()),
  damage:units[k][4]*.34*1.076**(Math.min(1000,s.wave)-1)*(k===4?.65:1)/(k===4?1:p.count)}
 shot.evaded=g.incomingRandom()>frames[s.chassis][4]
 if(p.splash)incomingArea(shot,p,g,shot.evaded)
 setAttack(shot,e,g,p.count-e.remaining)
 if(!p.splash&&shot.evaded){
  shot.end.x=Math.sign(shot.end.x||1)*(10.6+g.incomingRandom()*3.5)
  shot.end.y=.32
 }
 g.shots.push(shot);g.emit('muzzle',shot)
 e.remaining--
 if(e.remaining>0)e.fire=p.gap
 else{
  e.fire=p.wait*(.9+r()*.2)
  e.run++
  if(k===0){e.mode='withdraw';e.timer=1.28}
  if(k===3||k===16||k===17){e.side*=-1;e.timer=k===16?1.46:k===17?2.54:1.85}
  if(k===1||k===11){e.side*=-1;e.timer=k===1?2.24:1.87}
  if(k===4)e.timer=2.3
  if(k===6||k===9){e.mode='withdraw';e.timer=k===6?1.14:1.55}
  if(k===12||k===13||k===14)e.side*=-1
  if(k===2||k===7||k===23||k===31)e.phase=1
  if(k===24||k===25||k===27||k===30){
   e.timer=k===24?1.46:k===25?2.54:k===27?1.68:1.31
   e.side*=-1
  }
  if(k===28||k===29){e.timer=k===29?3.5:2.41;if(k===28)e.side*=-1}
  if(k===21)e.timer=1.42
 }
}
export function moveEnemy(g,e,dt,move){
 const {p,kind:k}=e,which=g.state.map
 p.z-=move;e.age+=dt;e.timer=Math.max(0,e.timer-dt);e.hit=Math.max(0,e.hit-dt)
 const d=hypot(p.x,p.z)||.1
 let inward=1,lateral=.04,wave=sin(e.age*1.86+e.uid),roll=0
 const busy=e.windup>0||e.remaining>0
 let escort
 // Leaders hold the outer circuit. Alternating wingmen continue on a
 // signed chord across the city instead of all turning at the same radius.
 const through=k===23||k===31||((k===2||k===7)&&e.slot!==0&&(e.run===1||e.run%2===0))
 if(through&&e.phase&&!isFlyby(e)&&d<(k===7?126:k===23?105:98)){
  const a=Math.atan2(-p.x,-p.z)+(k===23?.164*e.side:.104*e.slot)
  e.courseX=sin(a);e.courseZ=cos(a);e.mode='cross';e.phase=0;e.leadId=null
 }
 if(isFlyby(e)){
  const s=alongPass(e)
  if(s>2)e.mode='zoom'
  if(s>139){e.mode='approach';e.side*=-1;e.arrival=0}
 }
 if(!isFlyby(e))switch(k){
 case 0:
  if(e.mode==='withdraw'&&!e.timer)e.mode='approach'
  inward=e.mode==='withdraw'?-.61:e.mode==='burst'?.18:clamp((d-e.stop)*.36,-.61,1)
  lateral=(e.mode==='withdraw'?.99:.16*wave)*e.side
  break
 case 1:
  // Stop to wind up, then roll sideways to a new spot.
  e.mode=busy?'park':e.timer?'shift':'approach'
  inward=busy?0:clamp((d-e.stop)*.28,-.45,e.timer?.24:1)
  lateral=busy?0:e.side*(e.timer?.9:.05*wave)
  break
 case 2:
  // One diving pass per loop. Pull out on a curve and regroup far out.
  if(e.mode==='approach'&&d<136)e.mode='dive'
  if(e.mode==='dive'&&d<e.stop+9&&e.phase){e.mode='break';e.phase=0;e.timer=1.42}
  if(e.mode==='break'&&d>145){e.mode='approach';e.side*=-1}
  inward=e.mode==='break'?(e.timer>.77?.01:-.96):e.mode==='dive'?(d<e.stop?.08:.89):.98
  lateral=e.side*(e.mode==='break'?(e.timer>.19?1.12:.45):e.mode==='dive'?.39:.085)
  roll=e.side*(e.mode==='break'?.77:e.mode==='dive'?.34:.105)+wave*.061
  break
 case 3:
  e.mode=d<113?'pass':'approach'
  inward=clamp((d-e.stop)*.15,-.52,1)
  lateral=e.side*(e.timer?1.13:e.mode==='pass'?.66:.18)
  break
 case 4:
  // The siege city rests on its supports through the entire five-part pulse.
  e.mode=busy||e.timer?'park':'approach'
  inward=e.mode==='park'?0:clamp((d-e.stop)*.22,-.32,1)
  lateral=0
  break
 case 5:
  e.mode=d<165?'circle':'approach'
  inward=clamp((d-e.stop)*.16,-.92,1)
  lateral=e.side*(e.mode==='circle'?.94:.14)
  roll=.08*e.side
  break
 case 6:
  if(e.mode==='withdraw'&&!e.timer)e.mode='rush'
  if(e.mode==='approach'&&d<82)e.mode='rush'
  inward=e.mode==='withdraw'?-.69:clamp((d-e.stop)*.21,-.6,e.mode==='rush'?1.31:.87)
  lateral=(e.mode==='withdraw'?.62:.067*wave)*e.side
  break
 case 7:
  // A wide high-altitude arc, then a climbing turn on the same heading.
  if(e.mode==='withdraw'&&d>153){e.mode='sweep';e.side*=-1}
  if(e.mode==='approach'&&d<162)e.mode='sweep'
  if(e.mode==='sweep'&&e.phase&&d<e.stop+11){e.mode='withdraw';e.phase=0}
  inward=e.mode==='withdraw'?-.84:d<e.stop?.025:.91
  lateral=e.side*(e.mode==='approach'?.34:e.mode==='withdraw'?.73:.97)
  roll=e.side*(e.mode==='withdraw'?.8:e.mode==='sweep'?.48:.23)
  break
 case 8:
  e.mode=d<55?'leap':'approach'
  lateral=.67*sin(e.age*3.8+e.uid)*e.side
  inward=clamp((d-e.stop)*.36,-.71,1)*(.86+.42*sin(e.age*5))
  break
 case 9:
  if(e.mode==='withdraw'&&!e.timer){e.mode='sweep';e.side*=-1}
  if(e.mode==='approach'&&d<76)e.mode='sweep'
  inward=e.mode==='withdraw'?-.67:clamp((d-e.stop)*.17,-.37,1)
  lateral=e.side*(e.mode==='sweep'?.84+.48*wave:.18+.15*wave)
  roll=(e.mode==='withdraw'?.72:.38)*e.side
  break
 case 10:
  e.mode=busy?'channel':'march'
  inward=busy?0:clamp((d-e.stop)*.33,-.4,1)
  lateral=busy?0:.24*wave*e.side
  break
 case 11:
  e.mode=busy?'channel':e.timer?'shift':'march'
  inward=busy?0:clamp((d-e.stop)*.27,-.38,e.timer?.21:1)
  lateral=busy?0:e.side*(e.timer?.72:.08)
  break
 case 12:
  e.mode=d<88?'hover':'approach'
  inward=busy?0:clamp((d-e.stop)*.19,-.58,1)
  lateral=busy?0:e.side*(e.mode==='hover'?.8+.18*wave:.09)
  roll=lateral*.27
  break
 case 13:
  e.mode=d<91?'spiral':'approach'
  inward=clamp((d-e.stop)*.21,-.69,1)+.19*wave
  lateral=e.side*(e.mode==='spiral'?1.04:.21)
  break
 case 14:
  e.mode=d<129?'spiral':'approach'
  inward=clamp((d-e.stop)*.11,-.68,1)+(e.fire>2.65?-.52:.16)
  lateral=e.side*(e.mode==='spiral'?1.09:.25)
  roll=.48*e.side
  break
 case 15:{
  // Follow injured members of this legion, with a bias toward nearby allies.
  let score=0
  if(!busy)for(const f of g.enemies){
   if(f===e||f.hp<=0||f.hp>=f.max||f.kind===15)continue
   const range=p.distanceTo(f.p)
   if(range>62)continue
   const priority=(1-f.hp/f.max)*1.6+1-range/62
   if(priority>score){escort=f;score=priority}
  }
  e.mode=busy?'channel':escort?'escort':'march'
  inward=busy?0:clamp((d-e.stop)*.24,-.63,1)
  lateral=busy?0:e.side*.29
  break
 }
 case 16:
  e.mode=d<90?'broadside':'approach'
  inward=e.timer?-.54:clamp((d-e.stop)*.14,-.56,1.14)
  lateral=e.side*(e.timer?1.14:e.mode==='broadside'?.88:.21)
  break
 case 17:
  e.mode=d<146?'broadside':'approach'
  inward=busy?0:clamp((d-e.stop)*.12,-.5,e.mode==='broadside'?.47:1)
  lateral=e.side*(busy?.17:e.mode==='broadside'?.61:.18)
  break
 case 18:case 19:
  e.mode=d<e.stop+27?'circle':'approach'
  inward=clamp((d-e.stop)*.075,-.59,.94)
  lateral=e.side*(e.mode==='circle'?.81:.102)
  roll=.24*e.side
  break
 case 20:
  e.mode=d<118?'sweep':'approach'
  inward=clamp((d-e.stop)*.083,-.53,1.06)-.31*cos(e.age*.98+e.uid*.73)
  lateral=e.side*(d<112?.87:.24)
  roll=.69*wave
  break
 case 21:
  e.mode=busy||e.timer?'park':'march'
  inward=e.mode==='park'?0:clamp((d-e.stop)*.17,-.28,1)
  lateral=e.mode==='park'?0:.076*wave
  break
 case 22:
  e.mode=d<151?'spiral':'approach'
  inward=clamp((d-e.stop)*.084,-.56,.96)+.32*sin(e.age*1.52)
  lateral=e.side*(e.mode==='spiral'?1.19:.17)
  break
 case 23:
  e.mode=d<138?'dive':'approach'
  inward=1.02;lateral=.15*e.side
  break
 case 24:
  e.mode=e.timer?'shift':d<78?'rush':'approach'
  lateral=e.side*(e.timer?.8:.21*wave)
  inward=e.timer?-.27:clamp((d-e.stop)*.15,-.39,1)
  break
 case 25:
  e.mode=busy?'park':e.timer?'shift':'march'
  lateral=busy?0:e.side*(e.timer?.64:.13*wave)
  inward=busy?0:clamp((d-e.stop)*.19,-.45,e.timer?.42:1)
  break
 case 26:
  e.mode=d<128?'spiral':'march'
  inward=clamp((d-e.stop)*.16,-.55,1)
  lateral=e.side*(e.mode==='spiral'?.72:.15)
  break
 case 27:
  e.mode=e.timer?'withdraw':d<95?'pass':'approach'
  inward=e.timer?-.68:clamp((d-e.stop)*.19,-.58,1)
  lateral=e.side*(e.timer?1.08:d<92?.66:.16)
  break
 case 28:
  e.mode=d<133?'broadside':'approach'
  inward=clamp((d-e.stop)*.14,-.38,e.timer?.19:.99)
  lateral=e.side*(e.timer?.95:e.mode==='broadside'?.65:.14)
  break
 case 29:
  e.mode=d<167?'broadside':'approach'
  inward=clamp((d-e.stop)*.09,-.27,.91)
  lateral=e.side*(e.timer?.68:d<154?.39:.13)
  break
 case 30:
  e.mode=e.timer?'break':d<97?'sweep':'approach'
  inward=e.timer?-.45:clamp((d-e.stop)*.13,-.45,.95)
  lateral=e.side*(d<97?.87+.19*wave:.16*wave)
  roll=lateral*.56
  break
 case 31:
  e.mode=d<148?'dive':'approach'
  inward=1.08;lateral=.13*wave
  roll=.33*wave
  break
 case 32:
  e.mode=d<161?'circle':'approach'
  inward=clamp((d-e.stop)*.096,-.46,.92)
  lateral=e.side*(d<161?.73:.12)
  roll=.078*e.side
  break
 }
 // Stay in the approach corridor until first contact, then let each
 // unit run its own turn, strafe, pursuit or withdrawal cycle.
 if(e.arrival&&(!e.run||e.water&&e.run<3)&&!busy&&!escort){
  if(e.entryX!=null&&(!e.run||e.water)){
   const lane=e.entryX+(e.water?sin(e.age*1.52)*1.71:0)
   lateral=e.arrival*(clamp((lane-p.x)*.18,-.78,.78)+p.x*inward/Math.max(31,Math.abs(p.z)))
  }else if(e.water){
   const lane=21.5+e.slot*1.14+3.1*sin(e.age*1.57+e.uid)
   lateral=e.arrival*(clamp((lane-p.x)*.11,-.66,.66)+p.x*inward/Math.max(31,Math.abs(p.z)))
  }else if(d>patterns[k].range){
   lateral*=e.air?.14:.43
  }
 }
 let dx=(-p.x*inward+p.z*lateral)/d,dz=(-p.z*inward-p.x*lateral)/d
 if(isFlyby(e)){
  const u=alongPass(e),bend=.133*e.side*cos((u-6)*.036)
  const fast=e.mode==='cross'?1.22:1.06
  dx=e.courseX*fast+e.courseZ*bend;dz=e.courseZ*fast-e.courseX*bend
  roll=e.side*.91*sin(.049*u)
 }
 if(escort){
  const x=escort.p.x-p.x,z=escort.p.z-p.z,dist=hypot(x,z)||1
  const pace=clamp((dist-8)*.21,-.5,1.17)
  dx=x*pace/dist;dz=z*pace/dist
 }
 // Wingmen rejoin after the climb. During their pass they can move independently.
 if(e.leadId!=null&&e.mode==='approach'){
  const lead=g.enemies.find(f=>f.uid===e.leadId&&f.hp>0)
  if(lead){
   const u=sin(lead.turn),v=cos(lead.turn)
   dx+=clamp((lead.p.x-e.slot*8.6*v-3.8*u-p.x)*.052,-.38,.38)
   dz+=clamp((lead.p.z+e.slot*8.6*u-3.8*v-p.z)*.052,-.38,.38)
  }else e.leadId=null
 }
 // Spatial hashing keeps separation local as the formations grow.
 const ix=Math.floor(p.x/3),iz=Math.floor(p.z/3)
 for(let ax=ix-1;ax<=ix+1;ax++)for(let az=iz-1;az<=iz+1;az++){
  const list=g.cells.get(ax*4096+az)
  if(!list)continue
  for(const f of list)if(e!==f&&e.air===f.air&&(!e.air||Math.abs(e.p.y-f.p.y)<2.9)){
   const x=p.x-f.p.x,z=p.z-f.p.z,dd=x*x+z*z
   if(dd<6.25&&dd>.00001){
    const force=(2.5/Math.sqrt(dd)-1)*.61
    dx+=x*force;dz+=z*force
   }
  }
 }
 // The distant skyline is also part of the street layout.
 if(!e.air&&!e.water)for(const o of g.nearbyRoofs?.(p.x,p.z+g.distance)??g.props){
  let x=p.x-o.x,z=p.z+g.distance-o.z
  if(o.hp<=0)continue
  const gapX=Math.max(0,Math.abs(x)-o.w*.5),gapZ=Math.max(0,Math.abs(z)-o.d*.5)
  // Wide walkers can break through a block. Other vehicles skirt the
  // footprint. Drills may read the campaign's street grid but never edit it.
  const span=e.walk?.clearance??(k===4?3.7:1.12)
  if(!g.practice&&span>3&&gapX*gapX+gapZ*gapZ<(span+.59)**2){
   collapse(g,o,false);continue
  }
  if(gapX>span||gapZ>span)continue
  const w=1/(hypot(x,z)+.01);dx+=(x+.68*z*e.side)*w*1.57;dz+=(z-.68*x*e.side)*w*1.57
 }
 // Units that arrive across the river stay on their own bank and
 // continue along it. Do not funnel the eastern half into two columns.
 if(!e.air&&which===0){
  const z=p.z+g.distance
  const gap=e.across?p.x-farBank(z):shore(z,0)-p.x
  const drift=e.across?-dx:dx
  if(gap<5&&drift>0){
   const t=clamp((5-gap)*.27)
   dz+=drift*t*(Math.abs(p.z)>8?-Math.sign(p.z):e.side)
   dx*=1-t
  }
 }
 const help=k===15&&escort&&p.distanceToSquared(escort.p)<676
 const brake=parkToAct(k)&&(busy||e.fire<=dt&&(d<=patterns[k].range||help))
 planar(g,e,dx,dz,dt,brake)
 attitude(g,e,dt,altitude(g,e),roll)
 if(e.walk)stepMech(g,e,dt)
 enemyBurst(g,e,d,dt)
}

// Twice per minute a formation arrives from the edge. All members are real
// simulated units. Saving the survivors allows the group to resume on reload.
export const formations=[
 {start:12,count:9,bonus:115},
 {start:42,count:8,bonus:140},
 {start:42,count:7,bonus:155}
]
export const raidDuration=16
export const raidBonus=(s,id)=>Math.round(formations[id].bonus*(1+.08*(s.wave-1)))
export function deployFormation(g,id,count=formations[id].count){
 const s=g.state
 const options=g.plan.raids[id===0?0:1]
 s.raidGroup=id;s.raidLeft=count
 const wings=new Map()
 for(let j=0;j<count;j++){
  const squad=Math.floor(j/3),slot=[0,-1,1][j%3]
  const k=options[j%options.length]
  const {a,dir}=raidRoute(k,j,id,s.wave)
  const d=front(k)+(isAir(k)?1+Math.abs(slot)*4.5+squad*1.76:isSea(k)?1.5+1.79*(j%4):2+(j%4<2?4:0))
  const e=spawn(g,a,d,k,slot,dir)
  if([2,7,9].includes(k)){
   const key=squad*32+k,lead=wings.get(key)
   if(lead)joinWing(e,lead)
   else wings.set(key,e)
  }
  e.raid=id
 }
}

export function raidName(plan,id){
 const types=plan.raids[id===0?0:1]
 if(types.length===1)return units[types[0]][0]+'编队'
 if(types.every(isAir))return plan.army.name+'空袭'
 if(types.every(isSea))return '近海编队'
 return plan.army.flank
}
