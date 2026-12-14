import {PI,sin} from './mesh.js'
import {isSea,isAir} from './legions.js'

// +Z is the direction the city travels. These sectors stay fixed to its
// body when the player rotates the camera. The two road sectors span 40°.
export const halfAngle=PI/9
const edge=Math.tan(halfAngle)
export const direction=p=>Math.abs(p.x)<=Math.abs(p.z)*edge?(p.z>=0?1:-1):0
export const bearing=p=>direction(p)===1?'正面':direction(p)===-1?'后方':p.x<0?'左翼':'右翼'
export function sectorCounts(enemies){
 let front=0,rear=0
 for(const e of enemies)if(e.hp>0){
  const lane=direction(e.p)
  if(lane===1)front++
  if(lane===-1)rear++
 }
 return {front,rear}
}
const road=(dir,offset)=>dir>0?offset:PI-offset
const wing=k=>k===2||k===7||k===9

// Reserve a lead group in each direction per common unit type. Flights
// are assigned as a whole. Distribute the rest in the two lateral arcs.
export function openingRoute(k,index,size,map,wave,seed){
 const total=wing(k)?Math.ceil(size/3):size
 const pairs=Math.min(Math.floor(total/2),Math.max(1,Math.round(total*.18)))
 if(index<pairs*2){
  const rank=Math.floor(index/2)
  const dir=(index+wave+k)%2?1:-1
  const spread=rank===0?0:Math.ceil(rank/2)*(rank%2?1:-1)
  const offset=isSea(k)?.146+rank*.031+seed*.016:
   wing(k)?spread*.17+(seed-.5)*.064:
   isAir(k)?spread*.098+(seed-.5)*.084:
   spread*.047+((k+wave)%3-1)*.025+(seed-.5)*.018
  return {a:road(dir,offset),dir}
 }
 const i=index-pairs*2,remaining=total-pairs*2
 const land=map===1&&!isAir(k)&&!isSea(k)
 const fixed=land||isSea(k)
 const side=fixed?(land?-1:1):map===1?(i%2?1:-1):((i+wave+k)%2?1:-1)
 const count=fixed?remaining:Math.ceil((remaining-i%2)/2)
 const n=fixed?i:Math.floor(i/2)
 const v=(n+.24+.52*seed)/count
 return {a:side*(.4+(PI-.8)*v),dir:0}
}

// Refill thin sectors from the perimeter without increasing the population.
// Sea traffic stays on the ocean side of the road, even in a pure fleet wave.
export function refillRoute(g,k,seed,normal){
 const {front,rear}=sectorCounts(g.enemies)
 const target=Math.ceil(g.plan.capacity*.17)
 if(Math.min(front,rear)>=target)return {a:normal,dir:0}
 const dir=front===rear?(seed<.5?1:-1):front<rear?1:-1
 const offset=isSea(k)?.193+.04*seed:isAir(k)?(seed-.5)*.36:(seed-.5)*.123
 return {a:road(dir,offset),dir}
}

export function raidRoute(k,j,id,wave){
 const row=Math.floor(j/3),slot=[0,-1,1][j%3]
 // First two trios arrive on opposite ends. Extra members pass around
 // the flanks.
 if(row<2){
  const dir=(row+id+wave)%2?1:-1
  const offset=isSea(k)?.208+slot*.059:isAir(k)?slot*.068:slot*.047
  return {a:road(dir,offset),dir}
 }
 const side=isSea(k)?1:isAir(k)&&wave%2?1:-1
 return {a:side*(1.32+.13*sin(wave*2.39)+slot*.081),dir:0}
}
