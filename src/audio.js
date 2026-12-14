import {audioFile,Score} from './score.js'
import {weatherOf} from './rules.js'
import {massive} from './impact.js'
import {isGiant} from './airspace.js'
import {cues} from './cues.js'
// Cue, minimum spacing (wall seconds), level in the effects mix.
const profile=[
 ['rotary',.302,.137],['broadside',.069,.876],['crack',.109,.206],
 ['launch',.264,.285],['secondary',.207,.336],['rapid',.322,.153],
 ['heavy',.202,.386],['comet',.192,.371],['chain',.453,.218]
]
// Keep incoming effects quieter than the city's own volleys. Each family
// has a separate voice limit and stereo position, even on a mixed wave.
const incoming={
 feather:['rapid',.31,.073,1.27],caldera:['heavy',.32,.161,.84],wheel:['servo',.47,.112,.75],
 needle:['chain',.27,.065,1.33],current:['comet',.35,.124,1.17],floe:['drop',.38,.165,.71],
 wisp:['crack',.21,.059,1.59],shuttle:['launch',.26,.105,1.32],stardust:['ability',.44,.15,.86],
 cinder:['broadside',.41,.174,.67],cascade:['drop',.38,.171,.61],brood:['vent',.53,.152,.67],
 crucible:['heavy',.36,.18,.61],nova:['ability',.51,.167,.68],rime:['comet',.34,.14,1.34],
 chain:['rapid',.31,.071,.73],magma:['secondary',.36,.137,.72],rocket:['launch',.29,.129,1.24],
 tide:['comet',.51,.092,.78],meteor:['heavy',.27,.23,.69],cluster:['drop',.39,.126,.72],
 quake:['jack',.33,.106,.61],lance:['crack',.23,.077,1.44],venom:['vent',.29,.079,1.38],
 sting:['chain',.28,.064,1.39],spore:['piston',.41,.092,1.35],fire:['launch',.51,.142,.66],
 arc:['clamp',.2,.113,1.63],disc:['servo',.47,.102,1.32],ray:['comet',.24,.099,1.78],
 prism:['ability',.59,.096,1.47],surf:['chain',.29,.078,.75],glacier:['heavy',.28,.139,.93]
}
const events={
 launchWing:['liftoff',1.33,.25],
 dispatch:['liftoff',1.25,.236],weld:['welder',.76,.162],blackout:['fault',1.35,.352],
 reboot:['uplink',1.43,.197],return:['mend',1,.41],
 refit:['servo',.1,.42],release:['vent',.1,.46],slide:['servo',.24,.49],engage:['jack',.15,.66],
 lock:['clamp',.105,.68],frame:['servo',.1,.552],brace:['jack',.2,.72],hydraulic:['piston',.25,.5],
 unseat:['clamp',.21,.56],seat:['jack',.19,.636],land:['drop',.27,.963],
 death:['boom',.256,.239],collapse:['break',.28,.421],detonate:['burst',.173,.261],
 wave:['wave',.44,.274],ability:['ability',.49,.51],upgrade:['upgrade',.17,.191],
 raidClear:['chime',.36,.233],raid:['pass',1.3,.292],fallen:['break',.64,.742],
 ui:['tap',.092,.13],online:['online',.3,.33]
}
const moveSounds=['crawler','wheel','walker']
const mech=new Set(['refit','release','slide','engage','lock','frame','brace','hydraulic','unseat','seat','land'])
const menu=new Set(['online','ui','upgrade'])
const gainNode=(ctx,value,out)=>{
 const g=ctx.createGain();g.gain.value=value;g.connect(out);return g
}
function fade(node,value,time,tc=.048){
 const p=node.gain
 p.cancelScheduledValues(time);p.setTargetAtTime(value,time,tc)
}
export async function decodeBank(ctx,bytes){
 const bank=await ctx.decodeAudioData(bytes)
 const buffers={}
 for(const [id,[first,len]] of Object.entries(cues)){
  const scale=bank.sampleRate/44100,offset=Math.round(first*scale),n=Math.round(len*scale)
  if(offset+n>bank.length)throw Error('Incomplete sound bank')
  const b=ctx.createBuffer(1,n,bank.sampleRate)
  b.copyToChannel(bank.getChannelData(0).subarray(offset,offset+n),0)
  buffers[id]=b
 }
 return buffers
}
export class Sound{
 constructor(failed=()=>{},musicFailed=()=>{}){
  this.musicFailed=musicFailed
  this.failed=failed;this.last={};this.buffers={};this.yaw=.78
  this.prepared=false;this.closed=false;this.enabled=false
 }
 init(){
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Audio){this.failed();return}
  try{
   if(!this.ctx){
    let context
    try{context=new Audio({latencyHint:'interactive',sampleRate:44100})}
    catch{context=new Audio()}
    this.bind(context)
    this.loading=audioFile('Foundry').then(b=>decodeBank(this.ctx,b)).then(bank=>{
     if(this.closed)return
     this.install(bank)
     if(this.enabled)this.play('online')
    }).catch(()=>{if(!this.closed){this.score.destroy();this.ctx.close().catch(()=>{});this.ctx=null;this.failed()}})
   }
   if(this.ctx.state!=='running')this.ctx.resume().catch(()=>this.failed())
   if(this.score?.failed&&this.enabled)this.score.load()
  }catch{this.failed()}
 }
 bind(c){
  this.ctx=c;this.prepared=false;this.cfg=''
  this.master=gainNode(c,0,c.destination)
  const lim=this.limiter=c.createDynamicsCompressor()
  Object.assign(lim.threshold,{value:-15})
  lim.knee.value=11;lim.ratio.value=5.8;lim.attack.value=.004;lim.release.value=.24
  const guard=c.createWaveShaper()
  guard.curve=Float32Array.from({length:4097},(_,i)=>{
   const a=i/2048-1
   return .953*Math.tanh(a*1.12)
  })
  lim.connect(gainNode(c,.67,guard));guard.connect(this.master)
  const tone=this.tone=c.createBiquadFilter()
  tone.type='lowshelf';tone.frequency.value=127;tone.gain.value=1.5;tone.connect(lim)
  this.score=new Score(c,tone,this.musicFailed)
  this.effects=gainNode(c,1,tone)
  this.ui=gainNode(c,.84,this.effects)
  this.battle=gainNode(c,1,this.effects)
  this.mid=gainNode(c,.88,this.battle)
  this.background=gainNode(c,.7,this.battle)
  // Short, different early reflections complement the longer baked-in tails.
  const echoes=gainNode(c,1,this.battle)
  for(const [when,side] of [[.096,-.84],[.166,.81]]){
   const delay=c.createDelay(.3),pan=c.createStereoPanner(),low=c.createBiquadFilter()
   pan.pan.value=side;delay.delayTime.value=when
   low.type='lowpass';low.frequency.value=1730
   this.mid.connect(delay);delay.connect(low);low.connect(pan)
   pan.connect(gainNode(c,.156,echoes))
  }
 }
 install(bank){
  this.buffers=bank;this.prepared=true
  const loop=(key,side,vol,rate)=>{
   const c=this.ctx,source=c.createBufferSource(),node=gainNode(c,vol,this.background)
   const pan=c.createStereoPanner();pan.pan.value=side
   source.buffer=bank[key];source.loop=true;source.playbackRate.value=rate
   source.connect(pan);pan.connect(node);source.start(c.currentTime,side>0?1.7:0)
   return node
  }
  this.scenery={}
  for(const id of ['surf','rain','gale','metro']){
   this.scenery[id]=[loop(id,-.77,0,.935),loop(id,.74,0,1.015)]
  }
  this.engines=moveSounds.map(id=>loop(id,0,0,1))
  this.wind=[loop('air',-.7,.078,.973),loop('air',.7,.078,1.017)]
  this.cfg=''
 }
 update(s,paused,hidden,yaw,changing,sim){
  if(!this.ctx)return
  this.yaw=yaw
  this.enabled=s.sound&&!hidden&&s.volume>0
  const t=this.ctx.currentTime
  if(this.enabled&&s.musicVolume&&!this.score.loading&&!this.score.failed&&!this.score.sources.length)this.score.load()
  this.score.update(s,sim,paused,changing,this.enabled)
  const scene=sim?.state??s,weather=weatherOf(scene,sim?.t||0)
  const crisis=this.score.mode==='危城'
  if(crisis&&this.prepared&&this.enabled&&t-(this.last.pulse??-10)>2.24){
   this.last.pulse=t;this.voice('pulse',.294,0,1,this.background,t)
  }
  if(this.prepared)this.trackingMix(t,paused)
  const fleet=!!sim?.showcase?.fleet
  const road=sim?.practice?0:Math.round(Math.min(1,(sim?.forwardSpeed??.7)*1.84)*8)/8
  const key=[fleet,road,this.enabled,paused,s.volume,s.fxVolume,s.nightMix,s.chassis,changing,this.prepared,scene.map,weather,this.score.mode].join()
  if(key!==this.cfg){
   this.cfg=key
   const quiet=s.nightMix
   fade(this.effects,s.fxVolume*.009,t,.043)
   if(this.prepared){
    const amb={surf:fleet?.294:scene.map===1?.154:0,rain:weather==='阵雨'?.117:0,
     gale:['飘雪','风沙'].includes(weather)?.123:0,metro:scene.map>3?.121:0}
    for(const [id,nodes] of Object.entries(this.scenery))for(const gain of nodes)fade(gain,amb[id],t,.78)
    if(this.enabled&&!paused&&this.score.mode==='决战'&&t-(this.last.arrival??-40)>32){
     this.last.arrival=t;this.voice('arrival',.436,0,1,this.battle,t)
    }
   }
   this.limiter.threshold.setTargetAtTime(quiet?-27:-9.8,t,.05)
   this.tone.gain.setTargetAtTime(quiet?-7:1.75,t,.06)
   fade(this.master,this.enabled?(s.volume/100)**1.14*(quiet?.732:.968):0,t,.019)
   fade(this.battle,paused?0:changing?.31:1,t,.08)
   if(this.prepared)for(let i=0;i<3;i++)fade(this.engines[i],i===s.chassis?(fleet?.027:.069+.117*road):0,t,.44)
  }

 }
 trackingMix(t,paused){
  if(!this.wind)return
  const shot=this.travelShot
  const moving=shot&&!shot.result&&this.enabled&&!paused
  const band=moving?1+Math.floor(shot.progress*18):0
  if(band!==this.band){
   this.band=band
   const rush=band?.125+.18*band/19:0
   fade(this.wind[0],.078+rush*(1-(shot?.side||0)*.24),t,.08)
   fade(this.wind[1],.078+rush*(1+(shot?.side||0)*.24),t,.08)
  }
  if(moving&&!shot.b.passed&&this.swept!==shot&&(shot.b.crossing??shot.b.life)-shot.progress*shot.b.life<.41){
   this.swept=shot
   this.voice('whistle',.169,0,1.14,this.mid,t)
  }
  if(!shot)this.swept=null
 }
 flyBy(shots,eye,yaw,now=this.ctx?.currentTime){
  if(!this.prepared||!this.enabled||now-(this.last.flyBy??-10)<.31)return
  // A single short stereo pass for the nearest luminous bead. The rest
  // of the flock shares the ambient wind layer.
  let best=null,dist=100
  for(const b of shots){
   if(!b.antiAir||!b.passed||b===this.lastPass||b.age>b.life*.86)continue
   const gap=b.p.distanceToSquared(eye)
   if(gap<dist){best=b;dist=gap}
  }
  if(!best)return
  this.lastPass=best;this.last.flyBy=now
  const dx=best.end.x-best.start.x,dz=best.end.z-best.start.z
  const side=Math.sign(dx*Math.cos(yaw)-dz*Math.sin(yaw))||1
  const proximity=1-Math.sqrt(dist)*.1
  const pitch=2.19+.23*Math.sin((best.mount||0)*3+now*4)
  this.voice('whistle',.038+.128*proximity,-.74*side,pitch,this.mid,now,.83*side)
  if(dist<15)this.voice('crack',.033+.042*proximity,.73*side,1.42,this.battle,now+.071)
 }
 voice(id,gain,pan,rate,bus,t,sweep){
  const c=this.ctx,s=c.createBufferSource(),p=c.createStereoPanner(),v=c.createGain()
  const stretch=this.slow&&(bus===this.battle||bus===this.mid)
  s.buffer=this.buffers[id];s.playbackRate.value=rate*(stretch?.72:1);v.gain.value=gain;p.pan.value=pan
  if(sweep!=null){
   p.pan.setValueAtTime(pan,t)
   p.pan.linearRampToValueAtTime(sweep,t+(stretch?.38:.23))
  }else if(id==='pass'||id==='whistle'){
   p.pan.setValueAtTime(-.89,t)
   p.pan.linearRampToValueAtTime(.87,t+(id==='pass'?1.93:.98))
  }
  s.connect(p);p.connect(v);v.connect(bus)
  s.onended=()=>{s.disconnect();p.disconnect();v.disconnect()}
  s.start(t)
 }
 lateral(p){
  return (p.x-(this.centerX||0))*Math.cos(this.yaw)-(p.z-(this.centerZ||0))*Math.sin(this.yaw)
 }
 contacts(b,at){
  // Spatial voice limits are independent from fire sounds. A regular
  // stream can click on each side, without burying a single heavy impact.
  const tracked=this.travelShot?.b===b
  let best
  for(const s of b.strikes??[])if(!best||s.strength>best.strength)best=s
  if(best){
   const {p,strength}=best
   const x=p.x-(this.centerX||0),z=p.z-(this.centerZ||0)
   const range=Math.hypot(x,z),heavy=strength>.57
   const pan=.81*Math.tanh(this.lateral(p)*.063)
   const key=tracked?'featured':(heavy?'punch':'fleck')+(pan<0?'L':'R')
   const gain=(tracked ? 1.13 : this.travelShot ? .57 : 1)*(.44+.56/(1+(range/67)**2))
   if(at-(this.last[key]??-10)>(tracked?.045:heavy?.157:.125)){
    this.last[key]=at
    const pitch=(heavy?.926:1.04)+.076*Math.sin((b.mount??0)*2.7+at*19.1)
    this.voice(heavy?'dent':'plink',gain*(heavy?.27+.103*strength:.139),pan,pitch,this.battle,at)
   }
  }
  if(b.wet&&at-(this.last.wash??-10)>.39){
   this.last.wash=at
   this.voice('wash',tracked?.38:.194,.76*Math.tanh(this.lateral(b.p)*.06),b.type===1?.92:1.18,this.mid,at+.013)
  }
 }
 play(name,arg,at=this.ctx?.currentTime){
  if(!this.prepared||!this.enabled)return
  if(name==='impact'||name==='detonate'||name==='flak')this.contacts(arg,at)
  if(name==='muzzle'&&arg.type===1&&arg.k===1&&at-(this.last.slam??-10)>.31){
   this.last.slam=at
   this.voice('slam',this.travelShot ? .114 : .355,Math.tanh(this.lateral(arg.p)*.066)*.53,.967,this.battle,at)
  }
  if(name==='death'&&(massive(arg.kind)||arg.kind===28||arg.kind===17)&&at-(this.last.rupture??-10)>.42){
   this.last.rupture=at
   this.voice('rupture',.289,.73*Math.tanh(this.lateral(arg.p)*.061),massive(arg.kind)?.92:1.16,this.mid,at+.058)
  }
  if(name==='settle'){
   if(at-(this.last.settle??-10)<.39)return
   this.last.settle=at
   const pan=.71*Math.tanh(this.lateral(arg.p)*.066)
   this.voice(arg.water?'wash':'slam',arg.large?.341:.195,pan,.83,this.battle,at)
   this.voice('horizon',.16,-pan,.76,this.mid,at+.136)
   return
  }
  if(arg&&arg===this.travelShot?.b&&['impact','detonate','flak'].includes(name)){
   // Emphasise the event the viewer actually reached, even if a different
   // burst in the same frame has occupied the normal shared voice.
   const air=arg.type===6||arg.type===7
   if(!arg.wet)this.voice(air?'crack':'drop',air ? .148 : arg.strikes?.length ? .253 : .155,0,.91,this.battle,at)
   this.voice('horizon',air?.148:.245,-this.travelShot.side*.41,.96,this.mid,at+.08)
  }
  if(name==='crash'){
   const pan=.86*Math.tanh(this.lateral(arg.p)*.083)
   this.voice('drop',.38,pan,.755,this.battle,at)
   this.voice('break',.237,pan*.59,.87,this.mid,at+.085)
   this.voice('horizon',.288,-pan*.54,.76,this.mid,at+.26)
   return
  }
  if(name==='mechStep'){
   const {p,width}=arg,range=Math.hypot(p.x-(this.centerX||0),p.z-(this.centerZ||0))
   if(range>32||at-(this.last.pad??-5)<.097)return
   this.last.pad=at
   const level=Math.min(1.42,width)/(1+range*.13),pan=.71*Math.tanh(this.lateral(p)*.27)
   this.voice('step',level*.22,pan,1.46-.38*width,this.background,at)
   this.voice('piston',level*.094,pan,.83+.17/width,this.background,at+.051)
   return
  }
  if(name==='footfall'||name==='unload'){
   const p=arg.p,level=this.closeChassis?1.64:1
   const pan=.68*Math.tanh(this.lateral(p)*.15)
   // Independent stereo contacts, with a second layer of low steel and
   // the shorter rebound of the lock. The pump vents just before lifting.
   if(name==='unload'){
    if(arg.id<4)this.voice('vent',.105*level,pan,.83,this.background,at)
   }else{
    this.voice('step',level*(arg.side<0?.286:.234),pan,.765+arg.pair*.026,this.background,at)
    if(arg.side<0)this.voice('drop',.215*level,pan*.59,.84,this.background,at+.012)
    else this.voice('clamp',.104*level,pan,.86,this.background,at+.082)
   }
   return
  }
  if(name==='death'&&isGiant(arg?.kind)){
   const pan=Math.tanh(this.lateral(arg.p)*.065)*.8
   this.voice('break',.35,pan,.83,this.battle,at)
   this.voice('boom',.41,pan*.9,.76,this.battle,at+.139)
   if(arg.air)this.voice('burst',.23,pan*.68,.84,this.mid,at+.31)
   return
  }
  const attack=arg?.attack?.form
  if(attack&&(name==='muzzle'||name==='divide'||name==='affliction')){
   const [id,gap,level,rate]=name==='divide'?['burst',.29,.162,1.27]:
    name==='affliction'?['vent',.47,.059,arg.effect==='fire'?.76:1.55]:incoming[attack]
   const pan=Math.tanh(this.lateral(arg.p)*.076)*.83
   const key='incoming-'+id+(pan<0?'L':'R')
   if(at-(this.last[key]??-5)<gap)return
   this.last[key]=at
   this.voice(id,level,pan,rate,this.mid,at)
   if(attack==='arc'&&name==='muzzle')this.voice('crack',.07,pan,1.66,this.mid,at+.039)
   return
  }
  if(name==='expand'){
   this.voice('piston',.27,-.28,.88,this.ui,at)
   this.voice('servo',.32,.19,.91,this.ui,at+.24)
   this.voice('jack',.31,.02,.75,this.ui,at+.51)
   this.voice('clamp',.32,-.11,.81,this.ui,at+.78)
   this.voice('upgrade',.27,.1,1.08,this.ui,at+.93)
   return
  }
  let def=events[name==='mastery'?'upgrade':name]
  if(name==='muzzle')def=profile[arg.type]
  if(name==='flak')def=arg.type===6?['burst',.192,.28]:['crack',.207,.121]
  if(name==='impact'&&arg.k===4)def=arg.radius&&!arg.hull?['boom',.31,.117]:['hit',.323,.19]
  if(name==='impact'&&arg.k===1)def=arg.type===1?['boom',.174,.245]:['burst',.267,.128]
  if(!def)return
  const [id,gap,base]=def
  const spot=arg?.p||arg
  const x=(spot?.x||0)-(spot?.x!=null?this.centerX||0:0),z=(spot?.z||0)-(spot?.z!=null?this.centerZ||0:0)
  const side=Math.tanh((x*Math.cos(this.yaw)-z*Math.sin(this.yaw))*.096)*.89
  const depth=x*Math.sin(this.yaw)+z*Math.cos(this.yaw)
  const pair=id==='chain'||id==='rapid'||id==='broadside'
  const key=id+(pair&&side<0?'Left':'')
  if(at-(this.last[key]??-5)<gap)return
  this.last[key]=at
  const near=this.serviceView&&['dispatch','weld','reboot'].includes(name)
  const quiet=this.travelShot&&spot?.x!=null&&arg!==this.travelShot.b?1/(1+.012*Math.hypot(x,z)):1
  const level=base*(.989+.23*Math.tanh(depth*.079))*(near?2:1)*quiet
  const major=id==='broadside'||id==='ability'||id==='drop'
  const bus=mech.has(name)||menu.has(name)?this.ui:major?this.battle:this.mid
  const pitch=menu.has(name)||name==='wave'||name==='ability'?1:.917+Math.random()*.152
  this.voice(id,level,side,pitch,bus,at)
  if(major){
   const p=this.mid.gain
   p.cancelScheduledValues(at);p.setTargetAtTime(.42,at,.019);p.setTargetAtTime(.88,at+.129,.163)
  }
  if((id==='broadside'||name==='collapse')&&at-(this.last.roll??-4)>1.24){
   this.last.roll=at
   this.voice('horizon',.309,-side*.71,.92+.09*Math.random(),this.mid,at+.255)
  }
  if(name==='fallen')this.voice('offline',.53,0,1,this.battle,at+.17)
  if(name==='raid'||id==='comet'&&at-(this.last.whistle??-6)>4.8){
   this.last.whistle=at;this.voice('whistle',.129,side,.95,this.mid,at+.18)
  }
  if(name==='frame')this.voice('piston',.36,-.37,.91,bus,at+.68)
  if(name==='brace'||name==='engage')this.voice('vent',.285,.42,1.07,bus,at+.028)
 }
 destroy(){this.closed=true;this.score?.destroy();this.ctx?.close().catch(()=>{})}
}
