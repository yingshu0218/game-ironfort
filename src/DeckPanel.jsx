import React,{useState} from 'react'
import {Check,ChevronRight,Save,Undo2,ArrowRight,Layers3,Shield,CloudLightning,Focus} from 'lucide-react'
import {constructed,buildAt,platform} from './growth.js'
import {orders,presets,planName,deckReport,samePlan,differences,projected} from './deckPlans'
import {shortNames,decks} from './batteries'
import {stopped} from './service'
import {money} from './rules'
import {planWave} from './legions'

const badges=[Shield,Focus,CloudLightning]
const role=['舰炮节奏','中型目标','小型目标']
const nameOf=i=>'我的编组 '+(i+1)
const count=(s,a,type)=>a.reduce((n,t,j)=>n+Number(t===type&&constructed(s,j)),0)

function Heading({s}){
 const next=planWave(s.wave+1,s.map)
 return <header className="fleetHeading">
  <span>使用中 <b>{planName(s)}</b></span>
  <span>下波　{next.army.name} · {next.mode}</span>
 </header>
}
function MainWells({sim}){
 return <div className="mainWells" aria-label="四座大型炮位状态">
  {decks[0].map(id=>{
   const g=sim.guns[id]
   const state=!g.built?'Lv.'+buildAt[id]:g.deploy?'部署':g.swap?'换装':g.disabled?'停机':g.type!==1?'改装':g.kick>0?'开火':
    !g.focus?'待敌':g.window>0&&g.delay<=0?'转向':'待发'
   return <div key={id} data-state={state} title={shortNames[g.type]}>
    <b>{String(id+1).padStart(2,'0')}</b>{state}
   </div>
  })}
 </div>
}
export function Directives({game,act}){
 const {s,sim}=game
 const report=deckReport(sim),total=report.reduce((a,t)=>a+t.damage,0)
 const heavy=count(s,s.fit,1)
 return <div className="directives">
  <Heading s={s}/>
  {report.map(({name,size,ready,damage,kills},i)=>{
   const share=total?damage/total:0
   return <section className="deckOrder" key={name} data-size={i} aria-label={role[i]}>
    <header><i/><b>{name}</b><span>{ready} / {size} 在役</span>
     {i===0&&<em>三联舰炮 × {heavy}</em>}
    </header>
    <div className="orderOpts">
     {orders[i].map(([label],j)=><button key={label} aria-pressed={s.orders[i]===j}
      onClick={()=>act(()=>sim.setOrder(i,j))}>{label}</button>)}
    </div>
    <p>{!i&&heavy!==4?'当前装有 '+heavy+' 座三联舰炮。节奏设置只对已装的三联舰炮生效。':orders[i][s.orders[i]][1]}</p>
    {!i&&<MainWells sim={sim}/>}
    <div className="deckResult">
     <span>本波伤害 <b>{money(damage)}</b></span>
     <span>击毁 <b>{kills}</b></span>
     <strong>{total?(100*share).toFixed(1)+'%':'—'}</strong>
    </div>
    <div className="shareTrack"><i style={{transform:'scaleX('+share+')'}}/></div>
   </section>
  })}
  <p className="help">切换指令免费，从下一轮齐射或下次选择目标起生效。没有优先目标时自动迎击其他敌人。伤害占比只计实际扣除的敌军耐久。</p>
 </div>
}

export function Layouts({game,act,close}){
 const {s,sim}=game
 const [choice,choose]=useState(()=>presets.findIndex(p=>samePlan(s,p)))
 const [confirm,ask]=useState(-1)
 const [note,say]=useState('')
 const entries=[...presets,...s.savedPlans.map((plan,i)=>plan&&{...plan,name:nameOf(i),text:'使用保存的装备组合和三组指令。'}),
  s.beforePlan&&{...s.beforePlan,name:'上次切换前',text:'恢复上一次切换方案前的装备和指令。'}]
 const picked=entries[choice]
 const changes=picked?differences(s,picked):[]
 const select=i=>{choose(i);ask(-1);say('')}
 const remember=i=>{
  if(s.savedPlans[i]&&confirm!==i){ask(i);say('');return}
  act(()=>{
   if(!sim.storePlan(i))return
   select(3+i);say('已将当前装备与指令存入「'+nameOf(i)+'」')
  })
 }
 const apply=()=>act(()=>{
  if(!picked||!sim.applyPlan(picked))return
  if(changes.length)close()
  else{select(choice===5?-1:choice);say('已切换指令，装备保持不变')}
 })
 return <div className="layouts">
  <Heading s={s}/>
  <div className="presetRow" role="group" aria-label="推荐方案">
   {presets.map((p,i)=>{
    const Icon=badges[i]
    return <button key={p.name} aria-pressed={choice===i} onClick={()=>select(i)}>
     <Icon/>{p.name}
    </button>
   })}
  </div>
  <div className="planSaves">
   {s.savedPlans.map((p,i)=><div key={i}>
    <button disabled={!p} aria-pressed={choice===i+3} onClick={()=>select(i+3)}>
     <Layers3/>{nameOf(i)}{p?<ChevronRight/>:<small>空</small>}
    </button>
    <button aria-label={'保存当前到'+nameOf(i)} onClick={()=>remember(i)}><Save/>存入当前</button>
   </div>)}
   {s.beforePlan&&<button aria-pressed={choice===5} className="undoPlan" onClick={()=>select(5)}><Undo2/>上次切换前的配置<ChevronRight/></button>}
   {confirm>=0&&<div className="askSave">
    <span>覆盖「{nameOf(confirm)}」？</span>
    <button onClick={()=>ask(-1)}>取消</button>
    <button onClick={()=>remember(confirm)}>确认覆盖</button>
   </div>}
  </div>
  {note&&<div role="status" className="layoutFeedback"><Check/>{note}</div>}
  {picked?<PlanPreview game={game} picked={picked} apply={apply} blocked={confirm>=0}/>:<p className="help">选择方案即可预览换装内容。点“存入当前”保存正在使用的组合。</p>}
  <p className="help">仅保存武器选择和编组指令。强化、耐久和停机状态归各件武器所有。切换方案会自动保留上一套配置。</p>
 </div>
}

export function PlanPreview({game,picked,apply,blocked=false}){
 const {s,sim}=game
 const changes=differences(s,picked),same=samePlan(s,picked)
 const fit=projected(s,picked)
 const offline=fit.filter((t,i)=>constructed(s,i)&&stopped(s,i,t)).length
 return <section className="layoutPreview" aria-label="方案预览">
   <h3>{picked.name}<small>{same?'当前在用':changes.length?'换装 '+changes.length+' 座':'仅更改指令'}</small></h3>
   <p>{picked.text}</p>
   {platform(s).count<s.fit.length&&<p className="planWarning">仅调整已建成的 {platform(s).count} 座炮位。未解锁的装备会保留现有配置。</p>}
   <div className="planOrders">{orders.map((a,i)=><span key={i} data-size={i}><i/>{a[picked.orders[i]][0]}</span>)}</div>
   <div className="planChanges">
    {shortNames.map((name,type)=>{
     const now=count(s,s.fit,type),next=count(s,fit,type)
     if(!now&&!next)return null
     return <div key={type} className={now!==next?'diff':''}>
      <span>{name}</span>{now!==next&&<><small>{now}</small><ArrowRight/></>}<b>{next}</b>
     </div>
    })}
   </div>
   {offline>0&&<p className="planWarning">装上后有 {offline} 座停机，维修无人机会自动抢修。</p>}
   <button className="primary" disabled={same||sim.transforming||blocked} onClick={apply}>
    {same?'正在使用':changes.length?'应用方案 · 免费换装 '+changes.length+' 座':'应用编组指令'}
   </button>
  </section>
}
