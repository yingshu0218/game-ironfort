import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {defaultState,frames} from '../src/rules.js'
import {Simulation} from '../src/simulation.js'
import {spawn,moveEnemy} from '../src/invasion.js'
import {planar,convoy} from '../src/inertia.js'
import {isSea} from '../src/legions.js'
import {Effects} from '../src/effects.js'
import {vec} from '../src/mesh.js'
import {waterHeight,waterAt,waterline,chop} from '../src/waves.js'
import {createWater} from '../src/ocean.js'
import {surfaceY} from '../src/projectiles.js'
import {fleetDrill,fleetCamera} from '../src/showcase.js'
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' != '+y)
function empty(map=3,chassis=0){
 const g=new Simulation({...defaultState(),map,chassis})
 g.next=999;g.enemies=[]
 return g
}

test('Momentum persists through a reversal in every role and helm acceleration is bounded',()=>{
 for(let k=0;k<33;k++){
  const g=empty(isSea(k)?1:3)
  const e=spawn(g,1.4,112,k),x=e.p.x,z=e.p.z,u=e.vx,v=e.vz
  const turn=e.turn
  planar(g,e,-u/e.speed,-v/e.speed,.025,false)
  assert.ok((e.p.x-x)*u+(e.p.z-z)*v>0)
  assert.ok(e.velocity>Math.hypot(u,v)*.79)
  assert.ok(Math.abs(e.turn-turn)<.012)
  assert.ok(Number.isFinite(e.thrust+e.lateral+e.yawRate+e.gait))
 }
})

test('Heavy movers decelerate for multiple ticks before parking and increase speed progressively afterwards',()=>{
 for(const k of [1,4,10,11,12,15]){
  const g=empty(),e=spawn(g,1.3,95,k)
  e.fire=0
  let moving=0
  for(let i=0;i<80&&e.windup===0;i++){
   const v=e.velocity
   moveEnemy(g,e,.025,0)
   if(e.braking){
    assert.ok(e.velocity<v&&e.velocity>0);moving++
    assert.equal(e.windup,0)
   }
  }
  assert.ok(moving>=12,'brake '+k)
  assert.equal(e.velocity,0)
  assert.ok(e.windup>0)
  planar(g,e,-1,0,.025,false)
  assert.ok(e.velocity>0&&e.velocity<e.speed*.07)
 }
})

test('A turning vessel retains transverse drift and its body heels in response to the turn',()=>{
 for(const k of [3,16,17,27,28,29]){
  const g=empty(1),e=spawn(g,Math.PI/2,112,k)
  const y=[],roll=[]
  let slip=0
  for(let i=0;i<192;i++){
   g.t+=.025
   moveEnemy(g,e,.025,0)
   const cross=e.vx*Math.cos(e.turn)-e.vz*Math.sin(e.turn)
   slip=Math.max(slip,Math.abs(cross))
   y.push(e.p.y);roll.push(e.roll)
  }
  assert.ok(slip>.16)
  assert.ok(Math.max(...y)-Math.min(...y)>.16)
  const swing=Math.max(...roll)-Math.min(...roll)
  if(k===29)assert.ok(swing>.03&&swing<.13)
  else assert.ok(swing>.08)
 }
})

test('Close hulls exchange momentum in the closing direction with the heavier one yielding less',()=>{
 const g=empty(1)
 const a=spawn(g,1,100,17),b=spawn(g,1,100,16)
 a.p.set(40,0,8);b.p.set(40,0,13.16)
 a.vx=b.vx=2;a.vz=4;b.vz=-6
 convoy(g,.025)
 assert.ok(a.vz<4&&b.vz>-6&&4-a.vz<b.vz+6)
 near(a.mass*a.vz+b.mass*b.vz,4*a.mass-6*b.mass)
 near(a.vx,2);near(b.vx,2)
})

test('The city has a chassis-specific startup ramp, slows for its braces and rolls out after release',()=>{
 for(const i of [0,1,2]){
  const g=empty(3,i);g.guns=[]
  g.advance(.025)
  const initial=g.forwardSpeed
  assert.ok(initial>0&&initial<.04)
  for(let n=0;n<115;n++)g.advance(.025)
  near(g.forwardSpeed,frames[i][3])
  assert.ok(g.frame((i+1)%3))
  for(let n=0;n<12;n++)g.advance(.025)
  assert.ok(g.forwardSpeed>0&&g.forwardSpeed<frames[i][3])
  for(let n=0;n<21;n++)g.advance(.025)
  const stopped=g.distance
  assert.equal(g.forwardSpeed,0)
  for(let n=0;n<95;n++)g.advance(.025)
  near(stopped,g.distance)
  for(let n=0;n<48;n++)g.advance(.025)
  assert.ok(g.distance>stopped&&g.forwardSpeed<frames[(i+1)%3][3])
 }
})

test('An interrupted repair craft keeps its tangent, then settles into the hangar',()=>{
 const g=empty(),bay=g.bay
 bay.hurt(22,71);bay.step(.01)
 const d=bay.drones.find(d=>d.id===22)
 for(let n=0;n<22;n++)bay.step(.01)
 const before=d.v.clone(),pos=d.pos.clone()
 assert.ok(before.length()>1)
 bay.release(22);bay.fix(22,999);bay.step(.002)
 assert.ok(d.pos.clone().sub(pos).dot(before)>0)
 assert.ok(d.v.distanceTo(before)<.28)
 for(let i=0;i<100;i++)bay.step(.025)
 near(d.v.length(),0);near(d.pos.distanceTo(d.home),0)
})

test('A downed flyer carries its current horizontal velocity and attitude into free fall',()=>{
 const g=empty(),e=spawn(g,1.2,110,2)
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 e.vx=11;e.vz=-8;e.roll=-.75;e.bank=-.1
 fx.event('death',e,null,g)
 const debris=fx.wrecks[0]
 near(debris.v.x,11);near(debris.v.z,-8);near(debris.roll,e.roll)
 fx.step(.025,0,g)
 assert.ok(debris.p.x>e.p.x&&debris.p.z<e.p.z&&debris.v.x<11)
})

test('Waves share coordinates with water contacts and respond gradually to weather; the river stays lower',()=>{
 const g=empty(1),x=37,z=6,t=3
 const a=waterHeight(x,z,t)
 g.distance=11;g.t=t
 near(a,waterAt(g,x,z-g.distance))
 near(surfaceY(vec(x,0,z-g.distance),g),a+.13)
 g.state.weather=1;g.advance(.025)
 assert.ok(g.rough>1&&g.rough<chop('阵雨'))
 for(let i=0;i<240;i++)g.advance(.025)
 assert.ok(g.rough>1.37)
 let sea=0,river=0
 for(let i=0;i<210;i++){
  sea+=Math.abs(waterHeight(x,z,i*.1)-waterline)
  river+=Math.abs(waterHeight(23,z,i*.1,0)-waterline)
 }
 assert.ok(sea>river*4)
})

test('Wake samples stay in world space after loss, rings expire, the GPU pass restores the previous render target',()=>{
 const g=empty(1),surface=createWater()
 surface.prepare(1,false)
 const e=spawn(g,1.22,152,16)
 for(let i=0;i<28;i++)g.advance(.025)
 const first=g.wakes.tracks.get(e.uid)[0],z=first.z
 g.wakes.impact(g,e.p,1)
 g.enemies=[]
 const prev={},targets=[],camera=vec(41,7,93)
 const renderer={getRenderTarget:()=>prev,setRenderTarget:t=>targets.push(t),render(scene){
  assert.equal(scene.children.length,1)
 }}
 surface.updateWater(g,camera,renderer)
 const f=surface.field
 assert.ok(f.count>3&&f.count===f.geo.instanceCount)
 assert.equal(targets[0],f.target);assert.equal(targets[1],prev)
 surface.updateWater(g,camera,renderer);assert.equal(targets.length,2)
 g.advance(.025);near(first.z,z)
 for(let i=0;i<208;i++)g.advance(.025)
 assert.equal(g.wakes.tracks.size,0);assert.equal(g.wakes.rings.length,0)
 surface.updateWater(g,camera,renderer);assert.equal(f.count,0)
 const normal=surface.geometry.attributes.position.count
 surface.prepare(1,true)
 assert.ok(surface.geometry.attributes.position.count<normal&&normal>90000)
 surface.geometry.dispose();surface.material.dispose()
})

test('The 24-second fleet drill keeps all six tracking modes and leaves the campaign untouched',()=>{
 const base=empty(4),prior=JSON.stringify(base.state)
 const g=fleetDrill(base,()=>{})
 const looks=[17,3,16,27,28,29].map(hull=>({hull,elev:.192,yaw:0,zoom:1}))
 assert.equal(g.state.map,1);assert.equal(g.showcase.duration,24)
 assert.deepEqual(new Set(g.enemies.filter(e=>e.water).map(e=>e.kind)),new Set(looks.map(l=>l.hull)))
 let returns=0,attacks=0
 for(let i=0;i<960;i++){
  g.advance(.025)
  if(i%4)continue
  for(const look of looks){
   const view=fleetCamera(g,look,i%8?16/9:375/800)
   assert.ok(view&&Object.values(view).every(Number.isFinite))
   assert.ok(g.enemies.some(e=>e.uid===look.target&&e.water))
  }
  for(const shot of g.shots)if(shot.attack)attacks++;else returns++
 }
 assert.ok(attacks&&returns&&g.state.kills>0)
 assert.equal(JSON.stringify(base.state),prior)
 assert.equal(base.t,0);assert.equal(base.enemies.length,0)
})
