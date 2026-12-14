import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Simulation,airDrill} from '../src/simulation.js'
import {front,liveBand,isGiant,isFlyby} from '../src/airspace.js'
import {unitPoint,wakePoint} from '../src/airframe.js'
import {modelScale} from '../src/legions.js'
import {defaultState} from '../src/rules.js'
import {moveEnemy,spawn,heavyArrivals} from '../src/invasion.js'
import {contactColor} from '../src/overview.js'
import {cycleFlight,endFlight,flightCamera} from '../src/flightCam.js'
import {skyLook} from '../src/sky.js'
import {showcase,followCamera} from '../src/showcase.js'
import {Effects} from '../src/effects.js'
import {unitParts,posePart} from '../src/enemies.js'
import {Engine} from '../src/engine.js'

const battle=(wave=1,map=3,emit)=>new Simulation({...defaultState(),wave,record:wave,map},emit)
const giantCount=g=>g.enemies.filter(e=>isGiant(e.kind)&&e.hp>0).length
const vec=()=>new T.Vector3()

test('Two wing slots and the manta dive, cross the road axis and pull up beyond the deck at different time steps',()=>{
 for(const rate of [30,60])for(const kind of [2,7,23])for(const slot of kind===23?[0]:[-1,1]){
  const g=battle(8)
  g.enemies=[]
  const e=spawn(g,0,front(kind)+6,kind,slot)
  let first=0,under=200,over=0,up=0,down=0
  const bands=new Set(),modes=new Set()
  assert.ok(e.p.z>150)
  for(let i=0;i<20*rate;i++){
   g.t+=1/rate
   moveEnemy(g,e,1/rate,0)
   if(!first&&g.shots.length)first=Math.hypot(e.p.x,e.p.z)
   bands.add(liveBand(e));modes.add(e.mode)
   down=Math.min(down,e.vy);up=Math.max(up,e.vy)
   if(Math.abs(e.p.z)<16)under=Math.min(under,e.p.y)
   if(e.p.z< -55&&e.mode==='zoom')over=Math.max(over,e.p.y)
   if(isFlyby(e))assert.ok(Number.isFinite(e.p.y+e.vy+e.bank+e.roll+e.courseZ))
  }
  assert.ok(first>106&&modes.has('cross')&&modes.has('zoom'))
  assert.ok(under>14&&under<38&&over>65&&over-under>38)
  assert.ok(down< -15&&up>15&&bands.size>=2)
 }
})

test('Contact colours use live altitude, including a single craft crossing all three layers',()=>{
 const g=battle(),e=spawn(g,0,170,2,-1)
 const colours=[]
 for(const [y,band] of [[18.999,'低空'],[19,'中空'],[51.99,'中空'],[52,'高空']]){
  e.p.y=y;assert.equal(liveBand(e),band)
  colours.push(contactColor(e))
 }
 assert.equal(new Set(colours).size,3)
 assert.equal(colours[1],colours[2])
})

test('One signature giant opens each mixed wave and only a second can join, even with an elite present',()=>{
 const seen=new Set()
 for(const map of [0,1,4])for(let wave=1;wave<=36;wave++){
  const g=battle(wave,map),p=g.plan,k=18+p.legion
  assert.equal(giantCount(g),p.mono?0:1)
  if(!p.mono){
   assert.equal(p.giant,k)
   assert.ok(p.roster.includes(k)&&!p.kinds.includes(k))
   assert.equal(g.enemies.find(e=>e.kind===k).air,k!==21)
   seen.add(k)
  }
  g.t+=16.9;heavyArrivals(g)
  assert.equal(giantCount(g),p.mono?0:1)
  for(let n=0;n<3;n++){g.t+=18;heavyArrivals(g)}
  assert.equal(giantCount(g),p.mono?0:2)
  if(p.mono)assert.ok(g.enemies.every(e=>e.kind===p.lead))
 }
 assert.equal(seen.size,6)
})

test('The carrier and brood queen launch two independent flyers which actually descend from the parent',()=>{
 for(const [wave,kind,wing] of [[8,19,2],[3,20,9]]){
  const launches=[]
  const g=battle(wave,0,(id,e)=>{if(id==='launchWing')launches.push(e)})
  const parent=g.enemies.find(e=>e.kind===kind)
  for(let i=0;i<250&&!launches.length;i++)g.advance(.025)
  assert.equal(launches.length,2)
  const [a,b]=launches
  assert.ok(a.p.distanceTo(b.p)>5&&a.uid!==b.uid)
  for(const u of launches){
   assert.equal(u.carrier,parent.uid)
   assert.ok(u.kind===wing&&u.p.y>36&&u.vy<0&&u.hp>0)
   assert.ok(g.enemies.includes(u)&&u.p.distanceTo(parent.p)<10)
  }
  const start=b.p.y,hp=parent.hp
  g.damage(a,1e6)
  assert.equal(parent.hp,hp)
  assert.equal(b.hp,b.max)
  for(let i=0;i<100;i++)g.advance(.025)
  assert.ok(b.p.y<start-12)
  assert.ok(!g.enemies.includes(a))
 }
})

test('Six large silhouettes have moving joints and remain finite through the full guide flypast',()=>{
 const base=battle()
 for(let id=0;id<6;id++){
  const k=18+id,g=showcase(base,id,k)
  const layers=unitParts(k,id),obj=new T.Object3D(),box=new T.Box3()
  let motion=0
  for(const l of layers){
   posePart(obj,l,0);obj.updateMatrix()
   l.geo.computeBoundingBox()
   box.union(l.geo.boundingBox.clone().applyMatrix4(obj.matrix))
   const before=obj.matrix.clone()
   posePart(obj,l,.56,.63);obj.updateMatrix()
   if(!obj.matrix.equals(before))motion++
   l.geo.dispose()
  }
  const size=box.getSize(vec()).multiplyScalar(modelScale[k])
  assert.ok(motion>=2&&Math.max(size.x,size.y,size.z)>11)
  const looks=[.47,1.8].map(aspect=>({aspect,look:{yaw:0,elev:.17,zoom:1}}))
  const e=g.enemies[0],ys=[]
  for(let i=0;i<320;i++){
   g.advance(.05);ys.push(e.p.y)
   for(const {look,aspect} of looks){
    const v=followCamera(g,look,aspect)
    assert.ok(Object.values(v).every(Number.isFinite))
    const {distance:d,cx,cz,yaw,elev,eye,focus,fov}=v
    const c=new T.PerspectiveCamera(fov,aspect,.4,420)
    c.position.set(cx+d*Math.sin(yaw)*Math.cos(elev),eye+d*Math.sin(elev),cz+d*Math.cos(yaw)*Math.cos(elev))
    c.lookAt(cx,focus,cz);c.updateMatrixWorld()
    const projected=e.p.clone().add(new T.Vector3(0,k===21?5:0,0)).project(c)
    assert.ok(Math.abs(projected.x)<.45&&Math.abs(projected.y)<.45&&Math.abs(projected.z)<1)
   }
  }
  if(e.air)assert.ok(Math.max(...ys)-Math.min(...ys)>16)
 }
})

test('The flight camera handles a lost target and nested practice, restores orbit and skips an empty stage',()=>{
 const base=battle(8),original=skyLook(.32)
 const game={sim:base,look:original,cruise:true,w:1152,h:720}
 cycleFlight(game)
 assert.equal(game.look.vector,1)
 const big=game.look.target
 assert.equal(base.enemies.find(e=>e.uid===big).kind,19)
 base.enemies.find(e=>e.uid===big).hp=0
 assert.ok(flightCamera(base,game.look,1.6));assert.notEqual(game.look.target,big)
 cycleFlight(game)
 assert.equal(game.look.vector,2)
 const selected=game.look
 const noop=()=>{}
 Object.assign(game,{fx:{clear:noop},s:base.state,syncSound:noop,sound:{play:noop},notify:noop})
 base.t=120
 assert.ok(Engine.prototype.startDrill.call(game))
 const sky=game.look
 cycleFlight(game);cycleFlight(game);cycleFlight(game)
 assert.equal(game.look,sky);assert.equal(game.cruise,true)
 assert.equal(game.sim.plan.nextGiant,137)
 Engine.prototype.stopDrill.call(game)
 assert.equal(game.look,selected);assert.equal(game.cruise,false)
 cycleFlight(game);assert.equal(game.look,original);assert.equal(game.cruise,true)
 game.sim=battle(2);cycleFlight(game);assert.equal(game.look.vector,2)
 game.sim.enemies=[];assert.equal(flightCamera(game.sim,game.look,1.5),null)
 endFlight(game);assert.equal(game.look,original)
 game.sim=battle(7);cycleFlight(game);assert.equal(game.look,original)
})

test('Wing ribbons start at the actual tilted mesh anchors and falling giants shed debris in successive pulses',()=>{
 const g=battle(8),e=g.enemies.find(e=>e.kind===19)
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 e.turn=1.89;e.bank=.37;e.roll=.78
 const obj=new T.Object3D()
 obj.position.copy(e.p);obj.scale.setScalar(modelScale[19])
 obj.rotation.set(e.bank,e.turn,e.roll,'YXZ');obj.updateMatrix()
 const target=new T.Vector3(-3.02,-.095,-1.87).applyMatrix4(obj.matrix)
 assert.ok(target.distanceTo(unitPoint(e,-3.02,-.095,-1.87,vec()))<1e-6)
 assert.ok(target.distanceTo(wakePoint(e,-1,vec(),true))<1e-6)
 fx.event('death',e,null,g)
 g.enemies=[]
 const w=fx.wrecks[0]
 for(let i=0;i<13;i++)fx.step(.025,0,g)
 assert.equal(w.pulses,1)
 for(let i=0;i<72;i++)fx.step(.025,0,g)
 assert.ok(w.giant&&w.pulses===4&&fx.scraps.length>=20)
 for(let i=0;i<220;i++)fx.step(.025,0,g)
 assert.equal(fx.wrecks.length,0)
})
