import test from 'node:test'
import assert from 'node:assert/strict'
import {musicFiles,musicScene,Score,audioFile} from '../src/score.js'
import {defaultState,health} from '../src/rules.js'
import {cues} from '../src/cues.js'
import {readFileSync} from 'node:fs'

function setup(){
 const gain=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(v,t,tc){this.value=v;this.t=t;this.tc=tc}})
 const c={currentTime:0,createGain:()=>({gain:gain(),connect(){}}),
  createBufferSource:()=>({connect(){},start(t,offset){this.t=t;this.offset=offset},stop(){this.stopped=true},disconnect(){}})}
 const sim={state:defaultState(),plan:{},enemies:Array.from({length:36},()=>({hp:1,kind:1}))}
 const score=new Score(c,{})
 return {c,score,sim}
}
test('Score reacts to raids, elites, hull and equipment damage, workshop, pause and recovery',()=>{
 const {sim}=setup()
 const mode=()=>musicScene(sim)[0]
 assert.equal(mode(),'行军')
 sim.state.elapsed=10;assert.equal(mode(),'交战')
 sim.state.raidGroup=0;assert.equal(mode(),'强袭')
 sim.plan.elite=true;sim.enemies[0].kind=4;assert.equal(mode(),'决战')
 sim.state.attack=3;assert.equal(mode(),'超载')
 sim.state.hp=.2*health(sim.state);assert.equal(mode(),'危城')
 sim.state.hp=health(sim.state);sim.state.outages=[0,1,2,3,4,5,6,7]
 sim.guns=[]
 assert.equal(mode(),'超载')
 sim.guns=Array(8).fill({disabled:true})
 assert.equal(mode(),'危城')
 sim.repair=2;assert.equal(mode(),'重建')
 assert.equal(musicScene(sim,false,true)[0],'整备')
 assert.equal(musicScene(sim,true,false)[0],'休整')
 sim.repair=0;sim.state.outages=[];sim.state.attack=0;sim.state.raidGroup=-1
 sim.enemies[0].hp=0;assert.equal(mode(),'交战')
})
test('Late stems start on the same beat at any simulation speed, without duplicate sources',()=>{
 const {c,score,sim}=setup()
 for(const i of [0,2,1]){
  const d=musicFiles[i][1]
  score.install(i,{duration:d+.023})
  assert.equal(score.sources[i].loopEnd,d)
  const src=score.sources[i]
  assert.equal(src.loop,true)
  assert.ok(Math.abs((src.t-src.offset-score.origin)/d-Math.round((src.t-src.offset-score.origin)/d))<1e-6)
  score.install(i,{duration:d})
  assert.equal(score.sources[i],src)
  c.currentTime+=81.993
 }
 const s=sim.state
 score.update(s,sim,false,false,true)
 const march=score.tracks[2].gain.value
 s.speed=3;s.raidGroup=0;score.update(s,sim,false,false,true)
 assert.ok(score.tracks[2].gain.value>march)
 assert.ok(score.out.gain.value>0)
 score.update(s,sim,false,false,false);assert.equal(score.out.gain.value,0)
 s.musicVolume=0;score.update(s,sim,false,false,true)
 assert.equal(score.out.gain.value,0)
 const copy=score.sources.slice()
 score.destroy()
 assert.ok(copy.every(x=>x.stopped))
})
test('Offline music and sound assets recover the exact audio bytes, with distinct environment and service cues',async()=>{
 globalThis.__BASTION_ART={}
 try{
  for(const [name] of [['Foundry'],...musicFiles]){
   const file=name+'.mp3'
   const raw=readFileSync(new URL('../public/'+file,import.meta.url))
   globalThis.__BASTION_ART['./'+file]='data:audio/mpeg;base64,'+raw.toString('base64')
   const decoded=await audioFile(name)
   assert.ok(Buffer.from(decoded).equals(raw))
  }
 }finally{delete globalThis.__BASTION_ART}
 for(const name of ['surf','rain','gale','metro','welder','liftoff','mend','uplink','fault','horizon','pulse','arrival'])assert.ok(cues[name]?.[1]>20000)
})

test('The web sound bank refreshes cached samples independently of full music tracks',async()=>{
 const fetch=globalThis.fetch,urls=[]
 globalThis.fetch=async url=>{
  urls.push(url)
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(16)}
 }
 try{
  await audioFile('Foundry')
  await audioFile('Citadel')
  assert.match(urls[0],/^\.\/Foundry\.mp3\?v=.+/)
  assert.equal(urls[1],'./Citadel.mp3')
 }finally{globalThis.fetch=fetch}
})
