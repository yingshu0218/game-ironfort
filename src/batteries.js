// Display and animation share these game-only stats. Distances use scene units.
export const batteries=[
 {label:'20 mm · 旋转机炮',module:0,damage:3.3,interval:.092,turn:146,pitch:92,speed:137,scatter:.0065,splash:0,reach:72,bore:1,height:.7,length:1.55,spread:0,scale:.91,recoil:.074,arc:1.22,effect:'精确点防御 · 橙色弹链'},
 {label:'460 mm · 三联舰炮',module:1,damage:116,interval:4.2,turn:21,pitch:13,speed:78,zone:6.7,splash:4.6,reach:178,bore:3,height:1.11,length:4.57,spread:.496,scale:1.02,recoil:.61,arc:1.07,effect:'三联齐射 · 分散落点'},
 {label:'88 mm · 高射炮',module:2,damage:17,interval:.62,turn:96,pitch:88,speed:154,scatter:.028,splash:2.55,reach:143,bore:2,height:.94,length:1.87,spread:.43,scale:.84,recoil:.19,arc:1.67,effect:'直线飞行 · 近敌空爆'},
 {label:'彗尾 · 集束导弹',module:3,damage:78,interval:3.65,burst:3,gap:.176,turn:58,pitch:49,speed:52,splash:2.9,reach:190,bore:1,height:.9,length:1.47,spread:0,scale:.84,recoil:.073,arc:2.42,effect:'三枚连发 · 弧形烟迹'},
 {label:'180 mm · 双联副炮',module:1,damage:32,interval:1.32,turn:52,pitch:37,speed:84,zone:3.1,splash:2.15,reach:131,bore:2,height:1.11,length:3.83,spread:.406,scale:.655,recoil:.32,arc:1.23,effect:'交替炮击 · 区域爆炸'},
 {label:'40 mm · 速射高炮',module:2,damage:4.8,interval:.125,turn:188,pitch:138,speed:216,scatter:.007,splash:0,reach:126,bore:2,height:.94,length:1.87,spread:.43,scale:.60,recoil:.081,arc:1.7,effect:'散射弹幕 · 交叉曳光'},
 {label:'天穹 · 大口径高射炮',module:2,damage:47,interval:1.41,turn:79,pitch:72,speed:143,scatter:.035,splash:4.15,reach:202,bore:2,height:1.04,length:2.79,spread:.39,scale:.91,recoil:.33,arc:1.92,effect:'双发直射 · 大范围空爆'},
 {label:'霜箭 · 防空导弹架',module:2,damage:35,interval:3.26,burst:3,gap:.218,turn:81,pitch:70,speed:72,splash:2.75,reach:242,bore:1,height:1.17,length:1.58,spread:.37,scale:.79,recoil:.084,arc:2.13,effect:'三枚追踪 · 冰蓝尾焰与弧形烟轨'},
 {label:'蜂暴 · 密集阵近防',module:2,damage:2.15,interval:.057,turn:236,pitch:171,speed:224,scatter:.0075,splash:0,reach:113,bore:1,height:.93,length:1.84,spread:0,scale:.68,recoil:.042,arc:1.81,effect:'精确点防御 · 金色弹幕'}
]
export const isPoint=b=>!!b.scatter&&!b.splash
export const isArea=b=>!!b.zone||!!b.scatter&&b.splash>0
export const hardpoints=[]
// The well fixes the size and family, even when its equipment changes.
export const sizes=['大型','中型','小型']
const at=(type,x,y,z,home,phase=0,family=type)=>{
 const size=type===1?0:[0,5,8].includes(type)?2:1
 hardpoints.push({type,x,y,z,home,phase,family,size})
}
for(const s of [-1,1]){
 for(const f of [-1,1]){
  const dir=(q=1)=>Math.atan2(s,f*q)
  at(1,s*2.88,4.14,f*4.43,dir(.83),s===f?0:1)
  at(0,s*3.89,2.58,f*7.58,dir(1.47))
  at(0,s*2.14,2.92,f*8.01,dir(3.2))
  at(0,s*6.13,2.63,f*2.11,dir(.47))
  at(2,s*4.64,3.54,f*1.14,dir(.55))
  at(2,s*5.45,3.08,f*6.31,dir(1.18))
  at(5,s*4.94,3.31,f*2.49,dir(.34))
  at(5,s*1.98,5.51,f*2.74,dir(1.5))
  at(4,s*6.07,3.83,f*4.17,dir(.65))
 }
 at(4,s*6.1,3.83,0,s*Math.PI*.5)
 at(3,s*.932,4.78,-4.21,s*2.18)
}
// Former centreline wells keep their indices for archive migration.
at(4,0,3.65,6.06,0,0,'中轴')
at(4,0,3.65,-6.27,Math.PI,0,'中轴')
// The first 42 sockets retain their IDs. New ones live on the outer galleries and skyline.
for(const s of [-1,1]){
 for(const f of [-1,1]){
  at(6,7.19*s,3.21,6.32*f,Math.atan2(s,f*.75))
  at(7,7.64*s,3.29,2.1*f,Math.atan2(s,f*.57))
  at(8,5.63*s,2.84,8.15*f,Math.atan2(s,f*1.35))
  at(8,3.15*s,f>0?6.13:7.78,f>0?1.69:-1.32,Math.atan2(s,f*.74))
 }
}
// New rail sections paired left/right, with four small end platforms.
for(const s of [-1,1]){
 for(const f of [-1,1]){
  at(4,s*8.34,2.64,f*4.23,Math.atan2(s,f*.47),0,'外舷')
  at(5,s*7.26,2.81,f*8.29,Math.atan2(s,f*1.1),0,'翼尖')
  at(0,s*.735,2.71,f*8.81,Math.atan2(s,f*5.2),0,'端台')
 }
 at(3,s*8.41,2.71,0,s*Math.PI*.5,0,'舷台')
}
// Equipment choices are keyed by the original socket. Swapping a weapon never
// changes the socket's identity, capacity or saved progress for other items.
export const sockets=[
 ['警戒台',[0,5,8]],['主甲板',[1,6,7]],['防空台',[2,7,5,8]],['后甲板',[3,7,2]],
 ['侧舷',[4,6,7]],['高台',[5,8,0]],['重型外舷',[6,4,7]],['外翼',[7,2,6]],['近防台',[8,5,0]]
]
export const shortNames=['旋转机炮','三联舰炮','高射炮','集束导弹','双联副炮','速射高炮','重型高射炮','防空导弹架','密集阵']
export const socketSet=id=>sockets[hardpoints[id].type][1]
export const socketName=id=>{
 const {family,type}=hardpoints[id]
 return typeof family==='string'?family:sockets[type][0]
}
const peers=hardpoints.map(({family})=>hardpoints.flatMap((p,i)=>p.family===family?[i]:[]))
export const socketPeers=id=>peers[id]
export const decks=sizes.map((_,size)=>hardpoints.flatMap((p,id)=>p.size===size?[id]:[]))
export const socketScale=(id,type)=>batteries[type].scale*(type===7&&[2,3].includes(hardpoints[id].type)?.84:
 type===0&&[5,8].includes(hardpoints[id].type)?.87:1)
export const stock=()=>hardpoints.map(p=>p.type)
export const tiers=()=>Array(hardpoints.length*batteries.length).fill(0)
export const maxTier=10
export const rankAt=(s,id,type=s.fit[id])=>s.tiers[id*batteries.length+type]
export const tierPrice=(type,level)=>10*Math.round([9,21,12,16,15,11,16,17,12][type]*1.61**level)
export const tuneCost=(s,id,type=s.fit[id])=>tierPrice(type,rankAt(s,id,type))
export const byModule=i=>batteries.filter(q=>q.module===i)
export const countOf=q=>hardpoints.filter(p=>batteries[p.type]===q).length
export {isAir} from './legions.js'
