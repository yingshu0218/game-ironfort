import {reaction} from './impact.js'
import * as T from 'three'
import {Batch as B,PI,TAU,sin,cos,vec} from './mesh.js'
import {rigs,poseLink} from './mechs.js'
import {buildMech,buildLimbs} from './mechModels.js'
import {colossus,loft} from './colossi.js'
import {legions,modelScale} from './legions.js'
const blk=0x1e1f21,red=0x962418,dark=0x46474c,armor=0x686b72,trim=0xd6c6a9,lit=[3,.29,.02],gold=[3,1.3,.44]
function vehicle(b,heavy,boss){
 const w=heavy?1.41:1.04,d=heavy?2.16:1.73
 b.skin(1).plate(0,.39,0,w,.44,d,dark,.21,.87)
 b.skin(4).plate(0,.63,-.04,w*.83,.23,d*.79,red,.14,.81,.032).skin(0)
 b.box(0,.66,d*.362,.55,.13,.13,blk).box(0,.66,d*.39,.39,.058,.07,lit)
 for(const s of [-1,1]){
  const x=s*w*.465
  if(heavy){
   b.box(x,.26,0,.39,.47,2.18,blk)
   b.plate(x,.53,0,.468,.165,2.26,armor,.06,.86,.036)
   for(let j=0;j<5;j++)b.cyl(x,.247,-.81+j*.4,.195,.43,dark,7,.195,0)
  }else{
   for(let z of [-.61,.12,.6]){
    b.cyl(x,.244,z,.247,.283,blk,9,.247,0)
    b.cyl(x+s*.143,.244,z,.129,.04,armor,7,.129,0)
   }
  }
  b.box(x,.54,.42,.26,.14,.22,red)
  b.box(x*.67,.48,d*.46,.15,.119,.086,gold)
  b.cyl(s*.32,1,-.51,.018,.68,blk,4)
 }
 b.cyl(0,.81,-.21,.38,.16,blk,10)
 b.skin(1).plate(0,.958,-.21,heavy?1.14:.72,.344,.86,heavy?red:armor,.152,.69).skin(0)
 b.box(0,.979,.27,.39,.18,.23,blk)
 b.cyl(0,1.154,-.18,.181,.068,dark,9)
 for(let s of boss?[-1,0,1]:[0]){
  b.cyl(s*.29,.97,.78,heavy?.08:.052,heavy?1.34:.91,armor,7,undefined,2)
  b.cyl(s*.29,.97,heavy?1.38:1.16,.087,.22,blk,7,.087,2)
 }
}
function siegeCity(b){
 // Armoured command carrier. Three decks and four articulated-looking bogies
 // give the fifth wave a separate silhouette at the horizon.
 b.skin(1).plate(0,.61,0,2.4,.74,3.54,dark,.31,.89,.06)
 b.plate(0,.99,-.18,2.31,.43,3.05,red,.26,.81,.053)
 b.skin(2).plate(0,1.34,-.67,1.71,.51,1.64,armor,.17,.81,.065)
 b.skin(0).box(0,1.68,-.58,1.31,.21,1.23,blk)
 b.plate(0,1.85,-.56,1.47,.16,1.35,red,.17,.96)
 for(let i=-3;i<=3;i++)b.box(i*.16,1.68,.041,.117,.13,.048,lit)
 for(let s of [-1,1]){
  for(let f of [-1,1]){
   b.skin(4).plate(s*1.03,.38,f*.87,.71,.72,1.6,blk,.12,.92,.07)
   b.skin(1).plate(s*1.09,.77,f*.87,.79,.27,1.72,armor,.088,.82,.039)
   b.skin(0).box(s*1.09,.92,f*.87,.48,.068,1.01,red)
   for(let i=-1;i<=1;i++)b.cyl(s*1.37,.34,f*.87+.461*i,.228,.077,dark,8,.228,0)
  }
  b.cyl(s*.79,1.57,-1.23,.174,1.53,blk,9)
  b.cyl(s*.79,2.28,-1.23,.188,.104,red,9)
  b.cyl(s*.79,2.32,-1.23,.143,.05,lit,9)
  b.cyl(s*.46,2.22,-.91,.039,.84,blk,6)
  b.box(s*.86,.72,1.745,.29,.12,.046,lit)
 }
 b.skin(1).plate(0,1.3,.91,1.47,.52,1.22,armor,.18,.78,.05)
 b.skin(0).box(0,1.46,1.42,.97,.178,.14,blk)
 b.box(0,1.46,1.497,.76,.081,.043,lit)
 for(let j=-1;j<=1;j++)b.cyl(j*.34,1.24,1.79,.118,1.27,dark,8,.128,2)
}
function jet(b){
 b.skin(4).rod([0,0,-1.69],[0,0,.19],.129,armor,8,.35)
 b.rod([0,0,.18],[0,0,1.09],.35,dark,8,.22)
 b.rod([0,0,1.07],[0,0,1.59],.22,red,8,.014)
 b.skin(0).plate(0,.24,.31,.52,.37,.98,0x1d343c,.16,.51,.08)
 for(let z of [.06,.51])b.box(0,.401,z,.33,.041,.046,armor)
 b.box(0,.425,.21,.068,.025,.59,0x879597)
 b.box(0,.246,-.32,.19,.087,.31,dark)
 for(let i=0;i<4;i++)b.box(0,.217-i*.013,-.5-.096*i,.27,.078,.054,blk)
 for(const s of [-1,1]){
  b.skin(1).plate(s*1.03,0,-.07,2,.119,.91,armor,.192,.92,.032,s*.26).skin(0)
  b.box(s*1.3,.049,-.469,.85,.047,.046,blk,s*.26)
  b.box(s*1.33,.057,.256,.92,.04,.031,trim,s*.26)
  b.box(s*1.997,.013,-.328,.048,.056,.29,lit)
  b.box(s*1.1,.059,-.119,.12,.021,.302,red,s*.26)
  b.box(s*1.79,.019,-.262,.32,.115,.9,red,s*.26)
  b.box(s*1.57,.026,-.197,.084,.121,.91,trim,s*.26)
  b.plate(s*.54,.044,-1.23,.99,.104,.552,red,.094,.92,.023,s*.36)
  b.skin(4).rod([s*.61,0,-.98],[s*.61,0,.59],.238,dark,10,.219).skin(0)
  b.box(s*.61,.227,-.132,.074,.053,1.24,armor)
  b.cyl(s*.61,0,.29,.232,.068,trim,10,.232,2)
  for(const [z,r,c] of [[-.85,.26,red],[.54,.249,armor],[.586,.171,blk],[-.99,.209,blk],[-1.02,.16,lit]]){
   b.cyl(s*.61,0,z,r,.092,c,10,r,2)
  }
  b.rod([s*.61,0,-.68],[s*.81,.61,-1.09],.173,red,5,.084)
  b.cyl(s*1.23,-.131,.092,.084,.79,dark,6,.084,2)
  b.cyl(s*1.23,-.131,.534,.084,.19,red,6,.01,2)
 }
 b.skin(1).plate(0,.39,-1.004,.133,.76,.83,armor,.057,.69,.02,0,-.3).skin(0)
 b.box(0,.64,-1.26,.158,.112,.44,red)
}
// Flared waterline, continuous rubbing strakes and a tapered prow. The
// lower shell extends below calm water, so it remains visible on a crest.
function hullShell(b,x,w,l,h){
 const frame=(y,f,s)=>{
  const a=f*w*.5,z=s*l*.5
  return [[-.78,-1],[.78,-1],[1,-.87],[1,.47],[.77,.7],[.32,.93],[0,1],[-.32,.93],[-.77,.7],[-1,.47],[-1,-.87]].map(([u,v])=>[x+a*u,y,z*v])
 }
 b.rings([frame(-.36,.63,.88),frame(.056,.968,.965)],0x462928)
 b.rings([frame(.055,.968,.965),frame(.143,.992,.981)],blk)
 b.skin(1).rings([frame(.142,.992,.981),frame(h,1,1)],armor).skin(0)
 b.rings([frame(h-.104,1.012,1.009),frame(h-.066,1.012,1.009)],dark)
 b.rings([frame(h-.039,1.009,1.011),frame(h+.013,1.009,1.011)],red)
 b.skin(2).rings([frame(h+.012,.96,.985),frame(h+.043,.96,.985)],0x525960).skin(0)
}
function stanchions(b,x,y,start,end,n){
 for(let j=0;j<=n;j++)b.box(x,y+.077,start+(end-start)*j/n,.018,.155,.018,armor)
 for(const h of [.077,.148])b.box(x,y+h,(start+end)*.5,.018,.014,end-start,armor)
}
function bridge(b,y,z,w){
 b.plate(0,y,z,w,.175,.99,blk,.12,.968,.019)
 for(const s of sides){
  // Thin corner piers and a recessed, continuously glazed bridge.
  for(let i=0;i<4;i++)b.box(s*w*.495,y,z-.32+.2*i,.026,.076,.156,i===1?gold:0x6199ac)
  for(const i of [-1,1])b.box(s*w*.367,y,z+i*.481,w*.171,.073,.023,0x699eaf)
 }
 for(let i=-2;i<=2;i++)b.box(i*w*.134,y,z+.499,w*.102,.079,.031,i===1?gold:lit)
 b.plate(0,y+.112,z,w+.077,.076,1.059,red,.143,.986,.015)
}
function ship(b){
 hullShell(b,0,1.29,3.55,.427)
 b.skin(1).plate(0,.657,-.26,1.047,.49,1.68,dark,.15,.86).skin(0)
 bridge(b,.98,-.21,.842)
 b.cyl(0,1.55,-.42,.042,1.02,blk,6,.02)
 b.box(0,1.83,-.42,.61,.087,.087,armor)
 b.box(0,2.053,-.42,.13,.067,.095,gold)
 b.plate(0,.651,1,.6,.35,.76,armor,.13,.84)
 b.cyl(0,.73,1.52,.066,.9,blk,7,.055,2)
 b.box(0,.611,-1.34,.73,.331,.422,armor)
 for(let s of [-1,1]){
  const x=s*.502
  for(let j=0;j<6;j++)b.box(s*.639,.239,.55-j*.32,.043,.066,.092,blk)
  for(let j=0;j<3;j++)b.box(x,.705,-.121-j*.22,.035,.092,.147,lit)
  b.box(x,.52,-.35,.094,.077,1.41,red)
  b.rod([s*.47,.856,-.94],[0,1.82,-.42],.012,blk,4)
  b.cyl(s*.291,1.327,-.417,.031,.51,armor,5,.008)
  stanchions(b,s*.596,.463,-1.443,.722,7)
  b.cyl(s*.42,.27,-1.731,.173,.147,blk,9,.163,2)
  b.cyl(s*.42,.27,-1.82,.095,.044,lit,8,.087,2)
 }
}
function airship(b){
 // Armored double-hull aerial carrier, with ventral gondola and four exhausts.
 b.skin(1).plate(0,0,-.11,2.4,.69,3.98,armor,.66,.79,.095)
 b.skin(2).plate(0,-.48,.31,1.77,.57,2.98,red,.39,.82,.04)
 b.skin(0).box(0,.27,1.47,.81,.21,.33,blk)
 b.box(0,.28,1.658,.64,.094,.04,lit)
 b.plate(0,.479,-.17,1.16,.65,1.59,red,.27,.68,.069)
 for(let s of [-1,1]){
  const x=s*1.35
  b.skin(1).rod([x,.07,-1.69],[x,.07,1.55],.53,armor,10,.56)
  b.skin(0).rod([x,.07,1.54],[x,.07,2.13],.56,red,10,.19)
  for(let j=0;j<3;j++)b.cyl(x,.07,j*1.09-1.08,.61,.12,dark,10,.61,2)
  b.plate(s*1.8,0,-.73,2.5,.18,1.5,red,.33,.79,.069,s*.18)
  b.rod([x,-.15,-1.09],[s*1.96,.89,-1.89],.21,red,5,.11)
  for(let j=0;j<2;j++){
   b.cyl(s*(1.33+j*1.14),.04,-1.48,.39,.64,blk,8,.39,2)
   b.cyl(s*(1.33+j*1.14),.04,-1.82,.27,.09,lit,8,.27,2)
  }
 }
}
// One set of geometry definitions supplies both the field and the rotating guide.
class Painted extends B{
 constructor(id){
  super(.62)
  const l=legions[id]
  this.colors=new Map([[red,l.color],[armor,l.steel],[trim,l.trim],[lit,l.glow]])
 }
 rings(r,col,...rest){return super.rings(r,this.colors.get(col)??col,...rest)}
 face(a,b,c,d,col,ao=1){return super.face(a,b,c,d,this.colors.get(col)??col,ao)}
}
const sides=[-1,1]
function hoop(b,r,w,c,vertical=false,n=16){
 const ring=Array.from({length:n},(_,i)=>{
  let a=i*TAU/n
  return vertical?[cos(a)*r,sin(a)*r,0]:[cos(a)*r,0,sin(a)*r]
 })
 for(let i=0;i<n;i++)b.rod(ring[i],ring[(i+1)%n],w,i%4===0?lit:c,6)
}
function wedge(b){
 b.skin(1).plate(0,.42,-.19,1.52,.47,2.4,armor,.28,.8)
 b.skin(4).plate(0,.82,-.39,1.31,.47,1.64,red,.17,.73,.06,0,-.17)
 b.skin(0).box(0,.93,.283,.71,.13,.06,blk).box(0,.93,.321,.61,.052,.044,lit)
 for(const s of sides){
  for(let i=0;i<3;i++){
   const z=-.96+i*.79
   b.cyl(s*.71,.36,z,.353,.35,blk,10,.353,0)
   b.cyl(s*.896,.36,z,.244,.04,dark,8,.244,0)
   b.cyl(s*.923,.36,z,.105,.05,red,8,.105,0)
  }
  b.skin(1).plate(s*.76,.736,-.15,.42,.24,2.28,armor,.08,.91,.02)
  b.skin(0).plate(s*.444,.46,1.18,.98,.69,.32,red,.05,.97,.038,s*.44,-.16)
  b.box(s*.465,.19,1.38,1.03,.12,.17,trim,s*.44)
  b.rod([s*.46,.96,-.88],[s*.46,1.34,-1.23],.109,blk,7)
  b.box(s*.43,.48,1.362,.295,.071,.036,lit,s*.44)
 }
}
function crescent(b){
 b.skin(1).plate(0,.01,0,.68,.49,2.46,armor,.29,.69,.065).skin(0)
 b.plate(0,.27,.25,.46,.32,1.08,blk,.15,.44,.05)
 b.box(0,.432,.33,.13,.025,.44,lit)
 b.cyl(0,.02,-1.23,.23,.18,red,10,.23,2)
 b.cyl(0,.02,-1.34,.182,.06,lit,10,.182,2)
 for(let s of sides){
  b.skin(1).plate(s*.97,0,-.32,1.87,.18,.81,red,.13,.86,.036,s*.379)
  b.skin(0).plate(s*1.72,.035,-.108,.51,.167,1.86,armor,.191,.56,.035,s*.198)
  b.box(s*1.824,.04,.658,.146,.114,.292,lit,s*.198)
  b.box(s*1.23,.099,-.412,.13,.026,.72,trim,s*.378)
  b.rod([s*.45,.09,-.42],[s*.697,.542,-1.07],.127,red,5,.06)
  b.cyl(s*.55,-.03,-.807,.117,.64,blk,8,.148,2)
  b.cyl(s*.55,-.03,-1.142,.109,.067,lit,8,.109,2)
 }
}
function insect(b,k,part){
 const tank=k===10,air=k===9,r=tank?1.23:air?.78:.91,h=air?0:tank?.87:.65
 b.skin(4).rod([0,h,-1.02*r],[0,h,.27*r],.36*r,red,8,.615*r)
 b.skin(0).cyl(0,h,.55*r,.427*r,.74*r,blk,8,.36*r,2)
 for(let j=-1;j<2;j++)b.cyl(j*.183*r,h+.118,.922*r,.07*r,.071,lit,6,.071,2)
 for(let s of sides){
  b.skin(1).plate(s*.27*r,h+.31*r,-.23*r,.56*r,.39*r,1.57*r,red,.16,.71,.061,s*.095)
  b.skin(0).box(s*.34*r,h+.495*r,-.51*r,.074,.042,.64*r,trim,s*.11)
  b.rod([s*.31*r,h,.715*r],[s*.47*r,h-.03,1.21*r],.115*r,armor,6,.063*r)
  b.rod([s*.47*r,h-.03,1.21*r],[s*.218*r,h+.09,1.537*r],.075,trim,5,.012)
  if(air){
   const wing=part('flap',s*.35,.27,0,s)
   for(let j=0;j<2;j++){
    wing.plate(s*.816,.02,j*.69-.38,j===0?1.46:1.93,.079,.55,armor,.137,.89,.006,s*(j===0?.391:-.22))
    wing.box(s*.96,.058,j*.69-.39,1.03,.032,.063,lit,s*(j===0?.391:-.22))
   }
  }else if(tank){
   const shell=part('shell',s*.389,h+.41,-.37,s)
   shell.skin(1).plate(s*.43,0,0,.754,.42,1.71,armor,.25,.69,.059).skin(0)
   for(let j=0;j<3;j++)shell.box(s*.44,.205,-.43+j*.414,.37,.09,.11,lit)
  }
 }
 if(!air){
  const legs=[part('stride',0,0,0,-1),part('stride',0,0,0,1)]
  for(let s of sides)for(let j=-1;j<=1;j++){
   const l=legs[(j+(s===1?1:0)+2)%2]
   const knee=[s*1.074*r,h+.194,j*1.12*r],toe=[s*1.37*r,.06,j*1.36*r]
   l.rod([s*.27,h,j*.46*r],knee,.154*r,armor,6,.104*r)
   l.rod(knee,toe,.117*r,dark,6,.054*r)
   l.cyl(...knee,.157*r,.164,red,7).box(...toe,.158,.118,.292,blk)
  }
 }
 for(let j=0;j<3;j++)b.box(0,h+.5*r,-.64*r+j*.285,.102,.049,.156,lit)
}
function furnace(b){
 b.skin(1).plate(0,.66,0,1.93,.89,2.87,armor,.289,.89,.06)
 b.skin(2).plate(0,1.36,-.17,1.49,.78,1.86,red,.21,.76,.08).skin(0)
 b.plate(0,1.84,-.13,1.14,.28,1.36,blk,.12,.98)
 for(let i=-2;i<=2;i++)b.box(i*.182,1.86,.544,.128,.133,.046,lit)
 b.plate(0,2.046,-.13,1.29,.156,1.55,red,.19,.95,.036)
 for(let s of sides){
  b.box(s*.91,.38,.01,.537,.736,2.702,blk)
  for(let j=-2;j<=2;j++)b.cyl(s*1.171,.356,j*.504,.216,.117,armor,8,.216,0)
  b.skin(1).plate(s*.94,.81,.01,.675,.25,2.88,red,.11,.84,.042).skin(0)
  for(let i=-2;i<=2;i++)b.box(s*1.26,.838,i*.395,.041,.092,.153,blk)
  b.cyl(s*.726,1.689,-.889,.191,1.772,blk,9)
  for(let y of [2.04,2.26,2.52])b.cyl(s*.726,y,-.889,.217,.078,trim,9)
  b.cyl(s*.726,2.593,-.889,.171,.05,lit,9)
  b.box(s*.413,1.18,1.07,.26,.215,.376,lit)
 }
}
function rotors(b,part){
 b.skin(1).plate(0,0,0,1.04,.8,2.25,armor,.32,.61,.084)
 b.skin(0).plate(0,.13,.717,.87,.49,.87,blk,.14,.63,.043)
 b.box(0,.04,1.152,.64,.108,.089,lit)
 b.rod([0,.12,-.78],[0,.49,-1.93],.23,red,7,.099)
 b.box(0,.5,-1.77,1.47,.081,.357,red)
 for(let s of sides){
  b.rod([0,.21,0],[s*1.229,.438,0],.159,red,8)
  b.cyl(s*1.23,.41,0,.244,.727,blk,9,.181)
  b.cyl(s*1.23,.684,0,.212,.126,lit,9)
  b.box(s*.531,-.44,-.061,.107,.101,1.56,blk)
  const prop=part('spin',s*1.231,.8,0,s)
  prop.cyl(0,.039,0,.142,.155,red,8)
  for(let j=0;j<3;j++){
   const a=j*TAU/3
   prop.box(.599*cos(a),0,-.599*sin(a),1.105,.048,.126,dark,a)
   prop.box(1.034*cos(a),.019,-1.034*sin(a),.166,.053,.128,trim,a)
  }
 }
}
function prism(b,k,part){
 const carrier=k===15,air=k===14,h=air?0:carrier?.97:.474
 if(air){
  const ring=part('orbit',0,0,0,1)
  hoop(ring,1.15,.127,red,true)
  b.cyl(0,0,0,.512,1.06,armor,6,.24,2)
  b.cyl(0,0,.55,.215,.066,lit,8,.235,2)
  for(let j=0;j<3;j++){
   const a=j*TAU/3
   ring.rod([.28*sin(a),.28*cos(a),0],[1.14*sin(a),1.14*cos(a),0],.084,armor,6)
   ring.cyl(1.13*sin(a),1.13*cos(a),0,.19,.9,trim,6,.108,2)
  }
 }else{
  b.skin(1).cyl(0,.31,0,1.11,.449,armor,8,.875).skin(0)
  b.cyl(0,.111,0,.881,.085,lit,8)
  const ring=part('spin',0,h,0,1)
  hoop(ring,carrier?.93:.88,.112,red)
  for(let j=0;j<(carrier?4:3);j++){
   const a=j*TAU/(carrier?4:3)
   ring.plate(sin(a),.072,cos(a),.782,.303,.484,red,.074,.791,.043,a)
   ring.box(1.228*sin(a),.085,1.228*cos(a),.376,.124,.086,lit,a)
  }
  if(carrier){
   b.cyl(0,.846,0,.324,1.01,blk,6,.274)
   const tip=part('crystal',0,1.74,0,1)
   tip.cyl(0,.39,0,.455,.78,red,5,.014).cyl(0,-.28,0,.021,.56,red,5,.455)
   tip.cyl(0,0,0,.478,.093,lit,5)
  }else{
   b.cyl(0,.752,0,.485,.511,blk,8,.238)
   b.cyl(0,.866,0,.399,.096,lit,8)
   b.plate(0,.69,.76,.48,.26,.956,red,.122,.76)
  }
 }
}
function catamaran(b){
 for(let s of sides){
  const x=s*.616
  hullShell(b,x,.57,3.52,.462)
  b.plate(x,.545,-.135,.51,.133,3.06,red,.205,.917,.028,0,-.116)
  b.box(x,.616,.68,.212,.04,1.018,blk)
  b.box(x,.647,.87,.12,.037,.624,armor)
  for(let i=0;i<4;i++)b.box(x,.662,.464-i*.092,.193,.041,.046,red)
  b.cyl(x,.451,-1.46,.234,.818,blk,10,.207,2)
  for(const z of [-1.22,-1.57,-1.802])b.cyl(x,.451,z,.254,.065,dark,10,.249,2)
  b.cyl(x,.451,-1.88,.153,.042,armor,10,.149,2)
  b.cyl(x,.451,-1.91,.121,.043,lit,10,.113,2)
  b.cyl(x,.451,-1.934,.064,.03,blk,8,.052,2)
  b.plate(x,.72,-1.358,.127,.414,.42,red,.046,.64,.029,0,-.167)
  b.box(x,.924,-1.493,.099,.037,.278,trim)
  for(let j=0;j<6;j++)b.box(s*.899,.263,.69-j*.361,.028,.074,.214,dark)
 }
 b.skin(1).plate(0,.627,-.21,1.489,.298,1.76,armor,.214,.74).skin(0)
 b.plate(0,.881,-.351,.878,.382,1.292,blk,.142,.63,.045,0,-.155)
 b.plate(0,1.126,-.28,.732,.125,.917,red,.1,.79)
 b.box(0,.86,.24,.64,.137,.117,lit)
 for(const s of sides){
  b.rod([s*.329,1.077,-.521],[s*.448,.821,.147],.033,armor,4)
  b.box(s*.392,.934,-.48,.051,.097,.526,0x5395ac)
  b.box(s*.361,.794,-.873,.164,.063,.323,0xff8821)
 }
 b.cyl(0,1.295,-.623,.017,.347,blk,5,.009)
 b.cyl(0,1.48,-.623,.038,.06,gold,6)
 for(let i=0;i<5;i++)b.box(0,.812,-.964-i*.061,.516,.046,.039,dark)
}
function dreadnought(b){
 hullShell(b,0,1.821,5.08,.656)
 b.skin(2).plate(0,.758,-.12,1.55,.154,3.374,red,.284,.944,.022).skin(0)
 b.skin(1).plate(0,1.044,-.42,1.492,.671,2.618,dark,.31,.825,.054).skin(0)
 b.plate(0,1.45,-.427,1.331,.422,1.563,armor,.213,.853)
 b.plate(0,1.462,-.431,1.354,.113,1.581,red,.217,.974)
 bridge(b,1.693,-.264,1.318)
 b.plate(0,1.941,-.422,.971,.26,1.02,armor,.172,.84)
 bridge(b,2.081,-.414,1.066)
 b.cyl(0,2.686,-.647,.067,.922,dark,8,.031)
 b.plate(0,2.358,-.656,.545,.208,.51,dark,.08,.78)
 b.box(0,2.66,-.68,1.02,.065,.09,trim)
 b.box(0,2.971,-.643,.614,.046,.072,blk)
 b.cyl(0,3.181,-.648,.051,.076,gold,7)
 for(let s of sides){
  b.rod([s*.416,2.22,-.457],[0,2.97,-.647],.017,blk,4)
  b.rod([s*.69,.761,-1.653],[0,2.92,-.648],.01,blk,4)
  b.cyl(s*.41,2.807,-.679,.021,.34,dark,5,.009)
  b.box(s*.493,2.685,-.68,.049,.066,.1,lit)
  const x=s*.398
  b.cyl(x,1.727,-1.308,.179,1.09,blk,12)
  for(const h of [1.476,1.848,2.116,2.252])b.cyl(x,h,-1.308,.204,.062,h===2.116?red:dark,12)
  b.cyl(x,2.29,-1.308,.139,.028,blk,10)
  const z=s*1.754
  b.cyl(0,.794,z,.506,.198,blk,14)
  b.plate(0,1.018,z,.923,.393,.893,armor,.195,.799,.073)
  b.box(0,1.227,z,.435,.048,.464,dark)
  b.box(0,1.068,z+s*.433,.665,.198,.087,blk)
  for(const k of [-1,1]){
   b.cyl(k*.152,1.076,z+s*.773,.061,.783,dark,7,.056,2)
   b.cyl(k*.152,1.076,z+s*1.143,.076,.093,blk,7,.073,2)
  }
  b.box(s*.713,1.002,-.41,.112,.222,1.87,0x252928)
  b.box(s*.721,1.203,-.451,.072,.062,1.928,red)
  b.box(s*.792,.865,-.312,.097,.09,2.176,armor)
  for(let j=0;j<7;j++){
   b.box(s*.778,1.027,.387-j*.264,.035,.084,.162,j===3||j===4?gold:0x5c8798)
   b.box(s*.905,.398,1.04-j*.491,.028,.112,.298,0x303436)
   b.box(s*.923,.4,1.04-j*.491,.018,.047,.18,j%3===0?gold:0x697882)
  }
  for(let j=0;j<5;j++)b.box(s*.625,1.536,.062-j*.174,.034,.052,.095,blk)
  for(let j=0;j<4;j++)b.box(s*.921,.271,-1.46-j*.185,.041,.074,.09,red)
  stanchions(b,s*.865,.69,-2.047,1.252,10)
  b.rod([s*.856,.841,1.25],[s*.45,.841,2.056],.016,armor,4)
  b.cyl(s*.511,.398,-2.489,.186,.174,blk,10,.207,2)
  b.cyl(s*.511,.398,-2.595,.11,.056,dark,10,.115,2)
 }
}
function commandCrest(b,legion,part){
 // The command unit inherits the regiment's paint and its silhouette.
 if(legion===4){
  const ring=part('orbit',0,2.32,-1,1);hoop(ring,.844,.062,lit,true)
 }else if(legion===5){
  for(let i=0;i<2;i++)b.plate(0,2.06+i*.27,-.55,1.22-i*.31,.244,.981,armor,.17,.84)
  b.box(0,2.081,-.047,.931,.085,.077,lit)
 }else for(let s of sides){
  if(legion===0)b.box(s*.37,2.03,-.31,.176,.144,.947,trim)
  if(legion===1)b.rod([s*.72,1.51,-.47],[s*1.78,2.29,-1.47],.23,red,5,.05)
  if(legion===2)for(let j=0;j<3;j++)b.rod([s*.81,1.249,-.49+j*.54],[s*1.52,2.06,-.72+j*.63],.244,red,5,.022)
  if(legion===3)b.cyl(s*.932,1.613,-1.01,.229,1.89,red,9)
 }
}
// Shared chassis get the visual language of their parent legion as well as paint.
function livery(b,k,id){
 b.skin(0)
 for(const s of sides){
  if(id===1&&k===2){
   b.rod([s*1.83,.08,-.32],[s*2.35,.57,-.88],.141,red,5,.029)
   b.box(s*1.1,.089,-.23,.7,.031,.087,trim,s*.26)
  }
  if(id===3&&[1,3,6,12].includes(k)){
   const x=s*(k===12?.356:k===3?.42:.57)
   const z=k===3?-1.08:k===12?-.623:-.799
   const y=k===12?.31:k===3?.836:.907
   b.cyl(x,y,z,.139,.907,blk,8)
   for(let j=0;j<2;j++)b.cyl(x,y+.393-j*.182,z,.163,.077,red,8)
   b.cyl(x,y+.465,z,.106,.041,lit,8)
  }
  if(id===5){
   if(k===13){
    b.plate(s*.91,.38,-.2,.479,.319,2.77,armor,.233,.83,.046)
    b.box(s*.913,.537,-.53,.157,.052,1.363,red)
    b.rod([s*.789,.435,-.86],[s*.96,1.075,-1.44],.187,armor,5,.062)
   }else if(k===3){
    b.plate(s*.645,.316,-.11,.29,.26,2.506,armor,.132,.87)
    b.box(s*.674,.445,-.371,.17,.061,1.596,red)
   }else if(k===7||k===5){
    const x=s*(k===7?1.13:2.41),y=k===7?-.37:-.62
    b.rod([x,-.03,-.33],[x,y,-.33],.092,dark,5)
    b.plate(x,y,-.145,.414,.304,k===7?1.541:2.47,armor,.189,.714,.055)
    b.box(x,y-.106,-.16,.33,.138,k===7?1.29:2.15,red)
   }
  }
 }
}
// The foil, cruiser and twin-hull carrier have separate silhouettes, decks,
// and animated deck gear. Their waterline lengths match the wave samplers.
function foil(b,id){
 hullShell(b,0,.81,2.96,.29)
 b.skin(4).plate(0,.433,-.11,.768,.272,1.947,red,.119,.79,.023,0,-.157).skin(0)
 b.plate(0,.636,.153,.557,.297,.918,0x263e52,.143,.59,.049,0,-.243)
 b.box(0,.637,.455,.338,.076,.085,lit)
 b.plate(0,.793,-.061,.392,.077,.48,armor,.091)
 for(const s of sides){
  b.rod([s*.27,.26,.514],[s*.686,-.239,.237],.078,armor,5)
  b.rod([s*.35,.27,-.76],[s*.656,-.185,-1.099],.106,dark,5)
  b.plate(s*.625,-.122,-.251,.192,.102,2.256,red,.067,.68,.018)
  b.cyl(s*.273,.312,-1.216,.172,.606,blk,8,.166,2)
  b.cyl(s*.273,.312,-1.529,.112,.05,lit,8,.083,2)
  b.rod([s*.266,.565,-.841],[s*(id===0?.73:.51),id===0?.81:1.034,-1.293],.104,red,4,.037)
  b.box(s*.36,.422,.283,.021,.057,.679,trim)
 }
}
function mast(b,part,y,z,x=0){
 b.cyl(x,y+.618,z,.052,1.236,dark,7,.021)
 b.box(x,y+.536,z,.905,.062,.083,trim)
 for(const s of sides){
  b.rod([x+s*.36,y+.15,z],[x,y+1,z],.017,blk,4)
  b.cyl(x+s*.424,y+.618,z,.022,.169,blk,5,.008)
 }
 const p=part('scanner',x,y+1.092,z,1)
 p.plate(0,0,0,.75,.181,.143,armor,.037,.791,.011)
 p.box(0,0,.061,.639,.069,.032,lit)
 b.cyl(x,y+1.27,z,.046,.057,gold,6)
}
function cruiser(b,part,id){
 hullShell(b,0,1.779,6.76,.574)
 b.skin(1).plate(0,.748,-.263,1.519,.32,4.76,dark,.312,.88)
 b.skin(4).plate(0,1.081,-.261,1.284,.55,2.762,armor,.24,.745).skin(0)
 b.plate(0,1.462,.347,1.114,.362,1.22,red,.118,.872)
 bridge(b,1.687,.405,1.134)
 mast(b,part,1.778,.187)
 for(const s of sides){
  stanchions(b,s*.844,.61,-2.61,1.43,17)
  for(let i=0;i<6;i++){
   const z=-2.21+i*.591
   b.box(s*.884,.387,z,.043,.087,.168,blk)
   b.box(s*.906,.384,z,.038,.045,.099,i%3?lit:gold)
   b.box(s*.671,.866,z,.147,.122,.47,i%2?armor:red)
  }
  for(const z of [-1.17,-.727]){
   b.cyl(s*.287,1.5,z,.179,.86,blk,9,.137)
   b.cyl(s*.287,1.857,z,.169,.113,red,9)
   b.cyl(s*.287,1.946,z,.087,.033,lit,9)
  }
  if(id===3)b.cyl(s*.51,1.366,-1.588,.17,1.166,dark,9,.139)
  const turret=part('scanDeck',0,.852,s*1.95,s)
  turret.cyl(0,.095,0,.46,.334,red,10,.386)
  turret.plate(0,.297,0,.641,.28,.755,armor,.15,.75)
  for(const j of sides)turret.cyl(j*.139,.265,s*.588,.064,.891,dark,7,.052,2)
 }
}
function carrierShip(b,part){
 for(const s of sides){
  hullShell(b,s*1.01,.976,8.4,.719)
  b.skin(1).plate(s*.985,.846,-.38,1.048,.413,6.894,dark,.228,.91).skin(0)
  for(let j=0;j<13;j++){
   const z=-3.332+j*.493
   b.box(s*1.487,.411,z,.043,.172,.276,blk)
   b.box(s*1.516,.422,z,.031,.064,.231,j%4?lit:gold)
   b.plate(s*1.445,.934,z,.288,.31,.397,j%3?armor:red,.057,.81)
  }
  stanchions(b,s*1.477,1.116,-3.04,2.067,19)
 }
 b.skin(1).plate(0,.807,-.287,2.775,.524,6.91,blk,.283,1)
 b.skin(2).plate(0,1.121,-.357,2.814,.183,6.831,dark,.212,.98,.014).skin(0)
 for(const s of sides){
  b.box(s*1.22,1.223,-.331,.069,.017,6.314,trim)
  for(let i=0;i<16;i++){
   const z=-3.193+.365*i
   b.box(s*.456,1.225,z,.047,.018,.232,i%3?trim:gold)
   b.box(s*1.333,1.224,z,.052,.025,.089,lit)
  }
  for(const z of [1.76,2.47,-2.79]){
   b.plate(s*.891,1.292,z,.513,.161,.549,red,.074,.83,.021)
   b.box(s*.897,1.371,z,.138,.028,.394,blk)
  }
  b.cyl(s*1.035,.836,3.349,.343,.285,armor,10,.203)
 }
 // Asymmetric command island and a row of nested aircraft.
 b.skin(1).plate(.838,1.584,-.666,.683,.82,2.61,armor,.146,.776)
 b.plate(.816,1.986,-.273,.612,.394,1.453,red,.136,.894).skin(0)
 for(const y of [2.171,2.473]){
  b.plate(.787,y,-.248,.77,.14,1.291,blk,.13,.95)
  b.plate(.787,y+.11,-.248,.83,.108,1.318,armor,.142,.95)
  for(let i=0;i<6;i++)b.box(1.165,y,i*.179-.724,.033,.074,.117,i%3?lit:gold)
  for(let i=-1;i<=1;i++)b.box(.783+.175*i,y,.394,.129,.065,.028,lit)
 }
 mast(b,part,2.58,-.34,.807)
 for(let i=0;i<5;i++){
  const z=-2.183+i*.698
  b.plate(-.827,1.355,z,.217,.227,.645,armor,.057,.52)
  b.box(-.832,1.43,z+.134,.128,.081,.177,0x2d4753)
  for(const s of sides){
   b.box(-.826+s*.18,1.33,z,.366,.047,.166,i%2?trim:red,s*.38)
   b.rod([-.827,1.381,z-.173],[-.827+s*.115,1.552,z-.283],.038,red,4,.021)
  }
 }
}
function gnat(b,part){
 b.skin(4).plate(0,.026,0,.596,.526,1.396,red,.134,.62,.053,0,-.114).skin(0)
 b.cyl(0,-.019,.586,.264,.307,blk,9,.19,2)
 b.cyl(0,-.019,.751,.106,.056,lit,9,.156,2)
 b.box(0,.253,-.143,.161,.075,.613,trim)
 for(const s of sides){
  const x=s*.631
  b.box(x*.61,0,0,.632,.124,.24,armor)
  b.cyl(x,.039,0,.456,.218,dark,12,.473)
  b.cyl(x,.152,0,.399,.025,blk,12)
  b.cyl(x,.181,0,.121,.189,red,9,.092)
  const fan=part('spin',x,.185,0,s)
  for(let i=0;i<3;i++)fan.box(0,0,0,.771,.023,.085,trim,i*PI/3)
  b.box(s*.556,.011,-.452,.166,.094,.069,lit)
  b.rod([s*.46,.058,-.276],[s*.793,.447,-.753],.084,red,4,.028)
 }
}
function twin(b){
 b.skin(1).plate(0,.02,0,.84,.566,3.718,armor,.364,.59,.041,0,-.437).skin(0)
 b.cyl(0,-.091,1.667,.254,.973,trim,8,.026,2)
 b.plate(0,.29,.744,.551,.358,1.259,0x293f52,.183,.47,.035,0,-.176)
 b.plate(0,.342,-.199,.483,.206,.913,red,.126,.42)
 for(const s of sides){
  loft(b,s,[[.207,.042,.08,1.289,.155],[.978,.036,-.104,.832,.107],[2.43,.012,-.816,.287,.04]],armor)
  loft(b,s,[[1.81,.039,-.573,.474,.067],[2.419,.066,-.819,.278,.043],[2.644,.273,-1.067,.168,.026]],red)
  b.box(s*2.445,.121,-.886,.086,.091,.337,lit)
  b.rod([s*.98,.136,.512],[s*1.777,.092,-.286],.035,trim,4)
  b.cyl(s*.662,-.039,-.473,.278,2.218,dark,10,.237,2)
  b.cyl(s*.662,-.039,-1.538,.273,.362,red,10,.289,2)
  b.cyl(s*.662,-.039,-1.717,.205,.048,lit,10,.226,2)
  b.cyl(s*.662,-.039,.592,.213,.141,blk,9,.186,2)
  loft(b,s,[[.505,.1,-1.365,.424,.075],[1.545,.113,-1.714,.19,.04]],red)
  b.rings([[[s*.589,.132,-1.681],[s*.789,.132,-1.681],[s*.789,.132,-.414],[s*.589,.132,-.414]],
   [[s*.968,.982,-1.866],[s*1.024,.982,-1.866],[s*1.024,.982,-1.406],[s*.968,.982,-1.406]]].map(row=>s>0?row:row.reverse()),red)
  b.rod([s*.982,.977,-1.879],[s*.982,.977,-1.413],.038,trim,4)
  b.cyl(s*1.153,-.18,.033,.091,1.088,red,8,.024,2)
 }
}
function ark(b,part){
 b.skin(1).plate(0,0,-.061,2.524,1.232,5.691,dark,.867,.68,.096)
 b.skin(4).plate(0,.575,.047,2.106,.544,4.528,red,.588,.717,.061).skin(0)
 b.plate(0,.833,.289,1.115,.312,2.618,armor,.286,.731)
 b.plate(0,1.049,.136,.916,.206,1.218,0x293e4d,.219,.87)
 b.plate(0,1.203,.109,.745,.111,1.053,trim,.117,.981)
 b.plate(0,-.498,2.18,1.412,.464,1.543,armor,.391,.61)
 for(let i=-3;i<=3;i++)b.box(i*.19,-.404,2.862,.117,.084,.093,i%2?lit:gold)
 for(const s of sides){
  const x=s*2.718
  loft(b,s,[[.65,-.08,-.21,2.554,.442],[2.726,-.092,-.311,2.11,.224],[4.042,.125,-.806,.948,.131],[4.478,.365,-1.137,.277,.071]],armor)
  loft(b,s,[[.84,.182,-1.496,.91,.221],[2.562,.276,-1.635,.531,.197],[4.29,.21,-1.361,.298,.108]],red)
  b.cyl(x,.178,-.24,1.458,.49,dark,20,1.365)
  b.cyl(x,.442,-.24,1.354,.162,red,20,1.302)
  b.cyl(x,.544,-.24,1.158,.095,blk,20)
  b.cyl(x,.612,-.24,.354,.31,armor,14,.264)
  b.cyl(x,.773,-.24,.169,.028,lit,12)
  const fan=part('liftFan',x,.629,-.24,s)
  for(let i=0;i<12;i++){
   const a=TAU*i/12
   fan.box(.762*sin(a),0,.762*cos(a),.21,.055,.733,0x819199,a+.19)
   fan.box(1.122*sin(a+.067),0,1.122*cos(a+.067),.173,.073,.06,i%3?trim:lit,a)
   b.box(x+1.231*sin(a),.538,-.24+1.231*cos(a),.184,.032,.078,i%3?armor:lit,a)
  }
  b.cyl(s*2.64,.04,-1.912,.452,.602,red,12,.511,2)
  b.cyl(s*2.64,.04,-2.208,.361,.057,lit,12,.398,2)
  b.plate(s*1.19,.321,-1.818,.471,.857,2.213,red,.184,.546,.069,0,-.51)
  b.rod([s*1.142,.497,-1.69],[s*1.666,1.41,-2.72],.189,armor,5,.048)
  b.rod([s*3.924,.138,-.806],[s*4.391,.893,-1.121],.164,red,6,.067)
  b.plate(s*1.014,-.482,-.411,.867,.813,3.813,red,.274,.646)
  for(let j=0;j<14;j++){
   b.box(s*1.321,-.492,-1.894+j*.225,.131,.185,.146,blk)
   b.box(s*1.391,-.497,-1.894+j*.225,.033,.074,.115,j%4?lit:gold)
  }
  b.box(s*4.21,.247,-.868,.087,.114,.447,lit)
 }
}
export function unitParts(k,id){
 const b=new Painted(id),layers=[{geo:b,mode:'body',base:[0,0,0],side:1}]
 const part=(mode,x,y,z,side)=>{
  const geo=new Painted(id);layers.push({geo,mode,side,base:[x,y,z]});return geo
 }
 const colors={red,armor,lit,trim}
 switch(k){
 case 0:case 1:vehicle(b,k===1,false);break
 case 2:jet(b);break
 case 3:ship(b);break
 case 4:siegeCity(b);commandCrest(b,id,part);break
 case 5:airship(b);break
 case 6:wedge(b);break
 case 7:crescent(b);break
 case 8:case 9:case 10:insect(b,k,part);break
 case 11:furnace(b);break
 case 12:rotors(b,part);break
 case 13:case 14:case 15:prism(b,k,part);break
 case 16:catamaran(b);break
 case 17:dreadnought(b);break
 case 24:case 25:case 26:buildMech(k,b,part,colors);break
 case 27:foil(b,id);break
 case 28:cruiser(b,part,id);break
 case 29:carrierShip(b,part);break
 case 30:gnat(b,part);break
 case 31:twin(b);break
 case 32:ark(b,part);break
 default:colossus(k,b,part,colors)
 }
 livery(b,k,id)
 const body=layers.length,rig=rigs[k]
 if(rig)buildLimbs(k,part,colors)
 return layers.flatMap((layer,i)=>{
  const geo=layer.geo.geo()
  return i<body?[{...layer,geo}]:rig.legs.map((_,index)=>({...layer,geo,rig,index}))
 })
}
export function posePart(o,layer,t,charge=0,e){
 o.scale.setScalar(1)
 if(layer.rig)return poseLink(o,layer,t,e)
 o.position.fromArray(layer.base);o.rotation.set(0,0,0)
 const s=layer.side
 switch(layer.mode){
 case 'scanner':o.rotation.y=t*1.82;break
 case 'scanDeck':o.rotation.y=s*(.47+.41*sin(t*.71));break
 case 'liftFan':o.rotation.y=s*t*3.25;break
 case 'gimbal':o.rotation.x=-.24-.31*sin(1.22*t+s*.35)-.35*charge;break
 case 'membrane':o.rotation.z=s*(.11+.54*sin(t*7.66));o.rotation.x=-.16+.13*cos(t*7.66);break
 case 'hinder':o.rotation.z=s*(.061+.47*sin(t*7.66-1.04));o.rotation.x=.1;break
 case 'fin':o.rotation.z=s*(.09+.266*sin(t*2.64));o.rotation.x=.038*cos(t*2.64);break
 case 'halo':o.rotation.z=s*t*(s===1?.93:.45);o.rotation.y=s*(.397+.21*sin(.82*t));o.rotation.x=.267*sin(t*.71+s);break
 case 'spin':o.rotation.y=s*t*(layer.base[0]?17.96:1.75);break
 case 'orbit':o.rotation.z=2.93*t;break
 case 'crystal':o.position.y+=.136*sin(2.28*t);o.rotation.y=t*1.81;break
 case 'stride':o.position.y+=.213*Math.max(0,s*sin(t*8.21));o.position.z+=.199*s*cos(t*8.21);break
 case 'flap':o.rotation.z=s*(.26+.56*sin(t*14.75));break
 case 'shell':o.rotation.z=s*(.18+.094*sin(t*3.1)+.84*charge);break
 }
}
export class Enemies{
 constructor(scene,material){
  this.scene=scene;this.mat=material;this.tmp=new T.Object3D();this.link=new T.Object3D()
  this.color=new T.Color();this.pool=[];this.layers=[]
 }
 switchArmy(id){
  if(this.id===id)return
  for(const list of this.layers)if(list)for(const l of list){
   if(l.index>0)continue
   l.mesh.removeFromParent();l.mesh.dispose();l.geo.dispose()
  }
  this.id=id;this.layers=[];this.pool=[]
 }
 prepare(k,army=this.id){
  if(this.layers[k])return this.layers[k]
  const layers=this.layers[k]=unitParts(k,army)
  const shared=new Map()
  for(const l of layers){
   if(shared.has(l.geo)){l.mesh=shared.get(l.geo);continue}
   const m=l.mesh=new T.InstancedMesh(l.geo,this.mat,120*(l.rig?.legs.length||1))
   shared.set(l.geo,m)
   m.castShadow=l.mode==='body'||!!l.rig;m.receiveShadow=true;m.frustumCulled=false;m.count=0
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(m)
  }
  this.pool[k]=layers[0].mesh
  return layers
 }
 place(k,t,charge,gait=t,e){
  const layers=this.prepare(k,e?.legion),o=this.link
  for(const l of layers){
   const m=l.mesh
   if(m.count>=m.instanceMatrix.count)continue
   if(l.mode!=='body'){
    posePart(o,l,l.mode==='stride'?gait:t,charge,e);o.updateMatrix();o.matrix.premultiply(this.tmp.matrix)
   }
   m.setMatrixAt(m.count,l.mode==='body'?this.tmp.matrix:o.matrix)
   m.setColorAt(m.count++,this.color)
  }
 }
 draw(sim,wrecks,camera){
  this.switchArmy(sim.plan.legion)
  for(const l of this.layers)if(l)for(const part of l)part.mesh.count=0
  const p=this.tmp
  // A craft passing through the camera's near field must not cover the
  // entire screen. All effects, radar and simulation remain in world space.
  for(const e of sim.enemies){
   if(camera&&camera.position.distanceToSquared(e.p)<(e.walk||e.water||e.kind===30?4:144))continue
   const k=e.kind
   p.position.copy(e.p);p.scale.setScalar(modelScale[k])
   p.rotation.set(e.bank+e.grade,e.turn,e.roll+e.cross,'YXZ')
   const kick=reaction(e)
   let pose=e
   if(kick){
    p.position.x+=kick.x;p.position.y+=kick.y;p.position.z+=kick.z
    p.rotation.x+=kick.pitch;p.rotation.z+=kick.roll;p.rotation.y+=kick.yaw
    // Re-solve the articulated links against the original planted feet.
    if(e.walk)pose={walk:e.walk,legion:e.legion,p:p.position,bank:p.rotation.x,turn:p.rotation.y,roll:p.rotation.z,grade:0,cross:0}
   }
   p.updateMatrix()
   const flare=kick?kick.flash:e.hit*9
   this.color.setRGB(1+flare*3.68+e.charge*1.33,1+flare*1.81+e.charge*.62,1+flare*.87+e.charge*.31)
   this.place(k,e.age+e.uid,e.charge,e.gait+e.uid,pose)
  }
  for(const w of wrecks){
   if(w.legion!==sim.plan.legion||camera&&camera.position.distanceToSquared(w.p)<144)continue
   p.position.copy(w.p);p.scale.setScalar(modelScale[w.kind])
   if(w.surface){
    p.rotation.set(w.pitch,w.turn,w.roll,'YXZ')
    p.updateMatrix()
    const shade=.61-.37*Math.min(1,w.t/w.life)
    this.color.setRGB(shade,shade*.82,shade*.71)
    const pose={walk:w.walk,legion:w.legion,p:w.p,bank:w.pitch,turn:w.turn,roll:w.roll,grade:0,cross:0}
    this.place(w.kind,w.phase,0,w.gait,pose)
    continue
   }
   p.rotation.set(w.pitch+w.t*(w.giant?.33:1.1),w.a,w.roll+w.t*w.side*(w.giant?.79:4.19),'YXZ')
   p.updateMatrix();this.color.setHex(0x958579)
   this.place(w.kind,w.phase+w.t*(w.giant?.42:1),0)
  }
  for(const l of this.layers)if(l)for(const {mesh:m,index} of l){
   if(index>0)continue
   m.visible=m.count>0
   if(!m.visible)continue
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
 }
}
