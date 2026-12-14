import * as T from 'three'
import {sin,cos,hypot,clamp} from './mesh.js'
import {hulls,waterline} from './waves.js'

// Sample once per simulation interval, independent of the display rate.
// Store world coordinates so old foam stays behind when the city advances.
// The water material samples a single field even in a full naval wave.
const life=4.6
const layers=[[.62,1,1,198],[1.45,.42,.69,147],[2.46,.16,.41,102]]
export class WakeHistory{
 constructor(){
  this.tracks=new Map();this.rings=[];this.stamp=-100
 }
 impact(g,p,size){
  if(this.rings.length>=32)this.rings.shift()
  this.rings.push({x:p.x,z:p.z+g.distance,t:g.t,size})
 }
 tick(g){
  const t=g.t
  if(t-this.stamp<.062)return
  this.stamp=t
  for(const [id,path] of this.tracks){
   while(path.length&&t-path[0].t>life)path.shift()
   if(!path.length)this.tracks.delete(id)
  }
  while(this.rings.length&&t-this.rings[0].t>2.65)this.rings.shift()
  if(g.state.map!==1)return
  for(const e of g.enemies){
   if(!e.water||e.hp<=0||e.velocity<.28)continue
   let path=this.tracks.get(e.uid)
   if(!path)this.tracks.set(e.uid,path=[])
   const u=sin(e.turn),v=cos(e.turn),h=hulls[e.kind],prev=path.at(-1)
   const x=e.p.x-u*h.length*.38,z=e.p.z+g.distance-v*h.length*.38
   if(prev&&hypot(x-prev.x,z-prev.z)<.23)continue
   path.push({x,z,u,v,t,kind:e.kind,turn:e.yawRate,speed:e.velocity,force:clamp(e.velocity/e.speed,0,1.22)})
  }
 }
}
// A bounded, two-channel texture. Red stores disturbed water, green stores
// the hull contact and projected silhouette. No per-ship shader loops.
export class WakeField{
 // Each capsule or annulus is a single instance. MAX compositing keeps
 // overlapping paths from overexposing. One texture for the entire sea.
 constructor(coastal,low){
  const size=low?384:768,width=coastal?size:size/8
  this.target=new T.WebGLRenderTarget(width,2*size,{depthBuffer:false,stencilBuffer:false})
  this.texture=this.target.texture;this.texture.name='Marine foam and hull silhouettes'
  this.stamp=-1
  this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
  this.scene=new T.Scene();this.scene.background=new T.Color(0)
  const g=this.geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const attribute=key=>{
   const a=new T.InstancedBufferAttribute(new Float32Array((coastal?36000:128)*4),4)
   a.setUsage(T.DynamicDrawUsage);g.setAttribute(key,a);return a
  }
  this.lines=attribute('endpoints');this.style=attribute('brush')
  const m=this.mat=new T.ShaderMaterial({
   depthWrite:false,depthTest:false,transparent:true,blending:T.CustomBlending,
   blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.MaxEquation,
   uniforms:{waterScale:{value:new T.Vector2(coastal?1/240:1/30,1/480)}},
   vertexShader:`
    attribute vec4 endpoints,brush;
    varying vec4 stroke;
    varying vec3 local;
    uniform vec2 waterScale;
    void main(){
     vec2 v=endpoints.zw-endpoints.xy;
     float l=length(v);
     vec2 along=l>.0001?v/l:vec2(1.,0.);
     float span=brush.x+brush.w;
     vec2 d=position.xy*vec2(l+span*2.,span*2.);
     vec2 p=(endpoints.xy+endpoints.zw)*.5+along*d.x+vec2(-along.y,along.x)*d.y;
     local=vec3(d,l*.5);
     stroke=brush;
     gl_Position=vec4((p+vec2(-8.,240.))*waterScale*2.-1.,0.,1.);
    }`,
   fragmentShader:`
    varying vec4 stroke;
    varying vec3 local;
    void main(){
     vec2 p=vec2(max(0.,abs(local.x)-local.z),local.y);
     float dist=(length(p)-stroke.w)/stroke.x;
     gl_FragColor=vec4(stroke.yz*max(0.,1.-dist*dist),0.,1.);
    }`
  })
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;this.scene.add(mesh)
  this.minWidth=1.36*240/size
  this.count=0
 }
 dispose(){
  this.target.dispose();this.geo.dispose();this.mat.dispose()
 }
 streak(x1,z1,x2,z2,r,a,c=0,radius=0){
  if(a<3||this.count>=this.lines.count)return
  const i=this.count++
  this.lines.setXYZW(i,x1,z1,x2,z2)
  this.style.setXYZW(i,Math.max(this.minWidth,r),c?0:a/255,c?a/255:0,radius)
 }
 hull(e,camera){
  const {x,z}=e.p,h=hulls[e.kind],u=sin(e.turn),v=cos(e.turn)
  const force=clamp(e.velocity/e.speed,0,1.2),l=h.length*.38,b=h.beam*.5
  const ax=x-u*l,az=z-v*l,bx=x+u*l,bz=z+v*l
  // Project low hull, bridge and mast separately. Their reflected lengths
  // shorten under a high camera. The shader ripples and attenuates the mask.
  const dx=camera.x-x,dz=camera.z-z,eye=Math.max(.5,camera.y-waterline)
  const dist=hypot(dx,dz)
  for(const [rise,span,width,strength] of layers){
   const f=Math.min(8/(dist+.01),rise/(eye+rise))
   const a=x+dx*f,b1=z+dz*f
   this.streak(a-l*span*u,b1-l*span*v,a+l*span*u,b1+l*span*v,b*width+.42,strength,1)
  }
  this.streak(ax,az,bx,bz,b*1.67,258,1)
  if(force<.09)return
  for(const s of [-1,1]){
   const off=s*b
   const start=e.kind===16||e.kind===29?.71:.29
   const sx=bx+off*start*v,sz=bz-off*start*u
   const q=off*1.12
   this.streak(sx,sz,x+q*v,z-q*u,.42+.28*force,319*force)
   this.streak(x+q*v,z-q*u,ax+q*1.29*v,az-q*1.29*u,.5+.28*force,193*force)
   this.streak(ax+off*v*.68,az-off*u*.68,ax-1.6*u+off*v*.73,az-1.6*v-off*u*.73,.57*b+.28,274*force)
  }
 }
 wake(path,t,distance){
  let prev=null
  for(const a of path){
   const age=t-a.t,h=hulls[a.kind],b=h.beam*.5
   const fade=clamp(1-age/life),k=a.force*fade*(.94-.068*age)
   const x=a.x,z=a.z-distance
   if(prev&&a.t-prev.t<.41){
    const px=prev.x,pz=prev.z-distance
    this.streak(px,pz,x,z,b*(.91+age*.37),k*(132-age*13))
    for(const s of [-1,1]){
     // The leading arms propagate outward after the ship has turned.
     const push=Math.min(3.92,a.speed*.307),arm=b*1.29+push*age
     const tail=b*1.29+Math.min(3.92,prev.speed*.307)*(t-prev.t)
     const amp=k*clamp(1-a.turn*s*.31,.68,1.33)
     const lobe=226*(.74+.26*sin(a.t*13.87))
     this.streak(px+s*tail*prev.v,pz-s*tail*prev.u,x+s*arm*a.v,z-s*arm*a.u,.49+age*.29,amp*lobe)
     const inner=b*.58+.24*age
     this.streak(px+s*inner*prev.v,pz-s*inner*prev.u,x+s*inner*a.v,z-s*inner*a.u,.44+.18*age,k*215)
    }
   }
   prev=a
  }
 }
 draw(g,camera,renderer){
  const history=g.wakes
  if(history===this.history&&this.stamp===g.t&&this.eyeX===camera.x&&this.eyeZ===camera.z&&this.eyeY===camera.y)return
  if(this.history===history&&!history?.tracks.size&&!history?.rings.length&&!this.count&&this.stamp>=0)return
  this.history=history;this.stamp=g.t;this.eyeX=camera.x;this.eyeZ=camera.z;this.eyeY=camera.y
  this.count=0
  if(history){
   for(const path of history.tracks.values())this.wake(path,g.t,g.distance)
   for(const e of g.enemies)if(e.water)this.hull(e,camera)
   for(const p of history.rings){
    const age=g.t-p.t,r=p.size*(.4+3.46*age**.75),z=p.z-g.distance
    const power=clamp(1-age/2.65)
    this.streak(p.x,z,p.x,z,.58+.21*age,302*power,0,r)
    this.streak(p.x,z,p.x,z,.89+r*.61,230*power*power)
   }
  }
  this.geo.instanceCount=this.count
  if(this.count)for(const attr of [this.lines,this.style]){
   attr.clearUpdateRanges();attr.addUpdateRange(0,this.count*4);attr.needsUpdate=true
  }
  if(!renderer?.setRenderTarget)return
  const previous=renderer.getRenderTarget()
  try{
   renderer.setRenderTarget(this.target)
   renderer.render(this.scene,this.camera)
  }finally{renderer.setRenderTarget(previous)}
 }
}
