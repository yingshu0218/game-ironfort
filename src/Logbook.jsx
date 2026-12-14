import React,{useState} from 'react'
import {History,Layers3} from 'lucide-react'
import {maps,money,pad} from './rules'
import {total} from './ledger'
import {planWave} from './legions'
import {sizes} from './batteries'
import {orders,planName,samePlan} from './deckPlans'
import {PlanPreview} from './DeckPanel'

function Result({row,game,close,act}){
 const [inspect,preview]=useState(null)
 const {s,sim}=game
 const plan=row.plan
 const campaign=planWave(row.wave,row.map)
 const value=total(row.damage)
 const name=planName({...plan,savedPlans:s.savedPlans})
 const same=samePlan(s,plan)
 const apply=()=>act(()=>{
  if(!sim.applyPlan(plan))return
  if(sim.transforming)close()
  else preview(null)
 })
 const picked={...plan,name:'第 '+row.wave+' 波 · '+name,text:'只恢复该波结束时的炮位装备和指令。强化、耐久和资源沿用当前战役。'}
 if(inspect===row)return <div className="layouts">
  <PlanPreview game={game} picked={picked} apply={apply}/>
  <button className="line" onClick={()=>preview(null)}>返回战报</button>
 </div>
 return <section className="logDetail" aria-label="单波战报">
  <header><b>{campaign.army.title} · {campaign.mode}</b><span>{maps[row.map][0]}</span></header>
  <div className="logMetrics">
   <div><span>击毁</span><strong>{money(total(row.kills))}</strong></div>
   <div><span>回收钢材</span><strong>+{money(row.steel)}</strong></div>
   <div><span>剩余耐久</span><strong>{row.hp}%</strong></div>
  </div>
  <div className="logMinor">
   <span>大型及精英 <b>{row.giants}</b></span><span>击退编队 <b>{row.raids}</b></span><span>承伤 <b>{money(row.loss)}</b></span>
  </div>
  <div className="logComposition"><b>{name}</b><span>{row.changed?'波中有调整':'结束时的编组'}</span></div>
  {sizes.map((label,i)=>{
   const share=value?row.damage[i]/value:0
   return <div key={label} data-size={i} className="logDeck">
    <div><b>{label}</b><span>{orders[i][plan.orders[i]][0]}</span><span>{money(row.damage[i])} 伤害</span><strong>{Math.round(100*share)}%</strong></div>
    <div className="shareTrack"><i style={{transform:'scaleX('+share+')'}}/></div>
   </div>
  })}
  {(row.start>0||row.moved||!row.won)&&<p className="logCaption">
   {row.moved?'中途转移战区，显示最后抵达的战区。':''}
   {row.start>0?'从第 '+row.start+' 秒开始记录。':''}
   {!row.won?'第 '+row.end+' 秒失守。':''}
  </p>}
  <button className="line recall" onClick={()=>preview(row)}><Layers3/>{same?'查看配置 · 当前在用':'预览并复用这套编组'}</button>
 </section>
}

export function Logbook({game,act,close,children}){
 const [history,show]=useState(false)
 const [selected,select]=useState(null)
 const rows=game.s.history
 const current=rows.includes(selected)?selected:rows[0]
 return <>
  <div className="yardTabs" role="group" aria-label="战报类别">
   <button aria-pressed={!history} onClick={()=>show(false)}>本波实况</button>
   <button aria-pressed={history} onClick={()=>{show(true);select(rows[0]??null)}}>最近六波</button>
  </div>
  {!history?children:!current?<div className="emptyLog"><History/><b>等待第一份战报</b><p>每波结束时自动记录战果和炮位配置，守住或失守都会保留。</p></div>:
   <div className="battleLog">
    <div className="logChoices" role="group" aria-label="历史波次">
     {rows.map((row,i)=><button key={i} data-won={row.won} aria-pressed={row===current} onClick={()=>select(row)}>
      <b>{pad(row.wave)}</b><span>{row.won?'守住':'失守'}</span>
     </button>)}
    </div>
    <Result {...{game,act,close}} row={current}/>
    <p className="help">从左到右由新到旧。钢材含编队和守波奖励，耐久按守波修复前计算。各组按实际扣除的敌军耐久统计伤害。</p>
   </div>}
 </>
}
