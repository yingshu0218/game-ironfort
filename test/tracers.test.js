import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {vec} from '../src/mesh.js'
import {Trails,CHAIN,EMBER,JET,SHELL} from '../src/tracers.js'
import {Effects} from '../src/effects.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {defaultState,validateSave,readArchive,archiveOf} from '../src/rules.js'

function stage(){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,16/9,.4,1100)
 cam.position.set(6,14,30);cam.lookAt(0,7,0);cam.updateMatrixWorld()
 const fx=new Effects(scene,new T.Texture(),new T.MeshBasicMaterial())
 const sim=new Simulation(defaultState(),(name,b,size)=>fx.event(name,b,size,sim))
 fx.pixels=720;fx.detail=0
 return {sim,fx,cam,tr:fx.traces}
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00015,a+' ≠ '+b)
function round(type){
 const start=vec(-6,5,-4),end=vec(62,18,-54)
 const rise=type===1?10:type===4?5:0
 const p=vec().lerpVectors(start,end,.5);p.y+=rise
 return {p,start,end,rise,life:1,age:.5,mount:5,type,lateral:0,round:2,
  straight:[0,2,5,6,8].includes(type),burst:type===2||type===6}
}
const vertex=(tr,i)=>vec().fromBufferAttribute(tr.vertices,i)
const centre=(tr,i)=>vertex(tr,i).add(vertex(tr,i+1)).multiplyScalar(.5)
function verifyBatch(tr){
 const n=tr.g.drawRange.count/6
 assert.ok(Number.isInteger(n)&&n<=tr.cap)
 for(const a of [tr.vertices,tr.color,tr.stroke]){
  assert.ok(a.array.subarray(0,n*4*a.itemSize).every(Number.isFinite))
 }
 return n
}
test('Every equipped family has its own moving tip and continuous profile. Drawing cannot mutate a shot',()=>{
 const {fx,cam,sim,tr}=stage()
 for(const type of [0,1,2,3,4,5,6,7,8]){
  const b=round(type),before=JSON.stringify(b);sim.shots=[b]
  fx.draw(sim,cam,1)
  assert.ok(verifyBatch(tr)>0)
  const expected=[1,2,4,6].includes(type)?SHELL:[7,3].includes(type)?JET:CHAIN
  assert.equal(tr.stroke.getZ(0),expected)
  assert.equal(JSON.stringify(b),before)
 }
})
test('Straight streams and their high-speed residuals stop at the current position. They cannot start behind the muzzle',()=>{
 const {sim,fx,cam,tr}=stage()
 for(const type of [0,2,5,6,8]){
  const b=round(type),u=b.end.clone().sub(b.start).normalize()
  sim.shots=[b]
  for(const span of [.54,2.1,7.36,21.1,39,62]){
   b.p.copy(b.start).addScaledVector(u,span);sim.t+=.1
   fx.draw(sim,cam,.27,null,2)
   const n=verifyBatch(tr)
   assert.ok(n>0)
   for(let j=0;j<n*4;j+=2){
    const v=centre(tr,j).sub(b.start)
    assert.ok(v.dot(u)>=-.0001&&v.dot(u)<=span+.0001)
    close(v.cross(u).length(),0)
   }
   if(!b.burst)close(centre(tr,0).distanceTo(b.p),0)
   if(!b.burst&&span>21)assert.equal(tr.stroke.getZ(4),EMBER)
  }
 }
})
test('Broadside light follows the true curve and shares both edge vertices at every join',()=>{
 const {sim,fx,cam,tr}=stage()
 for(const type of [1,4])for(const detail of [0,2]){
  fx.detail=detail
  const b=round(type);sim.shots=[b];fx.draw(sim,cam,.59)
  const n=detail===2?3:type===1?8:5
  for(let i=0;i<n;i++){
   const j=i*4
   for(const p of [centre(tr,j),centre(tr,j+2)]){
    const t=(p.x-b.start.x)/(b.end.x-b.start.x)
    close(p.y,b.start.y+t*(b.end.y-b.start.y)+4*b.rise*t*(1-t))
   }
   if(i){
    assert.deepEqual(vertex(tr,j),vertex(tr,j-1))
    assert.deepEqual(vertex(tr,j+1),vertex(tr,j-2))
    close(tr.stroke.getY(j),tr.stroke.getY(j-1))
   }
  }
 }
})
test('Distant tracers retain a visible width. Near tracers have a ceiling and edge-on paths stay finite',()=>{
 const tr=new Trails(new T.Scene()),cam=new T.PerspectiveCamera(45,16/9,.4,1400)
 for(const h of [412,720,1350])for(const z of [-3,-40,-120,-680]){
  tr.begin(cam,1,h)
  const p=vec(0,0,z)
  tr.draw(p,vec(1,0,0),6,.17,[1,.6,0],1,CHAIN)
  tr.draw(p,vec(0,0,1),2,.17,[1,.6,0],1,CHAIN)
  tr.end()
  assert.equal(verifyBatch(tr),2)
  const width=vertex(tr,0).distanceTo(vertex(tr,1))/tr.worldPixel(p)
  assert.ok(width>6.3&&width<18.7)
  assert.equal(tr.obj.material.depthTest,true)
  assert.equal(tr.obj.material.depthWrite,false)
 }
})
test('Missile exhaust keeps its historical curve in the moving world. Exact position, scroll, expiry and reset',()=>{
 const {fx,cam,sim}=stage(),smoke=fx.exhaust
 const b=round(7);sim.shots=[b]
 for(let j=1;j<=44;j++){
  sim.t=b.age=j*.036;sim.distance=j*.27
  b.p.set(2*j,Math.sin(j*.1)*3,5-sim.distance)
  smoke.step(sim,0)
 }
 const path=smoke.paths.get(b)
 assert.ok(path.size>39)
 close(path.heading.z,0)
 const prev=path.dots[28],snapshot={...prev}
 b.end.set(600,82,-23);b.p.x+=32;sim.t+=.035;sim.distance+=1
 smoke.step(sim,0)
 assert.deepEqual(prev,snapshot)
 sim.shots=[];sim.t+=.39;sim.distance+=2;smoke.step(sim,0)
 smoke.draw(fx,sim,cam,1,1)
 assert.ok(verifyBatch(smoke.strips)>18)
 sim.t+=2;smoke.step(sim,0);smoke.draw(fx,sim,cam,1,1)
 assert.equal(smoke.paths.size,0);assert.equal(verifyBatch(smoke.strips),0)
 sim.shots=[b];smoke.step(sim,0);assert.equal(smoke.paths.size,1)
 fx.clear();assert.equal(smoke.paths.size,0)
})
test('Airburst afterimages remain in world space, decay, and cannot duplicate rewards or damage',()=>{
 const {fx,cam,sim,tr}=stage(),before=JSON.stringify(sim.state)
 for(const k of [2,6,7]){
  const b=round(k)
  fx.barrage.finish(b,sim);b.p.y+=500
 }
 sim.t+=.054;sim.distance+=3;fx.barrage.step(sim)
 fx.draw(sim,cam,1)
 assert.equal(fx.barrage.ends.length,2)
 assert.equal(fx.barrage.bursts.length,3)
 assert.ok(verifyBatch(tr)>=32)
 for(const end of fx.barrage.ends)close(end.p.z,end.z-sim.distance)
 sim.t+=1;fx.barrage.step(sim);fx.draw(sim,cam,1)
 assert.equal(verifyBatch(tr),0)
 assert.equal(JSON.stringify(sim.state),before)
})
test('Visual modes round-trip, default to standard on old saves and reject invalid inputs',()=>{
 const old=defaultState();delete old.barrage
 assert.equal(validateSave(old).barrage,1)
 for(const barrage of [0,1,2])assert.equal(readArchive(archiveOf({...old,barrage})).barrage,barrage)
 for(const barrage of [-1,3,true,'1',.5])assert.throws(()=>validateSave({...old,barrage}))
 const {sim,fx,cam,tr}=stage(),result=[]
 sim.shots=[round(8)]
 for(const mode of [0,1,2]){
  fx.draw(sim,cam,.38,null,mode)
  result.push([tr.uniforms.energy.value,vertex(tr,0).distanceTo(vertex(tr,1)),centre(tr,2).distanceTo(centre(tr,0))])
 }
 for(let i=0;i<3;i++)assert.ok(result[0][i]<result[1][i]&&result[1][i]<result[2][i])
})
test('An entire polar overdrive keeps light and smoke batches in bounds on both quality levels',()=>{
 const {sim,fx,cam,tr}=stage()
 const g=airDrill(sim,(ev,a,v)=>fx.event(ev,a,v,g),true)
 let high=0,streaks=0,smoke=0
 for(let i=0;i<816;i++){
  const last=g.distance
  g.advance(.025);fx.step(.025,g.distance-last,g)
  if(i%11)continue
  fx.detail=i%2?2:0
  fx.draw(g,cam,.27,null,2)
  high=Math.max(high,g.shots.length)
  streaks=Math.max(streaks,verifyBatch(tr))
  smoke=Math.max(smoke,verifyBatch(fx.exhaust.strips))
 }
 assert.ok(high>225&&streaks>600&&smoke>300)
 assert.ok(streaks<tr.cap&&smoke<fx.exhaust.strips.cap)
})
