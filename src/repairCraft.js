import * as T from 'three'
import {Batch as B,PI,sin,cos,vec,clamp} from './mesh.js'
import {smooth} from './motion.js'
import {hardpoints} from './batteries.js'
import {hangarLevels} from './service.js'
const capacity=hangarLevels.length
const night=0x202c32,slate=0x434d52,alloy=0x879291,pale=0xd6ded3,
 yellow=0xf5a122,glass=0x18272b,red=[3.4,.15,.036],mint=[.16,3.8,2.1],white=[3.4,4.6,3.7]
const sides=[-1,1]
function airframe(){
 const b=new B(1.48)
 b.plate(0,.01,0,.62,.31,.89,night,.12,.87,.04)
 b.plate(0,.153,-.03,.58,.21,.78,pale,.101,.8,.046)
 b.plate(0,.239,-.031,.305,.08,.28,night,.022)
 b.box(0,.282,0,.064,.012,.216,mint)
 b.box(0,.282,0,.211,.012,.063,mint)
 b.box(0,.02,.427,.43,.127,.072,glass)
 b.cyl(0,.02,.483,.088,.096,slate,12,.079,2)
 b.cyl(0,.02,.533,.057,.024,mint,12,.05,2)
 b.box(0,.049,-.434,.278,.094,.069,slate)
 b.box(0,.056,-.473,.177,.024,.01,red)
 for(const x of sides){
  b.plate(.294*x,.026,-.003,.16,.17,.48,yellow,.034)
  for(let j=0;j<4;j++)b.box(.371*x,.07,j*.083-.145,.024,.058,.043,night)
  b.box(x*.176,.01,.467,.039,.037,.026,white)
  for(const z of sides){
   const u=x*.586,v=z*.404
   b.rod([x*.19,.01,.206*z],[u,.02,v],.082,night)
   b.rod([x*.243,.06,.212*z],[u,.068,v],.047,alloy)
   b.cyl(u,0,v,.291,.122,slate,16,.339)
   b.cyl(u,.082,v,.342,.047,yellow,16,.329)
   b.cyl(u,.104,v,.287,.025,glass,16)
   b.cyl(u,.144,v,.074,.073,pale,10,.041)
   b.cyl(u,-.108,v,.171,.108,night,12,.238)
   b.cyl(u,-.162,v,.135,.022,mint,12)
   b.box(u+x*.323,.079,v,.052,.041,.098,z===1?white:red)
  }
  b.rod([x*.2,-.08,.044],[x*.25,-.301,.21],.045,alloy)
  b.rod([x*.25,-.302,.21],[x*.147,-.37,.35],.045,yellow)
  b.cyl(x*.147,-.369,.35,.044,.091,mint,8)
 }
 return b
}
export function serviceView(look,sim,aspect,elevation){
 const d=sim.bay.drones[look.drone]||sim.bay.drones[0]
 const {x,y,z}=d.pos
 const a=sim.guns[d.id],lock=a?smooth(d.time/d.travel,.67,1):0
 const cx=x+(a?(a.x-x)*.47*lock:0),cz=z+(a?(a.z-z)*.47*lock:0)
 const focus=y+elevation*1.38-.71+(a?(a.y-y)*.26*lock:0)
 const dir=Math.atan2(cx,cz)
 // Rotate around the hull on the short arc; keep the same craft in frame.
 const dt=clamp(sim.t-(look.stamp??sim.t),0,.1)
 look.stamp=sim.t
 look.heading??=dir
 look.heading+=Math.atan2(sin(dir-look.heading),cos(dir-look.heading))*Math.min(1,dt*6.4)
 return {cx,cz,eye:focus+.72,focus,distance:11.42*clamp(look.zoom,.53,5)*Math.max(1,.70/aspect),
  yaw:look.heading+look.yaw,elev:look.elev,fov:clamp(43/aspect,42,71)}
}
export function repairCraft(root,mat){
 const layers=[]
 function layer(name,model,capacity){
  const obj=new T.InstancedMesh(model.geo(),mat,capacity)
  obj.name=name;obj.frustumCulled=false;obj.count=0;obj.visible=false
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage);layers.push(obj);root.add(obj)
  return obj
 }
 const shell=layer('Repair skiff',airframe(),capacity);shell.castShadow=true;shell.receiveShadow=true
 const blade=new B()
 for(let n=0;n<3;n++)blade.box(0,0,0,.534,.016,.028,alloy,n*PI/3)
 const fans=layer('Duct fans',blade,capacity*4)
 const b=new B().cyl(0,0,0,1,1,mint,7,.55)
 const torch=layer('Welder',b,capacity*2)
 const point=layer('Weld chips',new B().box(0,0,0,1,1,1,white),capacity*10)
 const lamp=layer('Out of service',new B().cyl(0,0,0,.146,.069,red,9,.087),hardpoints.length)
 const ob=new T.Object3D(),part=new T.Object3D(),end=vec(),nozzle=vec(),up=vec(0,1,0),u=vec()
 const add=(m,o)=>{o.updateMatrix();m.setMatrixAt(m.count++,o.matrix)}
 return {layers,step(sim){
  for(const m of layers)m.count=0
  if(!sim.practice&&!sim.repair){
   const {t}=sim
   for(const g of sim.guns)if(g.disabled&&!g.swap){
    part.position.set(g.x,g.y+.38,g.z)
    part.rotation.set(0,0,0);part.scale.setScalar(.85+.3*sin(9*t+g.id));add(lamp,part)
   }
   for(const d of sim.bay.drones){
    const shift=d.index*3.455,a=sim.guns[d.id]
    const yaw=d.heading+.051*sin(t*1.6+shift)
    ob.position.copy(d.pos)
    ob.position.y+=.088*sin(3.1*t+shift)
    ob.rotation.set(d.tilt+.025*sin(3*t+shift),yaw,d.lean+.014*cos(t*4+shift),'YXZ')
    add(shell,ob)
    for(const x of sides)for(const z of sides){
     part.position.set(.586*x,.13,.404*z);part.rotation.set(0,x*z*t*36,0);part.scale.setScalar(1)
     part.updateMatrix();part.matrix.premultiply(ob.matrix)
     fans.setMatrixAt(fans.count++,part.matrix)
    }
    if(!a||!d.work||a.swap)continue
    end.set(a.x+.24*sin(t*5+shift),a.y+.23,a.z+.19*cos(t*6+shift))
    for(const x of sides){
     nozzle.set(x*.147,-.413,.35).applyMatrix4(ob.matrix)
     u.subVectors(end,nozzle)
     const r=.022+.008*sin(63*t+x)
     part.position.lerpVectors(nozzle,end,.5);part.scale.set(r,u.length(),r)
     part.quaternion.setFromUnitVectors(up,u.normalize());add(torch,part)
    }
    for(let n=0;n<10;n++){
     const phase=(t*2.7+n*.732+shift)%1,theta=n*2.4+shift
     const r=phase*(.46+.33*sin(theta*5))
     part.position.copy(end)
     part.position.x+=r*cos(theta);part.position.z+=r*sin(theta)
     part.position.y+=phase*(1.71+sin(theta)*.54-1.82*phase)
     part.rotation.set(theta,4*theta,2*phase)
     part.scale.set(.032,.122,.032).multiplyScalar(1-phase);add(point,part)
    }
   }
  }
  for(const m of layers){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true}
 }}
}
