import {vec,TAU,sin,cos} from './mesh.js'
import {liveBand,isGiant} from './airspace.js'

export function contactColor(e){
 if(!e.air)return e.kind===4?'#ffc64a':e.water?'#7ecfff':'#ff583e'
 const band=liveBand(e)
 return band==='高空'?'#fcfcff':band==='中空'?'#ffd080':'#7bffb4'
}

const point=vec()
// Project both the ground ring and each contact with the scene camera.
// Height lines stay anchored to the ground as the player drags the view.
export function drawOverview(c,camera,w,h,enemies,yaw,shots=[]){
 const toScreen=(x,y,z)=>{
  point.set(x,y,z).project(camera)
  point.x=(1+point.x)*w*.5
  point.y=(1-point.y)*h*.5
  return point
 }
 c.save()
 c.lineJoin='round'
 c.font='600 11px sans-serif'
 c.textAlign='center';c.textBaseline='middle'
 for(const radius of [50,100,150,200]){
  c.beginPath()
  for(let i=0;i<=96;i++){
   const a=TAU*i/96,p=toScreen(radius*sin(a),0,radius*cos(a))
   if(i)c.lineTo(p.x,p.y)
   else c.moveTo(p.x,p.y)
  }
  c.lineWidth=2.2;c.strokeStyle='#04121e63';c.stroke()
  c.lineWidth=.85;c.strokeStyle='#e3faffad';c.stroke()
  const a=yaw+1.86,{x,y}=toScreen(radius*sin(a),0,radius*cos(a))
  c.fillStyle='#061521d4';c.fillRect(x-21,y-8,42,16)
  c.fillStyle='#d3f4ff';c.fillText(radius+' 格',x,y)
 }
 // Mark the actual road axis, independent of which way the player orbits.
 for(const side of [1,-1]){
  const {x,y}=toScreen(0,0,side*46)
  const tint=side>0?'#ffd689':'#91ebee'
  const {x:ox,y:oy}=toScreen(0,0,side*12)
  c.beginPath();c.moveTo(ox,oy);c.lineTo(x,y)
  c.lineWidth=1.44;c.strokeStyle=tint;c.stroke()
  c.fillStyle='#061521ef';c.fillRect(x-18,y-9,36,18)
  c.fillStyle=tint;c.fillText(side>0?'正面':'后方',x,y)
 }
 // The projected discs are the actual footprints of the individual
 // shells. They stay fixed on the map when their targets move away.
 for(const b of shots){
  if(!b.radius||b.k!==1&&b.k!==4||b.life-b.age>1)continue
  const p=b.end,ours=b.k===1
  const {x,y,z}=toScreen(p.x,p.y,p.z)
  if(Math.abs(z)>1||x<-20||y<-20||x>w+20||y>h+20)continue
  c.beginPath()
  for(let i=0;i<24;i++){
   const a=TAU*i/24,pos=toScreen(p.x+sin(a)*b.radius,p.y,p.z+cos(a)*b.radius)
   if(!i)c.moveTo(pos.x,pos.y)
   else c.lineTo(pos.x,pos.y)
  }
  c.closePath()
  c.fillStyle=ours?'#ffd47736':'#ff533923';c.fill()
  c.strokeStyle=ours?'#ffd889f2':'#ff604bbf';c.lineWidth=1.15;c.stroke()
 }
 for(const e of enemies){
  if(e.hp<=0)continue
  const p=e.p,{x,y,z}=toScreen(p.x,p.y,p.z)
  if(Math.abs(z)>1||x<-10||y<-10||x>w+10||y>h+10)continue
  const color=contactColor(e)
  if(e.air){
   const f=toScreen(p.x,0,p.z)
   c.strokeStyle='#0923338e';c.lineWidth=1.6
   c.beginPath();c.moveTo(f.x,f.y);c.lineTo(x,y);c.stroke()
   c.strokeStyle=color+'a0';c.lineWidth=.7;c.stroke()
   c.fillStyle=color;c.fillRect(f.x-1,f.y-1,2,2)
  }
  const r=isGiant(e.kind)?7.4:e.kind===4?5:e.air?4.7:e.water?3.5:2.7
  c.beginPath()
  if(e.air||e.water){
   const f=toScreen(p.x+sin(e.turn),p.y,p.z+cos(e.turn))
   const a=Math.atan2(f.y-y,f.x-x),dx=r*cos(a),dy=r*sin(a)
   c.moveTo(x+dx*1.35,y+dy*1.35)
   c.lineTo(x-dx-dy*.91,y-dy+dx*.91)
   c.lineTo(x-dx*.46,y-dy*.46)
   c.lineTo(x-dx+dy*.91,y-dy-dx*.91)
   c.closePath()
  }else c.arc(x,y,r,0,TAU)
  c.lineWidth=2;c.strokeStyle='#09121ee6';c.stroke()
  c.fillStyle=color;c.fill()
  if(e.raid!=null){
   c.lineWidth=1.25;c.strokeStyle='#ffcb59'
   c.beginPath();c.arc(x,y,r+3.1,0,TAU);c.stroke()
  }
 }
 c.restore()
}
