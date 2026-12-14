import {assemblyTime,buildAt,mastery,stages} from './growth.js'
import {slideBack} from './impact.js'
import {repairCraft} from './repairCraft.js'
import {padPose,smooth} from './motion.js'
import {drivePose} from './walk.js'
import {walkerModel} from './walkerModel.js'
import {batteries,hardpoints,socketScale,socketSet} from './batteries.js'
import * as T from 'three'
import {Batch as B,PI,TAU,sin,cos,vec,tint,group,rng,disposeObject} from './mesh.js'
const black=0x1d2126, steel=0x606974,iron=0x424953,dark=0x31383e,top=0x858d94,silver=0xadb4b5,brass=0xb78346,rust=0x794729,red=0x9b1d1b,amber=[4,1.52,.17],ice=[.1,2.4,3.8]
const side=[-1,1]
const bolt=(b,x,y,z,sz=.046)=>b.cyl(x,y,z,sz,sz*.84,brass,6)
function rail(b,x,y,z,length,dir=0){
 const n=Math.ceil(length/.55),at=(d,h)=>[x+cos(dir)*d,y+h,z+sin(dir)*d]
 for(let i=0;i<=n;i++){let p=length*(i/n-.5);b.rod(at(p,0),at(p,.29),.021,dark,5)}
 for(let h of [.14,.28])b.rod(at(-length/2,h),at(length/2,h),.017,brass,5)
}
function hatch(b,x,y,z,r){
 b.cyl(x,y+.045,z,r,.09,black,12).cyl(x,y+.12,z,r*.92,.09,top,12)
 b.box(x,y+.19,z,r*.64,.055,.06,brass)
}
function grille(b,x,y,z,w,d){
 b.box(x,y,z,w,.05,d,black)
 for(let i=0;i<8;i++)b.box(x,y+.045,z+d*(i-3.5)/8,w*.89,.065,d*.053,steel)
}
function pennant(b,x,y,z,w,h,ang){
 const p=(u,v,f=0)=>[x+u*w*cos(ang)+sin(ang)*f,y-v*h,z-u*w*sin(ang)+cos(ang)*f]
 b.rod(p(-.61,0),p(.61,0),.044,brass)
 for(let i=0;i<12;i++){
  const u=i/12-.5,v=(i+1)/12-.5
  const pt=(a,t)=>p(a,t===1?1-Math.abs(a)*.33:t,.035*cos(a*21)+t*.1)
  b.face(pt(u,1),pt(u,0),pt(v,0),pt(v,1),[0,11].includes(i)?brass:tint(red,1.35+.4*cos(u*21)))
  b.face(pt(u,1),pt(v,1),pt(v,0),pt(u,0),red)
 }
 const gold=0xeec47c
 for(const s of side)for(let i=0;i<3;i++){
  let a=.08+i*.04
  b.face(p(a*s,.38+i*.045,.13),p(a*s,.33+i*.045,.13),p((.38-i*.065)*s,.3+i*.045,.13),p((.34-i*.065)*s,.345+i*.045,.13),gold)
 }
 b.face(p(.1,.54,.135),p(.09,.3,.135),p(-.09,.3,.135),p(-.1,.54,.135),gold)
 b.rod(p(0,.35,.14),p(0,.67,.14),.018,gold)
}
function hull(parent,mat){
 const b=new B(),rand=rng(317)
 b.skin(1).plate(0,1.23,0,9.8,1.5,15.2,dark,1.25,1.06,.1)
 b.plate(0,1.86,0,11.65,.43,16.75,black,1.2,.98,.08)
 b.plate(0,2.21,0,11.65,.82,16.55,steel,1.15,.88,.09)
 b.skin(0).plate(0,2.64,0,10.36,.19,14.61,dark,.84,.99,.065)
 b.plate(0,2.74,0,10.16,.11,14.42,steel,.8,.99,.02)
 for(let s of side){
  for(let i=0;i<9;i++){
   let z=(i-4)*1.57
   b.skin(1).plate(5.36*s,2.16,z,1.37,1.03,1.5,i===4?dark:tint(steel,.84+.34*rand()),.09,.64,.06)
   b.skin(0).box(6.01*s,1.81,z,.11,.14,1.37,black).box(5.55*s,2.7,z,.38,.07,1.34,dark)
   for(let a of side){
    bolt(b,5.63*s,2.74,z+a*.53,.063)
    b.cyl(5.95*s,1.91,z+.51*a,.068,.14,brass,6,.068,0)
   }
   if(i%3===1)b.box(5.91*s,2.15,z,.067,.12,.34,amber)
  }
  for(const z of [-6.6,-2.7,2.5,6.42]){
   b.box(5.06*s,2.82,z,1.05,.17,.22,iron)
   bolt(b,5.48*s,2.93,z);bolt(b,4.87*s,2.93,z)
  }
  for(const i of [-1,1]) {
   let z=i*7.61
   b.skin(1).plate(s*3.86,2.11,z,3.4,.78,1.88,steel,.52,.76,.07,0,-.17*i)
   b.plate(s*1.72,2.03,z,1.68,1.29,1.98,steel,.14,.73,.08,0,-.39*i)
   b.skin(0).box(s*1.72,1.5,8.52*i,1.38,.46,.11,black)
   for(let j=0;j<3;j++)b.box(s*(1.4+j*.34),1.53,8.59*i,.21,.17,.06,i>0?ice:amber)
   for(let j=0;j<4;j++)b.box(s*(2.88+j*.64),2.52,7.56*i,.58,.09,1.03,j===2?dark:iron)
  }
  for(let z of [-5.55,0,5.55]){
   b.box(s*5.7,2.65,z,.39,.2,.96,rust);pennant(b,s*5.94,2.69,z,.85,1.47,PI/2*s)
  }
  rail(b,s*4.68,2.8,0,2.12,PI/2)
  grille(b,1.43*s,2.81,-6.11,1.1,1.55)
  grille(b,2.87*s,2.81,1.47,1.12,.8)
  for(let i=0;i<24;i++)bolt(b,s*4.74,2.81,i*.54-6.2)
  for(let i=0;i<12;i++)b.box(s*(2.7+i*.22),2.07,8.34,.1,.23,.06,i%2?brass:black)
 }
 b.plate(0,1.69,7.88,2.37,1.6,1.6,iron,.25,.76,.07,0,-.5)
 b.plate(0,2.61,7.21,2.5,.75,1.86,steel,.26,.74,.08)
 b.box(0,2.6,8.05,1.6,.38,.14,black).box(0,2.64,8.13,1.41,.2,.055,ice)
 for(let i=-3;i<=3;i++)b.box(i*.2,2.63,8.165,.033,.25,.042,dark)
 b.box(0,1.01,8.48,4.66,.47,.42,iron)
 for(let i=-4;i<=4;i++)b.box(i*.52,1,8.71,.15,.41,.13,i%2===0?steel:brass)
 // Service hatches, recessed intake louvers, plating ribs and suspended tools.
 for(let s of side){
  for(let f of side){
   for(let j=0;j<3;j++){
    const x=(j*.84+1.85)*s
    b.plate(x,2.822,f*6.37,.785,.09,1.67,j===0?iron:steel,.064,.96,.027)
    b.box(x,2.86,f*5.94,.72,.071,.089,brass)
    for(let i of side)bolt(b,x+i*.28,2.88,f*6.88,.036)
   }
   for(let j=0;j<3;j++){
    const x=(j*1.03+.48)*s
    b.plate(x,2.847,f*3.86,.995,.128,1.79,iron,.068,.95,.027)
   }
   const a=f*4.34
   b.cyl(s*2.84,2.838,a,1.54,.122,black,20)
   b.cyl(s*2.84,2.906,a,1.509,.036,top,20)
   for(let j=0;j<20;j++)bolt(b,s*2.84+1.45*cos(j*PI/10),2.941,a+1.45*sin(j*PI/10),.049)
   b.box(4.49*s,2.852,a,.23,.104,3.54,dark)
   rail(b,4.52*s,2.91,a,3.05,PI/2)
  }
  b.plate(s*.85,3.02,5.63,1.45,.435,2.43,dark,.24,.92,.058)
  b.plate(s*.85,3.274,5.63,1.33,.096,2.22,steel,.23,.94,.037)
  grille(b,.85*s,3.33,5.29,1.04,1.28)
  b.box(.85*s,3.369,6.17,.71,.085,.224,black)
  for(let j=-1;j<2;j++)b.box(.85*s+j*.21,3.427,6.17,.135,.049,.156,j===0?brass:amber)
  for(let j=0;j<3;j++){
   b.cyl(s*(1.72+j*.128),2.96,6.29,.052,1.68,j===1?rust:brass,6,.052,2)
  }
  b.plate(1.69*s,2.72,7.38,.958,.33,1.355,iron,.128,.86,.06)
  hatch(b,1.69*s,2.92,7.28,.306)
  rail(b,2.25*s,2.86,6.52,1.27,PI/2)
  for(let j=0;j<3;j++){
   b.rod([s*(1.26+j*.43),1.75,8.52],[s*(1.26+j*.43),2.71,7.98],.084,steel,6)
  }
  for(let j=0;j<6;j++){
   let x=(.12+j*.126)*s
   b.box(x,1.55,8.619,.06,.566,.151,top)
  }
  b.box(s*1.26,3.07,3.67,.66,.462,.94,iron)
  b.box(s*1.26,3.33,3.67,.729,.102,1,steel)
  for(let j of side)b.box(s*1.26,3.39,3.67+j*.24,.769,.064,.113,brass)
  b.cyl(s*.847,3.36,3.26,.056,1.18,dark,7)
  b.cyl(s*.847,4.33,3.26,.017,1.04,steel,5)
  b.cyl(s*.847,4.86,3.26,.04,.063,amber,5)
  for(let f of side)for(let i=0;i<8;i++){
   let z=f*(.49+i*.78)
   b.box(s*6.017,1.89,z,.21,.23,.54,dark)
   b.cyl(s*6.135,1.89,z,.083,.061,brass,7,.083,0)
  }
 }
 b.skin(2).plate(0,3.113,7.08,1.27,.325,1.275,iron,.21,.78,.062)
 hatch(b,0,3.325,7.13,.42)
 b.plate(0,3.137,3.67,1.7,.58,1.24,dark,.19,.91,.046)
 grille(b,0,3.432,3.67,1.34,.83)
 for(let s of side){
  b.rod([.13*s,1.12,8.79],[.13*s,2.02,8.61],.104,brass,6)
  b.rod([.13*s,2.02,8.61],[.91*s,2.02,8.61],.073,brass,6)
 }
 b.mesh(parent,mat)
}
function bridge(parent,mat){
 let b=new B(),rand=rng(812)
 b.skin(2).plate(0,3.11,-.94,5.78,.66,7.55,iron,.66,.92,.07)
 b.plate(0,3.42,-.27,5.36,.25,5.82,black,.55,.98,.04)
 b.skin(3).plate(0,4,.09,4.85,1.48,4.42,steel,.7,.84,.07)
 b.skin(1).plate(0,4.95,.43,3.4,2.06,3.16,iron,.44,.74,.06)
 for(let s of side){
  for(let i=0;i<4;i++){
   let z=-1.98+i*1.12
   b.skin(2).plate(2.2*s,4.05,z,.57,1.5,.85,i%2?steel:dark,.11,.83,.03)
   b.skin(0).box(s*2.52,4.32,z,.05,.22,.52,black)
   b.box(s*2.56,4.35,z,.05,.1,.44,i===2?ice:amber)
   for(let q of side)b.cyl(2.48*s,3.94,z+q*.35,.066,1.17,brass,6)
  }
  for(let i=0;i<3;i++){
   const x=s*(.76+.45*i)
   b.rod([x,3.4,2.36],[x*.86,5.27,1.72],.16,i===1?top:dark,6)
   b.rod([x,3.4,2.52],[x*.86,5.25,1.87],.03,brass,5)
  }
  b.plate(2.11*s,4.91,-.44,1.32,.19,2.93,dark,.18,1,.04)
  rail(b,2.72*s,5.03,-.44,2.53,PI/2)
  b.plate(1.71*s,5.21,-.5,.99,.56,1.97,steel,.2,.83)
  hatch(b,1.8*s,5.5,-.51,.34)
  pennant(b,2.8*s,5.01,-.4,1.08,2,PI/2*s)
  pennant(b,1.89*s,4.95,1.98,.69,1.35,.61*s)
  b.plate(1.12*s,4.12,-3.02,2.05,1.73,2.65,dark,.36,.83,.06)
  for(let i=0;i<5;i++){
   let x=s*(.56+.31*i)
   b.cyl(x,4.53,-3.71,.11,1.61,i%2?steel:rust,7)
   b.cyl(x,5.32,-3.71,.14,.19,brass,8)
  }
 }
 for(const [x,z,h,r] of [[-1.48,-2.42,7.4,.37],[0,-3.36,6.94,.34],[1.49,-2.72,6.63,.32]]){
  b.skin(4).cyl(x,5.03,z,r*1.5,1.8,iron,14,r*1.32)
  b.cyl(x,(h+5.25)/2,z,r*1.17,h-5.25,0x684338,16,r)
  b.skin(0);for(let y of [5.4,5.75,h-.58,h-.05]){
   b.cyl(x,y,z,r*1.26,.105,dark,16)
   b.cyl(x,y+.053,z,r*1.24,.037,brass,16)
  }
  b.cyl(x,h+.013,z,r*.95,.025,0x100e0b,16)
  for(let a=0;a<8;a++)b.cyl(x+r*1.45*cos(a*PI/4),5.53,z+r*1.45*sin(a*PI/4),.036,.69,brass,5)
 }
 for(let [y,w,d,z] of [[5.83,3.45,3.06,.4],[6.62,2.26,1.87,.05]]){
  b.plate(0,y-.31,z,w*1.06,.16,d*1.05,dark,.37,1,.04)
  b.plate(0,y,z,w*.94,.55,d*.94,black,.38,1.06,.025)
  b.plate(0,y+.34,z,w*1.06,.15,d*1.06,steel,.37,.98,.03)
  for(let a of side){
   for(let i=-3;i<=3;i++)b.box(i*w*.099,y,z+d*.492*a,w*.079,.26,.055,rand()>.09?amber:brass)
   for(let i=-3;i<=3;i++)b.box(w*.49*a,y,z+i*d*.093,.061,.26,d*.073,rand()>.14?amber:dark)
   for(let i=0;i<3;i++)b.box(a*(w*.5-.13-i*.095),y,z+d*.5-.28+i*.097,.085,.24,.084,amber)
   rail(b,a*w*.51,y+.42,z,d*.67,PI/2)
  }
 }
 pennant(b,0,5.5,2.47,1.37,2.45,0)
 // The openwork communications mast, stays, running lights and aerials.
 for(let s of side){
  b.rod([s*.53,6.91,-.04],[s*.14,8.52,-.04],.045,dark)
  for(let j=0;j<4;j++)b.rod([s*(.53-j*.095),6.95+j*.38,-.04],[-s*(.43-j*.095),7.3+j*.38,-.04],.022,steel,4)
  for(let j=0;j<3;j++){
   let x=s*(1.3+rand()*.78),z=rand()*2-1.62,ht=6.52+rand()*1.34
   b.cyl(x,(5+ht)/2,z,.028,ht-5,black,6).cyl(x,ht,z,.038,.128,j===1?amber:brass,6)
   b.rod([x-.25,ht-.56,z],[x+.25,ht-.56,z],.02,dark,5)
  }
 }
 b.cyl(0,8.31,-.04,.056,2.71,black,7).cyl(0,9.68,-.04,.062,.1,[3,.09,.04],7)
 for(let j=0;j<3;j++)b.box(0,8.06+j*.48,-.04,1.85-.5*j,.06,.085,iron)
 for(let j=0;j<40;j++){
  let x=(rand()-.5)*3,z=-rand()*3.15
  b.box(x,5+rand()*.67,z,.12+rand()*.25,.57+rand()*.6,.22+rand()*.2,j%2?iron:steel)
 }
 b.mesh(parent,mat)
 let dish=group(parent,-.79,7.65,.24),r=new B()
 r.cyl(0,-.32,0,.047,.73,black,8)
 for(let j=-6;j<=6;j++)r.box(j*.105,0,.006*j*j,.026,.64,.027,iron)
 for(let j=-2;j<=2;j++)r.box(0,.16*j,.09,1.36,.023,.04,brass)
 r.mesh(dish,mat);return dish
}
function suspension(root,mat,kind){
 const base=new B(),arms=[],model=group(root)
 let pads
 if(kind===0){
  const tread=new B()
  tread.box(0,0,0,1.58,.135,.274,iron)
  for(const s of [-1,0,1])tread.box(s*.49,.083,0,.435,.048,.215,s?steel:dark)
  tread.box(0,.12,0,1.51,.045,.045,top)
  const n=64,r=.89,d=6.9,L=2*d+TAU*r
  const railcars=[]
  pads=new T.InstancedMesh(tread.geo(),mat,n*4);model.add(pads);pads.receiveShadow=true
  let ob=new T.Object3D()
  arms.push((t,fold)=>{
   let idx=0
   for(const {car,s,f} of railcars){
    const u=smooth(fold,f>0?.05:0,f>0?1:.95)
    car.position.set(-s*3.47*u,u*1.07,-f*.412*u)
    car.rotation.y=-f*s*sin(u*PI)*.084
    car.updateMatrix()
    for(let i=0;i<n;i++){
    const u=(i*L/n+t)%L
    let a=0,z,y
    if(u<d){z=u-d/2;y=r}
    else if(u<d+PI*r){a=(u-d)/r;z=d/2+r*sin(a);y=r*cos(a)}
    else if(u<2*d+PI*r){a=PI;y=-r;z=d/2-(u-d-PI*r)}
    else {a=PI+(u-2*d-PI*r)/r;z=-d/2+r*sin(a);y=r*cos(a)}
    ob.position.set(4.66*s,1.01+y,z+f*4.45);ob.rotation.x=a;ob.updateMatrix();ob.matrix.premultiply(car.matrix);pads.setMatrixAt(idx++,ob.matrix)
    }
   }
   pads.instanceMatrix.needsUpdate=true
  })
  for(let s of side)for(let f of side){
   const base=new B(),car=group(model);railcars.push({car,s,f})
   let x=s*4.66,z=4.45*f
   base.box(x,1,z,1.36,1.63,d,black)
   for(let j=0;j<6;j++){
    const q=z+(j-2.5)*d/5
    base.cyl(x,.955,q,j===0||j===5?.841:.708,1.4,dark,14,undefined,0)
    base.cyl(x+s*.71,.955,q,.637,.133,steel,14,.637,0)
    base.cyl(x+s*.79,.955,q,.52,.06,iron,14,.52,0)
    base.cyl(x+s*.84,.955,q,.29,.12,rust,10,.29,0)
    base.cyl(x+s*.91,.955,q,.18,.073,top,8,.18,0)
    for(let i=0;i<8;i++)base.cyl(x+s*.835,.955+.423*sin(i*PI/4),q+.423*cos(i*PI/4),.057,.05,brass,5,.057,0)
   }
   base.mesh(car,mat)
  }
 }else if(kind===1){
  for(let s of side)for(let j=0;j<7;j++){
   let x=s*5.25,z=(j-3)*2.34
   const tire=new B()
   tire.cyl(0,0,0,1.08,1.54,black,20,1.08,0)
   for(let i=0;i<20;i++){
    let a=TAU*i/20
    tire.rod([-.76,cos(a)*1.04,sin(a)*1.04],[.76,cos(a+.11)*1.04,sin(a+.11)*1.04],.134,dark,5)
    tire.cyl(.85*s,cos(a)*.48,sin(a)*.48,.06,.12,brass,5,.06,0)
   }
   for(let [r,c,w] of [[.809,steel,.78],[.696,dark,.8],[.37,brass,.84],[.306,iron,.89]])tire.cyl(w*s,0,0,r,.12,c,14,r,0)
   let m=tire.mesh(model,mat);m.position.set(x,1.14,z)
   arms.push((t,fold)=>{
    const u=smooth(fold,.04*(j%3),.91+.04*(j%3))
    m.position.x=x-s*3.63*u;m.position.y=1.14+.984*u+.21*sin(u*PI)
    m.rotation.set(t/1.14,0,-s*1.477*u,'ZXY')
   })
   base.cyl(4.32*s,1.14,z,.49,1.6,dark,10,.49,0)
  }
 }
 if(base.p.length)base.mesh(model,mat)
 return {update(t,fold){model.visible=fold<.999;if(model.visible)arms.forEach(fn=>fn(t,fold))},remove(){pads?.dispose();disposeObject(model)}}
}
// The pennant is a flexible double-sided strip with a split tail.
function mastFlag(root){
 const geo=new T.BufferGeometry(),pts=[],uv=[],colors=[],cols=30,rows=12
 const red=[.59,.015,.013],gold=[1,.56,.14],wine=[.22,.004,.004]
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const u=(i+.5)/cols,v=Math.abs((j+.5)/rows-.5)
  let c=(j===0||j===rows-1||i===0||Math.abs(u-.27+v*.39)<.029&&v<.32||Math.abs(u-.46+v*.39)<.021&&v<.24)?gold:u>.82?wine:red
  for(let n of [0,1,2,2,3,0]){
   const y=(j+Number(n>1))/rows
   uv.push((i+Number(n===1||n===2))/cols*(.82+.36*Math.abs(y-.5)),y)
   colors.push(...c);pts.push(0,0,0)
  }
 }
 const pos=new T.Float32BufferAttribute(pts,3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const m=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x370502}))
 m.frustumCulled=false;root.add(m)
 return time=>{
  for(let i=0;i<pos.count;i++){
   const u=uv[2*i],v=uv[2*i+1],a=10*u-4.1*time+v*.56
   const wind=u*(.21*sin(a)+.11*sin(a*1.73+.8))
   pos.setXYZ(i,.61*u+wind,10.18-.79*v-.16*u+.088*u*sin(a+.9),-.04-2.25*u+wind*.29)
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
 }
}

// Terraces of the mobile city. Small windows, openwork bridges and rail shuttles
// give the citadel a human scale even when viewed next to the main batteries.
function citadel(root,mat,sections){
 const b=new B(.46),rngCity=rng(29053)
 const structures=[]
 function block(x,z,base,w,d,h,kind=3){
  const y=base+h
  b.skin(1).plate(x,base+.14,z,w+.14,.3,d+.17,iron,.12,.96,.035)
  b.skin(kind).box(x,base+h*.52,z,w,h*.94,d,top)
  b.skin(0)
  for(const s of side){
   b.box(x+s*w*.475,base+h/2,z,.06,h+.06,d+.085,dark)
   b.box(x+s*w*.468,base+h/2,z,.027,h,d+.104,brass)
  }
  for(let i=1;i<4;i++)b.box(x,base+h*i/4,z,w+.07,.04,d+.068,dark)
  b.plate(x,y,z,w+.16,.135,d+.16,dark,.08,.94,.045)
  b.plate(x,y+.086,z,w+.062,.076,d+.062,steel,.06,.96,.036)
  if(kind===3){
   b.skin(2).box(x,y+.19,z,w*.63,.17,d*.51,top).skin(0)
   b.box(x,y+.29,z,w*.66,.057,d*.56,dark)
   if(rngCity()>.49){
    b.cyl(x-w*.27,y+.49,z,.028,.91,black,6)
    b.cyl(x-w*.27,y+.961,z,.031,.067,[3,.097,.022],6)
   }
  }
  structures.push([x,z,y])
 }
 function gantry(a,z,y,w){
  b.box(a,y,z,w,.16,.52,iron)
  for(let s of side){
   b.box(a,y+.13,z+s*.24,w,.056,.059,top)
   b.box(a,y+.31,z+s*.24,w,.045,.055,brass)
   for(let j=0;j<7;j++){
    const u=a+w*(j/7-.5)
    b.rod([u,y+.09,z+s*.24],[u+w/7,y+.31,z+s*.24],.021,iron,4)
   }
  }
 }
 for(const s of side){
  const X=(x)=>x*s
  // Residential spires with mechanical floors and setbacks on the flanks.
  block(X(3.08),.17,2.81,1.08,1.47,2.69)
  block(X(3.12),.23,5.51,.79,.92,s===1?1.27:1.04)
  block(X(3.22),-1.29,2.81,1.13,1.04,3.37,2)
  block(X(3.18),-1.33,6.21,.86,.91,s===1?1.08:1.46)
  block(X(3.21),1.71,2.79,1.07,1.08,2.38)
  block(X(3.19),1.72,5.18,.68,.73,.68,2)
  block(X(2.42),-2.67,3.06,.83,1.13,2.48)
  block(X(2.19),-2.59,5.52,.62,.86,1.34)
  for(let f of side){
   const z=f*2.74
   block(X(1.98),z,2.84,.94,.97,2.49)
   b.cyl(X(1.98),5.41,z,.635,.21,iron,10,.61)
   b.cyl(X(1.98),5.49,z,.583,.08,brass,10)
   sections[1].skin(2).plate(X(4.62),3.12,1.12*f,1.74,.81,1.61,steel,.21,.9,.047).skin(0)
   sections[1].box(X(4.62),3.53,1.12*f,1.68,.083,1.54,dark)
   sections[2].skin(1).plate(X(4.94),3.02,2.49*f,1.17,.54,1.16,steel,.24,.89,.036)
   sections[5].skin(1).plate(X(5.41),2.52,6.26*f,1.96,1.09,1.92,steel,.32,.88,.056)
   sections[5].skin(0).box(X(5.43),3.045,6.26*f,1.52,.093,1.48,dark)
   sections[3].skin(1).plate(X(6.11),2.29,2.11*f,1.42,.65,1.44,iron,.2,.91,.048)
   sections[1].skin(1).plate(X(2.14),2.55,8.01*f,1.27,.72,1.48,steel,.17,.89,.067)
   b.skin(0)
   // Port and starboard walkway lamps.
   for(let i=0;i<5;i++){
    let v=f*(5.35+i*.48)
    b.box(X(4.63),2.71,v,.052,.098,.28,dark)
    b.box(X(4.66),2.71,v,.035,.048,.17,amber)
   }
  }
  for(let i=-1;i<=1;i++){
   const z=4.17*i,b=sections[i===0?2:4]
   b.skin(1).plate(X(6.02),2.11,z,2.67,1.07,2.65,steel,.53,.85,.063)
   b.skin(2).plate(X(6.12),2.55,z,2.36,.41,2.37,top,.49,.94,.04)
   b.skin(0).cyl(X(6.10),2.765,z,1.141,.089,black,14)
   for(let k of side){
    b.rod([X(5.29),.94,z+k*.65],[X(6.91),1.87,z+k*.65],.164,iron,7)
    b.rod([X(5.29),.85,z+k*.65],[X(6.46),1.53,z+k*.65],.192,brass,7)
    b.box(X(7.21),2.04,z+k*.54,.117,.17,.46,dark)
    b.box(X(7.28),2.04,z+k*.54,.074,.091,.267,amber)
   }
   if(i===0)pennant(sections[7],X(9.46),2.44,z,.97,1.61,s*PI/2)
  }
  b.skin(2).box(X(2.51),3.27,-6.34,1.17,.89,1.34,top)
  b.skin(0);grille(b,X(2.51),3.75,-6.34,.87,.94)
  block(X(1.47),3.74,2.94,.69,.97,1.34)
  gantry(X(2.39),-.33,6.06,1.61)
  gantry(X(2.46),-1.26,5.41,1.54)
  // External rail and the tiny service cars moving between neighborhoods.
  b.box(X(3.917),3.72,.05,.22,.11,5.73,black)
  b.box(X(4.038),3.72,.05,.031,.07,5.67,brass)
  for(let j=-4;j<=4;j++)b.box(X(3.73),3.54,.61*j,.58,.17,.15,steel)
  // Pairs of wire stays reaching up from the shoulder districts.
  for(let j=0;j<2;j++){
   let start=[X(3.19),6.02,-.52+j*1.14]
   for(let i=1;i<=7;i++){
    const u=i/7,pt=[X(3.19-3.13*u),6.02+(2.67+j*.58)*u-.27*sin(PI*u),(-.52+j*1.14)*(1-u)]
    b.rod(start,pt,.013,black,4);start=pt
   }
  }
  for(let i=0;i<4;i++){
   const z=i*.46-1.43
   b.cyl(X(3.83),4.47,z,.11,1.62,i%2?rust:brass,8)
   b.cyl(X(3.83),5.28,z,.143,.073,iron,8)
  }
  b.rod([X(2.92),6.43,.2],[X(3.18),7.68,-1.34],.048,dark)
  b.rod([X(3.22),7.2,-1.25],[X(3.22),8.06,-1.25],.035,steel)
  b.box(X(3.22),7.94,-1.25,.42,.061,.084,brass)
 }
 for(let f of side){
  const z=f===1?6.06:-6.27
  b.skin(1).plate(0,3.06,z,3.31,.91,3.3,steel,.73,.9,.093)
  b.skin(0).cyl(0,3.51,z,1.17,.16,dark,18)
  b.cyl(0,3.61,z,1.08,.063,brass,18)
  for(const s of side){
   b.plate(1.27*s,3.54,z,.32,.151,1.71,top,.09,.89)
   for(let j=-2;j<=2;j++)b.box(1.27*s,3.624,z+j*.262,.249,.04,.14,j===0?amber:iron)
  }
  for(let s of side)for(let i=0;i<5;i++){
   let x=s*(.21+i*.201)
   b.box(x,3.12,z+f*1.585,.159,.142,.082,black)
   b.box(x,3.12,z+f*1.641,.12,.096,.03,amber)
  }
 }
 b.skin(2).plate(0,4.14,-4.21,3.72,1.16,2.24,top,.23,.96,.077)
 b.skin(0).box(0,4.731,-4.21,3.52,.106,2.18,dark)
 // Crown and observation platform on the flag tower.
 b.cyl(0,7.02,-.06,.76,.19,dark,12)
 b.skin(3).cyl(0,7.29,-.06,.623,.45,top,10,.67).skin(0)
 b.cyl(0,7.55,-.06,.738,.084,brass,10)
 b.cyl(0,7.64,-.06,.71,.12,dark,10,.62)
 for(let s of side){
  b.rod([s*.54,7.57,-.06],[s*.14,8.53,-.06],.049,steel)
  b.rod([s*.59,7.57,-.06],[s*.97,8.31,-.06],.025,brass)
  b.rod([s*.04,9.23,-.04],[s*.89,8.31,-.06],.015,brass)
 }
 b.cyl(0,8.51,-.04,.28,.14,iron,8)
 b.cyl(0,9.59,-.04,.036,1.45,dark,7)
 b.cyl(0,10.31,-.04,.056,.106,[3,.11,.08],7)
 // Worn metal armor skirts with a raised sill over the tracks.
 for(let s of side)for(let i=-3;i<=3;i++){
  const z=i*2.05
  b.skin(1).box(5.683*s,1.187,z,.059,.37,1.94,iron)
  b.skin(0).box(5.717*s,1.366,z,.075,.09,1.93,brass)
  b.box(5.736*s,1.169,z,.037,.089,.42,i%2===0?amber:dark)
 }
 b.mesh(root,mat)
 const car=new B(.5)
 car.box(0,0,0,.24,.16,.44,steel).skin(3).box(0,.14,0,.217,.138,.42,top).skin(0)
 car.box(0,.24,0,.237,.066,.452,dark)
 car.box(0,.09,.239,.14,.087,.024,ice)
 const cars=side.map(()=>car.mesh(root,mat,false)),flag=mastFlag(root)
 return time=>{
  flag(time)
  cars.forEach((v,i)=>{v.position.set(side[i]*3.917,3.86,.05+2.42*sin(time*.45+i*PI));v.rotation.y=cos(time*.45+i*PI)<0?PI:0})
 }
}

// Cantilevered galleries and access collars on the new upper and lower decks.
function galleries(parent,mat,sections){
 const part=p=>sections[buildAt[hardpoints.indexOf(p)]-1]
 // Numbered armoured drums distinguish the four main towers. Each sits
 // one storey above the surrounding machinery, with a glazed access level.
 let tower=0
 for(const p of hardpoints){
  const {x,y,z}=p,b=part(p)
  if(p.type===1){
   tower++
   b.skin(1).cyl(x,3.36,z,1.475,.88,steel,16,1.354)
   b.skin(0).cyl(x,3.21,z,1.494,.18,red,16)
   b.cyl(x,3.61,z,1.452,.19,black,16)
   b.cyl(x,3.81,z,1.527,.21,iron,16,1.59)
   b.cyl(x,3.952,z,1.602,.072,brass,16)
   b.cyl(x,4.047,z,1.526,.13,dark,20)
   for(let j=0;j<20;j++){
    const a=PI*j/10,u=sin(a),v=cos(a)
    const led=j%5===0?ice:amber
    b.box(x+1.449*u,3.618,z+1.449*v,.253,.057,.058,led,a)
    if(j%2===0)b.box(x+1.445*u,3.247,z+1.445*v,.158,.51,.119,iron,a)
    b.box(x+1.57*u,3.947,z+1.57*v,.14,.091,.087,j%5===0?amber:dark,a)
   }
   for(let j=0;j<tower;j++){
    const a=p.home+(j-(tower-1)*.5)*.136
    b.box(x+1.501*sin(a),3.29,z+1.501*cos(a),.118,.27,.046,silver,a)
   }
  }else if(p.type===4&&p.y>3.8){
   b.skin(1).plate(x,3.183,z,2.104,.783,2.108,iron,.46,.91,.041)
   b.skin(0).cyl(x,3.63,z,1.079,.194,steel,12)
   b.cyl(x,3.766,z,1.007,.102,brass,16)
   for(let j=0;j<12;j++){
    const a=j*PI/6
    b.box(x+sin(a),3.442,z+cos(a),.284,.073,.064,j%3?black:amber,a)
   }
  }
 }
 for(const p of hardpoints.slice(42,58)){
  const b=part(p),{x,y,z,type}=p,s=Math.sign(x),f=Math.sign(z)
  const r=type===8?.69:1.04
  if(type!==8||Math.abs(z)>6){
   const dx=type===8?s*.91:s*1.41,dz=type===8?f*1.04:0
   b.skin(1).plate(x-dx*.4,y-.61,z-dz*.4,2*r+Math.abs(dx),1.01,2*r+Math.abs(dz),iron,.41,.92,.07)
   b.skin(2).plate(x,y-.22,z,2*r,.28,2.04*r,steel,.31,.93,.042).skin(0)
   for(let j of side){
    b.rod([x-dx*1.6,y-1.88,z-dz*1.57+j*.45],[x+.43*s,y-.38,z+j*.45],.135,steel,8)
    b.rod([x-dx*1.6,y-1.88,z-dz*1.57+j*.45],[x-dx*.37,y-1.04,z-dz*.37+j*.45],.174,brass,8)
   }
   for(let i=-2;i<=2;i++)b.box(x+s*r*.943,y-.43,z+i*.19,.053,.08,.102,i%2?amber:black)
  }else{
   b.skin(1).plate(x,y-.36,z,1.13,.53,1.21,steel,.13,.8,.038).skin(0)
  }
  b.cyl(x,y-.081,z,r*.935,.152,dark,14)
  b.cyl(x,y-.006,z,r*.88,.04,brass,14)
  for(let i=0;i<12;i++){
   const a=i/6*PI
   b.box(x+.838*r*sin(a),y+.025,z+.838*r*cos(a),.2*r,.04,.074,i%2?black:amber,a)
  }
 }
 // The new pads are carried by a lower tier of faceted galleries.
 // The braces land between the leg bays, keeping the knee paths open.
 for(const p of hardpoints.slice(58)){
  const b=part(p),{x,y,z}=p,s=Math.sign(x),f=Math.sign(z)
  const small=p.size===2,end=p.type===0,corner=p.type===5
  const r=small?.676:1.027,dx=end?0:corner?.876:1.21,dz=end?1.12:corner?.56:0
  b.skin(1).plate(x-s*dx*.49,y-.59,z-f*dz*.51,2*r+dx,.918,2*r+dz,iron,small?.26:.397,.965,.069)
  b.skin(2).plate(x,y-.236,z,2*r,.289,2*r,steel,.24,.89,.036).skin(0)
  b.cyl(x,y-.088,z,r*.949,.152,dark,14)
  b.cyl(x,y-.018,z,r*.862,.051,brass,14)
  for(const k of side){
   const u=end?k*.34:0,v=end?0:k*r*.564
   b.rod([x+u-s*dx*1.72,y-1.42,z+v-f*dz*1.59],
    [x+u+s*dx*.38,y-.499,z+v+f*dz*.38],small?.08:.123,steel,7)
   b.box(x+u+s*dx*.23,y-.782,z+v+f*dz*.23,.37,.113,.38,brass)
  }
  for(let i=-1;i<=1;i++){
   const px=end?i*.22:s*(r+.004),pz=end?f*(r+.004):i*.253
   b.box(x+px,y-.5,z+pz,end?.18:.08,.128,end?.08:.169,black)
   b.box(x+px*1.044,y-.496,z+pz*1.044,end?.12:.082,.061,end?.08:.127,i?amber:ice)
  }
 }
 // One static batch per level. Support plates slide out first. The moving
 // lids and powered lifts in batteriesOnDeck are timed to meet these edges.
 const decks=sections.map((b,i)=>{
  if(!b.p.length)return null
  const mesh=b.mesh(parent,mat)
  mesh.name='Deck '+(i+1)
  return mesh
 })
 return sim=>{
  for(let i=0;i<decks.length;i++){
   const m=decks[i]
   if(!m)continue
   const age=sim.lastBuild?.stage.level===i+1?sim.lastBuild.age:5
   m.visible=i<sim.platform.level&&age>.02
   if(!m.visible)continue
   const t=smooth(age,.02,.78)
   m.scale.set(1-(1-t)*(i>=4?.25:.14),.28+.72*t,1-(1-t)*(i>=5?.16:0))
   m.position.y=1.36*(1-t)
  }
 }
}
function aerialRig(id,base,gun){
 const q=batteries[id]
 if(id===6){
  base.skin(1).plate(0,.66,-.13,1.918,.698,1.76,top,.28,.84,.065)
  base.skin(0).plate(0,.98,-.49,1.52,.51,.957,dark,.17,.81,.029)
  grille(base,0,1.25,-.53,.81,.61)
  for(const s of side){
   base.cyl(.844*s,.912,0,.381,.237,iron,14,.369,0)
   base.cyl(.978*s,.912,0,.245,.068,brass,12,.245,0)
   base.box(.844*s,.78,-.47,.111,.095,.47,amber)
   const x=s*q.spread
   gun.skin(1).plate(x,0,.205,.604,.624,1.23,steel,.094,.86,.036).skin(0)
   for(const [z,r,d,c] of [[1.05,.21,1.12,iron],[1.78,.139,1.46,silver],[1.49,.195,.11,brass],[2.5,.161,.49,steel],[2.68,.189,.146,black],[2.762,.162,.055,brass],[2.794,.108,.023,black]]){
    gun.cyl(x,0,z,r,d,c,10,r,2)
   }
   for(let j=0;j<4;j++)gun.cyl(x,0,.67+j*.17,.239,.045,top,10,.239,2)
   gun.box(x,.314,.32,.14,.039,.614,amber)
  }
  base.box(0,1.21,-.105,1.347,.13,.109,black).box(0,1.214,-.036,1.146,.053,.039,ice)
 }else if(id===7){
  base.skin(1).plate(0,.62,0,1.76,.49,1.27,steel,.21,.76,.045).skin(0)
  for(const s of side){
   base.cyl(s*.943,1.102,0,.397,.181,dark,12,.363,0)
   base.cyl(s*1.036,1.102,0,.243,.047,brass,12,.266,0)
   base.rod([s*.827,.57,-.44],[s*.947,1.06,0],.116,silver,8)
  }
  gun.skin(1).plate(0,0,.26,1.828,1.29,2.497,steel,.154,.972,.054).skin(0)
  for(let i of side){
   gun.box(0,.603*i,.252,1.738,.119,2.51,iron)
   gun.box(.91*i,0,.30,.064,1.055,2.311,dark)
   for(let j=0;j<5;j++)gun.box(.953*i,.147,j*.275-.4,.03,.107,.166,j===3?ice:top)
   for(let j of [-.7,.98,1.28])gun.box(.912*i,0,j,.114,1.136,.09,brass)
  }
  for(const r of side)for(let k=-1;k<=1;k++){
   const x=.53*k,y=r*.282
   gun.cyl(x,y,1.524,.25,.124,top,10,.25,2)
   gun.cyl(x,y,1.594,.218,.048,black,10,.218,2)
   gun.cyl(x,y,1.628,.145,.041,ice,9,.137,2)
   gun.cyl(x,y,1.664,.117,.052,silver,9,.087,2)
   gun.cyl(x,y,-1.03,.22,.11,black,9,.193,2)
  }
 }else{
  const ivory=0xc4c9c4
  base.skin(1).plate(0,.711,-.106,1.326,.81,1.181,steel,.21,.856,.055).skin(0)
  base.cyl(0,1.409,-.346,.513,.847,ivory,14,.473)
  base.cyl(0,1.85,-.346,.475,.19,ivory,14,.348)
  base.cyl(0,1.971,-.346,.35,.114,ivory,14,.122)
  for(const y of [1.32,1.73])base.cyl(0,y,-.346,.515,.075,y>1.5?brass:dark,14)
  base.box(0,1.31,.148,.513,.164,.1,black).box(0,1.31,.207,.396,.087,.045,ice)
  for(let s of side){
   base.cyl(.622*s,.79,-.014,.334,.291,iron,10,.334,0)
   base.cyl(.786*s,.79,-.014,.22,.079,silver,10,.22,0)
   base.box(.597*s,.671,.386,.134,.138,.26,amber)
  }
  gun.cyl(0,0,.476,.31,.622,black,12,.28,2)
  for(let i=0;i<6;i++){
   const a=i*PI/3,x=.153*sin(a),y=.153*cos(a)
   gun.cyl(x,y,1.294,.066,1.102,silver,6,.067,2)
   gun.cyl(x,y,1.85,.049,.043,dark,6,.049,2)
  }
  for(let z of [.762,.996,1.587,1.741])gun.cyl(0,0,z,.254,.078,z<1?brass:iron,12,.254,2)
 }
}
export function turretGeometry(id){
 const spec=batteries[id],type=id===4?1:id===5?2:id
 const base=new B(),gun=new B()
 const r=[.57,1.45,.76,.98,0,0,.987,.997,.758][type],m=type===1,h=m?.48:.29
 base.cyl(0,.09,0,r,.18,black,16).cyl(0,h/2+.065,0,r*.98,h,iron,16,r*.86)
 base.cyl(0,h+.062,0,r*.9,.085,brass,16)
 base.cyl(0,h+.115,0,r*.88,.09,dark,16)
 if(type>=6)aerialRig(type,base,gun)
 else if(m){
  base.skin(1).plate(0,1.09,-.13,2.72,1.03,2.64,top,.5,.75,.095)
  base.skin(0).plate(0,1.63,-.18,1.99,.093,1.92,top,.34,.96,.027)
  base.plate(0,1.14,.91,1.73,.8,.71,dark,.17,.9)
  base.cyl(0,1.12,1,.41,1.62,iron,12,.41,0)
  hatch(base,.26,1.72,-.34,.4)
  grille(base,-.58,1.7,-.22,.39,1)
  base.box(0,1.72,.44,.74,.19,.33,dark).box(0,1.73,.62,.56,.076,.05,amber)
  for(let s of side){
   base.skin(1).plate(s*1.166,1.05,-.28,.6,.87,1.46,iron,.12,.55,.033)
   base.skin(0).box(s*1.445,.97,-.3,.069,.17,.88,black)
   base.box(s*1.48,.98,-.3,.044,.107,.52,amber)
   for(let j=0;j<7;j++)bolt(base,s*.864,1.69,j*.197-.81)
   for(let i=0;i<3;i++)base.skin(1).box(s*.783,1.752,.195*i-.05,.23,.073,.17,iron)
   base.skin(0).box(s*.817,1.19,-1.176,.12,.67,.087,brass)
  }
  if(id===1){
   for(const s of side){
    base.box(1.493*s,1.225,-.27,.043,.13,1.03,red)
    base.box(1.496*s,1.339,-.27,.051,.035,.92,silver)
    base.box(s*.683,1.696,-.231,.123,.044,1.44,red)
    base.box(s*.797,1.695,-.231,.038,.045,1.31,brass)
    base.cyl(s*.847,1.85,-.738,.034,.379,iron,6)
    base.cyl(s*.847,2.048,-.738,.047,.074,amber,6)
   }
  }
  for(let n=0;n<spec.bore;n++){
   const offset=(n-(spec.bore-1)*.5)*spec.spread*(id===4?2:1)
   base.cyl(offset,1.13,1.18,.285,.28,black,12,.285,2)
   if(id===4&&n===1)continue
   const x=id===4?0:offset
   let len=spec.length
   for(let [d,rad,l,c] of [[1.38,.233,.65,iron],[1.68,.223,.43,top],[(len+1.29)/2,.144,len-1.42,steel],[2.28,.173,1.06,silver],[2.96,.183,.105,dark],[3.02,.16,.041,brass],[len-.26,.163,.36,top],[len-.095,.188,.129,iron],[len-.024,.177,.045,silver],[len,.135,.014,0x080808]]){
    gun.cyl(x,0,d,rad,l,c,14,rad,2)
   }
   for(let i=0;i<3;i++)gun.cyl(x,0,1.51+i*.12,.237,.043,black,12,.237,2)
  }
  for(let j=0;j<16;j++)bolt(base,cos(j*PI/8)*1.31,.57,sin(j*PI/8)*1.31)
 }else if(type===0){
  base.skin(1).plate(0,.62,-.13,.91,.53,.9,steel,.13,.86)
  base.skin(0).box(0,.88,-.17,.54,.12,.53,dark)
  base.box(0,.89,.108,.41,.068,.04,ice)
  gun.cyl(0,0,.41,.206,.49,dark,10,.206,2)
  for(let i=0;i<4;i++)gun.cyl(.093*sin(i*1.57),.093*cos(i*1.57),1,.064,1.09,top,6,.064,2)
  for(let f of [.8,1.32])gun.cyl(0,0,f,.188,.107,brass,8,.188,2)
 }else if(type===2){
  base.skin(1).plate(0,.67,0,1.28,.65,.91,dark,.156,.84)
  base.skin(0)
  if(id===5){
   base.plate(0,1.02,-.26,1.11,.59,.65,top,.09,.69,.041)
   base.box(0,1.326,-.24,.794,.065,.411,brass)
   base.box(0,1.072,.048,.602,.148,.086,black).box(0,1.092,.094,.468,.061,.025,ice)
   for(let s of side)base.rod([s*.415,1.09,-.46],[s*.521,1.52,-.73],.049,silver)
  }else{
   base.box(0,1.14,-.27,.1,.79,.1,iron)
   for(let i=-3;i<=3;i++)base.box(i*.143,1.51,-.24,.037,.5,.045,steel)
   for(let i=-2;i<=2;i++)base.box(0,1.51+i*.12,-.23,1,.026,.026,brass)
  }
  for(let s of side){
   gun.box(s*.43,0,.24,.31,.36,1.04,steel)
   gun.cyl(s*.43,0,1.2,.085,1.33,silver,7,.085,2)
   gun.cyl(s*.43,0,1.11,.126,.31,iron,8,.126,2)
  }
 }else{
  base.plate(0,.58,0,1.48,.51,1.27,dark)
  gun.skin(1).plate(0,0,0,1.82,.81,2.21,steel,.09,.91,.05)
  gun.skin(0); for(let k=-1;k<=1;k++){
   gun.cyl(k*.508,0,1.06,.231,.22,black,9,.231,2)
   gun.cyl(k*.508,0,1.28,.163,.33,red,9,.024,2)
  }
 }
 return [base.geo(),gun.geo()]
}
// Telescoping doors below the side galleries close over the stowed
// legs while the jacks carry the hull. The nested bands share four draws.
function bayDoors(body,mat){
 const bands=[0,1,2,3].map(i=>{
  const b=new B(),x=8.716-i*.159,end=8.449-.147*i
  for(const s of side)for(const z of [-6.24,-2.08,2.08,6.24]){
   const outer=Math.abs(z)>6
   b.skin(1).plate(s*x,0,z+(outer?Math.sign(z)*(end-8.01)/2:0),.138,.86,3.54+(outer?end-8.01:0),i%2?iron:steel,.054,.99,.02)
   if(outer){
    const f=Math.sign(z)
    b.plate(s*(x+5.33)/2,0,f*end,x-5.33,.86,.132,i%2?iron:steel,.046,.99,.018)
    b.skin(0).box(s*(x+5.33)/2,-.33,f*(end+.064),x-5.54,.12,.038,black)
    for(let n=0;n<3;n++)b.box(s*(x-.35-.17*n),0,f*(end+.073),.091,.52,.034,n===1?dark:brass)
    b.box(s*6.37,-.33,f*(end+.085),.75,.047,.021,i===3?amber:brass)
   }
   b.skin(0).box(s*(x+.066),-.333,z,.039,.127,3.19,dark)
   for(const u of side){
    b.box(s*(x+.065),.012,z+u*1.376,.051,.618,.209,dark)
    b.box(s*(x+.094),.012,z+u*1.376,.024,.193,.094,brass)
    b.box(s*(x+.087),-.332,z+u*.927,.028,.052,.517,i===3?amber:brass)
   }
   if(i===3)b.box(s*x,-.39,z,.17,.11,3.388,black)
  }
  const m=b.mesh(body,mat);m.name='Bay door '+i;m.visible=false
  return m
 })
 return (pose,conversion)=>{
  const progress=conversion&&(conversion.to===2||conversion.from===2)?smooth(pose.fold,.65,.96):0
  for(let i=0;i<bands.length;i++){
   const m=bands[i]
   m.visible=progress>.001
   if(m.visible){
    m.scale.y=progress
    m.position.y=2.106-progress*(.43+i*Math.min(.81,(pose.ride+pose.lift+1.124)/3))
   }
  }
 }
}
function changeGear(root,body,mat,initial){
 const lifters=new B(),shoes=new B(),collars=new B()
 // The conversion supports occupy the gaps between consecutive hips.
 for(const s of side)for(const z of [-4.16,0,4.16]){
  const x=s*6.92
  collars.plate(s*6.182,1.19,z,2.38,.486,1.003,iron,.174,.968)
  collars.cyl(x,.991,z,.388,.63,dark,12)
  collars.cyl(x,.766,z,.409,.107,brass,12)
  lifters.cyl(x,.5,z,.215,1,silver,10)
  lifters.cyl(x,.8,z,.273,.4,iron,10)
  lifters.cyl(x,.615,z,.291,.045,brass,10)
  shoes.plate(x,.143,z,1.12,.286,1.34,dark,.24,.84)
  shoes.plate(x,.314,z,.94,.18,1.07,brass,.162,.75)
  shoes.cyl(x,.474,z,.254,.251,iron,10)
  shoes.cyl(x,.551,z,.265,.059,silver,10)
 }
 const rams=lifters.mesh(root,mat),feet=shoes.mesh(root,mat),housings=collars.mesh(body,mat)
 const doors=bayDoors(body,mat)
 const create=i=>i===2?walkerModel(root,mat):suspension(body,mat,i)
 let legs=create(initial),active=initial
 const change=i=>{
  if(i===active)return
  legs.remove();legs=create(i);active=i
 }
 return {change,get walker(){return active===2?legs:null},step(sim){
  const pose=drivePose(sim)
  change(pose.active)
  doors(pose,sim.conversion)
  const {lift,fold,brace,ride,roll,pitch}=pose
  root.position.y=lift+(active===2?0:sin(sim.distance*3)*.02)
  body.position.set(pose.x,ride,0)
  body.rotation.set(pitch,0,roll,'XYZ')
  if(active===2)legs.update(sim,pose)
  else legs.update(sim.distance,fold)
  rams.visible=feet.visible=housings.visible=brace>.01
  const gap=ride+root.position.y+.93
  feet.position.y=(gap-.46)*(1-brace)-root.position.y+.008
  rams.position.y=feet.position.y+.369
  rams.scale.y=Math.max(.16,ride+1.02-rams.position.y)
 }}
}
// Paired iris plates and a geared carrier are shared across all moving sockets.
function doors(root,mat){
 const cover=new B(),annulus=new B()
 cover.skin(1).plate(0,.132,0,.958,.22,1.937,steel,.134,.96,.027).skin(0)
 for(let j=-2;j<=2;j++){
  cover.box(.371,.251,.302*j,.132,.034,.195,j%2?brass:black)
  cover.box(-.38,.242,.302*j,.061,.063,.17,iron)
 }
 cover.box(0,.248,0,.64,.036,.108,amber)
 annulus.cyl(0,.053,0,1.073,.107,black,20)
 annulus.cyl(0,.113,0,1.023,.085,brass,20)
 annulus.cyl(0,.166,0,.898,.041,iron,20)
 for(let j=0;j<12;j++){
  const a=j*PI/6
  annulus.box(.94*sin(a),.18,.94*cos(a),.132,.089,.111,j%2?dark:amber,a)
 }
 const layer=(b,n)=>{
  const o=new T.InstancedMesh(b.geo(),mat,n*hardpoints.length)
  o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;root.add(o)
  return o
 }
 return [layer(cover,2),layer(annulus,1)]
}
function batteriesOnDeck(root,mat){
 const pools=batteries.map((q,id)=>{
  let n=hardpoints.filter((g,j)=>socketSet(j).includes(id)).length
  return turretGeometry(id).map((geo,i)=>{
   const m=new T.InstancedMesh(geo,mat,id===4&&i===1?n*2:n)
   m.receiveShadow=m.castShadow=true;m.frustumCulled=false
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(m)
   return m
  })
 })
 const ob=new T.Object3D(),barrel=new T.Object3D(),[lids,collar]=doors(root,mat)
 // Painted service collars acquire a bronze, silver or gold rim as a
 // family gains experience. These are cosmetic instances, never extra guns.
 const stripe=new B()
 stripe.cyl(0,.075,0,1.008,.058,silver,20)
 for(let i=0;i<12;i++){
  const a=PI*i/6
  stripe.box(.98*sin(a),.111,.98*cos(a),.17,.029,.109,i%2?amber:black,a)
 }
 const badges=new T.InstancedMesh(stripe.geo(),mat,hardpoints.length)
 badges.name='Service stripes';badges.frustumCulled=false;root.add(badges)
 const metals=[null,new T.Color(1.13,.53,.27),new T.Color(.89,1.41,1.82),new T.Color(2.26,1.37,.37)]
 const layers=[...pools.flat(),lids,collar,badges]
 const darkened=new T.Color(.26,.177,.129),neutral=new T.Color(1,1,1)
 function finish(m,g,matrix){
  m.setColorAt(m.count,g.disabled?darkened:neutral)
  m.setMatrixAt(m.count++,matrix)
 }
 return sim=>{
  for(const m of layers)m.count=0
  for(const g of sim.guns){
   if(!g.built)continue
   const lift=assemblyTime-g.deploy
   if(g.deploy&&lift<.72)continue
   const pos=hardpoints[g.id],swap=g.swap,pose=swap?padPose(swap.t):g.deploy?padPose(1.42+lift-.72):null
   const old=swap&&!pose.next
   const type=old?swap.from:g.type, q=batteries[type],[body,gun]=pools[type]
   const scale=socketScale(g.id,type)
   let yaw=old?swap.angle:g.yaw,pitch=old?swap.tilt:g.pitch,drop=0,curl=0
   const radius=[.57,1.51,.73,.84,1.01,.566,.97,.862,.598][pos.type]
   const quality=mastery(sim.state,type)
   if(!pose&&quality){
    ob.position.set(pos.x,pos.y,pos.z);ob.rotation.set(0,yaw,0)
    ob.scale.setScalar(radius);ob.updateMatrix()
    badges.setColorAt(badges.count,metals[quality])
    badges.setMatrixAt(badges.count++,ob.matrix)
   }
   if(pose){
    const {fold,covers,jolt}=pose
    curl=pose.curl
    ob.scale.setScalar(radius)
    ob.position.set(pos.x,pos.y-.07*radius,pos.z)
    ob.rotation.set(0,pos.home+curl*2.7,0);ob.updateMatrix()
    collar.setMatrixAt(collar.count++,ob.matrix)
    if(covers>.002)for(let s of side){
     const x=radius*s*(1.46-.971*covers)
     ob.position.set(pos.x+x*cos(pos.home),pos.y+(.21-.34*(1-covers))*radius,pos.z-x*sin(pos.home))
     ob.rotation.set(0,pos.home+(s===1?0:PI),-1.42*(1-covers));ob.updateMatrix()
     lids.setMatrixAt(lids.count++,ob.matrix)
    }
    const a=pos.home-yaw
    yaw+=Math.atan2(sin(a),cos(a))*curl+fold*PI*.52
    pitch+=(-.021-pitch)*curl
    drop=(fold*(type===8?2.16:1.99)-.143*sin(curl*PI)+jolt*.117)*scale
    if(fold>.955)continue
   }
   const travel=pose?0:slideBack(g),weight=type===1?travel:0
   ob.position.set(pos.x,pos.y-drop-.084*weight,pos.z);ob.rotation.set(-.04*weight,yaw,0,'YXZ')
   ob.scale.setScalar(scale);ob.updateMatrix()
   finish(body,g,ob.matrix)
   const secondary=type===4
   barrel.rotation.set(-pitch,0,type===0?(g.volley-g.kick/q.recoil)*PI*.5:type===8?g.spin:0)
   // Barrel slides as a rigid unit. Its nested sleeve takes up the last travel.
   const collapse=1-curl*(type===1||secondary?.63:.45)
   barrel.scale.set(1,1,collapse)
   for(let j=0;j<(secondary?2:1);j++){
    const recoil=secondary&&j===g.volley%2?0:travel
    barrel.position.set(secondary?side[j]*q.spread:0,q.height-sin(pitch)*recoil,-cos(pitch)*recoil)
    barrel.updateMatrix();barrel.matrix.premultiply(ob.matrix)
    finish(gun,g,barrel.matrix)
   }
  }
  for(const m of layers){m.visible=m.count>0;if(m.visible){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
 }
}
export function fortress(scene,mat,kind){
 const root=group(scene),body=group(root)
 body.name='Suspended city'
 hull(body,mat)
 const sections=stages.map(()=>new B())
 const dish=bridge(body,mat),city=citadel(body,mat,sections)
 const decks=galleries(body,mat,sections)
 const gear=changeGear(root,body,mat,kind),guns=batteriesOnDeck(body,mat)
 const bay=repairCraft(body,mat)
 return {root,body,bay,get walker(){return gear.walker},change:gear.change,step(sim){
  gear.step(sim);dish.rotation.y=sim.t*1.81
  city(sim.t);decks(sim);guns(sim);bay.step(sim)
 }}
}
