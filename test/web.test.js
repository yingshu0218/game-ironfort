import test from 'node:test'
import assert from 'node:assert/strict'
import {readArchive,archiveOf,validateSave,replaceGame,restore,save,previousGame,defaultState} from '../src/rules.js'
import {Simulation} from '../src/simulation.js'
import {FrameBudget} from '../src/quality.js'
import {formations,raidBonus,raidDuration} from '../src/invasion.js'
import {Enemies} from '../src/enemies.js'
import {fortress} from '../src/fortress.js'
import {Scene,MeshBasicMaterial} from 'three'

const seconds=(g,n)=>{for(let i=0;i<Math.round(n*32);i++)g.advance(1/32)}

test('Legacy game state migrates, preserves progress and has safe defaults for new settings',()=>{
 const legacy={...defaultState(),coins:4283,map:1,record:10,wave:9,speed:2,levels:[5,6,6,4,5,4]}
 for(const key of ['raidGroup','raidLeft','autoBurst','cleared'])delete legacy[key]
 const x=readArchive(JSON.stringify(legacy))
 assert.deepEqual(x,{...defaultState(),...legacy})
 assert.deepEqual(readArchive(archiveOf(x)).levels,legacy.levels)
 assert.equal(x.autoBurst,false);assert.equal(x.raidGroup,-1)
})
test('Import rejects damaged, unrelated and excessive data without touching the old save',()=>{
 const a=defaultState()
 for(const data of ['bad JSON','x'.repeat(16001),'{}',JSON.stringify({game:'Iron-Bastion',format:24,progress:a})])assert.throws(()=>readArchive(data))
 for(const wrong of [{coins:NaN},{map:-1},{hp:10e8},{levels:[3,3]},{levels:[3,3,3,3,3,9999]},{speed:4},{quality:'?'}])assert.throws(()=>validateSave({...a,...wrong}))
 const x=validateSave({...a,config:'untrusted'})
 assert.ok(!Object.hasOwn(x,'config'))
})
test('Local upload creates an undo copy, awards offline steel once and loads the new state',()=>{
 const storage=new Map()
 globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}
 try{
  const a=defaultState(),b={...defaultState(),record:6,wave:6,last:Date.now()-62000}
  save(a)
  assert.throws(()=>replaceGame(a,{...b,map:17}))
  assert.equal(restore().wave,1)
  const next=replaceGame(a,b)
  assert.equal(restore().coins,next.coins);assert.ok(next.coins>b.coins)
  assert.equal(restore().wave,6);assert.equal(previousGame().wave,1)
  replaceGame(next,previousGame())
  assert.equal(restore().wave,1);assert.equal(previousGame().wave,6)
 }finally{delete globalThis.localStorage}
})
test('Automatic graphics scaling can recover, ignores warmup and respects manual overrides',()=>{
 const q=new FrameBudget()
 assert.equal(q.level,0)
 q.sample(.4);q.sample(.4)
 assert.equal(q.level,0)
 for(let i=0;i<33;i++)q.sample(.0625)
 assert.equal(q.level,1)
 for(let i=0;i<24;i++)q.sample(.11)
 assert.equal(q.level,2)
 assert.equal(q.settings('精细',1920,1080,2).level,0)
 for(let i=0;i<1900;i++)q.sample(1/60)
 assert.equal(q.level,0)
 for(let [w,h] of [[320,740],[845,390],[1920,1080],[3900,2100]]){
  const cfg=q.settings('流畅',w,h,2)
  assert.ok(cfg.ratio*w*cfg.ratio*h<720001)
  assert.equal(cfg.shadow,512)
 }
})

test('Six maps receive two time-limited attacks, sea formations are coastal and auto mode fires twice',()=>{
 for(let map=0;map<6;map++){
  let raids=[],skills=0,won=0
  const s={...defaultState(),autoLevel:true,autoBurst:true,map}
  const g=new Simulation(s,(name,value)=>{
   if(name==='raid'){
    raids.push(value)
    const group=g.enemies.filter(e=>e.raid===value)
    assert.equal(group.length,formations[value].count)
    for(const e of group){
     assert.ok(Math.hypot(e.p.x,e.p.z)>=39.99)
     if(value===0)assert.equal(e.kind,2)
     if(value===2)assert.equal(e.kind,[3,27][group.indexOf(e)%2])
    }
   }
   if(name==='ability')skills++
   if(name==='raidClear'){won++;assert.equal(value,raidBonus(s,raids.at(-1)))}
  })
  seconds(g,59)
  assert.deepEqual(raids,[0,map===1?2:1])
  assert.equal(skills,2)
  assert.equal(won,2);assert.equal(s.cleared,2)
  assert.equal(s.raidLeft,0)
 }
})
test('An in-progress attack survives a reload with its remaining count and cannot pay out after timeout',()=>{
 const s=defaultState(),g=new Simulation(s)
 seconds(g,12.5)
 assert.equal(s.raidGroup,0)
 const copy=readArchive(archiveOf(s)),other=new Simulation(copy)
 assert.equal(other.enemies.filter(e=>e.raid===0).length,s.raidLeft)
 assert.equal(copy.attack,0)
 other.guns=[];seconds(other,raidDuration)
 assert.equal(copy.raidGroup,-1);assert.equal(copy.cleared,0)
 assert.equal(other.enemies.filter(e=>e.raid!=null).length,0)
})
test('The actual 3D meshes, all chassis, turret matrices and elite models can be instantiated headlessly',()=>{
 const scene=new Scene(),mat=new MeshBasicMaterial()
 const s={...defaultState(),wave:5,record:5}
 const g=new Simulation(s),f=fortress(scene,mat,0),e=new Enemies(scene,mat)
 for(let i of [0,1,2]){
  if(i)f.change(i)
  g.frame(i);seconds(g,.3);f.step(g);e.draw(g,[])
  assert.equal(e.pool[4].count,1)
  scene.traverse(m=>{
   if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite))
   if(m.geometry)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
  })
 }
})
