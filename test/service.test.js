import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Simulation,airDrill} from '../src/simulation.js'
import {defaultState,validateSave,archiveOf,readArchive,regen,health,armor} from '../src/rules.js'
import {RepairBay,serviceCaps,serviceCost,serviceQuote,cruiseSpeed,condition,stopped,fleetSize,output,maxHP,reboot,slot} from '../src/service.js'
import {hardpoints,socketSet} from '../src/batteries.js'
import {repairCraft,serviceView} from '../src/repairCraft.js'
import {Engine} from '../src/engine.js'
import {showcase} from '../src/showcase.js'
import {attackOf} from '../src/enemyAttacks.js'
import {vec} from '../src/mesh.js'

function isolated(s=defaultState(),emit=()=>{}){
 const g=new Simulation(s,emit)
 g.enemies=[];g.next=999;g.formationClock=()=>{}
 return g
}
const tick=(g,n)=>{for(let i=0;i<Math.round(40*n);i++)g.advance(.025)}
const close=(v,w)=>assert.ok(Math.abs(v-w)<1e-6,v+' != '+w)
test('All installed modules and each interchangeable spare retain independent wear and permanent ranks',()=>{
 const s=defaultState(),g=isolated(s)
 assert.equal(g.guns.length,72)
 for(let i=0;i<72;i++){
  const a=g.guns[i]
  g.bay.hurt(i,a.hp*(i+1)/100)
  close(a.hp/a.maxHp,1-(i+1)/100)
 }
 const prev=g.guns[1].type
 g.bay.hurt(1,1e3)
 assert.ok(g.guns[1].disabled)
 assert.ok(!g.guns[2].disabled)
 const next=socketSet(1)[1]
 assert.ok(g.equip(1,next));g.workshop(4)
 assert.equal(g.guns[1].hp,maxHP(s,1,next))
 assert.ok(!g.guns[1].disabled)
 g.bay.hurt(1,g.guns[1].hp*.47)
 const percent=condition(s,1),hp=g.guns[1].hp
 assert.ok(g.tune(1))
 assert.ok(g.guns[1].hp>hp);close(condition(s,1),percent)
 assert.ok(g.equip(1,prev));g.workshop(4)
 assert.ok(g.guns[1].disabled);assert.equal(g.guns[1].hp,0)
 const copy=readArchive(archiveOf(s))
 assert.ok(stopped(copy,1,prev));close(condition(copy,1,next),percent)
 assert.notEqual(copy.integrity,s.integrity)
})
test('Legacy saves get healthy equipment and mixer defaults. Invalid HP, inconsistent locks and invalid levels are rejected',()=>{
 const s=defaultState()
 for(const k of ['regenLevel','droneLevel','outages','integrity','musicVolume','fxVolume'])delete s[k]
 const ok=validateSave(s)
 assert.deepEqual(ok,defaultState())
 const bad=[...ok.integrity]
 bad[0]=0
 for(const change of [{integrity:[]},{integrity:bad},{integrity:ok.integrity.map((x,i)=>i===1?1.1:x)},
  {integrity:ok.integrity.map((x,i)=>i===1?NaN:x)},{outages:[23]},{outages:[999]},
  {droneLevel:3.1},{droneLevel:0},{droneLevel:41},{regenLevel:41},{fxVolume:-1},{musicVolume:110}]){
  assert.throws(()=>validateSave({...ok,...change}))
 }
 const full=defaultState()
 for(const [i] of hardpoints.entries())for(const k of socketSet(i)){
  const j=slot(i,k)
  full.outages.push(j);full.integrity[j]=.1234567891234567
 }
 assert.deepEqual(readArchive(archiveOf(full)).outages,full.outages)
})
test('Direct hits take out only the impacted slot, area wear is shared and misses cause none',()=>{
 const g=isolated(),s=g.state
 const hit=(id,dmg,radius=0,evaded=false)=>{
  const a=g.guns[id],end=vec(a.x,a.y,a.z),p=end.clone()
  if(evaded&&radius)end.x=50
  const shot={p,start:p.clone(),end,k:4,from:'正面',age:0,life:.2,radius,attack:attackOf(0,0),damage:dmg,evaded}
  g.shots.push(shot);g.moveShots(.3,0)
 }
 hit(1,10,0,true);hit(1,10,3,true);assert.equal(g.bay.totals.lost,0)
 hit(1,13)
 close(g.bay.totals.lost,13*(1-armor(s))*.74)
 assert.equal(s.fit.filter((_,i)=>condition(s,i)<1).length,1)
 hit(1,300)
 assert.ok(g.guns[1].disabled&&g.guns[1].hp===0)
 assert.equal(g.bay.totals.down,1)
 const before=g.bay.totals.lost
 hit(0,13,4.2)
 close(g.bay.totals.lost-before,13*(1-armor(s))*.74)
 assert.ok(g.guns.filter(m=>m.hp<m.maxHp).length>=3)
})
test('A disabled module ceases tracking even in overdrive and resumes on reaching one quarter health',()=>{
 const g=new Simulation(defaultState()),a=g.guns[0],b=g.guns[9]
 g.bay.hurt(0,9999);g.overdrive()
 const fire=n=>{for(let i=0;i<40*n;i++){g.t+=.025;g.turrets(.025)}}
 fire(5)
 assert.equal(a.volley,0);assert.ok(b.volley>0)
 assert.equal(a.focus,null);assert.ok(!a.aligned)
 g.bay.fix(0,a.maxHp*reboot-.03);fire(1);assert.equal(a.volley,0);assert.ok(a.disabled)
 g.bay.fix(0,.04);assert.ok(!a.disabled)
 fire(5);assert.ok(a.volley>0)
 assert.equal(g.bay.totals.back,1)
})
test('Drones travel first, have exclusive jobs, preempt for player orders, repair back to full and never charge for repairs',()=>{
 const log=[],g=isolated(defaultState(),(name,a)=>log.push([name,a?.id])),s=g.state
 assert.equal(g.bay.drones.length,2)
 for(let i=0;i<3;i++)g.bay.hurt(i,g.guns[i].hp*(i===0?1:.6-i*.1))
 const money=s.coins
 tick(g,.15)
 assert.equal(g.guns[0].hp,0)
 assert.ok(g.bay.drones.every(d=>!d.work))
 assert.deepEqual(g.bay.drones.map(d=>d.id).sort(),[0,1])
 assert.equal(g.bay.select(2),true);tick(g,.025)
 assert.deepEqual(g.bay.drones.map(d=>d.id).sort(),[0,2])
 tick(g,21)
 assert.equal(g.bay.totals.back,1)
 assert.equal(g.bay.priority,-1)
 assert.ok(log.some(([n])=>n==='weld'))
 assert.ok(g.bay.drones.every(d=>d.id===-1))
 assert.ok(g.guns.every(a=>a.hp===a.maxHp))
 assert.equal(s.coins,money)
})
test('Upgrades use exact costs and increase hull regen, drone output and fleet size with caps',()=>{
 const s=defaultState(),g=isolated(s)
 const base=regen(s);s.hp=1000
 for(const key of ['regenLevel','droneLevel']){
  s.coins=serviceCost(s,key)-1;assert.equal(g.bay.upgrade(key),false)
  s.coins++;assert.equal(g.bay.upgrade(key),true);assert.equal(s.coins,0)
 }
 assert.ok(regen(s)>base);assert.equal(output(s),17)
 tick(g,1);close(s.hp,1000+regen(s));close(g.bay.totals.healed,regen(s))
 s.coins=1e8
 for(const key of Object.keys(serviceCaps)){
  while(s[key]<serviceCaps[key]){
   assert.ok(g.bay.upgrade(key))
   assert.equal(g.bay.drones.length,fleetSize(s))
  }
  assert.equal(g.bay.upgrade(key),false)
 }
 assert.equal(fleetSize(s),8)
 assert.equal(g.bay.upgrade('__proto__'),false)
 assert.ok(new RepairBay(g).drones.length===8)
})
test('Rehearsals, map transfer, battle reset, destruction and restoration treat campaign wear correctly',()=>{
 const s=defaultState(),g=isolated(s)
 g.bay.hurt(0,999);g.bay.hurt(1,48)
 const before=JSON.stringify(s)
 for(const copy of [airDrill(g),showcase(g,0,1)]){
  assert.notEqual(copy.state.integrity,s.integrity)
  assert.equal(copy.guns[0].disabled,false)
  tick(copy,4)
  assert.equal(JSON.stringify(s),before)
 }
 s.map=3;g.reset();assert.equal(g.guns[0].hp,0)
 s.hp=-100;g.advance(.025);assert.ok(g.repair>0)
 tick(g,4.6);assert.equal(s.hp,health(s));assert.ok(s.integrity.every(f=>f===1));assert.deepEqual(s.outages,[])
})
test('Drone models rotate, stay finite over a moving deck, and render two welds per active assignment',()=>{
 const s=defaultState();s.chassis=2;s.droneLevel=17
 const g=isolated(s)
 const scene=new T.Scene(),v=repairCraft(scene,new T.MeshBasicMaterial())
 const shell={sim:g,look:{},home:Engine.prototype.home}
 for(let i=0;i<6;i++)g.bay.hurt(i,1e4)
 Engine.prototype.droneView.call(shell,1)
 assert.ok(shell.look.service)
 let welds=0
 for(let n=0;n<100;n++){
  g.advance(.025);v.step(g)
  const [bodies,fans,torches,chips]=v.layers
  assert.equal(bodies.count,6);assert.equal(fans.count,24)
  const jobs=g.bay.drones.filter(d=>d.work).length
  assert.equal(torches.count,2*jobs);assert.equal(chips.count,10*jobs)
  welds=Math.max(jobs,welds)
  for(const layer of v.layers)assert.ok(layer.instanceMatrix.array.every(Number.isFinite))
  const pose=serviceView(shell.look,g,n%2?.46:1.75,1)
  assert.ok(Object.values(pose).every(Number.isFinite))
 }
 assert.ok(welds>2)
 Engine.prototype.droneView.call(shell);assert.ok(!shell.look.service)
})

test('A 25th-level hangar can advance to 40 in exact atomic batches, including old and new save ranks',()=>{
 const s=defaultState()
 s.droneLevel=25
 const g=isolated(s),bay=g.bay
 assert.equal(bay.drones.length,6)
 for(const n of [0,-5,1.3,NaN,Infinity,'5',16])assert.equal(bay.upgrade('droneLevel',n),false)
 for(const lv of [25,30,35]){
  const price=serviceQuote(s,'droneLevel',5)
  assert.equal(price,Array.from({length:5},(_,i)=>serviceCost({droneLevel:lv+i},'droneLevel')).reduce((a,b)=>a+b))
  s.coins=price-1
  assert.equal(bay.upgrade('droneLevel',5),false)
  assert.equal(s.coins,price-1);assert.equal(s.droneLevel,lv)
  s.coins++
  assert.ok(bay.upgrade('droneLevel',5))
  assert.equal(s.coins,0);assert.equal(s.droneLevel,lv+5)
  assert.equal(bay.drones.length,lv===25?7:8)
 }
 const restored=readArchive(archiveOf(s))
 assert.equal(restored.droneLevel,40)
 assert.equal(output(restored),131)
 assert.equal(cruiseSpeed(restored),22.75)
 assert.equal(new Set(bay.drones.map(d=>d.home.toArray().join())).size,8)
 assert.equal(serviceQuote(restored,'droneLevel',1),null)
})
test('Repair flight improves with ranks and eight craft can weld eight damaged sockets simultaneously',()=>{
 const trip=droneLevel=>{
  const g=isolated({...defaultState(),droneLevel})
  g.bay.hurt(3,2000);g.bay.step(.001)
  return g.bay.drones.find(d=>d.id===3).travel
 }
 assert.ok(trip(4)<trip(1))
 const s=defaultState()
 s.levels.fill(60);s.droneLevel=40
 const g=isolated(s),renderer=repairCraft(new T.Scene(),new T.MeshBasicMaterial())
 for(let i=0;i<8;i++)g.bay.hurt(i,1e6)
 tick(g,1.6);renderer.step(g)
 const [bodies,fans,welds,chips]=renderer.layers
 assert.deepEqual([bodies.count,fans.count,welds.count,chips.count],[8,32,16,80])
 for(const obj of renderer.layers)assert.ok(obj.count<=obj.instanceMatrix.count&&obj.instanceMatrix.array.every(Number.isFinite))
 const previous=g.bay.totals.restored
 tick(g,.1);close(g.bay.totals.restored-previous,104.8)
 assert.equal(new Set(g.bay.drones.map(d=>d.id)).size,8)
 const before=JSON.stringify(s)
 assert.equal(g.bay.upgrade('droneLevel'),false)
 assert.equal(JSON.stringify(s),before)
})
