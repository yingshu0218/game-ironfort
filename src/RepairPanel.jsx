import React,{useState} from 'react'
import {Drone,HeartPulse,Wrench,ScanEye,ChevronsUp,Cog,AudioLines,Download} from 'lucide-react'
import {condition,maxHP,fleetSize,output,serviceCost,serviceCaps,cruiseSpeed,serviceQuote,hangarLevels} from './service'
import {regen,money,pad,health} from './rules'
import {constructed,platform} from './growth.js'
import {shortNames} from './batteries'
import {Plan} from './Armory'

export function ServiceKey({game,open,act}){
 const bay=game.sim.bay
 const total=platform(game.s).count,online=game.sim.guns.filter(m=>m.built&&!m.deploy&&!m.disabled&&!m.swap).length,active=game.look.service
 const drone=bay.drones[game.look.drone]
 const lv=game.s.droneLevel,can=lv<serviceCaps.droneLevel&&game.s.coins>=serviceCost(game.s,'droneLevel')
 return <div className="serviceKeys"><button className={'serviceKey'+(online<total&&!game.sim.lastBuild?' alert':'')} aria-label={active?'退出维修跟拍':'战地维修'} title={active?'退出维修跟拍 [J]':'战地维修 [U]'} onClick={()=>active?act(()=>game.home()):open('service')}>
  <Wrench/><b>{active?'退出跟拍':'维修'}</b>
  {active?<span>{drone?.id>=0?pad(drone.id+1)+' 号炮位':'待命'}</span>:<>
   <span>{online}/{total}</span>
  </>}
 </button>
 <button className={'serviceKey droneKey'+(can?' ready':'')} aria-label="维修无人机模块" title="升级维修无人机 [7]" onClick={()=>open('drone')}>
  <Drone/><b>无人机</b><span>Lv.{lv}</span>{can&&<ChevronsUp/>}<i/><span>{bay.drones.filter(d=>d.id>=0).length}/{bay.drones.length}</span>
 </button></div>
}
function nextHangar(s){
 const next=hangarLevels[fleetSize(s)]
 return next?'Lv.'+next+' 增派 1 架':'机队已满编'
}
export function DroneModule({game,act,open,close}){
 const {s,sim}=game,key='droneLevel',lv=s[key],cap=serviceCaps[key]
 const [bulk,setBulk]=useState(false)
 const count=Math.min(bulk?5:1,cap-lv),price=serviceQuote(s,key,count),next={...s,droneLevel:lv+count}
 const jobs=sim.bay.drones,working=jobs.filter(d=>d.work).length
 const rate=q=>output(q)*fleetSize(q)
 return <div className="droneModule">
  <div className="serviceSummary"><span>等级 <strong>{lv}</strong> / {cap}</span><span>钢材 <strong>{money(s.coins)}</strong></span></div>
  <div className="hangars">{hangarLevels.map((req,i)=>
   <button key={i} className={jobs[i]?'built':next.droneLevel>=req?'planned':''} title={jobs[i]?'跟拍 '+(i+1)+' 号无人机':req+' 级解锁'}
    disabled={!jobs[i]} onClick={()=>act(()=>{game.droneView(i);close()})}>
    <Drone/><span>{jobs[i]?jobs[i].work?'作业':jobs[i].id<0?'待命':'飞行':req+'级'}</span>
   </button>)}</div>
  <div className="serviceSummary"><span>{working} 架抢修中</span><span>{nextHangar(s)}</span></div>
  {[['机队数量',fleetSize],['单机修复 / 秒',output],['机队修复上限 / 秒',rate],['飞行速度',cruiseSpeed]].map(([label,read])=>
   <div className="stat" key={label}><span>{label}</span><b>{read(s)}</b>{count>0&&<><span aria-hidden="true">→</span><strong>{read(next)}</strong></>}</div>)}
  {lv<cap&&<div className="batch">{[false,true].map(n=><button key={String(n)} aria-pressed={bulk===n} disabled={n&&lv>=cap-1} onClick={()=>setBulk(n)}>{n?'连升 '+Math.min(5,cap-lv)+' 级':'升 1 级'}</button>)}</div>}
  <button className="raise" aria-label="升级维修无人机" disabled={!count||s.coins<price} onClick={()=>act(()=>{sim.bay.upgrade(key,count);if(next.droneLevel>=cap-1)setBulk(false)})}>
   {!count?'已达最高级':s.coins<price?'还差 '+money(price-s.coins)+' 钢材':<><ChevronsUp/>升至 Lv.{next.droneLevel}　{money(price)} 钢材</>}
  </button>
  {count>0&&s.coins<price&&<p className="footNote">升至 Lv.{next.droneLevel} 共需 {money(price)} 钢材</p>}
  <button className="line" onClick={()=>open('service')}><Wrench/>查看炮位耐久与维修优先级<kbd>U</kbd></button>
  <p className="help">每架无人机独立抢修一座炮位，优先救援停机武器。点击已解锁的机位可跟拍，无人机出勤免费。</p>
 </div>
}
function UpgradeRow({game,act,kind}){
 const s=game.s,hull=kind==='regenLevel',name=hull?'要塞自愈':'维修无人机',Icon=hull?HeartPulse:Drone
 const full=s[kind]===serviceCaps[kind],next={...s,[kind]:s[kind]+1},price=serviceCost(s,kind)
 return <section className="repairUpgrade" aria-label={name}>
  <header><Icon/><b>{name}</b><strong>Lv.{s[kind]}</strong></header>
  <div>{hull?'每秒回复':'每机每秒修复'} <strong>{hull?regen(s):output(s)}</strong>{!full&&<span>升至 {hull?regen(next):output(next)}</span>}</div>
  <small>{hull?'战斗中持续回复要塞耐久':fleetSize(s)+' 架 · '+nextHangar(s)}</small>
  <button aria-label={'升级'+name} disabled={full||s.coins<price} onClick={()=>act(()=>game.sim.bay.upgrade(kind))}>
   {full?'已达最高级':<><ChevronsUp/>{s.coins<price?'需':'升级'} {money(price)} 钢材</>}
  </button>
 </section>
}
export function Service({game,act,open,close}){
 const {s,sim}=game,{bay,guns}=sim
 const jobs=bay.drones
 const built=guns.filter(m=>m.built)
 const broken=built.filter(m=>m.disabled)
 const worst=()=>built.reduce((a,b)=>condition(s,a.id)<=condition(s,b.id)?a:b).id
 const [id,pick]=useState(()=>constructed(s,game.inspectId)?game.inspectId:broken[0]?.id??worst())
 const m=guns[id],fraction=condition(s,id),target=jobs.find(d=>d.id===id)
 const status=m.deploy?'部署中':m.swap?'换装中':target?.work?'抢修中':target?'无人机在途':m.disabled?'已停机':fraction===1?'完好':'受损'
 const origin=jobs.find(d=>d.id>=0)
 const see=index=>act(()=>{game.droneView(index);close()})
 const select=id=>{game.inspectId=id;pick(id)}
 return <div className="support">
  <div className="serviceSummary"><span>要塞 <strong>{money(Math.ceil(s.hp))}</strong> / {money(health(s))}</span><span>钢材 <strong>{money(s.coins)}</strong></span></div>
  <div className="upgrades">
   <UpgradeRow game={game} act={act} kind="regenLevel"/>
   <UpgradeRow game={game} act={act} kind="droneLevel"/>
  </div>
  <button className="droneDetail" onClick={()=>open('drone')}><Drone/>无人机模块 · 查看机库与连续升级<kbd>7</kbd></button>
  <div className="fleet" aria-label="维修机队">
   {jobs.map(d=><button key={d.index} aria-label={'跟拍 '+(d.index+1)+' 号无人机'} onClick={()=>see(d.index)}>
    <Drone/><span>{d.id===-1?'待命':(d.work?'修复 ':'前往 ')+pad(d.id+1)}</span>
   </button>)}
   <button className="watch" onClick={()=>see(target?.index??origin?.index??0)}><ScanEye/>跟拍 J</button>
  </div>
  <div className="conditionKey"><b>炮位耐久</b><span>完好</span><span>受损</span><span>停机 {broken.length}</span></div>
  <Plan s={s} id={id} select={select} peers={[]} bay={bay}/>
  <div className="moduleReadout" aria-label="当前武器耐久">
   <b>{pad(id+1)} · {shortNames[m.type]}</b><span>{status}</span>
   <strong>{Math.ceil(m.hp)} / {maxHP(s,id)}</strong>
  </div>
  <div className="moduleMeter"><i style={{transform:'scaleX('+fraction+')',background:m.disabled?'#fe7957':undefined}}/></div>
  <div className="orders">
   <button onClick={()=>select(worst())}>最低耐久</button>
   <button onClick={()=>{game.dockId=id;open('yard')}}><Cog/>改装</button>
   <button disabled={fraction===1||!!m.swap} aria-pressed={bay.priority===id} onClick={()=>act(()=>bay.select(id))}>
    <Wrench/>{bay.priority===id?'取消优先':'优先维修'}</button>
  </div>
  <p className="help">点击炮位查看耐久，点击无人机跟拍。耐久耗尽时停止开火，修至 25% 复机。无人机自动抢修已装配的武器，不消耗钢材。</p>
 </div>
}
export function ServiceReport({game,open}){
 const t=game.sim.bay.totals
 return <button className="serviceReport" onClick={()=>open('service')}>
  <b><HeartPulse/>本波维修</b><span>要塞自愈 <strong>+{money(t.healed)}</strong>　武器修复 <strong>+{money(t.restored)}</strong></span>
  <span>炮位停机 {t.down} 次　复机 {t.back} 次</span>
 </button>
}
export function Mixer({game}){
 const s=game.s,score=game.sound?.score
 const state=!s.musicVolume||!s.volume?'已静音':score?.failed?'载入不完整':!score?.sources?.[0]?'正在载入':score.mode
 return <>
  <div className="nowPlaying"><AudioLines/><b>钢铁远征</b><span>{state}</span>
   {!globalThis.__BASTION_ART&&<a href="./Steel-March.mp3" download="钢铁远征.mp3" title="下载原声完整版 · 2 分 11 秒"><Download/>原声</a>}</div>
  {[['volume','主音量'],['musicVolume','游戏音乐'],['fxVolume','战斗音效']].map(([key,title])=>
   <div className="volume" key={key}><span>{title}</span>
    <input aria-label={key==='fxVolume'?'音效音量':title} type="range" min="0" max="100" step="1" value={s[key]} onChange={e=>{
     s[key]=Number(e.target.value);game.syncSound(true);game.persist();game.notify()
    }}/><strong>{s[key]}%</strong>
   </div>)}
 </>
}
