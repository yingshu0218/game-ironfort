import React,{useEffect,useRef,useState} from 'react'
import {WebGLRenderer} from 'three'
import {Pause,Play,ScanLine} from 'lucide-react'
import {SalvoStage} from './salvo.js'
import {signatures,displayOrder} from './signatures.js'
import {batteries} from './batteries.js'

export function SalvoButton({open}){
 return <button className="line" aria-label="弹道对照" onClick={()=>open('trails')}><ScanLine/>弹道对照<kbd>8</kbd></button>
}

export function SalvoGuide({game}){
 const ref=useRef(null),rate=useRef(1)
 const [speed,choose]=useState(1)
 const [paused,pause]=useState(!!game.reducedMotion?.matches)
 const [focus,pick]=useState(1)
 const [unavailable,fail]=useState(false)
 useEffect(()=>{rate.current=paused?0:speed},[paused,speed])
 useEffect(()=>{
  const canvas=ref.current
  if(!canvas)return
  let renderer
  try{renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})}
  catch{fail(true);return}
  const stage=new SalvoStage(game.fx.puff.map)
  let id,last,elapsed=0,w=0,h=0
  const paint=now=>{
   id=requestAnimationFrame(paint)
   const dt=last==null?0:Math.min(.08,(now-last)/1000)
   if(last!=null&&dt<1/32&&rate.current)return
   const x=canvas.clientWidth,y=canvas.clientHeight
   last=now
   if(!x||!y)return
   if(w!==x||h!==y){
    w=x;h=y
    renderer.setPixelRatio(Math.min(1.7,window.devicePixelRatio||1))
    renderer.setSize(w,h,false)
   }else if(!rate.current)return
   elapsed+=dt*rate.current
   stage.frame(w,h,elapsed,game.s.barrage)
   renderer.render(stage.scene,stage.camera)
  }
  id=requestAnimationFrame(paint)
  return ()=>{
   cancelAnimationFrame(id)
   stage.dispose()
   renderer.dispose()
   if(!canvas.isConnected)renderer.forceContextLoss()
  }
 },[game])
 const active=signatures[focus]
 return <>
  <div className="salvoControls">
   <span>{unavailable?'弹道图鉴':'尾迹慢放'}</span>
   {!unavailable&&<div className="optionSet" role="group" aria-label="对照播放">
    {[.25,.5,1].map(s=><button type="button" key={s} aria-pressed={s===speed} className={s===speed?'picked':''}
     onClick={()=>{choose(s);pause(false)}}>{s}×</button>)}
    <button className={paused?'picked':''} aria-label={paused?'继续对照':'暂停对照'} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
   </div>}
  </div>
  <div className={'salvoBoard'+(unavailable?' still':'')} role="group" aria-label="九种弹道">
   {displayOrder.map(type=>{
    const spec=signatures[type],name=batteries[type].label
    const src='./art/socket'+type+'.webp'
    return <button key={type} className="salvoRow" style={{'--ink':spec.ink}} aria-pressed={type===focus}
     onClick={()=>pick(type)}>
     <span><img src={globalThis.__BASTION_ART?.[src]??src} alt=""/><span><b>{name}</b><small>{spec.name}</small></span></span>
     {unavailable&&<em>{spec.note}</em>}
    </button>
   })}
   {!unavailable&&<canvas ref={ref} aria-hidden="true"/>}
  </div>
  <div className="salvoNote" aria-live="polite">
   <b style={{color:active.ink}}>{active.name}</b>{active.note}。
  </div>
  <p className="help">{unavailable?'当前设备无法同时播放对照动画。':'点选一行查看细节。这里放慢了弹道，间距仅供对照。'}播放设置只影响对照动画。</p>
 </>
}
