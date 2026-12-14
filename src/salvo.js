import * as T from 'three'
import {vec,clamp} from './mesh.js'
import {Trails} from './tracers.js'
import {Barrage} from './barrage.js'
import {Exhaust} from './exhaust.js'
import {Plumes} from './effects.js'
import {displayOrder} from './signatures.js'

// A small, isolated side view. Each row uses the battle shaders, but shares
// neither the simulation clock nor any projectiles with the live campaign.
// Durations and separations here are for looking at the shapes in slow motion.
const repeats=[5,1,2,1,1,3,1,1,6],period=[1.57,3.3,1.98,3.12,2.52,1.41,2.31,2.86,1.35]
const heights=[0,.36,0,.24,.234,0,0,.32,0]
export class SalvoStage{
 constructor(map){
  this.scene=new T.Scene()
  this.camera=new T.PerspectiveCamera(42,1,1,200)
  this.camera.position.z=100
  this.traces=new Trails(this.scene,false,160)
  this.barrage=new Barrage()
  this.exhaust=new Exhaust(this.scene,240)
  this.atlas=map?.clone()??null
  this.flash=new Plumes(this.scene,null,true,5,96)
  this.puff=new Plumes(this.scene,this.atlas,false,3,120)
  this.detail=1
  this.clock={t:0,distance:0}
  this.rows=displayOrder.map(type=>Array.from({length:repeats[type]*(type===1?3:1)},(_,i)=>({
   type,start:vec(),end:vec(),p:vec(),round:i,mount:type,life:1.2,age:0,rise:0
  })))
 }
 frame(w,h,time,mode=1){
  const cam=this.camera,aspect=w/h,width=clamp(69*aspect,36,60),height=width/aspect
  const gap=height/this.rows.length
  cam.aspect=aspect;cam.fov=Math.atan(height/200)*360/Math.PI
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  this.pixels=h
  // Build even the smoke history from the requested time. A paused or
  // resized frame therefore looks identical regardless of playback speed.
  const clock=this.clock
  this.exhaust.clear()
  this.traces.begin(cam,.36,h,mode)
  this.barrage.clear();this.barrage.begin(this,clock)
  for(const [row,samples] of this.rows.entries()){
   for(const [index,b] of samples.entries()){
    const k=b.type,n=repeats[k],lane=k===1?index-1:0
    const t=(.684+time/period[k]+index/n)%1
    const y=height*.5-(row+.5)*gap
    b.rise=heights[k]*gap
    b.start.set(-.475*width,y-.5*b.rise+lane*gap*.117,0)
    b.end.set(.54*width,y-.5*b.rise+lane*gap*.157,0)
    const steps=b.rise?30:0
    for(let i=steps;i>=0;i--){
     const f=t*(1-i/(steps||1))
     b.age=f*b.life
     b.p.lerpVectors(b.start,b.end,f)
     b.p.y+=4*b.rise*f*(1-f)
     if(steps){
      clock.t=b.age-t*b.life
      this.exhaust.sample(b,clock,1)
     }
    }
    clock.t=0
    this.barrage.draw(b,t)
   }
  }
  this.exhaust.draw(this,clock,cam,.36,mode)
  this.barrage.end();this.traces.end();this.flash.end();this.puff.end()
 }
 dispose(){
  this.exhaust.clear()
  this.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  this.atlas?.dispose()
  this.scene.clear()
 }
}
