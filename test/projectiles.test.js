import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,airDrill} from '../src/simulation.js'
import {defaultState} from '../src/rules.js'
import {spawn} from '../src/invasion.js'
import {emptyRecord,hitRate} from '../src/projectiles.js'

function launch(type){
 const sim=new Simulation(defaultState())
 sim.enemies=[]
 const m=sim.guns.find(g=>g.type===type)
 const e=spawn(sim,0,60,type===0?0:2)
 e.p.set(m.x,m.y,m.z+60)
 m.focus=e;m.yaw=0;m.pitch=0
 sim.scatter=()=>0
 sim.shoot(m)
 return {sim,e,m,b:sim.shots[0]}
}

test('Each unguided round stays on its launch line as the deck scrolls and the original target turns away',()=>{
 for(const type of [0,2,5,6,8]){
  const {sim,e,b}=launch(type)
  const origin=b.start.clone(),end=b.end.clone(),count=sim.shots.length
  assert.ok(b.straight&&b.rise===0)
  e.p.x+=25;e.p.y+=7
  let scroll=0
  for(let i=0;i<100&&sim.shots.length;i++){
   sim.moveShots(.025,.01);scroll+=.01
   const expected=origin.clone().lerp(end,Math.min(1,b.age/b.life))
   expected.z-=scroll
   assert.ok(expected.distanceTo(b.p)<1e-8)
   assert.ok(Math.abs(end.z-scroll-b.end.z)<1e-8)
   assert.equal(b.end.x,end.x);assert.equal(b.end.y,end.y)
  }
  assert.equal(sim.shots.length,0)
  assert.equal(e.hp,e.max)
  assert.equal(e.committed,0)
  if(!b.burst)assert.ok(b.p.z>e.p.z+25)
  assert.deepEqual(sim.aa,{direct:0,burst:0,miss:type===0?0:count})
 }
})
test('A missed tracer hits only the first actual aircraft on its line, even in a long frame',()=>{
 const {sim,e,b}=launch(8)
 e.p.x+=24
 const far=spawn(sim,0,98,5),near=spawn(sim,0,78,2)
 far.p.copy(b.start);far.p.z+=98
 near.p.copy(b.start);near.p.z+=78
 sim.moveShots(1,0)
 assert.equal(b.direct,near)
 assert.ok(near.hp<near.max&&b.p.z<near.p.z)
 assert.equal(far.hp,far.max);assert.equal(e.hp,e.max)
 assert.equal(e.committed,0)
 assert.deepEqual(sim.aa,{direct:1,burst:0,miss:0})
})
test('A plane sweeping across a shot within one frame can make contact at the crossing',()=>{
 const {sim,e,b}=launch(8)
 const middle=b.start.clone().lerp(b.end,.5)
 e.p.copy(middle);e.p.x+=12
 e.lastPose=middle.clone();e.lastPose.x-=12
 sim.moveShots(b.life,0,true)
 assert.equal(b.direct,e)
 assert.ok(e.hp<e.max&&b.frameFraction<.5&&b.frameFraction>.46)
})
test('A single airburst at the crossing can reach two different aircraft and still represents just one resolved shell',()=>{
 const {sim,e,b}=launch(6)
 sim.shots.length=1
 e.committed=b.damage
 e.p.x+=20
 const close=spawn(sim,0,52,9),other=spawn(sim,0,58,9)
 const crossing=b.start.clone().lerp(b.end,b.crossing/b.life)
 close.p.copy(crossing);close.p.x+=2.9
 other.p.copy(crossing);other.p.x-=3.9
 sim.moveShots(b.life+.01,0)
 assert.equal(b.direct,null)
 assert.ok(b.p.distanceTo(crossing)<1e-8)
 assert.equal(e.hp,e.max)
 assert.ok(close.hp<other.hp&&other.hp<other.max)
 assert.deepEqual(sim.aa,{direct:0,burst:1,miss:0})
 assert.equal(hitRate(sim.aa),'100.0%')
})
test('Guided effects follow their target separately and do not inflate gun statistics',()=>{
 const {sim,e,b}=launch(7)
 const current=b.end.clone()
 e.p.x+=14
 sim.moveShots(b.life*.5,0)
 assert.ok(!b.straight&&b.rise>0&&b.end.x-current.x>12)
 sim.moveShots(b.life*.6,0)
 assert.ok(e.hp<e.max)
 assert.deepEqual(sim.aa,emptyRecord())
 assert.equal(hitRate(sim.aa),'—')
})
test('A practice run resolves real hits and misses and leaves campaign statistics untouched',()=>{
 const base=new Simulation(defaultState())
 const g=airDrill(base)
 for(let i=0;i<960;i++)g.advance(.025)
 const {direct,miss,burst}=g.aa
 assert.ok(direct>0&&miss>0&&burst>0)
 assert.equal(hitRate(g.aa),((direct+burst)*100/(direct+burst+miss)).toFixed(1)+'%')
 assert.deepEqual(base.aa,emptyRecord())
 assert.ok(g.longest>195&&base.longest===0)
 g.guns=[];g.state.elapsed=59.99;g.advance(.025)
 assert.deepEqual(g.aa,emptyRecord())
 assert.ok(g.longest===0)
})
