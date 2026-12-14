import test from 'node:test'
import assert from 'node:assert/strict'
import {batchQuote,nextUpgrade,spend} from '../src/automation.js'
import {archiveOf,readArchive,defaultState,validateSave,priorities,reserves,MAX,health} from '../src/rules.js'
import {Simulation,airDrill} from '../src/simulation.js'
import {fleetSize} from '../src/service.js'

test('Migration retains old defaults, validates new settings and keeps the selected budget through export',()=>{
 const old=defaultState()
 delete old.reserve;delete old.priority
 assert.deepEqual(validateSave(old),defaultState())
 for(const reserve of reserves)for(const priority of priorities.keys()){
  const s={...old,reserve,priority,autoLevel:true}
  const restored=readArchive(archiveOf(s))
  assert.deepEqual({...restored,last:0},s)
 }
 for(const flag of [{reserve:-1},{priority:1.55},{priority:4},{reserve:200},{reserve:'5000'}]){
  assert.throws(()=>validateSave({...old,...flag}))
 }
})

test('All four priorities begin as advertised and return to other modules over a long run',()=>{
 for(const [priority,first] of [0,1,2,'droneLevel'].entries()){
  const s={...defaultState(),coins:1e10,priority,autoLevel:true}
  const g=new Simulation(s)
  assert.equal(nextUpgrade(s).id,first)
  for(let i=0;i<20;i++)assert.ok(spend(g,batchQuote(s)))
  const increases=s.levels.map(n=>n-3).concat(s.droneLevel-1,s.regenLevel-1)
  assert.ok(Math.max(...increases)-Math.min(...increases)<=4)
  assert.equal(increases.reduce((a,b)=>a+b),100)
  assert.equal(s.hp,health(s))
  assert.equal(g.bay.drones.length,fleetSize(s))
 }
})
test('Savings survive automatic purchases, one-click purchases and exact boundaries. Manual choices remain unrestricted',()=>{
 const s={...defaultState(),reserve:2000,autoLevel:true,priority:3,coins:2739}
 const g=new Simulation(s)
 g.upgradeTimer=0;g.advance(.025)
 assert.equal(s.coins,2739)
 assert.equal(batchQuote(s).steps.length,0)
 s.coins++
 g.upgradeTimer=0;g.advance(.025)
 assert.equal(s.coins,2000)
 assert.equal(s.droneLevel,2)
 assert.equal(g.lastUpgrade.steps.length,1)
 assert.ok(g.level(1));assert.ok(s.coins<2000)
 s.coins=4100
 const q=batchQuote(s)
 assert.equal(q.steps.length,2)
 assert.ok(spend(g,q))
 assert.equal(s.coins,q.remaining)
 assert.ok(s.coins>=s.reserve)
})
test('Quoting is pure. An outdated cost or order cannot buy a partial batch, and drills cannot spend campaign steel',()=>{
 const s={...defaultState(),coins:50000,autoLevel:true}
 const g=new Simulation(s)
 const before=JSON.stringify(s),q=batchQuote(s)
 assert.equal(q.steps.length,5);assert.equal(JSON.stringify(s),before)
 assert.ok(g.level(q.steps[4].id))
 const changed=JSON.stringify(s)
 assert.equal(spend(g,q),false);assert.equal(JSON.stringify(s),changed)
 const practice=airDrill(g)
 practice.state.autoLevel=true
 assert.equal(spend(practice,batchQuote(practice.state)),false)
 assert.equal(JSON.stringify(s),changed)
 s.levels.fill(MAX);s.droneLevel=s.regenLevel=40
 assert.equal(nextUpgrade(s),undefined)
 assert.deepEqual(batchQuote(s),{steps:[],price:0,remaining:s.coins})
})
