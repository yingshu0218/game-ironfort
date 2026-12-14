import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../src/simulation.js'
import {defaultState} from '../src/rules.js'
import {spawn,moveEnemy,patterns,separation,actionName} from '../src/invasion.js'
import {front,battlefieldRadius} from '../src/airspace.js'
import {isSea} from '../src/legions.js'
import {shore,farBank} from '../src/terrain.js'

const dt=.025
function solo(k,d=front(k)+6,angle=1.3,emit){
 const g=new Simulation({...defaultState(),wave:8,map:isSea(k)?1:3},emit)
 g.enemies=[]
 const e=spawn(g,angle,d,k)
 return {g,e}
}
function step(g,e){
 g.t+=dt;moveEnemy(g,e,dt,0)
 return Math.hypot(e.p.x,e.p.z)
}

test('All 33 roles enter, act, then continue their own movement cycle at their own distance',()=>{
 const roles=['withdraw','shift','break','pass','park','circle','rush','sweep','leap','withdraw',
  'channel','shift','hover','spiral','spiral','channel','broadside','broadside','circle','circle','sweep','park','spiral','cross','shift','park','spiral','withdraw','broadside','broadside','break','cross','circle']
 for(const [kind,role] of roles.entries()){
  const {g,e}=solo(kind)
  let first=0,seen=false
  for(let i=0;i<1400;i++){
   const d=step(g,e)
   if(e.mode===role)seen=true
   if(!first&&g.shots.length)first=d
   assert.ok(Number.isFinite(d+e.p.y+e.turn)&&d<=battlefieldRadius+.001)
   assert.ok(actionName(e).length>0)
  }
  assert.ok(seen&&e.run>=2,patterns[kind].name+' '+role)
  assert.ok(first<=patterns[kind].range+1&&first>patterns[kind].range-8,patterns[kind].name+' '+first)
 }
})

test('Heavy, charging and hovering units remain still through their windup and whole burst',()=>{
 for(const kind of [1,4,10,11,12,15,21,25]){
  const {g,e}=solo(kind)
  let resting=0
  for(let i=0;i<880&&!e.run;i++){
   const x=e.p.x,z=e.p.z,busy=e.charge>0||e.remaining>0
   step(g,e)
   if(busy){
    assert.equal(x,e.p.x);assert.equal(z,e.p.z)
    resting++
   }
  }
  assert.equal(g.shots.length,patterns[kind].count)
  assert.ok(e.run===1&&resting>10)
  const p=e.p.clone()
  for(let i=0;i<134;i++)step(g,e)
  assert.ok(e.p.distanceTo(p)>1)
 }
})
test('Flying wings re-form after a pass and stay separate from the high circling airships',()=>{
 const s=new Simulation({...defaultState(),wave:8})
 for(const k of [2,7]){
  const flight=s.enemies.filter(e=>e.kind===k)
  const lead=flight[0],mates=flight.filter(e=>e.leadId===lead.uid)
  assert.equal(mates.length,2)
  assert.ok(mates.every(e=>e.side===lead.side&&e.p.distanceTo(lead.p)<18))
  assert.equal(mates[0].slot,-mates[1].slot)
  const {g,e}=solo(k)
  let outward=false,loops=0,fired=0
  for(let i=0;i<1700;i++){
   const prev=e.turn,d=step(g,e)
   assert.ok(Math.abs(separation(prev,e.turn))<.045)
   if(e.mode==='break'||e.mode==='withdraw'){
    if(!outward){assert.equal(e.run,fired+1);fired=e.run}
    outward=true
   }else if(outward){
    assert.ok(d>143)
    loops++;outward=false
   }
  }
  assert.ok(loops>=2)
 }
})
test('Coastal vessels gradually turn back, and never drift onto dry land',()=>{
 for(const k of [3,16,17,27,28])for(const a of [.13,1.3,3.01]){
  const {g,e}=solo(k,front(k)+5,a)
  let reversed=false
  for(let i=0;i<1400;i++){
   const prev=e.turn,side=e.side
   step(g,e)
   if(e.side!==side&&e.timer>0)reversed=true
   assert.ok(Math.abs(separation(prev,e.turn))<.061)
   assert.ok(e.p.x>shore(e.p.z,1)+1)
  }
  assert.ok(reversed)
 }
})
test('The crystal support follows damaged allies, stops, heals outside its attack distance and cannot heal itself',()=>{
 let repairs=0
 const {g,e}=solo(15,159,0,name=>{if(name==='mend')repairs++})
 e.hp=e.max*.5
 const friend=spawn(g,0,124,13)
 friend.hp=.4*friend.max
 const initial=e.p.distanceTo(friend.p)
 for(let i=0;i<20;i++)step(g,e)
 assert.ok(e.p.distanceTo(friend.p)<initial&&e.mode==='escort')
 for(let i=0;i<300&&!repairs;i++)step(g,e)
 assert.equal(repairs,1)
 assert.equal(g.shots.length,0)
 assert.ok(Math.abs(friend.hp/friend.max-.52)<.00001)
 assert.equal(e.hp,e.max*.5)
})

test('The plains allow arrivals from both banks of the river and neither column drives across open water',()=>{
 const g=new Simulation(defaultState())
 const ground=g.enemies.filter(e=>!e.air)
 assert.ok(ground.filter(e=>e.across).length>12)
 for(let i=0;i<550;i++){
  const move=.012
  g.distance+=move;g.t+=dt
  for(const e of ground){
   moveEnemy(g,e,dt,move)
   const z=e.p.z+g.distance
   assert.ok(e.across?e.p.x>=farBank(z)+1:e.p.x<shore(z,0)-1)
  }
 }
})
