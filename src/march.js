import {frames} from './rules.js'
import {clamp} from './mesh.js'
import {framePose} from './motion.js'

// Wheels, track links, foot contacts and the scrolling terrain all consume
// this same integrated distance. No motion is permitted on loaded supports.
export function march(g,dt){
 const active=g.state.chassis,full=frames[active][3],a=g.conversion
 if(g.practice){g.forwardSpeed=0;g.surge=0;return 0}
 const start=[1.74,1.08,2.24][active]
 const speed=g.forwardSpeed??(g.distance>0?full:0)
 const support=a?framePose(a.t).brace:0
 const braking=a&&a.t>=.14&&a.t<3.8
 let v=braking?Math.max(0,speed-dt*frames[a.from][3]/.53):Math.min(full,speed+dt*full/start)
 if(braking)v=Math.min(v,frames[a.from][3]*(1-support))
 if(support===1)v=0
 g.forwardSpeed=v
 g.surge+=((v-speed)/dt-g.surge)*(1-Math.exp(-dt*7))
 return support===1?0:(v+speed)*.5*dt
}
