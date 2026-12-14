import {batteries,hardpoints,socketSet} from './batteries.js'

// A level adds physical sockets, not copies of equipment. Stable identifiers
// keep all stored builds, maintenance jobs and turret ranks compatible.
export const stages=[
 {name:'先锋甲板',xp:0,cap:2,ids:[9,40,41,19,1,10,21,30,7,16,27,36]},
 {name:'警戒环廊',xp:50,cap:3,ids:[4,13,24,33,2,11,22,31]},
 {name:'双塔舰桥',xp:180,cap:4,ids:[20,39,6,15,26,35,18,38]},
 {name:'高层哨台',xp:425,cap:5,ids:[45,49,53,57,3,12,23,32]},
 {name:'重装侧舷',xp:840,cap:6,ids:[0,8,17,28,37,42,46,50,54]},
 {name:'防空外翼',xp:1480,cap:7,ids:[43,47,51,55,5,14,25,34]},
 {name:'四塔要塞',xp:2350,cap:8,ids:[29,44,48,52,56,60,63,67,70]},
 {name:'移动都市',xp:3550,cap:10,ids:[58,61,65,68,59,62,66,69,64,71]}
]
export const buildAt=[],learnAt=[]
let capacity=0
for(const [i,stage] of stages.entries()){
 stage.level=i+1
 stage.count=capacity+=stage.ids.length
 stage.types=[]
 for(const id of stage.ids){
  buildAt[id]=stage.level
  const type=hardpoints[id].type
  if(!learnAt[type]){learnAt[type]=stage.level;stage.types.push(type)}
 }
}
export const maxXP=stages.at(-1).xp,clearXP=35,steelPerPoint=30
export const platform=s=>stages.findLast(v=>v.xp<=(s.buildXP??maxXP))
export const constructed=(s,id)=>buildAt[id]<=platform(s).level
export const available=(s,t)=>learnAt[t]<=platform(s).level
export const canInstall=(s,id,t)=>constructed(s,id)&&available(s,t)&&socketSet(id).includes(t)
export const rushCost=s=>Math.max(0,((stages[platform(s).level]?.xp??maxXP)-Math.floor(s.buildXP??maxXP))*steelPerPoint)
export const masteryAt=[0,30,120,300]
export const newTraining=()=>batteries.map(()=>0)
export const mastery=(s,type)=>masteryAt.findLastIndex(n=>n<=(s.training?.[type]??0))
export const benefit=(s,type)=>mastery(s,type)*5
export const fullDeck=()=>({buildXP:maxXP,training:newTraining()})
export const assemblyTime=2.28
