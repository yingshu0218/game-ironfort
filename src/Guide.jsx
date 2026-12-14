import React,{useEffect,useRef,useState} from 'react'
import * as T from 'three'
import {Anvil,Bird,Bug,Cog,Eclipse,Anchor,ChevronRight,Rotate3d,MapPin,Play} from 'lucide-react'
import {domain,planWave,legions,catalog,lore,isSea} from './legions.js'
import {unitParts,posePart} from './enemies.js'
import {actionName,patterns} from './invasion.js'
import {showDuration} from './showcase.js'
import {attackOf} from './enemyAttacks.js'
import {bearing} from './approaches.js'
import {front,isGiant} from './airspace.js'
import {metal} from './mesh.js'
import {units,pad,maps,money} from './rules.js'

const marks=[Anvil,Bird,Bug,Cog,Eclipse,Anchor]
const color=id=>({'--army':legions[id].theme})
function Emblem({id}){
 const Icon=marks[id]
 return <span className="armyMark" style={color(id)}><Icon strokeWidth={2.2}/></span>
}
export function LegionBadge({game,open}){
 const f=game.sim.plan
 return <button className="armyBadge" style={color(f.legion)} aria-label="军团图鉴" title="查看军团与兵种模型 [L]" onClick={()=>open('guide')}>
   <Emblem id={f.legion}/><b>{f.army.name}军团</b><i/><span>{f.mono?'单兵种 · '+units[f.kinds[0]][0]:f.mode}</span><ChevronRight/>
 </button>
}

// A single, small inspector renderer is reused while browsing the catalogue.
// Only the geometry changes. Its parts share their poses with the field models.
function ModelView({id,kind,game}){
 const ref=useRef(null),view=useRef(null)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
  const canvas=ref.current
  let renderer
  try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})}
  catch{setFailed(true);return}
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,80)
  camera.position.set(0,4.2,10);camera.lookAt(0,0,0)
  const scene=new T.Scene(),group=new T.Group(),body=new T.Group()
  const key=new T.DirectionalLight(0xffe7be,4.1),rim=new T.DirectionalLight(0xc8e8ff,3.8)
  key.position.set(-5,8,4);rim.position.set(3,3,-4)
  scene.add(group,key,rim,new T.HemisphereLight(0xe4eeff,0xa69277,1.95))
  group.add(body)
  const maps=game.metalMaps.map(t=>t.clone())
  const material=metal(...maps,false)
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let layers=[],yaw=.64,pointer=null,x=0,last=0,raf=0,hold=0
  const clear=()=>{for(const l of layers){body.remove(l.object);l.geo.dispose()}}
  view.current=(k,army)=>{
   clear();yaw=.64;hold=performance.now()+800
   layers=unitParts(k,army)
   const bounds=new T.Box3()
   for(const l of layers){
    l.object=new T.Mesh(l.geo,material);posePart(l.object,l,0,.2)
    body.add(l.object);bounds.expandByObject(l.object)
   }
   const size=bounds.getSize(new T.Vector3())
   body.position.copy(bounds.getCenter(new T.Vector3())).negate()
   const r=.5*Math.hypot(size.x,size.z),h=size.y*.5
   const w=canvas.clientWidth||318,v=canvas.clientHeight||180,aspect=w/v
   const scale=Math.max(r/aspect,(h*.93+r*.397)) * 1.16
   Object.assign(camera,{top:scale,bottom:-scale,left:-scale*aspect,right:scale*aspect})
   camera.updateProjectionMatrix()
   renderer.setPixelRatio(Math.min(1.7,window.devicePixelRatio||1))
   renderer.setSize(w,v,false)
  }
  function frame(now){
   raf=requestAnimationFrame(frame)
   if(now-last<33||document.hidden||!layers.length)return
   if(!reduced&&pointer===null&&now>hold)yaw+=Math.min(.06,(now-last)*.001)*.5
   last=now;group.rotation.y=yaw
   const t=reduced?.26:now*.001
   for(const l of layers)posePart(l.object,l,t,(1-Math.cos(t*2.4))*.5)
   renderer.render(scene,camera)
  }
  const down=e=>{canvas.setPointerCapture(e.pointerId);pointer=e.pointerId;x=e.clientX}
  const drag=e=>{if(pointer===e.pointerId){yaw+=(e.clientX-x)*.019;x=e.clientX}}
  const end=e=>{if(pointer===e.pointerId){pointer=null;hold=performance.now()+2300}}
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',drag)
  canvas.addEventListener('lostpointercapture',end)
  raf=requestAnimationFrame(frame)
  return ()=>{
   view.current=null;cancelAnimationFrame(raf);clear()
   canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',drag)
   canvas.removeEventListener('lostpointercapture',end)
   material.dispose();maps.forEach(t=>t.dispose());renderer.dispose();renderer.forceContextLoss()
  }
 },[game])
 useEffect(()=>{
  const refresh=()=>view.current?.(kind,id)
  refresh();window.addEventListener('resize',refresh)
  return ()=>window.removeEventListener('resize',refresh)
 },[kind,id])
 return <div className="viewer">
   <canvas ref={ref} aria-label={units[kind][0]+'三维模型，拖动旋转'}/>
   <span className="viewTag">{domain(kind)}{({24:" · 双足",25:" · 四足",21:" · 六足",26:" · 八足",27:" · 轻型",28:" · 中型",29:" · 重型",30:" · 微型",31:" · 中型",32:" · 超大型"})[kind]}{isGiant(kind)?' · 大型':kind===4?' · 精英':''}</span>
   {failed?<span className="viewError">设备无法打开模型预览</span>:<span className="turnTip"><Rotate3d/>拖动旋转</span>}
 </div>
}
export function Guide({game,act,open,close}){
 const current=game.sim.plan
 const [selection,setSelection]=useState(game.returnUnit??null)
 useEffect(()=>{game.returnUnit=null},[game])
 const id=selection?.id??current.legion
 const army=legions[id],kind=selection?.kind??current.lead
 const card=units[kind],active=game.sim.enemies.filter(e=>e.kind===kind&&id===current.legion)
 const present=active.length
 const distance=e=>Math.hypot(e.p.x,e.p.z)
 const nearest=active.reduce((a,b)=>a&&distance(a)<distance(b)?a:b,null)
 const altitude=active[0]?.air?' · 平均高度 '+Math.round(active.reduce((sum,e)=>sum+e.p.y,0)/present)+' 格':''
 const sea=isSea(kind),attack=attackOf(kind,id)
 const waves=Array.from({length:4},(_,j)=>planWave(current.wave+j,current.map))
 const focus=selection?.wave?waves.find(w=>w.wave===selection.wave):null
 const featured=focus||(current.legion===id?current:null)
 const openLegion=i=>{
  const w=waves.find(w=>w.legion===i)
  setSelection({id:i,kind:w?.lead??planWave(i+1,current.map).lead,wave:w?.wave})
 }
 return <div className="guide" style={color(id)}>
  <div className="insignias">
  {legions.map((a,i)=><button key={i} style={color(i)} aria-pressed={i===id} aria-label={a.title} onClick={()=>openLegion(i)}><Emblem id={i}/>{a.name}</button>)}
  </div>
  <div className="armyHeading"><b>{army.title}</b><small>{army.motto}</small></div>
  <ModelView {...{game,id,kind}}/>
  <div className="modelName"><b>{card[0]}{!featured?.mono&&featured?.lead===kind&&<em>主力</em>}</b><span>{present?'在场 '+present+altitude:sea&&current.map!==1?'仅在潮汐海岸出场':featured?.roster.includes(kind)?'第 '+featured.wave+' 波编制':'军团兵种'}</span></div>
  <div className="unitMotion">
   <span>入场 <b>≥ {front(kind)}</b> 格</span>
   {nearest?<span>最近 <b>{Math.round(distance(nearest))}</b> 格 · <strong>{bearing(nearest.p)} · {actionName(nearest)}</strong></span>
    :<span>开始攻击 <b>≤ {patterns[kind].range}</b> 格</span>}
  </div>
  <p>{lore[kind]}</p>
  <div className="enemyMove" aria-label="敌军攻击方式">
   <div><b>{attack.name}</b><span>每轮 {patterns[kind].count} 次</span></div>
   <p>{attack.hint}</p>
   <button className="demoPlay" aria-label="观看攻击演示" onClick={()=>act(()=>{
    const unit={id,kind}
    if(game.startDrill(unit,()=>{game.returnUnit=unit;open('guide')}))close()
   })}><Play fill="currentColor"/>观看攻击演示<span>{showDuration} 秒 · 战局暂停</span></button>
  </div>
  <div className="modelFacts"><span>基础耐久 <b>{money(card[1])}</b></span><span>护甲 <b>{card[2]}</b></span><span>基础回收 <b>{card[5]}</b></span></div>
  <div className="types">
   {catalog(id).map(k=><button key={k} data-giant={isGiant(k)||undefined} aria-pressed={k===kind} onClick={()=>setSelection({id,kind:k,wave:focus?.wave})}>
    {featured?.roster.includes(k)&&<i/>}{units[k][0]}</button>)}
  </div>
  <div className="tourTitle"><b>来袭预报</b><span><MapPin/>{maps[current.map][0]}</span></div>
  <div className="future">
   {waves.map((w,j)=><button key={w.wave} style={color(w.legion)} onClick={()=>setSelection({id:w.legion,kind:w.lead,wave:w.wave})} aria-pressed={w.wave===featured?.wave}>
    <strong>{j===0?'当前':pad(w.wave)}</strong><Emblem id={w.legion}/><b>{w.army.name}</b>
    <span>{w.mono?'单兵种 · '+units[w.kinds[0]][0]:w.mode+' · '+w.roster.length+' 种'}</span>
   </button>)}
  </div>
  <p className="guideHint">金边标出本军团的大型单位。带色点的兵种会在选定波次出场。海面单位只在潮汐海岸出现。</p>
 </div>
}
