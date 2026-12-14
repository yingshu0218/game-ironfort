import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../src/simulation.js'
import {defaultState,health,power,cost,armor,maps,offline,weatherOf,MAX} from '../src/rules.js'
import {height,shore} from '../src/terrain.js'
import {hardpoints} from '../src/batteries.js'
const tick=(g,n)=>{for(let i=0;i<Math.round(n*40);i++)g.advance(.025)}
test('Upgrade is atomic, capped and never overspends',()=>{
 const s=defaultState(),g=new Simulation(s)
 for(let i=0;i<6;i++){
  const c=cost(s,i)
  s.coins=c-1;assert.equal(g.level(i),false)
  s.coins=c;assert.equal(g.level(i),true);assert.equal(s.coins,0);assert.equal(s.levels[i],4)
 }
 s.levels[3]=MAX;s.coins=Infinity;assert.equal(g.level(3),false)
 assert.ok(armor(s)>.1);assert.equal(health(s),s.hp)
})
test('Switching frames retains health ratio, changes durability and attack',()=>{
 let s=defaultState(),g=new Simulation(s)
 s.hp=6000;let start=power(s,1)
 g.frame(1);assert.equal(s.hp,5000)
 g.frame(2);assert.ok(power(s,1)>start);g.frame(0);assert.equal(s.hp,6000)
})
test('Tactical burst lasts 8s with a 30s cycle',()=>{
 let s=defaultState(),g=new Simulation(s)
 assert.equal(g.overdrive(),true);assert.equal(g.overdrive(),false)
 tick(g,8.05);assert.equal(s.attack,0);assert.ok(s.cool>21)
 tick(g,22);assert.equal(g.overdrive(),true)
})
test('72 independent mounts, land and air on every front, vessels only on coast',()=>{
 assert.equal(hardpoints.length,72)
 for(let i=0;i<maps.length;i++){
  const s=defaultState();s.map=i
  let volley=new Set(),g=new Simulation(s,(name,b)=>{if(name==='muzzle')volley.add(b.k)})
  let kinds=g.enemies.map(e=>e.kind)
  assert.ok(kinds.includes(2));assert.ok(kinds.includes(0));assert.equal(kinds.includes(3),i===1)
  for(const a of [-1,1])for(const b of [-1,1])assert.ok(g.enemies.some(e=>a*e.p.x>0&&b*e.p.z>0))
  tick(g,8)
  for(const k of [0,1,2,3,4])assert.ok(volley.has(k))
  assert.ok(s.kills>0&&s.coins>3840)
  assert.ok(Number.isFinite(s.hp)&&s.hp>0)
  for(let e of g.enemies){
   if(e.kind===3)assert.ok(e.p.x>=shore(e.p.z+g.distance,i))
   assert.ok(Number.isFinite(height(e.p.x,e.p.z,i)))
  }
 }
})
test('Elite wave, field repairs and two-wave fallback',()=>{
 let s=defaultState();s.wave=4;s.elapsed=59.99;s.hp=4000
 let g=new Simulation(s);tick(g,.1);assert.equal(s.wave,5)
 assert.ok(g.enemies.some(e=>e.kind===4));assert.ok(s.hp>5000)
 s.hp=-100;tick(g,.1);assert.equal(s.wave,3);assert.equal(s.fallen,1);tick(g,4.6)
 assert.equal(s.hp,health(s));assert.equal(s.record,5)
})
test('Local salvage capped at eight hours, weather and clock can be held',()=>{
 let s=defaultState(),g=new Simulation(s)
 assert.equal(offline(s,22),0);assert.equal(offline(s,28800),offline(s,72000))
 assert.equal(weatherOf(s,0),'晴朗');assert.equal(weatherOf(s,80),'阵雨')
 s.auto=false;s.time=1300;s.weather=2;tick(g,1)
 assert.equal(s.time,1300);assert.equal(weatherOf(s,0),'飘雪')
})
test('The idle upgrade switch spends only if enabled and affordable',()=>{
 const s=defaultState(),g=new Simulation(s)
 tick(g,6);assert.deepEqual(s.levels,[3,3,3,3,3,3])
 s.autoLevel=true;tick(g,5.1);assert.deepEqual(s.levels,[4,3,3,3,3,3])
 tick(g,25);assert.deepEqual(s.levels,[4,4,4,4,4,4])
 s.autoLevel=false;tick(g,5.1);assert.deepEqual(s.levels,[4,4,4,4,4,4])
})
