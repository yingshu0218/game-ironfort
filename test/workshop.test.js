import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {Engine} from '../src/engine.js'
import {Simulation,frameDuration,swapDuration} from '../src/simulation.js'
import {defaultState,validateSave,readArchive,archiveOf,power,health} from '../src/rules.js'
import {batteries,hardpoints,socketPeers,socketSet,rankAt,maxTier,tuneCost} from '../src/batteries.js'
import {fortress,turretGeometry} from '../src/fortress.js'
import {Effects} from '../src/effects.js'
import {framePose,padPose} from '../src/motion.js'
import {cues} from '../src/cues.js'
const tick=(g,n)=>{for(let i=0;i<Math.round(40*n);i++)g.advance(.025)}
const noop=()=>{}

test('Older campaigns inherit the new positions, new archives reject invalid sockets and ranks',()=>{
 const x=defaultState()
 for(const key of ['fit','tiers','volume','nightMix','closeups'])delete x[key]
 const s=validateSave(x)
 assert.deepEqual(s,defaultState())
 for(const id of s.fit.keys()){
  assert.ok(socketSet(id).includes(s.fit[id]))
  assert.ok(socketSet(id).length>1)
 }
 for(const change of [{fit:s.fit.slice(1)},{fit:[7,...s.fit.slice(1),5]},{fit:[0,...s.fit.slice(1)]},{tiers:s.tiers.map((x,j)=>j?x:11)},{volume:-1},{volume:110},{nightMix:'no'}]){
  assert.throws(()=>validateSave({...s,...change}))
 }
})

test('Upgrades stay with their own weapon and position, affect actual hits, and survive export',()=>{
 const s=defaultState(),g=new Simulation(s),id=56,peer=socketPeers(id)[0]
 const original=power(s,8,id),wallet=s.coins
 assert.equal(g.tune(id),true)
 assert.equal(wallet-s.coins,tuneCost(defaultState(),id))
 assert.equal(rankAt(s,id),1)
 assert.equal(rankAt(s,peer),0)
 assert.equal(power(s,8,peer),original)
 const stronger=power(s,8,id)
 assert.ok(stronger>original)
 const e=g.enemies.find(a=>a.air)
 const gun=g.guns[id]
 gun.focus=e;g.shoot(gun)
 assert.equal(g.shots[0].damage,stronger)
 assert.equal(g.equip(id,1),false)
 assert.equal(g.equip(id,5),true)
 assert.equal(rankAt(s,id),0)
 assert.equal(g.equip(id,8),false)
 g.workshop(swapDuration+.01)
 g.tune(id);g.tune(id)
 assert.equal(g.equip(id,8),true)
 assert.equal(rankAt(s,id),1)
 const restored=readArchive(archiveOf(s)),newGame=new Simulation(restored)
 assert.equal(newGame.guns[id].type,8)
 assert.equal(rankAt(restored,id,5),2)
 assert.equal(power(restored,8,id),stronger)
 assert.equal(newGame.guns[id].swap,null)
})

test('All-group costs are atomic and same-class refits leave neighboring platforms in place',()=>{
 const s=defaultState(),g=new Simulation(s),id=44,group=socketPeers(id)
 assert.ok(g.equip(id,5,true));g.workshop(4)
 assert.equal(group.length,8)
 assert.deepEqual(s.fit.map((t,i)=>t!==hardpoints[i].type?i:null).filter(n=>n!==null),group)
 const price=group.reduce((n,j)=>n+tuneCost(s,j),0)
 s.coins=price-1
 assert.equal(g.tune(id,true),false)
 assert.equal(s.coins,price-1)
 assert.ok(group.every(i=>rankAt(s,i)===0))
 s.coins++
 assert.equal(g.tune(id,true),true)
 assert.equal(s.coins,0)
 s.coins=1e9
 for(let i=1;i<maxTier;i++)assert.equal(g.tune(id,true),true)
 assert.equal(g.tune(id,true),false)
 assert.ok(group.every(i=>rankAt(s,i)===maxTier))
})

test('Weapon swap closes the hatch and mutes that socket only until a timed lock',()=>{
 const ev=[],g=new Simulation(defaultState(),(name,b)=>ev.push([name,b?.mount]))
 const id=56
 tick(g,4);ev.length=0
 g.equip(id,5)
 tick(g,2.7)
 assert.ok(g.guns[id].swap)
 assert.ok(!ev.some(([name,i])=>name==='muzzle'&&i===id))
 assert.ok(ev.some(([name,i])=>name==='muzzle'&&i!==id))
 assert.deepEqual(ev.map(([n])=>n).filter(n=>['release','slide','engage','lock'].includes(n)),['release','slide','engage','lock'])
 assert.ok(padPose(1.42).covers===1&&padPose(1.42).fold===1)
 assert.equal(padPose(swapDuration).curl,0)
 tick(g,3);assert.ok(!g.guns[id].swap)
 assert.ok(ev.some(([name,i])=>name==='muzzle'&&i===id))
})

test('The conversion clock lifts and settles the hull with a paused world and supports all six transitions',()=>{
 const s=defaultState(),g=new Simulation(s)
 const scene=new T.Scene(),mat=new T.MeshBasicMaterial()
 const f=fortress(scene,mat,s.chassis)
 s.hp=health(s)*.61
 for(const to of [2,1,0,1,2,0]){
  assert.ok(g.frame(to))
  const positions=[]
  for(let i=0;i<90;i++){
   g.workshop(.05);f.step(g)
   positions.push(f.root.position.y)
   f.root.updateMatrixWorld()
   f.root.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  }
  assert.equal(g.conversion,null)
  assert.ok(Math.max(...positions)>.53)
  assert.equal(f.root.position.y,0)
  assert.equal(s.elapsed,0)
  assert.equal(s.hp/health(s),.61)
 }
 assert.equal(framePose(2.1).brace,1)
 assert.equal(framePose(2.1).fold,1)
 assert.equal(framePose(frameDuration).fold,0)
})

test('Every compatible mount has the correct pool size, full geometry, and finite poses',()=>{
 const scene=new T.Scene(),g=new Simulation(defaultState()),mat=new T.MeshBasicMaterial()
 const f=fortress(scene,mat,0)
 for(let type=0;type<batteries.length;type++){
  for(const geo of turretGeometry(type)){
   assert.ok(geo.attributes.position.count>100)
   assert.ok(geo.attributes.position.array.every(Number.isFinite))
   geo.dispose()
  }
  for(const id of hardpoints.keys())if(socketSet(id).includes(type)&&g.guns[id].type!==type){
   assert.ok(g.equip(id,type,true));g.workshop(4)
  }
  f.step(g)
  scene.traverseVisible(m=>{
   if(m.isInstancedMesh){
    assert.ok(m.instanceMatrix.array.every(Number.isFinite))
    assert.ok(m.count<=m.instanceMatrix.count)
   }
  })
 }
})

test('Sustained air barrage has independent stream, smoke and burst effects, even on low graphics',()=>{
 const s={...defaultState(),wave:2,record:2}
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(),mat=new T.MeshBasicMaterial()
 const fx=new Effects(scene,new T.Texture(),mat)
 cam.position.set(6,14,30);fx.detail=2
 const counts=new Map(),types=new Set()
 const g=new Simulation(s,(name,b,c)=>{
  if(name==='muzzle'&&b.type!=null){
   types.add(b.type)
   if(b.type===6||b.type===7)assert.ok(b.target.air)
  }
  counts.set(name,(counts.get(name)||0)+1)
  fx.event(name,b,c,g)
 })
 let chain=0,streaks=0,missiles=0
 for(let i=0;i<40*12;i++){
  const d=g.distance;g.advance(.025);fx.step(.025,g.distance-d,g)
  if(i===210)g.overdrive()
  if(i%4)continue
  fx.draw(g,cam,1)
  if(i>100&&g.shots.some(b=>b.type===8))chain++
  streaks=Math.max(streaks,fx.traces.g.drawRange.count/6)
  missiles=Math.max(missiles,fx.comets.count)
  assert.ok(fx.comets.instanceMatrix.array.every(Number.isFinite))
 }
 assert.ok([2,5,6,7,8].every(type=>types.has(type)))
 assert.ok(chain>85&&streaks>200&&missiles>=3)
 assert.ok(counts.get('flak')>3&&counts.get('detonate')>3)
 assert.ok(fx.traces.vertices.array.every(Number.isFinite))
})

test('Exercise isolates time, state, enemies, projectiles, positions, resources and previous pause',()=>{
 const s=defaultState(),g=new Simulation(s)
 tick(g,12.3);g.tune(56)
 const before=JSON.stringify(s),look={yaw:.92,zoom:.8,elev:.44}
 const fx={clear:noop,event:noop}
 const local=Object.assign(Object.create(Engine.prototype),{s,sim:g,look,paused:true,cruise:false,fx,notify:noop,syncSound:noop,sound:{play:noop}})
 const first=g.enemies[0],shot=g.shots[0]
 assert.ok(local.startDrill())
 assert.ok(!local.startDrill())
 assert.ok(local.sim.plan.airOnly&&local.sim.practice)
 assert.equal(rankAt(local.sim.state,56),1)
 tick(local.sim,24)
 assert.ok(local.sim.state.kills>0)
 assert.equal(local.sim.distance,g.distance)
 local.stopDrill()
 assert.equal(local.sim,g);assert.equal(local.paused,true);assert.equal(local.look,look)
 assert.equal(local.sim.enemies[0],first);assert.equal(local.sim.shots[0],shot)
 assert.equal(JSON.stringify(local.s),before)
})
test('Audio cues occupy separate ranges with a complete original bank',()=>{
 const bytes=readFileSync(new URL('../public/Foundry.mp3',import.meta.url))
 let end=0
 for(const [offset,n] of Object.values(cues)){
  assert.ok(offset>=end&&n>0);end=offset+n
 }
 assert.equal(Object.keys(cues).length,50)
 for(const name of ['plink','dent','rupture','slam','wash'])assert.ok(cues[name][1]>10000)
 assert.ok(bytes.length>=end/44100*16000)
})
