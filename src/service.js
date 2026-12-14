import {hardpoints as points,batteries as weapons,rankAt} from './batteries.js'
import {vec,clamp,sin,cos} from './mesh.js'
import {smooth} from './motion.js'

// Fractional health belongs to a particular item in a particular slot.
// Indexed exactly like its permanent upgrades. Spare items keep their wear.
export const slot=(id,type)=>id*weapons.length+type
export const newHealth=()=>Array(points.length*weapons.length).fill(1)
export const condition=(s,id,type=s.fit[id])=>s.integrity[slot(id,type)]
export const stopped=(s,id,type=s.fit[id])=>s.outages.includes(slot(id,type))
export const reboot=.25
export const maxHP=(s,id,type=s.fit[id])=>Math.round([78,260,116,143,166,91,157,137,84][type]*
 (1+.075*rankAt(s,id,type)+.052*(s.levels[weapons[type].module]-3)))
export const serviceCaps={regenLevel:40,droneLevel:40}
export const serviceCost=(s,key)=>Math.round((key==='regenLevel'?66:74)*1.215**(s[key]-1))*10
export const hangarLevels=[1,1,5,9,13,17,26,33]
export const fleetSize=s=>hangarLevels.reduce((n,lv)=>n+(s.droneLevel>=lv),0)
export const cruiseSpeed=s=>13+.25*(s.droneLevel-1)
export function serviceQuote(s,key,count=1){
 if(!Object.hasOwn(serviceCaps,key)||!Number.isInteger(count)||count<1||s[key]+count>serviceCaps[key])return null
 let price=0
 for(let i=0;i<count;i++)price+=serviceCost({[key]:s[key]+i},key)
 return price
}
export const output=(s)=>14+3*(s.droneLevel-1)
function readyWeapon(g){
 g.aligned=false;g.focus=null;g.window=0;g.slew=0;g.kick=0;g.wind=0;g.cd=.24;g.until=0
}
function hangar(i){
 const side=i%2?1:-1
 return vec(side*6.9,6.53+.27*(i%2),[-4.8,4.8,.3,-9.6][Math.floor(i/2)])
}
function approach(d,id,sim){
 d.id=id
 d.origin.copy(d.pos);d.launch.copy(d.v)
 const g=sim.guns[id]
 if(g){
  const n=Math.atan2(g.x,g.z)
  d.goal.set(g.x+sin(n)*1.64,Math.max(6.28,g.y+2.18),g.z+cos(n)*1.64)
  if(Math.abs(g.x)<2.1&&Math.abs(g.z)<5){
   d.goal.x+=Math.sign(g.x)*1.15
   d.goal.y+=1.17
  }
 }else d.goal.copy(d.home)
 d.time=0;d.travel=.4+d.origin.distanceTo(d.goal)/cruiseSpeed(sim.state)
 d.work=false
}
function flight(d,dt,g){
 if(d.time>=d.travel&&Math.abs(d.spin)<1e-4&&Math.abs(d.lean)+Math.abs(d.tilt)<1e-4&&d.id<0)return
 const x=d.pos.x,y=d.pos.y,z=d.pos.z
 d.time+=dt
 const t=clamp(d.time/d.travel),p=t*t*t*(10+t*(6*t-15))
 d.pos.lerpVectors(d.origin,d.goal,p)
 // Preserve velocity on reassignment. Decay the previous tangent smoothly
 // before crossing the taller central terraces, with zero drift on arrival.
 const lift=Math.min(t,1-t)
 if(d.origin.distanceToSquared(d.goal)>10){
  const u=smooth(lift,0,.345)
  d.pos.y+=(11.84+.3*d.index-d.pos.y)*u
 }else d.pos.y+=.58*sin(Math.PI*t)**2
 d.pos.addScaledVector(d.launch,d.time*(1-smooth(d.time,0,Math.min(.34,d.travel*.5))))
 if(dt>0)d.v.set(d.pos.x-x,d.pos.y-y,d.pos.z-z).multiplyScalar(1/dt)
 if(t===1)d.v.setScalar(0)
 const target=g.guns[d.id],lock=t>.73
 const look=lock?(target?Math.atan2(target.x-d.pos.x,target.z-d.pos.z):d.index%2?Math.PI/2:-Math.PI/2):
  Math.atan2(d.goal.x-x,d.goal.z-z)
 const err=Math.atan2(sin(look-d.heading),cos(look-d.heading))
 d.spin+=clamp(clamp(err*6.2,-4.8,4.8)-d.spin,-dt*18,dt*18)
 d.heading+=d.spin*dt
 const a=1-Math.exp(-dt*7)
 d.lean+=(-clamp(d.spin*.043,-.19,.19)-d.lean)*a
 d.tilt+=(clamp(Math.hypot(d.v.x,d.v.z)*.011,0,.21)-d.tilt)*a
}
export class RepairBay{
 constructor(sim){
  this.sim=sim;this.drones=[];this.priority=-1;this.countdown=0
  this.expand()
  this.summary()
 }
 expand(){
  while(this.drones.length<fleetSize(this.sim.state)){
   const index=this.drones.length,home=hangar(index)
   this.drones.push({index,id:-1,work:false,home,v:vec(),launch:vec(),heading:index%2?Math.PI/2:-Math.PI/2,spin:0,lean:0,tilt:0,pos:home.clone(),goal:home.clone(),origin:home.clone(),time:1,travel:1})
  }
 }
 summary(){
  this.totals={lost:0,restored:0,down:0,back:0,healed:0}
 }
 upgrade(key,count=1){
  const {state:s,emit}=this.sim
  const cost=serviceQuote(s,key,count)
  if(cost==null||s.coins<cost)return false
  s.coins-=cost;s[key]+=count
  this.countdown=0
  this.expand()
  emit('upgrade',key)
  return true
 }
 // Independently of the hull, track wear at the nearest point of impact.
 // Area damage has a fixed budget spread over at most three nearby modules.
 impact(hit,loss){
  const {p,radius=0}=hit,g=this.sim
  if(g.intro||g.practice||!p||!(loss>0))return
  const hits=[],reach=radius>0?radius+1.57:3.34
  for(const a of g.guns){
   if(!a.built||a.deploy)continue
   const dx=a.x-p.x,dz=a.z-p.z,dy=(a.y+(g.deck?.ride||0)-p.y)*.48
   const gap=dx*dx+dz*dz+dy*dy
   if(gap>reach*reach)continue
   hits.push({id:a.id,gap})
  }
  hits.sort((a,b)=>a.gap-b.gap)
  hits.length=Math.min(hits.length,radius>0?3:1)
  let total=0
  for(const a of hits)total+=a.weight=1/(.92+a.gap)
  for(const a of hits)this.hurt(a.id,loss*.74*a.weight/total)
 }
 hurt(id,damage){
  const {state:s,guns,emit}=this.sim,a=guns[id]
  if(!a?.built||a.deploy||a.disabled||a.swap||!Number.isFinite(damage)||damage<=0)return
  const j=slot(id,a.type),before=a.hp
  s.integrity[j]=Math.max(0,before-damage)/a.maxHp
  this.totals.lost+=Math.min(before,damage)
  if(!s.integrity[j]){
   s.outages.push(j);readyWeapon(a);this.totals.down++
   this.countdown=0
   emit('blackout',a)
  }
 }
 fix(id,amount){
  const {state:s,guns,emit}=this.sim,a=guns[id]
  if(!a?.built||a.deploy||a.swap||!Number.isFinite(amount)||amount<=0)return
  const j=slot(id,a.type),v=s.integrity[j]
  s.integrity[j]=Math.min(1,v+amount/a.maxHp)
  this.totals.restored+=(s.integrity[j]-v)*a.maxHp
  if(a.disabled&&s.integrity[j]>=reboot){
   s.outages.splice(s.outages.indexOf(j),1)
   readyWeapon(a);this.totals.back++
   emit('reboot',a)
  }
  if(s.integrity[j]===1&&id===this.priority)this.priority=-1
 }
 select(id){
  const a=this.sim.guns[id]
  if(!a?.built||a.deploy||!Number.isInteger(id)||a.swap||a.hp>=a.maxHp)return false
  this.priority=id===this.priority?-1:id;this.countdown=0
  return true
 }
 release(id){
  if(this.priority===id)this.priority=-1
  for(const d of this.drones)if(d.id===id)approach(d,-1,this.sim)
  this.countdown=0
 }
 step(dt){
  const g=this.sim,s=g.state
  if(g.intro||g.practice)return
  const drones=this.drones
  this.countdown-=dt
  for(const d of drones){
   const a=g.guns[d.id]
   if(a){
    if(a.swap||condition(s,a.id)===1){approach(d,-1,g);this.countdown=0}
    else if(d.work)this.fix(a.id,output(s)*dt)
   }
  }
  if(this.countdown<=0){
   this.countdown=.18
   const tasks=g.guns.filter(a=>a.built&&!a.deploy&&!a.swap&&condition(s,a.id)<1)
   // Reserve active assignments until completion. A user order or dead
   // socket may interrupt ordinary work. Each job has at most one drone.
   const score=a=>a.id===this.priority?-10:(a.disabled?-5:0)+condition(s,a.id)
   tasks.sort((a,b)=>score(a)-score(b))
   for(const a of tasks){
    if(drones.some(d=>d.id===a.id))continue
    let best=null,low=Infinity
    for(const d of drones){
     const current=g.guns[d.id]
     if(current&&(current.id===this.priority||a.id!==this.priority&&(!a.disabled||current.disabled)))continue
     const dist=(d.pos.x-a.x)**2+(d.pos.z-a.z)**2+(current?900-score(current)*30:0)
     if(dist<low){low=dist;best=d}
    }
    if(!best)break
    approach(best,a.id,g);g.emit('dispatch',a)
   }
  }
  for(const d of drones){
   flight(d,dt,g)
   if(d.id<0||d.time<d.travel)continue
   if(!d.work){
    g.emit('weld',g.guns[d.id]);d.work=true
    this.fix(d.id,output(s)*(d.time-d.travel))
   }
  }
 }
}
