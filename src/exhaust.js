import {vec,clamp,sin,cos} from './mesh.js'
import {Trails} from './tracers.js'

// Game seconds, initial radius, expansion, density, light tint, temperature.
// A short pressure trace on a shell and the longer rolling exhaust behind a
// guided round use the same path history, independent of render frequency.
const vapour={
 cold:[1.82,.151,.65,.56,[.616,.861,1],.17],
 motor:[1.83,.278,1.17,.71,[.94,.828,.703],.21],
 red:[1.09,.164,.8,.55,[.71,.643,.608],.22],
 heavy:[.86,.159,.64,.422,[.735,.62,.528],.145],
 medium:[.34,.073,.19,.205,[.95,.78,.49],.04],
 heat:[.66,.225,.64,.47,[.382,.308,.32],.31],
 ice:[.53,.14,.423,.389,[.595,.839,.952],.17],
 spray:[.56,.161,.64,.62,[.89,.978,1],.13]
}
const enemyStyles={rocket:'red',surf:'spray',needle:'spray',meteor:'heat',crucible:'heat',fire:'heat',
 magma:'heat',caldera:'heat',cinder:'heat',floe:'ice',rime:'ice',glacier:'ice',cascade:'ice',stardust:'ice'}
function group(b){
 if(b.attack)return enemyStyles[b.attack.form]
 return b.type===7?'cold':b.type===3?'motor':b.type===1?'heavy':b.type===4?'medium':null
}
const capacity=112,nodes=70
function mark(node,p,distance,time,travel){
 node.x=p.x;node.y=p.y;node.z=p.z+distance;node.time=time;node.travel=travel
}
export class Exhaust{
 constructor(scene,capacity){
  this.strips=new Trails(scene,true,capacity)
  this.paths=new Map();this.pool=[]
  this.a=vec();this.b=vec()
 }
 clear(){
  for(const path of this.paths.values())this.pool.push(path)
  this.paths.clear();this.plan=null
  this.strips.g.setDrawRange(0,0)
 }
 sample(b,sim,detail,final=false){
  const key=group(b)
  if(!key)return
  if(!Number.isFinite(b.age))return
  const t=sim.t,z=sim.distance
  let path=this.paths.get(b)
  if(!path){
   if(this.paths.size>=capacity)return
   path=this.pool.pop()||{dots:Array.from({length:nodes},()=>({})),tip:{},heading:vec()}
   path.key=key;path.style=vapour[key];path.index=0;path.size=1
   path.phase=b.phase??(b.mount||0)*13.41+(b.round||0)*.62
   path.mult=b.child?.63:b.origin===4?1.32:1
   path.heading.set(0,0,0)
   mark(path.dots[0],b.start,z,t-b.age,0)
   mark(path.tip,b.start,z,t-b.age,0)
   this.paths.set(b,path)
  }
  const last=path.dots[path.index]
  const x=b.p.x-last.x,y=b.p.y-last.y,d=b.p.z+z-last.z
  const distance=Math.sqrt(x*x+y*y+d*d)
  if(b.type===3||b.type===7){
   // Previous positions are from a different scrolling origin.
   const {tip,heading}=path
   if(t>tip.time)heading.set(b.p.x-tip.x,b.p.y-tip.y,b.p.z+z-tip.z).normalize()
  }
  mark(path.tip,b.p,z,t,last.travel+distance)
  if(distance<.001||!final&&t-last.time<(detail===2?.059:.028))return
  path.index=(path.index+1)%nodes
  path.size=Math.min(nodes,path.size+1)
  mark(path.dots[path.index],b.p,z,t,last.travel+distance)
 }
 step(sim,detail){
  if(sim.plan!==this.plan){this.clear();this.plan=sim.plan}
  for(const [b,path] of this.paths){
   if(sim.t-path.tip.time>path.style[0]){
    this.pool.push(path);this.paths.delete(b)
   }
  }
  for(const b of sim.shots)this.sample(b,sim,detail)
 }
 point(v,p,z,age,phase,lift){
  const wind=age*age
  return v.set(p.x+wind*(.92+.19*sin(p.travel*.65+phase)),
   p.y+age*lift+wind*(.29+.23*cos(p.travel*.81+phase)),p.z-z-wind*.16)
 }
 draw(host,sim,camera,light,mode){
  const tr=this.strips
  tr.begin(camera,light,host.pixels,mode)
  const t=sim.t,z=sim.distance,detail=host.detail
  for(const path of this.paths.values()){
   const [life,initial,grow,opacity,c,lift]=path.style
   const {phase,mult,tip,key}=path
   const motor=key==='cold'||key==='motor'||key==='red',spray=key==='spray'
   const duration=life*(mode===0?.73:1)
   const alpha=opacity*(mode===0?.76:mode===2?1.09:1)
   let a=clamp((t-tip.time)/duration)
   if(a>=1)continue
   let start=tip,linked=false
   this.point(this.a,tip,z,a,phase,lift)
   for(let j=0;j<path.size;j++){
    const p=path.dots[(path.index+nodes-j)%nodes]
    if(start.time-p.time<.00001)continue
    const age=clamp((t-p.time)/duration)
    this.point(this.b,p,z,age,phase,lift)
    const w=mult*(initial+grow*a**.67),w2=mult*(initial+grow*age**.67)
    const shade=alpha*(1-a)**1.39,shade2=alpha*(1-age)**1.39
    linked=tr.join(this.a,this.b,w,c,shade,0,a,age,start.travel+phase,linked,w2,shade2,p.travel+phase)||linked
    // Fine drifting wisps break up the edges of the connected strip.
    if((motor||spray||key==='heat'||key==='heavy')&&age<.98&&age>.08&&
      (path.index+nodes-j)%(detail===2?4:2)===0&&this.b.distanceToSquared(camera.position)<39000){
     const u=p.travel*.61+phase,r=w2*(1.85+.43*sin(u))
     const l=.34+.66*light,swirl=w2*.36
     const {x,y,z}=this.b
     host.puff.add(x+swirl*cos(u),y+swirl*sin(u),z,r,r,u+age,1,c[0]*l,c[1]*l,c[2]*l,.57*shade2)
    }
    start=p;a=age;this.a.copy(this.b)
    if(age>=1)break
   }
  }
  tr.end()
 }
}
