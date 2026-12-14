// Display clocks run in wall time, so even at 3x speed each detent is visible.
export const smooth=(t,a,b)=>{
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
 return u*u*(3-2*u)
}
export const thump=(t,at)=>{
 const u=t-at
 return u<0?0:Math.sin(u*29)*Math.exp(-u*8)
}
export const framePose=t=>{
 const brace=smooth(t,.14,.72)-smooth(t,3.8,4.27)
 const lift=.56*(smooth(t,.58,1.18)-smooth(t,3.36,3.85))-.13*thump(t,3.8)+.036*thump(t,.69)
 const next=t>=2.095
 const fold=next?1-smooth(t,2.19,3.4):smooth(t,.93,1.96)
 return {brace,lift,next,fold}
}
export const padPose=t=>{
 const next=t>=1.42
 const fold=next?1-smooth(t,1.49,2.25):smooth(t,.59,1.32)
 const curl=smooth(t,.12,.76)-smooth(t,2.05,2.63)
 const covers=smooth(t,.92,1.28)-smooth(t,1.51,1.85)
 const jolt=thump(t,2.19)+.6*thump(t,2.52)
 return {fold,next,curl,covers,jolt}
}
