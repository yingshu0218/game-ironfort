import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {batteries,hardpoints,decks,socketSet,socketPeers,rankAt,tierPrice} from '../src/batteries.js'
import {deckReport,presets,snapshot,samePlan,differences,validPlan,planName} from '../src/deckPlans.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {archiveOf,readArchive,defaultState,validateSave,restore,save} from '../src/rules.js'
import {slot,condition,stopped} from '../src/service.js'
import {fortress} from '../src/fortress.js'
import {spawn} from '../src/invasion.js'
import {vec} from '../src/mesh.js'

function legacy(){
 const s=defaultState()
 for(const k of ['orders','savedPlans','beforePlan'])delete s[k]
 s.fit.length=58;s.tiers.length=s.integrity.length=58*9
 s.fit[40]=s.fit[41]=1
 return s
}
test('Only four wells can take a main turret, and every selectable item fits a single family and chassis tier',()=>{
 assert.deepEqual(decks.map(a=>a.length),[4,32,36])
 assert.deepEqual(decks[0],[0,9,20,29])
 assert.equal(new Set(hardpoints.map(p=>[p.x,p.z].join(' '))).size,72)
 for(const [id,p] of hardpoints.entries()){
  assert.equal(socketSet(id).includes(1),decks[0].includes(id))
  assert.ok(socketSet(id).includes(p.type))
  for(const other of socketPeers(id)){
   assert.equal(hardpoints[other].size,p.size)
   assert.deepEqual(socketSet(id),socketSet(other))
  }
  assert.ok(Math.abs(p.x)*5.29+4.8<50&&Math.abs(p.z)*4.99+3<50)
 }
 for(const p of presets){
  assert.ok(validPlan(p))
  assert.equal(p.fit.filter(v=>v===1).length,4)
 }
})

test('A 58-well save transfers both centreline items, spare wear, rank refunds and repair locks exactly once',()=>{
 const old=legacy()
 old.wave=old.record=19;old.droneLevel=6
 old.fit[41]=7;old.tiers[slot(41,7)]=9;old.integrity[slot(41,7)]=.64
 old.fit[44]=5;old.tiers[slot(44,5)]=3
 old.tiers[slot(40,1)]=6;old.tiers[slot(41,1)]=8
 old.integrity[slot(40,1)]=.49;old.integrity[slot(41,1)]=.17
 old.outages=[slot(41,1)]
 const before=JSON.stringify(old),s=readArchive(JSON.stringify({game:'Iron-Bastion',format:1,progress:old}))
 assert.equal(JSON.stringify(old),before)
 assert.equal(s.fit[40],4);assert.equal(s.fit[41],7)
 assert.deepEqual([rankAt(s,40),rankAt(s,41),rankAt(s,41,4),rankAt(s,44)],[6,9,8,3])
 assert.equal(condition(s,40),.49);assert.equal(condition(s,41),.64)
 assert.equal(condition(s,41,4),.17);assert.ok(stopped(s,41,4)&&!stopped(s,41))
 assert.deepEqual(s.outages,[slot(41,4)])
 let credit=0
 for(const rank of [6,8])for(let n=0;n<rank;n++)credit+=tierPrice(1,n)-tierPrice(4,n)
 assert.equal(s.coins,old.coins+credit)
 assert.equal(s.wave,19);assert.equal(s.droneLevel,6)
 assert.equal(validateSave(s).coins,s.coins)
 for(let id=58;id<72;id++){
  assert.equal(s.fit[id],hardpoints[id].type)
  assert.equal(rankAt(s,id),0);assert.equal(condition(s,id),1)
 }
 const store=new Map([['ironbastion-v2',before]])
 globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
 try{
  const loaded=restore()
  assert.deepEqual(loaded,s);assert.ok(save(loaded))
  assert.equal(restore().coins,s.coins)
 }finally{delete globalThis.localStorage}
 delete old.outages;delete old.integrity
 assert.equal(condition(validateSave(old),40),1)
 old.fit[40]=0
 assert.throws(()=>validateSave(old))
})

test('The two cadence choices preserve twelve shots each cycle, including during overdrive',()=>{
 for(const mode of [0,1])for(const hot of [false,true]){
  const log=[],g=new Simulation(defaultState(),(name,b)=>{
   if(name==='muzzle'&&b.type===1)log.push({t:g.t,mount:b.mount,cycle:b.cycle})
  })
  g.setOrder(0,mode)
  const towers=g.guns.filter(m=>m.type===1)
  g.guns=towers;g.salvo=.01
  g.enemies=towers.map(m=>({p:vec(m.x+60*Math.sin(m.home),m.y,m.z+60*Math.cos(m.home)),
   kind:0,air:false,committed:0,hp:1e10}))
  for(const m of towers)Object.assign(m,{pitch:.3,cd:0})
  if(hot)g.overdrive()
  const dt=.005,period=batteries[1].interval*(hot?.48:1)
  for(let n=0;n<period*2.85/dt;n++){g.t+=dt;g.turrets(dt)}
  for(const cycle of [1,2,3]){
   const shots=log.filter(a=>a.cycle===cycle)
   assert.equal(shots.length,12)
   const delay=shots.at(-1).t-shots[0].t
   assert.ok(Math.abs(delay-mode*.5*period)<dt*2)
   for(const g of towers)assert.equal(shots.filter(a=>a.mount===g.id).length,3)
   if(mode)assert.equal(new Set(shots.slice(0,6).map(a=>a.mount)).size,2)
  }
 }
})

test('Automatic orders change actual choices, respect compatibility and fall back after the preferred contact is gone',()=>{
 const g=new Simulation(defaultState())
 const m=g.guns[40]
 g.enemies=[]
 const add=(d,kind)=>spawn(g,0,m.z+d,kind)
 const near=add(28,0),giant=add(94,21),raid=add(82,6)
 g.setOrder(1,1);g.aim(m);assert.equal(m.focus,giant)
 giant.hp=0;g.aim(m);assert.equal(m.focus,near)
 g.state.raidGroup=0;raid.raid=0
 g.setOrder(1,2);g.aim(m);assert.equal(m.focus,raid)
 raid.p.z=500;g.aim(m);assert.equal(m.focus,near)
 const a=g.guns.find(m=>m.type===0)
 g.enemies=[]
 const target=(kind,d)=>{
  const e=spawn(g,0,45,kind)
  e.p.set(a.x+Math.sin(a.home)*d,a.y,a.z+Math.cos(a.home)*d)
  return e
 }
 const next=target(0,20),injured=target(6,42),air=target(2,9)
 injured.hp*=.15;air.hp=1
 g.setOrder(2,2);g.aim(a);assert.equal(a.focus,injured)
 g.setOrder(2,1);g.aim(a);assert.equal(a.focus,next)
 assert.ok(!g.setOrder(0,2)&&!g.setOrder(3,0))
})

test('A preview is read only. A complete swap is atomic, leaves unchanged mounts working and can be reverted',()=>{
 const s=defaultState(),events=[]
 const g=new Simulation(s,(name,b)=>{if(name==='refit')events.push(b)})
 const id=40
 g.tune(id);g.bay.hurt(id,1e4)
 assert.ok(stopped(s,id))
 const orig=snapshot(s),coins=s.coins,wear=s.integrity.slice(),ranks=s.tiers.slice()
 const wrong=snapshot(presets[2]);wrong.fit[71]=1
 assert.equal(g.applyPlan(wrong),false);assert.equal(events.length,0);assert.ok(samePlan(s,orig))
 assert.ok(g.storePlan(0));assert.equal(planName(s),'均衡巡航')
 const ids=differences(s,presets[2])
 assert.equal(ids.length,28)
 assert.ok(g.applyPlan(presets[2]));assert.equal(events.length,1)
 assert.deepEqual(events[0].ids,ids);assert.deepEqual(s.beforePlan,orig)
 assert.ok(!stopped(s,id));assert.ok(g.guns[0].swap===null)
 assert.ok(!g.applyPlan(presets[1])&&!g.storePlan(0))
 assert.ok(!g.setOrder(1,1))
 assert.deepEqual(g.guns.filter(m=>m.swap).map(m=>m.id),ids)
 g.workshop(4);assert.ok(!g.transforming)
 assert.ok(g.storePlan(1))
 const copy=readArchive(archiveOf(s))
 assert.deepEqual(copy.savedPlans,[orig,snapshot(presets[2])])
 assert.deepEqual(copy.beforePlan,orig)
 assert.equal(g.applyPlan(s.beforePlan),true);g.workshop(4)
 assert.ok(samePlan(s,orig));assert.equal(s.coins,coins);assert.ok(stopped(s,id))
 assert.deepEqual(s.integrity,wear);assert.deepEqual(s.tiers,ranks)
 assert.ok(!g.applyPlan(orig))
 g.setOrder(2,2);assert.ok(g.applyPlan(orig))
 assert.equal(events.length,2)
})

test('Saved combinations preserve active and spare items and reject malformed preview data',()=>{
 const s=defaultState(),g=new Simulation(s)
 g.storePlan(0);g.applyPlan(presets[1]);g.workshop(5);g.storePlan(1)
 for(const data of [{savedPlans:[]},{orders:[0,1,1,1]},{orders:[1.2,0,0]},
  {beforePlan:{...s.beforePlan,orders:[1,1,3]}},{savedPlans:[null,{orders:[0,0,0],fit:[]}]},
  {savedPlans:[null,{orders:[0,0,0],fit:s.fit.map((t,i)=>i===40?1:t)}]}]){
  assert.throws(()=>validateSave({...s,...data}))
 }
 for(const i of hardpoints.keys())for(const k of socketSet(i)){
  s.outages.push(slot(i,k));s.integrity[slot(i,k)]=.12468947433660985
 }
 const json=archiveOf(s)
 assert.ok(json.length<16000);assert.deepEqual(readArchive(json).savedPlans,s.savedPlans)
})

test('Live output is attributed to the firing slot, caps overkill and clears with a new wave',()=>{
 const g=new Simulation(defaultState()),a=g.enemies[0],hp=a.hp
 g.damage(a,1e8,40);g.damage(a,1e8,41)
 assert.equal(deckReport(g)[1].damage,hp);assert.equal(deckReport(g)[1].kills,1)
 for(let j=0;j<320;j++)g.advance(.025)
 const sum=deckReport(g)
 assert.ok(sum.every(t=>t.damage>0&&t.rounds>0))
 assert.equal(sum.reduce((a,t)=>a+t.kills,0),g.state.kills)
 g.state.elapsed=59.99;g.advance(.025)
 assert.ok(deckReport(g).every(t=>!t.kills&&!t.damage))
})

test('All 72 meshes and every mixed swap work with all three chassis, and practice never changes the active build',()=>{
 for(let chassis=0;chassis<3;chassis++){
  const scene=new T.Scene(),s={...defaultState(),chassis},g=new Simulation(s)
  const city=fortress(scene,new T.MeshBasicMaterial(),chassis)
  for(const p of [presets[1],presets[2],presets[0]]){
   assert.ok(g.applyPlan(p))
   for(let n=0;n<20;n++){
    g.workshop(.21);city.step(g)
    scene.traverseVisible(o=>{
     if(!o.isInstancedMesh)return
     assert.ok(o.count<=o.instanceMatrix.count)
     assert.ok(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite))
    })
   }
   assert.equal(g.transforming,false)
   assert.ok(samePlan(s,p))
  }
  const prev=snapshot(s),practice=airDrill(g)
  practice.setOrder(1,1);practice.applyPlan(presets[2]);practice.workshop(5)
  assert.ok(practice.storePlan(0));assert.equal(s.savedPlans[0],null)
  assert.ok(samePlan(s,prev))
 }
})
