import React,{useState} from 'react'
import {ArrowRight,ChevronsUp,Check,LockKeyhole,Layers3,ChevronRight,Ship,Star} from 'lucide-react'
import {batteries,hardpoints,shortNames} from './batteries'
import {currentDock,otherCampaign,money,maps} from './rules'
import {stages,platform,buildAt,learnAt,mastery,benefit,masteryAt,rushCost,clearXP,steelPerPoint} from './growth.js'
import {displayOrder} from './signatures'

const asset=file=>{
 const src='./art/'+file+'.webp'
 return globalThis.__BASTION_ART?.[src]??src
}
const berth=i=>i===0?'一号舰':'二号舰'
const pct=(s,stage,next)=>next?100*(s.buildXP-stage.xp)/(next.xp-stage.xp):100
export function PlatformKey({s,open}){
 const stage=platform(s),next=stages[stage.level]
 return <button aria-label="平台成长" className="buildKey" onClick={()=>open('growth')} title="平台成长与舰队存档 [9]">
  <span className="wordmark"><b>钢铁要塞</b><em>Lv.{stage.level}　{next?'平台成长':'成长 · 新舰'} <ChevronRight/></em>
   <i><i style={{width:pct(s,stage,next)+'%'}}/></i>
  </span>
 </button>
}

function Preview({stage,plan}){
 const added=stage.ids
 return <div className="buildDisplay">
  {plan?<svg className="expansionMap" viewBox="0 0 412 242" role="img" aria-label={'平台 '+stage.level+' 级炮位图，金色为本级新增'}>
   <path d="M37 38H99L115 24H292L310 38H362L392 83V156L362 204H310L292 218H115L99 204H37L20 163V79Z"/>
   <path d="M57 55H348L373 97V145L348 187H57L35 150V92Z"/>
   <path d="M11 121H401M206 7V235M131 48V192M282 48V192M157 85H255V157H157Z"/>
   <circle cx="206" cy="121" r="23"/><circle cx="206" cy="121" r="15"/>
   {hardpoints.map((p,id)=>{
    const newPart=added.includes(id),later=buildAt[id]>stage.level
    const radius=[11,7,5][p.size]
    return <g key={id} transform={'translate('+(206+p.z*20)+' '+(121+p.x*13)+')'} className={later?'future':newPart?'addition':'installed'}>
     {newPart&&<circle r={radius+3} className="edge"/>}
     <circle r={later?2.45:radius}/>
     {!later&&<circle r={radius*.4} className="centre"/>}
    </g>
   })}
  </svg>:<img className="buildPhoto" fetchPriority="high" src={asset('build'+stage.level)} alt={stage.name+' · 标准履带外观'}/>}
  <span className="buildStamp">LV. {String(stage.level).padStart(2,'0')}</span>
  <span className="buildCaption">{plan?'金色为本级新增':'出厂配置'}</span>
 </div>
}
function Construction({game,act,open,close,selected,preview,other}){
 const {s,sim}=game,current=platform(s),next=stages[current.level]
 const [plan,show]=useState(false)
 const stage=stages[selected-1]??next??current,cost=rushCost(s)
 const detail=batteries.map((_,t)=>stage.ids.filter(id=>hardpoints[id].type===t).length)
 const slots=stage.count
 const blocked=!!sim.transforming||sim.repair>0
 const dock=()=>open('yard')
 return <>
  <div className="buildHeading">
   <div><b>Lv.{current.level}　{current.name}</b><span>{current.count} / {hardpoints.length} 座</span></div>
   <div className="yardProgress" role="progressbar" aria-label="平台经验" aria-valuenow={Math.floor(s.buildXP)} aria-valuemin={current.xp} aria-valuemax={next?.xp??current.xp}>
    <i style={{width:pct(s,current,next)+'%'}}/>
   </div>
   <div><small>{next?'经验 '+money(s.buildXP)+' / '+money(next.xp):'平台扩建完成'}</small><small>{next?'下一级新增 '+next.ids.length+' 座':'强化上限 +'+current.cap}</small></div>
  </div>
  {!next&&<button className="dockLead" onClick={()=>open('slots')}><Ship/>{other?'切换至'+berth(1-currentDock()):'从 12 座炮位开始新舰战役'}<ChevronRight/></button>}
  <div className="buildSteps" role="group" aria-label="预览平台等级">
   {stages.map(d=><button key={d.level} aria-label={'预览平台 '+d.level+' 级'} aria-pressed={d===stage} data-ready={d.level<=current.level} onClick={()=>preview(d.level)}>
    <b>{d.level}</b>{d.level<=current.level?<Check/>:<small>+{d.ids.length}</small>}
   </button>)}
  </div>
  <div className="yardScene">
   <Preview stage={stage} plan={plan}/>
   <button onClick={()=>show(!plan)} aria-pressed={plan}><Layers3/>{plan?'看模型':'炮位图'}</button>
  </div>
  <div className="stageTitle"><b>{stage.name}</b><span>{stage.level===1?'初装':stage.level<=current.level?'已建成':money(stage.xp)+' 经验'} · {slots} 座</span></div>
  <div className="stageLoot">
   {detail.map((count,t)=>count>0&&<div key={t}>
    <img alt="" src={asset('socket'+t)}/><span>{shortNames[t]} <b>×{count}</b></span>
   </div>)}
  </div>
  <div className="stageCopy">单件强化上限 <b>+{stage.cap}</b>{stage.level>1&&stage.types.length>0&&<>　解锁 <b>{stage.types.map(t=>shortNames[t]).join('、')}</b></>}</div>
  {next?<div className="buildSpend">
   <button className="primary" aria-label="立即扩建" disabled={s.coins<cost||blocked} onClick={()=>act(()=>{if(sim.accelerate(current.level))close()})}>
    <ChevronsUp/>{blocked?'等待作业完成':s.coins<cost?'还差 '+money(cost-s.coins)+' 钢材':'立即升至 Lv.'+next.level+'　'+money(cost)+' 钢材'}
   </button>
   <div><span>下一阶段 · {next.name}</span><span>持有 {money(s.coins)} 钢材</span></div>
  </div>:<button className="primary" onClick={dock}>管理已建炮位 <ArrowRight/></button>}
  <p className="help">战斗每秒和每次击毁各得 1 经验，守住一波再得 {clearXP}。经验满时自动扩建并回复 10% 要塞耐久。也可用钢材提前升一级，每点经验 {steelPerPoint} 钢材。</p>
 </>
}

function Proficiency({game,open,visit}){
 const {s,sim}=game,stage=platform(s)
 return <>
  <p className="trainingIntro">同型炮塔共享熟练度。每星增加 5% 伤害，换装后保留。点选已装武器可前往单件强化。</p>
  <div className="trainingList">
   {displayOrder.map(type=>{
    const machines=sim.guns.filter(m=>m.built&&m.type===type)
    const n=mastery(s,type),threshold=masteryAt[n+1],xp=s.training[type]
    const lock=stage.level<learnAt[type]
    const training=sim.trainingTime[type]>0&&threshold
    const click=()=>{
     if(lock){visit(learnAt[type]);return}
     game.dockId=machines[0]?.id??hardpoints.findIndex((p,i)=>p.type===type&&buildAt[i]<=stage.level)
     open('yard')
    }
    return <button key={type} onClick={click} data-locked={lock}>
     <img alt="" src={asset('socket'+type)}/>
     <span className="trainingDetail">
      <b>{batteries[type].label}</b>
      {lock?<small>平台 Lv.{learnAt[type]} 解锁</small>:<>
       <span className="yardProgress"><i style={{width:(threshold?100*xp/threshold:100)+'%'}}/></span>
       <small>{machines.length} 座 · {threshold?(training?'积累中 ':'')+Math.floor(xp)+' / '+threshold+' 秒':'已精通'}</small>
      </>}
     </span>
     {lock?<LockKeyhole/>:<span className="stars" data-rank={n}>
      <span>{[1,2,3].map(j=><Star key={j} fill={j<=n?'currentColor':'none'}/>)}</span>
      <small>伤害 +{benefit(s,type)}%</small>
     </span>}
    </button>
   })}
  </div>
  <p className="help">累计参战 30、120 和 300 秒各升一星，炮台饰环依次变为铜、银、金。多座同时开火只计一份时间，演练不计入。</p>
 </>
}

function Slots({game,act,close,other,failed}){
 const [error,setError]=useState(false)
 const cur=currentDock()
 const swap=()=>{
  try{act(()=>{if(game.switchDock())close();else setError(true)})}catch{setError(true)}
 }
 return <div className="shipSlots">
  {[0,1].map(i=>{
   const live=i===cur,s=live?game.s:other,d=s?platform(s):stages[0]
   return <div key={i} className={'berth'+(live?' inUse':'')}>
    <img alt="" src={asset('build'+d.level)}/>
    <div><strong>{berth(i)}　{live?'出战中':failed?'暂不可用':s?'停泊中':'空船坞'}</strong>
     <b>Lv.{d.level} {d.name} · {d.count} 座</b>
     <small>{s?'第 '+s.wave+' 波 · '+maps[s.map][0]:'全新战役 · 自动存档'}</small>
    </div>
   </div>
  })}
  <button className="primary" aria-label={other?'切换舰船':'建造新舰'} disabled={failed||game.sim.transforming} onClick={swap}>
   <Ship/>{failed?'无法读取船坞':game.sim.transforming?'甲板作业中…':other?'切换至'+berth(1-cur):'建造'+berth(1-cur)+' · 免费'}
  </button>
  {(failed||error)&&<p role="status" className="autoNote">无法切换，请检查浏览器的存储权限和剩余空间。当前战役继续运行。</p>}
  <p className="help">两艘要塞的波次、钢材、武器和成长独立保存。切换前自动保存当前战役，停泊期间只回收离线钢材。导出存档只包含当前舰船。</p>
 </div>
}
export function Growth({game,act,open,close}){
 const [tab,go]=useState(0),[selected,preview]=useState(null)
 const [dock]=useState(()=>{
  try{return {other:otherCampaign()}}catch{return {failed:true}}
 })
 return <>
  <div className="yardTabs buildTabs" role="group" aria-label="成长栏目">
   {['扩建路线','武器熟练度','舰队存档'].map((name,i)=><button key={name}
    aria-pressed={i===tab} onClick={()=>go(i)}>{name}</button>)}
  </div>
  {tab===0?<Construction {...{game,act,close,selected,preview,...dock}} open={key=>key==='slots'?go(2):open(key)}/>:
   tab===1?<Proficiency {...{game,open}} visit={level=>{preview(level);go(0)}}/>:<Slots {...{game,act,close,...dock}}/>}
 </>
}
