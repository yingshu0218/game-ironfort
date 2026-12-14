import {signatures} from './signatures.js'
import {Trails} from './tracers.js'
import {Barrage} from './barrage.js'
import {Exhaust} from './exhaust.js'
import {DamageReadout} from './readout.js'
import {afterKill,surfaceWreck} from './wrecks.js'
import {CameraPulses,massive} from './impact.js'
import {Fronts,visualFloor} from './fronts.js'
import {EnemyFire} from './enemyFire.js'
import * as T from 'three'
import {Firelight,sources,tones} from './firelight.js'
import {Batch,PI,TAU,sin,cos,vec,clamp,mix} from './mesh.js'
import {unitPoint,wakePoint} from './airframe.js'
import {isGiant} from './airspace.js'
import {Vapor} from './vapor.js'
import {legions,modelScale} from './legions.js'
import {drivePose,deckPoint,stations,solveLeg} from './walk.js'
import {hulls,waterAt} from './waves.js'
import {height} from './terrain.js'
const random=Math.random
// The render batches share depth with the physical scene, keeping far fire behind the hull.
export class Plumes{
 constructor(scene,map,add,order,capacity=6200){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const attr=(name,n)=>{
   let a=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n)
   a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a
  }
  this.pos=attr('offset',3);this.data=attr('dimensions',4);this.rgba=attr('tone',4)
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{atlas:{value:map},flarePoints:{value:sources},flareTints:{value:tones}},blending:add?T.AdditiveBlending:T.NormalBlending,
   vertexShader:`
    uniform vec4 flarePoints[5];
    uniform vec3 flareTints[5];
    attribute vec3 offset;
    attribute vec4 dimensions,tone;
    varying vec2 v;
    varying vec4 tint;
    varying float mode;
    void main(){
     float a=dimensions.z;
     vec2 local=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*dimensions.xy);
     vec4 p=modelViewMatrix*vec4(offset,1.);
     if(dimensions.w>4.5)p+=modelViewMatrix*vec4(local.x,0.,local.y,0.);
     else p.xy+=local;
     v=uv;tint=tone;mode=dimensions.w;
     if((mode>.5&&mode<1.5)||(mode>3.5&&mode<4.5)){
      vec3 world=offset+(vec4(local,0.,0.)*viewMatrix).xyz;
      vec3 fire=vec3(0.);
      for(int i=0;i<5;i++){
       vec3 d=world-flarePoints[i].xyz;
       float d2=dot(d,d);
       fire+=flareTints[i]*flarePoints[i].w*max(0.,1.-d2*.009)/(2.3+d2*.51);
      }
      tint.rgb+=min(vec3(.79),fire*.71);
     }
     tint.a*=dimensions.w>4.5?smoothstep(.6,4.,-p.z):smoothstep(2.5,12.,-p.z);
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec2 v;
    varying vec4 tint;
    varying float mode;
    uniform sampler2D atlas;
    void main(){
     float d=distance(v,vec2(.5))*2.;
     if(mode>5.5){
      vec2 uv=abs(v-.5)*2.;
      float edge=max(max(uv.x,uv.y),.59*(uv.x+uv.y));
      float rib=1.-smoothstep(.31,.43,abs(fract(v.y*7.)-.5));
      gl_FragColor=vec4(tint.rgb,tint.a*(.37+.63*rib)*(1.-smoothstep(.82,1.,edge)));
      return;
     }
     if(d>1.) discard;
     float f=1.-smoothstep(.76,1.,d);
     vec4 c=tint;
     if(mode<.5)c.a*=pow(1.-d,2.4);
     else if(mode<4.5){
      vec2 uv=v*.5+vec2(mod(mode-1.,2.)*.5,mode<2.5?.5:0.);
      vec3 s=texture2D(atlas,uv).rgb;
      if(mode<1.5||mode>3.5){c.a*=min(s.r*1.63,1.)*f;c.rgb*=.5+.69*s.r;}
      else {c.rgb*=s*1.07;c.a*=f;}
     }else c.a*=pow(1.-d*d,2.);
     gl_FragColor=c;
    }`})
  const obj=new T.Mesh(g,m);obj.frustumCulled=false;obj.renderOrder=order;scene.add(obj)
  this.g=g;this.map=map;this.count=0
 }
 add(x,y,z,w,h,ang,k,r,g,b,a){
  if(this.count>=this.pos.count)return
  let i=this.count++
  this.pos.setXYZ(i,x,y,z);this.data.setXYZW(i,w,h,ang,k);this.rgba.setXYZW(i,r,g,b,a)
 }
 end(){
  this.g.instanceCount=this.count;this.count=0
  for(let attr of [this.pos,this.data,this.rgba]){
   attr.clearUpdateRanges();attr.addUpdateRange(0,this.g.instanceCount*attr.itemSize);attr.needsUpdate=true
  }
 }
}
const frost=[.27,.818,1],ivory=[1,.939,.66],honey=[1,.572,.085]
const warm=[1,.39,.09],yellow=[1,.73,.285],hot=[1,.14,.026],blue=[.46,.82,1],pale=[1,.87,.61],scarlet=[1,.098,.048],smoke=[.24,.222,.21],dust=[.81,.713,.566],mist=[.93,.91,.85]
export class Effects {
 constructor(scene,atlas,mat){
  this.puff=new Plumes(scene,atlas,false,3);this.flash=new Plumes(scene,atlas,true,5)
  this.readout=new DamageReadout()
  this.pulses=new CameraPulses()
  this.fronts=new Fronts(scene)
  this.illumination=new Firelight()
  this.barrage=new Barrage();this.exhaust=new Exhaust(scene)
  this.hostile=new EnemyFire(scene,mat);this.traces=new Trails(scene);this.vapor=new Vapor(scene)
  this.temp=new T.Object3D()
  const comet=new Batch()
  comet.cyl(0,0,0,.088,.796,0xf2eee3,8,.089,2)
  comet.cyl(0,0,.543,.089,.286,0x6a8298,8,.012,2)
  comet.cyl(0,0,-.394,.108,.156,0x293740,8,.097,2)
  comet.box(0,0,-.26,.381,.036,.208,0x9898a5)
  comet.box(0,0,-.26,.036,.381,.208,0x9898a5)
  comet.cyl(0,0,.257,.091,.072,0xe98836,10,.091,2)
  comet.cyl(0,0,-.076,.091,.043,0x263345,10,.091,2)
  comet.cyl(0,0,-.481,.088,.024,[.79,1.52,2.38],10,.081,2)
  this.comets=new T.InstancedMesh(comet.geo(),mat,128)
  const ember=new Batch()
  ember.cyl(0,0,.048,.161,.68,0x41434c,12,.154,2)
  ember.cyl(0,0,.094,.164,.12,0xe3aa64,12,.164,2)
  ember.cyl(0,0,.483,.154,.196,0xbeb9ac,12,.09,2)
  ember.cyl(0,0,.625,.09,.09,0xb57a42,12,.018,2)
  ember.cyl(0,0,-.289,.166,.117,0xff842d,12,.166,2)
  ember.cyl(0,0,-.396,.138,.093,0x362827,12,.156,2)
  for(const z of [-.192,.18,.334]){
   ember.cyl(0,0,z,.165,.016,0x9898a5,12,.165,2)
  }
  ember.cyl(0,0,.243,.164,.058,0x303743,12,.164,2)
  ember.cyl(0,0,-.445,.121,.015,[2.8,1.19,.152],12,.119,2)
  this.embers=new T.InstancedMesh(ember.geo(),mat,160)
  this.embers.frustumCulled=false;this.embers.count=0;scene.add(this.embers)
  this.comets.frustumCulled=false;this.comets.count=0;scene.add(this.comets)
  this.forward=vec(0,0,1)
  this.tip=vec()
  let geo=new T.DodecahedronGeometry(.66,0)
  const attr=geo.getAttribute('position')
  for(let i=0;i<attr.count;i++){
   let x=attr.getX(i),z=attr.getZ(i)
   attr.setXYZ(i,x+z*.33,attr.getY(i)+sin((z+x)*3.2)*.17,z)
  }
  geo.computeVertexNormals()
  this.debris=new T.InstancedMesh(geo,new T.MeshLambertMaterial({color:0xffffff}),550)
  this.debris.castShadow=true;this.debris.frustumCulled=false;scene.add(this.debris)
  this.clear()
 }
 clear(){this.exhaust.clear();this.barrage.clear();this.readout.clear();this.pulses.clear();this.glints=[];this.fronts.clear();this.hostile.rings=[];this.vapor.clear();this.parts=[];this.scraps=[];this.tick=0;this.shake=0;this.stepMarks=[];this.stepDrop=0;this.scars=[];this.flashes=[];this.wrecks=[];this.aftershock=[]}
 sprite(p,k,col,size,life,grow,opacity,velocity=vec(),drift=1){
  if(this.parts.length>4800||this.parts.length>4200&&(k===1||k===4||k===7)&&size<1.6)return
  if(this.detail&&k===7&&random()<(this.detail===1?.26:.57))return
  this.parts.push({p:p.clone(),k,col,size,life,grow,opacity,v:velocity,t:0,spin:random()*TAU,drift})
 }
 spark(p,large=false){
  const a=random()*TAU,v=(1+random()*7)*(large?1.66:1)
  this.sprite(p,7,random()>.6?yellow:warm,.02+random()*.035,.18+random()*.56,0,1,vec(cos(a)*v,2+random()*8,sin(a)*v))
 }
 fragment(p,s,concrete=false){
  const a=random()*TAU,v=1+random()*6
  const size=(.081+random()**2*.38)*s
  if(this.scraps.length>=(this.detail===2?180:this.detail===1?340:520))this.scraps.shift()
  this.scraps.push({p:p.clone(),v:vec(cos(a)*v,random()*7+2,sin(a)*v),scale:vec(size,size*(.21+random()*.65),size*(.62+random()*.47)),
   twist:vec(random()*16,random()*13,random()*17),rot:vec(a,0,a),age:0,life:2+random()*3,color:new T.Color(concrete?0x777367:random()<.17?0xa33018:0x343032)})
 }
 bang(p,r,big=false){
  this.flashes.push({p:p.clone(),life:.35,w:r*2.35})
  this.sprite(p,0,hot,5*r,.31,1,.96)
  this.sprite(p,3,[1,.92,.78],r*2,.64,r*1.86,1.21,vec(0,.66,0))
  this.sprite(p,2,[1,.96,.8],r*.73,.81,r*1.4,1.21,vec(0,1.5,0))
  for(let i=0;i<(big?11:3);i++){
   const k=i===0?smoke:[.35,.312,.27]
   this.sprite(p,4,k,r*(.5+random()*.4),1.2+random()*1.34,r*1.34,.83,vec(random()*2-1,random()*2+.28,-random()*1.6))
  }
  for(let i=0;i<(big?23:9);i++)this.spark(p,big)
  if(big){
   for(let i=0;i<13;i++)this.fragment(p,r*.68)
   if(p.y<2)this.scars.push({p:p.clone(),age:0,r:r*(1.3+random()*.47)})
   this.shake=Math.max(this.shake,.052)
  }
 }
 spray(p,scale,sim){
  const y=waterAt(sim,p.x,p.z)
  sim.wakes?.impact(sim,p,scale)
  for(let i=0;i<18;i++){
   const a=TAU*(i+random())/18,r=(1.03+random()*3.24)*scale
   const v=vec(sin(a)*r,(11.5-r)*scale+random()*2,cos(a)*r)
   this.sprite(vec(p.x,y+.02,p.z),6,mist,.43+random()*.46,.8+random()*.45,1.08,.82,v)
  }
 }
 broadside(p,u,sim){
  const right=vec(u.z,0,-u.x).normalize(),up=vec().crossVectors(u,right)
  const count=this.detail===2?9:16
  const ash=sim.state.map===2?[.75,.79,.84]:[.56,.524,.489]
  // A brief hot tongue leads the slower expanding roll of smoke.
  this.sprite(p,2,[1,.72,.438],1.61,.268,2.38,1.26,u.clone().multiplyScalar(15.7))
  for(let i=0;i<count;i++){
   const a=TAU*(i+random()*.46)/count,r=2.76+random()*1.14
   const v=u.clone().multiplyScalar(4.05+random()*2.2)
   v.addScaledVector(right,cos(a)*r*1.25).addScaledVector(up,sin(a)*r)
   this.sprite(p,1,ash,.86+random()*.62,.84+random()*.53,2.97,.445,v)
   if(i%3===0){
    this.sprite(p,3,[1,.63,.36],.94,.199+random()*.093,.89,.86,v.clone().multiplyScalar(1.86))
   }
  }
  // Lift dust just outside the hull, never on a deck or below sea level.
  for(const side of [-1,0,1]){
   const x=p.x+u.x*3.1+side*right.x*1.74,z=p.z+u.z*3.1+side*right.z*1.74
   if(Math.abs(x)<7.2&&Math.abs(z)<10.3)continue
   const y=visualFloor(sim,x,z)
   const powder=y<0||sim.state.map===2?mist:sim.state.map===4?ash:dust
   this.sprite(vec(x,y+.22,z),4,powder,1.51,1.19,3.8,.57,
    vec(u.x*4.68+side*right.x*1.88,1.45,u.z*4.68+side*right.z*1.88))
  }
 }
 strike(b){
  const tint=signatures[b.type]?.tint||honey
  for(const hit of b.strikes){
   this.readout.note(hit)
   const {p,x,z,strength:s,finish,large}=hit
   const heavy=s>.57,bright=heavy||finish
   const size=(bright?1.32:.84)*(.82+s)*(large?1.29:1)
   if(bright){
    if(heavy||large)this.pulses.push('contact',p,Math.min(1.23,s*(large?1.08:.79)))
    this.flashes.push({p:p.clone(),life:.15,w:1.75*size,tint})
   }
   if(this.glints.length<80||bright){
    if(this.glints.length>=96)this.glints.shift()
    this.glints.push({p:p.clone(),size,life:bright?.188:b.type===8?.078:b.type===5?.139:.112,t:0,bright,tint})
   }
   const n=heavy?(this.detail===2?6:12):finish?7:this.detail===2?1:3
   // An asymmetric fan of incandescent flecks spreads back from the
   // struck surface. A nearby burst can mark several separate hulls.
   for(let j=0;j<n;j++){
    const a=TAU*(j+random()*.74)/n
    const lift=sin(a),side=cos(a),v=(.41+random()*.8)*(bright?14:7.8)
    const back=.32+random()*.8,up=hit.air?.17:.54
    const velocity=vec((side*z-back*x)*v,(lift+up)*v,(-side*x-back*z)*v)
    this.sprite(p,7,j%4===0?ivory:tint,bright?.064:.041,(bright?.22:.092)+random()*(bright?.29:.134),0,1.27,velocity)
    if(heavy&&!(j%4)){
     const q=p.clone().addScaledVector(velocity,.045)
     this.sprite(q,4,smoke,.39,.67,1.18,.71,velocity.clone().multiplyScalar(.22))
    }
   }
  }
 }
 event(name,arg,size,sim){
  if(name==='wave'||name==='return'){
   this.exhaust.clear();this.barrage.clear()
   if(name==='wave'&&Array.isArray(size))this.barrage.carry(size)
  }
  if(name==='impact'||name==='flak'||name==='detonate'||name==='divide'){
   if(arg.start&&arg.p&&sim){
    this.exhaust.sample(arg,sim,this.detail,true)
    this.barrage.finish(arg,sim)
   }
  }
  if(name==='impact'&&arg.k===4&&arg.hull&&(arg.radius||arg.origin===4))this.pulses.push('hull',arg.p,arg.origin===4?.76:.39)
  if(arg?.strikes?.length&&(name==='impact'||name==='flak'||name==='detonate'))this.strike(arg)
  if(arg?.attack?.form&&this.hostile.event(this,name,arg))return
  if(name==='launchWing'){
   const hue=legions[arg.legion].trace
   this.sprite(arg.p,0,hue,4.7,.42,1.3,1.31)
   for(let j=0;j<5;j++)this.sprite(arg.p,1,mist,.88,.84,1.9,.26,
    vec(.37*arg.vx+3*random()-1.5,-.4-2*random(),.37*arg.vz+3*random()-1.5))
   return
  }
  if(name==='mechStep'){
   const {p,width}=arg,map=sim.state.map
   const c=map===2?mist:map===3?[.89,.57,.29]:map>=4?[.53,.52,.49]:dust
   const count=this.detail===2?2:width>1?6:3
   for(let j=0;j<count;j++){
    const a=TAU*(j+random()*.66)/count
    this.sprite(p,4,c,width*.29,.44+random()*.28,.69*width,map===4?.26:.52,
     vec(cos(a)*width*1.25,random()*.62,sin(a)*width*1.25))
   }
   return
  }
  if(name==='footfall'){
   const p=arg.p,map=sim.state.map
   this.stepMarks.push({x:p.x,y:p.y,z:arg.z,age:0})
   this.stepDrop=Math.max(this.stepDrop,arg.side>0?.037:.067)
   const powder=map===2?mist:map===3?[.89,.57,.29]:map>=4?[.53,.52,.49]:dust
   const n=this.detail===2?7:13
   for(let i=0;i<n;i++){
    const a=TAU*(i+random())/n,u=sin(a),v=cos(a),speed=.72+random()*1.23
    const site=vec(p.x+.71*u,p.y+.087,p.z+.92*v)
    this.sprite(site,4,powder,.37+.22*random(),.64+random()*.59,.7+random()*.45,map===4?.31:.63,
     vec(u*speed,.27+random()*.49,v*speed))
    if(i%3===0&&map!==4){
     this.fragment(site,.44,true)
     const chip=this.scraps.at(-1)
     chip.v.set(u*speed,1.15+1.3*random(),v*speed)
    }
   }
   return
  }
  if(name==='unload'){
   const p=arg.p
   for(let j=0;j<3;j++)this.sprite(p,1,mist,.22,.46,.54,.32,vec(Math.sign(p.x)*(.48+random()),.41,.4-random()))
   return
  }
  if(['release','slide','lock'].includes(name)){
   const h=vec(arg.x,arg.y-.2,arg.z),lock=name==='lock'
   for(let j=0;j<(lock?14:7);j++){
    const a=TAU*random(),v=.55+random()*1.75
    if(lock)this.spark(h)
    else this.sprite(h,1,mist,.44,.69,1.31,.68,vec(cos(a)*v,1.33,sin(a)*v))
   }
   if(lock)this.shake=Math.max(this.shake,.091)
  }else if(name==='brace'||name==='seat'||name==='land'){
   const land=name==='land'
   this.shake=Math.max(this.shake,land?.32:.113)
   const pose=drivePose(sim)
   const points=[]
   if(land&&arg.to===2){
    for(const leg of stations){
     const {shoe}=solveLeg(sim,pose,leg)
     this.stepMarks.push({x:shoe.x,y:shoe.y,z:shoe.z+sim.distance,age:0})
     points.push(shoe)
    }
   }else if(name==='brace'){
    for(const s of [-1,1])for(const z of [-4.16,0,4.16])points.push(vec(s*6.92,.1,z))
   }else{
    for(const s of [-1,1])for(let i=-3;i<=3;i++)points.push(vec(s*(land?5.38:6.19),land?.2:pose.lift+pose.ride+.57,i*2.35))
   }
   for(const p of points){
    const s=Math.sign(p.x)
    for(let j=0;j<(land?7:3);j++){
     this.sprite(p,4,sim.state.map===2?mist:dust,.8+random(),1.38,1.82,.74,vec(s*(.55+random()*2),random()*.9,random()*2-1))
    }
    if(!land)this.spark(p)
   }
  }else if(name==='mend'){
   const u=arg.to.clone().sub(arg.from)
   for(let j=0;j<=15;j++){
    const t=j/15,p=arg.from.clone().addScaledVector(u,t)
    p.y+=1.02+2.35*sin(t*PI)
    this.sprite(p,0,[.28,1,.84],.66,.47,.44,1.14,vec(0,.41,0))
   }
   this.sprite(arg.to.clone().add(vec(0,.83,0)),0,[.25,1,.76],3,.68,.81,1.38)
  }else if(name==='muzzle'){
   const k=arg.k,p=arg.p,type=arg.type,profile=signatures[type]
   if(sim)this.barrage.ignite(arg,sim)
   if(type===8){
    this.sprite(p,0,profile.tint,.85,.052,.23,1.24)
    this.sprite(p,3,ivory,.436,.044,.33,1.39)
    return
   }
   if(type===7){
    this.flashes.push({p:p.clone(),life:.141,w:1.93,tint:[.107,.604,1]})
    this.sprite(p,0,frost,3.8,.22,.21,1.55)
    for(let i=0;i<5;i++)this.sprite(p,1,mist,.836,.79,1.4,.51,vec(random()-.5,-.4,random()-.5))
    return
   }
   if(type===6&&arg.lateral>0){
    this.flashes.push({p:p.clone(),life:.189,w:3.26,tint:profile.light})
    this.sprite(p,1,dust,.96,.62,1.31,.44,vec(.23,.43,-.14))
    for(let j=0;j<5;j++)this.spark(p)
   }
   const w=[.54,2.67,1.05,.84,1.51,.59,1.49][type]??(arg.origin===4?1.98:.58)
   const life=type===1?.29:type===4?.18:profile?.duration??.083
   this.sprite(p,0,k===4?legions[arg.legion]?.trace??scarlet:profile?.tint||warm,w*1.94,life,.17,type===1?1.58:1.13)
   this.sprite(p,3,type===5?blue:type===2?[.89,.83,1]:[1,.92,.78],w,life,w*.47,1.45)
   if(type===1||type===4){
    const main=type===1
    const u=arg.end.clone().sub(p);u.y+=arg.rise*4;u.normalize()
    // A compact white core, expanding blast envelope and a slower exhaust cone.
    this.sprite(p,2,[1,.88,.57],w*.68,life*1.14,w*.74,1.59,u.clone().multiplyScalar(5.3))
    if(!main||Math.abs(arg.lateral)<.01){
     if(main)this.pulses.push('launch',p,1.01)
     else this.shake=Math.max(this.shake,.03)
     this.flashes.push({p:p.clone(),life:main?.33:.16,w:main?6.6:2.7,tint:profile.light})
     this.sprite(p,1,dust,w*.75,1.12,w*.89,.41,u.clone().multiplyScalar(1.09))
     if(main){
      this.barrage.launch(p,u,sim)
      this.broadside(p,u,sim)
      this.sprite(p,0,hot,9.3,.36,1.4,.66)
      for(let j=0;j<4;j++){
       const v=u.clone().multiplyScalar(3.21+random()*1.27)
       v.x+=random()*3.4-1.7;v.z+=random()*3.4-1.7
       this.sprite(p,4,[.57,.54,.49],1.22,.96+random()*.42,2.34,.57,v)
      }
     }
     for(let i=0;i<(main?17:5);i++){
      const v=u.clone().multiplyScalar(7+random()*10)
      v.x+=random()*6-3;v.y+=random()*5;v.z+=random()*6-3
      this.sprite(p,7,i%3?warm:yellow,.044,.18+random()*.31,0,1.18,v)
     }
    }
   }
  }else if(name==='plume'){
   return // Exhaust samples the actual path once per simulation step.
  }else if(name==='detonate'||name==='flak'&&arg.type===6){
   const b=arg.p,missile=arg.type===7
   this.flashes.push({p:b.clone(),life:.218,w:missile?3.5:4.22,tint:missile?[.13,.53,1]:[1,.49,.108]})
   this.fronts.add(b,missile?3.7:4.7,missile?'cold':'flak')
   const c=signatures[arg.type]?.tint??frost,n=missile?17:24
   this.sprite(b,0,c,missile?8.23:10.18,.295,2.31,1.63)
   this.sprite(b,3,ivory,2.78,.53,1.86,1.44)
   for(let i=0;i<n;i++){
    const a=i*2.39996,h=(i+.5)*2/n-1,r=Math.sqrt(1-h*h)
    const v=vec(cos(a)*r,h,sin(a)*r).multiplyScalar(7.5+random()*7.8)
    this.sprite(b,7,i%3?c:ivory,.059,.19+.27*random(),0,1.24,v)
    if(i%3===0)this.sprite(b,4,[.164,.161,.178],.636,1.39+random()*.54,1.47,.93,v.clone().multiplyScalar(.106))
   }
  }else if(name==='flak'){
   const b=arg.p
   const silver=signatures[2].tint
   this.sprite(b,3,silver,1.71,.19,1.17,1.28)
   this.sprite(b,0,silver,3.54,.18,.6,1.56)
   for(let i=0;i<3;i++){
    const v=vec(random()*1.36-.68,.18+random()*.49,random()*1.36-.68)
    this.sprite(b,4,[.18,.17,.16],.62,.97+random()*.63,1.29,.89,v)
   }
   for(let i=0;i<7;i++){
    const a=TAU*i/7
    this.sprite(b,7,silver,.053,.18+random()*.08,0,1.21,vec(cos(a)*8,sin(a)*8,random()*7-3.5))
   }
  }else if(name==='impact'){
   if(arg.straight){
    this.sprite(arg.p,0,signatures[arg.type]?.tint??warm,1.24,.088,.24,1.18)
    this.spark(arg.p)
    return
   }
   const water=sim.state.map<2&&arg.p.y<.87&&height(arg.p.x,arg.p.z+sim.distance,sim.state.map)<waterAt(sim,arg.p.x,arg.p.z)
   if(water&&(arg.k===1||arg.k===3))arg.wet=true
   if(arg.radius){
    const player=arg.k===1,main=arg.type===1,nearMiss=arg.k===4&&!arg.hull
    if(player||nearMiss){
     // Each barrel makes its own plume, including the shells that land
     // in empty terrain. The dust front expands to the actual damage radius.
     const size=main?2.06:player?1.11:.74,p=arg.p.clone()
     p.y=visualFloor(sim,p.x,p.z)+.16
     const snow=sim.state.map===2
     if(main)this.fronts.add(p,arg.radius,water?'sea':snow?'ice':'dry')
     if(water){
      this.spray(p,main?1.19:.76,sim)
      this.sprite(p,0,pale,size*2.35,.24,.68,1.04)
     }else{
      this.bang(p,size)
      if(main){
       for(let j=0;j<5;j++)this.fragment(p,1.04,true)
       this.scars.push({p:p.clone(),age:0,r:3.74})
      }
     }
     if(player&&!main){
      // Secondary impacts spread out in a low amber fan below the taller main plumes.
      this.sprite(p,0,signatures[4].tint,3.8,.18,1.3,1.41)
      for(let j=0;j<(this.detail===2?3:6);j++){
       const a=j*2.4+p.x
       const v=vec(cos(a)*5.84,1.28+random(),sin(a)*5.84)
       this.sprite(p,water?6:8,water||snow?mist:dust,.56,.63,1.02,.66,v)
      }
     }
     if(main){
      // A low dust or foam skirt and several higher, separated plumes.
      // The short spark tails share the debris motion and gravity.
      const plume=water?mist:snow?[.81,.82,.86]:[.378,.301,.218]
      for(let j=0;j<(this.detail===2?4:8);j++){
       const a=TAU*(j+random()*.79)/8,r=1.4+random()*3.2
       const v=vec(cos(a)*r,water?7.4+random()*8:3.6+random()*6.65,sin(a)*r)
       if(!water)this.sprite(p,7,honey,.062,.61,0,1.31,v.clone())
       for(let i=1;i<=3;i++){
        const s=i/3
        this.sprite(p,water?6:8,plume,.37+.23*random(),.69+.38*random(),1.19-.53*s,.82,v.clone().multiplyScalar(s))
       }
      }
     }
     this.aftershock.push({p,life:0,tick:0,radius:arg.radius})
     return
    }
   }else if(arg.k===3&&water)this.spray(arg.p,.76,sim)
   if(size>1)this.bang(arg.p,arg.type===4?1.15:1.52)
   else if(arg.k===4&&(arg.origin===4||arg.origin===1||arg.origin===5)){
    this.sprite(arg.p,3,hot,1.14,.28,.97,1.52)
    this.sprite(arg.p,4,smoke,.61,.58,.96,.53,vec(.07,.38,-.16))
    for(let i=0;i<9;i++)this.spark(arg.p)
   }else{
    this.sprite(arg.p,0,warm,1.3,.118,.33,.96)
    for(let i=0;i<2;i++)this.spark(arg.p)
   }
  }else if(name==='death'){
   const giant=isGiant(arg.kind)
   if(massive(arg.kind))this.pulses.push('kill',arg.p,1.36)
   const center=arg.p.clone().add(vec(0,({21:4.3,24:1.67,25:2.3,26:3.33,28:1.05,29:1.81})[arg.kind]||.4,0))
   this.bang(center,[26,29,32].includes(arg.kind)?3.84:giant?4.08:arg.kind===4?3.7:arg.kind===5?2.89:arg.kind===2?1.79:1.74,true)
   if(arg.kind===21)for(const s of [-1,1]){
    this.bang(unitPoint(arg,s*1.6,1.02,s*1.53,vec()),2.64,true)
    this.sprite(unitPoint(arg,s*1.3,3.8,-1.2,vec()),4,smoke,3.4,3.18,7.36,.88,vec(1,2.4,-1))
   }
   if(arg.water)this.spray(arg.p,clamp(hulls[arg.kind].length*.22,.72,3.2),sim)
   if(arg.air){
    const wreck={uid:arg.uid,kind:arg.kind,legion:arg.legion,p:arg.p.clone(),v:vec(arg.vx,arg.vy+1.3,arg.vz),a:arg.turn,roll:arg.roll,pitch:arg.bank,spin:arg.yawRate,t:0,side:arg.side,giant,phase:arg.age+arg.uid,pulses:0}
    this.wrecks.push(wreck)
   }else if((arg.water||arg.walk||[1,4,10,11,15].includes(arg.kind))&&this.wrecks.length<42){
    this.wrecks.push(surfaceWreck(arg))
   }
  }else if(name==='collapse'){
   let p=vec(arg.x,arg.y+1,arg.z-sim.distance)
   for(let i=0;i<42;i++){
    let q=p.clone().add(vec((random()-.5)*arg.w,random()*arg.h,(random()-.5)*arg.d))
    this.fragment(q,2.8,true)
    if(i%3===0)this.sprite(q,4,dust,2,2.45,3,.82,vec(random()-.5,.49,random()-.5))
   }
  }else if(name==='fallen'){
   for(let i=0;i<9;i++)this.bang(vec(random()*8-4,2+random()*3,random()*10-5),3.7,true)
  }
 }
 step(dt,move,sim){
  for(let i=this.glints.length-1;i>=0;i--){
   const f=this.glints[i];f.p.z-=move
   if((f.t+=dt)>=f.life)this.glints.splice(i,1)
  }
  this.readout.step(0,move)
  this.fronts.step(dt,move)
  this.hostile.step(dt,move)
  this.exhaust.step(sim,this.detail);this.barrage.step(sim,dt,move)
  this.stepDrop*=Math.exp(-dt*11)
  for(const stamp of this.stepMarks)stamp.age+=dt
  while(this.stepMarks.length&&(this.stepMarks[0].age>17||this.stepMarks.length>36||move<0))this.stepMarks.shift()
  let map=sim.state.map;this.tick-=dt;this.shake*=Math.exp(-dt*12)
  for(let w of this.aftershock){
   w.life+=dt;w.p.z-=move
   w.tick-=dt
   if(w.tick>0||w.life>=.35)continue
   w.tick+=this.detail===2?.093:.058
   const n=w.radius>4?5:3
   for(let j=0;j<n;j++){
    const a=TAU*(j+random())/n,u=sin(a),v=cos(a),r=w.radius*Math.sqrt(w.life/.35)
    let x=w.p.x+u*r,z=w.p.z+v*r,y=visualFloor(sim,x,z)
    const tide=map<2?waterAt(sim,x,z):-99
    this.sprite(vec(x,Math.max(tide,y)+.22,z),4,y<=tide||map===2?mist:dust,.7,.74,1.3,.49,vec(1.33*u,1.07,1.33*v))
   }
  }
  this.aftershock=this.aftershock.filter(w=>w.life<.35)
  for(let f of this.flashes){f.p.z-=move;f.life-=dt}
  this.flashes=this.flashes.filter(f=>f.life>0)
  for(let i=this.wrecks.length-1;i>=0;i--){
   const w=this.wrecks[i]
   if(w.surface){
    if(afterKill(this,w,dt,move,sim))this.wrecks.splice(i,1)
    continue
   }
   const friction=Math.exp(-.265*dt)
   w.a+=w.spin*dt;w.spin*=friction;w.v.x*=friction;w.v.z*=friction
   w.t+=dt;w.v.y-=dt*11;w.p.addScaledVector(w.v,dt);w.p.z-=move
   const scale=w.giant?2.36:1
   this.sprite(w.p,4,smoke,1.39*scale,1.4,1.02*scale,.87,vec(0,.91,-.25))
   this.sprite(w.p,2,warm,.85*scale,.39,.61*scale,1)
   if(w.giant&&w.pulses<4&&w.t>.29+.48*w.pulses){
    const j=w.pulses++,s=j%2?1:-1
    const node=unitPoint({...w,turn:w.a,bank:w.pitch+w.t*.33,roll:w.roll+w.t*w.side*.79,grade:0,cross:0},
     s*(w.kind===19?2.67:1.43),.16,j<2?-1.27:1.29,vec())
    this.bang(node,2.19)
    for(let i=0;i<5;i++){
     this.fragment(node,2.13)
     this.scraps.at(-1).v.addScaledVector(w.v,.76)
    }
   }
   const floor=height(w.p.x,w.p.z+sim.distance,map),tide=map<2?waterAt(sim,w.p.x,w.p.z):-99
   if(w.p.y<Math.max(floor,tide)+(w.giant?1.64:.28)){
    if(floor<tide)this.spray(w.p,scale,sim)
    if(w.giant){
     this.pulses.push('crash',w.p,1.55)
     this.onCrash?.(w)
     const force=clamp(-w.v.y/36,.58,1.24)
     this.aftershock.push({p:w.p.clone(),life:0,tick:0,radius:8.6*force})
     const count=this.detail===2?11:21
     for(let j=0;j<count;j++){
      const a=TAU*(j+random()*.72)/count
      const u=sin(a),v=cos(a),r=(1.74+random()*2.58)*force
      const p=vec(w.p.x+u*r,Math.max(floor,tide)+.75,w.p.z+v*r)
      const spray=floor<tide
      this.sprite(p,spray?6:4,spray||map===2?mist:dust,2.4,1.24+random()*.75,3.1,.77,
       vec(u*6.4*force,(spray?9:2.55)+random()*3.8,v*6.4*force))
      this.fragment(p,2.25)
      this.scraps.at(-1).v.add(vec(u*4.5,random()*7.32,v*4.5))
     }
    }
    this.bang(w.p,w.giant?4.43:1.41,true);this.wrecks.splice(i,1)
   }
  }
  if(this.tick<0){
   this.tick+=this.detail===2?.099:this.detail===1?.078:.059
   const ride=drivePose(sim)
   for(let [x,y,z] of [[-1.48,7.44,-2.42],[0,6.99,-3.36],[1.49,6.66,-2.72]]){
    let u=random()
    this.sprite(deckPoint(vec(x,y,z),ride),u<.6?4:1,[.19+u*.098,.18+u*.091,.17+u*.1],.91,2.62+random()*.34,1.52,.83,vec(.69+random()*.39,1.23+random()*.44,-1.47-random()*.26))
   }
   for(let e of sim.enemies){
    if((e.kind===18||e.kind===21)&&e.age>=(e.exhaustAt||0)){
     e.exhaustAt=e.age+.118
     const walker=e.kind===21
     for(const side of [-1,1]){
      const stack=unitPoint(e,side*(walker?1.294:.641),walker?5.04:1.49,-1.49,this.tip)
      this.sprite(stack,4,[.18,.173,.16],.96,2.1,2.66,.47,
       vec(.67+e.vx*.12,2.11+random(),-.47+e.vz*.12))
     }
    }
    if(e.air){
     if((e.kind===2||e.kind===7||e.kind===31||e.kind===23)&&(e.mode==='break'||Math.abs(e.vy)>15)){
      for(const s of [-1,1]){
       this.sprite(wakePoint(e,s,this.tip,true),1,mist,.38,.73,.47,.22,vec(0,.01,0))
      }
     }
     if(e.kind===20&&this.detail!==2){
      const o=wakePoint(e,random()>.5?1:-1,this.tip)
      this.sprite(o,2,legions[e.legion].trace,.31,.89,.17,.89,vec(4*random()-2,-1.77,3*random()-1.5))
     }
     continue
    }
    if(e.kind===11){
     for(let s of [-1,1]){
      const x=e.p.x+s*.65*cos(e.turn)-.81*sin(e.turn),z=e.p.z-s*.65*sin(e.turn)-.81*cos(e.turn)
      this.sprite(vec(x,e.p.y+2.31,z),4,smoke,.58,1.17,1.09,.67,vec(.16,1.48,-.51))
     }
    }
    const speed=clamp(e.velocity/e.speed,0,1.3)
    if(e.water){
     const u=sin(e.turn),v=cos(e.turn),h=hulls[e.kind]
     if(e.kind===17&&this.detail!==2&&e.age>=(e.exhaustAt||0)){
      e.exhaustAt=e.age+.162
      for(const s of [-1,1]){
       const x=s*.537-e.roll*3.09,z=-1.77+e.bank*3.09
       const p=vec(e.p.x+u*z+v*x,e.p.y+3.16,e.p.z+v*z-u*x)
       this.sprite(p,4,[.154,.16,.18],.29,.94+random()*.27,.73,.19+.27*speed,
        vec(.62+.16*e.vx,1.34+.31*random(),.16*e.vz-.39))
      }
     }
     if(speed<.08)continue
     for(const side of [-1,1]){
      const lead=h.length*(.25+random()*.16),off=h.beam*side*(e.kind===16||e.kind===29?.41:.29)
      const x=e.p.x+u*lead+v*off,z=e.p.z+v*lead-u*off,y=waterAt(sim,x,z)
      const power=clamp(speed*(1-side*e.yawRate*.27)+.56*(y-e.p.y),.1,1.65)
      const lift=2.21*power+random(),out=(1.34+.87*power)*side
      const point=vec(x,y+.012,z)
      const trail=vec(e.vx*.48+v*out,lift,e.vz*.48-u*out)
      this.sprite(point,6,[.79,.93,.97],.256+.15*power,.35,.47,.77,trail)
      if(!this.detail&&power>.71)this.sprite(point,1,[.71,.89,.98],.23,.51,.57,.45,trail.clone().multiplyScalar(.22))
     }
     continue
    }
    const dustLevel=clamp(.39*speed-.022*e.thrust)
    if(random()>dustLevel)continue
    this.sprite(e.p,4,map===2?mist:dust,.73,.96+random()*.39,1.2,.54,vec(.16*e.vx,.44,.16*e.vz))
   }
   if(ride.active!==2&&sim.forwardSpeed>.025)for(let s of [-1,1])this.sprite(vec(s*4.8,.31,-8.86),4,map===2?mist:dust,1.81,1.76,1.71,.41*clamp(sim.forwardSpeed*2),vec(.38*s,.45,-.58))
  }
  for(let i=this.parts.length-1;i>=0;i--){
   let a=this.parts[i];a.t+=dt
   if(a.t>a.life){this.parts[i]=this.parts.at(-1);this.parts.pop();continue}
   if(a.k===7||a.k===6||a.k===8)a.v.y-=dt*16
   a.p.addScaledVector(a.v,dt);a.p.z-=move*a.drift
  }
  for(let i=this.scraps.length-1;i>=0;i--){
   let a=this.scraps[i];a.age+=dt
   if(a.age>a.life){this.scraps[i]=this.scraps.at(-1);this.scraps.pop();continue}
   const p=a.p;p.z-=move
   if(a.rest)continue
   a.v.y-=dt*17.8;p.addScaledVector(a.v,dt);a.rot.addScaledVector(a.twist,dt)
   let floor=height(p.x,p.z+sim.distance,map)+a.scale.y*.38
   if(p.y<=floor){
    p.y=floor
    if(a.v.y>-.95){a.rest=true;a.rot.x=a.rot.z=0}
    else{
     const z=p.z+sim.distance
     let normal=vec(floor-height(p.x+.21,z,map)-a.scale.y*.38,.21,floor-height(p.x,z+.21,map)-a.scale.y*.38).normalize()
     a.v.reflect(normal).multiplyScalar(.42);a.twist.multiplyScalar(.63)
    }
   }
  }
  for(let a of this.scars){a.p.z-=move;a.age+=dt}
  while(this.scars.length&&this.scars[0].age>9)this.scars.shift()
 }
 draw(sim,camera,light,walker,mode=sim.state.barrage??1){
  let tr=this.traces,fx=this.flash,pf=this.puff
  this.illumination.update(sim,this,camera,light,mode)
  tr.begin(camera,light,this.pixels,mode)
  this.exhaust.draw(this,sim,camera,light,mode)
  this.vapor.draw(sim,camera,light,this.detail)
  this.fronts.draw(sim,camera,this.detail)
  // Low-contrast shreds of cloud pass between the three flight bands.
  // Leave the central column clear for the overhead camera.
  if(camera.position.y<112){
   for(let j=0;j<(this.detail===2?18:39);j++){
    const a=2.39996*j+.0016*sim.t,r=87+49*sin(3.83*j)
    const x=cos(a)*r,y=18.8+25.8*(j%3)+4.36*sin(j*35.4),z=sin(a)*r
    const f=clamp((camera.position.distanceTo(this.tip.set(x,y,z))-20)/42)
    const c=light*(.74+.12*cos(j))
    const s=1.18+.53*cos(j*19)
    pf.add(x,y,z,31*s,4.6*s,.064*sin(j),1,c,c*1.04,c*1.1,f*.19)
    pf.add(x-7,y-.59,z+.38,23*s,3.8*s,.06,1,c,c*1.04,c*1.08,f*.166)
   }
  }
  const shade=(x,y,z,w,h,o)=>pf.add(x,y,z,w,h,0,5,.06,.045,.02,o)
  shade(0,.049,0,16.3,22.3,walker?.69:.96)
  for(const e of sim.enemies)if(e.walk&&camera.position.distanceToSquared(e.p)<55*55){
   for(const f of e.walk.feet){
    const w=e.walk.width
    shade(f.p.x,f.ground+.045,f.p.z-sim.distance,w*1.35,w*1.52,.79*clamp(1.1-(f.p.y-f.ground)/w))
   }
  }
  for(const mark of this.stepMarks){
   pf.add(mark.x,mark.y+.037,mark.z-sim.distance,1.68,2.053,0,6,.078,.058,.043,.46*(1-mark.age/17))
  }
  if(walker?.root.visible)for(const {shoe,loaded,fold} of walker.states){
   const h=height(shoe.x,shoe.z+sim.distance,sim.state.map)
   const strength=loaded?.92:.78-.51*clamp(shoe.y-h)
   shade(shoe.x,h+.057,shoe.z,2.78,3.21,strength*(1-fold))
  }
  if(!walker)for(let s of [-1,1])for(let f of [-1,1])shade(s*4.55,.064,f*4.67,4.48,11,.96)
  for(let a of this.scars){
   let p=a.p,y=visualFloor(sim,p.x,p.z)
   shade(p.x,y+.057,p.z,a.r,a.r,.87*(1-a.age/9))
   if(a.age<2.7)fx.add(p.x,y+.19,p.z,1.12,.74,a.age,2,1,.63,.36,(1-a.age/2.7)*1.5)
  }
  for(let e of sim.enemies){
   let {x,y,z}=e.p
   if(camera.position.distanceToSquared(e.p)<144)continue
   const hue=legions[e.legion].trace
   if(e.charge>0)fx.add(x,y+(e.air?-.61:e.kind===15?1.86:1.23),z,1+e.charge*3.1,1+e.charge*3.1,0,0,...hue,e.charge*2.26)
   if(!e.air)shade(x,y+.055,z,e.kind===21?15:2.42,e.kind===21?13:2.42,.84)
   else{
    const scale=modelScale[e.kind],giant=isGiant(e.kind)
    const glow=y>13?scale*(giant?1.71:1.19):.884
    for(const s of [-1,1]){
     const p=wakePoint(e,s,this.tip)
     fx.add(p.x,p.y,p.z,glow,glow,0,0,...hue,1.61)
    }
    const ground=height(x,z+sim.distance,sim.state.map)
    if(ground>-.39){
     if(giant)shade(x,ground+.093,z,scale*(8+y*.045),scale*(6+y*.047),.43*(1-clamp(y/135)))
     else shade(x,ground+.066,z,scale*(2.5+y*.075),scale*(1.9+y*.067),.31*(1-clamp(y/61)))
    }
   }
  }
  for(const f of this.glints){
   const {p,size}=f,t=f.t/f.life
   const w=size*(1+.35*t)*clamp(camera.position.distanceTo(p)/73,1,1.88)
   const a=(1-t*t)*(1-t*.58)
   // A white pinprick with the colour of the originating tracer at its edges.
   fx.add(p.x,p.y,p.z,w,w,0,0,1,.95,.77,2.4*a)
   if(f.bright||this.detail!==2){
    fx.add(p.x,p.y,p.z,w*3.86,w*(.228-.143*t),.042,0,...f.tint,1.94*a)
    fx.add(p.x,p.y,p.z,w*.183,w*1.47,.042,0,...f.tint,1.44*a)
   }
  }
  this.hostile.begin(this,sim)
  this.barrage.begin(this,sim)
  for(const b of sim.shots){
   const t=clamp(b.age/b.life)
   if(b.attack)this.hostile.draw(b,t)
   else this.barrage.draw(b,t)
  }
  this.hostile.end()
  this.barrage.end()
  for(let a of this.parts){
   const {p,k,col}=a, t=a.t/a.life,w=a.size+t*a.grow
   if(k===7){tr.draw(p,a.v,.36+a.size*7,a.size*1.39,col,1-t*t);continue}
   let blend=k===1||k===4||k===6||k===8,lum=blend?.51+light*.46:1
   const alpha=(1-t**(blend?1.42:.81))*a.opacity
   ;(blend?pf:fx).add(p.x,p.y,p.z,w,w,a.spin+t*.73,k===6?1:k===8?4:k,col[0]*lum,col[1]*lum,col[2]*lum,alpha)
  }
  let m=this.debris;m.count=0
  for(let a of this.scraps){
   // Fade nearby debris out of a tracking shot before it fills the lens.
   const near=clamp((camera.position.distanceToSquared(a.p)-5)/71)
   if(!near)continue
   let ob=this.temp;ob.position.copy(a.p);ob.rotation.set(a.rot.x,a.rot.y,a.rot.z)
   ob.scale.copy(a.scale).multiplyScalar(near*clamp((a.life-a.age)*2.5));ob.updateMatrix()
   m.setMatrixAt(m.count,ob.matrix);m.setColorAt(m.count++,a.color)
  }
  m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true
  tr.end();fx.end();pf.end()
 }
}
