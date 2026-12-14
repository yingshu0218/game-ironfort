import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Simulation,frameDuration} from '../src/simulation.js'
import {defaultState,frames,maps} from '../src/rules.js'
import {height} from '../src/terrain.js'
import {fortress} from '../src/fortress.js'
import {Effects} from '../src/effects.js'
import {Sound} from '../src/audio.js'
import {Engine} from '../src/engine.js'
import {drivePose,stations,solveLeg,jointState,stride,upper,lower} from '../src/walk.js'

const walker=()=>({...defaultState(),chassis:2})
const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,`${x} differs from ${y}`)
const point=new T.Vector3(),mat=new T.Matrix4()

test('Eight feet plant in diagonal pairs and do not slide on any of the six routes',()=>{
 const sim={state:walker(),distance:0}
 near(stride/frames[2][3],4)
 const joints=stations.map(jointState),euler=new T.Euler()
 const supports=new Set()
 for(const map of maps.keys()){
  sim.state.map=map
  const planted=Array(8).fill(null)
  for(let n=0;n<960;n++){
   sim.distance=map*7.11+n*stride/160
   const pose=drivePose(sim)
   let loaded=0
   for(const leg of stations){
    const j=solveLeg(sim,pose,leg,joints[leg.id])
    const {hip,knee,ankle,shoe}=j
    near(hip.distanceTo(knee),upper)
    near(knee.distanceTo(ankle),lower)
    assert.ok(knee.y>ankle.y+.85)
    const z=sim.distance+shoe.z
    if(j.loaded){
     loaded++
     const a=planted[leg.id]
     if(a){
      near(a.z,z);near(a.x,shoe.x);near(a.y,shoe.y)
      near(a.roll,j.roll);near(a.pitch,j.pitch)
     }else planted[leg.id]={x:shoe.x,y:shoe.y,z,roll:j.roll,pitch:j.pitch}
    }else planted[leg.id]=null
    euler.set(j.pitch,0,j.roll)
    let gap=Infinity
    for(const x of [-.78,.78])for(const v of [-.94,.94]){
     point.set(x,0,v).applyEuler(euler).add(shoe)
     gap=Math.min(gap,point.y-height(point.x,point.z+sim.distance,map))
    }
    assert.ok(gap>=0&&(!j.loaded||gap<.029))
   }
   assert.ok(loaded>=4&&loaded<=6)
   supports.add(loaded)
  }
 }
 assert.equal(supports.size,3)
})

test('Contact compresses the ankle first, transfers load to the hull, then rebounds',()=>{
 const sim={state:walker(),distance:0}
 function at(t){
  sim.distance=t*frames[2][3]
  const pose=drivePose(sim)
  return {...solveLeg(sim,pose,stations[0]),ride:pose.ride}
 }
 const first=at(0),snap=at(.072),low=at(.156),back=at(.36),raised=at(3.49)
 assert.ok(snap.compression>first.compression+.35&&low.compression<snap.compression)
 near(first.shoe.y,low.shoe.y)
 assert.ok(low.ride<first.ride-.10&&back.ride>low.ride+.065)
 assert.ok(!raised.loaded&&raised.shoe.y>first.shoe.y+.55)
 sim.practice=true
 const pose=drivePose(sim)
 assert.ok(stations.every(leg=>solveLeg(sim,pose,leg).loaded))
 assert.equal(pose.weight,0)
})

test('Instanced legs stay in separate lanes, below the deck, and clear the ground during folding',()=>{
 const g=new Simulation(walker())
 const f=fortress(new T.Scene(),new T.MeshBasicMaterial(),2)
 const boxes=stations.map(()=>new T.Box3()),box=new T.Box3()
 const inv=new T.Matrix4(),local=new T.Matrix4()
 const last=stations.map(()=>new T.Vector3())
 for(const m of f.walker.root.children)m.geometry.computeBoundingBox()
 function check(init=false){
  f.step(g);f.root.updateMatrixWorld(true)
  if(!f.walker.root.visible)return
  inv.copy(f.body.matrixWorld).invert()
  for(const b of boxes)b.makeEmpty()
  for(const m of f.walker.root.children){
   for(let i=0;i<m.count;i++){
    const slot=Math.floor(i*8/m.count)
    const state=f.walker.states[slot]
    m.getMatrixAt(i,mat);mat.premultiply(m.matrixWorld)
    box.copy(m.geometry.boundingBox).applyMatrix4(mat)
    boxes[slot].union(box)
    if(m.name==='Sole'){
     near(point.setFromMatrixPosition(mat).distanceTo(state.shoe),0,1e-5)
     const attr=m.geometry.attributes.position
     for(let k=0;k<attr.count;k++)if(attr.getY(k)<.005){
      point.fromBufferAttribute(attr,k).applyMatrix4(mat)
      assert.ok(point.y>=height(point.x,point.z+g.distance,g.state.map))
     }
    }
    if(m.name==='Shin'){
     near(point.set(lower,0,0).applyMatrix4(mat).distanceTo(state.ankle),0,1e-5)
     point.set(0,1,0).transformDirection(mat)
     if(!init)assert.ok(last[slot].dot(point)>.89,'outer plate reversed')
     last[slot].copy(point)
    }
    if(m.name==='Knee'||m.name==='Thigh'||m.name==='Shin'){
     local.multiplyMatrices(inv,mat)
     const attr=m.geometry.attributes.position
     for(let k=0;k<attr.count;k++)assert.ok(point.fromBufferAttribute(attr,k).applyMatrix4(local).y<2.09)
    }
   }
  }
  for(const i of [0,1,2,4,5,6])assert.ok(boxes[i].max.z+.32<boxes[i+1].min.z)
 }
 for(let i=0;i<=200;i++){
  g.distance=11.4+stride*i/160;check(i===0)
 }
 for(const leaving of [true,false]){
  g.state.chassis=leaving?1:2
  for(let i=0;i<=115;i++){
   g.conversion={from:leaving?2:1,to:g.state.chassis,t:leaving?i*.018:2.11+i*.019}
   check(i===0)
  }
 }
})

test('Each landing has one audio impact and one world-locked mark at the actual sole',()=>{
 const sounds=[],steps=[],vent=[]
 const audio=Object.assign(new Sound(),{prepared:true,enabled:true,yaw:0,voice:(...a)=>sounds.push(a)})
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 const g=new Simulation(walker(),(id,event)=>{
  if(id!=='footfall'&&id!=='unload')return
  if(id==='unload')vent.push(event.id)
  else{
   const leg=stations[event.id]
   const {shoe,loaded}=solveLeg(g,drivePose(g),leg)
   assert.ok(loaded);near(shoe.distanceTo(event.p),0)
   near(g.distance+event.p.z,event.z)
   steps.push({...event,t:g.t})
  }
  audio.play(id,event,g.t)
  fx.event(id,event,0,g)
 })
 g.guns=[];g.enemies=[];g.next=999;g.distance=.034
 for(let n=0;n<160;n++)g.advance(.025)
 assert.equal(steps.length,8)
 assert.equal(new Set(steps.map(e=>e.id)).size,8)
 assert.equal(new Set(vent).size,8)
 assert.deepEqual(fx.stepMarks.map(m=>m.z),steps.map(e=>e.z))
 const strikes=sounds.filter(v=>v[0]==='step')
 assert.equal(strikes.length,8)
 for(let i=0;i<steps.length;i++){
  const e=steps[i],pair=steps.find(a=>a.id!==e.id&&a.pair===e.pair)
  assert.equal(pair.side,-e.side)
  near(stations[e.id].footZ,-stations[pair.id].footZ)
  near(((pair.t-e.t)*-e.side+4)%4,.108,.026)
  assert.equal(Math.sign(strikes[i][2]),e.side)
  near(strikes[i][5],e.t)
 }
 assert.ok(fx.parts.length&&fx.stepDrop>0)
 g.practice=true
 for(let n=0;n<160;n++)g.advance(.025)
 assert.equal(steps.length,8)
 fx.clear();assert.equal(fx.stepMarks.length,0);assert.equal(fx.stepDrop,0)
})

test('Conversion supports hold the road still and the landing leaves eight footprints',()=>{
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 let landings=0
 const g=new Simulation(defaultState(),(id,arg)=>{
  if(id==='land'){landings++;fx.event(id,arg,null,g)}
  if(id==='footfall')assert.fail('step while changing chassis')
 })
 g.enemies=[];g.next=100;g.guns=[]
 assert.ok(g.frame(2))
 let fixed
 for(let n=0;n<Math.floor(frameDuration*40);n++){
  g.advance(.025)
  const pose=drivePose(g)
  if(pose.brace===1){fixed??=g.distance;near(g.distance,fixed)}
 }
 assert.ok(fixed>0&&g.distance>fixed)
 assert.equal(landings,1)
 assert.equal(fx.stepMarks.length,8)
})

test('Chassis camera stops orbit and returns to a normal view on the second toggle',()=>{
 const game={cruise:true,focusShot:{camera:true},home:Engine.prototype.home,chassisView:Engine.prototype.chassisView}
 game.home();game.cruise=true;game.focusShot.camera=true
 game.chassisView()
 assert.ok(game.look.chassis&&!game.cruise&&!game.focusShot.camera)
 game.chassisView();assert.ok(!game.look.chassis)
})
