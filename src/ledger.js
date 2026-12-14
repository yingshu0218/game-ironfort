import {snapshot,validPlan} from './deckPlans.js'

// One compact running total survives a reload. Only completed attempts
// carry a layout. Neither record can restore an inventory or change rewards.
// Wave numbers outlive the old 1,000-wave archive boundary.
export const logSize=6,waveLimit=Number.MAX_SAFE_INTEGER
export const total=a=>a.reduce((x,y)=>x+y,0)
export function running(s){
 if(!s.tally||s.tally.wave!==s.wave){
  s.tally={wave:s.wave,map:s.map,start:Math.min(60,Math.max(0,Math.round(s.elapsed))),
   kills:[0,0,0],damage:[0,0,0],steel:0,loss:0,giants:0,raids:0,moved:false,changed:false}
 }
 if(s.tally.map!==s.map){s.tally.moved=true;s.tally.map=s.map}
 return s.tally
}
export function archiveWave(sim,won,max){
 const s=sim.state
 if(sim.practice||sim.intro||!s.tally)return
 const row={...s.tally,won,hp:Math.round(100*Math.max(0,Math.min(1,s.hp/max))),
  end:won?60:Math.min(60,Math.round(s.elapsed)),
  plan:snapshot(s),loss:Math.round(s.tally.loss),damage:s.tally.damage.map(Math.round)}
 s.history=[row,...s.history].slice(0,logSize)
 s.tally=null
}
function checked(row,complete,fail){
 const range=(v,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Number.isInteger(v)&&v>=lo&&v<=hi
 const triple=(a,decimal)=>Array.isArray(a)&&a.length===3&&
  [0,1,2].every(i=>range(a[i])||decimal&&Number.isFinite(a[i])&&a[i]>=0&&a[i]<Number.MAX_SAFE_INTEGER)
 if(!row||!range(row.wave,1,waveLimit)||!range(row.map,0,5)||!range(row.start,0,60)
   ||!triple(row.kills,false)||!triple(row.damage,!complete)||!range(row.steel)||!range(row.giants)
   ||!range(row.raids,0,2)||!Number.isFinite(row.loss)||row.loss<0||row.loss>Number.MAX_SAFE_INTEGER
   ||typeof row.changed!=='boolean'||typeof row.moved!=='boolean')fail()
 const {wave,map,start,kills,damage,steel,loss,giants,raids,moved,changed}=row
 const copy={wave,map,start,kills:kills.slice(),damage:damage.slice(),steel,loss,giants,raids,moved,changed}
 if(!complete)return copy
 if(typeof row.won!=='boolean'||!range(row.end,start,60)||!range(row.hp,0,100)||!validPlan(row.plan))fail()
 return {...copy,won:row.won,end:row.end,hp:row.hp,plan:snapshot(row.plan)}
}
export function readLedger(s,x,fail){
 if(Object.hasOwn(x,'history')){
  if(!Array.isArray(x.history)||x.history.length>logSize)fail()
  s.history=Array.from(x.history,row=>checked(row,true,fail))
 }
 if(x.tally!=null){
  s.tally=checked(x.tally,false,fail)
  if(s.tally.wave!==x.wave)fail()
 }
}
