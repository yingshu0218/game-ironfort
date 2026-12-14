import {assemblyTime,buildAt,canInstall,clearXP,fullDeck,mastery,masteryAt,maxXP,platform,rushCost,stages} from './growth.js'
import {registerHit} from './impact.js'
import {archiveWave,running} from './ledger.js'
import {isGiant} from './airspace.js'
import {presets,snapshot,sameOrders,validPlan,validOrders,differences,prefer} from './deckPlans.js'
import {batchQuote,spend} from './automation.js'
import {RepairBay,condition,stopped,maxHP,newHealth} from './service.js'
import {pressureReport,tickFields,advanceAttack} from './enemyAttacks.js'
import {hardpoints,batteries as guns,socketPeers,socketScale,tuneCost,rankAt,isPoint} from './batteries.js'
import {FlightContacts,surfaceY,followPose,launchLine,launchArea,blastScale,hullImpact,emptyRecord} from './projectiles.js'
import {WakeHistory} from './wakes.js'
import {collapse} from './terrain.js'
import {chop} from './waves.js'
import {convoy} from './inertia.js'
import {march} from './march.js'
import {weatherOf,WAVE,MAX,units,frames,cost,armor,health,regen,power,waveBonus} from './rules.js'
import {vec,clamp,sin,cos,hypot,TAU,rng} from './mesh.js'
import {drivePose,deckPoint,footfalls} from './walk.js'
import {alignArrivals,enterWave,reinforcements,heavyArrivals,moveEnemy,separation as diff,formations,deployFormation,raidDuration,raidBonus} from './invasion.js'
export const swapDuration=2.84,frameDuration=4.36
function fit(g,type){
 const q=guns[type],pad=hardpoints[g.id]
 g.type=type;g.scale=socketScale(g.id,type);g.y=pad.y+q.height*g.scale
 Object.assign(g,{kick:0,window:0,focus:null,aligned:false,slew:0,until:0,delay:0,cd:.12,volley:0,spin:0,wind:0})
}
export class Simulation {
 constructor(state,emit=()=>{},intro=false){
  this.intro=intro
  this.state=state;this.emit=emit;this.rand=rng(39113+state.map)
  this.t=0;this.next=0;this.uid=0;this.distance=0;this.props=[];this.upgradeTimer=5
  this.cells=new Map()
  this.contacts=new FlightContacts()
  this.scatter=rng(6953+state.map)
  this.salvoRandom=rng(47687+state.map)
  this.incomingRandom=rng(44819+state.map)
  this.lookPoint=vec()
  this.guns=hardpoints.map((at,id)=>{
   const q=guns[at.type]
   return {...at,id,y:at.y+q.height*q.scale,yaw:at.home,pitch:q.module===2?.37:.08,
    get maxHp(){return maxHP(state,id,this.type)},
    get hp(){return this.maxHp*condition(state,id,this.type)},
    get disabled(){return stopped(state,id,this.type)}}
  })
  this.reset()
 }
 clearReport(){
  this.bay.summary();this.pressure=pressureReport();this.fields=[]
  this.aa=emptyRecord()
  this.airGuns=guns.map(emptyRecord)
  this.followOn=0
  this.gunnery=guns.map(emptyRecord)
  this.mountStats=hardpoints.map(()=>({damage:0,kills:0,rounds:0}))
  this.longest=0
 }
 noteResult(b,result){
  b.result=result
  if(this.intro)return
  this.gunnery[b.type][result]++
  if(b.antiAir){
   this.aa[result]++
   this.airGuns[b.type][result]++
   if(b.passed&&result!=='miss')this.followOn++
  }
 }
 reset(){
  this.rough=chop(weatherOf(this.state,this.t))
  this.wakes=this.state.map<2?new WakeHistory():null
  this.forwardSpeed=null;this.surge=0
  this.deck=null;this.distance=0;this.enemies=[];this.shots=[];this.repair=0;this.next=.35
  this.salvo=.96;this.cycle=0;this.bay=new RepairBay(this)
  this.clearReport()
  enterWave(this)
  if(!this.intro)this.resumeFormation()
  this.conversion=null
  this.platform=platform(this.state)
  this.trainingTime=guns.map(()=>0)
  this.lastBuild=null
  for(const g of this.guns){
   g.built=buildAt[g.id]<=this.platform.level;g.deploy=0
   fit(g,this.state.fit[g.id]);g.swap=null;g.cd=this.rand()*guns[g.type].interval*.65
  }
 }
 // A level is stored as total experience, so a save cannot disagree
 // with its deck. Expansion never changes any existing mount's identity.
 grow(points){
  const s=this.state
  if(this.practice||this.intro||this.showcase||s.buildXP>=maxXP||!(points>0)||!Number.isFinite(points))return
  s.buildXP=Math.min(maxXP,s.buildXP+points)
  while(stages[this.platform.level]?.xp<=s.buildXP){
   const stage=this.platform=stages[this.platform.level]
   this.retask()
   for(const [j,id] of stage.ids.entries()){
    const g=this.guns[id]
    g.built=true;g.deploy=assemblyTime+.057*j
    g.yaw=g.home;g.cd=.15
   }
   const before=s.hp
   if(before>0)s.hp=Math.min(health(s),before+.1*health(s))
   this.bay.totals.healed+=s.hp-before
   this.lastBuild={stage,age:0}
   this.emit('expand',stage)
  }
 }
 assemble(dt){
  const job=this.lastBuild
  if(!job)return
  job.age+=dt
  for(const g of this.guns)if(g.deploy)g.deploy=Math.max(0,g.deploy-dt)
  if(job.age>=3.9)this.lastBuild=null
 }
 accelerate(expected){
  const s=this.state,price=rushCost(s)
  if(this.intro||this.practice||this.showcase||this.repair>0||this.transforming||
    this.platform.level!==expected||!price||s.coins<price)return false
  s.coins-=price
  this.grow(stages[expected].xp-s.buildXP)
  return true
 }
 train(dt){
  const s=this.state
  // Count overlapping fire once per family. A single slow salvo can keep
  // the instructor clock running until the next round in its cycle.
  for(let i=0;i<guns.length;i++){
   const left=this.trainingTime[i]
   if(left<=0)continue
   this.trainingTime[i]=Math.max(0,left-dt)
   const prev=mastery(s,i)
   s.training[i]=Math.min(masteryAt.at(-1),s.training[i]+Math.min(left,dt))
   if(mastery(s,i)>prev)this.emit('mastery',i)
  }
 }
 resumeFormation(){
  const s=this.state,id=s.raidGroup,q=formations[id]
  if(q&&s.raidLeft&&s.elapsed>=q.start&&s.elapsed<q.start+raidDuration){
   deployFormation(this,id,Math.min(q.count,s.raidLeft))
  }else{s.raidGroup=-1;s.raidLeft=0}
 }
 formationClock(prev){
  const s=this.state
  for(let id of [0,s.map===1?2:1]){
   const q=formations[id]
   if(prev<q.start&&s.elapsed>=q.start){
    deployFormation(this,id)
    this.emit('raid',id)
   }
  }
  if(s.raidGroup>=0){
   if(s.elapsed>=formations[s.raidGroup].start+raidDuration){
    s.raidGroup=-1;s.raidLeft=0
    for(let e of this.enemies)e.raid=undefined
   }else if(s.autoBurst&&s.cool<=0)this.overdrive()
  }
 }
 gain(val){
  this.state.coins+=val;this.state.earned+=val
  if(!this.intro&&!this.practice)running(this.state).steel+=val
 }
 retask(){
  if(!this.practice&&!this.intro&&this.state.tally)this.state.tally.changed=true
 }
 level(i){
  let s=this.state,c=cost(s,i)
  if(s.coins<c||s.levels[i]>=MAX)return false
  let h=health(s);s.coins-=c;s.levels[i]++;s.hp+=health(s)-h
  this.emit('upgrade',i);return true
 }
 get transforming(){return !!this.conversion||this.guns.some(g=>g.swap||g.deploy)}
 frame(i){
  const s=this.state
  if(!Number.isInteger(i)||!frames[i]||i===s.chassis)return false
  this.conversion={from:s.chassis,to:i,t:0}
  const ratio=s.hp/health(s);s.chassis=i;s.hp=ratio*health(s)
  this.emit('frame',this.conversion)
  return true
 }
 equip(id,type,all=false){
  if(this.transforming||!Number.isInteger(id)||!hardpoints[id]||!canInstall(this.state,id,type))return false
  const ids=(all?socketPeers(id):[id]).filter(j=>this.guns[j].built&&this.state.fit[j]!==type)
  if(!ids.length)return false
  this.retask()
  this.refit(ids,ids.map(()=>type),ids.includes(id)?id:ids[0])
  return true
 }
 refit(ids,types,id){
  const lag=Math.min(1.14,.046*(ids.length-1))
  for(const [index,j] of ids.entries()){
   const g=this.guns[j],type=types[index]
   g.swap={from:g.type,angle:g.yaw,tilt:g.pitch,t:-lag*index/Math.max(1,ids.length-1)}
   this.bay.release(j)
   this.state.fit[j]=type;fit(g,type)
   g.yaw=g.home;g.pitch=.23
  }
  this.emit('refit',{id,type:this.state.fit[id],ids,lag})
 }
 setOrder(size,mode){
  if(!Number.isInteger(size)||size<0||size>2||this.transforming)return false
  const next=this.state.orders.slice()
  next[size]=mode
  if(!validOrders(next)||this.state.orders[size]===mode)return false
  this.retask()
  this.state.orders=next
  for(const g of this.guns)if(g.size===size)g.until=0
  return true
 }
 storePlan(i){
  if(this.transforming||![0,1].includes(i))return false
  this.state.savedPlans=this.state.savedPlans.map((plan,n)=>i===n?snapshot(this.state):plan)
  return true
 }
 applyPlan(plan){
  if(this.transforming||!validPlan(plan))return false
  const s=this.state,ids=differences(s,plan)
  if(!ids.length&&sameOrders(s,plan))return false
  // Validate every socket first. One transaction and one transformation
  // clock cover all the different families in a whole-deck refit.
  this.retask()
  s.beforePlan=snapshot(s)
  s.orders=plan.orders.slice()
  for(const g of this.guns)g.until=0
  if(ids.length)this.refit(ids,ids.map(i=>plan.fit[i]),ids[0])
  return true
 }
 tune(id,all=false){
  if(!Number.isInteger(id)||!this.guns[id]?.built||this.guns[id].deploy)return false
  const s=this.state,type=s.fit[id]
  const ids=(all?socketPeers(id):[id]).filter(j=>this.guns[j].built&&!this.guns[j].deploy&&s.fit[j]===type&&rankAt(s,j)<this.platform.cap)
  const price=ids.reduce((n,j)=>n+tuneCost(s,j),0)
  if(!ids.length||s.coins<price)return false
  s.coins-=price
  for(const j of ids)s.tiers[j*guns.length+type]++
  this.emit('upgrade',id)
  return true
 }
 // This clock also runs while paused, independently of the battle speed.
 workshop(dt){
  const a=this.conversion
  if(a){
   const old=a.t;a.t+=dt
   for(const [when,name] of [[.72,'brace'],[1.87,'unseat'],[2.26,'hydraulic'],[3.35,'seat'],[3.82,'land']]){
    if(old<when&&a.t>=when){
     if(name==='brace')this.forwardSpeed=0
     this.emit(name,a)
    }
   }
   if(a.t>=frameDuration)this.conversion=null
  }
  for(const g of this.guns)if(g.swap){
   const old=g.swap.t;g.swap.t+=dt
   for(const [when,name] of [[.56,'release'],[1.38,'slide'],[2.21,'engage'],[2.53,'lock']]){
    if(old<when&&g.swap.t>=when)this.emit(name,g)
   }
   if(g.swap.t>=swapDuration)g.swap=null
  }
 }

 overdrive(){
  let s=this.state
  if(s.cool>0||this.repair>0)return false
  s.cool=30;s.attack=8
  for(let g of this.guns)g.cd*=.16
  this.salvo=.075
  this.emit('ability');return true
 }
 aim(g){
  let selected=null,best=Infinity
  const q=guns[g.type],flak=q.module===2,any=q.module===3
  for(let e of this.enemies){
   if(e.hp<=0||(e.air&&!flak&&!any)||(!e.air&&[6,7].includes(g.type)))continue
   const x=e.p.x-g.x,z=e.p.z-g.z
   const dist=hypot(x,z,e.p.y-g.y)
   if(dist>q.reach)continue
   if(flak&&!e.air&&dist>(g.type===8?34:41))continue
   const angle=Math.atan2(x,z),arc=Math.abs(diff(angle,g.home))
   if(arc>q.arc)continue
   let score=arc*5.7+Math.abs(diff(angle,g.yaw))*3.8+dist*.15+(e===g.focus?-3:0)+(flak&&e.air?-42:0)
   if(e.kind===4||e.kind===1||e.water||e.kind===10||e.kind===11)score-=q.module===1?6:0
   if((e.kind===5||e.kind===12)&&g.type===2)score-=4
   if(e.air&&g.type===7)score-=Math.min(17,e.p.y*.43)
   if(e.air&&g.type===6)score-=Math.min(11,e.p.y*.32)
   if(e.raid!=null&&e.raid===this.state.raidGroup)score-=flak?38:34
   if(g.size!==0)score=prefer(score,this.state.orders[g.size],g.size,e,dist,this.state.raidGroup)
   if(e.committed>e.hp*1.35)score+=flak?31:14
   if(score<best){best=score;selected=e}
  }
  g.focus=selected
  g.until=this.t+(q.module===2?.16:.34)
 }
 shoot(g){
  if(!g.built||g.deploy)return
  const s=this.state,type=g.type,q=guns[type],k=q.module,e=g.focus
  if(!this.intro&&!this.practice)this.trainingTime[type]=Math.max(1,q.interval+.1)
  const u=vec(sin(g.yaw)*cos(g.pitch),sin(g.pitch),cos(g.yaw)*cos(g.pitch))
  this.longest=Math.max(this.longest,Math.round(hypot(e.p.x,e.p.z)))
  const count=type===4?1:q.bore
  if(!this.intro)this.mountStats[g.id].rounds+=count
  for(let n=0;n<count;n++){
   const lateral=([4,7].includes(type)?(g.volley%2?1:-1):n-(count-1)*.5)*q.spread*g.scale
   const p=vec(g.x+lateral*cos(g.yaw),g.y,g.z-lateral*sin(g.yaw)).addScaledVector(u,q.length*g.scale)
   if(this.deck)deckPoint(p,this.deck)
   const end=q.scatter||q.zone?followPose(vec(),e,g,q,this):e.p.clone()
   if(!q.scatter&&!q.zone)end.y+=e.air?.02:.43
   let dist=end.distanceTo(p)
   const rise=type===7?6.6+Math.min(7.5,dist*.08)+.89*(g.volley%3):type===3?8.3+this.rand()*4.1:0
   const damage=power(s,type,g.id)*(s.attack>0?1.35:1)*(k===2?1/count:1)*(k===2&&!e.air?.53:1)
   const shot={p,start:p.clone(),end,target:e,k,type,age:0,life:Math.max(.085,dist/q.speed),rise,damage,lateral,mount:g.id,cycle:this.cycle,round:g.volley}
   if(q.zone)launchArea(shot,q,this)
   else if(q.scatter)launchLine(shot,g,q,this.scatter)
   // The automatic director gives an unresolved area shot less weight
   // when deciding whether to switch targets. It never deals damage here.
   if(q.zone)shot.reserved=damage*.55
   e.committed+=shot.reserved??damage
   this.shots.push(shot);this.emit('muzzle',shot)
  }
  g.kick=q.recoil
  g.volley++
  let pause=q.interval
  if(q.burst&&g.volley%q.burst!==0)pause=q.gap
  g.cd+=pause*(s.attack>0?.48:1)
 }
 turrets(dt){
  this.salvo-=dt
  if(this.salvo<=0){
   this.cycle++
   const cycleTime=guns[1].interval*(this.state.attack>0?.48:1)
   this.salvo+=cycleTime
   for(let g of this.guns)if(g.built&&!g.deploy&&g.type===1&&!g.swap&&!g.disabled){
    g.delay=this.state.orders[0]===1?g.phase*cycleTime*.5:0
    g.window=.76+g.delay
   }
  }
  for(let g of this.guns){
   if(!g.built||g.deploy||g.swap)continue
   if(g.disabled){
    g.aligned=false;g.focus=null;g.window=0
    g.pitch+=clamp(-.09-g.pitch,-.54*dt,.54*dt)
    continue
   }
   const q=guns[g.type]
   if(g.type===8){
    g.wind+=((g.kick>0||g.aligned?1:0)-g.wind)*clamp(dt*7.6)
    g.spin=(g.spin+dt*g.wind*16.76)%TAU
   }
   g.kick=Math.max(0,g.kick-dt*q.recoil/(g.type===1?.73:g.type===4?.31:g.type===6?.47:.1))
   g.cd=Math.max(-dt,g.cd-dt)
   if(g.type===1){g.delay-=dt;g.window=Math.max(0,(g.window||0)-dt)}
   if(!g.focus||g.focus.hp<=0||g.until<=this.t)this.aim(g)
   const e=g.focus
   let a=g.home,v=q.module===2?.41:.085
   if(e){
    const focus=q.scatter||q.zone?followPose(this.lookPoint,e,g,q,this):e.p
    let x=focus.x-g.x,z=focus.z-g.z
    const d=hypot(x,z)
    a=Math.atan2(x,z)
    v=g.type===3?.79:g.type===7?.98:clamp(Math.atan2(focus.y+(q.scatter||q.zone||e.air?0:.46)-g.y-(this.deck?.ride||0),d)+(g.type===1?.30:g.type===4?.086:0),-.22,1.34)
   }
   const turn=q.turn*Math.PI/180,delta=diff(a,g.yaw)
   const aim=clamp(delta/dt,-turn,turn)
   g.slew+=clamp(aim-g.slew,-turn*dt*9,turn*dt*9)
   const step=g.slew*dt
   if(Math.sign(step)===Math.sign(delta)&&Math.abs(step)>=Math.abs(delta)){g.yaw+=delta;g.slew=0}
   else g.yaw+=step
   const tilt=q.pitch*Math.PI/180*dt
   g.pitch+=clamp(v-g.pitch,-tilt,tilt)
   const ready=g.type===1?g.window>0&&g.delay<=0:g.cd<=0
   const point=isPoint(q)
   g.aligned=!!e&&Math.abs(diff(a,g.yaw))<(point?.025:q.module===2?.21:.137)&&Math.abs(v-g.pitch)<(point?.021:.14)
   if(ready&&g.aligned){
    this.shoot(g)
    if(g.type===1)g.window=0
   }
  }
 }
 damage(target,raw,mount,round){
  if(target.hp<=0)return
  const s=this.state,applied=raw*100/(100+units[target.kind][2])
  if(round&&(round.type===1||round.type===4||round.type===6||round.type===7)){
   round.dealt=(round.dealt||0)+Math.min(target.hp,applied)
   round.affected=(round.affected||0)+1
   if(applied>=target.hp)round.eliminated=(round.eliminated||0)+1
  }
  const stats=this.mountStats[mount]
  if(stats&&!this.intro){
   const effective=Math.min(target.hp,applied)
   stats.damage+=effective
   if(!this.practice){
    const row=running(s),size=hardpoints[mount].size
    row.damage[size]+=effective
    if(applied>=target.hp){
     row.kills[size]++
     if(target.kind===4||isGiant(target.kind))row.giants++
    }
   }
   if(applied>=target.hp)stats.kills++
  }
  registerHit(target,round,applied)
  target.hp-=applied
  target.hit=.081
  if(target.hp>0)return
  s.kills++;this.gain(Math.round(units[target.kind][5]*(1+.08*(s.wave-1))))
  if(!this.intro&&s.raidGroup>=0&&target.raid===s.raidGroup&&--s.raidLeft===0){
   const bonus=raidBonus(s,s.raidGroup)
   s.cleared++;s.raidGroup=-1
   this.gain(bonus);if(!this.practice)running(s).raids++
   this.emit('raidClear',bonus)
  }
  this.emit('death',target)
 }
 moveShots(dt,move,animated=false){
  tickFields(this,dt)
  const list=this.shots,s=this.state
  this.contacts.sync(this.enemies,animated)
  let round
  const hurt=(e,amount)=>this.damage(e,amount,round.mount,round)
  for(let i=list.length-1;i>=0;i--){
   let b=list[i];b.age+=dt;round=b
   b.start.z-=move;b.end.z-=move
   let k=b.k,t=clamp(b.age/b.life),e=b.target
   if(b.attack){
    if(advanceAttack(this,b)){list[i]=list[list.length-1];list.pop()}
    continue
   }
   if(b.straight){
    const finished=this.contacts.advance(b,dt,move)
    // An empty crossing frees the original target immediately. The same
    // shot can hit a later craft, but cannot release its reservation twice.
    if(!b.released&&(finished||b.passed)){
     e.committed=Math.max(0,e.committed-b.damage)
     b.released=true
    }
    if(!finished)continue
    list[i]=list[list.length-1];list.pop()
    const result=this.contacts.resolve(b,guns[b.type].splash,hurt)
    this.noteResult(b,result)
    if(b.burst&&(!b.antiAir||result!=='miss'))this.emit('flak',b)
    else if(b.direct)this.emit('impact',b,.38)
    continue
   }
   const guided=k===3||b.type===7
   if(guided&&e&&e.hp>0){
    b.end.copy(e.p);b.end.y+=e.air?0:.42
    b.end.x+=b.lateral*.69
   }
   if(guided)b.previous=b.p.clone()
   b.p.lerpVectors(b.start,b.end,t);b.p.y+=4*b.rise*t*(1-t)
   if(b.type===7){
    const sweep=sin(Math.PI*t)*b.lateral*7.6
    b.p.x+=sweep;b.p.z+=sweep*.64
   }
   if(guided)this.emit('plume',b)
   if(t<1)continue
   list[i]=list[list.length-1];list.pop()
   if(k===4){
    b.hull=b.radius?hullImpact(b,this):Number(this.rand()<=frames[s.chassis][4])
    if(b.hull){
     const loss=b.damage*b.hull*(1-armor(s))
     s.hp-=loss;this.bay.impact(b,loss)
    }
    if(b.hull||b.radius)this.emit('impact',b,.5)
    continue
   }
   if(e)e.committed=Math.max(0,e.committed-(b.reserved??b.damage))
   const radius=guns[b.type].splash
   if(k===1&&s.map<2&&b.p.y<.5)b.p.y=surfaceY(b.p,this)
   if(k===1)this.noteResult(b,this.contacts.groundBurst(b,dt,radius,hurt))
   if(guided)for(const target of this.enemies){
    if(target.hp<=0||b.type===7&&!target.air)continue
    const scale=blastScale(b.p.distanceTo(target.p),radius,target===e?.65:0)
    if(scale)this.damage(target,b.damage*scale,b.mount,b)
   }
   if(k===1||k===3){
    this.emit('impact',b,b.type===1?2.16:b.type===4?1.1:1.55)
    const p=b.p
    const structures=this.practice?[]:this.nearbyRoofs?.(p.x,p.z+this.distance)??this.props
    for(const prop of structures){
     let dist=hypot(prop.x-p.x,prop.z-this.distance-p.z)
     if(prop.hp>0&&dist<radius+prop.w*.48&&p.y<prop.h+prop.y+2){
      prop.hp-=b.damage*(k===1?blastScale(Math.max(0,dist-prop.w*.48),radius):1)
      if(prop.hp<=0)collapse(this,prop)
     }
    }
   }else if(b.type===7){this.emit('detonate',b)}
  }
  this.enemies=this.enemies.filter(e=>e.hp>0)
 }
 advance(dt,mechanical=true){
  if(dt<=0)return
  if(mechanical)this.workshop(dt)
  const s=this.state,previous=s.elapsed,killsBefore=s.kills
  if(this.repair>0){
   this.repair-=dt
   if(this.repair<=0){
    s.hp=health(s);s.elapsed=0;s.integrity.fill(1);s.outages=[];this.reset();this.emit('return')
   }
   return
  }
  if(!this.practice&&!this.intro)running(s)
  this.t+=dt;s.elapsed+=dt
  const cleared=s.elapsed>=WAVE
  this.assemble(dt)
  if(s.autoLevel&&(this.upgradeTimer-=dt)<=0){
   this.upgradeTimer=5
   spend(this,batchQuote(s,1))
  }
  if(s.auto)s.time=(s.time+dt*2.35)%1440
  s.attack=Math.max(0,s.attack-dt);s.cool=Math.max(0,s.cool-dt)
  if(!this.intro&&!this.showcase)this.formationClock(previous)
  const before=this.distance
  this.rough+=(chop(weatherOf(s,this.t))-this.rough)*(1-Math.exp(-dt*.43))
  const move=march(this,dt)
  this.distance+=move
  this.deck=s.chassis===2||this.conversion||Math.abs(this.surge)>.001?drivePose(this):null
  footfalls(this,before)
  if(s.elapsed>=WAVE){
   this.gain(waveBonus(s.wave))
   archiveWave(this,true,health(s));s.elapsed-=WAVE
   s.hp=Math.min(health(s),s.hp+health(s)*.125)
   s.wave++;s.record=Math.max(s.wave,s.record)
   // Hand off the field without rewinding the terrain, economy, or clock.
   const outgoing=this.shots
   this.enemies=[];this.shots=[];this.next=.35;this.salvo=.96
   for(const g of this.guns){g.focus=null;g.aligned=false;g.window=0}
   this.clearReport()
   enterWave(this)
   this.emit('wave',s.wave,outgoing)
  }
  heavyArrivals(this)
  this.next-=dt
  if(this.next<0){
   this.next=.30+Math.max(0,.15-s.wave*.008)
   reinforcements(this)
  }
  if(s.map===1)convoy(this,dt)
  this.cells.clear()
  for(const e of this.enemies){
   const key=Math.floor(e.p.x/3)*4096+Math.floor(e.p.z/3)
   const list=this.cells.get(key);if(list)list.push(e);else this.cells.set(key,[e])
  }
  for(const e of this.enemies){
   const last=e.lastPose??=vec(),motion=e.motion??=vec()
   last.copy(e.p);last.z-=move
   moveEnemy(this,e,dt,move)
   motion.subVectors(e.p,last).multiplyScalar(1/dt)
  }
  this.wakes?.tick(this)
  if(!this.showcase||this.strait||this.showcase.fleet&&s.elapsed>=2.6)this.turrets(dt)
  const beforeHits=s.hp
  this.moveShots(dt,move,true)
  if(!this.intro&&!this.practice)running(s).loss+=Math.max(0,beforeHits-Math.max(0,s.hp))
  this.bay.step(dt)
  if(!this.intro&&!this.practice&&!this.showcase){
   this.train(dt)
   this.grow(dt+(s.kills-killsBefore)+(cleared?clearXP:0))
  }
  const beforeHealing=s.hp
  s.hp=clamp(s.hp+regen(s)*dt,0,health(s))
  if(!this.intro)this.bay.totals.healed+=Math.max(0,s.hp-Math.max(0,beforeHealing))
  if(s.hp<=0){
   archiveWave(this,false,health(s))
   s.wave=Math.max(1,s.wave-2);s.fallen++;s.attack=0;s.raidGroup=-1;s.raidLeft=0;this.repair=4.5
   this.emit('fallen')
  }
 }
}

// A second battle, with equalized levels, shares only a copy of the player's
// loadout. Practice kills, time and rewards never touch the campaign.
export function airDrill(sim,emit,polar=false){
 const s=sim.state
 const g=new Simulation({...s,...fullDeck(),integrity:newHealth(),outages:[],levels:s.levels.map(()=>3),fit:s.fit.slice(),tiers:s.tiers.slice(),
  record:8,wave:8,elapsed:0,hp:10000,raidGroup:-1,raidLeft:0,cool:0,attack:0,
  autoLevel:false,autoBurst:true,kills:0,cleared:0,auto:false,tally:null,history:[],
  ...(polar?{...snapshot(presets[2]),map:2,time:0,weather:0}:null)},emit)
 // The sky exercise can read the original skyline, never damage it.
 g.polar=polar
 g.nearbyRoofs=polar?()=>[]:sim.nearbyRoofs||(()=>sim.props)
 g.practice=true;g.distance=sim.distance
 g.plan.capacity=56;g.t=sim.t;g.plan.nextGiant=g.t+17
 alignArrivals(g)
 return g
}
