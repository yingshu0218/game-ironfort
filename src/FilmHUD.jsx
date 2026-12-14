import React from 'react'
import {Pause,Play,SkipForward,EyeOff,X,Shield,Volume2,VolumeX,Timer,Moon,Orbit,Ship,Repeat2,Plane} from 'lucide-react'
import {flightCounts} from './skyfire'
import {hitRate} from './projectiles'
import {shotLabel} from './cinema'
import {pad,maps,health,clock,money,WAVE} from './rules'

export function FilmHUD({game,act}){
 const {film,sim,s}=game
 const now=film.shot,sound=s.sound&&s.volume>0
 const live=sim.state,hp=Math.min(100,Math.ceil(100*live.hp/health(live)))
 const drill=!!(sim.polar||sim.strait)
 const watch=film.skyWatch,exercise=watch&&!!game.exercise
 const duration=sim.strait?sim.showcase.duration:sim.polar||exercise?24:WAVE
 const counts=watch&&flightCounts(sim)
 const chase=now?.type==='chase'
 let subtitle=clock(live.time)+'　'+game.weather
 if(sim.strait){
  const rounds=sim.guns.reduce((sum,g)=>sum+(g.type===1?sim.mountStats[g.id].rounds:0),0)
  subtitle='舰炮 '+rounds+' 发　·　歼灭 '+live.kills
 }
 if(watch)subtitle='在空 '+counts.active+' 发　·　已飞越 '+counts.passed+' 发'
 if(film.tracking)subtitle=chase?'实况跟拍　/　'+film.trackingRate+'×':'等待下一轮炮击或防空火力'
 if(chase&&now.result&&now.b.affected){
  const b=now.b
  subtitle=money(Math.round(b.dealt))+' 伤害 · '+b.affected+' 个目标'+(b.eliminated?' · 歼灭 '+b.eliminated:'')
 }
 const press=fn=>()=>act(fn)
 return <section className="cinema" aria-label="电影观战">
  <header>
   <div><i/>{watch?(exercise?'防空演练':'第 '+pad(s.wave)+' 波')+'　穿云观战':sim.strait?'海峡夜战　霜潮编队':(sim.polar?'极夜防空演练':'第 '+pad(s.wave)+' 波')+'　'+sim.plan.army.name+' · '+sim.plan.mode}</div>
   <span><Shield/>{hp}%</span><strong>{clock(Math.ceil(duration-live.elapsed))}</strong>
  </header>
  <div className={'filmExtras'+(!watch&&!drill?' fullViews':'')}>
   {watch?<div className="watchRate">防空命中率 <b>{hitRate(sim.aa)}</b></div>:drill?<button className="trackKey repeatKey" aria-pressed={!!film.repeat} onClick={press(()=>film.repeat=!film.repeat)}><Repeat2/>{film.repeat?'循环中':'循环播放'}</button>:<>
   <button className="trackKey" aria-pressed={film.tracking} title="自动跟拍炮击和防空火力 [O]" onClick={press(()=>game.trackRound())}><Orbit/>{film.tracking?'停止跟拍':'弹道跟拍'}</button>
   <button className="watchKey" title="穿云观战 [D]" onClick={press(()=>game.skyWatch())}><Plane/>穿云观战</button>
   <button className="polarKey" title="观看极夜防空演练，战役进度不变 [P]" onClick={press(()=>game.startDrill({polar:true}))}><Moon/>极夜演练</button>
   <button className="straitKey" title="观看海峡夜战，战役进度不变 [W]" onClick={press(()=>game.startDrill({strait:true}))}><Ship/>海峡夜战</button>
   </>}
  </div>
  <div className="filmTitle" key={film.take}>
   <small>{maps[live.map][0]}　/　{subtitle}</small>
   <b>{game.paused?'已暂停':sim.repair?'要塞修复中':shotLabel(sim,now)}</b>
   <div className="filmTrack"><i style={{transform:'scaleX('+(chase?now.progress:now?Math.min(1,now.age/now.length):0)+')'}}/></div>
  </div>
  <div className="filmKeys">
   <button aria-label={sound?'关闭声音':'开启声音'} title="声音 [M]" onClick={press(()=>{s.sound=!sound;if(!s.volume)s.volume=65})}>{sound?<Volume2/>:<VolumeX/>}</button>
   <button aria-label="隐藏界面" title="隐藏界面 [H]" onClick={press(()=>game.clean=true)}><EyeOff/></button>
   <button aria-label={game.paused?'继续':'暂停'} title="暂停或继续 [空格]" onClick={press(()=>game.paused=!game.paused)}>{game.paused?<Play/>:<Pause/>}</button>
   <button aria-pressed={film.slow} title="战斗慢放 [S]" onClick={press(()=>film.slow=!film.slow)}><Timer/>{film.slow?film.trackingRate+'×':chase?'更慢':'慢放'}</button>
   <button title="切换镜头 [N]" onClick={press(()=>film.skip=true)}><SkipForward/>换镜</button>
   <button className="endFilm" title="退出电影观战 [Y]" onClick={press(()=>game.cinema())}><X/>退出</button>
  </div>
 </section>
}
