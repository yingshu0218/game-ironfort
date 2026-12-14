import {clamp,sin,cos} from './mesh.js'

// Travel is measured along +Z in the terrain's frame. All samples (including
// impacts and wakes) use that frame, never camera or floating origin positions.
export const waterline=-.49
export const chop=weather=>weather==='阵雨'?1.43:weather==='海雾'?.68:weather==='阴霾'?1.23:1
export const hulls={
 3:{length:4.14,beam:1.55,draft:.104,response:9.4},
 16:{length:4.08,beam:2.08,draft:.135,response:13.6},
 17:{length:6.86,beam:2.44,draft:.184,response:6.9},
 27:{length:2.58,beam:1.15,draft:.048,response:16.5},
 28:{length:9.66,beam:2.55,draft:.21,response:6.1},
 29:{length:17.64,beam:6.3,draft:.28,response:4.18}
}
// Directional swells, oblique wind sea and shorter returning waves. Keep a
// single spectrum so changes in phase or roughness affect both JS and GLSL.
// [wave vector x,z, angular frequency, phase offset, amplitude]
const sea=[
 [.295,-.126,1.19,.47,.228],[.39,.264,1.51,2.1,.143],
 [.691,-.19,1.86,4.6,.096],[.086,.864,2.08,1.3,.063],
 [.935,.562,2.31,5.3,.047],[1.44,-.38,2.72,.27,.034],
 [-.575,1.78,3.04,3.76,.024]
]
const river=[[.44,1.64,1.76,.19,.035],[1.28,-.38,1.57,1.5,.023],[2.46,2.35,2.28,5.3,.014]]
const glsl=a=>a.map(([x,z,w,p,h])=>'wave(vec2('+x.toFixed(5)+','+z.toFixed(5)+'),'+w.toFixed(5)+','+p.toFixed(5)+','+h.toFixed(5)+',q,H);').join('\n')
export const vertexWaves=`
void wave(vec2 k,float w,float off,float amp,vec2 q,inout vec3 H){
 float phi=dot(q,k)+w*time+off;
 float s=sin(phi);
 H+=amp*vec3(s+.115*(2.*s*s-1.),k*cos(phi)*(1.+.46*s));
}
vec3 elevation(vec2 q,float edge){
 vec3 H=vec3(0.);
 if(ocean>.5){
  ${glsl(sea)}
  H*=.175+.825*smoothstep(-1.,10.,edge);
 }else{
  ${glsl(river)}
 }
 return H*rough;
}
`
export const coast=z=>13.85+1.56*sin(z*.16)+.45*cos(z*.65)
export function waterHeight(x,z,t=0,map=1,rough=1){
 const f=clamp((x-coast(z)+1)/11)
 const factor=map===1?.175+.825*f*f*(3-2*f):1
 let y=0
 for(const [a,b,w,phase,h] of (map===1?sea:river)){
  const s=sin(x*a+z*b+w*t+phase)
  y+=h*(s+.115*(2*s*s-1))
 }
 return waterline+y*rough*factor
}
export function waterAt(g,x,z){
 return waterHeight(x,z+g.distance,g.t,g.state.map,g.rough)
}
// A spring supported by the bow, stern and both sides of the hull. Integrate
// a critically damped response exactly so fast boats still ride through chop
// at low frame rates and the heavier vessel lags the swell.
export function buoyancy(g,e,dt){
 const h=hulls[e.kind],a=sin(e.turn),b=cos(e.turn)
 const l=h.length*.36,w=h.beam*.393
 const x=e.p.x,z=e.p.z
 const bow=waterAt(g,x+a*l,z+b*l),stern=waterAt(g,x-a*l,z-b*l)
 const port=waterAt(g,x-b*w,z+a*w),star=waterAt(g,x+b*w,z-a*w)
 const y=.18*(bow+stern)+.32*(port+star)-h.draft
 const tilt=Math.atan((stern-bow)/(2*l))-.0037*e.thrust
 const list=Math.atan((star-port)/(2*w))+clamp(e.lateral*.012,-.225,.225)
 if(!dt){e.p.y=y;e.bank=tilt;e.roll=list;return}
 const r=h.response,u=Math.exp(-r*dt),gap=e.p.y-y,c=e.vy+r*gap
 e.p.y=y+(gap+c*dt)*u
 e.vy=(e.vy-r*c*dt)*u
 const pitch=e.bank-tilt,p=e.pitchV+r*pitch
 e.bank=tilt+(pitch+p*dt)*u;e.pitchV=(e.pitchV-r*p*dt)*u
 const roll=e.roll-list,v=e.rollV+r*roll
 e.roll=list+(roll+v*dt)*u;e.rollV=(e.rollV-r*v*dt)*u
}
