import {available,benefit,canInstall,constructed,fullDeck,masteryAt,maxXP,platform} from './growth.js'
import {readLedger,waveLimit} from './ledger.js'
import {serviceCaps,newHealth,reboot} from './service.js'
import {snapshot,validOrders,validPlan} from './deckPlans.js'
import {batteries,hardpoints,stock,tiers,maxTier,socketSet,rankAt,tierPrice} from './batteries.js'
export const maps=[
 ['翡翠平原','草甸、溪流与山地据点','晴朗','阵雨'],
 ['潮汐海岸','近海舰艇加入围攻','晴朗','海雾'],
 ['极地雪原','积雪林区与冰封高地','飘雪','晴朗'],
 ['赤金荒漠','岩丘、沙浪与旧哨所','风沙','晴朗'],
 ['钢穹都市','楼群与纵横街道','阵雨','晴朗'],
 ['灰烬废城','塌陷街区与残存高楼','阴霾','阵雨']
]
export const frames=[
 ['重型履带','耐久 +20% · 行进 0.48',1.2,.48,1],
 ['疾行轮式','受击闪避 24% · 行进 0.90',1,.9,.76],
 ['八足机甲','火力 +15% · 行进 0.62',1,.62,1]
]
export const items=[
 ['机炮','蜂巢速射机炮','小型炮位适合连续点射，可在炮位改装中选择近身守卫或残血优先。每发只伤到最先碰到的单位。'],
 ['主炮','巨鲸舰炮群','大型炮位随平台扩建从一座增加至四座，可集中齐射或分两组轮射。中型副炮独立开火，每发都有自己的落点。'],
 ['防空','天幕防空阵列','速射高炮和密集阵以直线弹幕精准点射。大口径高炮在空中爆炸，防空导弹追踪机群。'],
 ['导弹','彗尾导弹阵列','中型发射架每组连发三枚追踪弹，可在炮位改装中切换优先目标。'],
 ['装甲','复合装甲','提升要塞耐久上限及战斗中的自动修复速度。'],
 ['底盘','移动平台','随时免费更换行走机构。升级强化所有底盘的伤害减免。']
]
export const guns=batteries
export const units=[
 ['突击车',157,10,3.50,13,10],
 ['重装车',536,58,2.46,32,24],
 ['飞翼',168,9,7.44,15,12],
 ['巡航艇',464,36,3.78,27,23],
 ['攻城巨兽',3890,84,1.96,64,200],
 ['重型空艇',728,27,2.82,36,38],
 ['破阵楔车',195,24,4.7,14,12],
 ['镰翼机',102,7,8.48,14,13],
 ['六足猎蛛',139,14,4.22,13,10],
 ['蜂刺飞虫',87,6,6.42,12,10],
 ['重甲锹虫',569,53,2.57,31,26],
 ['熔炉塔车',676,52,2.31,32,31],
 ['双旋翼艇',219,15,4.59,21,17],
 ['涡轮浮车',206,18,4.44,15,13],
 ['星环飞梭',140,12,6.86,16,14],
 ['棱晶织机',387,37,2.73,19,24],
 ['双体快艇',205,14,5.91,17,16],
 ['破冰重舰',750,53,2.17,38,38],
 ['赤砧空堡',2420,49,4.76,53,134],
 ['云海母舰',3150,58,4.61,56,174],
 ['蚀日虫母',2110,34,6.1,47,131],
 ['熔炉巨像',3460,68,2.8,64,179],
 ['天环主宰',2680,44,5.55,57,152],
 ['极光巨鳐',2260,39,7.44,49,139],
 ['赤隼斥候',219,15,3.54,16,15],
 ['岩背行者',630,43,2.75,32,31],
 ['星轨织城者',1380,54,2.37,43,68],
 ['燕鳍水翼艇',119,8,6.42,12,10],
 ['长脊巡洋舰',976,48,2.82,37,44],
 ['冰冠母舰',2370,65,2.24,56,125],
 ['萤火侦察蜂',73,4,7.41,10,8],
 ['双尾强袭机',338,17,6.34,26,22],
 ['天穹方舟',2050,41,4.58,44,106]
]
export const WAVE=60,MAX=60
export const cost=(s,i)=>Math.round([380,620,470,540,410,460][i]*1.18**(s.levels[i]-3)/10)*10
export const health=s=>Math.round(10000*frames[s.chassis][2]*(1+.109*(s.levels[4]-3)))
export const regen=s=>16+3*(s.levels[4]-3)+Math.round(6*(s.regenLevel-1)+.24*(s.regenLevel-1)**2)
export const armor=s=>Math.min(.62,.10+.012*(s.levels[5]-3))
export const power=(s,i,id=null,extra=0)=>Math.round(guns[i].damage*(1+benefit(s,i)/100)*(id==null?1:1+.12*(rankAt(s,id,i)+extra))*1.126**(s.levels[guns[i].module]-3)*(s.chassis===2?1.15:1)*10)/10
export const waveBonus=w=>150+26*w
export const money=n=>Math.floor(n).toLocaleString('en-US')
export const pad=n=>String(n).padStart(2,'0')
export const clock=t=>pad(Math.floor(t/60)%24)+':'+pad(Math.floor(t%60))
export const reserves=[0,2000,5000,10000,50000]
export const priorities=['均衡','火力','防空','维修']
// Complete deck used by classic archives and standalone simulations. New
// browser campaigns and additional fleet slots always start in the first yard.
export const defaultState=()=>({...fullDeck(),priority:0,reserve:0,tally:null,history:[],orders:[0,0,0],savedPlans:[null,null],beforePlan:null,regenLevel:1,droneLevel:1,integrity:newHealth(),outages:[],
 musicVolume:72,fxVolume:78,fit:stock(),tiers:tiers(),volume:65,nightMix:false,closeups:true,levels:[3,3,3,3,3,3],map:0,chassis:0,coins:3840,wave:1,record:1,elapsed:0,hp:12000,time:16*60+11,
 autoBurst:false,cleared:0,raidGroup:-1,raidLeft:0,speed:1,cool:0,attack:0,kills:0,earned:0,fallen:0,auto:true,autoLevel:false,weather:-1,sound:false,shake:true,showBars:true,damageText:1,barrage:1,quality:'自动',last:0,breaks:0})
export function newCampaign(preferences={}){
 const s={...defaultState(),buildXP:0}
 for(const key of ['volume','musicVolume','fxVolume','sound','nightMix','closeups','shake','showBars','damageText','barrage','quality']){
  if(key in preferences)s[key]=preferences[key]
 }
 return s
}
const saveId='ironbastion-v2',dockKey=saveId+'-dock'
const keyOf=i=>i===1?saveId+'-second':saveId
let active=0
export const currentDock=()=>active
export function otherCampaign(){
 const value=localStorage.getItem(keyOf(1-active))
 return value==null?null:validateSave(JSON.parse(value))
}
export function changeDock(s){
 const slot=1-active,now=Date.now()
 const next=otherCampaign()??newCampaign(s)
 if(next.last)offline(next,(now-next.last)/1000)
 next.last=now
 // Both saves must be durable before changing the pointer. Neither slot
 // borrows the other's one-step import recovery copy.
 localStorage.setItem(keyOf(active),JSON.stringify({...validateSave(s),last:now}))
 localStorage.setItem(keyOf(slot),JSON.stringify(next))
 localStorage.setItem(dockKey,String(slot))
 active=slot
 return next
}
export function restore(){
 const state=newCampaign()
 active=0
 try{
  active=localStorage.getItem(dockKey)==='1'?1:0
  const x=JSON.parse(localStorage.getItem(keyOf(active)))
  if(x)return validateSave(x)
 }catch{}
 return state
}
export function save(s){
 try{localStorage.setItem(keyOf(active),JSON.stringify({...s,last:Date.now()}));return true}catch{return false}
}
export function offline(state,seconds){
 if(seconds<30||!Number.isFinite(seconds))return 0
 const value=Math.floor(Math.min(28800,seconds)*(90+15*state.record+4*state.levels.reduce((a,b)=>a+b,0))/60)
 state.coins+=value;state.earned+=value
 return value
}
export const weatherOf=(s,t)=>s.weather===-1?maps[s.map][2+(Math.floor(t/76)%2)]:['晴朗','阵雨','飘雪','海雾','风沙','阴霾'][s.weather]

// A narrow schema keeps a broken import from overwriting a working campaign.
const undoId=()=>keyOf(active)+'-previous'
const validInt=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max
// Versions 2.3–3.1 have 58 wells. Only the two centreline families change.
// Move even unequipped item progress and outstanding repair locks. Return
// the difference in steel for paid ranks, once, on the old shape only.
function expandDeck(x,fail){
 if(!Array.isArray(x.fit)||x.fit.length!==58)return x
 const width=batteries.length,old=58*width
 const y={...x,fit:[...x.fit,...stock().slice(58)]}
 if(Object.hasOwn(x,'tiers')){
  if(!Array.isArray(x.tiers)||x.tiers.length!==old||!x.tiers.every(n=>validInt(n,0,maxTier)))fail()
  y.tiers=x.tiers.concat(tiers().slice(old))
 }
 if(Object.hasOwn(x,'integrity')||Object.hasOwn(x,'outages')){
  if(!Array.isArray(x.integrity)||x.integrity.length!==old||!Array.isArray(x.outages)
    ||x.outages.some(n=>!validInt(n,0,old-1)))fail()
  y.integrity=x.integrity.concat(newHealth().slice(old))
  y.outages=x.outages.slice()
 }
 if(!validInt(x.coins,0,Number.MAX_SAFE_INTEGER))fail()
 for(const id of [40,41]){
  if(![1,6,7].includes(y.fit[id]))fail()
  if(y.fit[id]===1)y.fit[id]=4
  const from=width*id+1,to=width*id+4
  if(y.tiers){
   if(y.tiers[to]!==0)fail()
   for(let n=0;n<y.tiers[from];n++)y.coins+=tierPrice(1,n)-tierPrice(4,n)
   y.tiers[to]=y.tiers[from];y.tiers[from]=0
  }
  if(y.integrity){
   if(y.integrity[to]!==1||y.outages.includes(to))fail()
   y.integrity[to]=y.integrity[from];y.integrity[from]=1
   y.outages=y.outages.map(n=>n===from?to:n)
  }
 }
 return y
}
export function validateSave(x){
 const fail=()=>{throw new Error('存档内容不完整或数值无效')}
 if(!x||!Array.isArray(x.levels)||x.levels.length!==6||!x.levels.every(n=>validInt(n,3,MAX)))fail()
 x=expandDeck(x,fail)
 const s=defaultState()
 readLedger(s,x,fail)
 if(Object.hasOwn(x,'orders')){
  if(!validOrders(x.orders))fail()
  s.orders=x.orders.slice()
 }
 if(Object.hasOwn(x,'savedPlans')){
  if(!Array.isArray(x.savedPlans)||x.savedPlans.length!==2)fail()
  for(let i=0;i<2;i++){
   const p=x.savedPlans[i]
   if(p===null)continue
   if(!validPlan(p))fail()
   s.savedPlans[i]=snapshot(p)
  }
 }
 if(Object.hasOwn(x,'beforePlan')&&x.beforePlan!==null){
  if(!validPlan(x.beforePlan))fail()
  s.beforePlan=snapshot(x.beforePlan)
 }
 for(const key of Object.keys(s)){
  if(['buildXP','training','history','tally','levels','fit','tiers','integrity','outages','orders','savedPlans','beforePlan'].includes(key))continue
  if(!(Object.hasOwn(x,key))){
   if(!['barrage','damageText','priority','reserve','autoBurst','cleared','raidGroup','raidLeft','volume','nightMix','closeups','regenLevel','droneLevel','musicVolume','fxVolume'].includes(key))fail()
   continue
  }
  if(typeof s[key]!==typeof x[key]||(typeof s[key]==='number'&&!Number.isFinite(x[key])))fail()
  s[key]=x[key]
 }
 if(!validInt(s.barrage,0,2)||!validInt(s.damageText,0,2)||!reserves.includes(s.reserve)||!validInt(s.priority,0,priorities.length-1))fail()
 if(Object.hasOwn(x,'buildXP')){
  if(!Number.isFinite(x.buildXP)||x.buildXP<0||x.buildXP>maxXP)fail()
  s.buildXP=x.buildXP
 }
 if(Object.hasOwn(x,'training')){
  if(!Array.isArray(x.training)||x.training.length!==guns.length)fail()
  for(let i=0;i<guns.length;i++){
   const n=x.training[i]
   if(!Number.isFinite(n)||n<0||n>masteryAt.at(-1))fail()
  }
  s.training=x.training.slice()
 }
 s.levels=x.levels.slice()
 for(const v of [s.volume,s.musicVolume,s.fxVolume])if(!validInt(v,0,100))fail()
 for(const [key,cap] of Object.entries(serviceCaps))if(!validInt(s[key],1,cap))fail()
 if(Object.hasOwn(x,'integrity')||Object.hasOwn(x,'outages')){
  const {integrity:v,outages:a}=x
  if(!Array.isArray(v)||v.length!==s.integrity.length||!Array.isArray(a)||a.length>v.length||new Set(a).size!==a.length)fail()
  for(const j of a)if(!validInt(j,0,v.length-1)||v[j]>=reboot)fail()
  for(let j=0;j<v.length;j++)if(!Number.isFinite(v[j])||v[j]<0||v[j]>1||(!v[j]&&!a.includes(j)))fail()
  s.integrity=v.slice();s.outages=a.slice()
 }
 for(const key of ['fit','tiers'])if(Object.hasOwn(x,key)){
  const a=x[key]
  if(!Array.isArray(a)||a.length!==s[key].length)fail()
  for(let i=0;i<a.length;i++){
   if(key==='fit'?!socketSet(i).includes(a[i]):!validInt(a[i],0,maxTier))fail()
  }
  s[key]=a.slice()
 }
 if(s.buildXP<maxXP){
  const cap=platform(s).cap
  for(const [id,type] of s.fit.entries()){
   if(constructed(s,id)?!canInstall(s,id,type):type!==hardpoints[id].type)fail()
   for(let t=0;t<guns.length;t++){
    const j=id*guns.length+t
    if(s.tiers[j]>cap||(!canInstall(s,id,t)&&(s.tiers[j]||s.integrity[j]!==1)))fail()
   }
  }
  if(s.training.some((n,i)=>n>0&&!available(s,i)))fail()
 }
 for(const key of ['coins','kills','earned','fallen','breaks','cleared','last'])if(!validInt(s[key],0,Number.MAX_SAFE_INTEGER))fail()
 if(!validInt(s.wave,1,waveLimit)||!validInt(s.record,s.wave,waveLimit)||!validInt(s.map,0,maps.length-1)
  ||!validInt(s.chassis,0,frames.length-1)||!validInt(s.speed,1,3)||!validInt(s.weather,-1,5)
  ||!['自动','流畅','精细'].includes(s.quality)||s.time<0||s.time>=1440||s.elapsed<0||s.elapsed>=WAVE
  ||s.attack<0||s.attack>8||s.cool<0||s.cool>30||s.hp<0||s.hp>health(s)+.01
  ||!validInt(s.raidLeft,0,9)||!validInt(s.raidGroup,-1,2))fail()
 return s
}
export const archiveLimit=32000
export function archiveOf(s){
 return JSON.stringify({game:'Iron-Bastion',format:1,progress:validateSave({...s,last:Date.now()})})
}
export function readArchive(data){
 if(typeof data!=='string'||data.length>archiveLimit)throw new Error('请选择钢铁要塞存档')
 let x
 try{x=JSON.parse(data)}catch{throw new Error('无法识别这个文件')}
 if(x?.game==='Iron-Bastion'&&x.format===1)return validateSave(x.progress)
 if(x?.levels)return validateSave(x)
 throw new Error('请选择钢铁要塞存档')
}
export function previousGame(){
 try{return readArchive(localStorage.getItem(undoId()))}catch{return null}
}
export function replaceGame(current,candidate){
 const s=validateSave(candidate)
 const now=Date.now()
 if(s.last)offline(s,(now-s.last)/1000)
 s.last=now
 localStorage.setItem(undoId(),archiveOf(current))
 localStorage.setItem(keyOf(active),JSON.stringify(s))
 return s
}
