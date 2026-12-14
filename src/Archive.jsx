import {platform} from './growth.js'
import React,{useState,useRef} from 'react'
import {Download,FolderOpen,History,FileCheck2} from 'lucide-react'
import {archiveLimit,archiveOf,readArchive,previousGame,frames,maps,money} from './rules.js'

function describe(s){
 return '平台 Lv.'+platform(s).level+' · '+platform(s).count+' 座　第 '+s.wave+' 波　'+maps[s.map][0]+'　'+frames[s.chassis][0]
}

export function Archive({game,close}){
 const ref=useRef(null)
 const [imported,setImported]=useState(null)
 const [message,setMessage]=useState('')
 const [backup]=useState(previousGame)
 const s=game.s
 function download(){
  try{
   game.persist()
   const href=URL.createObjectURL(new Blob([archiveOf(s)],{type:'application/json'}))
   const a=document.createElement('a')
   a.href=href;a.download='钢铁要塞-第'+s.wave+'波-'+new Date().toISOString().slice(0,10)+'.json'
   document.body.appendChild(a);a.click();a.remove()
   setTimeout(()=>URL.revokeObjectURL(href),30000)
  }catch{setMessage('导出失败，请检查浏览器下载权限。')}
 }
 async function pick(event){
  const f=event.target.files?.[0]
  event.target.value=''
  if(!f)return
  setMessage('');setImported(null)
  try{
   if(f.size>archiveLimit)throw new Error('请选择钢铁要塞的 JSON 存档。')
   setImported(readArchive(await f.text()))
  }catch(e){setMessage('读取失败。'+e.message)}
 }
 function useSave(){
  try{
   game.importGame(imported)
   close()
  }catch{setMessage('无法保存。请检查浏览器的本地存储权限。')}
 }
 return <>
  <div className="saveCard"><b>当前进度</b><p>{describe(s)}</p><small>累计歼敌 {money(s.kills)}　钢材 {money(s.coins)}</small></div>
  {imported?<div className="incoming">
    <div className="saveCard"><b><FileCheck2/>即将载入</b><p>{describe(imported)}</p><small>累计歼敌 {money(imported.kills)}　钢材 {money(imported.coins)}</small></div>
    <p className="help">载入后将替换当前进度，替换前的存档会保留一份，可在此撤回。</p>
    <button className="primary" onClick={useSave}>确认载入</button>
    <button className="line cancel" onClick={()=>{setImported(null);setMessage('')}}>取消</button>
   </div>:<>
    <input type="file" accept=".json,application/json" hidden ref={ref} onChange={pick}/>
    <button className="line" onClick={download}><Download/>导出存档</button>
    <button className="line" onClick={()=>ref.current?.click()}><FolderOpen/>导入存档</button>
    {backup&&<button className="line" onClick={()=>{setMessage('');setImported(backup)}}><History/>恢复上次替换前的存档</button>}
    <p className="help">进度自动保存在当前浏览器。换设备或网址时，先导出存档，再在新网页中导入。离线最多回收 8 小时钢材。</p>
   </>}
  {message&&<p className="autoNote" role="status">{message}</p>}
  {!globalThis.__BASTION_ART&&import.meta.env.PROD&&<div className="files"><a href="./Iron-Bastion.html" download="钢铁要塞.html"><Download/>离线版</a><a href="./Iron-Bastion.zip" download="钢铁要塞-源码与数值设计.zip"><Download/>源码与数值说明</a></div>}
 </>
}
