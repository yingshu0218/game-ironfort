import {canInstall} from './growth.js'
import {hardpoints,socketSet,stock,sizes,decks} from './batteries.js'
import {isGiant} from './airspace.js'

// Orders are indexed by socket size, independent of the installed item.
// A saved layout never owns upgrades, damage, a wallet or active clocks.
export const orders=[
 [
  ['集中齐射','四座三联舰炮共用齐射窗口，每轮最多 12 发。'],
  ['交替轮射','三联舰炮按对角线分两组，第二组在半个周期后接力。']
 ],
 [
  ['自由迎击','各自迎击，兼顾来袭编队和当前目标。'],
  ['巨型优先','优先选择军团大型单位和精英，空闲时照常迎击。'],
  ['编队优先','优先追击金色标记的限时编队，争取额外钢材。']
 ],
 [
  ['分散迎击','分散火力，避开已有足够弹体飞向的目标。'],
  ['近身守卫','优先应对接近要塞的敌人，尤其是越顶机群。'],
  ['残血优先','优先追击耐久低于 35% 的敌人，空闲时照常迎击。']
 ]
]
const base=stock()
export const presets=[
 {name:'均衡巡航',text:'恢复出厂配置，兼顾各类来袭。',fit:base,orders:[0,0,0]},
 {name:'围猎巨兽',text:'强化中型副炮和重型防空，集中应对大型单位。',orders:[0,1,2],
  fit:hardpoints.map(p=>p.type===6?4:p.type===7?6:p.type===2&&Math.abs(p.z)>4?7:p.type===5&&Math.abs(p.x)<3?0:p.type)},
 {name:'天幕拦截',text:'增加高空拦截与密集弹幕，保留四座三联舰炮。',orders:[1,2,1],
  fit:hardpoints.map(p=>p.type===4?(p.family==='外舷'?7:6):p.type===0?(Math.abs(p.z)>6?8:5):p.type)}
]
export const validChoices=fit=>Array.isArray(fit)&&fit.length===hardpoints.length&&hardpoints.every((_,j)=>socketSet(j).includes(fit[j]))
export const validOrders=a=>Array.isArray(a)&&a.length===orders.length&&orders.every((list,i)=>Number.isInteger(a[i])&&!!list[a[i]])
export const validPlan=p=>!!p&&validOrders(p.orders)&&validChoices(p.fit)
export const snapshot=p=>({fit:p.fit.slice(),orders:p.orders.slice()})
// Presets are full-deck blueprints. Apply and price only usable changes,
 // leaving all future platforms at their factory loadout until construction.
export const projected=(s,p)=>s.fit.map((t,i)=>canInstall(s,i,p.fit[i])?p.fit[i]:t)
export const differences=(s,p)=>s.fit.flatMap((t,i)=>p.fit[i]===t||!canInstall(s,i,p.fit[i])?[]:[i])
export const sameOrders=(s,p)=>s.orders.every((n,i)=>n===p.orders[i])
export const samePlan=(s,p)=>sameOrders(s,p)&&differences(s,p).length===0
export const planName=s=>presets.find(p=>samePlan(s,p))?.name||
 (matchesSaved(s,0)?'我的编组 1':matchesSaved(s,1)?'我的编组 2':'自定义')
const matchesSaved=(s,i)=>s.savedPlans[i]&&samePlan(s,s.savedPlans[i])

export function prefer(score,order,size,e,distance,raid){
 if(!order)return score
 if(size===1){
  const wanted=order===1?(e.kind===4||isGiant(e.kind)):e.raid!=null&&e.raid===raid
  if(wanted)return score-104
 }
 if(size===2){
  if(order===1)return score*.065+distance
  if(e.hp<e.max*.35)return score-98
 }
 return score
}

export function deckReport(sim){
 return decks.map((ids,i)=>{
  let kills=0,damage=0,ready=0,rounds=0,size=0
  for(const id of ids){
   const t=sim.mountStats[id],g=sim.guns[id]
   if(!g.built)continue
   size++
   if(!g.disabled&&!g.swap&&!g.deploy)ready++
   kills+=t.kills;damage+=t.damage;rounds+=t.rounds
  }
  return {name:sizes[i],size,ready,damage,kills,rounds}
 })
}
