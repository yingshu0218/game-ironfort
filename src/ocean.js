import * as T from 'three'
import {lightMapUniform} from './firelight.js'
import {rng,clamp,mix} from './mesh.js'
import {waterline,vertexWaves} from './waves.js'
import {WakeField} from './wakes.js'

// Periodic band-limited slopes for wind ripples. They are mip-filtered
// before lighting to keep glints from flickering at shallow angles.
let surfaceDetail
function ripples(){
 if(surfaceDetail)return surfaceDetail
 const r=rng(5843),n=256
 const img=new Uint8Array(n*n*4),field=new Float32Array(n*n)
 for(let octave=0;octave<6;octave++){
  const w=8<<octave,mask=w-1
  const p=Float32Array.from({length:w*w},()=>r()-.5)
  const weight=.97*Math.pow(.646,octave)
  for(let j=0;j<n;j++){
   const y=j*w/n,b=y|0,f=y-b,v=f*f*(3-2*f),c=b*w,d=((b+1)&mask)*w
   for(let i=0;i<n;i++){
    const x=i*w/n,a=x|0,h=x-a,u=h*h*(3-2*h),e=(a+1)&mask
    field[j*n+i]+=weight*mix(mix(p[c+a],p[c+e],u),mix(p[d+a],p[d+e],u),v)
   }
  }
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const s=j*n+i
  const dx=field[j*n+((i+1)&255)]-field[j*n+((i-1)&255)]
  const dz=field[((j+1)&255)*n+i]-field[((j-1)&255)*n+i]
  img[4*s]=255*clamp(.5+1.86*dx);img[4*s+1]=255*clamp(.5+1.86*dz)
  img[4*s+2]=255*clamp(.5+field[s]*.76);img[4*s+3]=r()*255
 }
 const tex=surfaceDetail=new T.DataTexture(img,n,n,T.RGBAFormat)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}

function grid(sea,low){
 const nx=sea?(low?136:231):(low?31:52),nz=low?341:564
 const g=new T.PlaneGeometry(1,1,nx,nz)
 const p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)+.5,z=-p.getY(i)*2
  // Highest resolution along the playable coast. Outer rows form a
  // low-cost horizon skirt that merges into the same haze as the sky.
  p.setXYZ(i,8+(sea?147*x+111*x**3+138*x**12:30*x),0,216*z+65*z**5+130*z**19)
 }
 g.deleteAttribute('normal');g.deleteAttribute('uv')
 return g
}
export function createWater(){
 const uniform=value=>({value})
 const u={
  time:uniform(0),light:uniform(1),eye:uniform(46),haze:uniform(new T.Color()),
  moonRay:uniform(new T.Vector3(-.84,.19,-.56).normalize()),sunRay:uniform(new T.Vector3(-1,.35,0).normalize()),warmth:uniform(.12),cloud:uniform(.07),
  ocean:uniform(1),rough:uniform(1),travel:uniform(0),storm:uniform(0),
  rippleMap:uniform(null),wakeMap:uniform(null),fireSheet:lightMapUniform
 }
 const material=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader})
 const surface=new T.Mesh(new T.BufferGeometry(),material)
 surface.position.y=waterline;surface.renderOrder=1;surface.frustumCulled=false
 let field,format
 surface.prepare=(map,low)=>{
  if(map>1||format===map+2*low)return
  format=map+2*low
  field?.dispose();surface.geometry.dispose()
  field=surface.field=new WakeField(map===1,low)
  u.wakeMap.value=field.texture;u.rippleMap.value=ripples();u.ocean.value=map
  surface.geometry=grid(map===1,low)
 }
 surface.updateWater=(g,camera,renderer)=>{
  u.rough.value=g.rough
  field.draw(g,camera,renderer)
 }
 material.addEventListener('dispose',()=>field?.dispose())
 return surface
}
const vertexShader=`
uniform float time,ocean,travel,rough;
varying vec3 scenePos;
varying vec3 waves;
varying float coast;
${vertexWaves}
void main(){
 vec2 q=position.xz+vec2(0.,travel);
 float z=q.y;
 float sea=13.85+1.56*sin(z*.16)+.45*cos(z*.65);
 float bank=21.+4.4*sin(z*.185)+1.08*cos(z*.56);
 coast=ocean>.5?q.x-sea:min(q.x-bank,bank+6.+1.45*cos(.22*z)-q.x);
 waves=elevation(q,coast);
 vec3 displaced=position+vec3(0.,waves.x,0.);
 scenePos=displaced+vec3(0.,${waterline},0.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(displaced,1.);
}`
const fragmentShader=`
uniform float time,light,eye,ocean,rough,travel,warmth,cloud,storm;
uniform vec3 sunRay,moonRay,haze;
uniform sampler2D rippleMap,wakeMap,fireSheet;
varying vec3 scenePos;
varying vec3 waves;
varying float coast;

void main(){
 vec2 q=scenePos.xz+vec2(0.,travel);
 vec3 delta=cameraPosition-scenePos;
 float dist=length(delta);
 vec3 V=delta/dist;
 float lod=smoothstep(12.,165.,dist);
 mat2 turn=mat2(.76,.65,-.65,.76);
 vec2 wind=vec2(.52,-.17)*time;
 vec2 drift=vec2(.15,.26)*time;
 vec4 a=texture2D(rippleMap,(q+wind)*vec2(.047,.031));
 vec4 b=texture2D(rippleMap,turn*(q+drift)*.095+a.rg*.009);
 vec4 c=texture2D(rippleMap,(q-wind*.32)*.273+b.rg*.008);
 vec4 d=texture2D(rippleMap,(q+wind*.14)*.674);
 vec2 eddy=vec2(a.b-.5,b.b-.5);
 vec2 uv=(scenePos.xz+vec2(-8.,240.)+eddy*.68)/vec2(mix(30.,240.,ocean),480.);
 vec2 wake=texture2D(wakeMap,uv).rg;
 float swell=waves.x/rough;
 float froth=.45*a.b+.34*b.b+.21*c.b;
 float chop=rough*(.8+.28*ocean);
 vec2 small=(a.rg-.5)*.417+(b.rg-.5)*.324+(c.rg-.5)*.226+(d.rg-.5)*.125;
 vec2 slope=waves.yz+small*chop*(.74+.44*a.b+.63*wake.r);
 slope+=storm*vec2(c.a-.5,d.a-.5)*.16;
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
 // Smooth grazing facets near the horizon without flattening the silhouette.
 float ndv=max(.016,dot(N,V));
 vec3 R=reflect(-V,N);
 float skyUp=max(0.,R.y);
 float skyLight=clamp((light-.27)/.73,0.,1.);
 vec3 sky=mix(vec3(.006,.013,.047),vec3(.058,.209,.439),skyLight);
 sky=mix(sky,vec3(.158,.214,.298)*(.18+.82*skyLight),.7*cloud);
 vec3 reflected=mix(haze,sky,1.-exp(-4.15*skyUp));
 vec2 cloudUv=R.xz*(.41/(.084+skyUp))+.0015*wind;
 float plume=texture2D(rippleMap,cloudUv).b;
 float cover=smoothstep(.43-cloud*.16,.79,plume)*smoothstep(.0,.35,skyUp);
 reflected=mix(reflected,mix(vec3(.52,.63,.74),haze,warmth)*light,cover*.62);
 vec3 gold=mix(vec3(1.,.876,.608),vec3(1.,.41,.148),warmth);
 float sun=max(dot(R,sunRay),0.);
 float direct=(1.-.84*cloud)*skyLight*smoothstep(-.092,.082,sunRay.y);
 float scatter=pow(sun,9.)*.4+pow(sun,71.)*.64;
 reflected+=gold*direct*scatter;
 float fresnel=.026+.92*pow(1.-ndv,4.78);
 vec3 deep=mix(vec3(.012,.087,.074),vec3(.002,.032,.069),ocean);
 vec3 shoal=mix(vec3(.084,.218,.14),vec3(.013,.263,.236),ocean);
 float depth=smoothstep(-.24,mix(4.5,26.,ocean),coast+1.74*eddy.x);
 vec3 body=mix(shoal,deep,depth);
 float back=pow(max(0.,dot(-V.xz,sunRay.xz)),2.);
 float crest=smoothstep(-.16,.52,swell+.28*eddy.y);
 float sss=crest*(.49+.58*back)*(1.-.55*cloud);
 body*=.65+.54*max(.0,dot(N,sunRay))+.22*(a.b+b.b);
 body+=vec3(.007,.123,.114)*sss+vec3(.005,.023,.024)*(froth-.36);
 body*=light*(1.-cloud*.16);
 vec3 col=mix(body,reflected,fresnel);
 // Broaden the specular lobe when a pixel covers several surface slopes.
 float spread=clamp(lod*.71+.31*rough-.26,0.,1.);
 float shine=pow(sun,mix(1270.,124.,spread))*mix(4.76,.42,spread)+.229*pow(sun,46.);
 col+=gold*direct*shine;
 if(skyLight<.99){
  float moon=max(dot(R,moonRay),0.);
  float trail=pow(moon,mix(640.,89.,spread))*.89+.083*pow(moon,34.);
  col+=vec3(.47,.68,1.)*trail*(1.-skyLight)*(1.-.83*cloud);
 }
 float occlusion=clamp(wake.g*(.85+.5*c.b),0.,1.);
 col=mix(col,light*vec3(.006,.018,.024),occlusion*.87);
 // Shore-bound breakers: each front thins into irregular rivulets behind it.
 float foamNoise=.35*b.b+.32*c.b+.23*d.b+.1*d.a;
 float surf=coast+.41*eddy.x+.24*eddy.y-.63*waves.x;
 float run=surf+.55*sin(.64*q.y+time*.61)+.31*cos(1.4*q.y-.81*time);
 float front=sin(run*2.35+time*2.25+1.12*eddy.x);
 float wash=.28+.38*front+.23*sin(q.y*.95+time)+.7*eddy.y;
 float shore=(1.-smoothstep(-.31,.51+wash+foamNoise*.47,surf))*(.48+.85*foamNoise);
 float broken=smoothstep(.44,1.,front)*(1.-smoothstep(.62,5.08,surf))*(.2+.65*a.b);
 float white=smoothstep(.424,.692,swell+length(waves.yz)*.295+(froth-.5)*.82+.13*(rough-1.));
 float churn=clamp(wake.r*1.14,0.,1.);
 float foam=max(max(shore,broken)*(.51+.49*ocean),max(churn,white*ocean));
 float lace=clamp(foam*(.83+.73*foamNoise)+1.53*(foamNoise-.5)*smoothstep(.01,.37,foam),0.,1.);
 float bubbles=smoothstep(.145,.925,lace);
 col+=vec3(.034,.18,.165)*max(churn,.66*foam)*light;
 vec3 ivory=mix(vec3(.65,.847,.9),vec3(.99,.823,.63),warmth*.71);
 col=mix(col,ivory*(.62+foamNoise*.55)*light,bubbles*.92);
 // Break the virtual image along the actual moving facets. Only the
 // light sheet is sampled here. All ship wakes still occlude reflections.
 vec2 mirage=scenePos.xz+vec2(-8.,144.)+slope*(.61+1.67*ocean+lod*1.6)+.61*eddy;
 vec2 footprint=mirage/vec2(192.,288.);
 vec2 ruv=vec2(footprint.x,.4+footprint.y*.6);
 vec3 sparks=texture2D(fireSheet,ruv).rgb;
 float margin=max(abs(footprint.x-.5),abs(footprint.y-.5));
 float glints=smoothstep(.31,.77,.39*b.b+.36*d.a+.25*c.b+.19*N.x-.23*N.z);
 float shineThrough=(.16+glints*(.87+.65*fresnel)+.19*lace)*(1.-occlusion*.82)*(1.-.52*bubbles);
 vec3 mirageLight=sparks*(.57+.56*sparks)*shineThrough;
 float peak=max(max(mirageLight.r,mirageLight.g),mirageLight.b);
 col+=mirageLight*(1.-smoothstep(.451,.498,margin))/(1.+max(0.,peak-.54)*.98);
 float fog=max(smoothstep(eye*.73+18.,eye+269.-53.*cloud,dist),smoothstep(177.,263.,length(scenePos.xz)));
 gl_FragColor=vec4(mix(col,haze,fog),1.);
 #include <colorspace_fragment>
}`
