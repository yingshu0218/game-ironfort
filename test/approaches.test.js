import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Simulation} from '../src/simulation.js'
import {defaultState,armor,units,maps} from '../src/rules.js'
import {catalog,legions,isSea} from '../src/legions.js'
import {sectorCounts,direction} from '../src/approaches.js'
import {deployFormation,reinforcements,patterns,spawn,moveEnemy} from '../src/invasion.js'
import {attackOf,incomingPoint} from '../src/enemyAttacks.js'
import {front} from '../src/airspace.js'
import {Engine} from '../src/engine.js'
import {Effects} from '../src/effects.js'
import {Sound} from '../src/audio.js'
import {cues} from '../src/cues.js'
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} differs from ${y}`)

test('Each opening and both scheduled raids bring real units up both ends of the road',()=>{
 for(let wave=1;wave<=36;wave++)for(const map of maps.keys()){
  const g=new Simulation({...defaultState(),wave,map})
  const n=sectorCounts(g.enemies)
  assert.ok(n.front>=5&&n.rear>=5)
  assert.ok(g.enemies.some(e=>!direction(e.p)))
  for(const id of [0,map===1?2:1]){
   deployFormation(g,id)
   const counts=sectorCounts(g.enemies.filter(e=>e.raid===id))
   assert.ok(counts.front>=3&&counts.rear>=3)
  }
  for(const side of [1,-1]){
   g.enemies=g.enemies.filter(e=>direction(e.p)!==side&&e.raid==null)
   const start=g.enemies.length
   for(let i=0;i<6;i++)reinforcements(g)
   const additions=g.enemies.slice(start)
   assert.ok(additions.some(e=>direction(e.p)===side))
   assert.ok(additions.every(e=>Math.hypot(e.p.x,e.p.z)>=front(e.kind)-.001))
   assert.ok(g.enemies.length<=g.plan.capacity)
  }
 }
})
test('Normal battles take attacks from both directions on land, in the air and at sea',()=>{
 for(const [wave,map] of [[1,0],[1,1],[2,2],[3,3],[4,4],[5,5],[6,1],[12,1]]){
  const g=new Simulation({...defaultState(),wave,map})
  for(let i=0;i<300;i++)g.advance(.04)
  for(const label of ['正面','后方']){
   assert.ok(g.pressure[label].shots>0&&g.pressure[label].loss>0,wave+' '+label)
   assert.ok(g.pressure[label].last)
  }
  g.state.elapsed=59.99;g.advance(.025)
  for(const row of Object.values(g.pressure))assert.deepEqual(row,{shots:0,loss:0,last:null})
  assert.equal(g.fields.length,0)
 }
})
function firstShot(kind,legion,emit){
 const g=new Simulation({...defaultState(),map:isSea(kind)?1:3},emit)
 g.enemies=[];g.guns=[]
 g.plan.legion=legion
 const e=spawn(g,.15,front(kind),kind)
 for(let i=0;i<880&&!g.shots.length;i++){
  g.t+=.025;moveEnemy(g,e,.025,0)
 }
 const b=g.shots[0]
 assert.ok(b&&b.attack===attackOf(kind,legion))
 return {g,b}
}
test('Every enemy move renders finite instanced geometry and plays a valid cue, including all six elite variants',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),mat=new T.MeshBasicMaterial()
 camera.position.set(6,16,-32)
 const fx=new Effects(scene,new T.Texture(),mat)
 const forms=new Set(),elites=new Set()
 const sound=Object.assign(new Sound(),{prepared:true,enabled:true})
 let voices
 sound.voice=(id,vol,pan,rate)=>{assert.ok(id in cues&&Number.isFinite(vol+pan+rate));voices++}
 for(const id of legions.keys())for(const k of catalog(id)){
  fx.clear();sound.last={};voices=0
  const {g,b}=firstShot(k,id)
  forms.add(b.attack.form)
  if(k===4)elites.add(b.attack.name)
  const {start,end}=b
  near(incomingPoint(new T.Vector3(),b,0,g).distanceTo(start),0)
  near(incomingPoint(new T.Vector3(),b,1,g).distanceTo(end),0)
  g.emit=(ev,a,v)=>{fx.event(ev,a,v,g);sound.play(ev,a,g.t)}
  g.emit('muzzle',b)
  assert.ok(voices)
  for(let i=0;i<12;i++){
   const dt=b.life*.09
   g.t+=dt;g.moveShots(dt,0);fx.step(dt,0,g);fx.draw(g,camera,.72)
   assert.ok(g.shots.every(q=>q.p.toArray().every(Number.isFinite)))
   const tr=fx.traces
   if(i<5)assert.ok(tr.g.drawRange.count>0)
   assert.ok(tr.vertices.array.subarray(0,tr.g.drawRange.count*2).every(Number.isFinite))
   for(const m of Object.values(fx.hostile.meshes)){
    assert.ok(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite))
   }
  }
 }
 assert.equal(forms.size,units.length)
 assert.equal(elites.size,6)
})
test('Midair splitting conserves the original damage, separates endpoints, and does not inflate volley counts',()=>{
 for(const [k,id] of [[5,1],[10,2],[15,4],[4,4],[4,2]]){
  const {g,b}=firstShot(k,id)
  b.end.set(0,2.45,0)
  g.moveShots(b.life*b.attack.split+.001,0)
  assert.equal(g.shots.length,3)
  assert.ok(g.shots.every(q=>q.child&&q.start.distanceTo(b.p)<1e-7))
  assert.equal(new Set(g.shots.map(q=>q.end.toArray().join())).size,3)
  near(g.shots.reduce((a,q)=>a+q.damage,0),b.damage)
  const initial=g.state.hp
  g.moveShots(6,0)
  near(initial-g.state.hp,b.damage*(1-armor(g.state)))
  assert.equal(g.pressure[b.from].shots,1)
  near(g.pressure[b.from].loss,initial-g.state.hp)
  assert.equal(g.shots.length,0)
  assert.equal(g.fields.length,0)
 }
})
test('Corrosion and burn apply three delayed ticks, including across long frames. Misses never attach',()=>{
 for(const [kind,id] of [[8,2],[11,3]]){
  let ticks=0
  const {g,b}=firstShot(kind,id,name=>{if(name==='affliction')ticks++})
  b.end.set(0,2.45,0)
  const full=b.damage*(1-armor(g.state)),initial=g.state.hp
  g.moveShots(b.life,0)
  assert.equal(g.fields.length,1)
  assert.ok(initial-g.state.hp>0&&initial-g.state.hp<full)
  g.moveShots(.7,0);assert.equal(ticks,1)
  g.moveShots(2,0);assert.equal(ticks,3)
  near(initial-g.state.hp,full)
  const hp=g.state.hp
  b.evaded=true;b.age=0;b.end.set(19,0,15);g.shots=[b]
  g.moveShots(10,0)
  near(g.state.hp,hp);assert.equal(g.fields.length,0)
 }
})
test('Approach controls face positive Z at the front and negative Z at the rear without changing the simulation',()=>{
 const game=Object.assign(Object.create(Engine.prototype),{look:{},cruise:true})
 for(const side of [1,-1]){
  game.approachView(side);assert.equal(game.look.axis,side)
  near(-Math.cos(game.look.yaw),side);assert.equal(game.cruise,false)
  game.approachView(side);assert.equal(game.look.axis,undefined)
 }
 assert.equal(patterns.length,33)
})

test('All catalogue demos fire from both ends, isolate the campaign and keep live follow transforms finite',async()=>{
 const {showcase,followCamera,showDuration}=await import('../src/showcase.js')
 const base=new Simulation({...defaultState(),map:4})
 for(let i=0;i<198;i++)base.advance(.025)
 const progress=JSON.stringify(base.state),first=base.enemies[0],round=base.shots[0],time=base.t
 for(const id of legions.keys())for(const k of catalog(id)){
  const observed=new Set()
  const g=showcase(base,id,k,(name,b)=>{
   if(name==='muzzle'){
    assert.equal(b.k,4);assert.equal(b.origin,k)
    observed.add(b.from)
   }
  })
  assert.equal(g.state.map,isSea(k)?1:4)
  assert.ok(g.enemies.every(e=>e.kind===k&&e.legion===id))
  for(let n=0;n<showDuration*25;n++){
   g.advance(.04)
   assert.ok(g.enemies.every(e=>e.kind===k))
   if(n%7===0){
    const pose=followCamera(g,{yaw:0,elev:.17,zoom:1},n%2?16/9:390/844)
    assert.ok(Object.values(pose).every(Number.isFinite))
   }
  }
  assert.ok(observed.has('正面')&&observed.has('后方'),g.showcase.name+' '+[...observed])
  assert.equal(g.state.raidGroup,-1)
  assert.equal(g.distance,base.distance)
 }
 assert.equal(base.t,time);assert.equal(base.enemies[0],first);assert.equal(base.shots[0],round)
 assert.equal(JSON.stringify(base.state),progress)
})
test('Naval showcase restores the exact former terrain, damaged building, pause, camera and active battle',async()=>{
 const {Terrain}=await import('../src/terrain.js')
 const scene=new T.Scene(),tex=new T.Texture(),world=new Terrain(scene,[tex,tex,tex,tex],tex)
 world.set(4)
 const s={...defaultState(),map:4},sim=new Simulation(s),look={yaw:.75,zoom:1},noop=()=>{}
 const damaged=world.props[0],owner=[...world.tiles.values()].find(t=>t.props.includes(damaged))
 assert.ok(owner)
 assert.equal(damaged.model.parent,owner.g)
 damaged.hp=0;damaged.model.visible=false
 const host=Object.assign(Object.create(Engine.prototype),{s,scene,world,sim,paused:true,look,cruise:true,
  fx:{clear:noop,event:noop},notify:noop,syncSound:noop,sound:{play:noop}})
 const children=scene.children.length
 let returned=0
 assert.ok(host.startDrill({id:5,kind:17},()=>returned++))
 assert.notEqual(host.world,world);assert.equal(host.world.which,1)
 assert.equal(host.sim.state.map,1);assert.equal(s.map,4)
 assert.ok(host.sim.enemies.every(e=>e.water))
 host.followEnemy();assert.equal(host.look.follow,true)
 host.approachView(-1);assert.equal(host.look.axis,-1)
 for(let n=0;n<150;n++)host.sim.advance(.033)
 host.stopDrill()
 assert.equal(returned,1);assert.equal(host.world,world)
 assert.equal(host.sim,sim);assert.equal(host.look,look);assert.ok(host.paused&&host.cruise)
 assert.equal(damaged.hp,0);assert.equal(damaged.model.visible,false)
 assert.ok(!world.props.includes(damaged))
 assert.ok([...world.tiles.values()].includes(owner)&&owner.props.includes(damaged))
 assert.equal(damaged.model.parent,owner.g)
 assert.equal(scene.children.length,children)
 assert.ok(!world.surface.visible)
})
