import * as T from 'three'
import {rng,clamp,mix} from './mesh.js'
import {smooth} from './motion.js'

// Relative to the moving deck. The normal view frames the deck and horizon,
// the sky view looks along the clouds, the panorama fits the arrival ring.
export function composition(look,aspect){
 const {elev,zoom,sky}=look
 const close=smooth(zoom,.45,.95),wide=smooth(zoom,1.35,5.75)
 const distance=zoom*47.75*Math.max(1,mix(1.13,1.04,wide)/aspect)
 const focus=mix(mix(5.18,sky?12.92:7.45,close),21.5,wide)
 const fov=mix(mix(33,sky?51:43.8,close),49.8,wide)
 // On phones, moving back along the same sight line keeps the skyline in frame.
 const eye=mix(1.04,focus,wide)+(distance-zoom*47.75)*Math.sin(elev)*mix(sky?-.67:-.42,-.18,wide)
 return {distance,eye,focus,fov}
}
export const homeLook=(yaw=.78)=>({yaw,elev:.235,zoom:.957,sky:false})
export const skyLook=yaw=>({yaw,elev:.089,zoom:1.168,sky:true})
export const mapLook=yaw=>({yaw,elev:1.212,zoom:11.32,sky:false})

// A camera-oriented background pass. Winding wind fields are sampled from
// one small periodic texture. Only unoccluded sky pixels reach the fragment stage.
export function createSky(scene){
 const seed=rng(206)
 const pixels=new Uint8Array(256*256)
 for(let i=0;i<pixels.length;i++)pixels[i]=Math.floor(seed()*256)
 const tex=new T.DataTexture(pixels,256,256,T.RedFormat)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 const uniforms={
  noiseMap:{value:tex},horizon:{value:new T.Color()},sunRay:{value:new T.Vector3()},
  moonRay:{value:new T.Vector3()},polar:{value:0},cloud:{value:0},clockTime:{value:0},noon:{value:1},warmth:{value:0}
 }
 const mat=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:true,
  vertexShader:`
   varying vec3 skyRay;
   void main(){
    vec3 ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
    skyRay=(vec4(ray,0.)*viewMatrix).xyz;
    gl_Position=vec4(position.xy,1.,1.);
   }`,
  fragmentShader:`
   varying vec3 skyRay;
   uniform sampler2D noiseMap;
   uniform vec3 horizon,sunRay,moonRay;
   uniform float polar;
   uniform float cloud,clockTime,noon,warmth;
   float n(vec2 p){return texture2D(noiseMap,p/256.).r;}
   float field(vec2 p){
    mat2 r=mat2(1.75,1.15,-1.15,1.75);
    float v=.51*n(p);
    p=r*p+11.7;v+=.259*n(p);
    p=r*p+21.4;v+=.134*n(p);
    p=r*p+4.4;v+=.064*n(p);
    return v+.033*n(r*p);
   }
   // The night sky is sampled in world directions so the stars stay
   // fixed when the camera rolls past an aircraft or pans over the city.
   float starField(vec3 d){
    vec2 grid=d.xz*(223./(d.y+1.));
    vec2 cell=floor(grid);
    float h=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
    vec2 delta=fract(grid)-.16-.68*fract(h*vec2(153.1,61.72));
    float r=dot(delta,delta);
    float pixel=clamp(.87*length(fwidth(grid)),.067,.49);
    return smoothstep(.967,1.,h)*exp(-r/(pixel*pixel))*.022/(pixel*pixel);
   }
   vec3 moonlight(vec3 d){
    vec3 blue=vec3(.47,.68,1.);
    float r=length(d-moonRay);
    vec3 glow=blue*(.029*exp(-5.3*r)+.117*exp(-23.*r));
    if(r>.031)return glow;
    vec3 right=normalize(cross(moonRay,vec3(0.,1.,0.)));
    vec2 st=vec2(dot(right,d),dot(cross(right,moonRay),d))/.027;
    float z=sqrt(max(0.,1.-dot(st,st)));
    float shade=clamp(.57+z*.52-.31*st.x+.17*st.y,.09,1.);
    float maria=.66+.47*field(5.*st+42.)+.24*n(st*21.);
    vec3 surface=mix(blue,vec3(.965,.961,1.),z)*shade*maria;
    return glow+surface*(1.-smoothstep(.025,.028,r));
   }
   vec3 aurora(vec3 d,float time){
    // Two drifting, folded curtains, with thin vertical rays and
    // softer violet upper fringes. Fade the poles without an azimuth seam.
    vec2 s=normalize(d.xz+vec2(.0001));
    float bend=sin(s.x*9.+s.y*3.+time*.13);
    float ripple=sin(s.y*21.-s.x*13.+bend*2.7-time*.22);
    float y=d.y-.195-.077*bend-.027*ripple;
    float rays=n(173.*s+vec2(.105,-.18)*time);
    float folds=n(28.*s+vec2(.083,.14)*time);
    float ridge=smoothstep(-.032,.021,y)*exp(-max(0.,y)*10.);
    float back=smoothstep(-.032,.027,y-.135+.052*ripple)*exp(-abs(y-.135+.052*ripple)*13.);
    vec3 hue=mix(vec3(.021,.53,.36),vec3(.207,.114,.464),smoothstep(.01,.21,y));
    return hue*(ridge+.53*back)*(.09+.49*folds+.42*rays)*smoothstep(.058,.17,d.y);
   }
   void main(){
    vec3 d=normalize(skyRay);
    float a=max(d.y,0.);
    float sun=max(dot(d,sunRay),0.);
    vec3 zenith=mix(vec3(.006,.013,.047),vec3(.058,.209,.439),noon);
    zenith=mix(zenith,vec3(.158,.214,.298)*(.18+.82*noon),.7*cloud);
    vec3 air=mix(horizon,zenith,1.-exp(-4.15*a));
    vec3 gold=mix(vec3(1.,.876,.608),vec3(1.,.41,.148),warmth);
    float light=noon*(1.-cloud*.73);
    air+=gold*light*(.27*pow(sun,9.)+.52*pow(sun,118.)+1.7*smoothstep(.99932,.99981,sun));
    vec2 p=d.xz*(2.25/(.048+a))+vec2(.036,-.017)*clockTime;
    float cover=field(p*vec2(.82,1.32));
    float billow=field(p*2.83+vec2(.021*clockTime,.3));
    float f=.76*cover+.24*billow;
    float density=smoothstep(.48-.122*cloud,.695-.113*cloud,f);
    float lit=clamp(.65+2.35*(.51-f)+.97*(billow-.39)+.24*sun,0.,1.);
    vec3 bright=mix(vec3(.756,.854,.969),vec3(1.,.589,.304),warmth);
    vec3 shade=mix(vec3(.251,.334,.47),vec3(.266,.217,.301),warmth);
    vec3 vapor=mix(shade,bright,lit)*(.096+.91*noon)*(1.-.33*cloud);
    float night=1.-noon;
    if(night>.001&&a>.018){
     vec3 space=vec3(.66,.775,1.)*starField(d)*smoothstep(.06,.24,a);
     if(polar>.5)space+=aurora(d,clockTime)*.76;
     air+=night*night*(space+moonlight(d));
    }
    vapor+=vec3(.47,.61,.89)*night*.047*pow(max(0.,dot(d,moonRay)),45.);
    vapor+=gold*light*.4*pow(sun,8.)*(1.-density);
    air=mix(air,vapor,density*smoothstep(.024,.158,a)*.88);
    gl_FragColor=vec4(mix(horizon,air,smoothstep(0.,.052,a)),1.);
    #include <colorspace_fragment>
   }`})
 const dome=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 dome.frustumCulled=false;dome.renderOrder=99;scene.add(dome)
 return (sun,horizon,noon,warm,weather,time,solar,region=0,phase=0)=>{
  uniforms.polar.value=region===2?1:0
  uniforms.moonRay.value.set(-.84+.51*Math.cos(phase),.05-.146*solar,-.56-.57*Math.cos(phase)).normalize()
  uniforms.horizon.value.copy(horizon)
  uniforms.sunRay.value.set(sun.x,Math.max(-25,solar*59),sun.z).normalize()
  uniforms.noon.value=clamp(noon);uniforms.warmth.value=warm
  uniforms.clockTime.value=time
  uniforms.cloud.value=weather==='晴朗'?.07:weather==='海雾'||weather==='风沙'?.94:.75
  return uniforms.moonRay.value
 }
}
