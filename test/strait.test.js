import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {Engine} from '../src/engine.js'
import {Simulation} from '../src/simulation.js'
import {defaultState} from '../src/rules.js'
import {Director,shotLabel} from '../src/cinema.js'
import {Terrain,height} from '../src/terrain.js'
import {presets,samePlan,snapshot} from '../src/deckPlans.js'
import {Firelight,sources,tones,lightMapUniform} from '../src/firelight.js'
import {Effects} from '../src/effects.js'
import {vec} from '../src/mesh.js'

const empty=()=>{}
function controller(map=1,chassis=0){
 const s={...defaultState(),...snapshot(presets[2]),map,chassis,droneLevel:15,regenLevel:12}
 const scene=new T.Scene(),world=new Terrain(scene,[0,1,2,3].map(()=>new T.Texture()),new T.Texture())
 world.set(map)
 return Object.assign(Object.create(Engine.prototype),{s,scene,world,sim:new Simulation(s),
  light:.49,level:2,paused:true,look:{yaw:.3,zoom:.9,elev:.72},orbitTime:3.1,
  clean:false,cruise:true,fx:{wrecks:[],clear:empty,event:empty,step:empty},
  notify:empty,syncSound:empty,sound:{play:empty}})
}

test('Full night run keeps its four turrets separate, six cuts above terrain and the original coast untouched',()=>{
 const game=controller(1,2)
 const {s,sim,look,world}=game
 sim.distance=230;sim.advance(.02);sim.bay.hurt(1,98)
 const before=JSON.stringify(s)
 game.cinema()
 const film=game.film
 film.slow=true
 assert.ok(game.startDrill({strait:true}))
 const g=game.sim
 assert.ok(g.strait&&g.practice&&g.state.chassis===2&&game.world!==world)
 assert.equal(g.showcase.duration,30)
 assert.ok(samePlan(g.state,presets[0]))
 assert.equal(g.guns.filter(t=>t.type===1).length,4)
 assert.ok(g.enemies.some(e=>e.water)&&g.enemies.some(e=>e.air))
 assert.equal(g.state.map,1);assert.equal(g.state.time,1314)
 assert.equal(game.simulationRate(),1)
 const views=[game.film,new Director(.35,true),new Director(.51)]
 const cuts=new Set(),sizes=[1.78,.46,2.4]
 let overdrive=false,reinforced=false
 for(let i=0;i<1200;i++){
  for(const [j,d] of views.entries()){
   const q=d.view(g,game.fx,.025,sizes[j])
   assert.ok(Object.values(q).every(Number.isFinite))
   const x=q.cx+Math.sin(q.yaw)*Math.cos(q.elev)*q.distance
   const z=q.cz+Math.cos(q.yaw)*Math.cos(q.elev)*q.distance
   const y=q.eye+Math.sin(q.elev)*q.distance
   assert.ok(y>height(x,z+g.distance,g.state.map))
   cuts.add(shotLabel(g,d.shot))
  }
  game.advance(.025)
  if(g.state.attack>0)overdrive=true
  if(i>=380&&g.enemies.some(e=>e.kind===23))reinforced=true
 }
 assert.deepEqual([...cuts],['岸线齐射','舰队交锋','主甲板','交叉火网','掠浪追击','海峡全景'])
 assert.ok(overdrive&&reinforced)
 assert.ok(g.state.kills>0&&g.state.hp>0)
 for(const t of g.guns.filter(t=>t.type===1))assert.ok(g.mountStats[t.id].rounds>=3)
 game.finishDrill()
 assert.equal(game.sim,sim);assert.equal(game.film,film);assert.equal(game.world,world)
 assert.equal(game.simulationRate(),.35);assert.ok(game.paused)
 game.cinema()
 assert.equal(game.look,look);assert.equal(JSON.stringify(s),before)
})
test('Repeated night films can be skipped, slowed, hidden and exited without stacking temporary worlds',()=>{
 for(const mode of ['strait','polar']){
  const game=controller(3,1)
  const {s,sim,world}=game,before=JSON.stringify(s)
  assert.ok(game.startDrill({[mode]:true}))
  const stage=game.world,original=game.exercise,children=game.scene.children.length
  game.clean=true;game.film.slow=true;game.film.repeat=true
  for(let i=0;i<3;i++){
   const prev=game.sim
   game.advance(.025)
   game.film.view(game.sim,game.fx,.025,1.77)
   game.film.skip=true
   game.film.view(game.sim,game.fx,.025,1.77)
   assert.equal(game.film.take,2)
   game.finishDrill()
   assert.ok(game.sim!==prev&&game.sim[mode])
   assert.equal(game.exercise,original)
   assert.equal(game.world,stage);assert.equal(game.scene.children.length,children)
   assert.ok(game.clean&&game.film.slow&&game.film.repeat)
   assert.equal(game.sim.state.elapsed,0)
  }
  game.takeCamera()
  assert.equal(game.sim,sim);assert.equal(game.world,world);assert.equal(game.exercise,null)
  assert.equal(JSON.stringify(s),before)
 }
})
const peak=(arr,lo,hi)=>{
 let idx=lo
 for(let i=lo;i<hi;i+=4)if(arr[i]>arr[idx])idx=i
 return idx
}
test('Low travelling light remains anchored, but the specular crest moves with the eye. No stale light after clearing or resizing',()=>{
 const light=new Firelight(),point=vec(51,5,0)
 const sim={state:{map:1},shots:[{p:point,type:1,age:.01}],enemies:[]}
 const host={detail:0,flashes:[],wrecks:[]},camera={position:vec(23,5,0)}
 const update=(mode=1)=>light.update(sim,host,camera,.4,mode)
 update()
 const data=light.pixels,mid=256*256*4
 assert.equal(lightMapUniform.value,light.tex)
 const floor=peak(data,0,mid),a=peak(data,mid,data.length)
 assert.ok(data[floor]>0&&data[a]>0&&data[a]>data[a+2])
 const normal=data[floor]
 camera.position.x=58;update()
 const b=peak(data,mid,data.length)
 assert.ok((b/4%256)-(a/4%256)>15)
 assert.equal(floor,peak(data,0,mid))
 update(0);assert.ok(data[floor]<normal)
 update(2);assert.ok(data[floor]>normal)
 sim.state.map=2;update()
 assert.ok(!data.subarray(mid).some(Boolean))
 assert.ok(data[floor]>0)
 host.detail=2;sim.shots=[];update()
 assert.equal(light.pixels.length,data.length/4)
 assert.ok(!light.pixels.some(Boolean));light.dispose()
 assert.equal(lightMapUniform.value,null)
})
test('Flares select the five strongest nearby coloured sources and release each one on expiry',()=>{
 const light=new Firelight(),sim={state:{map:4},shots:[],enemies:[]}
 const flashes=Array.from({length:14},(_,i)=>({p:vec(68-i*5,0,0),w:2,life:.3,tint:[.1,.2,1]}))
 const update=()=>light.update(sim,{detail:1,flashes,wrecks:[]},{position:vec()},.3,1)
 update()
 assert.equal(sources[0].x,3);assert.equal(sources[4].x,23)
 assert.ok(tones.every(c=>c.z===1&&c.x===.1))
 flashes.length=0;update()
 assert.ok(sources.every(c=>c.w===0));assert.ok(tones.every(c=>!c.lengthSq()))
 light.dispose()
})
test('A launch produces one expanding front per turret. The drifting smoke outlives the light without dealing damage',()=>{
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 const sim=new Simulation(defaultState()),before=JSON.stringify(sim.state)
 const cam=new T.PerspectiveCamera(42,1.78,.4,1400)
 cam.position.set(1,14,30);cam.lookAt(0,7,0);cam.updateMatrixWorld()
 fx.detail=0;fx.pixels=720
 for(const lateral of [-1,0,1]){
  const shot={type:1,k:1,p:vec(lateral,3,7),end:vec(110,1,39),rise:7,lateral}
  fx.event('muzzle',shot,null,sim)
 }
 assert.equal(fx.barrage.waves.length,1)
 for(let i=0;i<80;i++)fx.barrage.finish({type:6,p:vec(47,24,17)},sim)
 assert.equal(fx.barrage.cinders.length,48)
 for(const time of [.08,.32,1,2.4]){
  sim.t=time;sim.distance=time*3;fx.barrage.step(sim)
  fx.draw(sim,cam,.3)
  assert.ok(fx.puff.pos.array.every(Number.isFinite))
  if(time>1)assert.equal(fx.barrage.cinders.length,0)
  if(time===1){
   assert.equal(fx.barrage.waves.length,0)
   assert.equal(fx.barrage.cinders.length,48)
   assert.equal(fx.barrage.bursts.length,0)
  }
 }
 fx.clear();fx.illumination.dispose()
 assert.equal(JSON.stringify(sim.state),before)
})

test('A reflected flash is visible even if the source itself is above the view. Turning away clears it',()=>{
 const light=new Firelight(),cam=new T.PerspectiveCamera(26,1.77,.4,900)
 cam.position.set(12,5,0);cam.lookAt(50,0,0)
 const p=vec(136,23,0)
 const sim={state:{map:1},shots:[{p,type:1,age:.01}],enemies:[]}
 const samples=()=>{
  light.update(sim,{detail:0,flashes:[],wrecks:[]},cam,.29,1)
  return light.pixels.subarray(4*light.size**2).some(Boolean)
 }
 assert.ok(samples())
 assert.ok(p.clone().project(cam).y>1)
 cam.lookAt(-50,0,0);assert.ok(!samples())
 cam.lookAt(50,0,0);assert.ok(samples())
 light.dispose()
})
