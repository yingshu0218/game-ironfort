// The sky is much larger than the encounters. Separate the end of the
// visible path from the place where a round first crosses the formation.
export const skySpread=[1,1,3.55,1,1,11.8,3.8,1,7.3]
export function skyDistance(phase){
 return 329+17*Math.sin(phase*3)
}
export function lineGlow(b){
 if(!b.antiAir)return b.straight&&!b.burst?Math.min(1,Math.max(0,(1-b.age/b.life)*6.7)):1
 const t=Math.max(0,Math.min(1,(1-b.age/b.life)*4.9))
 return t*t*(3-2*t)
}
export function flightCounts(sim){
 let active=0,passed=0
 for(const b of sim.shots)if(b.antiAir){active++;if(b.passed)passed++}
 return {active,passed}
}
