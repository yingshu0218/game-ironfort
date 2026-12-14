import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {newCampaign,defaultState,validateSave,archiveOf,readArchive,save,restore,changeDock,
 currentDock,otherCampaign,replaceGame,previousGame,power,waveBonus,WAVE} from '../src/rules.js'
import {stages,learnAt,platform,maxXP,rushCost,mastery,constructed,clearXP,canInstall} from '../src/growth.js'
import {hardpoints,socketPeers,socketSet,rankAt} from '../src/batteries.js'
import {deckReport,presets,projected,snapshot} from '../src/deckPlans.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {straitDrill} from '../src/strait.js'
import {Engine} from '../src/engine.js'
import {fortress} from '../src/fortress.js'
import {slot} from '../src/service.js'

const live=g=>g.guns.filter(m=>m.built)
const settle=g=>g.assemble(5)
function withSaves(check){
 const files=new Map()
 globalThis.localStorage={getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v)}
 try{restore();check(files)}finally{delete globalThis.localStorage}
}
test('First visit starts a small platform. Every later deck adds distinct physical mounts',()=>{
 withSaves(()=>{
  const s=restore(),g=new Simulation(s)
  assert.equal(s.buildXP,0)
  assert.deepEqual(stages.flatMap(t=>t.ids).sort((a,b)=>a-b),Object.keys(hardpoints).map(Number))
  const base=g.guns[9]
  for(const [i,count] of [12,20,28,36,45,53,62,72].entries()){
   const t=stages[i]
   if(i)g.grow(t.xp-s.buildXP)
   assert.equal(g.platform,t)
   assert.equal(live(g).length,count)
   assert.equal(live(g).filter(m=>m.type===1).length,[1,1,2,2,3,3,4,4][i])
   for(const m of live(g))assert.ok(canInstall(s,m.id,m.type))
   assert.equal(g.guns[9],base)
   if(i)assert.ok(t.ids.every(j=>g.guns[j].deploy>0))
   settle(g)
   assert.equal(deckReport(g).reduce((n,r)=>n+r.ready,0),count)
   assert.equal(platform(readArchive(archiveOf(s))),t)
  }
  assert.equal(Math.max(...learnAt),6)
  assert.equal(rushCost(s),0)
 })
})
test('Sealed and deploying positions cannot shoot, absorb wear, refit, or receive upgrades',()=>{
 const s=newCampaign(),g=new Simulation(s),before=JSON.stringify(s)
 assert.equal(g.equip(9,7),false)
 assert.equal(g.equip(56,0),false)
 assert.equal(g.tune(56),false)
 g.bay.hurt(56,1000);assert.equal(g.bay.select(56),false)
 g.shoot(g.guns[56])
 assert.equal(g.shots.length,0);assert.equal(JSON.stringify(s),before)
 assert.ok(g.equip(1,5,true));g.workshop(5)
 for(const i of socketPeers(1))assert.equal(s.fit[i],constructed(s,i)?5:0)
 assert.ok(g.tune(1,true));assert.ok(g.tune(1,true))
 assert.equal(g.tune(1,true),false)
 const wallet=s.coins
 assert.equal(g.accelerate(2),false);assert.equal(s.coins,wallet)
 const price=rushCost(s)
 assert.ok(g.accelerate(1));assert.equal(s.coins,wallet-price)
 assert.equal(g.accelerate(1),false)
 assert.equal(g.tune(4),false)
 g.bay.hurt(4,1000);g.shoot(g.guns[4])
 assert.equal(g.shots.length,0);assert.equal(s.outages.length,0)
 settle(g);s.coins=10000;assert.equal(s.fit[2],0)
 assert.ok(g.tune(1));assert.equal(rankAt(s,1),3)
 assert.equal(g.tune(1),false)
})
test('Layout changes and ranks respect the current platform, including stored full layouts',()=>{
 for(const t of stages){
  const s={...newCampaign(),buildXP:t.xp},g=new Simulation(s)
  for(const p of presets){
   const fit=projected(s,p)
   g.applyPlan(p)
   assert.deepEqual(s.fit,fit)
   for(const [j,gp] of g.guns.entries()){
    if(!gp.built){
     assert.equal(gp.swap,null)
     assert.equal(s.fit[j],hardpoints[j].type)
    }else{
     assert.ok(learnAt[gp.type]<=t.level)
     assert.ok(socketSet(j).includes(gp.type))
    }
   }
   g.workshop(5);validateSave(s)
  }
 }
})
test('Mastery accrues once per engaged family, carries over refits, and is isolated from exercises',()=>{
 const s=newCampaign(),g=new Simulation(s),base=power(s,0)
 const target=g.enemies.find(e=>!e.air)
 for(const gun of live(g).filter(m=>m.type===0)){gun.focus=target;g.shoot(gun)}
 g.train(.4);g.train(1)
 assert.equal(s.training[0],1)
 assert.equal(s.training[1],0)
 s.training[0]=29.9;g.trainingTime[0]=1;g.train(.2)
 assert.equal(mastery(s,0),1);assert.ok(power(s,0)>base)
 const xp=s.training[0]
 g.equip(1,5);g.workshop(4);g.equip(1,0);g.workshop(4)
 assert.equal(s.training[0],xp)
 const before=JSON.stringify(s)
 for(const demo of [airDrill(g),airDrill(g,undefined,true),straitDrill(g)]){
  assert.equal(live(demo).length,72);assert.equal(demo.accelerate(1),false)
  for(let i=0;i<60;i++)demo.advance(.03)
  assert.ok(demo.state.training.every(t=>!t))
 }
 assert.equal(JSON.stringify(s),before)
 const intro=new Simulation(newCampaign(),()=>{},true)
 for(let i=0;i<90;i++)intro.advance(.03)
 assert.equal(intro.state.buildXP,0)
 assert.ok(intro.state.training.every(t=>!t))
})
test('A checkpoint contains both rewards and the next army, including an expansion exactly at clearance',()=>{
 withSaves(()=>{
  const s={...newCampaign(),elapsed:WAVE-.015,speed:3,buildXP:16}
  const coins=s.coins,g=new Simulation(s)
  const messages=[],shell={s,sim:g,fx:{step(){}},persist(){assert.ok(save(s))},toast(m){messages.push(m)}}
  const tick=()=>Engine.prototype.advance.call(shell,.025)
  tick()
  const saved=restore()
  assert.equal(g.plan.wave,2);assert.ok(g.enemies.length)
  assert.equal(s.wave,2);assert.equal(s.record,2)
  assert.equal(s.coins,coins+waveBonus(1))
  assert.ok(Math.abs(s.buildXP-16-clearXP-.025)<1e-6)
  assert.equal(platform(saved).level,2)
  assert.equal(saved.wave,2);assert.equal(saved.history[0].won,true)
  assert.equal(saved.coins,s.coins);assert.equal(saved.speed,3)
  assert.equal(messages.length,1);assert.match(messages[0],/第 2 波开战/)
  const resumed=new Simulation(saved)
  resumed.advance(.03)
  assert.equal(saved.history.length,1);assert.equal(saved.coins,s.coins)
  assert.equal(live(resumed).length,20)
  for(let n=0;n<160;n++)tick()
  assert.equal(g.lastBuild,null);assert.ok(s.elapsed>4)
  assert.equal(s.history.length,1)
  assert.ok(g.shots.length>0)
 })
})
test('Consecutive victories continue automatically with current equipment, jobs, experience and no duplicate payout',()=>{
 const s=newCampaign(),g=new Simulation(s)
 assert.ok(g.tune(9))
 g.bay.hurt(1,20)
 g.grow(50)
 let xp=s.buildXP
 for(let wave=1;wave<=12;wave++){
  s.elapsed=WAVE-.01
  const coins=s.coins
  g.advance(.02)
  assert.equal(s.wave,wave+1)
  assert.equal(g.plan.wave,s.wave)
  assert.equal(s.history[0].wave,wave)
  assert.equal(s.coins,coins+waveBonus(wave))
  assert.equal(rankAt(s,9),1)
  assert.ok(s.buildXP>xp);xp=s.buildXP
  assert.ok(g.enemies.length>0);assert.equal(g.repair,0)
  validateSave(s)
 }
 assert.ok(g.guns[4].deploy>0)
 assert.ok(g.guns[1].hp<g.guns[1].maxHp)
 assert.equal(s.history.length,6)
 const high={...defaultState(),wave:1000,record:1000,elapsed:WAVE-.01}
 new Simulation(high).advance(.025)
 assert.equal(readArchive(archiveOf(high)).wave,1001)
})

test('Old flagship and a new expedition are independent, including rollback copies and storage failures',()=>{
 withSaves(files=>{
  const classic={...defaultState(),wave:17,record:18,droneLevel:4,coins:7890,autoLevel:true}
  delete classic.buildXP;delete classic.training
  classic.fit[9]=7
  classic.tiers[slot(9,7)]=9;classic.integrity[slot(9,7)]=.51
  files.set('ironbastion-v2',JSON.stringify(classic))
  const original=restore()
  assert.equal(platform(original).count,72)
  assert.equal(otherCampaign(),null);assert.equal(currentDock(),0)
  const fresh=changeDock(original)
  assert.equal(currentDock(),1);assert.equal(fresh.buildXP,0)
  assert.equal(fresh.wave,1);assert.equal(fresh.fit[9],1)
  assert.equal(restore().buildXP,0)
  const g=new Simulation(fresh)
  g.grow(440);g.assemble(7);g.tune(9);fresh.training[1]=80
  const loaded=replaceGame(fresh,{...fresh,wave:2,record:2})
  assert.equal(previousGame().wave,1)
  const flagship=changeDock(loaded)
  assert.equal(previousGame(),null)
  assert.equal(currentDock(),0);assert.equal(restore().wave,17)
  assert.equal(flagship.droneLevel,4);assert.equal(flagship.coins,7890)
  assert.equal(rankAt(flagship,9),9);assert.equal(flagship.integrity[slot(9,7)],.51)
  assert.equal(otherCampaign().wave,2)
  const expedition=changeDock(flagship)
  assert.equal(previousGame().wave,1);assert.equal(expedition.buildXP,440)
  assert.equal(rankAt(expedition,9),1)
  assert.equal(expedition.training[1],80)
  globalThis.localStorage.setItem=()=>{throw new Error('Quota')}
  assert.throws(()=>changeDock(expedition),/Quota/)
  assert.equal(currentDock(),1);assert.equal(restore().wave,2)
 })
})
test('Import rejects incompatible new-campaign loadouts and invalid XP without losing old configurations',()=>{
 const s=newCampaign()
 for(const xp of [NaN,-.1,Infinity,maxXP+.1,'3'])assert.throws(()=>validateSave({...s,buildXP:xp}))
 for(const key of ['fit','tiers','training','integrity']){
  const copy=structuredClone(s)
  if(key==='fit')copy.fit[9]=7
  if(key==='tiers')copy.tiers[slot(9,1)]=3
  if(key==='training')copy.training[7]=30
  if(key==='integrity')copy.integrity[slot(0,1)]=.66
  assert.throws(()=>validateSave(copy))
 }
 const before=snapshot(s)
 assert.equal(validateSave(s).buildXP,0)
 assert.deepEqual(snapshot(s),before)
})
test('Staged models extend over time, hidden platforms never draw, and the final footprint is wider',()=>{
 const scene=new T.Scene(),mat=new T.MeshBasicMaterial()
 const sim=new Simulation(newCampaign()),fort=fortress(scene,mat,0)
 const decks=fort.body.children.filter(o=>/^Deck /.test(o.name))
 assert.ok(decks.length>=7)
 let min=-Infinity,max=-Infinity
 for(const stage of stages){
  sim.grow(stage.xp-sim.state.buildXP)
  sim.assemble(.34);fort.step(sim)
  const assembly=decks.find(o=>o.name==='Deck '+stage.level)
  if(stage.level>1)assert.ok(assembly.visible&&assembly.scale.y<1)
  settle(sim);fort.step(sim)
  for(const d of decks){
   const ready=Number(d.name.split(' ')[1])<=stage.level
   assert.equal(d.visible,ready)
   if(ready)assert.equal(d.scale.y,1)
  }
  for(const mesh of fort.body.children){
   if(!mesh.isInstancedMesh||!mesh.visible)continue
   assert.ok(mesh.count<=mesh.instanceMatrix.count)
   assert.ok(mesh.instanceMatrix.array.slice(0,mesh.count*16).every(Number.isFinite))
  }
  if(stage.level===1)min=Math.max(...live(sim).map(a=>Math.abs(a.x)))
  max=Math.max(...live(sim).map(a=>Math.abs(a.x)))
 }
 assert.ok(min<max)
 sim.state.training.fill(300);fort.step(sim)
 assert.equal(fort.body.getObjectByName('Service stripes').count,hardpoints.length)
})
