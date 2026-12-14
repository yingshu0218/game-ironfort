import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,airDrill} from '../src/simulation.js'
import {vec} from '../src/mesh.js'
import {guns,defaultState} from '../src/rules.js'
import {spawn,moveEnemy,patterns} from '../src/invasion.js'
import {isArea,isPoint} from '../src/batteries.js'
import {emptyRecord,incomingArea,surfaceY} from '../src/projectiles.js'

function field(map=3,emit){
 const g=new Simulation({...defaultState(),map},emit)
 g.enemies=[]
 return g
}
function salvo(type,emit){
 const g=field(3,emit),e=spawn(g,0,96,0)
 const m=g.guns.find(m=>m.type===type)
 m.focus=e;g.shoot(m)
 return {g,e,shots:[...g.shots]}
}

test('Both main and secondary shells keep independent ground points through a turn, scroll and miss',()=>{
 for(const type of [1,4]){
  const impacts=[]
  const {g,e,shots}=salvo(type,(name,b)=>{if(name==='impact')impacts.push(b)})
  const planned=shots.map(b=>b.end.clone())
  assert.equal(new Set(planned.map(p=>p.x)).size,type===1?3:1)
  for(const b of shots){
   assert.ok(Math.hypot(b.end.x-e.p.x,b.end.z-e.p.z)<=b.zone)
   assert.equal(b.radius,guns[type].splash)
   assert.equal(b.end.y,surfaceY(b.end,g))
  }
  e.p.x+=30
  for(let i=0;i<110&&g.shots.length;i++){
   g.distance+=.014;g.moveShots(.025,.014)
   for(const b of g.shots){
    const ref=planned[shots.indexOf(b)]
    assert.equal(b.end.x,ref.x)
    assert.ok(Math.abs(b.end.z+g.distance-ref.z)<.000001)
   }
  }
  assert.equal(impacts.length,shots.length)
  assert.ok(impacts.every(b=>b.p.distanceTo(b.end)<1e-8&&b.result==='miss'))
  assert.ok(Math.abs(e.committed)<1e-8)
  assert.equal(e.hp,e.max)
  assert.deepEqual(g.gunnery[type],{direct:0,burst:0,miss:shots.length})
 }
})

test('Stationary targets can be missed, and a shell can damage a different unit at the actual landing point',()=>{
 for(const type of [1,4]){
  const g=field(),m=g.guns.find(m=>m.type===type),e=spawn(g,0,125,0)
  e.max=e.hp=1e8;m.focus=e
  for(let i=0;i<120;i++){g.shoot(m);g.moveShots(3,0)}
  const r=g.gunnery[type]
  assert.ok(r.miss>0&&r.direct>0&&r.burst>0)
  assert.equal(r.direct+r.burst+r.miss,type===1?360:120)
 }
 const {g,e,shots:[b]}=salvo(4)
 e.hp=0
 const one=spawn(g,0,90,0),two=spawn(g,0,91,0),far=spawn(g,0,92,0)
 for(const target of [one,two,far])target.p.copy(b.end)
 two.p.x+=1.55;far.p.x+=3.5
 g.moveShots(b.life+.01,0)
 assert.ok(one.hp<two.hp&&two.hp<two.max)
 assert.equal(far.hp,far.max)
 assert.deepEqual(g.gunnery[4],{direct:1,burst:0,miss:0})
 assert.deepEqual(g.aa,emptyRecord())
})
test('Blast sampling uses the actor position when the shell lands, even in a long frame',()=>{
 const {g,e,shots:[b]}=salvo(4)
 e.p.copy(b.end);e.p.x+=8
 e.lastPose=b.end.clone();e.lastPose.x-=8
 g.moveShots(2*b.life,0,true)
 assert.equal(b.result,'direct');assert.ok(e.hp<e.max)
})
test('A long ship can be clipped at the stern while a ship broadside at the same center distance is clear',()=>{
 const g=field(1),m=g.guns.find(m=>m.type===4)
 const ship=spawn(g,Math.PI/2,80,17)
 const second=spawn(g,Math.PI/2,80,17)
 m.focus=ship;g.shoot(m)
 const b=g.shots[0]
 for(const e of [ship,second]){e.p.copy(b.end);e.p.z+=4}
 ship.turn=0;second.turn=Math.PI/2
 g.moveShots(b.life,0)
 assert.ok(ship.hp<ship.max&&second.hp===second.max)
 assert.equal(b.result,'burst')
})

test('An incoming heavy effect can land on the deck, graze it or miss altogether with a visible impact',()=>{
 const damage=[]
 for(const x of [0,7.5,15]){
  const events=[],g=field(3,(name,event)=>events.push([name,event]))
  const e=spawn(g,0,108,1)
  for(let i=0;i<200&&!g.shots.length;i++)moveEnemy(g,e,.025,0)
  const b=g.shots[0]
  assert.equal(b.radius,patterns[1].splash)
  b.end.set(x,0,0)
  const hp=g.state.hp
  g.moveShots(b.life+.05,0)
  assert.ok(events.some(([name,v])=>name==='impact'&&v===b))
  damage.push(hp-g.state.hp)
 }
 assert.ok(damage[0]>damage[1]&&damage[1]>0&&damage[2]===0)
})
test('Every enemy area pattern has a nonzero chance to miss the fortress, including on tracks',()=>{
 const g=field()
 for(const [k,q] of patterns.entries())if(q.splash){
  let hits=0,misses=0
  for(let i=0;i<90;i++){
   const start=vec(51,3,61)
   const b={k:4,origin:k,p:start.clone(),start,end:vec(),age:0,rise:q.rise,damage:1}
   incomingArea(b,q,g,false)
   g.shots=[b];g.moveShots(b.life+.01,0)
   if(b.hull)hits++;else misses++
  }
  assert.ok(hits>0&&misses>0,q.name)
 }
})

test('Individual accuracy counters exclude missiles and reset at the wave handoff',()=>{
 const g=airDrill(new Simulation(defaultState()))
 for(let i=0;i<24*40;i++)g.advance(.025)
 const totals=select=>{
  let hits=0,n=0
  for(const [i,q] of guns.entries())if(select(q)){
   const r=g.gunnery[i];hits+=r.direct+r.burst;n+=r.direct+r.burst+r.miss
   if(isPoint(q))assert.equal(r.burst,0)
  }
  return hits/n
 }
 assert.equal(g.gunnery.length,guns.length)
 for(const i of [3,7])assert.deepEqual(g.gunnery[i],emptyRecord())
 const point=totals(isPoint),area=totals(isArea)
 assert.ok(point>.06&&point<.3&&area>.03&&area<.36)
 const rate=i=>{const r=g.gunnery[i];return r.direct/(r.direct+r.miss)}
 assert.ok(rate(8)>rate(5))
 g.guns=[];g.state.elapsed=59.99;g.advance(.025)
 assert.deepEqual(g.gunnery,guns.map(emptyRecord))
})

test('The overhead view marks each ground splash during its last second, including enemy misses',async()=>{
 const {drawOverview}=await import('../src/overview.js')
 const {OrthographicCamera}=await import('three')
 const camera=new OrthographicCamera(-150,150,150,-150,.1,1000)
 camera.position.set(0,200,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const rings=[]
 let vertices=[]
 const c={save(){},restore(){},beginPath(){vertices=[]},stroke(){},closePath(){},fillText(){},fillRect(){},
  moveTo(x,y){vertices.push([x,y])},lineTo(x,y){vertices.push([x,y])},fill(){rings.push({color:this.fillStyle,vertices})}}
 const {shots,e}=salvo(1)
 for(const b of shots)b.age=b.life-.4
 shots.push({k:4,life:2,age:1.75,radius:3.35,end:vec(12,0,0)})
 shots.push({k:1,life:2,age:.05,radius:4.6,end:vec(120,0,0)})
 drawOverview(c,camera,300,300,[],0,shots)
 assert.equal(rings.length,4)
 assert.notEqual(rings[0].color,rings[3].color)
 const xs=rings[0].vertices.map(point=>point[0])
 assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-9.2)<.00001)
 e.p.x+=80
 drawOverview(c,camera,300,300,[],0,shots)
 assert.deepEqual(rings.slice(0,4),rings.slice(4))
})

test('All three visible impacts make their own expanding front on land and at sea',async()=>{
 const T=await import('three'),{Effects}=await import('../src/effects.js')
 const fx=new Effects(new T.Scene(),new T.Texture(),new T.MeshBasicMaterial())
 for(const map of [1,3]){
  const g=field(map,(name,arg,size)=>fx.event(name,arg,size,g))
  const e=spawn(g,1.53,92,map===1?3:0),m=g.guns.find(m=>m.type===1)
  m.focus=e;g.shoot(m)
  e.p.z+=30
  g.moveShots(3,0)
  assert.equal(fx.aftershock.length,3)
  assert.ok(fx.aftershock.every(q=>q.radius===4.6))
  if(map===1)assert.ok(fx.parts.some(a=>a.k===6))
  else assert.ok(fx.scraps.length>=15)
  fx.step(.38,0,g)
  assert.equal(fx.aftershock.length,0)
  fx.clear()
 }
})
