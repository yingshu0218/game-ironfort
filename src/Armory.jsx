import {available,benefit,buildAt,constructed,learnAt,platform} from './growth.js'
import {SalvoButton} from './SalvoGuide'
import {signatures} from './signatures'
import {fleetOrder,walkerOrder} from './showcase'
import {Clapperboard,Footprints} from 'lucide-react'
import {Directives,Layouts} from './DeckPanel'
import {condition,stopped,maxHP} from './service'
import React,{useState,useEffect} from 'react'
import {ChevronLeft,ChevronRight,Check,ScanLine,Layers3,Ship,Volume2,VolumeX,ChevronsUp,Plane,Play,X,ArrowRight} from 'lucide-react'
import {hardpoints as points,socketName,sizes,decks,socketSet,socketPeers,rankAt,maxTier,tuneCost,shortNames} from './batteries'
import {AirStats} from './AirStats'
import {hitRate} from './projectiles'
import {liveBand,flightAction} from './airspace'
import {power,money,pad,frames,guns,units,maps} from './rules'

export function SoundKey({game,act}){
 const s=game.s,on=s.sound&&s.volume>0
 return <button className={'soundKey '+(on?'audible':'')} aria-label={on?'关闭音效':'开启音效'} aria-pressed={on} title="音乐和战斗音效 [M]" onClick={()=>act(()=>{s.sound=!on;if(!s.volume)s.volume=65})}>
  {on?<Volume2/>:<VolumeX/>}{!on&&<span>开启声音</span>}
 </button>
}
export function Tools({game,act,open}){
 return <div className="workTools">
  <button type="button" className="openYard filmKey" aria-label="电影观战" title="电影观战 [Y]" onClick={()=>act(()=>game.cinema())}><Clapperboard/><span>电影观战</span></button>
  <button className="openYard airShortcut" title="防空演练 24 秒，战役进度不变 [A]" onClick={()=>act(()=>game.startDrill())}><Plane/>防空演练</button>
  <button className="openYard" title="炮位改装 [B]" onClick={()=>open('yard')}><ScanLine/>炮位改装</button>
  <SoundKey {...{game,act}}/>
 </div>
}
export function DrillButton({game,act,close}){
 return <button className="drillButton" title="独立演练 24 秒，战役进度不变 [A]" onClick={()=>act(()=>{game.startDrill();close()})}><Plane/>防空演练<span>24 秒 · 不影响战役</span><Play/></button>
}
function AttackShow({game,act}){
 const {showcase:demo,state}=game.sim
 const remaining=Math.ceil(demo.duration-state.elapsed)
 if(demo.walkers){
  const k=game.look.walker,actor=game.sim.enemies.find(e=>e.kind===k)
  const legs=actor?.walk.feet
  return <div className="skyHud demoHud">
   <div className="drillHead"><Footprints/><b>机甲越野</b><span>{remaining} s</span>
    <SoundKey {...{game,act}}/><button className="stop" onClick={()=>act(()=>game.stopDrill())}><X/>退出</button>
   </div>
   <div className="demoBottom">
    <div>{maps[state.map][0]} · {legs?'着地 '+legs.filter(f=>!f.swing).length+' / '+legs.length+' 足':'全景'} · 切换跟拍 D</div>
    <div className="skyStrip skyControls walkerCameras">
     {walkerOrder.map((id,i)=><button key={id} aria-pressed={k===id} title={units[id][0]}
      onClick={()=>act(()=>game.followWalker(id))}>{['双足','四足','六足','八足'][i]}<span> · {units[id][0]}</span></button>)}
    </div>
   </div>
  </div>
 }
 if(demo.fleet)return <div className="skyHud demoHud">
  <div className="drillHead"><Ship/><b>海战演练</b><span>{remaining} s</span>
   <SoundKey {...{game,act}}/><button className="stop" onClick={()=>act(()=>game.stopDrill())}><X/>退出</button>
  </div>
  <div className="demoBottom">
   <div>霜潮编队 · 切换跟拍 D · 战役已暂停</div>
   <div className="skyStrip skyControls fleetCameras">
    {fleetOrder.map(id=><button key={id} aria-pressed={game.look.hull===id}
     onClick={()=>act(()=>game.followFleet(id))}>{units[id][0]}</button>)}
   </div>
  </div>
 </div>
 return <div className="skyHud demoHud">
  <div className="drillHead"><b>{demo.attack.name}</b><span>{remaining} s</span>
   <SoundKey {...{game,act}}/><button className="stop" onClick={()=>act(()=>game.stopDrill())}><X/>返回图鉴</button>
  </div>
  <div className="demoBottom">
   <div>{demo.name} · 敌方攻击演示 · 战局暂停</div>
   <div className="skyStrip skyControls">
    <button aria-pressed={game.look.axis===1} onClick={()=>act(()=>game.approachView(1))}>正面 Q</button><i/>
    <button aria-pressed={game.look.axis===-1} onClick={()=>act(()=>game.approachView(-1))}>后方 E</button><i/>
    <button aria-pressed={!!game.look.follow} onClick={()=>act(()=>game.followEnemy())}>敌军跟拍 D</button>
   </div>
  </div>
 </div>
}
export function SkyHUD({game,act}){
 const [details,setDetails]=useState(false)
 if(game.sim.showcase)return <AttackShow {...{game,act}}/>
 const sim=game.sim
 const remaining=Math.ceil(24-sim.state.elapsed)
 const tracked=game.look.vector&&sim.enemies.find(e=>e.uid===game.look.target)
 const bands={'高空':0,'中空':0,'低空':0}
 for(const e of sim.enemies)if(e.air)bands[liveBand(e)]++
 return <div className="skyHud">
  <div className="drillHead">
   <Plane/><b>防空演练</b><span>{remaining} s</span>
   <button className="drillRate" aria-expanded={details} onClick={()=>setDetails(!details)} title="点击查看各炮种的防空命中率" aria-label="防空弹幕明细">
    <small>防空炮命中率</small><strong>{hitRate(sim.aa)}</strong>
   </button>
   <SoundKey {...{game,act}}/><button className="stop" onClick={()=>act(()=>game.stopDrill())}><X/>退出</button>
  </div>
  {details&&<aside className="airPanel">
   <button aria-label="收起防空明细" onClick={()=>setDetails(false)}><X/></button>
   <AirStats sim={sim}/>
  </aside>}
  <div className="trackWrap">
   <div className="skyViewKeys">
   <button className="trackToggle" title="切换跟拍对象 [Z]" aria-pressed={!!game.look.vector} onClick={()=>act(()=>game.vectorView())}>
    <ScanLine/>{tracked?<>{units[tracked.kind][0]}　{flightAction(tracked)}　{Math.round(tracked.p.y)} 格<span>{game.look.vector===1?'切到僚机':'返回'}</span></>:'空战跟拍'}
    <kbd>Z</kbd>
   </button>
   <button className="watchButton" title="穿云观战 [D]" onClick={()=>act(()=>game.skyWatch())}><Plane/>穿云观战<kbd>D</kbd></button>
   </div>
  <div className="skyReadout">
   <div className="skyStrip flightCount" aria-label="在场机群">
    {Object.entries(bands).map(([name,n])=><span key={name}>{name} <b>{n}</b></span>)}
    <i/><span>拦截 <b>{sim.state.kills}</b></span>
   </div>
   <div className="skyStrip skyControls">
    <button title="切换空战视角 [X]" onClick={()=>act(()=>game.airView())}><Plane/>{game.look.sky?'要塞视角':'空战视角'}</button>
    <i/><button title="切换全域视角 [V]" onClick={()=>act(()=>game.panorama())}><ScanLine/>{game.look.zoom>1.8?'返回近景':'全域视角'}</button>
    <i/><span>{sim.state.attack>0?'火力全开':<>在空弹体 <b>{sim.shots.filter(q=>q.k===2).length}</b></>}</span>
   </div>
  </div>
  </div>
 </div>
}
export function Transition({game}){
 const a=game.focusShot
 const title=a.frame?frames[game.s.chassis][0]:a.count>1?a.count+' 座联动换装':shortNames[a.type]
 const words=a.frame?['展开支撑','收起行走机构','底盘展开','落地锁定']:['炮塔收拢','甲板闭合','新炮塔升起','炮位锁定']
 const stage=a.t<(a.frame?.9:.73)?0:a.t<(a.frame?2.16:1.45)?1:a.t<(a.frame?3.58:2.39)?2:3
 return <div className="cutStatus" role="status"><div><b>{a.frame?'底盘':a.count>1?'甲板联动':pad(a.id+1)+' 号炮位'} · {title}</b><span>{words[stage]}</span></div><i style={{transform:'scaleX('+Math.min(1,a.t/a.total)+')'}}/></div>
}
const nameOf=i=>pad(i+1)+'　'+sizes[points[i].size]+' · '+socketName(i)+' · '+(points[i].x<0?'左舷':points[i].x>0?'右舷':'中轴')+(points[i].z>3?'前部':points[i].z< -3?'后部':'中段')
export function Plan({s,id,select,peers,bay,filter=-1}){
 return <div className="plan" aria-label="要塞炮位俯视图">
  <svg className="deck" viewBox="0 0 400 234" preserveAspectRatio="none" aria-hidden="true">
   <path d="M22 30H90L103 12H297L310 30H378L382 91L393 100V134L382 143L378 204H310L297 222H103L90 204H22L18 143L7 134V100L18 91Z"/>
   <path d="M58 44H342L365 84V150L342 190H58L35 150V84Z"/>
   <path d="M20 117H380M200 16V218M60 62H340M60 172H340M145 85H255V149H145Z"/>
   <path d="M354 113L368 117L354 121M31 110V124" stroke="#fdd592"/>
   <circle cx="200" cy="117" r="23"/><circle cx="200" cy="117" r="17"/>
   <path d="M187 117H213M200 104V130"/>
  </svg>
  {points.map(({x,z,size},j)=>!constructed(s,j)||filter!==-1&&size!==filter?
   <i key={j} className={constructed(s,j)?'ghostWell':'ghostWell sealed'} title={constructed(s,j)?undefined:nameOf(j)+'　平台 Lv.'+buildAt[j]+' 开放'} style={{left:(50+z*4.99)+'%',top:(50+x*5.29)+'%'}}/>:
   <button key={j} data-size={size} className={'socketPin '+(peers.includes(j)?'grouped':'')} aria-pressed={id===j}
   data-health={stopped(s,j)?'stopped':condition(s,j)<1?'damaged':'ready'} data-drone={bay?.drones.some(d=>d.id===j)||undefined}
   style={{left:(50+z*4.99)+'%',top:(50+x*5.29)+'%'}} title={nameOf(j)+'　'+shortNames[s.fit[j]]+'　耐久 '+Math.ceil(100*condition(s,j))+'%'} aria-label={nameOf(j)+' '+shortNames[s.fit[j]]+(stopped(s,j)?' 已停机':'')+' 耐久 '+Math.ceil(100*condition(s,j))+'%'} onClick={()=>select(j)}><i>{size===0?pad(j+1):null}</i></button>)}
 </div>
}
const all=points.map((_,j)=>j)
export function Armory(props){
 const [page,set]=useState(0)
 return <>
  <div className="yardTabs" role="group" aria-label="炮位管理">
   {['改装强化','火力编组','整车方案'].map((name,i)=><button key={name}
    aria-pressed={i===page} onClick={()=>set(i)}>{name}</button>)}
  </div>
  {page===0?<Refit {...props}/>:page===1?<Directives {...props}/>:<Layouts {...props}/>}
 </>
}
function Refit({game,act,close,open}){
 const {s,sim}=game
 const stage=platform(s)
 const [id,pick]=useState(()=>constructed(s,game.dockId)?game.dockId:constructed(s,56)?56:9)
 const [choice,choose]=useState(s.fit[id])
 const [group,toggle]=useState(false)
 const [filter,show]=useState(-1)
 const visible=(filter===-1?all:decks[filter]).filter(i=>constructed(s,i))
 const shift=step=>select(visible[(visible.indexOf(id)+visible.length+step)%visible.length])
 const select=i=>{game.dockId=i;pick(i);choose(s.fit[i]);toggle(false)}
 const peers=socketPeers(id).filter(i=>constructed(s,i)),ids=group?peers:[id]
 useEffect(()=>{
  game.marker={id,ids:group?peers:[id]};game.dirty=true
  return ()=>{game.marker=null;game.dirty=true}
 },[id,group,game,stage.level])
 const changes=ids.filter(i=>s.fit[i]!==choice).length
 const todo=ids.filter(i=>rankAt(s,i,choice)<stage.cap)
 const price=todo.reduce((n,i)=>n+tuneCost(s,i,choice),0)
 const apply=()=>act(()=>{
  if(changes){
   if(sim.equip(id,choice,group))close()
  }else sim.tune(id,group)
 })
 return <div className="armory">
  <button className="yardBuild" aria-label="查看平台成长" onClick={()=>open('growth')}>
   <Layers3/><b>{stage.name} · Lv.{stage.level}</b><span>{stage.count} / {points.length} 座</span><ChevronRight/>
  </button>
  <div className="wellFilters" role="group" aria-label="按炮位大小筛选">
   {['全部',...sizes].map((label,i)=><button key={label} aria-pressed={filter===i-1}
    onClick={()=>{show(i-1);if(i&&points[id].size!==i-1)select(decks[i-1].find(j=>constructed(s,j)))}}>
    {label} <b>{i?decks[i-1].filter(j=>constructed(s,j)).length:stage.count}</b>
   </button>)}
  </div>
  <div className="yardMeter"><span>选中炮位 <b>{pad(id+1)}</b></span><span><i/>同组 {peers.length} 座</span><span>车首 <ArrowRight/></span></div>
  <Plan {...{s,id,select,peers,filter}}/>
  <div className="selectPad">
   <button aria-label="上一个炮位" onClick={()=>shift(-1)}><ChevronLeft/></button>
   <select aria-label="选择炮位" value={id} onChange={e=>select(Number(e.target.value))}>
    {visible.map(j=><option key={j} value={j}>{nameOf(j)}　{shortNames[s.fit[j]]}</option>)}
   </select>
   <button aria-label="下一个炮位" onClick={()=>shift(1)}><ChevronRight/></button>
  </div>
  <button className="repairLink" onClick={()=>{game.inspectId=id;open('service')}}>
   <b>{stopped(s,id)?'已停机':'武器耐久'}</b><strong>{Math.ceil(sim.guns[id].hp)} / {sim.guns[id].maxHp}</strong>
   <span>战地维修</span>
  </button>
  <div className="tabs dockTabs">
   <button aria-pressed={!group} onClick={()=>toggle(false)}><ScanLine/>仅此炮位</button>
   <button aria-pressed={group} onClick={()=>toggle(true)}><Layers3/>同组 {peers.length} 座</button>
  </div>
  <div className="equipment">
   {socketSet(id).map(type=>{
    const b=guns[type],active=type===s.fit[id],rank=rankAt(s,id,type)
    const file='./art/socket'+type+'.webp'
    const locked=!available(s,type)
    return <button key={type} className={locked?'unresearched':''} aria-pressed={choice===type} onClick={()=>locked?open('growth'):choose(type)}>
     <img alt="" src={globalThis.__BASTION_ART?.[file]??file}/>
     <span><b><i className="equipTint" title={signatures[type].name} style={{color:signatures[type].ink}}/>{b.label}</b><small>{b.effect}</small>
      <small>伤害 {power(s,type,id)}　{b.burst?'组间':'间隔'} {b.interval} 秒　{b.turn}°/秒</small></span>
     {locked?<span className="equipRank"><strong>Lv.{learnAt[type]}</strong><small>平台解锁</small></span>:<span className="equipRank"><strong>+{rank}</strong><small>{stopped(s,id,type)?'停机':Math.ceil(condition(s,id,type)*maxHP(s,id,type))+' HP'}</small>{active&&<small><Check/>已装</small>}</span>}
    </button>
   })}
  </div>
  <div className="wellOutput">
   <span>本波 · {pad(id+1)} 号</span>
   <span>伤害 <b>{money(sim.mountStats[id].damage)}</b></span>
   <span>击毁 <b>{sim.mountStats[id].kills}</b></span>
  </div>
  <div className="yardInfo">
   <span>{changes?changes+' 座将更换武器':!todo.length?stage.cap<maxTier?'下一平台等级提高上限':'已强化至上限':group?'强化 '+todo.length+' 座':'伤害 '+power(s,choice,id)+' → '+power(s,choice,id,1)}</span>
   <span>钢材 <b>{money(s.coins)}</b></span>
  </div>
  <button className="primary" disabled={sim.transforming||!changes&&(!todo.length||price>s.coins)} onClick={apply}>
   {sim.transforming?'甲板作业中…':changes?<><Layers3/>换装{shortNames[choice]} · 免费</>:!todo.length?stage.cap<maxTier?'当前平台上限 +'+stage.cap:'已达最高级':price>s.coins?'钢材不足 · 需要 '+money(price):<><ChevronsUp/>强化一级　{money(price)} 钢材</>}
  </button>
  <p className="help">单件强化上限 +{stage.cap}，每级提升 12% 基础伤害和 7.5% 基础耐久。换装保留各自的耐久和等级。{benefit(s,choice)>0&&'同型熟练度加成 +'+benefit(s,choice)+'% 已计入伤害。'}</p>
  <SalvoButton open={open}/>
  <DrillButton {...{game,act,close}}/>
 </div>
}
