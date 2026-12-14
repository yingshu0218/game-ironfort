import {Growth,PlatformKey} from './PlatformPanel'
import {available,learnAt,benefit} from './growth.js'
import {SalvoButton,SalvoGuide} from './SalvoGuide'
import {signatures} from './signatures'
import {hints,nextUpgrade,batchQuote,spend} from './automation.js'
import {priorities,reserves} from './rules.js'
import {Logbook} from './Logbook'
import {AirStats} from './AirStats'
import {FilmHUD} from './FilmHUD'
import {Clapperboard,Orbit} from 'lucide-react'
import {Service,DroneModule,ServiceKey,ServiceReport,Mixer} from './RepairPanel'
import React,{useEffect,useState,useRef,useReducer,useCallback} from 'react'
import {createRoot} from 'react-dom/client'
import {Clock3,Shield,ChevronsRight,Settings,Pause,Play,MapPin,Sun,CloudRain,CloudFog,Snowflake,Wind,Moon,ChevronRight,ArrowBigUp,X,Check,ChartNoAxesCombined,RotateCcw,Mountain,Sailboat,Building2,Landmark,CloudSun,Disc3,Cog,Footprints,Eye,Minimize,ArrowRight,Scan,Maximize2,Plane,Ship,Truck,Focus} from 'lucide-react'
import {isAir,isSea} from './legions'
import {flightAction} from './airspace'
import {sectorCounts} from './approaches'
import {hitRate} from './projectiles'
import {byModule,isPoint,isArea,shortNames} from './batteries'
import {Engine} from './engine'
import {Tools,Armory,Transition,SkyHUD,DrillButton} from './Armory'
import {Archive} from './Archive'
import {Guide,LegionBadge} from './Guide'
import {formations,raidBonus,raidDuration,raidName} from './invasion'
import {WAVE,MAX,frames,items,guns,maps,units,cost,power,money,armor,health,regen,pad,clock,weatherOf,waveBonus} from './rules'
import './style.css'
const skyArt=globalThis.__BASTION_ART?.['./art/skywatch.webp']??'./art/skywatch.webp'
const straitArt=globalThis.__BASTION_ART?.['./art/strait.webp']??'./art/strait.webp'
const polarArt=globalThis.__BASTION_ART?.['./art/polar.webp']??'./art/polar.webp'
const modes=['追随战区','晴朗','阵雨','飘雪','海雾','风沙','阴霾']
const FrameIcons=[Cog,Disc3,Footprints],Scenes=[Mountain,Sailboat,Snowflake,Sun,Building2,Landmark]
const icon=(i,cls='')=><img alt="" className={cls} draggable="false" src={globalThis.__BASTION_ART?.['./art/icon'+i+'.webp']??'./art/icon'+i+'.webp'}/>
function Forecast({s,game}){
 const w=weatherOf(s,game.sim.t)
 const Weather=({'晴朗':s.time<365||s.time>1110?Moon:Sun,'阵雨':CloudRain,'飘雪':Snowflake,'海雾':CloudFog,'风沙':Wind,'阴霾':CloudFog})[w]
 return <><Weather className="gold" fill={Weather===Sun?'currentColor':'none'}/><b>{w}</b><strong>{clock(s.time)}</strong></>
}
function Header({game,open,act}){
 const s=game.s,h=health(s),hp=s.hp/h
 return <>
 <section className="status">
  <div className="brand">
   <button onClick={()=>open('stats')} title="打开战报" aria-label="要塞战报">{icon(6,'crest')}</button>
   <PlatformKey {...{s,open}}/>
  </div>
  <div className="dur"><Shield strokeWidth={2.5}/><b>要塞耐久</b><strong>{money(Math.ceil(s.hp))} <small>/ {money(h)}</small></strong></div>
  <div className="health"><div style={{width:hp*100+'%',background:hp<.3?'#f6573a':undefined}}/></div>
  <ServiceKey game={game} open={open} act={act}/>
 </section>
 <div className="waveWrap">
  <i className="fins"/><button className="wave" onClick={()=>open('stats')} title="战斗统计" aria-label="波次详情"><span>第</span><strong>{pad(s.wave)}</strong><span>波</span><div className="progress"><div style={{width:(s.elapsed/WAVE)*100+'%'}}/></div><i/><Clock3/><b>{clock(Math.ceil(WAVE-s.elapsed))}</b></button><i className="fins"/>
 </div>
 <div className="actions">
  <button className="balance" onClick={()=>open('stats')} aria-label="钢材统计" title="回收钢材">{icon(7)}<strong>{money(s.coins)}</strong></button>
  <i/>
  <button className="square speed" aria-label="切换倍速" title="切换倍速" onClick={()=>act(()=>s.speed=s.speed===3?1:s.speed+1)}><ChevronsRight className="gold" strokeWidth={3}/><b>{s.speed}×</b></button>
  <button className="square" title="暂停 / 继续 [空格]" aria-label={game.paused?'继续':'暂停'} onClick={()=>act(()=>game.paused=!game.paused)}>{game.paused?<Play fill="currentColor"/>:<Pause fill="currentColor"/>}</button>
  <button className="square" aria-label="设置" title="设置" onClick={()=>open('settings')}><Settings strokeWidth={2.6}/></button>
 </div>
 </>
}
function Loadout({game,open}){
 const s=game.s
 return <nav className="rack" aria-label="要塞改装">
 {items.map(([name,long],i)=><button key={i} className="module" aria-label={name} title={long+' · 快捷键 '+(i+1)} onClick={()=>open(i)}>
  <span>Lv.{s.levels[i]}</span>{s.coins>=cost(s,i)&&s.levels[i]<MAX&&<ArrowBigUp fill="currentColor"/>}{icon(i)}<b>{name}</b>
 </button>)}
 </nav>
}
function Burst({game,act}){
 const s=game.s,hot=s.attack>0,busy=s.cool>0
 return <button className={'burst '+(hot?'ignited':busy?'cooling':'')} disabled={busy||game.paused||game.sim.repair>0} onClick={()=>act(()=>game.sim.overdrive())} title="8 秒内强化伤害，射速翻倍 [F]" aria-label="火力全开">
 <div className="ring" style={{'--charge':(hot?s.attack/8:1-s.cool/30)*360+'deg'}}><div className="fire">{busy?<strong>{Math.ceil(hot?s.attack:s.cool)}<small>s</small></strong>:icon(8)}</div></div>
 <b>{hot?'超载中':busy?'冷却中':'火力全开'}</b>
 </button>
}
function Radar({r,game,open,act}){
 const count=game&&sectorCounts(game.sim.enemies)
 const target=game?.look.vector&&game.sim.enemies.find(e=>e.uid===game.look.target)
 return <section className="radar">
  {target?<button type="button" className="skySwitch openYard tracking" title="切换跟拍对象 [Z]" aria-pressed="true" onClick={()=>act(()=>game.vectorView())}>
   <b>{units[target.kind][0]}{target.air?' · '+Math.round(target.p.y)+' 格':''}</b>
   <span>{target.air?flightAction(target):target.mode==='park'?'驻停':'行进'} · {game.look.vector===1?'切换':'返回'} Z</span>
  </button>:game&&<button className="skySwitch openYard" title="切换空战视角 [X]" aria-pressed={!!game.look.sky} onClick={()=>act(()=>game.airView())}>
   {game.look.sky?<Focus/>:<Plane/>}{game.look.sky?'要塞视角':'空战视角'}
  </button>}
  {game&&<div className="approachDial" role="group" aria-label="前后方敌情">
   {[[1,'正面','Q',count.front],[-1,'后方','E',count.rear]].map(([side,label,key,n])=>
    <button key={key} aria-pressed={game.look.axis===side} aria-label={label+'视角'} title={label+' · '+n+' 个敌人 ['+key+']'} onClick={()=>act(()=>game.approachView(side))}>
     <span>{label[0]}</span><strong>{pad(n)}</strong></button>)}
  </div>}
  <button className="scope" aria-label="重置视角" onClick={()=>game.home()} title="雷达半径 230 格 · 点击重置视角"><canvas ref={r} width="320" height="320"/></button>
  {game&&<div className="location">
   <button onClick={()=>open('map')} aria-label="切换战区" title="切换战区"><MapPin/><b>{maps[game.s.map][0]}</b><ChevronRight strokeWidth={3}/></button>
   <button onClick={()=>open('environment')} aria-label="时间与天气" title="时间与天气"><Forecast s={game.s} game={game}/></button>
  </div>}
 </section>
}
function Stat({label,value,extra}){
 return <div className="stat"><span>{label}</span><b>{value}</b>{extra!=null&&<><ArrowRight size={16}/><strong>{extra}</strong></>}</div>
}
function GunReport({records}){
 const rows=[['大口径区域炮',isArea],['小口径单点防御炮',isPoint]]
 return <section className="gunReport" aria-label="本波火炮命中率">
  <header><b>本波火炮命中率</b><span>有效命中 / 已结算</span></header>
  {rows.map(([title,select])=>{
   const types=guns.map((b,i)=>select(b)?i:-1).filter(i=>i>=0)
   let direct=0,burst=0,miss=0
   for(const i of types){
    const r=records[i]
    direct+=r.direct;burst+=r.burst;miss+=r.miss
   }
   const hits=direct+burst,total=hits+miss
   return <div key={title} className="batteryRow" title={types.map(i=>shortNames[i]).join('、')}>
    <div><b>{title}</b><span>{money(hits)} / {money(total)}</span><strong>{hitRate({direct,burst,miss})}</strong></div>
    <div className="accuracyTrack" aria-hidden="true"><i style={{width:(total?100*hits/total:0)+'%'}}/></div>
   </div>
  })}
  <small>按实际伤到敌军的炮弹计数，含对地、对海和对空射击。一发波及多个单位只算一次，不计导弹。</small>
 </section>
}
function ThreatReport({pressure}){
 return <section className="threatReport" aria-label="本波来袭方向">
  <header><b>本波来袭方向</b><span>最近攻击</span><span>发射</span><span>承伤</span></header>
  {Object.entries(pressure).map(([label,row])=><div key={label}>
   <b>{label}</b><span>{row.last??'—'}</span><strong>{money(row.shots)}</strong><strong>{money(Math.round(row.loss))}</strong>
  </div>)}
  <small>按敌人发起攻击时的方位统计。分裂前计一次，承伤含后续灼烧和腐蚀，已扣除装甲减伤。</small>
 </section>
}
function AirReport({sim}){
 const record=sim.aa
 const categories=[['直击',record.direct],['空爆波及',record.burst],['落空',record.miss]]
 const total=record.direct+record.burst+record.miss
 return <section className="airReport" aria-label="本波防空炮战报">
  <div><b>本波防空炮命中率</b><strong>{hitRate(record)}</strong></div>
  {total>0?<><div className="shotBar" aria-hidden="true">
   {categories.map(([label,count])=><i key={label} style={{flex:count}}/>)}
  </div>
  <div className="shotCounts">
   {categories.map(([label,count])=><span key={label}>{label}<strong>{money(count)}</strong></span>)}
  </div>
  </>:<small>本波还没有结算的对空炮弹。</small>}
  <AirStats sim={sim}/>
 </section>
}
function Switch({value,set,label}){
 return <button className={'toggler '+(value?'on':'')} role="switch" aria-checked={value} onClick={()=>set(!value)} aria-label={label}><i/></button>
}
function Weapons({s,next,full,i,sim}){
 const selection=byModule(i)
 return <div className="specs">
  {selection.map(b=>{
   const type=guns.indexOf(b)
   const mounts=sim.guns.filter(m=>m.built&&m.type===type)
   const active=m=>m.focus&&m.focus.hp>0
   const aligned=mounts.filter(m=>active(m)&&m.aligned).length
   const turning=mounts.filter(m=>active(m)&&!m.aligned).length
   const damage=b.module===1&&b.bore===3?'每发伤害':b.module===2&&b.bore===2?'每轮伤害':'单发伤害'
   return <section key={b.label}>
    <h3>{b.label}<small>{available(s,type)?mounts.length+' 座':'平台 Lv.'+learnAt[type]+' 解锁'}</small></h3>
    <div className="effectName">{b.effect}　·　交战距离 {b.reach} 格</div>
    <div className="specTint" style={{color:signatures[type].ink}}>{signatures[type].name}{benefit(s,type)>0&&'　熟练度 +'+benefit(s,type)+'%'}</div>
    {(isPoint(b)||isArea(b))&&<div className="weaponRate">
     <span>{isPoint(b)?'单发直击':'爆炸半径 '+b.splash+' 格'}</span>
     <span>本波命中 <b>{hitRate(sim.gunnery[type])}</b></span>
    </div>}
    <Stat label={damage} value={power(s,type)} extra={!full?power(next,type):null}/>
    <div className="rates">
     <span>{type===1?'齐射周期':b.burst?'组间装填':'攻击间隔'}<b>{b.interval} 秒</b></span>
     <span>最大转速<b>{b.turn}°/秒</b></span>
    </div>
    <div className="aimLine" title="绿色表示已对准，金色表示正在转向，灰色表示等待目标">
     <span>{mounts.map(m=><i key={m.id} className={m.disabled?'offline':!active(m)?'':m.aligned?'aligned':'turning'}/>)}</span>
     已对准 {aligned}　转向中 {turning}{mounts.some(m=>m.disabled)&&'　停机 '+mounts.filter(m=>m.disabled).length}
    </div>
   </section>
  })}
  {s.attack>0&&<div className="autoNote">超载中　伤害 × 1.35　间隔 × 0.48<br/>面板显示常规状态下的数值。</div>}
 </div>
}
function Upgrade({game,index,act,open,close}){
 const s=game.s,i=index,lv=s.levels[i],price=cost(s,i),ok=s.coins>=price,full=lv===MAX
 let next={...s,levels:s.levels.slice()};next.levels[i]++
 return <>
 <div className="previewItem">{icon(i)}<div><em>Lv.{lv}</em><p>{items[i][2]}</p></div></div>
 {i<4&&<button className="line socketEntry" onClick={()=>{game.dockId=i===2&&game.sim.guns[56].built?56:game.sim.guns.find(g=>g.built&&(i===1?g.type===1:guns[g.type].module===i))?.id??[1,9,7,19][i];open('yard')}}><Cog/>炮位改装与单独强化<ChevronRight/></button>}
 {i===5&&<button className="line" onClick={()=>open('growth')}><ChevronsRight/>平台成长与扩建<kbd>9</kbd></button>}
 {i===4&&<button className="line" onClick={()=>open('service')}><Shield/>要塞自愈和维修无人机<kbd>U</kbd></button>}
 {i===2&&<DrillButton {...{game,act,close}}/>}
 {i<4?<Weapons {...{s,next,full,i}} sim={game.sim}/>:i===4?<><Stat label="耐久上限" value={money(health(s))} extra={!full?money(health(next)):null}/><Stat label="每秒修复" value={regen(s)} extra={!full?regen(next):null}/></>:<>
  {frames.map(([a,b],k)=>{let I=FrameIcons[k];return <button key={a} className={'choice '+(s.chassis===k?'picked':'')} onClick={()=>act(()=>{if(game.sim.frame(k))close()})} aria-label={a} aria-pressed={s.chassis===k}>
   <I/><div><b>{a}</b><small>{b}</small></div>{s.chassis===k&&<Check/>}
  </button>})}
  <button className="line" onClick={()=>act(()=>{game.chassisView();close()})}><Footprints/>{game.look.chassis?'返回要塞视角':'底盘跟拍'}<kbd>K</kbd></button>
  <Stat label="伤害减免" value={(armor(s)*100).toFixed(1)+'%'} extra={full?null:(armor(next)*100).toFixed(1)+'%'}/>
 </>}
 <button className="primary" aria-label="升级" disabled={!ok||full} onClick={()=>act(()=>game.sim.level(i))}>{full?'已达最高级':<>{ok?'升级':'钢材不足'}{icon(7)}{money(price)}</>}</button>
 <div className="footNote">持有钢材　{money(s.coins)}{i<4&&<><br/>此处升级整个模块，显示强化前的基础伤害。</>}</div>
 </>
}
function Encounter({game,open}){
 const s=game.sim.state,id=s.raidGroup,q=formations[id]
 const elite=game.sim.enemies.find(e=>e.kind===4)
 if(!q&&!elite)return null
 const group=q&&game.sim.plan.raids[id===0?0:1]
 const Icon=!group?Shield:group.every(isAir)?Plane:group.every(isSea)?Ship:Truck
 const portion=q?s.raidLeft/q.count:elite.hp/elite.max
 return <button className="encounter" onClick={()=>open('stats')} aria-label="查看来袭编队">
  <Icon/><b>{q?raidName(game.sim.plan,id):'攻城巨兽'}</b>
  <span>{q?s.raidLeft+' / '+q.count:Math.ceil(portion*100)+'%'}</span>
  {q&&<strong>{Math.max(1,Math.ceil(q.start+raidDuration-s.elapsed))}s</strong>}
  <i style={{transform:'scaleX('+portion+')'}}/>
 </button>
}
function AutoBudget({game,act}){
 const {s,sim}=game,next=nextUpgrade(s),batch=batchQuote(s)
 const gap=next?Math.max(0,next.price+s.reserve-s.coins):0
 const remaining=Math.max(0,s.coins-s.reserve)
 const rate=next?Math.min(1,remaining/next.price):1
 const wait=game.paused?'已暂停':sim.repair?'要塞修复中':Math.ceil(sim.upgradeTimer)+' 秒后'
 const count=batch.steps.length,previous=sim.lastUpgrade
 function choose(field,v){act(()=>{s[field]=v;sim.upgradeTimer=5})}
 return <div className="autoBudget">
  <div className="optionSet" role="group" aria-label="升级偏好">{priorities.map((title,i)=>
   <button key={i} aria-pressed={i===s.priority} className={s.priority===i?'picked':''} onClick={()=>choose('priority',i)}>{title}</button>
  )}</div>
  <div className="autoNote">{hints[s.priority]}每 5 秒尝试升级一次。</div>
  <div className="funds"><b>预留钢材</b><span>可用 {money(remaining)}</span></div>
  <div className="optionSet" role="group" aria-label="预留钢材">{reserves.map(v=>
   <button key={v} aria-pressed={s.reserve===v} className={s.reserve===v?'picked':''} onClick={()=>choose('reserve',v)}>{v===0?'无':v>=10000?(v/10000)+' 万':money(v)}</button>
  )}</div>
  {next?<div className="nextStep">
   <div><b>下次　{next.name} Lv.{next.level+1}</b><span>{money(next.price)}</span></div>
   <div className="budgetTrack"><i style={{transform:'scaleX('+rate+')'}}/></div>
   <small>{gap?'还需回收 '+money(gap)+' 钢材':wait+'　·　升级后剩余 '+money(s.coins-next.price)}</small>
  </div>:<div className="autoNote">八项模块均已满级</div>}
  {count>=2&&<button className="buyBatch" onClick={()=>act(()=>{
    if(!spend(sim,batch))game.toast('升级方案已变化，请查看最新费用')
   })}><span>立即连升 {count} 次</span><strong>−{money(batch.price)} 钢材</strong></button>}
  {previous&&<small className="paid">上次升级　{previous.steps.map(q=>q.name).join('、')}　−{money(previous.price)}</small>}
 </div>
}
function SettingsPanel({game,act,open,close}){
 const s=game.s
 const [tab,setTab]=useState(0)
 const change=fn=>()=>act(()=>{fn();close()})
 return <>
 <div className="tabs" aria-label="设置类别">
 {['战斗','镜头','存档'].map((name,i)=><button key={i} aria-pressed={tab===i} onClick={()=>setTab(i)}>{name}</button>)}
 </div>
 {tab===0&&<>
  <div className="stat"><span>自动升级</span><Switch value={s.autoLevel} label="自动升级" set={v=>act(()=>{s.autoLevel=v;game.sim.upgradeTimer=5})}/></div>
  {s.autoLevel&&<AutoBudget game={game} act={act}/>}
  <div className="stat"><span>自动超载</span><Switch value={s.autoBurst} label="自动超载" set={v=>act(()=>s.autoBurst=v)}/></div>
  {s.autoBurst&&<div className="autoNote">敌方编队来袭时，如果大招已冷却，自动开启火力全开。</div>}
  <div className="stat"><span>音乐与音效　M</span><Switch value={s.sound} label="音乐与音效" set={v=>act(()=>{s.sound=v;if(v&&!s.volume)s.volume=65})}/></div>
  {s.sound&&<div className="audioPrefs">
   <Mixer game={game}/>
   <div className="stat"><span>声音模式</span><div className="optionSet">{['影院','夜间'].map((m,i)=><button key={m} className={+s.nightMix===i?'picked':''} aria-pressed={+s.nightMix===i} onClick={()=>act(()=>s.nightMix=i===1)}>{m}</button>)}</div></div>
   <div className="autoNote">{s.nightMix?'减轻低频与突发音量，适合长时间挂机。':'立体声方位随镜头变化，配乐随战况变化。'}</div>
  </div>}
  <div className="stat"><span>镜头震动</span><Switch value={s.shake} label="镜头震动" set={v=>act(()=>s.shake=v)}/></div>
  <div className="stat"><span>弹幕强度</span><div className="optionSet" role="group" aria-label="弹幕强度">{['柔和','标准','震撼'].map((m,i)=><button key={m} className={s.barrage===i?'picked':''} aria-pressed={s.barrage===i} onClick={()=>act(()=>s.barrage=i)}>{m}</button>)}</div></div>
  <button className="line" onClick={()=>open('growth')}><ChevronsRight/>平台成长与舰队存档<kbd>9</kbd></button>
  <SalvoButton open={open}/>
  <div className="stat"><span>伤害数字</span><div className="optionSet" role="group" aria-label="伤害数字">{['关闭','重击','全部'].map((m,i)=><button key={m} className={s.damageText===i?'picked':''} aria-pressed={s.damageText===i} onClick={()=>act(()=>s.damageText=i)}>{m}</button>)}</div></div>
  {s.damageText>0&&<div className="autoNote">{s.damageText===1?'显示重击与击毁。':''}连射伤害合并显示，橙色表示击毁。电影观战和演练中隐藏。</div>}
  <div className="stat"><span>敌军血条</span><Switch value={s.showBars} label="敌军血条" set={v=>act(()=>s.showBars=v)}/></div>
  <div className="stat"><span>画面精度</span><div className="optionSet">{['流畅','自动','精细'].map(v=><button key={v} className={s.quality===v?'picked':''} onClick={()=>act(()=>{s.quality=v;game.budget.reset();game.resize()})}>{v}</button>)}</div></div>
  <button className="line" onClick={()=>open('environment')}><CloudSun/>时间与天气<ChevronRight/></button>
  <button className="line" onClick={()=>open('stats')}><ChartNoAxesCombined/>要塞战报<ChevronRight/></button>
  <button className="line" onClick={()=>setTab(1)}><Focus/>观战与全屏<ChevronRight/></button>
  <button className="line" onClick={()=>open('service')}><Shield/>战地维修<kbd>U</kbd></button>
  <button className="line" onClick={()=>open('drone')}><ChevronsRight/>维修无人机 · Lv.{s.droneLevel}<kbd>7</kbd></button>
  <p className="help">数字键 1–6 升级基础模块，7 升级维修无人机，B 改装炮位。I 机甲越野，A 防空演练，T 海战演练。空格暂停，F 开启火力全开。</p>
 </>}
 {tab===1&&<>
  <div className="stat"><span>变形特写</span><Switch value={s.closeups} label="变形特写" set={v=>act(()=>s.closeups=v)}/></div>
  <button className="line" onClick={change(()=>game.cinema())}><Clapperboard/>电影观战<kbd>Y</kbd></button>
  <button className="line" onClick={change(()=>game.trackRound())}><Orbit/>弹道跟拍<kbd>O</kbd></button>
  <div className="autoNote">跟拍时，镜头会追随下一轮炮击或防空火力，自动慢放至落点。按 N 换镜、S 慢放、H 隐藏界面，拖动画面即可接管。</div>
  <button className="line nightPreview skyPreview" onClick={change(()=>game.skyWatch())}>
   <img alt="" src={skyArt}/>
   <span><b>穿云观战</b><small>战役实况 · 跟随机群穿过弹幕</small></span><kbd>D</kbd>
  </button>
  <button className="line nightPreview straitPreview" onClick={change(()=>game.startDrill({strait:true}))}>
   <img alt="" src={straitArt}/>
   <span><b>海峡夜战</b><small>30 秒 · 独立编组 · 不影响战役</small></span><kbd>W</kbd>
  </button>
  <button className="line nightPreview" onClick={change(()=>game.startDrill({polar:true}))}>
   <img alt="" src={polarArt}/>
   <span><b>极夜防空演练</b><small>24 秒 · 不影响战役</small></span><kbd>P</kbd>
  </button>
  <button className="line" onClick={change(()=>game.airView())}><Plane/>{game.look.sky?'返回要塞视角':'空战视角'}<kbd>X</kbd></button>
  <button className="line" onClick={change(()=>game.vectorView())}><Focus/>{game.look.vector===2?'退出跟拍':game.look.vector?'切换到僚机':'大型单位跟拍'}<kbd>Z</kbd></button>
  <button className="line" onClick={change(()=>game.startDrill({walkers:true}))}><Footprints/>机甲越野 · 24 秒<kbd>I</kbd></button>
  <button className="line" onClick={change(()=>game.startDrill({fleet:true}))}><Ship/>海战演练 · 24 秒<kbd>T</kbd></button>
  {[[1,'正面','Q'],[-1,'后方','E']].map(([side,label,key])=><button key={key} className="line" onClick={change(()=>game.approachView(side))}><Scan/>{game.look.axis===side?'返回要塞视角':label+'视角'}<kbd>{key}</kbd></button>)}
  <button className="line" onClick={change(()=>game.chassisView())}><Footprints/>{game.look.chassis?'返回要塞视角':'底盘跟拍'}<kbd>K</kbd></button>
  <button className="line" onClick={change(()=>game.panorama())}><Scan/>{game.look.zoom>1.8?'返回近景':'全域视角'}<kbd>V</kbd></button>
  <button className="line" onClick={change(()=>game.toggleCruise())}><Disc3/>{game.cruise?'停止环绕':'自动环绕'}<kbd>C</kbd></button>
  {document.fullscreenEnabled&&<button className="line" onClick={change(()=>game.fullscreen())}><Maximize2/>{document.fullscreenElement?'退出全屏':'全屏观战'}<kbd>G</kbd></button>}
  <button className="line" onClick={change(()=>game.clean=true)}><Eye/>纯净观战<kbd>H</kbd></button>
  <button className="line" onClick={change(()=>game.home())}><RotateCcw/>重置视角<kbd>R</kbd></button>
  <p className="help">雷达金色扇区指向正面，青色扇区指向后方，数字表示当前敌人数。全域视角每圈相隔 50 格，细线连接飞机与地面投影。金圈显示我方舰炮和副炮的落点，红圈显示敌方重炮的落点。绿箭头表示低空，金色表示中空，白色表示高空。空域颜色随高度变化。按 Z 依次跟拍大型单位、僚机，再返回原视角。拖动旋转，滚轮或双指缩放，双击复位。纯净观战时可点右上角恢复界面。</p>
 </>}
 {tab===2&&<Archive {...{game,close}}/>}
 </>
}
function Panel({game,panel,act,open,close}){
 const s=game.s,upgrade=typeof panel==='number'
 const title=upgrade?items[panel][1]:({growth:'平台成长',trails:'弹道对照',drone:'维修无人机',service:'战地维修',yard:'炮位改装',settings:'战斗设置',map:'切换战区',environment:'时间与天气',stats:'要塞战报',guide:'军团图鉴'})[panel]
 return <div className="veil" onPointerDown={e=>{if(e.target===e.currentTarget)close()}}>
  <section className={panel==='growth'?'panel buildPanel':panel==='trails'?'panel salvoGuide':panel==='service'?'panel workshop servicePanel':panel==='guide'?'panel fieldGuide':panel==='yard'?'panel workshop':panel==='stats'?'panel logPanel':upgrade?'panel loadoutPanel':'panel'} role="dialog" aria-modal="true" aria-label={title}>
   <div className="phead"><h2>{title}</h2><button aria-label="关闭" onClick={close} autoFocus><X/></button></div>
   {upgrade&&<Upgrade game={game} index={panel} {...{act,open,close}}/>}
   {panel==='growth'&&<Growth {...{game,act,open,close}}/>}
   {panel==='trails'&&<SalvoGuide game={game}/>}
   {panel==='yard'&&<Armory {...{game,act,close,open}}/>}
   {panel==='drone'&&<DroneModule {...{game,act,open,close}}/>}
   {panel==='service'&&<Service {...{game,act,open,close}}/>}
   {panel==='map'&&<>
    {maps.map(([name,detail],i)=>{const I=Scenes[i];return <button key={name} aria-label={name} aria-pressed={i===s.map} className={'choice '+(i===s.map?'picked':'')} onClick={()=>act(()=>{game.setMap(i);close()})}><I/><div><b>{name}</b><small>{detail}</small></div>{i===s.map?<Check/>:<ChevronRight/>}</button>})}
    <button className="drillButton" onClick={()=>act(()=>{game.startDrill({fleet:true});close()})}><Ship/>海战演练<span>24 秒 · 不影响战役</span><Play/></button>
    <button className="drillButton" onClick={()=>act(()=>{game.startDrill({walkers:true});close()})}><Footprints/>机甲越野<span>24 秒 · 不影响战役</span><Play/></button>
    <button className="drillButton" onClick={()=>act(()=>{game.startDrill({strait:true});close()})}><Ship/>海峡夜战<span>30 秒 · 不影响战役</span><Play/></button>
    <p className="footNote">转移战区保留波次、耐久和所有升级。</p>
   </>}
   {panel==='environment'&&<>
    <div className="forecast"><Forecast s={s} game={game}/></div>
    <div className="stat"><span>昼夜流逝</span><Switch value={s.auto} label="昼夜流逝" set={v=>act(()=>s.auto=v)}/></div>
    <input type="range" min="0" max="1439" step="1" value={Math.floor(s.time)} aria-label="时间" onChange={e=>act(()=>{s.time=+e.target.value;s.auto=false})}/>
    <div className="hours"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
    <div className="optionSet times" aria-label="固定时刻">
     {['黎明','正午','黄昏','午夜'].map((name,i)=>{
      const time=[380,720,1065,0][i]
      return <button key={i} className={!s.auto&&s.time===time?'picked':''} aria-pressed={!s.auto&&s.time===time} onClick={()=>act(()=>{s.auto=false;s.time=time})}>{name}</button>
     })}
    </div>
    <div className="optionSet weather">{modes.map((v,i)=><button key={i} className={s.weather===i-1?'picked':''} onClick={()=>act(()=>s.weather=i-1)}>{v}</button>)}</div>
    <p className="help">拖动时间轴可固定时刻。选择「追随战区」后，天气会随所在地区自动变换。{s.map===2&&"晴朗的午夜更容易看清极光。"}</p>
    <button className="primary" onClick={close}>返回战场</button>
   </>}
   {panel==='settings'&&<SettingsPanel {...{game,act,open,close}}/>}
   {panel==='guide'&&<Guide {...{game,act,open,close}}/>}
   {panel==='stats'&&<Logbook {...{game,act,close}}>
     <button className="line" onClick={()=>open('guide')}><Shield/>{game.sim.plan.army.title} · {game.sim.plan.mode}<ChevronRight/></button>
     <ServiceReport game={game} open={open}/>
     <ThreatReport pressure={game.sim.pressure}/>
     <GunReport records={game.sim.gunnery}/>
     <AirReport sim={game.sim}/>
     <Stat label="本波最远开火距离" value={game.sim.longest?game.sim.longest+' 格':'—'}/>
     <Stat label="当前战区" value={maps[s.map][0]}/><Stat label="要塞底盘" value={frames[s.chassis][0]}/>
     <Stat label="历史最高波次" value={'第 '+s.record+' 波'}/><Stat label="累计歼敌" value={money(s.kills)}/><Stat label="建筑摧毁" value={money(s.breaks)}/>
     <Stat label="击退编队" value={money(s.cleared)+' 批'}/>
     {s.raidGroup>=0&&<div className="autoNote">{raidName(game.sim.plan,s.raidGroup)}　剩余 {s.raidLeft} 个目标，限时击退可获得 {money(raidBonus(s,s.raidGroup))} 钢材。</div>}
     <Stat label="累计回收钢材" value={money(s.earned)}/><Stat label="本波奖励" value={'+'+money(waveBonus(s.wave))+' 钢材'}/>
     <p className="help">每波 60 秒，第 12 秒和第 42 秒会出现带金色标记的编队，限时 16 秒。击退可获得额外钢材。守住整波可修复 12.5% 耐久。每 5 波出现精英。失守后回退两波，自动修复再战。离线最多回收 8 小时钢材。</p>
     <button className="primary" onClick={close}>继续观战</button>
   </Logbook>}
  </section>
 </div>
}
function App(){
 const canvas=useRef(null),overlay=useRef(null),radar=useRef(null)
 const [game,setGame]=useState(null),[panel,setPanel]=useState(null),[error,setError]=useState('')
 const [,notify]=useReducer(v=>v+1,0)
 const close=useCallback(()=>setPanel(null),[])
 const act=useCallback(fn=>{
  if(!game)return
  fn();game.syncSound(true)
  if(game.s.sound&&!game.focusShot)game.sound.play('ui')
  game.persist();game.dirty=true;notify()
 },[game])
 useEffect(()=>{
  let g
  let disposed=false
  let t=setTimeout(async()=>{
   try{
    g=new Engine(canvas.current,overlay.current,radar.current,notify)
    if(!await g.ready){if(!disposed)setError('场景资源加载失败，请检查网络后重试。');return}
   if(disposed)return
   g.render()
   g.start();setGame(g)
   }catch(e){console.error(e);setError('无法启动 3D 画面，请使用支持 WebGL 2 的浏览器并开启硬件加速。')}
  },50)
  return ()=>{disposed=true;clearTimeout(t);g?.destroy()}
 },[])
 useEffect(()=>{
  if(!game)return
  const onKey=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
   if(e.code==='Escape'){
    if(panel!=null)close()
    else if(game.film)act(()=>game.cinema())
    else if(game.exercise)act(()=>game.stopDrill())
    else act(()=>game.clean=false)
    return
   }
   if(e.code==='KeyM'){act(()=>{const s=game.s;s.sound=!s.sound||!s.volume;if(!s.volume)s.volume=65});return}
   if(panel!=null||['INPUT','SELECT'].includes(e.target.tagName)||game.focusShot)return
   if(e.code==='KeyW'&&(!game.exercise||game.sim.strait)){
    act(()=>game.sim.strait?game.stopDrill():game.startDrill({strait:true}));return
   }
   if(e.code==='KeyP'&&(!game.exercise||game.sim.polar)){
    act(()=>game.sim.polar?game.stopDrill():game.startDrill({polar:true}));return
   }
   if(e.code==='KeyD'&&!game.sim.polar&&!game.sim.showcase){act(()=>game.skyWatch());return}
   if(e.code==='KeyA'&&game.exercise&&game.film?.skyWatch){act(()=>game.stopDrill());return}
   if(e.code==='KeyO'&&!game.exercise){act(()=>game.trackRound());return}
   if(e.code==='KeyY'&&(!game.exercise||game.sim.polar||game.sim.strait||game.film?.skyWatch)){act(()=>game.cinema());return}
   if(game.film){
    if(e.code==='KeyN')act(()=>game.film.skip=true)
    if(e.code==='KeyS')act(()=>game.film.slow=!game.film.slow)
    if(e.code==='KeyH')act(()=>game.clean=!game.clean)
    if(e.code==='KeyG')game.fullscreen()
    if(e.code==='Space'){e.preventDefault();act(()=>game.paused=!game.paused)}
    if(e.code==='KeyF'&&!game.paused&&!game.exercise)act(()=>game.sim.overdrive())
    return
   }
   if(e.code==='KeyI'&&(!game.exercise&&!game.clean||game.sim.showcase?.walkers)){
    act(()=>game.exercise?game.stopDrill():game.startDrill({walkers:true}));return
   }
   if(e.code==='KeyQ'||e.code==='KeyE'){act(()=>game.approachView(e.code==='KeyQ'?1:-1));return}
   if(e.code==='KeyK'){act(()=>game.chassisView());return}
   if(e.code==='KeyZ'&&!game.sim.showcase){act(()=>game.vectorView());return}
   if(e.code==='KeyX'){act(()=>game.airView());return}
   if(e.code==='KeyV'){act(()=>game.panorama());return}
   if(game.exercise){
    if(e.code==='KeyA'||e.code==='KeyT'&&game.sim.showcase?.fleet)act(()=>game.stopDrill())
    if(e.code==='KeyD'&&game.sim.showcase)act(()=>game.followEnemy())
    if(e.code==='KeyC')act(()=>game.toggleCruise())
    if(e.code==='KeyG')game.fullscreen()
    return
   }
   if(e.key==='7'&&!game.clean)setPanel('drone')
   if(e.key==='8'&&!game.clean)setPanel('trails')
   if(e.key==='9'&&!game.clean)setPanel('growth')
   if(e.code==='KeyU'&&!game.clean)setPanel('service')
   if(e.code==='KeyJ')act(()=>game.droneView())
   if(e.code==='KeyB'&&!game.clean)setPanel('yard')
   if(e.code==='KeyT'&&!game.clean)act(()=>game.startDrill({fleet:true}))
   if(e.code==='KeyA'&&!game.clean)act(()=>game.startDrill())
   if(e.code==='Space'){e.preventDefault();act(()=>game.paused=!game.paused)}
   if(e.code==='KeyF'&&!game.paused&&!game.exercise)act(()=>game.sim.overdrive())
   if(e.code==='KeyH')act(()=>game.clean=!game.clean)
   if(e.code==='KeyG')game.fullscreen()
   if(e.code==='KeyC')act(()=>game.toggleCruise())
   if(e.code==='KeyL'&&!game.clean)setPanel('guide')
   if(e.code==='KeyR')game.home()
   if(!game.clean&&/^[1-6]$/.test(e.key))setPanel(+e.key-1)
  }
  window.addEventListener('keydown',onKey)
  return ()=>window.removeEventListener('keydown',onKey)
 },[game,act,close,panel])
 return <main className={game?.clean?'clean':''}>
  <canvas className="world" ref={canvas} aria-label="3D 战场，拖动旋转视角，滚轮缩放，双击复位"/>
  <canvas className="layer" ref={overlay}/>
  <div className="shade"/>
  <div className={'hud'+(game?.focusShot||game?.exercise||game?.film?' filming':'')} inert={panel!=null||!!game?.focusShot||!!game?.exercise||!!game?.film}>
   <Radar game={game} r={radar} open={setPanel} act={act}/>
   {game&&!game.film&&<>
    <Header game={game} open={setPanel} act={act}/>
    <Tools game={game} open={setPanel} act={act}/>
    <LegionBadge game={game} open={setPanel}/>
    <Loadout game={game} open={setPanel}/>
    <Burst game={game} act={act}/>
    {game.paused?<button className="notice" onClick={()=>act(()=>game.paused=false)}><Play size={16} fill="currentColor"/>已暂停 · 继续战斗</button>:game.sim.repair>0?<div className="notice">要塞修复中　{Math.ceil(game.sim.repair)}s</div>:game.message?<div className="notice" role="status">{game.message}</div>:<Encounter game={game} open={setPanel}/>}
   </>}
  </div>
  {game?.film&&!game.clean&&<FilmHUD game={game} act={act}/>}
  {game?.exercise&&!game.film&&<SkyHUD {...{game,act}}/>}
  {game?.focusShot&&<Transition game={game}/>}
  {panel!=null&&<Panel key={panel} game={game} panel={panel} act={act} open={setPanel} close={close}/>}
  {game?.clean&&<button className="restore" aria-label="显示界面" onClick={()=>act(()=>game.clean=false)}><Minimize/></button>}
  {(!game||game.contextLost)&&<div className="loader" role="status"><img className="splash" src={polarArt} alt=""/>{icon(6)}<b>钢铁要塞</b>
    {error||game?.contextLost?<><p>{error||'画面暂时中断，正在尝试恢复…'}</p><button className="primary" onClick={()=>location.reload()}>重新载入</button></>:<><i/><span>正在装载战区</span></>}
  </div>}
 </main>
}
createRoot(document.getElementById('root')).render(<App/>)
