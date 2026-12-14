import {chipHealth} from './impact.js'
import {straitDrill,straitCues} from './strait.js'
import {Director} from './cinema.js'
import {serviceView} from './repairCraft.js'
import {showcase,followCamera,fleetDrill,fleetCamera,fleetOrder,walkerDrill,walkerOrder} from './showcase.js'
import {halfAngle} from './approaches.js'
import * as T from 'three'
import {PI,TAU,cos,sin,vec,mix,clamp,texture,metal,disposeObject} from './mesh.js'
import {fortress} from './fortress.js'
import {smooth,thump} from './motion.js'
import {drivePose,deckPoint} from './walk.js'
import {clearXP,maxXP,mastery} from './growth.js'
import {shortNames,hardpoints} from './batteries.js'
import {Simulation,airDrill,swapDuration,frameDuration} from './simulation.js'
import {homeLook,skyLook,mapLook,composition,createSky} from './sky.js'
import {flightCamera,endFlight,cycleFlight} from './flightCam.js'
import {liveBand,isGiant,battlefieldRadius} from './airspace.js'
import {alignArrivals} from './invasion.js'
import {drawOverview,contactColor} from './overview.js'
import {Terrain} from './terrain.js'
import {Enemies} from './enemies.js'
import {Effects} from './effects.js'
import {Sound} from './audio.js'
import {changeDock,restore,save,offline,weatherOf,money,maps,frames,units,waveBonus,replaceGame} from './rules.js'
import {FrameBudget} from './quality.js'
const day=new T.Color('#e3d4b8'),night=new T.Color('#223353'),dusk=new T.Color('#dda16e')
const blue=new T.Color('#709bd8'),yellow=new T.Color('#ffdb9e'),orange=new T.Color('#ff9b56')
const project=vec()
export class Engine{
 constructor(canvas,overlay,radar,notify){
  const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  this.reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
  this.notify=notify;this.canvas=canvas;this.overlay=overlay;this.radar=radar
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=this.scene=new T.Scene()
  this.s=restore();this.sound=new Sound(()=>{this.s.sound=false;this.toast('音效暂时无法载入，点击声音按钮重试')},()=>this.toast('部分配乐未载入，点声音按钮重试'))
  this.paused=false;this.clean=false
  this.home()
  this.camera=new T.PerspectiveCamera(33,1,.4,250)
  this.budget=new FrameBudget(window.matchMedia?.('(pointer:coarse)').matches||window.innerWidth<900)
  this.hemi=new T.HemisphereLight(0xcbdcf4,0xa18b70,1.65)
  this.sun=new T.DirectionalLight(0xffe2b4,2.7);this.sun.castShadow=true
  let shadow=this.sun.shadow
  shadow.mapSize.set(2048,2048)
  Object.assign(shadow.camera,{left:-27,right:27,top:27,bottom:-27,near:1,far:155})
  shadow.camera.updateProjectionMatrix();shadow.bias=-.00032;shadow.normalBias=.036
  this.fill=new T.DirectionalLight(0xd9e8ff,.67);this.fill.position.set(6,5,4)
  scene.add(this.hemi,this.sun,this.fill)
  scene.fog=new T.Fog(0xf1dfbb,25,104);scene.background=new T.Color(0xe4cfa4)
  let tex=[0,1,2,3].map(i=>texture('./art/map'+i+'.webp'))
  const plate=texture('./art/forged.webp',false,false),plants=texture('./art/flora.webp',false,false),flames=texture('./art/vfx.webp',true,false)
  this.ready=Promise.all([...tex,plate,plants,flames].map(t=>t.ready)).then(results=>results.every(Boolean))
  const mat=metal(tex[3],plate);this.metalMaps=[tex[3],plate]
  this.skyDome=createSky(scene)
  this.world=new Terrain(scene,tex,plants)
  this.world.set(this.s.map)
  this.fort=fortress(scene,mat,this.s.chassis)
  this.units=new Enemies(scene,mat)
  this.fx=new Effects(scene,flames,mat)
  this.fx.onSettle=w=>{if(this.s.sound)this.sound.play('settle',w)}
  this.fx.onCrash=w=>{if(this.s.sound)this.sound.play('crash',w)}
  this.sim=new Simulation(this.s,(name,arg,b)=>{
   this.fx.event(name,arg,b,this.sim)
   if(this.s.sound)this.sound.play(name,arg)
   if(name==='frame'||name==='refit'){
    const frame=name==='frame'
    this.focusShot={frame,id:arg.id,type:arg.type,t:0,count:arg.ids?.length??0,total:frame?frameDuration:swapDuration+arg.lag,
     camera:this.s.closeups&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches}
    this.dirty=true
   }
   if(name==='expand'){
    this.toast('平台 Lv.'+arg.level+'　'+arg.name+'　新增 '+arg.ids.length+' 座炮位',4300)
    this.lastShadow=-1;this.dirty=true
   }
   if(name==='mastery'&&!this.sim.lastBuild&&!this.message){
    this.toast(shortNames[arg]+'　熟练度 '+mastery(this.s,arg)+' 星　伤害 +'+5*mastery(this.s,arg)+'%')
   }
   if(name==='raidClear')this.toast('编队已击退  ·  额外钢材 +'+money(arg))
   if(name==='wave'){
    this.fx.wrecks=[];this.fx.readout.clear()
   }
   if(name==='return')this.toast('要塞修复完毕，继续行军')
  },true)
  this.resize();this.controls()
  this.saved=0;this.ui=0;this.lastShadow=-1;this.lastRadar=-1
  this.syncBuildings();alignArrivals(this.sim)
  const before={...this.s,levels:this.s.levels.slice()}
  this.s.autoLevel=false;this.s.elapsed=0;this.s.hp=Math.max(3000,this.s.hp)
  for(let i=0;i<201;i++)this.advance(1/40)
  Object.assign(this.s,before)
  this.sim.intro=false;this.sim.resumeFormation()
  const earn=before.last?offline(this.s,(Date.now()-before.last)/1000):0
  if(earn)this.toast('离线回收  ·  钢材 +'+money(earn),5550)
  this.persist()
 }
 importGame(candidate){
  this.loadCampaign(replaceGame(this.s,candidate))
 }
 switchDock(){
  if(this.exercise||this.focusShot||this.film||this.sim.transforming)return false
  this.loadCampaign(changeDock(this.s))
  return true
 }
 loadCampaign(next){
  Object.assign(this.s,next)
  this.dockId=this.inspectId=this.marker=null
  this.dirty=true;this.lastShadow=-1
  this.focusShot=null;this.fort.change(next.chassis);this.fx.clear()
  this.world.set(next.map);this.syncBuildings()
  this.sim.t=0;this.sim.upgradeTimer=5;this.sim.lastUpgrade=null;this.sim.reset()
  this.home();this.resize();this.paused=false;this.last=0;this.saved=0
  this.toast('已载入第 '+next.wave+' 波  ·  '+maps[next.map][0])
 }
 syncSound(gesture=false){
  if(gesture&&this.s.sound)this.sound.init()
  this.sound.slow=!!this.film?.slow||this.film?.shot?.type==='chase'
  this.sound.travelShot=this.film?.shot?.type==='chase'?this.film.shot:null
  this.sound.closeChassis=!!this.look.chassis||this.film?.shot?.type==='march';this.sound.serviceView=!!this.look.service
  this.sound.update(this.s,this.paused,document.hidden||this.contextLost,this.viewYaw??this.look.yaw,!!this.focusShot,this.sim)
 }
 startDrill(demo=null,done=null){
  if(this.exercise||this.focusShot||this.film&&!demo?.polar&&!demo?.strait)return false
  this.exercise={sim:this.sim,film:this.film,clean:this.clean,paused:this.paused,look:this.look,cruise:this.cruise,phase:this.orbitTime}
  this.fx.clear()
  const emit=(name,arg,b)=>{
   this.fx.event(name,arg,b,this.sim)
   if(this.s.sound)this.sound.play(name,arg)
  }
  this.paused=false;this.dirty=true;this.orbitTime=0
  if(demo){
   this.exercise.done=done
   this.sim=demo.strait?straitDrill(this.sim,emit):demo.polar?airDrill(this.sim,emit,true):demo.walkers?walkerDrill(this.sim,emit):demo.fleet?fleetDrill(this.sim,emit):showcase(this.sim,demo.id,demo.kind,emit)
   if(this.sim.state.map!==this.s.map||demo.strait){
    // Leave the original terrain and its individual damaged buildings intact.
    const holder=new T.Group(),old=this.world
    this.scene.add(holder)
    const temp=new Terrain(holder,old.tex,old.mats.leaf.map)
    temp.set(this.sim.state.map)
    for(const {g} of old.tiles.values())g.visible=false
    old.surface.visible=false
    this.exercise.world=old;this.exercise.holder=holder;this.world=temp
   }
   this.look=homeLook()
   if(demo.polar||demo.strait){
    this.cruise=false;this.clean=false
    this.film=new Director(.75,typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    this.sound.play('raid')
   }else if(demo.walkers)this.followWalker(walkerOrder[0])
   else if(demo.fleet)this.followFleet(17)
   else if(isGiant(demo.kind)||demo.kind>=24)this.followEnemy()
   else this.approachView(1)
  }else{
   this.sim=airDrill(this.sim,emit)
   this.look=skyLook(.75);this.cruise=true
   this.sound.play('raid')
  }
  return true
 }
 finishDrill(){
  if(!this.exercise)return
  const {sim,film}=this
  if(!film?.repeat||!(sim.polar||sim.strait))return this.stopDrill()
  // Keep the original campaign, terrain and camera on the stack across loops.
  this.fx.clear()
  const base=this.exercise.sim
  this.sim=sim.strait?straitDrill(base,sim.emit):airDrill(base,sim.emit,true)
  this.film=new Director(.75,film.reduced)
  this.film.repeat=true;this.film.slow=film.slow
  this.last=0;this.lastShadow=-1;this.dirty=true
  this.sound.play('raid');this.notify()
 }
 stopDrill(){
  if(!this.exercise)return
  const {sim,paused,look,cruise,phase,world,holder,done,film,clean}=this.exercise
  if(world){
   disposeObject(holder,true)
   this.world=world;world.surface.visible=sim.state.map<2
   world.step(sim.distance,sim.t,this.light,this.level,sim.state.chassis)
  }
  this.exercise=null;this.fx.clear()
  Object.assign(this,{sim,look,paused,cruise,film,clean,orbitTime:phase,last:0,dirty:true,lastRadar:-1,lastShadow:-1})
  this.syncSound();this.notify();done?.()
 }
 async fullscreen(){
  try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
   else{this.toast('当前浏览器不支持全屏，可使用纯净观战');return}
   this.resize();this.notify()
  }catch{this.toast('浏览器未允许全屏，可使用纯净观战')}
 }
 persist(){
  if(!save(this.s)&&!this.failedSave){this.failedSave=true;this.toast('浏览器未允许存档，进度仅本次有效')}
 }
 start(){
  this.running=true
  const next=now=>{
   if(!this.running)return
   requestAnimationFrame(next)
   if(document.hidden||this.contextLost)return
   let elapsed=this.last?(now-this.last)/1000:0
   this.last=now
   const gear=this.focusShot
   if(this.paused&&this.sim.lastBuild){this.sim.assemble(Math.min(.09,elapsed));this.dirty=true}
   if(gear){
    const t=Math.min(.09,elapsed)
    gear.t+=t;this.sim.workshop(t);this.dirty=true
    if(this.paused)this.fx.step(t,0,this.sim)
    if(gear.t>=gear.total+.38)this.focusShot=null
   }
   this.syncSound()
   if(!this.paused){
    if(this.cruise&&!gear){
     const dt=Math.min(.33,elapsed)
     this.orbitTime+=dt
     const phase=this.orbitTime*.152,fade=1-Math.exp(-dt*.89)
     this.look.yaw+=dt*(.058+.017*sin(phase))
     const sky=!!this.look.sky
     this.look.elev+=((sky?.095-.046*cos(phase):.395-.166*cos(phase))-this.look.elev)*fade
     this.look.zoom+=((sky?1.36-.245*cos(phase):1.141-.24*cos(phase))-this.look.zoom)*fade
    }
    let t=Math.min(.32,elapsed)*this.simulationRate()
    while(t>.00001){const dt=Math.min(this.sim.state.attack>0?.025:.03333,t);this.advance(dt);t-=dt}
   }
   if(this.exercise&&this.sim.state.elapsed>=(this.sim.showcase?.duration??24))this.finishDrill()
   if((this.saved+=elapsed)>4){this.persist();this.saved=0}
   if((this.ui+=elapsed)>.125){this.notify();this.ui=0}
   if(this.s.quality==='自动'&&!this.paused&&this.budget.sample(elapsed))this.resize()
   if(this.paused&&!this.dirty)return
   this.render(this.paused?0:Math.min(.32,elapsed));this.dirty=false
  }
  this.last=0;requestAnimationFrame(next)
 }
 advance(dt){
  const sim=this.sim,s=sim.state,d=sim.distance,previous=s.elapsed
  const wave=s.wave,level=sim.platform?.level,xp=s.buildXP
  sim.advance(dt,false)
  if(!sim.practice&&!sim.intro&&s.wave>wave){
   // No modal or extra clock. Enemy arrivals for the next wave are already
   // live. Persist here so reloading never repeats the payout or the wave.
   this.persist?.();this.saved=0
   const reward=Math.min(clearXP,Math.ceil(maxXP-xp))
   const bonus=sim.platform?.level>level?' · 平台升至 Lv.'+sim.platform.level:reward>0?' · 经验 +'+reward:''
   this.toast?.('第 '+wave+' 波守住　→　第 '+s.wave+' 波开战\n钢材 +'+money(waveBonus(wave))+bonus,3500)
  }
  if(this.sim.strait)straitCues(this.sim,previous)
  this.fx.step(dt,this.sim.distance-d,this.sim)
 }
 toast(text,len=2800){
  clearTimeout(this.toastId);this.message=text;this.notify()
  this.toastId=setTimeout(()=>{this.message='';this.notify()},len)
 }
 resize(){
  let w=this.w=window.innerWidth,h=this.h=window.innerHeight
  const camera=this.camera;camera.aspect=w/h;camera.updateProjectionMatrix()
  const {ratio:scale,level,shadow:side,overlay:ratio}=this.budget.settings(this.s.quality,w,h,window.devicePixelRatio||1)
  this.level=level;this.fx.detail=level;this.fx.pixels=Math.round(h*scale)
  const shadow=this.sun.shadow
  if(side!==shadow.mapSize.x){
   shadow.map?.dispose();shadow.map=null
   shadow.mapSize.set(side,side)
  }
  this.fx.debris.castShadow=level===0
  this.renderer.shadowMap.autoUpdate=level===0
  this.renderer.shadowMap.needsUpdate=true
  this.renderer.setPixelRatio(scale)
  this.renderer.setSize(w,h,false)
  this.overlay.width=w*ratio;this.overlay.height=h*ratio
  this.overlay.getContext('2d').setTransform(ratio,0,0,ratio,0,0)
  this.dirty=true
 }
 controls(){
  let pointers=new Map(),pinch=0,dist=()=>{
   let [a,b]=[...pointers.values()]
   return Math.hypot(a.x-b.x,a.y-b.y)
  }
  const canvas=this.canvas
  this.listeners=new AbortController()
  const listen=(target,name,fn,opts={})=>target.addEventListener(name,fn,{...opts,signal:this.listeners.signal})
  const wake=()=>{if(this.s.sound&&this.sound.ctx?.state!=='running')this.syncSound(true)}
  listen(window,'pointerdown',wake,{capture:true})
  listen(window,'keydown',wake,{capture:true})
  listen(canvas,'pointerdown',e=>{
   if(this.focusShot)this.focusShot.camera=false
   if(this.film)this.takeCamera()
   this.cruise=false
   canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(pointers.size===2)pinch=dist()
  })
  listen(canvas,'pointermove',e=>{
   let p=pointers.get(e.pointerId)
   if(!p)return
   const dx=e.clientX-p.x,dy=e.clientY-p.y
   p.x=e.clientX;p.y=e.clientY
   if(pointers.size===2){
    let d=dist();this.zoomBy(pinch/Math.max(1,d));pinch=d
   }else{
    this.look.yaw-=dx*.006
    if(this.look.axis&&-this.look.axis*cos(this.look.yaw)<.74)delete this.look.axis
    this.look.elev=clamp(this.look.elev+dy*.005,.057,1.49)
   }
   this.dirty=true
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,name,e=>pointers.delete(e.pointerId))
  listen(canvas,'wheel',e=>{e.preventDefault();if(this.film)this.takeCamera();if(this.focusShot)this.focusShot.camera=false;this.cruise=false;this.zoomBy(Math.exp(e.deltaY*.00084));this.dirty=true},{passive:false})
  listen(canvas,'dblclick',()=>this.home())
  listen(window,'resize',()=>this.resize())
  listen(document,'fullscreenchange',()=>{this.resize();this.notify()})
  listen(canvas,'webglcontextlost',e=>{
   e.preventDefault();this.contextLost=true;this.syncSound();this.persist();this.notify()
  })
  listen(canvas,'webglcontextrestored',()=>{
   if(this.world.surface.field)this.world.surface.field.stamp=-1
   this.contextLost=false;this.last=0;this.budget.reset();this.resize();this.notify()
  })
  listen(window,'pagehide',()=>this.persist())
  listen(document,'visibilitychange',()=>{
   this.syncSound()
   if(document.hidden){this.left=Date.now();this.persist()}
   else{
    this.last=0
    if(this.left){
     let gain=offline(this.s,(Date.now()-this.left)/1000)
     if(gain){this.toast('离线回收  ·  钢材 +'+money(gain));this.persist()}
     this.left=0
    }
    this.dirty=true
   }
  })
 }
 zoomBy(factor){
  const chase=this.look.vector||this.look.follow
  this.look.zoom=clamp(this.look.zoom*factor,chase?.81:.45,chase?2.4:13.2)
 }
 takeCamera(){
  if(this.sim.polar||this.sim.strait)this.stopDrill()
  if(this.film?.skyWatch)this.skyWatch()
  if(this.film)this.cinema()
 }
 simulationRate(){return this.film?.tracking?this.film.trackingRate:this.film?.slow ? .35 : this.exercise ? 1 : this.s.speed}
 skyWatch(){
  if(this.focusShot||this.sim.polar||this.sim.showcase)return false
  if(this.film?.skyWatch){
   Object.assign(this,this.film.returnTo,{lastRadar:-1})
  }else{
   const reduced=typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
   const next=new Director(this.viewYaw??this.look.yaw,reduced)
   next.skyWatch=true
   next.returnTo={look:this.look,clean:this.clean,cruise:this.cruise,film:this.film}
   next.slow=!!this.film?.slow
   this.film=next;this.clean=false;this.cruise=false;this.look=homeLook()
  }
  this.dirty=true;this.notify?.()
  return true
 }
 trackRound(){
  if(this.exercise||this.focusShot)return false
  if(this.film?.skyWatch)this.skyWatch()
  if(!this.film){
   this.cinema()
   this.film.fromTracking=true
  }else if(this.film.fromTracking)return this.cinema()
  const f=this.film
  f.tracking=!f.tracking;f.wait=0;f.lastAir=null
  if(!f.tracking&&f.shot?.type==='chase')f.skip=true
  this.dirty=true;this.notify?.()
  return true
 }
 cinema(){
  if(this.film?.skyWatch)return this.skyWatch()
  if(this.sim?.polar||this.sim?.strait){this.stopDrill();return true}
  if(this.exercise||this.focusShot)return false
  if(this.film){
   const {look,cruise,clean}=this.film.returnTo
   Object.assign(this,{look,cruise,clean,film:null,lastRadar:-1})
  }else{
   const reduced=typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
   const film=this.film=new Director(this.viewYaw??this.look.yaw,reduced)
   film.returnTo={look:this.look,cruise:this.cruise,clean:this.clean}
   this.cruise=false;this.look=homeLook()
  }
  this.dirty=true;this.notify?.()
  return true
 }
 home(){if(this.film)this.takeCamera();if(this.focusShot)this.focusShot.camera=false;this.cruise=false;this.look=homeLook();this.dirty=true}
 airView(){
  this.look=this.look.sky?homeLook(this.look.yaw):skyLook(this.look.vector?.75:this.look.yaw)
  this.dirty=true
 }
 vectorView(){
  if(!this.sim.showcase)cycleFlight(this)
 }
 followWalker(walker){
  if(!this.sim.showcase?.walkers||!walkerOrder.includes(walker))return
  this.look={walker,follow:true,yaw:0,elev:.174,zoom:1,sky:false}
  this.cruise=false;this.dirty=true
 }
 followFleet(hull){
  if(!this.sim.showcase?.fleet)return
  this.look={hull,follow:true,yaw:0,elev:.192,zoom:1,sky:false}
  this.cruise=false;this.dirty=true
 }
 followEnemy(){
  if(this.sim.showcase?.walkers){
   this.followWalker(walkerOrder[(walkerOrder.indexOf(this.look.walker)+1)%walkerOrder.length])
   return
  }
  if(this.sim.showcase?.fleet){
   const order=fleetOrder
   this.followFleet(order[(order.indexOf(this.look.hull)+1)%order.length])
   return
  }
  if(!this.sim.showcase)return
  if(this.look.follow){this.approachView(1);return}
  this.cruise=false
  this.look={follow:true,yaw:0,elev:.174,zoom:1,sky:false}
  this.dirty=true
 }
 approachView(axis){
  if(this.look.axis===axis){this.home();return}
  this.cruise=false
  if(this.focusShot)this.focusShot.camera=false
  this.look={axis,yaw:axis>0?PI:0,elev:.457,zoom:.976,sky:false}
  this.dirty=true
 }
 chassisView(){
  if(this.look.chassis){this.home();return}
  this.cruise=false
  if(this.focusShot)this.focusShot.camera=false
  this.look={chassis:true,yaw:.275,elev:.064,zoom:.92,sky:false}
  this.dirty=true
 }
 droneView(index){
  if(this.exercise)return
  if(this.look.service&&index==null){this.home();return}
  this.cruise=false
  const bay=this.sim.bay
  const target=bay.drones.find(d=>bay.priority!==-1&&d.id===bay.priority)??bay.drones.find(d=>d.work)??bay.drones.find(d=>d.id>=0)
  const drone=index??target?.index??0
  this.look={service:true,drone,yaw:.73,elev:.443,zoom:.96,sky:false}
  this.dirty=true
 }
 toggleCruise(){if(this.look.chassis||this.look.follow||this.look.service||this.look.vector)this.home();delete this.look.axis;this.cruise=!this.cruise;this.orbitTime=0;this.dirty=true}
 panorama(){
  this.cruise=false
  if(this.look.zoom>1.8)this.home()
  else this.look=mapLook(this.look.yaw)
  this.dirty=true
 }
 syncBuildings(){
  this.sim.props=this.world.props
  this.sim.nearbyRoofs=this.world.nearbyRoofs
 }
 setMap(which){
  if(which===this.s.map)return
  if(this.s.raidGroup>0)this.s.raidGroup=which===1?2:1
  this.s.map=which;this.s.weather=-1
  this.world.set(which);this.syncBuildings();this.sim.reset();this.fx.clear();this.dirty=true
  this.toast('已抵达'+maps[which][0]);this.persist()
 }
 lighting(){
  let s=this.sim.showcase||this.sim.polar?this.sim.state:this.s,weather=this.weather=weatherOf(s,this.sim.t)
  const angle=(s.time/60-6)/12*PI,d=sin(angle)
  let l=clamp((d+.28)*2.1),sunset=clamp(1-Math.abs(d-.086)*2.58),cloud=['阵雨','海雾','阴霾'].includes(weather)
  this.sun.position.set(-55-8*cos(angle),17+35*Math.abs(d),14+18*cos(angle))
  this.sun.color.copy(blue).lerp(yellow,l).lerp(orange,sunset*.89)
  this.sun.intensity=(1.03+3.06*l)*(cloud?.48:1)
  this.hemi.intensity=.56+l*.89;this.hemi.color.set(0x739fea).lerp(new T.Color(0xdde8fd),l)
  this.fill.intensity=.32+l*.28
  let fog=this.scene.fog
  fog.color.copy(night).lerp(day,l).lerp(dusk,sunset)
  if(weather==='风沙')fog.color.set(0xc88d56)
  if(cloud)fog.color.lerp(new T.Color(0x9caabb),.64*l)
  const chase=this.look.follow||this.look.vector||this.film
  const distance=chase?Math.min(49,this.camera.position.length()):this.camera.position.length()
  const moon=this.skyDome(this.sun.position,fog.color,l,sunset,weather,this.sim.t,d,s.map,angle)
  const depth=weather==='海雾'?259:weather==='风沙'?276:cloud?318:372
  fog.near=Math.max(9,distance-(weather==='海雾'?29:weather==='风沙'?25:cloud?22:14))
  fog.far=fog.near+depth
  const water=this.world.surface.material.uniforms
  if(moon)water.moonRay.value.copy(moon)
  water.haze.value.copy(fog.color);water.eye.value=distance
  water.sunRay.value.set(this.sun.position.x,Math.max(-25,d*59),this.sun.position.z).normalize()
  water.warmth.value=sunset;water.storm.value=Number(weather==='阵雨')
  water.cloud.value=weather==='晴朗'?.07:weather==='海雾'||weather==='风沙'?.94:.75
  this.scene.background.copy(fog.color)
  this.light=.27+l*.73
 }
 render(elapsed=0){
  const {w,h,camera,sim,s}=this
  const track=this.look.vector&&flightCamera(sim,this.look,w/h)
  if(this.look.vector&&!track)endFlight(this)
  let {yaw,elev,zoom}=this.look
  let cx=0,cz=0
  let {distance,eye,focus,fov}=composition(this.look,w/h)
  const cut=this.focusShot
  const drive=drivePose(sim)
  // Follow the moving city at its normal ride height. Keep the low
  // inspection camera just off the front shoulder, looking along the feet.
  const level=drive.elevation*(1-smooth(zoom,1.3,4))
  focus+=.74*level;eye+=.58*level
  if(this.look.axis){
   // Look down the road over the roof, with room for the incoming sky.
   const show=smooth(-this.look.axis*cos(yaw),.74,.96)*(1-smooth(zoom,1.3,2.1))
   const portrait=clamp(1.02-w/h)
   distance=mix(distance,47.75*zoom*(1+.79*portrait),show)
   eye=mix(eye,1.04+.56*level-.12*Math.max(0,distance-46),show)
   focus=mix(focus,9.43+level+.124*Math.max(0,distance-46),show)
   fov=mix(fov,51+6.6*portrait,show)
  }
  if(sim.showcase&&this.look.axis&&sim.enemies[0]?.air){
   const high=sim.showcase.kind===5
   elev*=high?.49:.71;focus+=high?6.7:3.8;fov+=6
  }
  if(sim.showcase&&this.look.follow){
   const view=sim.showcase.fleet?fleetCamera(sim,this.look,w/h):followCamera(sim,this.look,w/h)
   if(view)({yaw,elev,distance,cx,cz,eye,focus,fov}=view)
  }
  if(track)({yaw,elev,distance,cx,cz,eye,focus,fov}=track)
  if(this.look.chassis){
   const zoomFactor=clamp(zoom/.92,.66,2.4)
   distance=16.1*zoomFactor
   fov=Math.max(44.5,Math.min(88,53*h/w))
   cx=4.83+2.01*drive.elevation
   cz=.18;focus=1.37+.425*level
   eye=.87
  }
  if(this.look.service){
   const view=serviceView(this.look,sim,w/h,drive.elevation)
   ;({yaw,elev,distance,cx,cz,eye,focus,fov}=view)
  }
  if(cut?.camera){
   const {t,total,frame,id}=cut,p=frame?null:hardpoints[id],wide=!frame&&cut.count>3
   const blend=smooth(t,0,.79)*(1-smooth(t,total-.334,total+.38))
   const a=wide?.72+.51*t/total:frame?Math.sign(sin(yaw)||1)*1.24+.14*t/total:Math.atan2(p.x,p.z)+.68-.24*t/total
   yaw+=Math.atan2(sin(a-yaw),cos(a-yaw))*blend
   elev=mix(elev,wide?.97+.24*sin(t*.81):frame?.114:.49+.15*sin(t*.97),blend)
   const range=wide?36.1*Math.max(1,1.08*h/w):frame?28.8*Math.max(1,1.48*h/w):(8.86+(p.type===1?4.6:0))*Math.max(1,.93*h/w)
   distance=mix(distance,range,blend)
   fov=mix(fov,wide?42:33,blend)
   focus=mix(focus,(wide?3.7:frame?2.16:p.y+.67)+level*1.14,blend)
   eye=mix(eye,focus,blend)
   cx=mix(cx,frame||wide?0:p.x,blend);cz=mix(cz,frame||wide?0:p.z,blend)
   distance+=.35*thump(t,frame?3.82:2.53)
  }
  if(this.film){
   const view=this.film.view(sim,this.fx,elapsed,w/h)
   ;({yaw,elev,distance,cx,cz,eye,focus,fov}=view)
  }
  this.viewYaw=yaw
  if(this.sound){
   this.sound.centerX=cx
   this.sound.centerZ=cz
  }
  const strength=!s.shake||this.paused||this.film?.reduced||this.reducedMotion?.matches?0:
   this.look.zoom>7||this.focusShot ? 0 : (this.look.chassis||this.look.service) ? .36 :
    this.film?.shot?.type==='chase' ? .81 : this.film ? .58 : 1
  this.fx.readout.step(elapsed,0)
  const impulse=this.fx.pulses.sample(elapsed,cx,focus,cz,yaw,strength)
  camera.fov=fov+impulse.lens;camera.far=Math.max(400,distance+353);camera.updateProjectionMatrix()
  const shake=this.fx.shake*strength
  camera.position.set(cx+distance*sin(yaw)*cos(elev),distance*sin(elev)+eye,cz+distance*cos(yaw)*cos(elev))
  camera.position.y-=strength*(this.fx.stepDrop||0)
  const offset=impulse.x*distance+sin(sim.t*77)*shake*.41
  camera.lookAt(cx+cos(yaw)*offset,focus+impulse.y*distance+cos(sim.t*63)*shake*.45,cz-sin(yaw)*offset)
  camera.rotateZ(impulse.roll)
  if(this.film?.skyWatch&&!this.paused&&s.sound)this.sound.flyBy?.(sim.shots,camera.position,yaw)
  this.lighting()
  this.world.step(sim.distance,sim.t,this.light,this.level,drive.active)
  if(this.world.surface.visible)this.world.surface.updateWater(sim,camera.position,this.renderer)
  if(!this.exercise)this.syncBuildings()
  if(this.film||track||this.look.follow){
   this.world.clearView(camera,sim.distance,cx,cz,Math.max(.15,focus-4.5))
  }else this.world.clearView(camera,sim.distance)
  this.fort.step(sim);this.units.draw(sim,this.fx.wrecks,camera)
  this.fx.draw(sim,camera,this.light,this.fort.walker,s.barrage)
  if(this.level&&(sim.t-this.lastShadow>(this.level===1?.051:.105)*s.speed||sim.t<this.lastShadow||this.dirty)){
   this.renderer.shadowMap.needsUpdate=true;this.lastShadow=sim.t
  }
  this.renderer.render(this.scene,camera)
  this.drawOverlay()
  if(!this.clean&&!this.film&&(this.paused||sim.t-this.lastRadar>.053||sim.t<this.lastRadar)){
   this.drawRadar();this.lastRadar=sim.t
  }
 }
 drawOverlay(){
  const c=this.overlay.getContext('2d'),{w,h,sim,weather}=this
  c.clearRect(0,0,w,h)
  const overview=!this.look.vector&&!this.look.follow&&this.look.zoom>7&&this.look.elev>.85&&!this.clean&&!this.focusShot
  if(overview)drawOverview(c,this.camera,w,h,sim.enemies,this.viewYaw??this.look.yaw,sim.shots)
  else if(!this.film&&this.s.showBars&&!this.clean&&!this.exercise&&!this.focusShot){
   for(let e of sim.enemies){
    const marked=e.raid!==undefined,large=isGiant(e.kind)
    if(e.hp<=0||!large&&!marked&&(e.air||Math.hypot(e.p.x,e.p.z)>31&&e.kind!==4))continue
    if(this.camera.position.distanceToSquared(e.p)<144)continue
    project.copy(e.p);project.y+=large?(e.air?e.kind===22?8:4.7:12):e.kind===4?5.4:({11:2.74,17:3.7,24:3.3,25:4.7,26:7.6,28:4.9,29:6.32,32:3.69})[e.kind]||1.53;project.project(this.camera)
    const x=(project.x+1)*w/2,y=(1-project.y)*h/2
    if(x<0||x>w||y<0||y>h||project.z>1||project.z<0)continue
    let size=large?clamp(w*.1,78,112):(e.kind===4?2:1)*clamp(w/48,17,37)/Math.sqrt(this.look.zoom)
    if(large){
     const label=units[e.kind][0]+(e.air?' '+(e.vy>3?'↑':e.vy< -3?'↓':'·')+Math.round(e.p.y):'')
     c.save();c.font='bold 11px sans-serif';c.textAlign='center'
     c.shadowColor='#080c11';c.shadowBlur=4;c.lineWidth=2.7
     c.strokeStyle='#0a1119c9';c.strokeText(label,x,y-5);c.fillStyle='#ffe3ad';c.fillText(label,x,y-5);c.restore()
    }
    c.fillStyle='#160c08cf';c.fillRect(x-size/2-1,y-1,size+2,w<800?3.5:5)
    const chip=chipHealth(e)
    if(chip>e.hp){
     c.fillStyle='#ffe2ad';c.fillRect(x-size/2,y,size*chip/e.max,w<800?1.5:2.6)
    }
    c.fillStyle=marked?'#ffcd57':large||e.kind===4?'#ff9b32':'#ed5141';c.fillRect(x-size/2,y,size*e.hp/e.max,w<800?1.5:2.6)
   }
  }
  if(!this.film&&!overview&&!this.clean&&!this.exercise&&!this.focusShot&&!sim.repair){
   this.fx.readout.draw(c,this.camera,w,h,this.s.damageText,this.reducedMotion?.matches)
   const pose=drivePose(sim)
   for(const a of sim.guns){
    const fixing=sim.bay.drones.some(d=>d.id===a.id&&d.work)
    if(!a.built||a.deploy||a.swap||(!fixing&&!a.disabled)||(!this.look.service&&this.look.zoom>1.8))continue
    deckPoint(project.set(a.x,a.y+.84,a.z),pose).project(this.camera)
    if(Math.abs(project.z)>1)continue
    const x=(project.x+1)*w/2,y=(1-project.y)*h/2
    const size=this.look.service?52:24
    c.fillStyle='#061416e8';c.fillRect(x-size/2-1,y-1,size+2,6)
    c.fillStyle=a.disabled?'#ff6349':'#62ffcb'
    c.fillRect(x-size/2,y,Math.max(a.disabled?2:0,size*a.hp/a.maxHp),4)
   }
  }
  if(sim.lastBuild&&!this.clean&&!this.film&&!this.exercise&&!this.focusShot){
   const {stage,age}=sim.lastBuild
   const pose=drivePose(sim)
   c.save()
   c.lineWidth=1.65;c.shadowColor='#080c11';c.shadowBlur=3;c.strokeStyle='#ffdc8a'
   for(const [i,id] of stage.ids.entries()){
    const p=hardpoints[id],t=(age-i*.057)/3.2
    if(t<0||t>=1)continue
    deckPoint(project.set(p.x,p.y+.53+Math.min(1,t*2),p.z),pose).project(this.camera)
    if(Math.abs(project.z)>1)continue
    const x=(project.x+1)*w/2,y=(1-project.y)*h/2
    const r=(p.size===0?13:8)*(1+.44*t)
    c.globalAlpha=Math.min(1,t*8,(1-t)*3.1)
    c.beginPath()
    for(let k=0;k<3;k++){
     const a=k*2*PI/3+3.3*t
     c.moveTo(x+r*cos(a),y+r*sin(a));c.arc(x,y,r,a,a+1.24)
    }
    c.stroke()
   }
   c.restore()
  }
  if(this.marker&&!this.focusShot){
   const {ids,id}=this.marker
   c.save()
   for(const j of ids){
    const p=hardpoints[j],active=j===id
    deckPoint(project.set(p.x,p.y+.5,p.z),drivePose(sim)).project(this.camera)
    if(Math.abs(project.z)>1)continue
    const x=(project.x+1)*w/2,y=(1-project.y)*h/2
    const r=active?17:8
    c.lineWidth=active?2.45:1.75;c.shadowColor='#080a11';c.shadowBlur=3
    c.strokeStyle=active?'#ffda78':'#79e5ee'
    c.beginPath()
    for(let i=0;i<4;i++){const a=i*PI/2;c.moveTo(x+r*cos(a+.17),y+r*sin(a+.17));c.arc(x,y,r,a+.17,a+PI/2-.17)}
    c.stroke()
    if(active){
     c.beginPath();c.moveTo(x-11,y-11);c.lineTo(x-28,y-28);c.lineTo(x-63,y-28);c.stroke()
     c.fillStyle='#14171df5';c.fillRect(x-63,y-50,36,21)
     c.fillStyle='#ffdc8c';c.font='bold 14px sans-serif';c.textAlign='center'
     c.fillText(String(id+1).padStart(2,'0'),x-45,y-34)
    }
   }
   c.restore()
  }
  if(['阵雨','飘雪','风沙'].includes(weather)){
   const snow=weather==='飘雪',sand=weather==='风沙'
   c.strokeStyle=snow?'#fffefed1':sand?'#ffc07862':'#ceedff73';c.lineWidth=snow?2:1
   c.beginPath()
   for(let i=0;i<Math.min(1100,w*.71);i++){
    let f=(i*17.82%29)/29+.39,t=sim.t*f
    let x=((i*1037.48+(sand?490:92)*t+sin(t)*26)%w),y=(i*801.13+(snow?67:sand?23:675)*t)%h
    c.moveTo(x,y);c.lineTo(x+(snow?1:sand?9:2)*f,y+(snow?1.48:sand?.9:12)*f)
   }
   c.stroke()
  }
 }
 drawRadar(){
  const c=this.radar?.getContext('2d');if(!c)return
  const t=this.sim.t*1.24,ang=this.viewYaw??this.look.yaw
  c.clearRect(0,0,320,320);c.save();c.translate(160,160)
  let g=c.createConicGradient(t,0,0)
  g.addColorStop(0,'#52ffdd00');g.addColorStop(.85,'#52ffdd00');g.addColorStop(1,'#43ffd98c')
  c.fillStyle=g;c.beginPath();c.arc(0,0,146,0,TAU);c.fill()
  c.strokeStyle='#7edcc99e';c.lineWidth=1.6
  for(let r of [43,87,129,148]){
   c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()
  }
  for(let a=0;a<4;a++){
   c.beginPath();c.moveTo(0,0);c.lineTo(0,148);c.stroke()
   c.fillStyle='#c6fce3'
   for(let r of [43,87,129,148])c.fillRect(-3,r-1,6,2.4)
   c.rotate(PI/2)
  }
  for(let a=0;a<72;a++){
   c.fillStyle=a%9?'#9ba294':'#f9dfad';c.fillRect(-1.1,150,2.2,a%9?3:8);c.rotate(TAU/72)
  }
  // +Z is the front. Rotate the blips and heading together with the
  // camera, so the top of the scope always matches the visible horizon.
  c.rotate(ang)
  for(const s of [-1,1]){
   const a=s*PI/2
   c.strokeStyle=s>0?'#ffcd79':'#7ae8f0'
   c.lineWidth=this.look.axis===s?8:4
   c.beginPath();c.arc(0,0,143,a-halfAngle,a+halfAngle);c.stroke()
   c.lineWidth=1;c.strokeStyle=s>0?'#ffcd7994':'#7ae8f08c'
   for(const f of [-1,1]){
    const u=a+f*halfAngle
    c.beginPath();c.moveTo(20*cos(u),20*sin(u));c.lineTo(141*cos(u),141*sin(u));c.stroke()
   }
  }
  const scale=140/battlefieldRadius
  for(const e of this.sim.enemies){
   let x=e.p.x*scale,y=e.p.z*scale,d=Math.max(1,Math.hypot(x,y)/140)
   const band=liveBand(e)
   c.fillStyle=contactColor(e)
   c.shadowColor=e.air?'#ceeaff':'#ef3218';c.shadowBlur=4
   c.beginPath()
   if(e.air){
    const l=isGiant(e.kind)?8.4:band==='高空'?6.1:band==='中空'?5.1:4.2
    c.save();c.translate(x/d,y/d);c.rotate(-e.turn)
    c.moveTo(0,l);c.lineTo(l*.95,-l*.66);c.lineTo(0,-l*.34);c.lineTo(-l*.95,-l*.66);c.closePath();c.restore()
   }else c.arc(x/d,y/d,e.kind===4?6:3.58,0,TAU)
   c.fill()
   if(isGiant(e.kind)){
    c.strokeStyle='#ffce80';c.beginPath();c.arc(x/d,y/d,10.6,0,TAU);c.stroke()
   }
   if(e.raid!==undefined){
    c.strokeStyle='#ffde89';c.beginPath();c.arc(x/d,y/d,7.3,0,TAU);c.stroke()
   }
  }
  c.fillStyle='white';c.shadowColor='#31f8f2';c.shadowBlur=10;c.beginPath()
  c.moveTo(0,19);c.lineTo(13,-15);c.lineTo(0,-9);c.lineTo(-13,-15);c.fill();c.restore()
 }
 destroy(){this.fx.illumination.dispose();this.world.mats.towers.dispose();this.world.surface.material.dispose();this.running=false;this.listeners.abort();clearTimeout(this.toastId);this.renderer.dispose();this.sound.destroy()}
}
