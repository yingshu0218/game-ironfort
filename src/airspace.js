import {sin,clamp} from './mesh.js'
import {smooth} from './motion.js'
// The simulation uses Y for altitude. +Z points along the road. Selected
// wingmen can now cross from one end of the road to the other in one pass.
export const flights={
 2:{band:'中空',base:51,depth:30,spread:5.7,edge:167,swing:2.1,rate:.86},
 5:{band:'高空',base:83,depth:11,spread:6.7,edge:204,swing:2.11,rate:.42},
 7:{band:'高空',base:79,depth:34,spread:6.1,edge:185,swing:3.3,rate:.98},
 9:{band:'低空',base:7.7,depth:2.8,spread:1.32,edge:136,swing:.88,rate:2.2},
 12:{band:'低空',base:9.1,depth:2.9,spread:1.87,edge:143,swing:.76,rate:1.44},
 14:{band:'中空',base:62,depth:34,spread:5.3,edge:172,swing:3.37,rate:1.16},
 18:{band:'中空',base:59,spread:3,edge:176,swing:1.25,rate:.58},
 19:{band:'高空',base:85,spread:4,edge:201,swing:1.8,rate:.42},
 20:{band:'中空',base:71,spread:3,edge:168,swing:2.2,rate:1.96},
 22:{band:'高空',base:91,spread:3,edge:194,swing:1.8,rate:.62},
 23:{band:'高空',base:76,spread:4,edge:184,swing:1.54,rate:.87},
 30:{band:'低空',base:12,spread:1.6,edge:152,swing:1.63,rate:2.1},
 31:{band:'中空',base:63,spread:6,edge:182,swing:2.4,rate:1.47},
 32:{band:'高空',base:99,spread:4,edge:206,swing:2.2,rate:.41}
}
export const flightName=k=>flights[k]?.band
export const liveBand=e=>e.p.y<19?'低空':e.p.y<52?'中空':'高空'
export const isGiant=k=>k>=18&&k<=23
export const isFlyby=e=>e.mode==='cross'||e.mode==='zoom'
const entry=[126,151,0,148,169,0,128,0,126,0,137,156,0,131,0,141,139,163,0,0,0,172,0,0,141,158,168,146,166,182]
export const front=k=>flights[k]?.edge??entry[k]
export const entryRange=[126,222]
export const battlefieldRadius=230
export function laneHeight(k,u,slot){
 const p=flights[k]
 return p?p.base+(u*1.35-.675+clamp(slot,-1,1)*.325)*p.spread:0
}
// A signed length along the pass remains continuous as the ground distance
// to the city starts increasing again. Wings split vertically then rejoin.
export const alongPass=e=>e.p.x*e.courseX+e.p.z*e.courseZ
export function flyingY(e,d,t){
 const k=e.kind,f=flights[k],sway=f.swing*sin(t*f.rate+e.uid*.87)
 const a=e.age,phase=e.uid*.73,slot=clamp(e.slot,-1,1)
 if(isFlyby(e)){
  const s=alongPass(e)
  const low=(k===7?30:k===23?27:23)+slot*4.5
  const peak=k===7?98:k===23?84:76
  return low+(e.fly-low)*smooth(-s,22,121)+(peak-low)*smooth(s,-6,86)
   +sway+slot*5*sin(s*.041)*smooth(s,-71,-17)
 }
 let descent
 switch(k){
  case 2:{
   const breakUp=e.mode==='break'?1-smooth(e.timer,.15,1.42):0
   descent=1-smooth(d+slot*5,71,144)
   return e.fly+sway-f.depth*descent+breakUp*(14+9*descent)+slot*3.1*sin(a*1.9)
  }
  case 7:{
   descent=1-smooth(d+slot*6,98,165)
   const flare=e.mode==='withdraw'?smooth(d,94,136):0
   return e.fly+sway-f.depth*descent+flare*(13+5*slot)+slot*4*sin(a*1.5)
  }
  case 5:return e.fly+sway-f.depth*(1-smooth(d,138,209))+6.2*sin(a*.61+phase)
  case 9:return e.fly+sway-f.depth*(1-smooth(d,39,65))+2.37*smooth(e.timer,0,1.52)
  case 12:return e.fly+sway-f.depth*(1-smooth(d,63,92))+2.71*smooth(e.fire,1.38,3.8)*(1-smooth(d,64,92))
  case 14:return e.fly+sway-f.depth*(1-smooth(d,90,137))*(1-smooth(e.fire,.27,2.96))
  case 18:return e.fly+sway-(1-smooth(d,97,178))*(20+12*sin(.57*a+phase))
  case 19:return e.fly+sway-(1-smooth(d,115,192))*(16+14*sin(.48*a+phase))
  case 20:return e.fly+sway-(1-smooth(d,78,162))*(32+14*sin(.98*a+phase))
  case 22:return e.fly+sway-(1-smooth(d,123,192))*(33+24*sin(.76*a+phase))
  case 30:return e.fly+sway+(1-smooth(d,46,99))*(7.6*smooth(e.timer,0,1.28)-5.8)
  case 31:return e.fly+sway-42*(1-smooth(d,69,157))
  case 32:return e.fly+sway-(1-smooth(d,132,203))*(19+13*sin(.46*a+phase))
  case 23:return e.fly+sway-46*(1-smooth(d,58,162))
 }
}
export function flightAction(e){
 if(e.mode==='cross')return e.vy<-5?'俯冲穿云':'越顶掠过'
 if(e.mode==='zoom')return '越顶拉升'
 if(e.vy>5)return '爬升'
 if(e.vy< -5)return '俯冲'
 return Math.abs(e.roll)>.4?'压翼转弯':'巡航'
}
