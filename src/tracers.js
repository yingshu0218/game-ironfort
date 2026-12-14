import * as T from 'three'
import {vec,clamp} from './mesh.js'

// One strip carries its hot filament, coloured envelope and soft outer bloom.
// Premultiplied blending makes the centre legible over sunlit clouds while
// only the light outside it adds to the background.
export const SPARK=0,CHAIN=1,SHELL=2,JET=3,LINE=4,PLASMA=5,RAY=6,EMBER=7
const vertexShader=`
 attribute vec4 tone,stroke;
 attribute float signature;
 varying vec4 paint,trail;
 varying float family;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  paint=tone;family=signature;
  paint.a*=smoothstep(1.65,7.5,-p.z);
  trail=stroke;
  gl_Position=projectionMatrix*p;
 }`
const radiance=`
 varying vec4 paint,trail;
 varying float family;
 uniform float daylight,energy;
 void main(){
  float x=abs(trail.x), t=clamp(trail.y,0.,1.);
  float mode=trail.z, phase=trail.w;
  float aa=clamp(fwidth(trail.x)*.47,.029,.38);
  float mask=1.,pulse=1.,radius=.125,heat=.66,glow=.34;
  if(mode<.5){
   mask=pow(t,.82)*(1.-smoothstep(.85,1.,t));
   glow=.21;heat=.55;radius=.16;
  }else if(mode<1.5){
   // A narrow body, a bead at the leading end and a low-energy wake.
   float tip=1.-smoothstep(.0,.11,abs(t-.91));
   mask=(.14*t+1.04*smoothstep(.22,.91,t))*(1.-smoothstep(.933,1.,t));
   radius=(.057+.081*t+.047*tip);
   pulse=.89+.11*tip;heat=.84;glow=.55;
  }else if(mode<2.5){
   float roll=sin(t*39.-phase+trail.x*4.);
   float eddy=sin(t*89.-phase*1.63+roll*2.+trail.x*9.);
   x=abs(trail.x+(.032*roll+.016*eddy)*(1.-t));
   mask=pow(t,1.38)*smoothstep(0.,.11,t);
   radius=(.038+.098*t)*(.93+.084*roll+.08*eddy);
   heat=.27+.71*pow(t,1.44);
   pulse=.935+.052*roll+.046*eddy;glow=.65;
  }else if(mode<3.5){
   float knots=pow(.5+.5*cos((1.-t)*29.+phase),4.);
   radius=(.06+.185*t)*(.81+.24*knots);
   pulse=.68+.32*knots;mask=smoothstep(.0,.94,t);
   heat=.43+.53*t;glow=.72;
  }else if(mode<4.5){
   radius=.155;heat=.46;glow=.31;
  }else if(mode<5.5){
   mask=smoothstep(0.,1.,t)*(.46+.54*t);
   radius=.052+.114*t;
   heat=.68*t*t;glow=.49;pulse=.9+.1*sin(t*21.+phase);
  }else if(mode<6.5){
   radius=.084+.046*pow(.5+.5*cos(28.*t-phase),3.);
   heat=.82;glow=.5;
  }else{
   mask=smoothstep(.0,.63,t)*(1.-smoothstep(.61,1.,t));
   radius=.089;heat=.17;glow=.26;
  }
  // Primary ribbons share one batch. Use a separate attribute so a
  // flame or spark from an impact keeps its original material. Fade fine
  // details to their mean coverage as the entire trail shrinks to a pixel.
  float dt=fwidth(t);
  if(family>.5){
   float detail=1.-smoothstep(.032,.16,dt);
   if(family<1.5){
    // Short, blunt orange embers with a bright front.
    mask=smoothstep(.02,.58,t)*(1.-smoothstep(.90,1.,t));
    radius=.088+.109*t;heat=.25+.42*t*t;glow=.62;
   }else if(family<2.5){
    // Broad incandescent wake. An irregular hot rim surrounds a thin core.
    float curl=sin(t*22.-phase*1.41+trail.x*4.);
    float ripple=sin(t*61.-phase*2.7+trail.x*11.+curl);
    float taper=smoothstep(0.,.77,t);
    x=abs(trail.x+(.10*curl+.047*ripple)*(1.-t));
    radius=(.038+.143*taper)*(.99+.12*curl);
    mask=pow(t,.67)*(.91+.13*ripple*(1.-t));
    pulse=1.+.32*smoothstep(.37,.99,t);heat=.09+.86*t*t;glow=.78;
   }else if(family<3.5){
    // A compact silver spindle and its fine silver thread.
    float dart=1.-smoothstep(.015,.205,abs(t-.828));
    mask=(.63*t+.97*dart)*(1.-smoothstep(.964,1.,t));
    radius=.041+.211*dart;heat=.31+.63*dart;glow=.44;
   }else if(family<4.5){
    // Hot ragged inner cones break away into a wide exhaust plume.
    float churn=sin(t*32.-phase*2.+trail.x*9.);
    x=abs(trail.x+.082*churn*(1.-t));
    radius=.063+.175*t+.066*churn*(1.-t);
    mask=smoothstep(.0,.63,t);pulse=.86+.13*churn;
    heat=.14+.69*t*t;glow=.82;
   }else if(family<5.5){
    // The secondary battery has a clean, solid amber arc.
    x=abs(trail.x);radius=.057+.119*t;mask=smoothstep(.0,.92,t);
    pulse=1.;heat=.29+.42*t;glow=.43;
   }else if(family<6.5){
    // A very fine cyan needle tapering to a white point.
    radius=.034+.076*sqrt(t);
    mask=smoothstep(.0,.47,t)*(1.-smoothstep(.955,1.,t));
    pulse=.73+.52*t;heat=.28+.64*pow(t,5.);glow=.55;
   }else if(family<7.5){
    float ember=1.-smoothstep(.05,.24,abs(t-.79));
    float echo=1.-smoothstep(.013,.113,abs(t-.408));
    mask=(.24*t+1.12*ember+.73*echo+.18*smoothstep(.0,.21,t))*(1.-smoothstep(.96,1.,t));
    radius=.08+.154*ember+.08*echo;heat=.15+.68*ember;glow=.68;
   }else if(family<8.5){
    float cell=pow(max(0.,cos((1.-t)*24.)),3.);
    radius=.037+.067*t+.07*cell;
    mask=smoothstep(0.,.4,t);pulse=.66+.58*cell;
    heat=.29+.48*t+.1*cell;glow=.84;
   }else{
    // Segmented gold links stay on the single travelled line.
    float bead=1.-smoothstep(.13,.41,abs(fract(t*3.)-.5));
    float chain=mix(.66,.09+.98*bead,detail);
    radius=.107+.06*t+.042*detail*bead;
    mask=chain*(.41+.84*t)*(1.-smoothstep(.95,1.,t));
    pulse=1.;heat=.39+.24*t;glow=.56;
   }
  }
  float filament=1.-smoothstep(radius-aa,radius+aa,x);
  filament*=min(1.,1.61*radius/max(aa,.001));
  float body=exp2(-22.*x*x);
  float halo=pow(max(0.,1.-x),2.6);
  float amount=mask*paint.a*pulse;
  vec3 colour=paint.rgb;
  vec3 hot=mix(colour,vec3(1.,.992,.943),heat);
  float cover=clamp(amount*(filament*.83+body*.32),0.,.96);
  float bloom=glow*(1.+.21*daylight)*energy;
  vec3 emission=colour*(bloom*halo+.21*body)*(1.-.68*filament);
  // Fill the filament smoothly, keeping colour near the edge against snow.
  emission+=.095*hot*filament;
  cover=clamp(cover+.105*body*amount*daylight,0.,.97);
  gl_FragColor=vec4(hot*cover+emission*amount,cover);
 }`
const smokeShader=`
 varying vec4 paint,trail;
 uniform float daylight,energy;
 void main(){
  // Longitudinal coordinate is distance travelled, fixed to the wake.
  float x=trail.x,q=trail.w,age=trail.y;
  float drift=sin(q*1.22+sin(q*.6)+x*3.+age*2.7);
  float billow=sin(q*3.13+x*6.4+drift+age*4.4);
  float fringe=sin(q*7.7+billow+x*13.4);
  float edge=abs(x+.115*drift+.063*billow+.03*fringe);
  float density=1.-smoothstep(.025,.87,edge);
  float core=(1.-smoothstep(.0,.27,abs(x)))*(1.-smoothstep(.0,.46,age));
  float alpha=paint.a*(density*(.76+.18*billow+.06*fringe)+.44*core);
  vec3 shade=paint.rgb*(.42+.58*daylight)*(.91+.14*drift-.09*billow)+.053*core;
  alpha=min(.92,alpha);
  gl_FragColor=vec4(shade*alpha,alpha);
 }`
// Desired half-width in framebuffer pixels. The projection imposes both
// a distant readability floor and a close limit for rounds passing the lens.
const floor=[.48,3.23,4.24,4.67,1.61,3.68,2.75,1.81]
const ceiling=[4.3,9.3,24,27,13,22,18,8]
export class Trails{
 constructor(scene,smoke=false,capacity=null){
  this.smoke=smoke
  this.cap=capacity??(smoke?6144:8192)
  const g=this.g=new T.BufferGeometry(),idx=new Uint16Array(this.cap*6)
  const attr=(name,n)=>{
   const a=new T.BufferAttribute(new Float32Array(this.cap*4*n),n).setUsage(T.DynamicDrawUsage)
   g.setAttribute(name,a);return a
  }
  this.vertices=attr('position',3);this.color=attr('tone',4);this.stroke=attr('stroke',4)
  this.family=smoke?null:attr('signature',1)
  for(let i=0;i<this.cap;i++){
   const k=i*4;idx.set([k,k+1,k+2,k,k+2,k+3],i*6)
  }
  g.setIndex(new T.BufferAttribute(idx,1));g.setDrawRange(0,0)
  const uniforms=this.uniforms={energy:{value:1},daylight:{value:1}}
  const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
   premultipliedAlpha:true,forceSinglePass:true,uniforms,vertexShader,fragmentShader:smoke?smokeShader:radiance})
  const obj=this.obj=new T.Mesh(g,mat)
  obj.renderOrder=smoke?3.5:6;obj.frustumCulled=false;scene.add(obj)
  this.i=0;this.side=vec();this.last=vec();this.eye=vec();this.v=vec()
  this.other=vec();this.forward=vec();this.up=vec();this.right=vec()
 }
 begin(camera,light,height=720,mode=1){
  this.cam=camera.position
  this.forward.set(0,0,-1).applyQuaternion(camera.quaternion)
  this.right.set(1,0,0).applyQuaternion(camera.quaternion)
  this.up.set(0,1,0).applyQuaternion(camera.quaternion)
  this.pixel=2/((camera.projectionMatrix?.elements[5]||2)*Math.max(height,1))
  this.scale=[.82,1,1.15][mode]??1
  this.length=[.76,1,1.24][mode]??1
  this.energy=this.uniforms.energy.value=[.58,1,1.4][mode]??1
  this.uniforms.daylight.value=light
  this.i=0
 }
 worldPixel(p){
  const c=this.cam,d=this.forward
  return this.pixel*Math.max(1,(p.x-c.x)*d.x+(p.y-c.y)*d.y+(p.z-c.z)*d.z)
 }
 draw(p,u,len,w,tint,a=1,style=SPARK,phase=0,profile=null){
  if(!(len>1e-5))return
  const q=this.other.copy(u).normalize().multiplyScalar(-len).add(p)
  this.join(p,q,w,tint,Math.abs(a),a<0?LINE:style,1,0,phase,false,w,Math.abs(a),phase,profile)
 }
 // Each subsequent section reuses the previous end edge verbatim. This
 // avoids bright overlapping corners and cracks on a tightly curved path.
 join(p,q,w,tint,a,style,from,to,phase=0,link=false,w2=w,a2=a,phase2=phase,profile=null){
  if(this.i>=this.cap||a<=0&&a2<=0)return false
  const v=this.v.subVectors(q,p),eye=this.eye.subVectors(this.cam,p)
  if(v.lengthSq()<1e-12)return false
  const n=this.side.crossVectors(v,eye)
  if(n.lengthSq()<1e-12)n.crossVectors(v,Math.abs(v.y)>.9*v.length()?this.right:this.up)
  if(n.lengthSq()<1e-12)n.copy(this.right)
  n.normalize()
  if(link&&n.dot(this.last)<0)n.negate()
  if(!this.smoke){
   const pixel=this.worldPixel(p),low=(profile?.min??floor[style])*pixel,high=(profile?.max??ceiling[style])*pixel
   w=clamp(Math.sqrt(w*w+low*low),low,high)*this.scale
   w2=w
  }
  if(!link)this.last.copy(n).multiplyScalar(w)
  n.multiplyScalar(w2)
  const j=this.i*4
  for(let i=0;i<4;i++){
   const side=i===0||i===3?-1:1,head=i<2,b=head?p:q,r=head?this.last:n
   this.vertices.setXYZ(j+i,b.x+side*r.x,b.y+side*r.y,b.z+side*r.z)
   this.color.setXYZW(j+i,tint[0],tint[1],tint[2],head?a:a2)
   this.stroke.setXYZW(j+i,side,head?from:to,style,head?phase:phase2)
   this.family?.setX(j+i,profile?.id??0)
  }
  this.last.copy(n);this.i++
  return true
 }
 end(){
  this.g.setDrawRange(0,this.i*6);this.obj.visible=this.i>0
  if(this.i)for(const a of [this.vertices,this.color,this.stroke,this.family]){
   if(!a)continue
   a.clearUpdateRanges();a.addUpdateRange(0,this.i*4*a.itemSize);a.needsUpdate=true
  }
  this.i=0
 }
}
