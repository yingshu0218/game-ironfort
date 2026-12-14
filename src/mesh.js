import * as T from 'three'
import {sources,tones,groundGlow,lightMapUniform} from './firelight.js'
export const PI=Math.PI, TAU=2*PI, {sin,cos,hypot}=Math
export const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(h,n))
export const mix=(a,b,t)=>a+(b-a)*t
export const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const colors=new Map()
function rgb(c){
 if(typeof c==='object')return c
 if(!colors.has(c))colors.set(c,new T.Color(c).toArray())
 return colors.get(c)
}
export function tint(c,d){const a=rgb(c);return [a[0]*d,a[1]*d,a[2]*d]}
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent?.add(g);return g
}
// A batch of machined surfaces. Each face has physical-scale UVs and its own beveled edge tint.
const aa=vec(),bb=vec(),nn=vec()
export class Batch {
 constructor(scale=.32){this.p=[];this.c=[];this.n=[];this.uv=[];this.i=[];this.atlas=[];this.tile=0;this.scale=scale}
 skin(tile){this.tile=tile;return this}
 face(a,b,c,d,col,ao=1){
  const k=this.p.length/3, s=this.scale, clr=rgb(col)
  aa.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);bb.set(c[0]-a[0],c[1]-a[1],c[2]-a[2])
  nn.crossVectors(aa,bb).normalize()
  const nx=Math.abs(nn.x),ny=Math.abs(nn.y),nz=Math.abs(nn.z)
  const u=nx>ny&&nx>nz?2:0,v=ny>=nx&&ny>=nz?2:1
  const add=(p,w)=>{
   this.p.push(p[0],p[1],p[2]);this.n.push(nn.x,nn.y,nn.z)
   this.c.push(clr[0]*w,clr[1]*w,clr[2]*w)
   this.uv.push(p[u]*s,p[v]*s)
  }
  add(a,ao);add(b,1);add(c,1);this.i.push(k,k+1,k+2)
  if(d){add(d,ao);this.i.push(k,k+2,k+3)}
  if(this.tile&&d){
   while(this.atlas.length<k*3)this.atlas.push(0,0,0)
   let tile=this.tile
   const vertically=Math.abs(a[1]-b[1])>=Math.abs(b[1]-c[1])
   if(tile===3&&ny>.65)tile=2
   const u=tile===2||tile===4?.5:0,v=tile<3?.5:0
   const tx=(x,y)=>this.atlas.push(u+.003+x*.494,v+.003+y*.494,tile)
   tx(0,0);tx(vertically?0:1,vertically?1:0);tx(1,1);tx(vertically?1:0,vertically?0:1)
  }
  return this
 }
 // A stack of rings is specified from bottom to top, winding in the XZ plane.
 rings(r,col,rim=0,shade=.76,caps=true){
  const n=r[0].length
  for(let j=1;j<r.length;j++){
   let l=r[j-1],h=r[j],c=j===r.length-1&&rim?tint(col,rim):col
   for(let i=0;i<n;i++){let b=(i+1)%n;this.face(l[i],h[i],h[b],l[b],c,j===1?shade:1)}
  }
  if(caps){
   let l=r[0],h=r[r.length-1]
   for(let i=1;i<n-1;i++){this.face(h[0],h[i+1],h[i],null,col);this.face(l[0],l[i],l[i+1],null,col)}
  }
  return this
 }
 box(x,y,z,w,h,d,c,rot=0){
  let a=w/2,b=d/2,cs=cos(rot),sn=sin(rot)
  return this.rings([-h/2,h/2].map(j=>[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>[x+cs*u+sn*v,y+j,z+cs*v-sn*u])),c)
 }
 plate(x,y,z,w,h,d,c,cut=.15,top=.88,bev=.04,rot=0,shift=0){
  const cs=cos(rot),sn=sin(rot)
  function ring(t,H,offset){
   let a=w/2*t,b=d/2*t,q=Math.min(cut,a*.81,b*.81)
   return [[-a+q,-b],[a-q,-b],[a,-b+q],[a,b-q],[a-q,b],[-a+q,b],[-a,b-q],[-a,-b+q]].map(([u,v])=>[x+cs*u+sn*v,y+H,z+cs*v-sn*u+offset])
  }
  let v=Math.min(bev,h*.4),l=[ring(1,-h/2,0),ring(top,h/2-v,shift)]
  if(v>0)l.push(ring(top-v*1.6/Math.min(w,d),h/2,shift))
  return this.rings(l,c,1.8,.58)
 }
 cyl(x,y,z,r,h,c,n=10,r2=r,axis=1,angle=0){
  const ring=(H,R)=>Array.from({length:n},(_,i)=>{
   const a=angle+TAU*i/n,u=cos(a)*R,v=sin(a)*R
   return axis===1?[x+u,y+H,z+v]:axis===0?[x+H,y-u,z+v]:[x+u,y-v,z+H]
  })
  return this.rings([ring(-h/2,r),ring(h/2,r2)],c)
 }
 rod(a,b,r,c,n=6,r2=r){
  let f=vec(...b).sub(vec(...a)).normalize(),t=vec().crossVectors(f,Math.abs(f.y)>.9?vec(1,0,0):vec(0,1,0)).normalize(),k=vec().crossVectors(t,f)
  const ring=(p,R)=>Array.from({length:n},(_,i)=>{let l=i/n*TAU;return vec(...p).addScaledVector(t,R*cos(l)).addScaledVector(k,R*sin(l)).toArray()})
  return this.rings([ring(a,r),ring(b,r2)],c)
 }
 geo(){
  let g=new T.BufferGeometry()
  for(let [name,v,len] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(v,len))
  if(this.atlas.length){
   while(this.atlas.length<this.p.length)this.atlas.push(0,0,0)
   g.setAttribute('forged',new T.Float32BufferAttribute(this.atlas,3))
  }
  g.setIndex(this.i);g.computeBoundingSphere();return g
 }
 mesh(parent,mat,shadow=true){
  const m=new T.Mesh(this.geo(),mat);m.castShadow=shadow;m.receiveShadow=true;parent?.add(m);return m
 }
}
export function texture(url,linear=false,repeat=true){
 let done
 const ready=new Promise(resolve=>{done=resolve})
 const tex=new T.TextureLoader().load(globalThis.__BASTION_ART?.[url]??url,()=>done(true),undefined,()=>done(false))
 tex.ready=ready
 if(!linear)tex.colorSpace=T.SRGBColorSpace
 if(repeat)tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
 tex.anisotropy=1;return tex
}
export function metal(map,atlas,flashes=true){
 let mat=new T.MeshPhongMaterial({vertexColors:true,map,shininess:28,specular:0xa49276})
 mat.defaultAttributeValues={forged:[0,0,0]}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.rivetAtlas={value:atlas}
  shader.vertexShader='attribute vec3 forged; varying vec3 texPanel;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntexPanel=forged;')
  shader.fragmentShader='varying vec3 texPanel;uniform sampler2D rivetAtlas;\n'+shader.fragmentShader
  if(flashes)receiveBlasts(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec4 steel=texture2D(map,vMapUv);
   vec3 base=vColor.rgb;
   vec3 newMetal=texture2D(rivetAtlas,texPanel.xy).rgb;
   float tile=texPanel.z;
   vec3 grain=clamp(steel.rgb*6.28-.078,.12,2.37);
   float illum=1.-step(.25,abs(tile-3.));
   float panes=smoothstep(.103,.49,newMetal.r)*smoothstep(.078,.39,newMetal.r-newMetal.b)*illum;
   vec3 oxide=vec3(1.,.51,.118)*panes*1.67;
   vec3 metalTint=tile>0.5?max(vec3(.057),newMetal*(tile>1.5&&tile<3.5?8.:8.77)-.065):vec3(1.);
   vec2 panelUV=fract(texPanel.xy*2.);
   vec2 inset=min(panelUV,1.-panelUV);
   float margin=min(inset.x,inset.y);
   float panelDetail=step(.5,tile)*(1.-illum)*clamp(1.2-3.*fwidth(margin),0.,1.);
   float seam=smoothstep(.011,.042,margin);
   float scuff=(1.-smoothstep(.0,.032,abs(margin-.055)))*panelDetail;
   diffuseColor.rgb *=grain*mix(metalTint,metalTint*vec3(.66,.36,.25),illum)*vec3(1.14,1.02,.925);
   diffuseColor.rgb*=mix(1.,.51+.49*seam,panelDetail);
   diffuseColor.rgb+=scuff*grain.r*vec3(.104,.079,.049);
   float fine=dot(grain*metalTint,vec3(.32,.44,.24));
  `).replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   vec2 etched=clamp(vec2(dFdx(fine),dFdy(fine)),vec2(-.37),vec2(.37));
   normal=normalize(normal+vec3(etched*.31,0.));

  `).replace('#include <opaque_fragment>',`
   outgoingLight+=max(base-vec3(1.),vec3(0.))*.78+oxide;
   vec3 eyeRay=normalize(vViewPosition);
   vec3 reflectDir=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
   float skyLight=smoothstep(-.05,.63,reflectDir.y);
   float edgeLight=pow(1.-abs(dot(normal,eyeRay)),2.65);
   outgoingLight+=(.017+.22*edgeLight)*skyLight*vec3(.73,.84,1.)*clamp(fine,.2,1.3);
   outgoingLight+=scuff*(.29+skyLight)*vec3(.065,.049,.032);

   float fres=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
   outgoingLight+=vec3(.066,.06,.053)*fres;
   #include <opaque_fragment>
  `)
 }
 return mat
}
export function disposeObject(o,materials=false){
 o.traverse(child=>{child.geometry?.dispose();if(materials)child.material?.dispose()})
 o.removeFromParent()
}
// Shell flashes are shared between the ground and the metal shader without extra scene passes.
export const blastLights=sources
export function receiveBlasts(shader){
 shader.uniforms.blastLights={value:blastLights}
 shader.uniforms.flareTints={value:tones}
 shader.uniforms.fireSheet=lightMapUniform
 shader.vertexShader='varying vec3 blastPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
 #include <project_vertex>
 blastPos=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz+cameraPosition;
 `)
 shader.fragmentShader=groundGlow+'varying vec3 blastPos;uniform vec4 blastLights[5];uniform vec3 flareTints[5];\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 flash=vec3(0.);
 vec3 surfaceFacing=inverseTransformDirection(normal,viewMatrix);
 for(int i=0;i<5;i++){
  vec3 offset=blastLights[i].xyz-blastPos;
  float d2=dot(offset,offset);
  float side=.29+.89*max(0.,dot(surfaceFacing,offset)*inversesqrt(d2+.06));
  float falloff=max(1.-d2*.008,0.);
  flash+=flareTints[i]*(blastLights[i].w*side*falloff*falloff/(1.+d2*.265));
 }
 vec3 floorLight=groundCast(blastPos)*(1.-smoothstep(2.,11.,blastPos.y));
 outgoingLight+=flash*(diffuseColor.rgb+.11)+floorLight*(diffuseColor.rgb*.61+.116);
 #include <opaque_fragment>
 `)
}
