import {vec,clamp,sin,cos} from './mesh.js'
import {signatures} from './signatures.js'
import {lineGlow} from './skyfire.js'
import {CHAIN,SHELL,JET,EMBER} from './tracers.js'

const red=[1,.217,.045],amber=[1,.459,.048],gold=[1,.667,.13]
const pale=[.682,.895,1],white=[1,.91,.676]
function arcPoint(out,b,t){
 out.lerpVectors(b.start,b.end,t)
 out.y+=4*b.rise*t*(1-t)
 return out
}
export class Barrage{
 constructor(){
  this.a=vec();this.b=vec();this.u=vec();this.tail=vec()
  this.jets=[];this.ends=[];this.bursts=[];this.waves=[];this.cinders=[];this.flyovers=[];this.shutter=0;this.last=null
 }
 clear(){this.jets.length=this.ends.length=this.bursts.length=this.waves.length=this.cinders.length=this.flyovers.length=0;this.shutter=0;this.last=null}
 ignite(b,sim){
  const profile=signatures[b.type]
  if(!profile||!b.end||b.k===4)return
  const p=b.p,u=vec().subVectors(b.end,p)
  u.y+=4*(b.rise||0)
  if(u.lengthSq()<.0001)return
  if(this.jets.length>=112)this.jets.shift()
  this.jets.push({x:p.x,y:p.y,z:p.z+sim.distance,u:u.normalize(),t:sim.t,life:profile.duration,
   profile,phase:(b.round||0)*2.39996+p.x})
 }
 flare(f,sim){
  const age=clamp((sim.t-f.t)/f.life)
  if(age>=1)return
  const p=this.a.set(f.x,f.y,f.z-sim.distance),d=this.tr.cam.distanceToSquared(p)
  if(d<5||d>171*171)return
  const profile=f.profile,fade=(1-age)**1.37
  const len=profile.flare*(.72+.35*sin(3.14*age))*(1-age*.46)
  const tip=this.b.copy(p).addScaledVector(f.u,len)
  this.tr.draw(tip,f.u,len,profile.width*1.35,profile.tint,fade*1.16,JET,f.phase+age*7)
  const w=profile.halo*(1.64+.65*age)*this.tr.scale
  this.fx.add(p.x,p.y,p.z,w,w,0,0,...profile.light,1.57*fade)
 }
 // This roll is anchored to the launch position even if the deck tilts
 // or turns during recoil. The central muzzle owns the whole effect.
 launch(p,u,sim){
  if(this.waves.length>=12)this.waves.shift()
  const right=vec(u.z,0,-u.x)
  if(right.lengthSq()<.0001)right.set(1,0,0)
  right.normalize()
  this.waves.push({x:p.x,y:p.y,z:p.z+sim.distance,t:sim.t,life:.56,
   phase:p.x*2.7+sim.t,u:u.clone(),right,up:vec().crossVectors(u,right)})
 }
 roll(f,sim){
  const t=clamp((sim.t-f.t)/f.life),advance=1-(1-t)**3
  const p=this.a.set(f.x,f.y+.51*t*t,f.z-sim.distance).addScaledVector(f.u,.32+advance*5.2)
  const d=this.tr.cam.distanceToSquared(p)
  if(d<9||d>168*168||t<=0||t>=1)return
  const n=this.host.detail===2?12:26
  const heat=clamp(1-3.19*t)
  const opacity=clamp(t*16)*(1-t)**1.37*this.tr.scale
  const shade=.68-.31*t
  // Fragments of the leading pressure front catch the launch flash.
  // Uneven density and two expanding axes keep the edge from reading as a reticle.
  for(let i=0;i<n;i++){
   const a=(i+.095*sin(i*7.7))*6.283185/n+f.phase
   const rough=cos(a*3.1+f.phase)+.56*sin(7*a-1.6*t)
   const r=.62+advance*(3.25+.32*rough)
   const q=this.b.copy(p).addScaledVector(f.right,cos(a)*r*1.21)
    .addScaledVector(f.up,sin(a)*r*.9).addScaledVector(f.u,rough*(.14+.59*advance))
   const w=(.78+1.62*advance)*(.94+.26*rough)
   this.host.puff.add(q.x,q.y,q.z,w*1.18,w,a+t,1,shade+.12*heat,shade*.963,shade*.92,opacity*(.36+.145*rough))
   if(heat>0&&i%2===0)this.light(q,1.63,amber,heat*opacity*.54)
   if(t<.61&&i%3===0){
    const u=this.u.subVectors(q,p).normalize().addScaledVector(f.u,1.8).normalize()
    this.tr.draw(q,u,.19+advance*.73,.071,amber,(1-t/.61)*.71,EMBER)
   }
  }
 }
 // Project a second, cooling layer at the tips of the heavier bursts.
 // No more bright streaks after the initial sparks have died away.
 drift(f,sim){
  const t=clamp((sim.t-f.t)/f.life)
  if(t<.046||t>=1||this.host.detail===2)return
  const p=this.a.set(f.x+1.84*t,f.y+1.21*t*t,f.z-sim.distance-.77*t)
  if(this.tr.cam.distanceToSquared(p)>204*204)return
  const cold=f.type===7,size=cold?.79:1
  const count=7,alpha=clamp((t-.046)*7.3)*(1-t)**1.66
  for(let i=0;i<count;i++){
   const k=i*2.39996+f.phase,h=(i+.5)*2/count-1,r=Math.sqrt(1-h*h)
   const a=.5+.5*cos(k*4.5)
   const reach=(1-(1-t)**5.61)*size*(1.97+a*2.63)
   const w=size*(.87+3.46*t+.5*a),v=cold?.35:.157
   this.host.puff.add(p.x+cos(k)*r*reach,p.y+h*reach-.81*t,p.z+sin(k)*r*reach,w*1.07,w,k+t*.93,4,v,v+.021,v+.057,alpha*(.54+.34*a))
   // The copper burst leaves dim falling points as the smoke lifts.
   if(!cold&&t<.71){
    const q=this.b.copy(p)
    q.x+=cos(k)*r*reach*1.16;q.z+=sin(k)*r*reach*1.16
    q.y+=h*reach-21*t*t*(.81+.42*a)
    this.light(q,.49+.31*a,signatures[6].tint,alpha*1.58*(1-t/.71))
   }
  }
 }
 // A very short fading exposure at a real contact. It can never travel on
 // past the contact, nor change direction to follow a moving target.
 finish(b,sim){
  if(b.type===2||b.type===6||b.type===7){
   if(this.bursts.length>=52)this.bursts.shift()
   this.bursts.push({type:b.type,t:sim.t,x:b.p.x,y:b.p.y,z:b.p.z+sim.distance,
    phase:b.p.x*.63+b.p.z*1.243,life:b.type===2?.486:b.type===6?.69:.58})
  }
  if(b.type===6||b.type===7){
   if(this.cinders.length>=48)this.cinders.shift()
   this.cinders.push({...this.bursts.at(-1),life:b.type===6?2.16:1.55})
  }
  if(!b.straight||this.ends.length>=144)return
  const p=b.p,d=b.start.distanceTo(p),s=b.type
  if(d<.02)return
  const dir=vec().subVectors(p,b.start).normalize()
  this.ends.push({t:sim.t,p:p.clone(),z:p.z+sim.distance,u:dir,
   len:Math.min(d,signatures[s].length),profile:signatures[s],life:b.burst?.153:.086})
 }
 // At a wave handoff the previous formation is gone. Keep only the
 // visible paths, with no target references, callbacks or damage.
 carry(rounds){
  for(const b of rounds){
   if(!b.antiAir||b.age>=b.life)continue
   const {type,mount,lateral,round,age,life,burst}=b
   this.flyovers.push({type,mount,lateral,round,age,life,burst,antiAir:true,
    passed:true,straight:true,rise:0,start:b.start.clone(),p:b.p.clone(),end:b.end.clone()})
   if(this.flyovers.length>=2048)break
  }
 }
 step(sim,dt=0,move=0){
  for(let i=this.flyovers.length-1;i>=0;i--){
   const b=this.flyovers[i]
   if((b.age+=dt)>=b.life){
    this.flyovers[i]=this.flyovers.at(-1);this.flyovers.pop()
   }else{
    b.start.z-=move;b.end.z-=move
    b.p.lerpVectors(b.start,b.end,b.age/b.life)
   }
  }
  for(const events of [this.jets,this.waves,this.cinders,this.bursts,this.ends]){
   for(let i=events.length-1;i>=0;i--){
    const f=events[i]
    if(sim.t-f.t>=f.life||sim.t<f.t)events.splice(i,1)
   }
  }
 }
 begin(host,sim){
  this.host=host;this.tr=host.traces;this.fx=host.flash
  this.rockets=host.comets;this.embers=host.embers
  // At high game speeds a round can cross its entire bright length in a
  // single frame. Stretch only its faint rear link, with a firm upper bound.
  if(this.last!=null&&sim.t>this.last)this.shutter=clamp((sim.t-this.last-.029)*16)
  this.last=sim.t
  if(this.rockets)this.rockets.count=this.embers.count=0
  for(const f of this.jets)this.flare(f,sim)
  for(const b of this.flyovers)this.draw(b,b.age/b.life)
  for(const f of this.waves)this.roll(f,sim)
  for(const f of this.cinders)this.drift(f,sim)
  for(const f of this.bursts)this.burst(f,sim)
  for(const f of this.ends){
   const fade=1-(sim.t-f.t)/f.life
   f.p.z=f.z-sim.distance
   this.tr.draw(f.p,f.u,f.len,f.profile.width,f.profile.tint,fade*fade*.79,CHAIN,0,f.profile)
  }
 }
 // Three distinct silhouettes: a compact snap, a heavy fragmented bloom
 // and the cold brief fan that ends a guided flight. Radii are cosmetic.
 burst(f,sim){
  const age=clamp((sim.t-f.t)/f.life),cold=f.type===7,heavy=f.type===6
  const p=this.a.set(f.x,f.y,f.z-sim.distance)
  const size=heavy?1.37:cold?1:.77,c=signatures[f.type].tint
  const flash=clamp(1-age*3.1)
  if(flash>0){
   const w=clamp(size*8.46,this.tr.worldPixel(p)*17,this.tr.worldPixel(p)*237)
   const tilt=cos(f.phase)*.24
   this.fx.add(p.x,p.y,p.z,w,w*(heavy?.18:.083),tilt,0,...c,flash*1.55)
   this.fx.add(p.x,p.y,p.z,w*.183,w*.54,tilt,0,...white,flash*.98)
   if(f.type===2)for(const side of [-1,1]){
    this.fx.add(p.x,p.y,p.z,w*.88,w*.052,tilt+side*.79,0,...c,flash*1.71)
   }
  }
  if(age<.02||this.tr.cam.distanceToSquared(p)>264*264)return
  const count=(heavy?18:cold?14:9)-(this.host.detail===2?4:0)
  for(let i=0;i<count;i++){
   const k=i*2.39996+f.phase,h=(i+.5)*2/count-1,r=Math.sqrt(1-h*h)
   const phase=sin(i*4.59+f.phase)
   const progress=age*(1.17+.28*phase)
   if(progress>=1)continue
   const power=(1-progress)**1.39
   const dir=this.u.set(cos(k)*r,h,sin(k)*r)
   const reach=(1-(1-age)**2.4)*(3.92+.83*sin(k*2.14))*size
   const q=this.b.copy(p).addScaledVector(dir,reach)
   q.y-=age*age*(heavy?2.54:cold?1.34:.59)
   dir.y-=.68*age*age;dir.normalize()
   this.tr.draw(q,dir,reach*((f.type===2?.84:.62)-.39*age),(.084+.036*phase)*size,i%3?c:white,power*1.49,CHAIN)
   if(i%3===0&&this.host.detail!==2){
    this.light(q,size*.51,c,power)
    if(age>.18){
     const w=(.31+age*.84)*size,v=cold?.49:.244
     this.host.puff.add(q.x,q.y,q.z,w,w,k,4,v,v,v+.054,Math.min(.51,(age-.18)*2.8)*power)
    }
   }
  }
 }
 model(m,p,u,scale){
  if(!m||m.count>=m.instanceMatrix.count)return
  const ob=this.host.temp
  ob.scale.setScalar(scale);ob.position.copy(p);ob.quaternion.setFromUnitVectors(this.host.forward,u)
  ob.updateMatrix();m.setMatrixAt(m.count++,ob.matrix)
 }
 light(p,size,c,power){
  const px=this.tr.worldPixel(p)
  // Head-on rounds still have a visible point even when their strip
  // projects to zero. Do not blanket the screen on a close fly-by.
  const d=clamp(size,px*5.36,px*68)*this.tr.scale
  this.fx.add(p.x,p.y,p.z,d,d,0,0,...c,power)
 }
 draw(b,t){
  const {p,type:k}=b,tr=this.tr,start=b.start
  const profile=signatures[k],c=profile.tint
  // Cull only the drawing of spent links outside the camera, with enough
  // room for the entire trail and its bloom to cross a screen edge.
  if(b.passed&&this.host.illumination?.planes){
   const planes=this.host.illumination.planes
   for(let i=0;i<planes.length;i++)if(planes[i].distanceToPoint(p)<-48)return
  }
  const span=p.distanceTo(start),range=p.distanceTo(tr.cam)
  if(span<.001||range<1.6)return
  const phase=(b.mount||0)*2.399+(b.round||0)*5.342+(b.lateral||0)*3.13
  const u=this.u.subVectors(b.end,start)
  u.y+=4*b.rise*(1-2*t)
  u.normalize()
  const distant=b.antiAir?clamp((span-68)/135):0
  const w=profile.width*(1-.11*distant),l=profile.length*tr.length*(1+.87*distant)
  if(k===3||k===7){
   const dir=this.host.exhaust.paths.get(b)?.heading
   if(dir?.lengthSq()>.1)u.copy(dir)
   else if(b.previous&&p.distanceToSquared(b.previous)>.00001)u.subVectors(p,b.previous).normalize()
   const cold=k===7,scale=cold?1.18:1.55
   if(range>3.18)this.model(this.rockets,p,u,scale)
   const offset=.47*scale
   if(span<=offset)return
   const a=this.a.copy(p).addScaledVector(u,-offset)
   const fire=phase+b.age*33,len=Math.min(span-offset,l*(.89+.081*sin(fire)+.05*cos(fire*1.72)))
   tr.draw(a,u,len,w,c,1.55,JET,fire*.36,profile)
   this.light(a,profile.halo,c,1.2)
   // Pulsating exhaust knots have one axis, embedded in the motor glow.
   for(let i=1;i<=3;i++){
    const d=.31*i*scale
    if(len<d)break
    this.light(this.b.copy(a).addScaledVector(u,-d),(.95-.16*i)*scale,cold?pale:white,.89-.064*i+.12*cos(fire+i))
   }
   return
  }
  if(k===1||k===4){
   const main=k===1,scale=main?1.09:.672
   const close=1-clamp((range-21)/26)
   if(close&&range>2.91)this.model(this.embers,p,u,scale)
   const offset=close*.472*scale
   if(span<=offset||t<=0)return
   // Fit the whole luminous section to the shell's parabola, including
   // the highest part of the arc, rather than drawing a straight tangent.
   const perT=Math.max(.001,span/Math.max(.00001,t)),head=t-offset/perT
   const delta=Math.min(head,l/perT)
   const steps=this.host.detail===2?3:main?8:5
   arcPoint(this.a,b,head)
   const glow=c
   this.light(this.a,profile.halo*(1-.34*close),glow,1.24-.49*close)
   const pulse=phase+b.age*16
   for(let i=1;i<=steps;i++){
    const v=i/steps
    arcPoint(this.b,b,head-v*delta)
    const width=w*(1-.38*close),alpha=main?1.31:1.26
    tr.join(this.a,this.b,width,glow,alpha,SHELL,1-(i-1)/steps,1-v,pulse,i>1,width,alpha,pulse,profile)
    this.a.copy(this.b)
   }
   // A scattering of cooling particles, spaced by flight time.
   if(main&&this.host.detail!==2){
    const count=close>.38?14:6
    for(let i=1;i<=count;i++){
     const age=(b.age*4.38+i*.382)%1,v=head-age*.267/b.life
     if(v<0)continue
     const q=arcPoint(this.b,b,v)
     q.x+=sin(phase+i*17)*.37*age;q.y+=cos(phase+i*11)*.27*age-age*age*.29
     q.z+=cos(phase+i*43)*.45*age
     tr.draw(q,u,Math.min(.61+age*.24,span*v/t),.043+.021*close,i%4?amber:white,1.19*(1-age),EMBER)
     if(close>.52&&age<.79)this.light(q,.076+.108*(1-age),i%2?gold:red,1-age)
    }
   }
   return
  }
  const flak=k===2||k===6,rotor=k===8
  if(flak){
   const scale=k===6?.64:.432,offset=range<35?.46*scale:0
   if(offset&&range>3)this.model(this.embers,p,u,scale)
   if(span<=offset)return
   const a=this.a.copy(p).addScaledVector(u,-offset)
   const glow=lineGlow(b)
   tr.draw(a,u,Math.min(span-offset,l),w,c,1.31*glow,SHELL,phase+b.age*15,profile)
   this.light(a,profile.halo,c,1.03*glow)
   return
  }
  // Alternate full tracers with shorter links. The gap, dim tail and hot
  // head all lie on the exact travelled segment, including a missed round.
  const pulse=.5+.5*cos(phase)
  const power=(.84+.32*pulse)*lineGlow(b)
  const body=l*(.79+.24*pulse)
  tr.draw(p,u,Math.min(body,span),w,c,1.25*power,CHAIN,phase,profile)
  this.light(p,profile.halo,c,1.17*power)
  const gap=body*(rotor?.93:1.03)
  if(span>gap&&(rotor||k===5||pulse>.47||this.shutter>.28)){
   const tail=this.tail.copy(p).addScaledVector(u,-gap)
   const residual=body*((rotor?.38:k===5?.49:.23)+this.shutter*.6)
   tr.draw(tail,u,Math.min(residual,span-gap),w*.79,c,(.62-this.shutter*.21)*power,EMBER)
  }
 }
 end(){
  if(!this.rockets)return
  for(const m of [this.embers,this.rockets]){
   m.visible=m.count>0
   if(!m.visible)continue
   m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16)
   m.instanceMatrix.needsUpdate=true
  }
 }
}
