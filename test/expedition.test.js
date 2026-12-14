import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {defaultState,units} from '../src/rules.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {spawn,moveEnemy} from '../src/invasion.js'
import {unitParts,posePart,Enemies} from '../src/enemies.js'
import {modelScale} from '../src/legions.js'
import {terrainSurface,Terrain} from '../src/terrain.js'
import {front} from '../src/airspace.js'
import {walkerDrill,walkerOrder,followCamera,fleetDrill} from '../src/showcase.js'
import {hulls} from '../src/waves.js'
import {unitPoint} from '../src/airframe.js'
const battle=map=>new Simulation({...defaultState(),map})
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
test('Contact sampler matches raycasts against both resolutions of the rendered terrain',()=>{
 const scene=new T.Scene(),tex=new T.Texture(),world=new Terrain(scene,[tex,tex,tex,tex],tex)
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),d=23.5
 world.set(3);world.step(d,1,1);scene.updateMatrixWorld()
 for(const [x,z] of [[-43.12,45.1],[-69.57,87.6],[40.6,-112.163],[107.68,178.79]]){
  const tile=world.tiles.get(Math.floor((z+20)/40)),mesh=tile.g.children.find(m=>m.material===world.mats.ground)
  ray.set(new T.Vector3(x,49,z-d),down)
  const hit=ray.intersectObject(mesh,false)[0]
  assert.ok(hit);close(hit.point.y,terrainSurface(x,z,3,d),.00003)
 }
})
test('Planted pads remain locked to world space as the road scrolls, knees articulate and raised feet clear the mesh',()=>{
 for(const k of walkerOrder)for(let map=0;map<6;map++){
  const g=battle(map)
  g.enemies=[];g.distance=18
  const e=spawn(g,-.68,front(k),k),w=e.walk
  const parts=unitParts(k,e.legion),o=new T.Object3D()
  let high=0,steps=0,grade=0
  for(let n=0;n<285;n++){
   const before=w.feet.map(f=>f.swing?null:f.p.clone())
   const dt=n%2?.02:.041,move=dt*.81
   g.t+=dt;g.distance+=move;moveEnemy(g,e,dt,move)
   assert.ok(w.feet.filter(f=>!f.swing).length>=w.feet.length/2)
   grade=Math.max(grade,Math.abs(e.grade),Math.abs(e.cross))
   for(const [i,f] of w.feet.entries()){
    const y=terrainSurface(f.p.x,f.p.z,map,g.distance)
    if(!f.swing){
     if(!before[i])steps++
     close(f.p.y,y)
     if(before[i]){close(f.p.x,before[i].x);close(f.p.z,before[i].z)}
    }else{
     assert.ok(f.p.y>=y-1e-7);high=Math.max(high,f.p.y-y)
    }
    for(let j=0;j<i;j++)assert.ok(f.p.distanceTo(w.feet[j].p)>w.width*1.04,units[k][0])
    if(n%7)continue
    const endpoints={}
    for(const l of parts)if(l.index===i){
     posePart(o,l,e.age,e.charge,e);o.updateMatrix()
     assert.ok(o.matrix.elements.every(Number.isFinite))
     endpoints[l.mode]=[o.position.clone(),new T.Vector3(0,l.mode==='pad'?.29*l.rig.width:1,0).applyMatrix4(o.matrix)]
    }
    const {upper,lower,pad}=endpoints
    close(upper[1].distanceTo(lower[0]),0)
    close(lower[1].distanceTo(pad[1]),0)
    const p=unitPoint(e,...pad[0].toArray(),new T.Vector3())
    p.z+=g.distance;close(p.distanceTo(f.p),0)
   }
  }
  assert.ok(steps>=2&&high>.2)
  if(map<4)assert.ok(grade>.015)
  for(const geo of new Set(parts.map(l=>l.geo)))geo.dispose()
 }
})
test('The four walker cameras follow their own painted model, sharing three limb draws per rig and leaving progress intact',()=>{
 for(const map of [0,4]){
  const sim=battle(map),state=JSON.stringify(sim.state),g=walkerDrill(sim,()=>{})
  const models=new Enemies(new T.Scene(),new T.MeshBasicMaterial())
  const looks=walkerOrder.map(walker=>({walker,yaw:0,zoom:1,elev:.17}))
  assert.equal(g.state.map,map===4?3:map)
  assert.deepEqual(g.enemies.map(e=>e.legion),[0,3,3,4])
  for(let n=0;n<600;n++){
   g.advance(.04)
   if(n%6)continue
   models.draw(g,[])
   for(const look of looks){
    const c=followCamera(g,look,n%12?.46:1.75)
    const e=g.enemies.find(a=>a.kind===look.walker)
    assert.ok(Object.values(c).every(Number.isFinite));close(c.cx,e.p.x);close(c.cz,e.p.z)
    const links=new Set(models.layers[e.kind].filter(l=>l.rig).map(l=>l.mesh))
    assert.equal(links.size,3)
    for(const mesh of links)assert.equal(mesh.count,e.walk.feet.length)
   }
  }
  assert.equal(JSON.stringify(sim.state),state)
 }
})
test('Sea and air size classes have different physical dimensions and speeds, and appear in both exercises',()=>{
 const sim=battle(0),air=airDrill(sim),sea=fleetDrill(sim,()=>{})
 for(const [g,kinds] of [[air,[30,31,32]],[sea,[27,28,29]]]){
  const spans=[],rates=[]
  for(const k of kinds){
   assert.ok(g.enemies.some(e=>e.kind===k))
   const box=new T.Box3()
   for(const l of unitParts(k,g.plan.legion)){
    const o=new T.Object3D()
    posePart(o,l,0);o.updateMatrix();l.geo.computeBoundingBox()
    box.union(l.geo.boundingBox.clone().applyMatrix4(o.matrix));l.geo.dispose()
   }
   const size=box.getSize(new T.Vector3()).multiplyScalar(modelScale[k])
   if(hulls[k])close(size.z,hulls[k].length,hulls[k].length*.16)
   spans.push(Math.max(size.x,size.z))
   rates.push(units[k][3])
  }
  assert.ok(spans[0]*2<spans[1]&&spans[1]*1.6<spans[2])
  assert.ok(rates[0]>rates[1]&&rates[1]>rates[2])
 }
})
