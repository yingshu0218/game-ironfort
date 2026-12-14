import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {shotLabel} from '../src/cinema.js'
import {Terrain,collapse,terrainSurface} from '../src/terrain.js'
import {Fronts,visualFloor} from '../src/fronts.js'
import {pickRound} from '../src/tracking.js'
import {defaultState} from '../src/rules.js'
import {Engine} from '../src/engine.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {spawn,moveEnemy} from '../src/invasion.js'
import {Sound} from '../src/audio.js'
import {vec} from '../src/mesh.js'

function game(map=0,wave=1){
 const s={...defaultState(),map,wave,record:wave,speed:3}
 const sim=new Simulation(s)
 return Object.assign(Object.create(Engine.prototype),{s,sim,paused:false,look:{yaw:.77,elev:.19,zoom:1.04},
  cruise:true,clean:false,fx:{wrecks:[]},notify(){}})
}
const frame=(g,dt=1/25,aspect=1.77)=>g.film.view(g.sim,g.fx,dt,aspect)
test('Chasing and changing films restore the prior orbit, settings and rate even after an interrupted fly-by',()=>{
 const g=game(),look=g.look
 assert.equal(g.trackRound(),true);assert.ok(g.film.tracking)
 for(let i=0;i<80&&g.film.shot?.type!=='chase';i++){
  g.sim.advance(.025);frame(g,.025)
 }
 assert.equal(g.film.shot.type,'chase')
 assert.equal(g.simulationRate(),.35);g.film.slow=true;assert.equal(g.simulationRate(),.18)
 const b=g.film.shot.b,before=JSON.stringify(g.s)
 assert.ok(g.sim.shots.includes(b))
 assert.deepEqual(frame(g,0),frame(g,0))
 g.film.skip=true;frame(g,0)
 assert.notEqual(g.film.shot.type,'chase')
 assert.ok(g.sim.shots.includes(b))
 g.trackRound()
 assert.ok(!g.film&&g.cruise);assert.equal(g.look,look);assert.equal(g.simulationRate(),3)
 g.cinema();g.trackRound();frame(g,0)
 g.trackRound();frame(g,0);assert.ok(g.film&&!g.film.tracking)
 g.takeCamera()
 assert.equal(JSON.stringify(g.s),before)
 g.exercise={};assert.equal(g.trackRound(),false)
})
test('Each real round stays in frame over six biomes. Observing identical simulation steps cannot change a battle outcome',()=>{
 const seen=new Set(),results=new Set()
 for(const [map,wave] of [[0,1],[1,12],[2,8],[3,5],[4,4],[5,7]]){
  const g=game(map,wave),reference=game(map,wave)
  g.trackRound()
  for(let i=0;i<480;i++){
   const dt=g.simulationRate()/30
   g.sim.advance(dt);reference.sim.advance(dt)
   const aspect=[.46,1.77,2.4][i%3]
   const v=frame(g,1/30,aspect),shot=g.film.shot
   if(shot.type!=='chase')continue
   assert.ok(shotLabel(g.sim,shot))
   const b=shot.b
   seen.add(b.type)
   const {cx,cz,distance:d,yaw,elev,eye,focus,fov}=v
   const cam=new T.PerspectiveCamera(fov,aspect,.4,710)
   cam.position.set(cx+d*Math.sin(yaw)*Math.cos(elev),eye+d*Math.sin(elev),cz+d*Math.cos(yaw)*Math.cos(elev))
   cam.lookAt(cx,focus,cz);cam.updateMatrixWorld()
   const p=shot.pos.clone().project(cam)
   assert.ok(Math.abs(p.x)<.94&&Math.abs(p.y)<.94&&p.z>=-1&&p.z<=1,[map,aspect,p.toArray()])
   assert.ok(cam.position.y>terrainSurface(cam.position.x,cam.position.z+g.sim.distance,map,g.sim.distance))
   if(shot.result){
    results.add(shot.result)
    assert.ok(!g.sim.shots.includes(b))
    if(b.result==='miss')assert.ok(!['直击','波及目标'].includes(shot.result))
   }else assert.ok(g.sim.shots.includes(b)&&b.p.equals(shot.pos))
  }
  assert.deepEqual(g.s,reference.s)
  assert.deepEqual(g.sim.gunnery,reference.sim.gunnery)
 }
 assert.ok(seen.has(1)&&seen.has(7)&&seen.has(6))
 assert.ok(results.has('波及目标')&&(results.has('远空消散')||results.has('空爆未中')))
})
test('Surface captions come from the same collision as damage, including a direct hit, a burst, dry ground and open water',()=>{
 for(const [map,offset,outcome] of [[3,0,'直击'],[3,2.1,'波及目标'],[3,19,'落空'],[1,19,'落入海面']]){
  const g=game(map),{sim}=g
  sim.enemies=[]
  const e=spawn(sim,1.43,91,map===1?3:0)
  const p=e.p.clone();p.x+=offset
  const b={type:1,k:1,target:e,p:vec(2,7,5),start:vec(2,7,5),end:p,lateral:0,age:0,life:1,damage:12,rise:11}
  sim.shots=[b];g.trackRound();frame(g)
  assert.equal(g.film.shot.b,b)
  const before=e.hp
  sim.moveShots(1,0);frame(g)
  assert.equal(g.film.shot.result,outcome)
  assert.equal(e.hp<before,offset<4)
  assert.ok(Math.abs((b.dealt||0)-(before-e.hp))<.00001)
  assert.equal(b.affected||0,Number(offset<4))
  assert.equal(sim.gunnery[1][b.result],1)
 }
})
test('Impact caption totals include every affected actor once and exclude excess damage',()=>{
 const g=game(3).sim,first=spawn(g,.15,91,0),second=spawn(g,.15,91,0)
 g.enemies=[first,second];first.hp=3;second.hp=7
 const p=first.p.clone()
 const b={type:1,k:1,target:first,p:p.clone(),start:p.clone(),end:p,lateral:0,age:0,life:1,damage:120,rise:11}
 g.shots=[b];g.moveShots(1,0)
 assert.equal(b.dealt,10);assert.equal(b.affected,2);assert.equal(b.eliminated,2)
 assert.equal(g.state.kills,2)
})

test('Cancelled shells are released on repair or wave transition. Hostile fire cannot be selected',()=>{
 const g=game(),{sim}=g
 g.trackRound()
 for(let i=0;i<50;i++)sim.advance(.025)
 const f=g.film
 const b=sim.shots.find(b=>b.type===1)
 assert.ok(b)
 sim.shots=[{...b,k:4},{...b,attack:{form:'rocket'}}]
 assert.equal(pickRound(f,sim),undefined)
 sim.shots=[b];frame(g)
 assert.equal(f.shot.b,b)
 sim.shots=[];frame(g)
 assert.notEqual(f.shot.type,'chase')
 sim.shots=[b];f.wait=2;frame(g)
 assert.equal(f.shot.b,b)
 sim.state.wave++;frame(g)
 assert.notEqual(f.shot.type,'chase')
 sim.repair=1;f.wait=4;frame(g);assert.notEqual(f.shot.type,'chase')
})
test('Each impact follows its own tide, ground triangles or tilted air plane. Storage is bounded',()=>{
 const scene=new T.Scene(),fronts=new Fronts(scene),sim=game(1).sim
 const camera={position:vec(23,12,10)}
 const p=vec(40,0,9)
 fronts.add(p,4.6,'sea');fronts.step(.2,1.9);sim.distance+=1.9
 fronts.draw(sim,camera,0)
 assert.equal(fronts.geo.drawRange.count,240)
 const a=fronts.vertices
 for(let j=0;j<82;j++)assert.ok(Math.abs(a.getY(j)-visualFloor(sim,a.getX(j),a.getZ(j)))<.24)
 assert.equal(p.z,9)
 for(let i=0;i<80;i++)fronts.add(vec(0,40,0),3,'cold')
 assert.equal(fronts.events.length,48)
 fronts.step(.24,.09);fronts.draw(sim,camera,0)
 assert.ok(a.array.every(Number.isFinite))
 fronts.step(1,0);fronts.draw(sim,camera,0);assert.equal(fronts.geo.drawRange.count,0)
})
test('A massive walker collapses a distant tower once. Small units and exercises do not destroy campaign scenery',()=>{
 const scene=new T.Scene(),tex=new T.Texture(),world=new Terrain(scene,[tex,tex,tex,tex],tex)
 world.set(4)
 const {sim}=game(4,4)
 let fallen=0
 const building=world.tiles.get(0).skyline.blocks.find(b=>b.top>8)
 sim.props=world.props;sim.nearbyRoofs=world.nearbyRoofs
 assert.ok(sim.nearbyRoofs(building.x,building.z).includes(building))
 const practice=airDrill(sim,()=>{})
 const original=building.hp
 collapse(practice,building);assert.equal(building.hp,original)
 const place=k=>spawn(sim,Math.atan2(building.x,building.z),Math.hypot(building.x,building.z),k)
 const light=place(0);moveEnemy(sim,light,.01,0)
 assert.equal(building.hp,original)
 sim.emit=(name,b)=>{if(name==='collapse'&&b===building)fallen++}
 const large=place(21)
 moveEnemy(sim,large,.01,0);moveEnemy(sim,large,.01,0)
 assert.equal(fallen,1);assert.equal(building.hp,0);assert.equal(sim.state.breaks,0)
 const camera={position:vec(14,32,55),aspect:1.5}
 world.step(0,sim.t+1,1);world.clearView(camera,0)
 assert.ok(building.lift>building.top)
 const near=world.props[0]
 collapse(sim,near);collapse(sim,near);assert.equal(sim.state.breaks,1)
 world.step(0,sim.t+1.1,1);assert.ok(!near.model.visible)
})
test('Cinematic sound follows one real impact and releases the wind mix on pause',()=>{
 const voices=[],fades=[]
 const sound=Object.assign(new Sound(),{prepared:true,enabled:true,voice:(id)=>voices.push(id)})
 const b={type:6,p:vec(0,10,1),life:1}
 sound.wind=[1,2].map(()=>({gain:{cancelScheduledValues(){},setTargetAtTime(v){fades.push(v)}}}))
 sound.travelShot={progress:.65,b,side:1}
 sound.trackingMix(1,false);sound.trackingMix(1.05,false)
 assert.deepEqual(voices,['whistle'])
 sound.play('flak',b,1.4)
 assert.ok(voices.includes('horizon'))
 sound.trackingMix(2,true)
 assert.deepEqual(fades.slice(-2),[.078,.078])
})
