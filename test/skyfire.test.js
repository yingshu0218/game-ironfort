import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {Simulation,airDrill} from '../src/simulation.js'
import {defaultState} from '../src/rules.js'
import {spawn} from '../src/invasion.js'
import {vec} from '../src/mesh.js'
import {flightCounts,lineGlow} from '../src/skyfire.js'
import {Engine} from '../src/engine.js'
import {Director,shotLabel} from '../src/cinema.js'
import {terrainSurface} from '../src/terrain.js'
import {lockRound,releaseRound,chaseLabel} from '../src/tracking.js'
import {Effects} from '../src/effects.js'
import {Sound} from '../src/audio.js'

const empty=()=>{}
function lineup(type){
 const events=[]
 const g=new Simulation(defaultState(),name=>events.push(name))
 g.enemies=[]
 const m=g.guns.find(a=>a.type===type),e=spawn(g,0,62,2)
 e.p.set(m.x,m.y,m.z+62)
 m.focus=e;m.pitch=m.yaw=0
 g.scatter=()=>0
 g.shoot(m)
 const b=g.shots[0]
 g.shots.length=1;e.committed=b.damage
 e.p.x+=42
 events.length=0
 return {g,e,b,events}
}
const total=r=>r.direct+r.burst+r.miss

test('Each family crosses an empty formation in one line and fades beyond the outer edge without a false flash',()=>{
 for(const type of [2,5,6,8]){
  const {g,e,b,events}=lineup(type)
  const length=b.start.distanceTo(b.end)
  assert.ok(length>300&&length<360)
  assert.equal(b.antiAir,true)
  const o=b.start.clone(),axis=b.end.clone().sub(o).normalize()
  g.moveShots(b.crossing+.001,.05)
  assert.equal(e.committed,0);assert.equal(total(g.aa),0)
  assert.deepEqual(flightCounts(g),{active:1,passed:1})
  assert.equal(lineGlow(b),1)
  e.committed=512
  const speed=length/b.life
  e.p.x-=8;e.p.y+=26
  for(const t of [.4,.72,.8,.9,.95,.99,1.01]){
   const dt=b.life*t-b.age
   g.moveShots(dt,0)
   const expect=o.clone().addScaledVector(axis,Math.min(length,b.age*speed))
   expect.z-=.05
   assert.ok(expect.distanceTo(b.p)<1e-7)
   if(t<1)assert.equal(total(g.aa),0)
   if(t<=.72)assert.equal(lineGlow(b),1)
   else if(t>.85&&t<1)assert.ok(lineGlow(b)<1&&lineGlow(b)>0)
  }
  assert.equal(b.result,'miss');assert.equal(lineGlow(b),0)
  assert.deepEqual(events,[]);assert.equal(e.hp,e.max);assert.equal(e.committed,512)
  assert.deepEqual(g.aa,{direct:0,burst:0,miss:1});assert.equal(g.airGuns[type].miss,1)
  assert.deepEqual(flightCounts(g),{active:0,passed:0})
 }
})
test('Flying on through a gap can hit a later craft. Short and long frames agree, even for the area types',()=>{
 for(const type of [2,5,6,8])for(const step of [.016,.085,3]){
  const {b,g,e,events}=lineup(type)
  const f=spawn(g,0,170,7)
  f.p.copy(b.start);f.p.z+=170
  const rear=spawn(g,0,210,7)
  rear.p.copy(b.start);rear.p.z+=210
  for(let i=0;i<200&&g.shots.length;i++)g.moveShots(step,0)
  assert.equal(b.direct,f);assert.ok(b.passed)
  assert.equal(e.hp,e.max);assert.equal(rear.hp,rear.max)
  assert.ok(f.hp<f.max&&b.p.distanceTo(b.start)>165)
  assert.equal(events.filter(a=>a==='impact'||a==='flak').length,1)
  assert.equal(g.followOn,1);assert.deepEqual(g.aa,{direct:1,burst:0,miss:0})
  assert.deepEqual(g.aa,g.airGuns[type])
  g.clearReport()
  assert.equal(g.followOn,0);assert.ok(!g.airGuns.some(total))
 }
})
test('An earlier area contact takes precedence over a later direct hit during a single variable-length frame',()=>{
 const {b,g}=lineup(6)
 const close=spawn(g,0,60,9),late=spawn(g,0,200,7)
 close.p.lerpVectors(b.start,b.end,b.crossing/b.life);close.p.x+=2.68
 late.p.copy(b.start);late.p.z+=200
 g.moveShots(2.84,0)
 assert.equal(b.result,'burst');assert.ok(close.hp<close.max)
 assert.equal(late.hp,late.max);assert.equal(g.followOn,0)
 assert.ok(!b.passed&&b.affected===1)
})
test('The motion trail and its emitted light dim together. The chase distinguishes a fly-through from a detonation',()=>{
 const {b,g}=lineup(6)
 const cam=new T.PerspectiveCamera(51,1.78,.4,750),fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 fx.pixels=720;fx.detail=1
 const f=new Director(.3)
 lockRound(f,g,b)
 let last=Infinity
 for(const t of [.75,.88,.95,.99]){
  g.moveShots(b.life*t-b.age,0)
  assert.equal(releaseRound(f,g,.025),false)
  assert.match(chaseLabel(f.shot),/飞越机群/)
  cam.position.copy(b.p);cam.position.x+=32;cam.lookAt(b.p);cam.updateMatrixWorld()
  fx.draw(g,cam,1)
  assert.ok(fx.traces.g.drawRange.count>0)
  const power=fx.traces.color.getW(0)
  assert.ok(power>0&&power<last)
  last=power
 }
 g.moveShots(.2,0)
 releaseRound(f,g,.025);assert.match(chaseLabel(f.shot),/远空消散/)
 assert.equal(fx.barrage.bursts.length,0);fx.illumination.dispose()
})
test('The canopy director and its slow-motion view are reversible in battle, over another film and in an air exercise',()=>{
 const s=defaultState(),base=new Simulation(s)
 const game=Object.assign(Object.create(Engine.prototype),{s,sim:base,look:{yaw:1},cruise:true,clean:true,
  notify:empty,fx:{wrecks:[],step:empty,clear:empty,event:empty},sound:{play:empty},syncSound:empty})
 const before=JSON.stringify(s),look=game.look
 game.cinema()
 const original=game.film
 assert.ok(game.skyWatch());assert.ok(game.film.skyWatch)
 assert.ok(game.cinema());assert.equal(game.film,original)
 game.cinema();assert.equal(game.look,look)
 game.startDrill();assert.ok(game.skyWatch())
 const drill=game.sim
 const other=airDrill(new Simulation(defaultState()))
 const labels=new Set()
 game.film.slow=true;assert.equal(game.simulationRate(),.35)
 for(let i=0;i<24*30;i++){
  const dt=1/30
  game.advance(dt);other.advance(dt)
  const v=game.film.view(drill,game.fx,dt,[1.78,.48,2.4][i%3])
  assert.ok(Object.values(v).every(Number.isFinite))
  const x=v.cx+v.distance*Math.sin(v.yaw),z=v.cz+v.distance*Math.cos(v.yaw)
  assert.ok(v.eye>terrainSurface(x,z+drill.distance,drill.state.map,drill.distance))
  labels.add(shotLabel(drill,game.film.shot))
 }
 assert.ok(labels.has('机群穿越')&&labels.has('侧翼长镜')&&labels.has('远空回望')&&labels.has('仰望弹幕'))
 assert.deepEqual(drill.aa,other.aa);assert.deepEqual(drill.state,other.state)
 assert.ok(drill.aa.miss/total(drill.aa)>.65)
 assert.ok(drill.followOn>0)
 assert.equal(total(drill.aa),drill.airGuns.reduce((n,r)=>n+total(r),0))
 game.cinema();assert.ok(!game.film&&game.exercise)
 game.stopDrill()
 assert.equal(game.sim,base);assert.equal(game.look,look);assert.ok(game.cruise&&game.clean)
 assert.equal(JSON.stringify(s),before)
})
test('Passing sounds follow the side of the nearest actual tracer, respect mute and never stack per frame',()=>{
 const out=[],sound=Object.assign(new Sound(),{prepared:true,enabled:true,voice:(...a)=>out.push(a)})
 const {b}=lineup(5)
 b.passed=true;b.p.copy(b.start);b.p.x+=3
 const second={...b,p:b.p.clone(),end:b.start.clone().add(vec(100,0,0))}
 sound.flyBy([b,second],vec(500,5,23),0,1)
 assert.equal(out.length,0)
 sound.flyBy([b,second],b.p,1,1)
 assert.equal(out.length,2)
 assert.ok(out[0][2]>0&&out[0][6]<0)
 sound.flyBy([second],b.p,0,1.1);assert.equal(out.length,2)
 sound.flyBy([second],b.p,0,1.6);assert.ok(out[2][2]<0&&out[2][6]>0)
 sound.enabled=false;sound.flyBy([b],b.p,1,3)
 assert.equal(out.length,4)
})

test('The previous wave leaves only harmless fading paths. They scroll, expire and never enter the new report',()=>{
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 const {g,b}=lineup(8)
 g.emit=(id,a,size)=>fx.event(id,a,size,g)
 g.moveShots(b.crossing+.06,0)
 const prev=b.age,point=b.p.clone()
 g.guns=[];g.state.elapsed=59.99
 g.advance(.025)
 assert.equal(fx.barrage.flyovers.length,1)
 const ghost=fx.barrage.flyovers[0]
 assert.ok(ghost.target==null&&ghost.damage==null&&!g.shots.includes(ghost))
 fx.step(.05,.4,g)
 const p=b.start.clone().lerp(b.end,(prev+.05)/b.life)
 p.z-=.4
 assert.ok(p.distanceTo(ghost.p)<.00001&&b.p.equals(point))
 assert.equal(total(g.aa),0)
 for(let i=0;i<25;i++)fx.barrage.step(g,.1,0)
 assert.equal(fx.barrage.flyovers.length,0)
 fx.barrage.carry([b]);fx.clear()
 assert.equal(fx.barrage.flyovers.length,0)
})
