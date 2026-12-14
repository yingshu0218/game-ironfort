import * as T from 'three'
import {vec,clamp} from './mesh.js'
import {wakePoint} from './airframe.js'

// Lifetime, ribbon width, base opacity and cold-to-warm colour shift.
const traces={
 2:[2.86,.163,.67,0],5:[3.32,.274,.68,0],7:[3.04,.179,.69,.19],
 14:[1.77,.144,.49,-.52],18:[3.27,.407,.62,-.19],
 19:[3.83,.396,.68,.39],22:[2.23,.292,.63,-.83],23:[3.8,.358,.87,1],
 31:[3.37,.23,.69,.27],32:[4.12,.47,.71,.18]
}

// Each point is a past position in the moving world's coordinate system. The
// aircraft can leave the curve or be destroyed without moving its old trail.
export class Vapor {
 constructor(scene){
  this.paths=new Map()
  const geo=this.geo=new T.BufferGeometry(),cap=20480
  this.xyz=new T.BufferAttribute(new Float32Array(cap*3),3).setUsage(T.DynamicDrawUsage)
  this.fade=new T.BufferAttribute(new Float32Array(cap*3),3).setUsage(T.DynamicDrawUsage)
  this.indices=new T.BufferAttribute(new Uint16Array(cap*3),1).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',this.xyz);geo.setAttribute('edgeFade',this.fade);geo.setIndex(this.indices)
  const mat=this.mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   uniforms:{brightness:{value:1}},
   vertexShader:`
    varying vec3 feather;
    attribute vec3 edgeFade;
    void main(){
     feather=edgeFade;
     vec4 p=modelViewMatrix*vec4(position,1.);
     feather.y*=smoothstep(6.,16.,-p.z);
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec3 feather;
    uniform float brightness;
    void main(){
     float soft=clamp(1.-abs(feather.x),0.,1.);
     vec3 tint=vec3(.77,.869,.988)-max(0.,feather.z)*vec3(.39,-.06,-.012)
      -max(0.,-feather.z)*vec3(-.12,.37,.036);
     gl_FragColor=vec4(tint*(.27+.73*brightness),feather.y*soft*soft);
    }`})
  const m=this.mesh=new T.Mesh(geo,mat)
  m.renderOrder=2;m.frustumCulled=false;scene.add(m)
  this.dir=vec();this.toEye=vec();this.axis=vec();this.left=vec();this.right=vec()
  this.clear()
 }
 clear(){this.paths.clear();this.geo.setDrawRange(0,0);this.wave=null}
 draw(sim,camera,light,quality){
  const t=sim.t,z0=sim.distance
  if(this.wave!==sim.plan){this.clear();this.wave=sim.plan}
  for(const e of sim.enemies){
   const k=e.kind
   if(!traces[k])continue
   let trail=this.paths.get(e.uid)
   if(!trail){
    const [life,width,alpha,tint]=traces[k]
    trail={points:[],next:-1,life,width,alpha,tint}
    this.paths.set(e.uid,trail)
   }
   const a=wakePoint(e,-1,this.left,true),b=wakePoint(e,1,this.right,true)
   const force=clamp(Math.abs(e.vy)*.027+Math.abs(e.roll)*.61)
   const sample={x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,z:(a.z+b.z)*.5+z0,
    dx:(b.x-a.x)*.5,dy:(b.y-a.y)*.5,dz:(b.z-a.z)*.5,t,force}
   if(trail.next<=t){
    trail.points.push(sample)
    trail.next=t+(quality===2?.143:.087)
   }
   trail.tip=sample
  }
  let n=0,j=0
  for(const [id,line] of this.paths){
   const pts=line.points,life=line.life
   while(pts.length&&t-pts[0].t>life)pts.shift()
   if(!pts.length){this.paths.delete(id);continue}
   const l=pts.length+(line.tip.t>pts.at(-1).t+.006?1:0)
   if(l<2||n+4*l>this.xyz.count)continue
   for(const wing of [-1,1]){
    let start=n
    for(let i=0;i<l;i++){
     const a=pts[i]||line.tip,b=pts[i-1]||a,c=pts[i+1]||line.tip
     const age=clamp((t-a.t)/life)
     const x=a.x+wing*a.dx+age*age*1.35,y=a.y+wing*a.dy+age*.31,z=a.z-z0+wing*a.dz
     const dir=this.dir.set(c.x-b.x,c.y-b.y,c.z-b.z)
     const eye=this.toEye.set(camera.position.x-x,camera.position.y-y,camera.position.z-z)
     const width=line.width*(.91+.81*a.force)+.71*age
     const q=this.axis.crossVectors(dir,eye).normalize().multiplyScalar(width)
     const opacity=(1-age)**1.39*line.alpha*(.87+.47*a.force)
     for(const side of [-1,1]){
      this.xyz.setXYZ(n,x+q.x*side,y+q.y*side,z+q.z*side)
      this.fade.setXYZ(n++,side,opacity,line.tint)
     }
     if(n-start>2){
      const ix=this.indices.array
      ix[j++]=n-4;ix[j++]=n-3;ix[j++]=n-2
      ix[j++]=n-2;ix[j++]=n-3;ix[j++]=n-1
     }
    }
   }
  }
  this.geo.setDrawRange(0,j);this.mesh.visible=j>0
  this.mat.uniforms.brightness.value=light
  for(const a of [this.xyz,this.fade,this.indices]){
   a.clearUpdateRanges();a.addUpdateRange(0,a===this.indices?j:n*a.itemSize);a.needsUpdate=true
  }
 }
}
