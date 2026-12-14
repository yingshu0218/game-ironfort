import React from 'react'
import {shortNames} from './batteries'
import {hitRate} from './projectiles'
import {flightCounts} from './skyfire'
import {money} from './rules'

export function AirStats({sim}){
 const {active,passed}=flightCounts(sim)
 return <section className="airStats" aria-label="防空弹幕明细">
  <header><span>在空 <b>{active}</b></span><span>已飞越 <b>{passed}</b></span><span>后续命中 <b>{sim.followOn}</b></span></header>
  <div className="airRow"><span>炮种</span><span>命中 / 已结算</span><span>命中率</span></div>
  {[5,8,2,6].map(type=>{
   const row=sim.airGuns[type],hits=row.direct+row.burst,total=hits+row.miss
   return <div key={type} className={'airRow skyGun'+type}>
    <span><i/>{shortNames[type]}</span><span>{money(hits)} / {money(total)}</span><strong>{hitRate(row)}</strong>
   </div>
  })}
  <small>飞过原目标位置的炮弹仍在飞行，击中后方飞机才算命中。命中率只计已结算的对空炮弹，不含导弹。</small>
 </section>
}
