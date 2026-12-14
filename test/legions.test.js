import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {archiveOf,readArchive,defaultState,maps,units} from '../src/rules.js'
import {legions,isSea,isAir,catalog,planWave,modelScale,lore} from '../src/legions.js'
import {deployFormation,formations,moveEnemy,reinforcements,spawn} from '../src/invasion.js'
import {Simulation} from '../src/simulation.js'
import {unitParts,posePart,Enemies} from '../src/enemies.js'
import {Effects} from '../src/effects.js'

const state=(wave,map=0)=>({...defaultState(),wave,record:wave,map})
test('Six legions each lead solo and mixed forces, with 33 distinct kinds in the campaign',()=>{
 assert.equal(legions.length,6)
 assert.equal(units.length,33)
 const types=new Set()
 for(const map of maps.keys()){
  const solos=new Set(),mixed=new Set()
  for(let wave=1;wave<=180;wave++){
   const p=planWave(wave,map)
   assert.equal(p.roster.includes(4),wave%5===0)
   assert.equal(p.roster.length===1,p.mono)
   assert.equal(p.army,legions[p.legion])
   assert.equal(p.kinds.length,p.weights.length)
   assert.equal(p.weights[p.kinds.indexOf(p.lead)],Math.max(...p.weights))
   assert.ok(p.weights.every(n=>n>0))
   for(const k of p.roster){
    types.add(k)
    assert.ok(catalog(p.legion).includes(k))
    assert.ok(map===1||!isSea(k))
    assert.ok(units[k]&&lore[k]&&modelScale[k]>0)
   }
   for(const raid of p.raids)assert.ok(raid.length>0&&raid.every(k=>p.kinds.includes(k)))
   if(p.mono)solos.add(p.legion)
   else mixed.add(p.legion)
  }
  assert.equal(solos.size,6);assert.equal(mixed.size,6)
 }
 assert.equal(types.size,33)
 assert.deepEqual(planWave(2,0).roster,[7])
 assert.deepEqual(planWave(6,1).roster,[16])
 assert.ok(planWave(12,1).roster.includes(17))
})

test('Mixed deployments rotate their leading units independently of the solo slots',()=>{
 for(const map of maps.keys())for(const id of legions.keys()){
  const lead=new Set()
  for(let n=0;n<12;n++){
   const p=planWave(6*n+1+id,map)
   if(!p.mono)lead.add(p.lead)
  }
  assert.ok(lead.size>=2)
 }
})

test('All opening groups, replacements and timed raids obey the field guide on every terrain',()=>{
 for(const map of maps.keys())for(let wave=1;wave<=36;wave++){
  const plan=planWave(wave,map),g=new Simulation(state(wave,map))
  const check=()=>{
   for(const unit of g.enemies){
    assert.equal(unit.legion,plan.legion)
    assert.ok(plan.roster.includes(unit.kind))
    assert.equal(unit.water,isSea(unit.kind))
    assert.equal(unit.air,isAir(unit.kind))
    assert.ok(unit.p.toArray().every(Number.isFinite))
   }
  }
  assert.deepEqual(new Set(g.enemies.map(e=>e.kind)),new Set(plan.roster))
  check()
  g.enemies=[]
  for(let i=0;i<50;i++)reinforcements(g)
  assert.equal(g.enemies.length,plan.capacity)
  assert.deepEqual(new Set(g.enemies.map(e=>e.kind)),new Set(plan.kinds))
  for(const id of [0,map===1?2:1]){
   deployFormation(g,id)
   const all=g.enemies.filter(e=>e.raid===id)
   assert.equal(all.length,formations[id].count)
   assert.deepEqual(new Set(all.map(e=>e.kind)),new Set(plan.raids[id?1:0]))
   assert.equal(new Set(all.map(e=>e.p.toArray().join())).size,all.length)
   check()
  }
 }
})

test('A wave handoff removes old units, targets and in-flight damage while progress keeps moving',()=>{
 const g=new Simulation(state(1)),s=g.state
 for(let i=0;i<180;i++)g.advance(.025)
 const old=new Set(g.enemies),shots=new Set(g.shots),distance=g.distance,coins=s.coins
 assert.ok(old.size&&shots.size)
 s.elapsed=59.99
 g.advance(.025)
 assert.equal(s.wave,2)
 assert.equal(g.plan.legion,1)
 assert.ok(g.enemies.length&&g.enemies.every(e=>!old.has(e)&&e.kind===7))
 assert.ok(g.guns.every(a=>!old.has(a.focus)))
 assert.ok(g.shots.every(b=>!shots.has(b)&&!old.has(b.target)))
 assert.ok(g.distance>distance&&s.coins>coins)
})

test('Restoring an existing raid preserves both the legion and remaining count',()=>{
 for(const [wave,map,id] of [[2,0,0],[6,1,2],[9,0,1],[12,1,2],[15,0,0],[19,1,2]]){
  const before=state(wave,map)
  Object.assign(before,{raidGroup:id,raidLeft:4,elapsed:formations[id].start+3})
  const g=new Simulation(readArchive(archiveOf(before)))
  const raid=g.enemies.filter(e=>e.raid===id)
  assert.equal(raid.length,4)
  assert.ok(raid.every(e=>e.legion===g.plan.legion&&g.plan.raids[id?1:0].includes(e.kind)))
 }
})

test('The crystal support pulse only restores up to three injured neighbors, capped at full health',()=>{
 let beams=0
 const g=new Simulation(state(5),name=>{if(name==='mend')beams++})
 g.enemies=[]
 const m=spawn(g,0,30,15)
 const group=[.1,.2,.96,.99].map((hp,j)=>{
  let e=spawn(g,.01*j,30+j,13);e.hp=e.max*hp;return e
 })
 const distant=spawn(g,3.14,30,14);distant.hp=10
 const dead=spawn(g,0,29,13);dead.hp=0
 m.fire=0;m.windup=1.14
 moveEnemy(g,m,.025,0)
 assert.equal(beams,3)
 assert.deepEqual(group.map(e=>Math.round(e.hp/e.max*100)),[22,32,100,99])
 assert.equal(distant.hp,10);assert.equal(dead.hp,0)
})

test('Every 3D catalogue variant has a distinct mesh and finite animated transforms',()=>{
 const signatures=new Set()
 for(const id of legions.keys())for(const k of catalog(id)){
  const layers=unitParts(k,id)
  const signature=[]
  for(const l of layers){
   const attrs=l.geo.attributes
   assert.equal(attrs.color.count,attrs.position.count)
   for(const a of Object.values(attrs))assert.ok(a.array.every(Number.isFinite))
   l.geo.computeBoundingBox()
   const {min,max}=l.geo.boundingBox
   signature.push([attrs.position.count,...min.toArray(),...max.toArray()])
   const ob=new T.Object3D()
   posePart(ob,l,.05,0);ob.updateMatrix()
   const first=ob.matrix.clone()
   posePart(ob,l,.52,.9);ob.updateMatrix()
   assert.ok(ob.matrix.elements.every(Number.isFinite))
   if(l.mode!=='body')assert.ok(!first.equals(ob.matrix))
   l.geo.dispose()
  }
  const key=JSON.stringify(signature)
  assert.ok(!signatures.has(key),'Duplicate geometry: '+legions[id].name+' '+units[k][0])
  signatures.add(key)
 }
 assert.equal(signatures.size,legions.reduce((n,_,id)=>n+catalog(id).length,0))
})

test('Instance pools and effect buffers follow consecutive army changes, including air and sea',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),mat=new T.MeshBasicMaterial()
 camera.position.set(12,14,18)
 const field=new Enemies(scene,mat),fx=new Effects(scene,new T.Texture(),mat)
 for(const wave of [1,2,3,4,5,6,8,12,16,30]){
  const old=field.pool.filter(Boolean)
  const g=new Simulation(state(wave,1),(name,arg,b)=>fx.event(name,arg,b,g))
  fx.clear()
  const changed=field.id!==g.plan.legion
  for(let tick=0;tick<36;tick++){
   const d=g.distance
   g.advance(1/32)
   fx.step(1/32,g.distance-d,g)
  }
  fx.draw(g,camera,.75);field.draw(g,fx.wrecks)
  if(changed)assert.ok(old.every(obj=>!obj.parent))
  assert.equal(field.id,g.plan.legion)
  assert.equal(field.pool.reduce((n,m)=>n+m.count,0),g.enemies.length+fx.wrecks.length)
  for(const m of field.pool.filter(Boolean))assert.ok(m.instanceMatrix.array.every(Number.isFinite))
  assert.ok(fx.traces.vertices.array.every(Number.isFinite))
 }
})
