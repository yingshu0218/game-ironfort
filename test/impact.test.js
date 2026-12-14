import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {CameraPulses,registerHit,reaction,chipHealth,slideBack} from '../src/impact.js'
import {DamageReadout} from '../src/readout.js'
import {Effects} from '../src/effects.js'
import {Enemies} from '../src/enemies.js'
import {Sound} from '../src/audio.js'
import {vec} from '../src/mesh.js'
import {Simulation} from '../src/simulation.js'
import {defaultState,validateSave,readArchive,archiveOf} from '../src/rules.js'
import {spawn} from '../src/invasion.js'
import {batteries} from '../src/batteries.js'
import {isSea} from '../src/legions.js'

function stage(k){
 const scene=new T.Scene(),mat=new T.MeshBasicMaterial()
 const fx=new Effects(scene,new T.Texture(),mat)
 const sim=new Simulation({...defaultState(),map:isSea(k)?1:3},(name,arg,size)=>fx.event(name,arg,size,sim))
 sim.enemies=[]
 const e=spawn(sim,1.56,42,k)
 const b={start:vec(-1,0,1),p:e.p.clone(),mount:0,type:1,k:1,radius:4.6}
 return {sim,fx,e,b,scene,mat}
}
test('A direct hit recoils away from contact, returns to rest and the HP chip catches up. The sim does not move',()=>{
 for(const kind of [0,2,5,21,24,28,29]){
  const {sim,e,b}=stage(kind),pos=e.p.clone(),turn=e.turn,health=e.hp
  sim.damage(e,73,0,b)
  assert.ok(chipHealth(e)>e.hp)
  assert.deepEqual(e.p,pos);assert.equal(e.turn,turn)
  assert.ok(Math.abs(b.strikes[0].amount-(health-e.hp))<.000001)
  e.age+=.076
  const pose=reaction(e)
  assert.ok(pose.x>0&&Object.values(pose).every(Number.isFinite))
  e.age+=1.3
  assert.equal(reaction(e),null);assert.equal(e.hp,chipHealth(e))
  assert.deepEqual(e.p,pos);assert.equal(e.turn,turn)
 }
})
test('Lift, lean and recoil use a visual root, with the original footprint on all planted feet',()=>{
 for(const k of [21,24,25,26]){
  const {scene,mat,sim,e,b}=stage(k)
  const field=new Enemies(scene,mat),m=new T.Matrix4(),p=vec()
  const check=()=>{
   field.draw(sim,[])
   const pads=field.layers[k].filter(l=>l.mode==='pad')
   assert.equal(pads.length,e.walk.feet.length)
   pads.forEach((pad,i)=>{
    pad.mesh.getMatrixAt(i,m)
    const f=e.walk.feet[i]
    p.setFromMatrixPosition(m)
    assert.ok(p.distanceTo(f.p)<.00001)
   })
  }
  check()
  sim.damage(e,61,0,b);e.age+=.061;check()
 }
})
test('Heavy motion has a fast attack, stop and smooth return. Simultaneous salvos cannot stack unlimited camera roll',()=>{
 for(const type of [1,4,6]){
  const sample=t=>slideBack({type,kick:batteries[type].recoil*(1-t)})
  assert.ok(sample(0)<sample(.095)&&sample(.14)>sample(.5)&&sample(.5)>sample(.9))
  assert.equal(sample(1),0)
 }
 const pulses=new CameraPulses()
 for(let n=0;n<100;n++)pulses.push('launch',vec(6,0,0),1.48)
 assert.equal(pulses.active.size,1)
 const near=pulses.sample(0,0,0,0,0)
 const far=pulses.sample(0,-200,0,0,0)
 assert.ok(Math.abs(near.y)>Math.abs(far.y)*4)
 assert.ok(Math.abs(near.roll)<=.013&&near.roll>0)
 assert.deepEqual(near,pulses.sample(0,0,0,0,0))
 assert.ok(Object.values(pulses.sample(.1,0,0,0,0,0)).every(v=>v===0))
 for(let i=0;i<34;i++)pulses.sample(1/40,0,0,0,0)
 assert.equal(pulses.active.size,0)
})
test('A miss leaves only the environmental effect. No metal flash, contact pulse, hit amount or metal voice',()=>{
 const {fx,sim,b,e}=stage(1)
 const notes=[],sound=Object.assign(new Sound(),{prepared:true,enabled:true,voice:id=>notes.push(id)})
 const emit=()=>{fx.event('impact',b,2.1,sim);sound.play('impact',b,1)}
 emit()
 assert.equal(fx.glints.length,0);assert.equal(fx.pulses.active.size,0)
 assert.equal(fx.readout.entries.size,0);assert.ok(!notes.includes('dent'))
 sim.damage(e,80,0,b);emit()
 assert.equal(fx.glints.length,1);assert.equal(fx.readout.entries.size,1)
 assert.equal(fx.pulses.active.size,1);assert.ok(notes.includes('dent'))
 fx.clear()
 assert.equal(fx.glints.length+fx.pulses.active.size+fx.readout.entries.size,0)
})
test('A hundred coincident light hits share voices and a heavy hit remains audible',()=>{
 const notes=[],sound=Object.assign(new Sound(),{prepared:true,enabled:true,voice:(id,vol,pan,rate)=>{
  assert.ok(Number.isFinite(vol+pan+rate));notes.push(id)
 }})
 const {e,b}=stage(5)
 b.type=8;b.direct=e
 registerHit(e,b,2)
 for(let i=0;i<100;i++)sound.play('impact',b,1)
 assert.equal(notes.filter(n=>n==='plink').length,1)
 b.type=6;registerHit(e,b,38);sound.play('flak',b,1)
 assert.equal(notes.filter(n=>n==='dent').length,1)
})

test('Surface wrecks preserve momentum, settle once and expire without granting extra kills, damage or steel',()=>{
 for(const kind of [1,4,21,24,25,26,17,28,29]){
  const {scene,mat,sim,e,b,fx}=stage(kind),models=new Enemies(scene,mat)
  const before=e.p.clone(),velocity=e.vz
  const health=e.hp
  sim.damage(e,1e6,0,b);sim.enemies=[]
  assert.equal(b.strikes[0].amount,health);assert.ok(b.strikes[0].finish)
  const bank=sim.state.coins
  assert.equal(fx.wrecks.length,1)
  let settled=0
  fx.onSettle=()=>settled++
  for(let i=0;i<164;i++){
   const dt=.025
   sim.t+=dt;sim.distance+=.01
   fx.step(dt,.01,sim)
   const w=fx.wrecks[0]
   if(!w)break
   if(i===2&&!e.walk)assert.ok((w.p.z+.03-before.z)*velocity>0)
   if(i===52&&e.water)assert.ok(Math.abs(w.roll)>.31)
   if(i===39&&e.walk)assert.ok(w.p.y<before.y-.43)
   if(!(i%10)){
    models.draw(sim,fx.wrecks)
    for(const l of models.layers[kind])assert.ok(l.mesh.instanceMatrix.array.every(Number.isFinite))
   }
  }
  assert.equal(settled,Number(e.water||[4,21,25,26].includes(kind)))
  assert.equal(fx.wrecks.length,0);assert.equal(sim.state.kills,1);assert.equal(sim.state.coins,bank)
  assert.deepEqual(e.p,before)
 }
})
test('Readouts sum real damage by target, filter light fire, avoid label overlap and clear on expiry',()=>{
 const r=new DamageReadout(),p=vec(0,0,-12),camera=new T.PerspectiveCamera(54,1.77,.1,540)
 const frame=mode=>r.layout(camera,800,500,mode)
 for(let i=0;i<10;i++)r.note({uid:1,p,amount:2.5,strength:.3})
 assert.equal(frame(1).length,0);assert.equal(frame(2)[0].text,'25')
 r.note({uid:1,p,amount:2,strength:.3,finish:true})
 assert.equal(frame(0).length,0);assert.equal(frame(1)[0].text,'27')
 r.note({uid:2,p,amount:90,strength:1})
 r.note({uid:3,p:vec(2,0,9),amount:27,strength:1})
 assert.equal(frame(2).length,1);assert.equal(frame(2)[0].finish,true)
 for(let i=0;i<150;i++)r.note({uid:i+4,p:vec(3,0,-14),amount:3,strength:1})
 assert.ok(r.entries.size<=96)
 r.step(1,3)
 assert.equal(r.entries.size,0)
})
test('The damage preference migrates from 3.5 and round-trips independently of camera shake and health bars',()=>{
 const s=defaultState()
 delete s.damageText
 assert.equal(validateSave(s).damageText,1)
 for(const i of [0,1,2]){
  const saved=readArchive(archiveOf({...s,damageText:i,shake:false,showBars:false}))
  assert.equal(saved.damageText,i)
  assert.equal(saved.shake||saved.showBars,false)
 }
 for(const i of [-1,3,1.1,true,'2'])assert.throws(()=>validateSave({...s,damageText:i}))
})
