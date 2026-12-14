import * as T from 'three'
import {vec,PI,TAU,sin,cos,clamp,Batch} from './mesh.js'
import {CHAIN,LINE,JET,PLASMA,RAY,SHELL,SPARK} from './tracers.js'
import {incomingPoint} from './enemyAttacks.js'

const white=[1,.98,.85],flame=[1,.31,.05],blue=[.41,.84,1],ash=[.36,.32,.29]
const crystal=[.37,2.52,3.8],amber=[3.5,.87,.027],acid=[1,3.9,.12],pink=[2.5,.36,4.1]
const heavy=new Set(['caldera','wheel','floe','current','stardust','cinder','cascade','brood','nova','crucible','rime','magma','meteor','cluster','prism','spore','glacier','fire','tide'])
function shapes(){
 const crystalTip=new Batch(),vane=new Batch(),coal=new Batch(),pod=new Batch(),blade=new Batch(),seed=new Batch()
 crystalTip.cyl(0,0,.39,.33,1.31,crystal,5,.008,2)
 crystalTip.cyl(0,0,-.52,.012,.51,0x208fbc,5,.33,2)
 vane.cyl(0,0,.29,.145,1.16,0x757887,7,.009,2)
 vane.cyl(0,0,-.36,.153,.31,amber,7,.153,2)
 pod.cyl(0,0,0,.39,.86,0x61626a,8,.35,2)
 pod.cyl(0,0,.431,.28,.14,amber,8,.212,2)
 pod.cyl(0,0,-.41,.45,.096,0xec992f,8,.42,2)
 coal.cyl(0,0,-.198,.138,.42,0x942911,8,.422,2)
 coal.cyl(0,0,.239,.423,.46,amber,8,.031,2)
 seed.cyl(0,0,-.16,.037,.44,0x458932,8,.48,2)
 seed.cyl(0,0,.262,.48,.41,acid,8,.079,2)
 blade.cyl(0,0,0,.526,.15,0x624081,12)
 blade.cyl(0,0,0,.25,.185,pink,10)
 for(let i=0;i<6;i++){
  const a=i*PI/3,u=sin(a),v=cos(a)
  blade.rod([u*.33,0,v*.33],[sin(a+.49)*.87,0,cos(a+.49)*.87],.1,pink,4,.008)
  crystalTip.rod([u*.15,v*.15,-.13],[u*.43,v*.43,-.56],.114,0x82eafc,5,.014)
  seed.rod([u*.3,v*.3,-.08],[u*.59,v*.59,-.34],.123,acid,5,.024)
  pod.cyl(u*.391,v*.391,0,.079,.724,0x784132,5,.053,2)
  if(i%2===0)vane.rod([u*.09,v*.09,-.25],[u*.32,v*.32,-.54],.079,0xe9bf82,4,.026)
 }
 return {ice:crystalTip,vane,coal,pod,blade,seed}
}

// The tracer batch also supports continuous joined segments. They share
// depth with the city, so arcs vanish behind towers and the far armour.
export class EnemyFire{
 constructor(scene,mat){
  this.meshes={}
  for(const [name,b] of Object.entries(shapes())){
   const mesh=new T.InstancedMesh(b.geo(),mat,192)
   mesh.name='Hostile '+name;mesh.count=0;mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   scene.add(mesh);this.meshes[name]=mesh
  }
  this.ob=new T.Object3D();this.forward=vec(0,0,1)
  this.u=vec();this.a=vec();this.b=vec();this.tmp=vec()
  this.rings=[]
 }
 step(dt,move){
  for(let i=this.rings.length-1;i>=0;i--){
   const r=this.rings[i]
   if(!r.deck)r.p.z-=move
   if((r.age+=dt)>=r.life)this.rings.splice(i,1)
  }
 }
 event(host,name,b){
  const {p,attack}=b,{form:f,tint:c}=attack
  if(name==='muzzle'){
   const w=heavy.has(f)?2.63:1.55
   if(heavy.has(f)||f==='surf')host.flashes.push({p:p.clone(),life:.187,w:2.41,tint:c})
   host.sprite(p,0,c,w,.15,w*.51,1.84)
   host.sprite(p,3,white,w*.55,.079,.26,1.45)
   if(f==='rocket'||f==='surf')host.sprite(p,1,ash,1,.65,1.44,.63)
   return true
  }
  if(name==='divide'){
   host.sprite(p,0,c,6.43,.34,1.38,1.59)
   host.sprite(p,3,white,2.77,.16,1.13,1.31)
   for(let i=0;i<7;i++){
    const a=TAU*i/7
    host.sprite(p,7,c,.052,.44,0,1.17,vec(cos(a)*7,3,sin(a)*7))
   }
   this.rings.push({p:p.clone(),life:.35,age:0,tint:c,reach:3.64})
   return true
  }
  if(name==='affliction'){
   const fire=b.effect==='fire'
   host.sprite(p,0,c,2.21,.26,1.47,1.32,vec(0,1.32,0),0)
   host.sprite(p,fire?3:4,c,.8,.55,.47,.95,vec(0,1.69,0),0)
   return true
  }
  if(name!=='impact')return false
  const strong=heavy.has(f),size=b.origin===4?1.56:b.child?.68:strong?1.12:.7
  host.sprite(p,0,c,3.54*size,.19,1.16,1.32)
  if(!b.hull)return false
  if(strong||f==='disc'||f==='quake'){
   const reach=b.radius||2.6
   this.rings.push({p:p.clone(),life:.4,age:0,reach,tint:c,deck:true})
   host.flashes.push({p:p.clone(),life:.18,w:2.48*size,tint:c})
   host.sprite(p,3,white,1.42*size,.27,.68,1.27,vec(0,1.86,0))
   if(f==='magma'||f==='fire'||f==='meteor')host.sprite(p,4,ash,1.33,.81,1.47,.73,vec(0,1.73,0))
   if(b.origin===4)host.shake=Math.max(host.shake,.16)
  }
  const n=f==='glacier'?15:strong?6:2
  for(let i=0;i<n;i++){
   const a=TAU*i/n+b.phase,v=2.84+Math.random()*4.44
   host.sprite(p,7,c,f==='glacier'?.17:.052,.26+Math.random()*.32,0,1.1,vec(cos(a)*v,2+Math.random()*v,sin(a)*v))
  }
  return true
 }
 begin(host,sim){
  this.host=host;this.g=sim
  this.fx=host.flash;this.tr=host.traces
  for(const m of Object.values(this.meshes))m.count=0
  for(const h of sim.fields){
   const t=h.age/h.interval,color=h.attack.tint
   const x=h.p.x,y=h.p.y+.49,z=h.p.z
   const energy=1-(t%1)
   this.fx.add(x,y,z,2.7+energy,2.7+energy,t,0,...color,.85+energy*.48)
   if(h.effect==='fire')this.fx.add(x,y+.43,z,1.25,2.34,t*.16,3,...flame,1.19)
   else this.ring(h.p,.8+(t%1)*.92,.109,color,.68*energy,.51)
  }
  for(const r of this.rings){
   const t=r.age/r.life
   this.ring(r.p,(.18+Math.sqrt(t)*.82)*r.reach,.063+.24*(1-t),r.tint,(1-t)*1.12,r.deck?.42:.14)
  }
 }
 end(){
  for(const m of Object.values(this.meshes)){
   m.visible=m.count>0
   if(m.visible){
    m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16)
    m.instanceMatrix.needsUpdate=true
   }
  }
 }
 mesh(id,p,size,spin){
  const m=this.meshes[id],ob=this.ob
  if(m.count>=m.instanceMatrix.count||this.tr.cam.distanceToSquared(p)<22)return
  ob.position.copy(p);ob.scale.setScalar(size)
  if(id==='blade')ob.rotation.set(.37,spin,.34,'YXZ')
  else{ob.quaternion.setFromUnitVectors(this.forward,this.u);ob.rotateZ(spin)}
  ob.updateMatrix();m.setMatrixAt(m.count++,ob.matrix)
 }
 ring(p,r,w,c,amp,dy=0){
  const n=this.host.detail===2?12:22
  this.a.set(p.x+r,p.y+dy,p.z)
  for(let i=1;i<=n;i++){
   const k=i*TAU/n
   this.b.set(p.x+r*cos(k),p.y+dy,p.z+r*sin(k))
   this.tr.join(this.a,this.b,w,c,amp,LINE,1,0,0,i>1)
   this.a.copy(this.b)
  }
 }
 ray(b,t){
  const bolt=b.attack.form==='arc',c=b.attack.tint,p=b.start,q=b.end
  const n=bolt?(this.host.detail===2?10:17):1,power=.39+.66*sin(t*PI)
  const clock=Math.floor(b.age*27),phase=b.phase+clock*2.319
  this.a.copy(p)
  for(let i=1;i<=n;i++){
   const v=i/n
   this.b.lerpVectors(p,q,v)
   if(i<n){
    const shift=(.86*sin(phase+i*5.7)+sin(phase+i*8.46))*sin(PI*v)
    this.b.x+=shift*b.ux;this.b.z+=shift*b.uz
    this.b.y+=sin(clock+4*i+b.phase)*1.12
   }
   this.tr.join(this.a,this.b,bolt?.42:.652,c,1.3*power,RAY,(i-1)/n,v,34*t,i>1)
   this.a.copy(this.b)
  }
  if(bolt&&this.host.detail!==2){
   // The branches taper before touching the deck. Only the main bolt
   // reaches its marked endpoint.
   for(let j=0;j<3;j++){
    const i=3+5*j,v=i/n,side=j%2?1:-1
    this.a.lerpVectors(p,q,v)
    const shift=(.86*sin(phase+i*5.7)+sin(phase+i*8.46))*sin(PI*v)
    this.a.x+=shift*b.ux;this.a.z+=shift*b.uz
    this.a.y+=sin(clock+4*i+b.phase)*1.12
    for(let k=1;k<=4;k++){
     this.b.lerpVectors(p,q,v+k*.036)
     const u=shift+side*(k*.78+.61*cos(phase+k*3.1))
     this.b.x+=u*b.ux;this.b.z+=u*b.uz;this.b.y+=.75*sin(k+phase)
     this.tr.join(this.a,this.b,.226,c,power*(5-k)*.205,LINE,0,1,0,k>1,.226,power*(4-k)*.205)
     this.a.copy(this.b)
    }
   }
  }else if(!bolt){
   this.a.lerpVectors(p,q,t)
   this.fx.add(this.a.x,this.a.y,this.a.z,2.52,2.52,0,0,...c,power*1.52)
  }
  this.fx.add(q.x,q.y+.24,q.z,3.83,3.83,0,0,...c,1.8*power)
 }
 wave(b,t){
  const p=b.p,c=b.attack.tint
  for(let j=0;j<=1;j++){
   const span=(1.61+2.68*t)*(1-j*.21)
   for(let i=-6;i<=6;i++){
    const u=i/6,side=u*span,lag=u*u*1.38+j*1.43
    this.b.set(p.x+b.ux*side+b.uz*lag,p.y+.29*(1-u*u),p.z+b.uz*side-b.ux*lag)
    if(i>-6)this.tr.join(this.a,this.b,j?.27:.49,c,j?.59:1.04,RAY,(i+5)/12,(i+6)/12,b.age*22,i>-5)
    this.a.copy(this.b)
    if(j&&!this.host.detail&&i%2===0){
     const q=this.b,k=.66+.47*sin(b.age*11+i*32)
     this.host.puff.add(q.x,q.y+k*.4,q.z,1.44,1+k,i+3*t,4,.83,.66,.42,.49)
    }
   }
  }
 }
 ribbon(b,t,length,width,c,n,kind=PLASMA){
  const span=Math.max(.001,b.start.distanceTo(b.end))
  const step=Math.min(t,length*this.tr.length/span)/n
  this.a.copy(b.p)
  for(let i=1;i<=n;i++){
   incomingPoint(this.b,b,Math.max(0,t-step*i),this.g)
   this.tr.join(this.a,this.b,width,c,1.42,kind,1-(i-1)/n,1-i/n,b.age*23+b.phase,i>1)
   this.a.copy(this.b)
  }
 }
 debris(b,t,organic,ice,scale){
  if(this.host.detail===2||this.tr.cam.distanceToSquared(b.p)>180*180)return
  const c=b.attack.tint
  for(let i=0;i<5;i++){
   const h=(b.age*2.4+i*.211)%1,k=b.phase+i*2.416
   const age=t-h*.227/b.life
   if(age<=0)continue
   const q=incomingPoint(this.tmp,b,age,this.g),s=scale*(.27+.64*h)
   q.x+=s*sin(k);q.y+=s*cos(k)-.49*h*h;q.z+=s*sin(k*1.64)
   const size=(organic?.87:ice?.67:.43)*scale*(1-.49*h)
   this.fx.add(q.x,q.y,q.z,size,size,k,0,...c,(1-h)*1.39)
   if(!organic)this.tr.draw(q,this.u,(ice?.93:.57)*scale,.083*scale,ice?blue:flame,1.18*(1-h),SPARK)
  }
 }
 draw(b,t){
  const p=b.p,f=b.attack.form,c=b.attack.tint
  if(f==='arc'||f==='ray'){this.ray(b,t);return}
  if(f==='quake'){this.wave(b,t);return}
  const travel=p.distanceTo(b.start)
  incomingPoint(this.tmp,b,Math.max(0,t-.021),this.g)
  const u=this.u.subVectors(p,this.tmp).normalize()
  const spin=b.age*14+b.phase
  const big=heavy.has(f),size=(b.child?.62:b.origin===4?1.52:1)
  let halo=(big?2.54:1.27)*size
  if(b.origin>=18&&b.origin<=23){
   const cold=f==='cascade'||f==='rime',organic=f==='brood',core=f==='nova'
   const bulk=(b.child?.75:1.55)
   this.mesh(cold?'ice':organic?'seed':core?'blade':'coal',p,bulk,spin*(core?1.72:1))
   this.ribbon(b,t,b.child?12:21,(core?.73:.66)*bulk,c,this.host.detail===2?6:11)
   this.debris(b,t,organic,cold||core,bulk)
   if(!b.child&&(core||organic||cold)){
    const radius=core?1.54:1.05
    for(let i=0;i<3;i++){
     const a=spin*.79+TAU*i/3
     this.fx.add(p.x+radius*cos(a),p.y+radius*sin(a),p.z+radius*cos(a+.68),.85,.85,a,0,...c,1.25)
    }
   }
   if(!cold&&!core&&!organic)this.fx.add(p.x,p.y,p.z,2.8,2.8,spin,3,...flame,1.4)
   halo=bulk*2.48
  }else if(f==='chain'||f==='lance'||f==='feather'||f==='needle'||f==='wisp'||f==='shuttle'){
   const lance=f==='lance'||f==='shuttle'
   const l=lance?17:f==='needle'?6.22:5.74
   this.ribbon(b,t,l,lance?.379:.216,c,lance?6:3,f==='chain'||f==='feather'?CHAIN:PLASMA)
   if(lance){
    const v=Math.min(t,3.2/Math.max(.001,b.start.distanceTo(b.end)))
    const q=incomingPoint(this.tmp,b,t-v,this.g)
    this.fx.add(q.x,q.y,q.z,1.28,1.28,0,0,...b.glow,.9)
   }
   halo=lance?2.36:1.14
  }else if(f==='disc'||f==='wheel'){
   this.mesh('blade',p,1.27,spin*1.9)
   this.ribbon(b,t,17,.51,c,9)
   this.debris(b,t,true,false,1.11)
   this.ring(p,1.03,.156,c,1)
   halo=2.74
  }else if(f==='rocket'||f==='surf'||f==='sting'){
   const surf=f==='surf',sting=f==='sting'
   this.mesh(surf?'ice':sting?'seed':'vane',p,surf?.84:sting?.52:1.17,spin)
   this.ribbon(b,t,sting?9:surf?7.4:10.3,sting?.316:.46,c,sting?8:6)
   if(surf){
    for(const s of [-1,1]){
     const v=Math.min(t,5/Math.max(1,b.start.distanceTo(b.end)))
     this.a.copy(p)
     for(let j=1;j<=4;j++){
      const q=incomingPoint(this.b,b,t-v*j*.25,this.g)
      q.x+=s*b.ux*j*.477;q.z+=s*b.uz*j*.477
      this.tr.join(this.a,q,.21,blue,.83,SHELL,1-(j-1)/4,1-j/4,spin,j>1)
      this.a.copy(q)
     }
    }
   }else if(sting)this.debris(b,t,true,false,.82)
   else{
    const q=this.tmp.copy(p).addScaledVector(u,-.58)
    this.tr.draw(q,u,Math.min(3.82,Math.max(0,travel-.58)),.33,flame,1.44,JET,spin)
   }
   halo=sting?1.05:1.93
  }else{
   const ice=f==='current'||f==='floe'||f==='stardust'||f==='glacier'||f==='tide'||f==='prism'
   const pod=f==='cluster'&&!b.child
   const seed=f==='venom'||f==='spore'
   this.mesh(ice?'ice':seed?'seed':pod?'pod':'coal',p,(ice?.89:seed?.94:1.17)*size,spin)
   const w=(seed?.473:ice?.58:.727)*size
   this.ribbon(b,t,big?15.7:8.3,w,c,this.host.detail===2?4:8)
   this.debris(b,t,seed,ice||f==='prism',size)
   if(f==='caldera'||f==='meteor'||f==='magma'||f==='fire')this.fx.add(p.x,p.y,p.z,2*size,2*size,spin,3,...flame,1.18)
   if(seed||pod||f==='prism'||f==='meteor'){
    for(let i=0;i<3;i++){
     const a=spin+TAU*i/3,r=(pod?.91:.68)*size
     this.fx.add(p.x+r*sin(a),p.y+r*cos(a),p.z+r*cos(a+.62),.89,.89,0,0,...c,1.46)
    }
   }
  }
  halo=clamp(halo,this.tr.worldPixel(p)*5.82,this.tr.worldPixel(p)*80)*this.tr.scale
  this.fx.add(p.x,p.y,p.z,halo,halo,0,0,...c,1.28)
 }
}
