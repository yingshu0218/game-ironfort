import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {vec} from '../src/mesh.js'
import {Trails} from '../src/tracers.js'
import {signatures,displayOrder} from '../src/signatures.js'
import {batteries} from '../src/batteries.js'
import {Barrage} from '../src/barrage.js'
import {SalvoStage} from '../src/salvo.js'

const vert=(tr,i)=>vec().fromBufferAttribute(tr.vertices,i)
const camera=new T.PerspectiveCamera(45,16/9,.2,1100)
camera.position.z=100
function sample(type){
 return {p:vec(2,0,0),start:vec(-38,0,0),end:vec(42,0,0),
  t:.5,rise:0,type,age:.5,life:1,round:0,mount:1,lateral:0}
}
test('Every compatible item has a unique visible stroke, colour, reflection and name',()=>{
 const indices=batteries.map((_,k)=>k)
 assert.deepEqual([...displayOrder].sort((a,b)=>a-b),indices)
 assert.deepEqual(signatures.map(s=>s.id),indices.map(i=>i+1))
 for(const key of ['name','tint','light','ink','width','length']){
  assert.equal(new Set(signatures.map(s=>String(s[key]))).size,batteries.length)
 }
 for(const v of signatures)assert.ok(v.min>0&&v.min<v.max&&v.duration>0&&v.power>0)
})
test('Silhouettes remain distinct near and far, in soft, standard and intense modes',()=>{
 const stage=new SalvoStage(),tr=stage.traces
 for(const distance of [21,93,311])for(const mode of [0,1,2]){
  camera.position.z=distance
  const widths=[],lengths=[]
  for(const k of displayOrder){
   const b=sample(k),previous=JSON.stringify(b)
   tr.begin(camera,.4,720,mode)
   stage.barrage.begin(stage,stage.clock)
   stage.barrage.draw(b,.5)
   tr.end()
   assert.equal(JSON.stringify(b),previous)
   assert.ok(tr.g.drawRange.count>=6)
   for(let j=0;j<4;j++)assert.equal(tr.family.getX(j),k+1)
   widths[k]=vert(tr,0).distanceTo(vert(tr,1))
   lengths[k]=vert(tr,0).distanceTo(vert(tr,3))
   assert.ok(tr.color.getW(0)>0)
  }
  assert.ok(widths[1]>widths[4]*1.55)
  assert.ok(widths[6]>widths[2]&&widths[2]>widths[5]&&widths[5]>widths[0])
  assert.ok(lengths[5]>lengths[0]*2)
  assert.ok(lengths[6]>lengths[2])
 }
 stage.dispose()
})
test('Reused ribbon slots lose the old profile on sparks and enemy effects',()=>{
 const tr=new Trails(new T.Scene())
 for(const profile of [signatures[6],undefined,signatures[0],null]){
  tr.begin(camera,1,600)
  tr.draw(vec(),vec(1,0,0),5,.12,[1,1,1],1,1,0,profile)
  tr.end()
  assert.deepEqual(Array.from(tr.family.array.slice(0,4)),Array(4).fill(profile?.id??0))
 }
})
test('World-space launch flashes follow elapsed time, release references and clear during transitions',()=>{
 const batch=new Barrage(),sim={t:7,distance:36}
 for(const k of displayOrder){
  const b=sample(k),before=JSON.stringify(b)
  batch.ignite(b,sim)
  assert.equal(JSON.stringify(b),before)
  b.p.z=100;b.end.set(0,0,0)
  assert.equal(batch.jets.at(-1).z,36)
  assert.deepEqual(batch.jets.at(-1).u.toArray(),[1,0,0])
  assert.equal(batch.jets.at(-1).profile,signatures[k])
 }
 sim.t+=.104;batch.step(sim)
 const remaining=batch.jets.map(j=>j.profile)
 assert.ok(remaining.includes(signatures[1])&&!remaining.includes(signatures[8]))
 sim.t+=.25;batch.step(sim)
 assert.equal(batch.jets.length,0)
 batch.ignite({...sample(1),k:4},sim)
 assert.equal(batch.jets.length,0)
 for(let i=0;i<200;i++)batch.ignite(sample(0),sim)
 assert.equal(batch.jets.length,112)
 batch.clear()
 assert.equal(batch.jets.length,0)
})
test('The independent comparison stays finite on a small screen, freezes exactly and disposes its resources',()=>{
 const atlas=new T.Texture(),stage=new SalvoStage(atlas)
 assert.notEqual(stage.atlas,atlas)
 const {traces:tr,exhaust,scene}=stage
 const snapshot=()=>[tr,exhaust.strips].map(r=>Array.from(r.vertices.array.slice(0,r.g.drawRange.count*2)))
 for(const [w,h] of [[152,423],[403,531],[410,420]])for(const mode of [0,1,2]){
  stage.frame(w,h,0,mode)
  const base=snapshot()
  const ids=new Set(tr.family.array.slice(0,tr.g.drawRange.count/6*4))
  for(const s of signatures)assert.ok(ids.has(s.id))
  for(const t of [.032,.51,1.3,1.94,4.76,15.2,1162.88]){
   stage.frame(w,h,t,mode)
   for(const r of [tr,exhaust.strips]){
    assert.ok(r.g.drawRange.count>0&&r.g.drawRange.count<r.cap*6)
    for(const a of Object.values(r.g.attributes)){
     assert.ok(a.array.subarray(0,r.g.drawRange.count*2/3*a.itemSize).every(Number.isFinite))
    }
   }
   for(const p of [stage.puff,stage.flash])assert.ok(p.g.instanceCount<p.pos.count)
  }
  stage.frame(w,h,0,mode)
  assert.deepEqual(snapshot(),base)
 }
 let freed=0,original=0
 scene.traverse(o=>o.geometry?.addEventListener('dispose',()=>freed++))
 atlas.addEventListener('dispose',()=>original++)
 stage.dispose()
 assert.equal(scene.children.length,0)
 assert.equal(freed,4)
 assert.equal(original,0)
})
