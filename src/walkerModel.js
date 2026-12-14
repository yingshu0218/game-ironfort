import * as T from 'three'
import {Batch as B,PI,TAU,sin,cos,vec,group} from './mesh.js'
import {stations,upper,lower,jointState,solveLeg} from './walk.js'

const black=0x171c22,dark=0x303940,iron=0x414c56,steel=0x596573,edge=0x8e99a4
const brass=0xc18a44,nickel=0xc7c8c0,rust=0x853825,lamp=[3.5,1.24,.14]
const both=[-1,1]
function trunnion(b,x,r,w){
 b.cyl(x,0,0,r,w,black,16,r,2)
 for(const s of both){
  const z=s*w/2
  b.cyl(x,0,z,r*.95,.082,iron,16,r*.95,2)
   .cyl(x,0,z+s*.063,r*.74,.053,brass,16,r*.74,2)
   .cyl(x,0,z+s*.104,r*.54,.044,black,12,r*.54,2)
   .cyl(x,0,z+s*.137,r*.36,.048,nickel,8,r*.36,2)
  for(let i=0;i<8;i++){
   const a=TAU*i/8
   b.cyl(x+r*.815*cos(a),r*.815*sin(a),z+s*.056,r*.077,.046,edge,6,r*.077,2)
  }
 }
}
function socket(){
 const b=new B()
 b.skin(1).plate(-.89,0,0,1.84,.566,1.43,iron,.192,.93)
 b.skin(0).box(-.84,-.278,0,1.55,.105,1.21,dark)
 for(const s of both){
  b.box(-.94,-.108,s*.693,.88,.093,.055,brass)
  b.rod([-1.38,-.16,.759*s],[-.17,-.23,.42*s],.12,steel,8)
 }
 b.cyl(-.041,0,0,.62,.56,black,16).cyl(-.041,.19,0,.63,.089,brass,16)
 trunnion(b,0,.353,1.12)
 return b
}
function thigh(){
 const b=new B()
 b.box(upper*.5,0,0,upper,.386,.682,black)
 b.skin(1).plate(.992,.043,0,1.63,.536,1.022,steel,.188,.89,.059)
 b.plate(1.991,.023,0,.824,.432,.875,iron,.109,.94,.037)
 b.skin(0).box(1.39,.293,0,.38,.07,.718,dark)
 for(let j=0;j<4;j++)b.box(1.28+j*.077,.344,0,.035,.038,.638,edge)
 for(const s of both){
  b.box(.773,.015,s*.501,.484,.194,.06,dark)
  b.box(.773,.053,s*.537,.391,.038,.03,lamp)
  for(let n=0;n<3;n++)b.box(1.64+n*.147,.062,s*.456,.078,.273,.069,n===1?black:brass)
  b.rod([.16,-.19,s*.31],[2.45,-.168,s*.31],.083,brass,8)
  b.rod([.21,-.19,s*.31],[1.273,-.175,s*.31],.121,dark,8)
  b.cyl(1.391,0,s*.508,.135,.186,brass,10,.135,2)
 }
 return b
}
function joint(){
 const b=new B()
 trunnion(b,0,.407,1.066)
 b.skin(1).plate(.224,.055,0,.626,.538,.971,steel,.12,.87,.047)
 b.skin(0).box(.538,.019,0,.064,.187,.624,dark)
 for(const s of both)b.box(.574,.045,s*.147,.031,.062,.191,lamp)
 return b
}
function shin(){
 const b=new B()
 // X follows the link. The outer armored face is on its positive Y side.
 b.cyl(.834,0,0,.326,1.64,dark,10,.194,0)
 b.skin(1).plate(.743,.172,0,1.216,.384,.878,steel,.164,.77,.048)
 b.skin(0).box(.54,.375,0,.227,.072,.745,iron)
 for(let i=-1;i<=1;i++)b.box(.56,.42,.197*i,.062,.044,.138,i===0?lamp:brass)
 b.box(.918,.349,0,.196,.057,.669,rust)
 for(const s of both){
  b.cyl(.803,-.081,s*.324,.096,1.316,nickel,10,.096,0)
  b.cyl(.578,-.081,s*.324,.143,.766,dark,10,.143,0)
  b.cyl(.916,-.081,s*.324,.149,.124,brass,10,.149,0)
  b.cyl(1.173,0,s*.442,.16,.264,iron,10,.16,2)
 }
 b.cyl(lower-.32,0,0,.249,.132,brass,10,.249,0)
 return b
}
function shoe(){
 const b=new B()
 for(let i=-3;i<=3;i++)b.box(0,.044,i*.279,1.56-.058*Math.abs(i),.088,.212,black)
 b.plate(0,.143,0,1.634,.194,2.035,dark,.274,.945,.032)
 b.skin(1).plate(0,.264,0,1.479,.174,1.89,steel,.244,.77,.04)
 b.skin(0).plate(0,.32,0,1.027,.158,1.145,iron,.196,.85,.042)
 b.cyl(0,.391,0,.469,.146,black,12,.418).cyl(0,.446,0,.407,.072,brass,12)
 for(const s of both){
  b.box(.74*s,.186,0,.116,.158,.592,iron)
  b.box(.804*s,.216,0,.034,.048,.369,lamp)
  for(const z of both){
   b.plate(.568*s,.215,z*.649,.44,.227,.522,iron,.075,.68,.032)
   b.cyl(.58*s,.335,.656*z,.067,.067,brass,8)
  }
  for(let j=-1;j<2;j++){
   b.plate(j*.364,.216,s*.893,.328,.158,.258,j===0?dark:brass,.05,.79,.025)
  }
 }
 return b
}

// Shared meshes keep the entire eight-leg mechanism to ten draw calls.
export function walkerModel(parent,mat){
 const root=group(parent),parts=[]
 root.name='Walking undercarriage'
 function batch(name,b,n=8){
  const m=new T.InstancedMesh(b.geo(),mat,n)
  m.name=name;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=true
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(m);parts.push(m)
  return m
 }
 const hubs=batch('Socket',socket()),beams=batch('Thigh',thigh()),knees=batch('Knee',joint()),shanks=batch('Shin',shin())
 const b=new B();trunnion(b,0,.222,.826)
 const ankles=batch('Ankle',b),pads=batch('Sole',shoe())
 const damper=batch('Ankle spring',new B().cyl(0,.5,0,.273,1,nickel,12))
 const sleeve=new B().cyl(.33,0,0,.108,.66,dark,10,.108,0)
 sleeve.cyl(.047,0,0,.133,.107,brass,10,.133,0).cyl(.617,0,0,.134,.101,brass,10,.134,0)
 sleeve.cyl(.28,0,0,.114,.32,iron,10,.114,0)
 const cylinders=batch('Cylinder sleeve',sleeve,16)
 const rams=batch('Chrome piston',new B().cyl(.5,0,0,.068,1,nickel,10,.068,0),16)
 const clevis=new B().cyl(0,0,0,.112,.156,iron,10,.112,2).cyl(0,0,0,.062,.189,brass,8,.062,2)
 const pins=batch('Cylinder pin',clevis,32)
 const m=new T.Object3D(),a=vec(),c=vec(),normal=vec(),base=vec()
 const states=stations.map(()=>jointState())
 function place(mesh,i,p,yaw,angle=0,length=1){
  m.position.copy(p);m.rotation.set(0,yaw,angle,'YZX')
  m.scale.set(length,1,1);m.updateMatrix();mesh.setMatrixAt(i,m.matrix)
 }
 function bar(mesh,i,p,q,rest,limit=false){
  const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z
  const factor=Math.hypot(dx,dy,dz)/rest
  place(mesh,i,p,Math.atan2(-dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),limit?Math.min(factor,1):factor)
 }
 return {root,states,update(sim,pose){
  root.visible=pose.fold<.999
  root.position.y=-pose.lift
  if(!root.visible)return
  for(const leg of stations){
   const i=leg.id
   const {hip,knee,ankle,shoe,pitch,roll}=solveLeg(sim,pose,leg,states[i])
   const yaw=Math.atan2(hip.z-knee.z,knee.x-hip.x)
   place(hubs,i,hip,leg.side<0?PI:0)
   bar(beams,i,hip,knee,upper)
   place(knees,i,knee,yaw)
   // Signed extension keeps the outer plate facing out as the lower
   // link folds back underneath the knee. A fresh yaw would flip 180°.
   const run=(ankle.x-knee.x)*cos(yaw)-(ankle.z-knee.z)*sin(yaw)
   place(shanks,i,knee,yaw,Math.atan2(ankle.y-knee.y,run),knee.distanceTo(ankle)/lower)
   place(ankles,i,ankle,yaw)
   m.position.copy(shoe);m.rotation.set(pitch,0,roll,'XYZ');m.scale.setScalar(1)
   m.updateMatrix();pads.setMatrixAt(i,m.matrix)
   m.position.lerp(ankle,.48)
   m.scale.y=ankle.distanceTo(shoe)*.52
   m.updateMatrix();damper.setMatrixAt(i,m.matrix)
   normal.set(sin(yaw),0,cos(yaw))
   for(let j=0;j<2;j++){
    const slot=i*2+j,z=(j-.5)*1.23
    a.lerpVectors(hip,knee,.531).addScaledVector(normal,z)
    c.lerpVectors(knee,ankle,.672).addScaledVector(normal,z)
    const start=Math.min(.57,.74*a.distanceTo(c))
    base.copy(a).lerp(c,start/Math.max(.001,a.distanceTo(c)))
    bar(cylinders,slot,a,c,.89,true)
    bar(rams,slot,base,c,1)
    place(pins,slot*2,a,yaw);place(pins,slot*2+1,c,yaw)
   }
  }
  for(const mesh of parts)mesh.instanceMatrix.needsUpdate=true
 },remove(){
  for(const part of parts){part.geometry.dispose();part.dispose()}
  root.removeFromParent()
 }}
}
