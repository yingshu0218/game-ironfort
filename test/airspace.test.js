import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {defaultState} from '../src/rules.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {entryRange,flightName,front} from '../src/airspace.js'
import {spawn,deployFormation,reinforcements,moveEnemy} from '../src/invasion.js'
import {skyLook,mapLook,homeLook,composition,createSky} from '../src/sky.js'
import {Terrain} from '../src/terrain.js'
import {Vapor} from '../src/vapor.js'

const radius=e=>Math.hypot(e.p.x,e.p.z)
function battle(map=3,wave=8){
 return new Simulation({...defaultState(),wave,record:wave,map})
}
function camera(look,aspect=16/9){
 const {distance:d,eye,focus,fov}=composition(look,aspect)
 const {yaw,elev}=look
 const c=new T.PerspectiveCamera(fov,aspect,.4,Math.max(400,d+353))
 c.position.set(d*Math.sin(yaw)*Math.cos(elev),d*Math.sin(elev)+eye,d*Math.cos(yaw)*Math.cos(elev))
 c.lookAt(0,focus,0);c.updateMatrixWorld()
 return c
}

test('All 33 units enter from the expanded perimeter on opening, reinforcement and timed arrivals',()=>{
 const seen=new Set()
 for(let map=0;map<6;map++)for(let wave=1;wave<=36;wave++){
  const g=battle(map,wave)
  reinforcements(g)
  deployFormation(g,0);deployFormation(g,map===1?2:1)
  for(const e of g.enemies){
   seen.add(e.kind)
   const d=radius(e)
   assert.ok(d>=front(e.kind)-.001&&d<=entryRange[1])
   assert.ok(d>=entryRange[0]-.001&&d>=125.999)
   if(e.air&&flightName(e.kind)!=='低空')assert.ok(d>=166.999)
   if(e.kind===5)assert.ok(d>=203.999)
  }
 }
 assert.equal(seen.size,33)
})

test('Six flight profiles attack at distinct distances, pitch and bank, then turn beyond the old boundary',()=>{
 const records={}
 for(const kind of [2,5,7,9,12,14]){
  const g=battle();g.enemies=[]
  const e=spawn(g,1.3,front(kind)+6,kind),path=[]
  let first=0
  for(let i=0;i<1500;i++){
   g.t+=.025
   moveEnemy(g,e,.025,0)
   if(g.shots.length&&!first)first=radius(e)
   path.push({d:radius(e),y:e.p.y,mode:e.mode,roll:e.roll,pitch:e.bank})
  }
  assert.ok(first>0&&path.every(a=>Number.isFinite(a.d+a.y+a.roll+a.pitch)))
  records[kind]={path,first,high:Math.max(...path.map(a=>a.y)),low:Math.min(...path.map(a=>a.y)),closest:Math.min(...path.map(a=>a.d))}
 }
 const jet=records[2],heavy=records[5],fast=records[7]
 for(const k of [9,12])assert.ok(records[k].high<12&&records[k].low>2.5)
 assert.ok(jet.low>14&&jet.high-jet.low>18)
 assert.ok(jet.first>108&&jet.closest>51&&jet.closest<73)
 const turn=jet.path.findIndex(a=>a.mode==='break')
 assert.ok(turn>0&&jet.path.slice(turn).some(a=>a.d>144&&a.y>35))
 assert.ok(jet.path.some(a=>a.pitch<-.3)&&jet.path.some(a=>a.pitch>.3))
 assert.ok(jet.path.some(a=>Math.abs(a.roll)>.65))
 assert.ok(fast.closest>85&&fast.low>35&&fast.first>130)
 assert.ok(heavy.closest>133&&heavy.low>60&&heavy.first>153)
 assert.ok(records[14].low>18&&records[14].path.some(a=>a.mode==='spiral'))
})

test('Defense coverage uses 3D distance and long arcs can reach high aircraft before they reach the deck',()=>{
 const g=battle()
 g.enemies=[]
 const m=g.guns.find(g=>g.type===8)
 const e=spawn(g,m.home,110,7)
 e.p.set(m.x+Math.sin(m.home)*110,m.y+38,m.z+Math.cos(m.home)*110)
 g.aim(m);assert.equal(m.focus,null)
 e.p.y=m.y+7
 g.aim(m);assert.equal(m.focus,e)
 const s=airDrill(battle())
 let farDefense=0,farAttack=0,chains=0
 for(let i=0;i<440;i++){
  s.advance(.025)
  for(const b of s.shots){
   if(b.type===7&&b.end.y>45&&b.end.distanceTo(b.start)>165&&b.rise>10)farDefense++
   if(b.k===4&&b.start.y>40&&Math.hypot(b.start.x,b.start.z)>125)farAttack++
   if(b.type===8)chains++
  }
 }
 assert.ok(farDefense>0&&farAttack>0&&chains>500)
})

test('The sky view frames the deck and three layers, and the overhead view covers the arrival ring',()=>{
 const g=airDrill(battle(0))
 const visible=(e,c)=>{
  const p=e.p.clone().project(c)
  return Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1
 }
 for(const aspect of [390/844,1,16/9,2.4]){
  const c=camera(mapLook(.78),aspect)
  for(const e of g.enemies)assert.ok(visible(e,c))
  for(const look of [skyLook(.78),homeLook()]){
   const view=camera(look,aspect)
   for(const y of [0,6,14]){
    const p=new T.Vector3(0,y,0).project(view)
    assert.ok(Math.abs(p.y)<.69)
   }
  }
 }
 const sky=camera(skyLook(.78)),map=camera(mapLook(.78))
 let allBands=0
 for(let i=0;i<960;i++){
  g.advance(.025)
  if(i%10)continue
  assert.ok(g.enemies.every(e=>visible(e,map)))
  const bands=new Set(g.enemies.filter(e=>visible(e,sky)).map(e=>flightName(e.kind)))
  if(bands.size===3)allBands++
 }
 assert.ok(allBands>85)
})

test('A city roof can leave the line of sight without changing collision height or drill progress',()=>{
 const scene=new T.Scene(),tex=new T.Texture(),world=new Terrain(scene,[tex,tex,tex,tex],tex)
 world.set(4)
 const before=world.props.map(p=>[p.y,p.hp,p.h])
 world.clearView(camera(skyLook(.75)),0)
 assert.ok(world.props.some(p=>p.model.position.y<p.y-2))
 assert.deepEqual(world.props.map(p=>[p.y,p.hp,p.h]),before)
 const g=battle(4)
 g.props=world.props;g.nearbyRoofs=world.nearbyRoofs
 const drill=airDrill(g)
 const first=drill.enemies.find(e=>e.kind===12)
 const firstY=first.p.y
 moveEnemy(drill,first,.001,0)
 assert.ok(Math.abs(first.p.y-firstY)<.1)
 const high=world.props.find(p=>p.h>12)
 for(const sim of [g,drill]){
  const e=spawn(sim,Math.atan2(high.x,high.z),Math.hypot(high.x,high.z),12)
  assert.ok(e.p.y>high.y+high.h+1)
 }
 assert.equal(drill.props.length,0)
 const far=world.tiles.get(0).skyline.blocks.find(b=>b.top>11)
 const e=spawn(drill,Math.atan2(far.x,far.z),Math.hypot(far.x,far.z),9)
 assert.ok(e.p.y>far.top+1)
 const old=world.nearbyRoofs
 world.step(80,2,1);assert.notEqual(world.nearbyRoofs,old)
 assert.equal(world.tiles.size,15)
 world.set(1);assert.equal(world.nearbyRoofs,null)
})

test('Wing ribbons trace a curve, stay behind a destroyed craft, fade and clear with the wave',()=>{
 const scene=new T.Scene(),v=new Vapor(scene),sky=createSky(scene),c=camera(skyLook(.75))
 sky(new T.Vector3(-56,12,25),new T.Color(0x7799aa),.48,.21,'阵雨',4,.3)
 const g=battle()
 g.enemies=[]
 const e=spawn(g,1.31,80,2)
 for(let i=0;i<163;i++){
  g.t+=.025;moveEnemy(g,e,.025,0);v.draw(g,c,1,0)
 }
 assert.equal(v.paths.size,1)
 assert.ok(v.geo.drawRange.count>216)
 assert.ok(v.xyz.array.every(Number.isFinite)&&v.fade.array.every(Number.isFinite))
 const history=v.paths.get(e.uid).points
 assert.ok(history[0].y!==history.at(-1).y)
 g.enemies=[];g.t+=.5;v.draw(g,c,.8,2)
 assert.ok(v.geo.drawRange.count>0)
 g.t+=3;v.draw(g,c,.8,2)
 assert.equal(v.paths.size,0);assert.equal(v.geo.drawRange.count,0)
 g.enemies=[e];v.draw(g,c,.8,2)
 g.enemies=[];g.plan={};v.draw(g,c,1,0)
 assert.equal(v.paths.size,0)
})

test('Overhead ring projections are finite in wide and portrait views and disappear in clean mode',async()=>{
 const {Engine}=await import('../src/engine.js')
 const {contactColor}=await import('../src/overview.js')
 const sim=airDrill(battle(0)),look=mapLook(.78)
 const labels=[],paths=[],colors=new Set(sim.enemies.map(contactColor))
 assert.equal(colors.size,3)
 for(const [w,h] of [[1440,810],[390,844]]){
  labels.length=0;paths.length=0
  const verify=(...values)=>assert.ok(values.every(Number.isFinite))
  const c={save(){},restore(){},beginPath(){},closePath(){},clearRect:verify,stroke(){},fill(){},
   fillRect:verify,arc:verify,moveTo:verify,lineTo(...args){verify(...args);paths.push(args)},
   fillText(label,x,y){
    verify(x,y);assert.ok(x>0&&x<w&&y>0&&y<h);labels.push(label)
   }}
  const shell={camera:camera(look,w/h),look,sim,s:sim.state,w,h,exercise:true,overlay:{getContext:()=>c}}
  Engine.prototype.drawOverlay.call(shell)
  assert.deepEqual(labels,['50 格','100 格','150 格','200 格','正面','后方'])
  assert.ok(paths.length>=96*4+sim.enemies.length*4)
  shell.clean=true;paths.length=0;labels.length=0
  Engine.prototype.drawOverlay.call(shell)
  assert.equal(labels.length+paths.length,0)
 }
})
