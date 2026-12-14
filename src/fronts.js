import * as T from 'three'
import {terrainSurface} from './terrain.js'
import {waterAt} from './waves.js'
import {clamp,sin,cos,TAU} from './mesh.js'

// Visible fronts are independent of damage. Sample the rendered triangles,
// not just the height function, especially on the coarser distant hills.
const limit=48,segments=40
const circle=Array.from({length:segments+1},(_,i)=>[cos(i*TAU/segments),sin(i*TAU/segments)])
const colours={dry:[.98,.75,.49],ice:[.94,.97,1],sea:[.78,.975,1],flak:[1,.8,.51],cold:[.49,.87,1]}
export function visualFloor(sim,x,z){
 const map=sim.state.map,h=terrainSurface(x,z+sim.distance,map,sim.distance)
 return map<2&&h<.6?Math.max(h,waterAt(sim,x,z)):h
}

export class Fronts{
 constructor(scene){
  this.events=[]
  const geo=this.geo=new T.BufferGeometry(),indices=[]
  const create=(name,n)=>{
   const a=new T.BufferAttribute(new Float32Array(limit*2*(segments+1)*n),n).setUsage(T.DynamicDrawUsage)
   geo.setAttribute(name,a)
   return a
  }
  this.vertices=create('position',3);this.colour=create('tint',4);this.band=create('band',3)
  for(let n=0;n<limit;n++)for(let j=0;j<segments;j++){
   const k=n*2*(segments+1)+j*2
   indices.push(k,k+1,k+3,k,k+3,k+2)
  }
  geo.setIndex(indices);geo.setDrawRange(0,0)
  const mat=new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
   vertexShader:`
    attribute vec4 tint;
    attribute vec3 band;
    varying vec4 paint;
    varying vec3 arc;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     arc=band;paint=tint;
     paint.a*=smoothstep(2.,11.,-p.z);
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec4 paint;
    varying vec3 arc;
    void main(){
     float phase=arc.x,age=arc.z;
     float rough=sin(phase*11.+age*.72)+.6*sin(phase*17.-age*2.)+.5*cos(phase*31.+age);
     float delta=arc.y-.74-rough*.032;
     float w=clamp(fwidth(delta)*.47,.038,.29);
     float leading=1.-smoothstep(.0,w*1.6,abs(delta));
     float fog=smoothstep(.04,.65,arc.y)*(1.-smoothstep(.53,.98,arc.y));
     float alpha=clamp(.65+.25*rough,.12,1.)*(leading*.66+fog*.65);
     gl_FragColor=vec4(paint.rgb*(.78+.22*leading+.23*(1.-age)),alpha*paint.a);
    }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.renderOrder=2.5;scene.add(mesh)
 }
 clear(){this.events.length=0;this.geo.setDrawRange(0,0)}
 add(p,radius,kind){
  const air=kind==='flak'||kind==='cold'
  if(this.events.length===limit)this.events.shift()
  const angle=sin(p.x+p.z)*2.8,tilt=air?.36+.6*sin(p.y):0
  this.events.push({p:p.clone(),radius,kind,air,age:0,life:air?.53:kind==='sea'?1.09:.78,
   phase:angle,dx:sin(angle)*sin(tilt),dz:cos(angle)*sin(tilt)})
 }
 step(dt,move){
  for(let i=this.events.length-1;i>=0;i--){
   const f=this.events[i];f.p.z-=move;f.age+=dt
   if(f.age>=f.life)this.events.splice(i,1)
  }
 }
 draw(sim,camera,detail){
  let count=0
  for(const f of this.events){
   const {p,kind,air}=f,range=camera.position.distanceToSquared(p)
   if(detail===2&&range>5600||range>58000)continue
   const age=f.age/f.life,r=f.radius*(.1+1.23*Math.sqrt(age))
   const opacity=(air?.68:1)*clamp((1-age)*1.48)*clamp(2-age*2)
   const [red,green,blue]=colours[kind]
   for(let j=0;j<=segments;j++){
    const [u,v]=circle[j],a=TAU*j/segments+f.phase
    const radius=r*(1+.022*sin(7*a)+.027*cos(11*a))
    for(let k=0;k<2;k++){
     const scale=radius*(k?1.09:.61-.14*age)
     const x=p.x+u*scale,z=p.z+v*scale
     const y=air?p.y+scale*(u*f.dx+v*f.dz):visualFloor(sim,x,z)+.096+.125*age
     this.vertices.setXYZ(count,x,y,z)
     this.colour.setXYZW(count,red,green,blue,opacity)
     this.band.setXYZ(count++,a,k,age)
    }
   }
  }
  this.geo.setDrawRange(0,count/(2*(segments+1))*6*segments)
  if(count)for(const a of [this.vertices,this.band,this.colour]){
   a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true
  }
 }
}
