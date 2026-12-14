import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Director,shotLabel} from '../src/cinema.js'
import {defaultState,archiveOf,readArchive,validateSave,health,archiveLimit} from '../src/rules.js'
import {Engine} from '../src/engine.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {Terrain,height,roofCut} from '../src/terrain.js'
import {presets,snapshot,samePlan} from '../src/deckPlans.js'
import {total} from '../src/ledger.js'
import {Effects} from '../src/effects.js'
import {createSky} from '../src/sky.js'
import {Sound} from '../src/audio.js'
import {vec} from '../src/mesh.js'

const empty=()=>{}
function controller(state=defaultState()){
 const sim=new Simulation(state)
 return Object.assign(Object.create(Engine.prototype),{s:state,sim,paused:true,look:{yaw:.3,zoom:.9,elev:.72},orbitTime:3.1,
  clean:false,cruise:true,fx:{wrecks:[],clear:empty,event:empty},notify:empty,syncSound:empty,sound:{play:empty}})
}

test('Film, manual skip and slow motion are reversible without mutating an existing campaign camera or saved speed',()=>{
 const game=controller(),{s,look,sim,fx}=game
 s.speed=3
 const before=JSON.stringify(s)
 assert.ok(game.cinema())
 assert.equal(game.simulationRate(),3)
 const f=game.film
 const view=f.view(sim,fx,.05,1.77)
 const last=f.shot
 assert.equal(last.type,'city')
 assert.deepEqual(f.view(sim,fx,0,1.77),view)
 f.skip=true;f.view(sim,fx,0,1.77)
 assert.notEqual(f.shot.type,last.type)
 f.slow=true;assert.equal(game.simulationRate(),.35)
 assert.equal(JSON.stringify(s),before)
 assert.ok(!game.startDrill())
 game.takeCamera()
 assert.equal(look,game.look);assert.ok(game.cruise);assert.ok(game.paused)
 assert.equal(game.simulationRate(),3)
 assert.equal(game.orbitTime,3.1);assert.equal(JSON.stringify(s),before)
})
test('Polar exercise uses the night deck and a private copy of terrain and time, then returns to film or campaign',()=>{
 const game=controller(),{s,sim,look}=game
 game.scene=new T.Scene()
 const world=game.world=new Terrain(game.scene,[0,1,2,3].map(()=>new T.Texture()),new T.Texture())
 world.set(1);s.map=1;sim.reset()
 game.light=.6;game.level=1
 sim.advance(.02);sim.bay.hurt(0,98);s.speed=2
 const before=JSON.stringify(s),first=sim.enemies[0],distance=sim.distance
 game.cinema()
 const film=game.film
 film.slow=true
 assert.ok(game.startDrill({polar:true}))
 const g=game.sim
 assert.ok(g.polar&&g.practice&&g.plan.airOnly&&game.world!==world)
 assert.equal(g.state.map,2);assert.equal(g.state.time,0)
 assert.ok(samePlan(g.state,presets[2]))
 assert.notEqual(film,game.film)
 assert.equal(game.simulationRate(),1)
 assert.equal(game.paused,false)
 const shots=[]
 for(let i=0;i<24*32;i++){
  g.advance(1/32)
  game.film.view(g,game.fx,1/32,1.61)
  if(shots.at(-1)!==game.film.shot.type)shots.push(game.film.shot.type)
 }
 assert.deepEqual(shots.slice(0,3),['sky','giant','sky'])
 assert.ok(g.state.kills>0&&g.state.cool>0)
 assert.equal(g.state.tally,null)
 game.stopDrill()
 assert.equal(game.world,world);assert.equal(game.film,film)
 assert.equal(game.sim,sim);assert.equal(game.sim.enemies[0],first);assert.equal(sim.distance,distance)
 assert.equal(game.simulationRate(),.35)
 game.cinema()
 assert.equal(game.look,look);assert.ok(game.cruise&&game.paused)
 assert.equal(JSON.stringify(s),before)
})

test('All director frames remain finite and above terrain for tall, normal and wide viewports',()=>{
 const keys=new Set()
 for(const [wave,map] of [[1,0],[4,4],[8,2],[12,1]]){
  const sim=new Simulation({...defaultState(),wave,record:wave,map}),fx={wrecks:[]}
  for(let n=0;n<75;n++)sim.advance(.032)
  const f=new Director(.81,wave===8)
  for(let j=0;j<20;j++){
   f.skip=true
   for(const aspect of [.46,1.78,2.4]){
    const v=f.view(sim,fx,.025,aspect)
    const {cx,cz,distance:d,yaw,elev,eye}=v
    const x=cx+d*Math.sin(yaw)*Math.cos(elev),z=cz+d*Math.cos(yaw)*Math.cos(elev),y=eye+d*Math.sin(elev)
    assert.ok(Object.values(v).every(Number.isFinite))
    assert.ok(y>height(x,z+sim.distance,map))
    assert.ok(shotLabel(sim,f.shot))
    keys.add(f.shot.type)
   }
  }
 }
 for(const type of ['giant','wing','sea','city','march','salvo','sky','deck'])assert.ok(keys.has(type),type)
 const cut=roofCut({position:vec(114,8,7),aspect:1.55},90,7,1)
 assert.ok(cut(106,7,16)>0);assert.equal(cut(106,57,16),0)
})

test('The camera keeps a destroyed giant in frame, plays one crash and releases its track',()=>{
 const sim=airDrill(new Simulation(defaultState()),empty,true)
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 const f=new Director()
 f.view(sim,fx,0,1.75);f.skip=true;f.view(sim,fx,0,1.75)
 const e=sim.enemies.find(a=>a.uid===f.shot.uid)
 assert.ok(e&&e.kind===19)
 let count=0;fx.onCrash=w=>{count++;assert.equal(w.uid,e.uid)}
 e.hp=0;fx.event('death',e,null,sim)
 const view=f.view(sim,fx,.1,1.75)
 assert.equal(fx.wrecks[0].uid,e.uid)
 assert.ok(f.shot.falling&&shotLabel(sim,f.shot).includes('坠落'))
 for(let i=0;i<12;i++){
  fx.step(.05,0,sim)
  assert.ok(f.view(sim,fx,.05,1.75).focus<=view.focus+1.5)
 }
 for(let i=0;i<125;i++){fx.step(.05,0,sim);f.view(sim,fx,.05,1.75)}
 assert.equal(count,1);assert.equal(fx.wrecks.length,0);assert.notEqual(f.shot.uid,e.uid)
})

test('Moon and polar curtains use the scene clock. Stereo follows the tracked subject',()=>{
 const scene=new T.Scene(),update=createSky(scene),sky=scene.children[0].material.uniforms
 const moon=update(vec(-1,.2,0),new T.Color(),0,0,'晴朗',42,-1,2,1.5*Math.PI)
 assert.ok(moon.y>0&&Math.abs(moon.length()-1)<1e-6);assert.equal(sky.polar.value,1)
 update(vec(-1,.2,0),new T.Color(),1,0,'晴朗',44,1,1,Math.PI*.5)
 assert.equal(sky.polar.value,0);assert.ok(moon.y<0)
 const mix=Object.assign(Object.create(Sound.prototype),{yaw:.31,centerX:90,centerZ:-50})
 assert.equal(mix.lateral(vec(90,0,-50)),0)
 assert.ok(mix.lateral(vec(92,0,-50))>0)
})

test('Six archived outcomes remember the finishing loadout, damage and earnings across refresh without offline steel',()=>{
 let s=defaultState(),g=new Simulation(s)
 for(let i=0;i<160;i++)g.advance(.025)
 const first=structuredClone(s.tally)
 assert.ok(total(first.damage)>0)
 s=readArchive(archiveOf(s));g=new Simulation(s)
 assert.deepEqual(s.tally,first)
 s.coins+=9800;s.earned+=9800
 g.applyPlan(presets[2]);g.workshop(4)
 s.elapsed=59.99;g.advance(.025)
 const row=s.history[0]
 assert.ok(row.changed&&row.won);assert.ok(samePlan(row.plan,presets[2]))
 assert.equal(row.steel+s.tally.steel,s.earned-9800)
 assert.equal(total(row.kills)+total(s.tally.kills),s.kills)
 assert.deepEqual(row.damage,first.damage.map(Math.round))
 assert.equal(row.end,60);assert.equal(row.wave,1)
 const before=structuredClone(row)
 g.applyPlan(presets[0]);g.workshop(4)
 assert.deepEqual(row,before)
 for(let i=0;i<7;i++){s.elapsed=59.995;g.advance(.01)}
 assert.deepEqual(s.history.map(r=>r.wave),[8,7,6,5,4,3])
 const data=archiveOf(s)
 assert.ok(data.length<archiveLimit)
 assert.deepEqual(readArchive(data).history,s.history)
 assert.ok(g.applyPlan(row.plan));assert.equal(samePlan(s,row.plan),true)
})
test('Lost attempts retain their wave and do not duplicate on recovery. Old and invalid archives are handled separately',()=>{
 const s={...defaultState(),wave:9,record:9},g=new Simulation(s)
 s.hp=-5;g.advance(.01)
 assert.ok(s.history[0]&&!s.history[0].won)
 assert.equal(s.history[0].wave,9);assert.equal(s.history[0].hp,0)
 assert.equal(s.wave,7);assert.equal(s.tally,null)
 assert.deepEqual(validateSave(s),s)
 g.advance(4.6);assert.equal(s.hp,health(s));assert.equal(s.history.length,1)
 const old=defaultState()
 delete old.history;delete old.tally
 assert.deepEqual(validateSave(old),defaultState())
 const row=s.history[0]
 for(const change of [{damage:[1,2]},{kills:[1,2,-1]},{end:62},{hp:110},{map:-1},{plan:{...snapshot(s),fit:[]}}]){
  assert.throws(()=>validateSave({...s,history:[{...row,...change}]}))
 }
 assert.throws(()=>validateSave({...s,history:Array(7).fill(row)}))
 assert.throws(()=>validateSave({...s,tally:{...row,wave:1}}))
})
