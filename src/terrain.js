import {createWater} from './ocean.js'
import {coast} from './waves.js'
import * as T from 'three'
import {groundGlow,lightMapUniform} from './firelight.js'
import {rng,clamp,tint,vec,TAU,PI,sin,cos,hypot,mix,group,disposeObject,Batch,receiveBlasts} from './mesh.js'
const A=Math.abs
function hash(x,z){
 let h=Math.imul(x,73729)^Math.imul(z,51683)
 h=Math.imul(h^h>>>13,1274126177)
 return ((h^h>>>16)>>>0)/4294967296
}
const smooth=x=>x*x*(3-2*x)
export function noise(x,z){
 const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
export function shore(z,map){return map===1?coast(z):map===0?21+4.4*sin(z*.185)+1.08*cos(z*.56):1e5}
export const farBank=z=>shore(z,0)+6+1.45*cos(.22*z)
const lane=(x,z)=>Math.min(A(A(x)-4.5)-.12,A(A(x)-(11+2.2*sin(.34*z+x*.07)))*.83,A((z*.69+x+1.6*sin(.49*x)+510)%17-8.5)*.8)
// Grade the two shoulders of the marching road. The planting strips
// retain a gentle crossfall, long undulations and a firm edge by the sea.
export const roadEdge=11.2
export function shoulder(x,z,m){
 const u=smooth(clamp((A(x)-7.62)/.95))
 const a=m===4?.014:m===5?.048:.105
 return u*a*(.93+.47*sin(.28*z+x*.17)+.29*cos(.41*z-x*.22)+.078*(A(x)-9.5))
}
export function height(x,z,m){
 const edge=A(x)<14.31?shoulder(x,z,m):0
 if(A(x)<=roadEdge)return edge
 let dx=A(x),s=shore(z,m),v=clamp((dx-6.1)*.178)
 if(m>=4)return mix(edge,v*(m===4?.027:.28)*noise(x*.51,z*.497),smooth(clamp((dx-roadEdge)/2.6)))
 const a=noise(x*.088+9,z*.097),b=noise(x*.33,z*.31)
 let raw=v*(.14+Math.pow(a,2)*2.77+.34*b+.125*sin(3*x)*sin(2.57*z)+Math.min(11.6,Math.max(0,dx-23)*.126)*a)
 if(m===3)raw=v*(.41+1.65*sin(dx*.261+sin(z*.127))**2*a+b*.28)
 if(dx<25)raw*=.44+.56*clamp(lane(x,z)*.51)
 raw=mix(edge,raw,smooth(clamp((dx-roadEdge)/3.1)))
 if(m===1||m===0){
  let d=m===0?Math.min(x-s,farBank(z)-x):x-s
  if(m===1){
   const beach=-.497-d*(.221+.027*sin(z*1.14))+.039*(b-.5)
   raw=mix(raw,Math.max(-2,beach),smooth(clamp((d+3.1)/2.14)))
  }else raw=mix(raw,Math.max(-2,-.53-d*.53),clamp((d+3)*.4))
 }
 return raw
}
function groundMaterial(tex,which){
 let m=new T.MeshLambertMaterial({map:tex[0],vertexColors:true})
 m.userData.cloudPhase={value:0}
 m.userData.track={value:1}
 m.customProgramCacheKey=()=>String(which)
 let biome=[
 `vec3 soil=mix(grass*vec3(.75,.91,.7),dirt*vec3(1.05,1.08,1.1),road);soil=mix(soil,stone,rock);`,
 `vec3 soil=mix(mix(grass*vec3(.68,.81,.62),dirt,road),stone,rock);soil=mix(soil,vec3(.88,.7,.45)*(dirt.r+.31),smoothstep(5.,11.,pos.x));
 float wet=pos.x-13.85-1.56*sin(pos.z*.16)-.45*cos(pos.z*.65)+.39*(fleck.g-.5);
 soil*=mix(vec3(1.),vec3(.32,.43,.48),smoothstep(-1.64,-.28,wet));`,
 `vec3 soil=mix(vec3(.69,.78,.85)*(.63+grass.r),stone*.77,rock*.81);soil*=1.-road*.46;`,
 `vec3 soil=mix((.71+dirt.r*.82+grass.r*.31)*vec3(.65,.39,.18),stone*vec3(1.54,.9,.52),rock);soil*=1.-.24*road;`,
 `vec2 t=abs(mod(pos.xz+9.,18.)-9.); float d=min(t.x,t.y);vec3 soil=vec3(.16,.18,.19)*(.52+stone.r);soil*=mix(.48,1.,smoothstep(2.3,2.4,d));if(d<.071&&mod(pos.z+pos.x,3.)<1.6)soil+=vec3(.6,.5,.32);if(abs(d-2.14)<.041)soil+=.37; `,
 `vec3 soil=mix(stone*vec3(.64,.59,.56),dirt*vec3(.59,.62,.65),road);soil*=.68;`
 ][which]
 m.onBeforeCompile=shader=>{
  receiveBlasts(shader)
  shader.uniforms.dirtMap={value:tex[1]};shader.uniforms.stoneMap={value:tex[2]}
  shader.vertexShader='varying vec3 pos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pos=position;')
  shader.uniforms.track=m.userData.track
  shader.uniforms.cloudPhase=m.userData.cloudPhase
  shader.fragmentShader='varying vec3 pos; uniform sampler2D dirtMap,stoneMap; uniform float cloudPhase,track;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
  vec2 p=pos.xz;
  vec3 grass=texture2D(map,p*.126).rgb, dirt=texture2D(dirtMap,p*.163).rgb,stone=texture2D(stoneMap,p*.091).rgb;
  vec3 fleck=texture2D(map,p*.043+grass.gb*.09).rgb;
  float road=smoothstep(.22,.74,vColor.r+fleck.g*.64+grass.r*.24);
  float rock=smoothstep(.49,.85,vColor.b+fleck.r*.49);
  ${biome}
  vec2 under=abs(blastPos.xz);
  float occlusion=1.-.75*(1.-smoothstep(4.4,7.23,under.x))*(1.-smoothstep(7.5,9.42,under.y));
  // Continuous tread marks are left behind the moving vehicle.
  float belt=(1.-smoothstep(.61,.86,abs(under.x-4.66)))*smoothstep(4.,8.,-blastPos.z);
  soil*=1.-track*belt*(.24+.19*smoothstep(-.28,.17,sin(pos.z*21.)));
  vec2 q=pos.xz*.147+vec2(cloudPhase,-cloudPhase*.29);
  float cover=sin(q.x-.41*q.y)+.65*cos(q.y*1.41+q.x*.54)+.28*cos(q.x*2.35-q.y*2.83);
  float light=mix(.69,1.21,smoothstep(-1.37,.64,cover+fleck.r));
  diffuseColor.rgb=soil*(.64+vColor.g*.77)*(.67+fleck.g*1.1)*occlusion*light;
  `).replace('#include <color_fragment>','').replace('#include <fog_fragment>',`
   #include <fog_fragment>
   gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(189.,261.,length(blastPos.xz)));
  `)
 }
 return m
}
// The terrain is triangulated on a non-uniform X grid. Sample the triangle
// actually drawn under a foot, including the coarser rows in distant tiles.
const nx=180,columns=Array.from({length:nx+1},(_,i)=>{
 const u=(i/nx-.5)*2
 return Math.fround(Math.round((u*44+u**5*46+u**9*196)*1e3)/1e3)
})
const rows=outer=>outer?17:57
const sampleTiles=new Map()
function gridHeight(tile,i,j){
 const index=j*(nx+1)+i
 let h=tile.grid[index]
 if(Number.isNaN(h)){
  h=Math.fround(height(columns[i],tile.off+40*j/tile.nz,tile.map))
  tile.grid[index]=h
 }
 return h
}
export function terrainSurface(x,z,map,distance=0){
 const id=Math.floor((z+20)/40),off=id*40-20,nz=rows(Math.abs(id-Math.floor((distance+20)/40))>2)
 const key=id*16+map+(nz===17?8:0)
 let tile=sampleTiles.get(key)
 if(!tile){
  if(sampleTiles.size>=28)sampleTiles.delete(sampleTiles.keys().next().value)
  tile={off,map,nz,grid:new Float32Array((nx+1)*(nz+1)).fill(NaN)}
  sampleTiles.set(key,tile)
 }
 let i=0,high=nx
 while(high-i>1){
  const mid=(high+i)>>1
  if(x>=columns[mid])i=mid
  else high=mid
 }
 const row=(z-off)*nz/40,j=Math.min(nz-1,Math.floor(row))
 const u=clamp((x-columns[i])/(columns[i+1]-columns[i])),v=row-j
 const a=gridHeight(tile,i+1,j),b=gridHeight(tile,i,j+1)
 return u+v<=1?gridHeight(tile,i,j)*(1-u-v)+a*u+b*v:
  gridHeight(tile,i+1,j+1)*(u+v-1)+a*(1-v)+b*(1-u)
}
function ground(root,mat,map,off,outer){
 let verts=[],idx=[],shade=[],uv=[]
 const nz=rows(outer)
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=columns[i],z=off+40*j/nz,y=height(x,z,map),r=lane(x,z),g=noise(x*.236,z*.262)
  verts.push(x,y,z);uv.push(x,z)
  shade.push(clamp(1.13-r*.74+g*.25-.18),.09+.77*noise(x*.144,z*.18)+.24*g,clamp(y*.36+g*.55-.16))
  if(i<nx&&j<nz){let a=j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)}
 }
 const geo=new T.BufferGeometry()
 for(let [k,d,n] of [['position',verts,3],['uv',uv,2],['color',shade,3]])geo.setAttribute(k,new T.Float32BufferAttribute(d,n))
 geo.setIndex(idx);geo.computeVertexNormals()
 let obj=new T.Mesh(geo,mat);obj.receiveShadow=true;root.add(obj)
}
const rockGeo=new T.DodecahedronGeometry(1,0).getAttribute('position')
function landscape(root,mats,map,off){
 const rand=rng(3142+off*547+map*907), b=new Batch(.28),f=new Batch()
 function rock(x,z,w,h,d){
  if(A(x)<roadEdge+w*1.35+.3)return
  const y=height(x,z,map)-.075,a=rand()*TAU
  let c=tint(map===2?0xa9bbc8:map===3?0xad7858:map>=4?0x5a5550:0x848682,map===2?1.13:.43+rand()*.63)
  function pt(i){
   let u=rockGeo.getX(i),v=rockGeo.getY(i),l=rockGeo.getZ(i),k=1+sin(u*14+v*62+l*43+x*71)*.182
   return [x+k*(u*w*cos(a)-l*d*sin(a)),y+k*(v+u*.16)*h,z+k*(l*d*cos(a)+u*w*sin(a))]
  }
  for(let i=0;i<rockGeo.count;i+=3){
   if(rockGeo.getY(i)<0&&rockGeo.getY(i+1)<0&&rockGeo.getY(i+2)<0)continue
   const high=rockGeo.getY(i)+rockGeo.getY(i+1)+rockGeo.getY(i+2)>1.24
   b.face(pt(i),pt(i+1),pt(i+2),null,high&&map===2?0xf8ffff:high&&map===0&&rand()>.42?0x98a05d:c)
  }
 }
 function foliage(x,z,h,k){
  if(A(x)<roadEdge+h*.5||map===1&&x>shore(z,1)-1.51)return
  let y=height(x,z,map),w=h*[.77,.76,1.7,1.85][k],a=rand()*PI,base=map===2?0xc1d4d7:0xffffff
  if(k<2)b.cyl(x,y+h*.32,z,h*.026,h*.72,0x423e32,5,h*.009)
  const c=tint(base,.6+rand()*.71)
  for(let i=0;i<(k<2?3:2);i++){
   const angle=a+i*PI/(k<2?3:2), dx=cos(angle)*w/2,dz=sin(angle)*w/2
   const p=(s,v)=>[x+dx*s,y+(v-.112)*h,z+dz*s]
   f.face(p(-1,0),p(1,0),p(1,1),p(-1,1),c,.57)
   f.uv.length-=8
   const u=(k%2)*.5,v=k<2?.42:0
   f.uv.push(u+.01,v+.01,u+.49,v+.01,u+.49,k<2?.999:.42,u+.01,k<2?.999:.42)
  }
 }
 for(let i=0;i<(map===4?8:map===5?116:68);i++){
  let x=(rand()-.5)*83,z=off+rand()*40
  if(A(x)<7.4||height(x,z,map)<-.32||lane(x,z)<.71)continue
  let radius=(.27+rand()**2*1.95)*(map===5?.49:1)
  for(let j=0;j<7;j++){
   let size=radius*(j===0?1:rand()*.67)
   rock(x+radius*(rand()-.5)*2.85,z+radius*(rand()-.5)*2.85,size,size*(.43+.58*rand()),size*(.6+rand()*.43))
  }
 }
 for(let i=0;i<270&&map!==4;i++){
  const x=(rand()-.5)*62,z=off+rand()*40,w=.028+rand()**4*.22
  if(A(x)<6.13||height(x,z,map)<-.33)continue
  rock(x,z,w,w*.69,w*1.37)
 }
 if(map<3||map===4){
  for(let i=0;i<57;i++){
   let x=(rand()-.5)*89,z=off+rand()*40
   if(A(x)<10||height(x,z,map)<-.2||lane(x,z)<.94)continue
   let size=.83+rand()*1.93
   for(let j=0;j<5;j++)foliage(x+(rand()-.5)*4,z+(rand()-.5)*4,size*(.5+rand()*.78),rand()>.5?0:1)
  }
 }
 if(map!==4)for(let i=0;i<(map>=2?310:1340);i++){
  let x=(rand()-.5)*58,z=off+rand()*40
  if(A(x)<5.92||height(x,z,map)<-.33||lane(x,z)<1.02)continue
  foliage(x,z,.154+rand()**3*.732,(rand()<.46||map===2)&&map!==3?2:3)
 }
 if(b.p.length)b.mesh(root,mats.rock,true)
 if(f.p.length)f.mesh(root,mats.leaf,true)
}
function building(parent,mats,map,x,z,h,rand){
 const city=map>=4, ruined=map!==4, w=city?3+rand()*2.9:2+rand(),d=city?4.7:2.87
 let b=new Batch(.26),c=city?0x84888b:0x8c8678,l=0x343936
 b.plate(0,.35,0,w+.57,1.19,d+.56,0x676863,.25,.93)
 if(!ruined){
  b.box(0,h/2,0,w,h,d,c)
  for(let i=1.38;i<h-.24;i+=1.29){
   b.box(0,i,0,w+.13,.69,d+.13,0x354956)
   for(let j=0;j<4;j++)b.box((j-1.5)*w/4,i,0,.13,.81,d+.24,c)
   for(let j=0;j<5;j++)b.box(0,i,(j-2)*d/5,w+.21,.81,.14,c)
  }
  b.box(0,h,0,w+.37,.36,d+.37,0x585e60)
  b.box(0,h+.64,0,w*.5,1.17,d*.4,c)
  b.cyl(-1,h+1.1,1,.057,2.3,l,5)
 }else{
  for(const s of [-1,1])for(let i=0;i<5;i++){
   const a=.23+rand()*.82,H=h*a
   b.box((i-2)*w*.2,H*.5,s*d*.439,w*.198,H,.37,i%2?c:0x7d7a71)
   if(i%2===0)b.cyl((i-2)*w*.2,H,s*d*.439,.034,1.19,l,5)
   b.box(w*s*.46,H*.41,(i-2)*d*.19,.34,H*.82,d*.19,c)
  }
  for(let j=0;j<12;j++)b.box((rand()-.5)*w*1.33,.79,(rand()-.5)*d*1.32,.19+rand(),.35+rand()*.41,.41,c,rand()*3)
  for(let i=1.35;i<h*.75;i+=1.46)b.box(-w*.1,i,-d*.13,w*.91,.23,d*.8,l,rand()*.09)
 }
 let model=b.mesh(parent,mats.rock)
 model.position.set(x,height(x,z,map)-.19,z);model.rotation.y=city?0:rand()*1.8
 return {x,z,y:model.position.y,h,w,d,model,hp:city?320:130}
}
// A shared material gives the approach to the city a readable scale
// without per-window draw calls. Dusty shells in the ruins stay dark.
function facade(){
 return new T.ShaderMaterial({vertexColors:true,
  uniforms:{fireSheet:lightMapUniform,daylight:{value:1},ruined:{value:0},mist:{value:new T.Color()},sunDir:{value:vec()}},
  vertexShader:`
   varying vec3 wall,n,tint,litAt;
   varying float depth;
   void main(){
    wall=position;n=normal;tint=color;
    litAt=(modelMatrix*vec4(position,1.)).xyz;
    vec4 p=modelViewMatrix*vec4(position,1.);
    depth=-p.z;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:groundGlow+`
   varying vec3 wall,n,tint,litAt;
   varying float depth;
   uniform vec3 mist,sunDir;
   uniform float daylight,ruined;
   float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   void main(){
    float key=step(.51,abs(n.x));
    float side=mix(wall.z,wall.x,key),across=mix(wall.x,wall.z,key);
    float seed=floor(side*9.);
    vec2 facade=vec2(across,wall.y)*vec2(1.76,.94)+vec2(seed,0.);
    vec2 cell=floor(facade),p=abs(fract(facade)-.5);
    float lamp=hash(cell+floor(side*3.)),grime=hash(vec2(cell.x,seed));
    float detail=1.-smoothstep(.48,1.33,max(fwidth(facade.x),fwidth(facade.y)));
    float panel=1.-smoothstep(.30,.39,p.y);
    float windowMask=panel*(1.-smoothstep(.30,.431,p.x))*detail;
    float f=max(0.,dot(n,sunDir)),lit=(.32+.68*f)*daylight;
    float stripe=smoothstep(.435,.49,p.y)*detail;
    vec3 base=tint*(.48+.38*grime+.2*lamp)*(.29+lit);
    vec3 glass=vec3(.068,.124,.168)*(.44+.51*lamp+.44*f)*daylight;
    float row=hash(vec2(cell.y,seed));
    float visible=step(.727+.162*daylight+.22*ruined,lamp)*step(.27,row);
    vec3 glow=mix(vec3(.47,.78,1.),vec3(1.,.52,.115),step(.51,row));
    glass+=visible*glow*(1.07-.69*daylight);
    vec3 c=mix(base,glass,windowMask*(1.-ruined*grime));
    c*=1.-.49*stripe;
    c=mix(c,tint*(.55+lit),abs(n.y));
    c*=.64+.36*smoothstep(-.5,4.,wall.y);
    c+=groundCast(litAt)*(.19+.23*windowMask)*(1.-smoothstep(2.,14.,litAt.y));
    c=mix(c,mist,smoothstep(22.,309.,depth));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 })
}
// One inexpensive static batch per distant tile. The continuous ground
// beneath it extends well past the outermost arrival arcs.
function outskirts(root,mats,map,off,outer){
 const r=rng((off+2394)*521+map*79),b=new Batch(),urban=map>=4,blocks=[]
 for(const sign of [-1,1]){
  const n=urban?79:64
  for(let i=0;i<n;i++){
   const x=sign*((outer?9:48)+r()*(outer?192:156)),z=off+2+r()*36
   const h=height(x,z,map)
   if(h<-.36||map===1&&x>shore(z,map))continue
   if(urban){
    const w=2+r()*3.43,y=(map===4?2:1.04)+r()**1.9*(map===4?14:7)
    const col=tint(map===4?0x687889:0x716352,.49+r()*.64)
    const first=b.p.length+1
    b.box(x,h+y*.5-.34,z,w,y,w*.92,col)
    if(y>7)b.box(x,h+y-.16,z,w*.53,.92,w*.61,0x44484e)
    blocks.push({x,z,w,d:w*.92,y:h,h:y+.66,hp:map===5?128:Math.round(165+8*y),top:h+y+.66,first,end:b.p.length,lift:0})
   }else if(map===0||map===2){
    const tall=1.14+r()*2.49
    const light=map===2?0xa2adae:0x3e5032
    const base=map===2?0x40525b:0x2c3728
    for(let j=0;j<3;j++){
     const y=h+tall*(.21+j*.276),width=(.28-.053*j)*tall
     const rim=Array.from({length:5},(_,k)=>{
      const a=k*TAU/5+x+j*.65
      return [x+cos(a)*width,y+.055*tall*sin(11*a),z+sin(a)*width]
     })
     const top=[x+.036*tall,y+tall*.48,z]
     for(let k=0;k<5;k++)b.face(top,rim[(k+1)%5],rim[k],null,j===2?light:j===0?base:tint(light,.66))
    }
   }else{
    // A fractured ridge sinks into the slope. Its two uneven rims cost
    // about the same as the old capped cones in the distance.
    const desert=map===3,w=1.13+r()**2*3.79
    const a=r()*TAU,dx=cos(a),dz=sin(a),rise=w*(.33+r()*(desert?.87:.43))
    const color=tint(desert?0xbd8356:0x979488,.6+r()*.72),lean=(r()-.5)*.51*w
    const ring=(u,y)=>Array.from({length:6},(_,j)=>{
     const q=TAU*j/6,d=cos(q)*w*(.76+r()*.47)*u,v=sin(q)*w*(.45+r()*.43)*u
     return [x+dx*d-dz*v+lean*(1-u),h+y+rise*(r()-.48)*.35,z+dz*d+dx*v]
    })
    const rim=ring(.39+r()*.21,rise*.55)
    b.rings([ring(1.33,-w*.58),rim],color,0,.62,false)
    const top=[x+lean,h+rise,z+lean*.51]
    for(let k=0;k<6;k++)b.face(top,rim[(k+1)%6],rim[k],null,color)
   }
  }
 }
 if(b.p.length){
  const mesh=b.mesh(root,urban?mats.towers:mats.rock,false)
  if(urban){
   const positions=mesh.geometry.attributes.position
   positions.setUsage(T.DynamicDrawUsage)
   return {positions,blocks,base:positions.array.slice()}
  }
 }
}

// Keep a clear sight line to the hull from low orbit angles. The foreground
// roofline can recede below the deck, leaving buildings along both sides.
// This is visual only. Heights and collision shapes stay in world space.
export function roofCut(camera,cx=0,cz=0,focus=0){
 const {y}=camera.position,x=camera.position.x-cx,z=camera.position.z-cz
 const radius=hypot(x,z)||.01,dx=x/radius,dz=z/radius
 const aspect=clamp(camera.aspect,.6,1.8)
 return (px,pz,top)=>{
  px-=cx;pz-=cz
  const along=px*dx+pz*dz
  if(along<=0||along>radius+6)return 0
  const side=A(px*dz-pz*dx),k=clamp(1-along/radius)
  const half=5.1+k*(8.1+aspect*5.22)
  if(side>=half+7.6)return 0
  const clear=smooth(clamp((half+7.6-side)/7.6))
  const cap=mix(focus,y,clamp((along-4.1)/radius))-1.11
  return Math.max(0,top-cap)*clear*smooth(clamp(along/7))
 }
}
// Include the distant, merged city blocks in the height lookup without
// scanning the entire city for every low craft on every simulation step.
function cityGrid(tiles){
 const cells=new Map(),empty=[]
 const unit=22
 function insert(a){
  const u=Math.floor(a.x/unit),v=Math.floor(a.z/unit)
  for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
   const key=i+32*j
   let entries=cells.get(key)
   if(!entries)cells.set(key,entries=[])
   entries.push(a)
  }
 }
 for(const tile of tiles.values()){
  for(const a of tile.props)insert(a)
  if(tile.skyline)for(const b of tile.skyline.blocks)insert(b)
 }
 return (x,z)=>cells.get(Math.floor(x/unit)+32*Math.floor(z/unit))||empty
}

// Near buildings are separate meshes and the skyline shares a vertex
// buffer. Both use the same event time and fall in the scrolling world.
export function collapse(sim,a,credit=true){
 if(a.fall!=null||sim.practice)return
 a.hp=0;a.fall=sim.t
 if(credit)sim.state.breaks++
 if(a.model&&!a.model.isMesh)a.model.visible=false
 sim.emit('collapse',a)
}
function descent(a,time){
 const t=clamp((time-a.fall)/(.36+Math.min(15,a.h)*.025))
 return (a.h+3.1)*t*t
}
export class Terrain{
 constructor(scene,tex,leaf){
  this.scene=scene;this.tiles=new Map()
  this.mats={leaf:new T.MeshLambertMaterial({map:leaf,vertexColors:true,side:T.DoubleSide,alphaTest:.49}),rock:new T.MeshLambertMaterial({vertexColors:true,map:tex[2],color:new T.Color().setRGB(3.35,3.35,3.35)})}
  this.mats.leaf.shadowSide=T.DoubleSide
  this.mats.towers=facade()
  this.tex=tex
  this.surface=createWater();this.scene.add(this.surface)
 }
 set(which){
  for(let tile of this.tiles.values())disposeObject(tile.g)
  this.tiles.clear();this.which=which;this.center=null;this.nearbyRoofs=null
  this.mats.ground?.dispose()
  this.mats.ground=groundMaterial(this.tex,which)
  this.surface.visible=which<2
  this.step(0,0,1)
 }
 clearView(camera,distance,cx=0,cz=0,focus=0){
  if(this.which<4&&focus===0&&!this.needsRestore)return
  // Restore displaced props after leaving a low tracking shot.
  this.needsRestore=this.which<4&&focus!==0
  const cut=this.which<4&&!this.needsRestore?()=>0:roofCut(camera,cx,cz,focus)
  for(const {g,props,skyline} of this.tiles.values()){
   if(!g.visible)continue
   for(const a of props)if(a.hp>0)a.model.position.y=a.y-cut(a.x,a.z-distance,a.h+a.y+2.35)
   if(!skyline)continue
   const {blocks,positions,base}=skyline
   let dirty=false
   for(const b of blocks){
    const lift=b.fall!=null?Math.max(b.lift,descent(b,this.time)):cut(b.x,b.z-distance,b.top)
    if(lift===b.lift)continue
    for(let i=b.first;i<b.end;i+=3)positions.array[i]=base[i]-lift
    b.lift=lift;dirty=true
   }
   if(dirty)positions.needsUpdate=true
  }
 }
 step(distance,time,light,level=0,chassis=0){
  this.time=time
  if(this.which>=4){
   const u=this.mats.towers.uniforms
   u.daylight.value=light;u.ruined.value=Number(this.which===5)
   u.mist.value.copy(this.scene.fog?.color??this.surface.material.uniforms.haze.value)
   u.sunDir.value.copy(this.surface.material.uniforms.sunRay.value).normalize()
  }
  this.mats.ground.userData.track.value=chassis===2?0:1
  this.mats.ground.userData.cloudPhase.value=time*.091
  this.surface.prepare(this.which,level===2)
  this.surface.material.uniforms.travel.value=distance
  this.surface.material.uniforms.time.value=time
  this.surface.material.uniforms.light.value=light
  let center=Math.floor((distance+20)/40),map=this.which
  for(let [i,tile] of this.tiles)if(Math.abs(i-center)>7){disposeObject(tile.g);this.tiles.delete(i)}
  this.props=[]
  for(let i=center-7;i<=center+7;i++){
   const outer=Math.abs(i-center)>2
   const old=this.tiles.get(i)
   if(old&&old.outer!==outer){disposeObject(old.g);this.tiles.delete(i)}
   if(!this.tiles.has(i)){
    let g=group(this.scene),offset=i*40-20,rand=rng(i*67823+539),props=[]
    ground(g,this.mats.ground,map,offset,outer)
    const skyline=outskirts(g,this.mats,map,offset,outer)
    if(!outer)landscape(g,this.mats,map,offset)
    if(!outer)for(const s of [-1,1]){
     let k=map===4?22:map===5?18:4
     for(let j=0;j<k;j++){
      const x=s*(map>=4?14.78+Math.floor(j/5)*7.45:14.25+rand()*15),z=offset+(map>=4?4+(j%5)*8:rand()*40)
      if(height(x,z,map)<-.35||map===1&&x>shore(z,1)-2.5)continue
      const h=map===4?3.7+rand()*Math.min(14,(A(x)-7)*.53):map===5?2.36+rand()*5.29:1.55+rand()*2.1
      props.push(building(g,this.mats,map,x,z,h,rand))
     }
    }
    this.tiles.set(i,{g,outer,props,skyline,casters:g.children.filter(m=>m.castShadow)})
   }
   let tile=this.tiles.get(i);tile.g.position.z=-distance;tile.g.visible=Math.abs(i*40-distance)<284
   const casts=level===0||Math.abs(i*40-distance)<(level===1?52:39)
   if(casts!==tile.casts){
    for(let o of tile.casters)o.castShadow=casts
    tile.casts=casts
   }
   for(const o of tile.props){
    if(o.hp>0&&A(o.z-distance)<96)this.props.push(o)
    else if(o.fall!=null&&o.model.visible){
     const drop=descent(o,time)
     o.model.position.y=Math.min(o.model.position.y,o.y-drop)
     o.model.rotation.x=.18*drop/(o.h+3.1)
     if(drop>=o.h+3.09)o.model.visible=false
    }
   }
  }
  if(map>=4&&center!==this.center){
   this.center=center
   this.nearbyRoofs=cityGrid(this.tiles)
  }
 }
}
