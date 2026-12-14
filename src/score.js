import {health} from './rules.js'
export const musicFiles=[['Procession',128],['Citadel',128],['Drums',32]]
export function musicScene(sim,paused,changing){
 if(paused)return ['休整',.06,0,.49]
 if(changing)return ['整备',.31,.1,.78]
 if(!sim?.state)return ['行军',.58,.22,1]
 const s=sim.state
 if(sim.repair>0)return ['重建',.04,0,.49]
 if(s.hp<health(s)*.3||(s.outages.length>=8&&sim.guns.filter(m=>m.disabled).length>=8))return ['危城',.98,.97,.95]
 if(s.attack>0)return ['超载',1,1,1]
 if(sim.plan.elite&&sim.enemies.some(e=>e.kind===4&&e.hp>0))return ['决战',1,.98,1]
 if(sim.showcase&&!sim.showcase.fleet)return ['演示',.42,.39,.91]
 if(sim.practice||s.raidGroup>=0)return ['强袭',.92,.88,1]
 if(s.elapsed<5||sim.enemies.length<14)return ['行军',.27,.13,1]
 return ['交战',.66,.52,1]
}

export async function audioFile(file){
 const url='./'+file+'.mp3'
 const offline=globalThis.__BASTION_ART?.[url]
 if(offline){
  const encoded=atob(offline.slice(offline.indexOf(',')+1))
  const bytes=new Uint8Array(encoded.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=encoded.charCodeAt(i)
  return bytes.buffer
 }
 // Use a fresh cache entry when the sample offsets in cues.js change.
 const res=await fetch(file==='Foundry'?url+'?v=3.6':url)
 if(!res.ok)throw Error('Audio unavailable')
 return res.arrayBuffer()
}
function gain(ctx,dest){
 const v=ctx.createGain();v.gain.value=0;v.connect(dest)
 return v
}
function ramp(node,target,t,tc){
 const p=node.gain
 p.cancelScheduledValues(t)
 p.setTargetAtTime(target,t,tc)
}
// The melodic stem can play before the other files have finished loading.
// All sources use a single audio clock. Joining a phrase uses the clock,
// never a JS timer, and game speed does not affect the pitch or the beat.
export class Score{
 constructor(ctx,dest,onError=()=>{}){
  this.ctx=ctx;this.out=gain(ctx,dest);this.onError=onError
  this.tracks=musicFiles.map(()=>gain(ctx,this.out))
  this.sources=[];this.mode='行军';this.failed=false
 }
 install(i,buffer){
  if(this.closed||this.sources[i])return
  const c=this.ctx,src=c.createBufferSource(),start=c.currentTime+.072
  const seconds=musicFiles[i][1]
  if(buffer.duration<seconds-.04)throw Error('Incomplete music file')
  const loop=Math.min(seconds,buffer.duration)
  this.origin??=start
  src.buffer=buffer;src.loop=true
  src.loopEnd=loop
  const entry=gain(c,this.tracks[i])
  src.connect(entry);ramp(entry,1,start,i?.74:.126)
  src.start(start,(start-this.origin)%loop)
  this.sources[i]=src
 }
 async load(){
  if(this.loading||this.closed)return
  this.loading=true;this.failed=false
  for(const i of [0,2,1]){
   if(this.closed)return
   if(this.sources[i])continue
   try{
    const bytes=await audioFile(musicFiles[i][0])
    if(this.closed)return
    const buffer=await this.ctx.decodeAudioData(bytes)
    this.install(i,buffer)
   }catch{
    if(!this.failed&&!this.closed)this.onError()
    this.failed=true
   }
  }
  this.loading=false
 }
 update(s,sim,paused,changing,enabled,at=this.ctx.currentTime){
  const [mode,brass,rhythm,level]=musicScene(sim,paused,changing)
  this.mode=mode
  const key=[mode,s.musicVolume,enabled].join()
  if(key===this.last)return
  this.last=key
  const mix=enabled?s.musicVolume*.0124*level:0
  ramp(this.out,mix,at,enabled?.095:.027)
  ramp(this.tracks[0],.965-.089*brass,at,.3)
  ramp(this.tracks[1],brass*.95,at,.47)
  ramp(this.tracks[2],rhythm*.71,at,.26)
 }
 destroy(){
  this.closed=true
  for(const src of this.sources)if(src){src.stop();src.disconnect()}
  this.sources=[]
 }
}
