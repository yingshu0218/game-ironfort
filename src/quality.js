// Adapt drawing only. The battle, enemy count and economy never use this level.
export class FrameBudget {
 constructor(small=false){
  this.level=small?1:0
  this.reset()
 }
 reset(){
  this.elapsed=0;this.samples=0;this.fastSeconds=0;this.ignore=2
 }
 sample(dt){
  if(!(dt>0)||!Number.isFinite(dt))return false
  if(this.ignore>0){this.ignore--;return false}
  this.elapsed+=Math.min(.4,dt);this.samples++
  if(this.elapsed<1.15)return false
  const fps=this.samples/this.elapsed
  this.fastSeconds=fps>54?this.fastSeconds+this.elapsed:0
  const old=this.level
  if(fps<15)this.level=2
  else if(fps<31&&old===0)this.level=1
  else if(this.fastSeconds>10&&old>0)this.level--
  this.elapsed=this.samples=0
  if(this.level!==old){this.reset();return true}
  return false
 }
 settings(mode,w,h,dpr){
  const level=mode==='流畅'?2:mode==='精细'?0:this.level
  const maxArea=level===2?720000:level===1?1380000:mode==='精细'?3960000:2480000
  const ratio=Math.min(dpr,mode==='精细'?2:level===0?1.55:level===1?1.25:1,Math.sqrt(maxArea/(w*h)),3072/Math.max(w,h))
  return {level,ratio,shadow:[2048,1024,512][level],overlay:Math.min(dpr,level===0?2:1.25)}
 }
}
