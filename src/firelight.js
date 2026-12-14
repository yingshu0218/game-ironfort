import * as T from 'three'
import {signatures} from './signatures.js'
import {lineGlow} from './skyfire.js'

// One atlas in the moving reference frame. The first 40% is incident light
// near the ground, the remaining 60% is the reflection of the current view.
// No readback, off-screen copy or per-projectile light in the scene graph.
const fire=[1,.243,.04],gold=[1,.53,.092],surf=[.063,.896,1]

const clamp=x=>Math.max(0,Math.min(x,1))
export const sources=Array.from({length:5},()=>new T.Vector4(0,0,0,0))
export const tones=Array.from({length:5},()=>new T.Vector3())
export const lightMapUniform={value:null}
export const groundGlow=`
 uniform sampler2D fireSheet;
 vec3 groundCast(vec3 p){
  vec2 q=p.xz/256.+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  vec3 heat=texture2D(fireSheet,vec2(q.x,q.y*.4)).rgb;
  return heat*(1.-smoothstep(.44,.49,edge));
 }`

export class Firelight{
 constructor(){
  this.low=null;this.tex=null
  this.clip=new T.Frustum();this.transform=new T.Matrix4()
 }
 setup(low){
  if(this.low===low&&this.tex)return
  this.dispose()
  const w=this.size=low?128:256
  const pixels=this.pixels=new Uint8Array(w*w*10)
  const tex=this.tex=new T.DataTexture(pixels,w,w*2.5,T.RGBAFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.name='Surface light and wave reflections'
  this.low=low
 }
 dispose(){
  if(lightMapUniform.value===this.tex)lightMapUniform.value=null
  this.tex?.dispose();this.tex=null
 }
 // Accumulation saturates gracefully, and the number of pixels touched
 // by any one stamp has a fixed limit even at grazing angles.
 stamp(x,z,dx,dz,width,length,c,power,water){
  if(power<.003)return
  // Cull at the projected footprint, not the projectile. A light outside
  // the view can still reflect onto a visible wave or illuminate a wall.
  if(this.planes){
   const r=Math.max(width,length)+(water?6:9),y=water?-.49:6
   for(let j=0;j<this.planes.length;j++){
    const plane=this.planes[j],n=plane.normal
    if(x*n.x+y*n.y+z*n.z+plane.constant< -r)return
   }
  }
  const w=this.size,unit=w/(water?192:256)
  const cx=((water?x-8:x+128)*unit)-.5
  const cz=((water?z+144:z+128)*unit)-.5
  const rx=Math.max(1.13,width*unit),ry=Math.max(1.22,length*unit)
  const ex=Math.sqrt(dx*dx*ry*ry+dz*dz*rx*rx),ez=Math.sqrt(dz*dz*ry*ry+dx*dx*rx*rx)
  const x0=Math.max(0,Math.ceil(cx-ex)),x1=Math.min(w-1,cx+ex)
  const y0=Math.max(0,Math.ceil(cz-ez)),y1=Math.min((water?w*1.5:w)-1,cz+ez)
  if(x0>x1||y0>y1)return
  const dst=this.pixels,base=water?w*w:0
  const dax=dx/ry,day=dz/ry,dbx=dz/rx,dby=-dx/rx
  const k=power*255,red=k*c[0],green=k*c[1],blue=k*c[2]
  for(let y=y0;y<=y1;y++){
   let i=((base+w*y+x0)<<2)
   let a=(x0-cx)*dax+(y-cz)*day,b=(x0-cx)*dbx+(y-cz)*dby
   for(let j=x0;j<=x1;j++,i+=4,a+=dax,b+=dbx){
    const q=1-a*a-b*b
    if(q<=0)continue
    const f=q*q*q
    dst[i]=Math.min(255,(dst[i]+red*f+.5)|0)
    dst[i+1]=Math.min(255,(dst[i+1]+green*f+.5)|0)
    dst[i+2]=Math.min(255,(dst[i+2]+blue*f+.5)|0)
   }
  }
 }
 emit(x,y,z,c,power,size,force=0){
  const above=Math.max(.24,y+.49)
  if(above<16&&Math.abs(z)<132&&Math.abs(x)<133){
   const radius=size*1.84+above*.64
   const light=this.gain*power*(1-clamp(above/16))**2/(1+.066*above)
   this.stamp(x,z,1,0,radius,radius,c,light,false)
  }
  if(!this.water||above>104)return
  // Project the virtual image (mirrored about the waterline) onto the
  // water. Spread along the viewing direction as incidence gets shallower.
  const v=this.eye,k=this.h/(above+this.h)
  const dx=x-v.x,dz=z-v.z,cx=v.x+k*dx,cz=v.z+k*dz
  if(cx<-9||cx>216||Math.abs(cz)>162)return
  const d=Math.sqrt(dx*dx+dz*dz)
  const stretch=Math.min(11,d/(above+this.h))
  const width=Math.min(5.3,size*(.52+.58*k)+d*.011)
  const long=Math.min(18,width*(1.18+stretch*.79)+.041*above)
  const amount=this.gain*power*(.81+.14*stretch)/(1+.019*above+.0028*d)
  this.stamp(cx,cz,d?dx/d:1,d?dz/d:0,width,long,c,amount,true)
  if(force&&x>8&&above<7){
   // Impact light directly under the plume also illuminates the foam.
   this.stamp(x,z,1,0,size*1.74,size*1.74,c,amount*force,true)
  }
 }
 update(sim,host,camera,light,mode){
  this.setup(host.detail===2)
  this.planes=null
  if(camera.isPerspectiveCamera){
   camera.updateWorldMatrix(true,false)
   this.transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   this.planes=this.clip.setFromProjectionMatrix(this.transform).planes
  }
  this.eye=camera.position;this.h=Math.max(.4,this.eye.y+.49)
  this.water=sim.state.map<2
  this.gain=(mode===0?.58:mode===2?1.19:1)*(1.36-.74*light)
  this.pixels.fill(0)
  const flares=host.flashes
  // Dynamic direct lights include incoming flashes in their own colour.
  // Limit candidates by proximity to the active camera, not array order.
  for(const f of flares){
   f.rank=f.w*clamp(f.life*4.77)/(1+.001*f.p.distanceToSquared(this.eye))
  }
  flares.sort((a,b)=>b.rank-a.rank)
  for(let i=0;i<5;i++){
   const f=flares[i]
   if(!f){sources[i].set(0,0,0,0);tones[i].set(0,0,0);continue}
   const {x,y,z}=f.p
   sources[i].set(x,y,z,f.w*clamp(f.life*4.77)*(mode===0?.67:1))
   tones[i].fromArray(f.tint||fire)
  }
  for(const f of flares){
   const {x,y,z}=f.p
   this.emit(x,y,z,f.tint||fire,Math.min(1.43,f.w*.34)*clamp(f.life*4.77),1.83+.47*f.w,.65)
  }
  if(this.water){
   for(const e of sim.enemies)if(e.water){
    const {x,y,z}=e.p,big=e.kind===29
    this.emit(x,y+(big?3.5:1.04),z,surf,big?.44:.235,big?2.36:1.12)
   }
   for(const w of host.wrecks)if(w.water&&w.t<2.8){
    this.emit(w.p.x,w.p.y+1.6,w.p.z,fire,.96*clamp(2.8-w.t),3.7,1)
   }
  }
  const flyovers=host.barrage?.flyovers
  const paths=sim.shots.length+(flyovers?.length||0)
  for(let i=0;i<paths;i++){
   const b=i<sim.shots.length?sim.shots[i]:flyovers[i-sim.shots.length]
   const {x,y,z}=b.p,enemy=b.attack,k=b.type
   if(!this.water&&y>16)continue
   const strengthHere=enemy?(b.child?.245:b.radius?.58:.27):signatures[k]?.power??.22
   const c=enemy?.tint||signatures[k]?.light||gold
   const fade=lineGlow(b)
   const size=.71+strengthHere*1.21
   this.emit(x,y,z,c,strengthHere*fade,size)
   if(this.low||strengthHere<.29||b.age<.023)continue
   const dir=b.previous||b.start
   const ax=x-dir.x,ay=y-dir.y,az=z-dir.z
   const d=Math.sqrt(ax*ax+ay*ay+az*az)
   if(d<.001)continue
   const trail=Math.min(b.previous?2.1:3.64,b.previous?d*1.42:d)/d
   this.emit(x-ax*trail,y-ay*trail,z-az*trail,c,strengthHere*.48,size*.87)
  }
  this.tex.needsUpdate=true
  lightMapUniform.value=this.tex
 }
}
