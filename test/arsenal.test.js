import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../src/simulation.js'
import {defaultState, power, maps} from '../src/rules.js'
import {hardpoints, batteries, countOf} from '../src/batteries.js'
import {spawn,moveEnemy,patterns,separation,entryRange,reinforcements} from '../src/invasion.js'
import {vec} from '../src/mesh.js'

test('Nine distinct rhythms and turn limits with all 72 positions',()=>{
 assert.deepEqual(batteries.map(countOf),[16,4,8,4,12,12,4,4,8])
 for(const key of ['turn','pitch','interval','effect'])assert.equal(new Set(batteries.map(b=>b[key])).size,9)
 const s=defaultState()
 for(const i of [1,2]){
  const original=batteries.map((_,j)=>power(s,j));s.levels[i]++
  batteries.forEach((b,j)=>assert.equal(power(s,j)>original[j],b.module===i))
 }
})

test('All mounts obey both turn limits while acquiring and changing targets, even in overdrive',()=>{
 const g=new Simulation(defaultState())
 const dt=1/40,speeds=batteries.map(()=>0)
 for(let tick=0;tick<430;tick++){
  if(tick===140)g.overdrive()
  const previous=g.guns.map(m=>[m.yaw,m.pitch])
  g.advance(dt)
  for(const [j,m] of g.guns.entries()){
   const q=batteries[m.type], [yaw,pitch]=previous[j]
   const speed=Math.abs(separation(m.yaw,yaw))*180/Math.PI/dt
   speeds[m.type]=Math.max(speeds[m.type],speed)
   assert.ok(speed<=q.turn+1e-6 && Number.isFinite(m.slew))
   assert.ok(Math.abs(m.pitch-pitch)*180/Math.PI/dt<=q.pitch+1e-6)
  }
 }
 assert.ok(speeds.every(v=>v>0))
})

test('Sustained fire matches all listed intervals, alternating recoil sides and group counts',()=>{
 for(let hot of [false,true])for(const [type,b] of batteries.entries()){
  const times=[],shots=[],s=defaultState()
  const g=new Simulation(s,(name,shot)=>{
   if(name!=='muzzle')return
   if(times.at(-1)!==g.t)times.push(g.t)
   shots.push(shot)
  })
  const m=g.guns.find(m=>m.type===type)
  const p=vec(m.x+18*Math.sin(m.home),m.y,m.z+18*Math.cos(m.home))
  const e={p,air:b.module===2,kind:b.module===2?2:0,hp:1e9,committed:0}
  g.guns=[m];g.enemies=[e];g.salvo=.01
  Object.assign(m,{phase:0,cd:0,pitch:type===3?.79:type===1?.32:0})
  if(hot)g.overdrive()
  const dt=.005
  for(let i=0;i<2600;i++){g.t+=dt;g.turrets(dt)}
  assert.ok(times.length>=3)
  for(let i=1;i<times.length;i++){
   const step=(b.burst&&i%b.burst!==0?b.gap:b.interval)*(hot?.48:1)
   assert.ok(Math.abs(times[i]-times[i-1]-step)<=dt+.00001, b.label)
  }
  assert.equal(shots.length,times.length*(type===4?1:b.bore))
  if(type===4)shots.forEach((shot,i)=>assert.equal(Math.sign(shot.lateral),i%2===0?-1:1))
  assert.equal(shots[0].damage,power(s,type)*(hot?1.35:1)*(b.module===2?1/b.bore:1))
 }
})

test('Coordinated salvos are capped at one triple burst per aligned tower and reserve the rest',()=>{
 const cycles=new Map()
 const g=new Simulation(defaultState(),(name,b)=>{
  if(name!=='muzzle'||b.type!==1)return
  if(!cycles.has(b.cycle))cycles.set(b.cycle,[])
  cycles.get(b.cycle).push({mount:b.mount,t:g.t})
 })
 for(let i=0;i<620;i++)g.advance(.025)
 const sizes=[]
 for(const events of cycles.values()){
  sizes.push(events.length)
  assert.ok(events.length<=12)
  assert.ok(events.at(-1).t-events[0].t<.96)
  for(const mount of new Set(events.map(a=>a.mount))){
   assert.equal(hardpoints[mount].type,1)
   assert.equal(events.filter(a=>a.mount===mount).length,3)
  }
 }
 assert.ok(sizes.includes(12))
 const m=g.guns.find(m=>m.type===1)
 // Starting out of alignment consumes a window without allowing a teleport.
 m.yaw=m.home+Math.PI;m.focus=null;m.slew=0;m.phase=0
 const prior=m.volley
 g.guns=[m];g.salvo=.01
 for(let i=0;i<40;i++){g.t+=.025;g.turrets(.025)}
 assert.equal(m.volley,prior)
})

test('Initial enemies and reinforcements enter through the outer perimeter on all six maps',()=>{
 for(let map=0;map<maps.length;map++){
  const g=new Simulation({...defaultState(),wave:5,map})
  assert.equal(g.enemies.length,62)
  assert.equal(g.enemies.filter(e=>e.kind===22).length,1)
  assert.ok(g.enemies.some(e=>e.kind===4))
  for(let i=0;i<30;i++)reinforcements(g)
  assert.equal(g.enemies.length,76)
  for(const e of g.enemies){
   const d=Math.hypot(e.p.x,e.p.z)
   assert.ok(d>=entryRange[0]&&d<=entryRange[1])
  }
 }
})

test('Each enemy family completes its own approach, windup and attack sequence from afar',()=>{
 for(let k=0;k<patterns.length;k++){
  const rounds=[],modes=new Set()
  const g=new Simulation({...defaultState(),map:1},(name,b)=>{
   if(name==='muzzle'&&b.k===4)rounds.push([b,g.t])
  })
  g.enemies=[]
  const e=spawn(g,k===3?1.25:-1.25,44,k)
  let charge=0
  for(let i=0;i<600;i++){
   g.t+=.025;moveEnemy(g,e,.025,0);modes.add(e.mode)
   charge=Math.max(charge,e.charge)
  }
  assert.ok(modes.has(['withdraw','park','break','pass','park','circle','rush','sweep','leap','sweep','channel','channel','hover','spiral','spiral','channel','broadside','broadside','circle','circle','sweep','park','spiral','cross','shift','park','spiral','withdraw','broadside','broadside','break','cross','circle'][k]))
  assert.equal(charge>.86,[1,4,5,10,11,12,15,17,18,19,20,21,22,25,26,29,32].includes(k))
  const first=rounds[0][0]
  assert.equal(first.origin,k)
  assert.ok(Math.hypot(first.start.x,first.start.z)>20)
  assert.ok(Math.abs(first.rise-patterns[k].rise)<patterns[k].rise*.13)
  assert.equal(rounds.filter(([,t])=>t-rounds[0][1]<1.1).length,patterns[k].count)
 }
})

test('A direct hit, a near miss and a destructible building use their own damage rules',()=>{
 const s=defaultState(),events=[]
 const g=new Simulation(s,name=>events.push(name))
 const target=g.enemies.find(e=>e.kind===0)
 target.hp=500
 const nearby={...target,p:target.p.clone()},outside={...target,p:target.p.clone()}
 nearby.p.x+=2.3;outside.p.x+=5
 g.enemies=[target,nearby,outside]
 const building={x:target.p.x,z:target.p.z,w:2,y:target.p.y,h:2,hp:100,model:{visible:true}}
 g.props=[building]
 const hit={p:target.p.clone(),start:target.p.clone(),end:target.p.clone(),life:1,age:.99,k:1,type:1,
  rise:1,damage:116,target,lateral:0}
 g.shots=[hit];g.moveShots(.02,0)
 assert.ok(Math.abs((500-target.hp)-116*100/110)<.001)
 assert.ok(target.hp<nearby.hp&&nearby.hp<outside.hp)
 assert.equal(outside.hp,500)
 assert.equal(building.model.visible,false)
 assert.equal(s.breaks,1);assert.deepEqual(events,['impact','collapse'])
})
