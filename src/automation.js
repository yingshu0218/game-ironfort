import {cost,items,MAX} from './rules.js'
import {serviceCaps,serviceCost} from './service.js'

// The score is measured in levels purchased. A limited head start lets
// other modules catch up even when a priority remains selected all night.
const focus=[[],[1,0,3],[2],['droneLevel','regenLevel']]
const serviceNames={regenLevel:'要塞自愈',droneLevel:'维修无人机'}
export const hints=['八项模块轮流升级，同等进度优先选花费少的。','优先强化主炮、机炮和导弹。','优先强化防空阵列，提升整组防空火力。','优先升级维修无人机和要塞自愈。']
export function nextUpgrade(s){
 const order=focus[s.priority]
 const list=[]
 const offer=(id,level,base,price,name)=>{
  const rank=order.indexOf(id)
  list.push({id,level,price,name,score:level-base-(rank<0?0:3-rank*.14)})
 }
 s.levels.forEach((level,i)=>{
  if(level<MAX)offer(i,level,3,cost(s,i),items[i][0])
 })
 for(const key of Object.keys(serviceCaps)){
  if(s[key]<serviceCaps[key])offer(key,s[key],1,serviceCost(s,key),serviceNames[key])
 }
 // Fund the selected item before buying anything else. This prevents
 // many cheap purchases from starving an expensive repair milestone.
 return list.sort((a,b)=>a.score-b.score||a.price-b.price)[0]
}
export function batchQuote(s,count=5){
 const copy={...s,levels:s.levels.slice()},steps=[]
 for(let i=0;i<count;i++){
  const q=nextUpgrade(copy)
  if(!q||copy.coins-q.price<s.reserve)break
  copy.coins-=q.price
  if(typeof q.id==='number')copy.levels[q.id]++
  else copy[q.id]++
  steps.push(q)
 }
 return {steps,price:s.coins-copy.coins,remaining:copy.coins}
}
export function spend(sim,quote){
 const s=sim.state
 if(sim.intro||sim.practice||!s.autoLevel||!quote.steps.length||s.coins-quote.price<s.reserve)return false
 // A live battle may have upgraded a module since the last UI refresh.
 // Recheck the whole displayed purchase before touching the first item.
 const now=batchQuote(s,quote.steps.length)
 if(now.price!==quote.price||now.steps.some((q,i)=>q.id!==quote.steps[i].id||q.level!==quote.steps[i].level))return false
 for(const q of now.steps){
  if(typeof q.id==='number')sim.level(q.id)
  else sim.bay.upgrade(q.id)
 }
 sim.lastUpgrade=now
 sim.upgradeTimer=5
 return true
}
