import {vec,clamp} from './mesh.js'
import {smooth} from './motion.js'

// One amount per target, strictly from health already removed by the sim.
// A brief silence ends a sequence. Keep one stable anchor under rapid fire.
export class DamageReadout{
 constructor(){this.entries=new Map();this.project=vec()}
 clear(){this.entries.clear()}
 note(hit){
  const {p,uid,amount,finish,strength}=hit
  if(!(amount>0))return
  const heavy=strength>.57
  let r=this.entries.get(uid)
  if(!r||r.quiet>.24||r.age>1.17){
   r={uid,p:p.clone(),amount:0,heavy:false,age:0,quiet:0}
   if(this.entries.size>=96)this.entries.delete(this.entries.keys().next().value)
   this.entries.set(uid,r)
  }
  r.p.lerp(p,.68);r.amount+=amount;r.heavy||=heavy;r.finish=finish
  r.quiet=0
 }
 step(dt,move){
  for(const [key,r] of this.entries){
   r.age+=dt;r.quiet+=dt;r.p.z-=move
   if(r.quiet>.81)this.entries.delete(key)
  }
 }
 layout(camera,w,h,mode,reduced=false){
  if(!mode||!this.entries.size)return []
  const labels=[],candidates=[]
  const scale=clamp(w/1090,.86,1.21)
  for(const r of this.entries.values()){
   if(mode===1&&!r.heavy&&!r.finish)continue
   const q=this.project.copy(r.p).project(camera)
   if(Math.abs(q.x)>.94||q.y<-.93||q.y>.86||q.z<0||q.z>1)continue
   const emphasis=r.finish||r.heavy
   const pop=reduced?0:1-smooth(r.age,.034,.186)
   const size=Math.round((emphasis?20:16)*scale*(1+.27*pop))
   const x=(q.x+1)*w*.5
   const y=(1-q.y)*h*.5-(reduced?26:21+Math.min(1,r.age)*24)*scale
   const alpha=1-smooth(r.quiet,.42,.81)
   if(y<size||alpha<.05)continue
   const value=r.amount<1?r.amount.toFixed(1):String(Math.round(r.amount))
   const rank=(r.finish?10000:r.heavy?5000:0)+Math.min(2000,r.amount)-r.quiet*44
   candidates.push({x,y,alpha,size,text:value,finish:r.finish,heavy:r.heavy,rank})
  }
  candidates.sort((a,b)=>b.rank-a.rank)
  for(const c of candidates){
   if(labels.some(l=>Math.abs(c.x-l.x)<76*scale&&Math.abs(c.y-l.y)<29*scale))continue
   labels.push(c)
   if(labels.length>=(w<620?4:mode===1?6:9))break
  }
  return labels
 }
 draw(c,camera,w,h,mode,reduced){
  const labels=this.layout(camera,w,h,mode,reduced)
  if(!labels.length)return
  c.save();c.textAlign='center';c.textBaseline='middle'
  c.lineJoin='round';c.shadowColor='#080c11';c.shadowBlur=4
  for(const {x,y,text,size,alpha,finish,heavy} of labels){
   c.globalAlpha=alpha
   c.font='italic 900 '+size+'px Arial, sans-serif'
   c.strokeStyle='rgba(20,14,12,.91)';c.lineWidth=3.5
   c.fillStyle=finish?'#ff9259':heavy?'#ffdd8e':'#f1f3eb'
   c.strokeText(text,x,y);c.fillText(text,x,y)
   if(finish){
    const a=4+size*(.32*text.length+.19)
    c.strokeStyle='#ff7138';c.lineWidth=2.2
    c.beginPath()
    for(const side of [-1,1]){
     c.moveTo(x+side*(a+4),y-5)
     c.lineTo(x+side*a,y)
     c.lineTo(x+side*(a+4),y+5)
    }
    c.stroke()
   }
  }
  c.restore()
 }
}
