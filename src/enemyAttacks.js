import {TAU,sin,cos,clamp} from './mesh.js'
import {legions} from './legions.js'
import {armor} from './rules.js'
import {surfaceY,hullImpact} from './projectiles.js'
import {bearing} from './approaches.js'

// The guide, effects, damage model and sound mix use the same move set.
// Colour identifies the payload. A secondary glow retains the legion colour.
const ember=[1,.165,.029],sun=[1,.58,.084],blue=[.12,.62,1],ice=[.19,1,.96]
const toxin=[.42,1,.047],violet=[.77,.16,1],pink=[1,.29,.71]
const attacks=[
 ['赤链机炮','三发曳光弹紧接着飞向同一侧装甲。','chain',ember],
 ['熔芯重炮','高高抛出灼热弹芯，落地后冲击波向外扩散。','magma',sun],
 ['燕尾火箭','从两翼交替发射，拖着弯曲的烟迹俯冲。','rocket',ember],
 ['潮汐爆弹','两枚水蓝色光球错开落下，各自引发一次震荡。','tide',ice],
 ['陨星齐射','五枚陨星分批砸落，分别结算冲击范围。','meteor',ember],
 ['裂云集束弹','弹舱在空中裂开，每枚释放三颗分散坠落的子弹。','cluster',sun],
 ['震地波','沿地面推出两道弧形冲击波，越接近要塞越宽。','quake',sun],
 ['极光长矛','掠过高空时快速连发三道蓝白光矛。','lance',blue],
 ['腐蚀毒液','喷出两团毒液，附着后再腐蚀三次。','venom',toxin],
 ['螺旋蜂刺','三枚尖刺沿螺旋路线交错而来。','sting',toxin],
 ['爆裂孢囊','巨型孢囊在半空中破裂，散出三团带毒孢子。','spore',toxin],
 ['熔炉燃烧弹','两枚火球先后落下，命中后再灼烧三次。','fire',ember],
 ['雷暴电弧','悬停蓄能后，四次短促的闪电击向甲板。','arc',blue],
 ['相位刃盘','两枚旋转圆刃从左右绕出弧线，在要塞前交错。','disc',violet],
 ['星环射线','俯冲时连续扫过甲板，留下四个独立光斑。','ray',pink],
 ['棱镜折光炮','晶核在途中折射成三束碎光，也能为友军输送能量。','prism',violet],
 ['霜浪连弩','三枚冰棱贴海滑行，越过岸线时扬起水花。','surf',ice],
 ['冰川裂炮','三枚重型冰晶依次碎裂，冰刺沿落点向外绽开。','glacier',blue],
 ['双舷流火','左右浮舱交替吐出四道红色流火，划出两层交错弧线。','cinder',ember],
 ['苍穹星瀑','三道星瀑在高空展开，分成蓝白流星先后落下。','cascade',blue],
 ['寄生蜂群','两枚蜂巢分裂为荧光虫群，落下后留下短暂腐蚀。','brood',toxin],
 ['熔炉喷涌','四枚发光的炉芯在不同高度越过巨像，余火持续灼烧。','crucible',sun],
 ['星轮裂光','星轮吐出三颗紫晶，晶体沿螺旋上升后散成星束。','nova',violet],
 ['极光霜刃','两翼交替洒出四枚弯曲的霜刃，在空中交错。','rime',ice],
 ['焰羽脉冲','三束短促的红光沿肩侧交替亮起。','feather',ember],
 ['双峰熔岩','两颗熔岩弹一高一低，越过坡顶落向甲板。','caldera',sun],
 ['星轨光轮','三只紫色光轮沿交错的弧线滑行。','wheel',violet],
 ['掠浪冰针','两道冰蓝闪光在浪尖起伏，上岸后跃向装甲。','needle',ice],
 ['寒流侧击','三道青色寒流从侧舷扇形散开，再向内合拢。','current',ice],
 ['极夜冰瀑','两侧升起四簇冰瀑，依次从高空坠落。','floe',blue],
 ['飞萤闪光','成对的光点左右摆动，擦过低空。','wisp',sun],
 ['穿云梭','四枚蓝光梭沿双尾战机两翼交错飞出。','shuttle',blue],
 ['星尘之雨','三颗星尘旋转穿过云层，每颗在空中散成三束碎光。','stardust',ice]
]
const elite=[
 attacks[4],
 ['云爆星群','五轮高空爆裂，每轮分成三颗蓝白色流星。','cluster',blue],
 ['毒棘之雨','五轮孢子雨，击中后腐蚀装甲。','spore',toxin],
 ['熔金星雨','五团熔金依次坠落，余火持续灼烧。','fire',sun],
 ['星蚀棱阵','连续放出五枚晶核，在途中折射成扇形光束。','prism',violet],
 ['极夜冰瀑','连续砸落五枚重型冰晶，沿甲板迸开。','glacier',ice]
]
const describe=([name,hint,form,tint])=>({name,hint,form,tint,
 split:form==='stardust'?.59:form==='cascade'?.42:form==='brood'?.57:form==='nova'?.62:form==='cluster'?.55:form==='spore'?.68:form==='prism'?.48:0,
 dot:form==='venom'||form==='spore'||form==='brood'?'toxin':form==='fire'||form==='crucible'?'fire':null})
const normal=attacks.map(describe),boss=elite.map(describe)
export const attackOf=(k,id)=>k===4?boss[id]:normal[k]
export const pressureReport=()=>Object.fromEntries(['正面','后方','左翼','右翼'].map(label=>[label,{shots:0,loss:0,last:null}]))
export function setAttack(b,e,g,n){
 const a=b.attack=attackOf(e.kind,e.legion)
 const side=(n%2?1:-1)*e.side
 b.from=bearing(e.p);b.side=side;b.phase=(e.uid*13+n)*1.1
 const row=g.pressure[b.from]
 if(!g.intro){row.shots++;row.last=a.name}
 b.glow=legions[e.legion].trace
 const f=a.form
 if(e.kind>=24){
  const off=[.73,.85,1.77,.3,1.07,2.37,.35,1.48,6.53][e.kind-24]*side
  b.start.x+=off*cos(e.turn);b.start.z-=off*sin(e.turn);b.start.y+=off*sin(e.roll)
  b.p.copy(b.start);b.localIndex=n
 }else if(e.kind>=18){
  const off=[4.1,6.21,2.38,1.96,4.23,6.88][e.kind-18]*side
  b.start.x+=off*cos(e.turn);b.start.z-=off*sin(e.turn);b.start.y+=off*sin(e.roll)
  b.p.copy(b.start);b.localIndex=n
 }
 if(f==='rocket'||f==='surf'){
  const offset=side*(f==='rocket'?1.26:.61)
  b.start.x+=offset*cos(e.turn);b.start.z-=offset*sin(e.turn);b.p.copy(b.start)
 }
 if(!b.radius)b.end.y+=g.deck?.ride||0
 if(f==='arc'||f==='ray'){
  b.life=f==='arc'?.135:.181
  if(f==='ray')b.end.x=(n-1.5)*2.65*e.side
 }
 if(f==='lance')b.life*=.61
 b.width=f==='rocket'?side*5.3:f==='disc'?side*12:f==='tide'?side*4.85:f==='surf'?side*2.9:0
 const span=Math.hypot(b.end.x-b.start.x,b.end.z-b.start.z)||1
 b.ux=(b.end.z-b.start.z)/span;b.uz=(b.start.x-b.end.x)/span
}

// Sample the very same path for the moving mesh, its ribbons and the split.
export function incomingPoint(out,b,t,g){
 out.lerpVectors(b.start,b.end,t)
 if(t<=0||t>=1)return out
 const arc=4*t*(1-t),f=b.attack.form
 let bend=b.width*arc
 if(f==='caldera'){
  out.y+=arc*b.rise*(b.localIndex?.67:1.45)
 }else if(f==='wheel'||f==='stardust'){
  const phase=b.phase+TAU*t*(b.child?.75:1.16)
  bend=sin(phase)*arc*(f==='wheel'?9:5)
  out.y+=arc*(b.rise+3+3*cos(phase))
 }else if(f==='current'||f==='floe'||f==='shuttle'){
  bend=arc*(f==='current'?(b.localIndex-1)*11:f==='floe'?13*b.side:5*b.side)
  out.y+=arc*(b.rise+(f==='floe'?b.localIndex*3.4:2.4))
 }else if(f==='wisp'){
  bend=arc*sin(t*TAU*1.6)*2*b.side
  out.y+=arc*1.3
 }else if(f==='needle'){
  out.y+=arc*(.43+.4*sin(TAU*4*t))
 }else if(f==='cinder'){
  bend=b.side*arc*(10+3*sin(TAU*t));out.y+=arc*(b.rise+b.localIndex*2.7)
 }else if(f==='cascade'){
  bend=b.side*arc*(b.child?4:8)
  out.y+=arc*(b.child?2:11)
 }else if(f==='brood'||f==='nova'){
  const spin=b.phase+TAU*(b.child?1.33:.87)*t*b.side
  const spread=f==='brood'?3.02:7.7
  bend=sin(spin)*arc*spread;out.y+=arc*(cos(spin)*spread+(b.child?1:11))
 }else if(f==='crucible'){
  out.y+=arc*(b.rise+4.8*b.localIndex);bend=arc*b.side*5.2
 }else if(f==='rime'){
  bend=13*b.side*sin(t*TAU)*arc
  out.y+=arc*(7.8*cos(t*TAU+b.side)+5.5)
 }else if(f==='quake'||f==='surf'){
  const rise=clamp((t-.75)*4)
  out.y=(surfaceY(out,g)+(f==='surf'?.34:.24))*(1-rise)+b.end.y*rise
 }else if(f==='sting'){
  const phase=TAU*t*2+b.phase
  bend=sin(phase)*arc*1.83
  out.y+=cos(phase)*arc*1.17+1.26*arc
 }else if(f==='cluster'&&!b.child){
  out.y+=arc*b.rise*1.55
 }else if(f!=='arc'&&f!=='ray'&&f!=='prism'){
  out.y+=arc*b.rise
 }
 out.x+=b.ux*bend;out.z+=b.uz*bend
 return out
}

function apply(g,b,amount){
 const damage=amount*(1-armor(g.state))
 if(!g.intro)g.pressure[b.from].loss+=damage
 g.state.hp-=damage
 g.bay.impact(b,damage)
}
function pulse(g,h,dt){
 h.age+=dt
 while(h.left&&h.age+1e-8>=(4-h.left)*h.interval){
  h.left--
  apply(g,h,h.tick)
  g.emit('affliction',h)
 }
}
export function tickFields(g,dt){
 for(let i=g.fields.length-1;i>=0;i--){
  const field=g.fields[i]
  pulse(g,field,dt)
  if(!field.left)g.fields.splice(i,1)
 }
}
function land(g,b,over){
 b.p.copy(b.end)
 b.hull=b.radius?hullImpact(b,g):Number(!b.evaded)
 if(b.hull){
  if(b.radius&&b.p.y>2)b.p.y+=g.deck?.ride||0
  const damage=b.damage*b.hull
  const effect=b.attack.dot
  const delay=effect==='fire'?.48:effect==='toxin'?.54:0
  apply(g,b,damage*(1-delay))
  if(delay){
   const h={p:b.p.clone(),radius:b.radius,from:b.from,effect,attack:b.attack,age:0,left:3,interval:effect==='fire'?.45:.61,tick:damage*delay/3}
   pulse(g,h,over)
   if(h.left)g.fields.push(h)
  }
 }
 if(b.hull||b.radius)g.emit('impact',b,.5)
}

// One carrier becomes three independently resolved fragments. A hit by
// every fragment still has the same upper damage bound as the carrier.
export function advanceAttack(g,b){
 const t=clamp(b.age/b.life),a=b.attack
 if(a.split&&!b.child&&t>=a.split){
  const at=a.split*b.life,age=b.age-at
  incomingPoint(b.p,b,a.split,g)
  g.emit('divide',b)
  const angle=b.phase+g.incomingRandom()*.62
  for(let n=0;n<3;n++){
   const theta=angle+n*TAU/3,r=(.78+g.incomingRandom()*.54)*(a.form==='spore'?3.45:4.71)
   const start=b.p.clone(),end=b.end.clone()
   end.x+=b.evaded?Math.sign(end.x)*Math.abs(r*cos(theta)):r*cos(theta)
   end.z+=r*sin(theta)
   const life=(b.life-at)*(.93+n*.074)
   const h={...b,child:true,start,p:start.clone(),age,life,end,phase:theta,rise:a.form==='prism'?0:b.rise*.17,
    radius:b.radius*.72,width:sin(theta)*(a.form==='prism'?0:2.84),damage:b.damage/3}
   if(!advanceAttack(g,h))g.shots.push(h)
  }
  return true
 }
 if(t>=1){land(g,b,b.age-b.life);return true}
 incomingPoint(b.p,b,t,g)
 return false
}
