import {sin,cos,TAU,PI} from './mesh.js'

// Geometry is batched per rigid part. The same geometry and joints run
// in the campaign, rehearsal and rotating catalogue.
const side=[-1,1],tar=0x171b21,iron=0x444951,bronze=0xab7136,cream=0xead8b8,glass=0x233541
const warm=[3,1.1,.22],cold=[.43,2.1,3.8]
function deckLights(b,x,y,z,n,pitch,width,hue){
 b.box(x,y,z,.067,.109,pitch*n+.06,tar)
 for(let i=0;i<n;i++)b.box(x+Math.sign(x)*.04,y,z+(i-(n-1)*.5)*pitch,.032,.054,width,i%5===3?glass:hue)
}
function drum(b,x,y,z,r,color,light){
 b.cyl(x,y,z,r,.62,iron,14,r*.91,2)
 for(let i=0;i<3;i++)b.cyl(x,y,z-.19*i,r*1.04,.073,i===1?color:tar,14,undefined,2)
 b.cyl(x,y,z-.447,r*.92,.122,tar,14,r,2)
 b.cyl(x,y,z-.52,r*.72,.053,light,14,r*.77,2)
 b.cyl(x,y,z-.57,r*.33,.08,iron,10,undefined,2)
}
function arch(b,x,y,z,r,width,col,n,axis=1){
 const point=a=>axis===1?[x+r*cos(a),y,z+r*sin(a)]:[x+r*cos(a),y+r*sin(a),z]
 for(let j=0;j<n;j++)b.rod(point(TAU*j/n),point(TAU*(j+1)/n),width,col,5)
}
function beacon(b,x,y,z,h,light){
 b.cyl(x,y+h*.5,z,.052,h,iron,7,.018)
 b.box(x,y+h*.8,z,.386,.034,.054,cream)
 b.box(x,y+h,z,.064,.076,.064,light)
}
export function loft(b,s,rows,col){
 // Airfoil contour at successive stations. Reverse the winding for port.
 const sections=rows.map(([x,y,z,half,h])=>[
  [s*x,y-h,z],[s*x,y-.46*h,z+half*.94],[s*x,y+h*.27,z+half],
  [s*x,y+h,z+half*.23],[s*x,y+.54*h,z-half*.91],[s*x,y-h*.33,z-half]
 ])
 b.rings(s===1?sections:sections.reverse(),col,1.1,.79)
}

function bastion(b,part,{red,armor,lit,trim}){
 // Split suspended foundry with offset deckhouses and gimballed engines.
 b.skin(1).plate(0,-.11,.04,2.39,.94,5.3,iron,.46,.88,.089)
 b.plate(0,.39,-.06,2.34,.33,4.62,red,.41,.956,.046)
 b.skin(0).plate(0,.661,.21,1.63,.43,2.56,armor,.25,.84)
 b.plate(0,.912,.44,1.49,.18,1.67,glass,.22,.975,.024)
 b.plate(0,1.079,.41,1.46,.17,1.55,red,.21,.84)
 b.plate(0,-.71,.89,1.576,.62,2.674,armor,.45,.75,.062)
 b.box(0,-.742,2.17,.92,.112,.12,lit)
 for(let j=-3;j<=3;j++)b.box(j*.142,.92,1.257,.092,.063,.071,warm)
 beacon(b,0,1.13,.53,.994,warm)
 for(const s of side){
  const x=s*1.73
  b.skin(1).plate(x,-.249,0,1.36,.96,6.11,armor,.452,1.08,.06)
  b.skin(0).plate(x,.263,.093,1.54,.48,6.33,red,.496,.862,.071)
  b.plate(x,.536,.053,1.19,.166,5.458,iron,.33,.932)
  deckLights(b,s*2.444,-.057,0,16,.289,.187,warm)
  deckLights(b,x,.693,.08,8,.244,.134,lit)
  for(let i=0;i<5;i++){
   const z=-2+i*.965
   b.plate(s*2.358,-.416,z,.322,.52,.686,i===4?red:iron,.091,.76,.038)
   b.box(s*2.528,-.341,z,.067,.121,.34,trim)
   b.rod([s*.664,-.326,z],[s*1.573,-.877,z],.081,iron)
  }
  for(const z of [-1.77,-1.11]){
   b.cyl(s*.641,.954,z,.252,.97,tar,10,.189)
   b.cyl(s*.641,1.35,z,.239,.136,red,10)
   b.cyl(s*.641,1.454,z,.193,.051,iron,10)
  }
  for(let i=0;i<3;i++)b.plate(x,.677,1.86-i*.68,.83,.22,.48,armor,.11,.84)
  b.cyl(s*2.299,.32,-1.21,.171,.53,tar,9,.171,0)
  const lift=part('gimbal',s*2.33,-.073,-1.09,s)
  lift.plate(s*.239,0,0,.78,.62,1.89,iron,.23,.69)
  drum(lift,s*.259,-.01,-.671,.418,red,lit)
  drum(b,x,-.18,-2.914,.435,red,lit)
  beacon(b,x,.61,-2.13,.68,lit)
 }
}
function carrier(b,part,{red,armor,lit,trim}){
 // Deep keel and a long central flight deck flanked by four lift nacelles.
 b.skin(1).plate(0,-.174,-.049,2.96,1.117,5.43,armor,.49,.79,.112)
 b.plate(0,-.656,.47,1.73,.611,4.39,iron,.373,.77)
 b.plate(0,.214,.15,3.15,.442,6.29,red,.576,1.03)
 b.skin(2).plate(0,.472,.142,3.16,.145,6.25,iron,.57,.99,.026).skin(0)
 for(let i=-6;i<=6;i++){
  b.box(0,.556,i*.418,.044,.023,.228,cream)
  for(const s of side)b.box(s*.778,.56,i*.42,.072,.022,.183,i%3===0?lit:cream)
 }
 b.box(0,-.306,2.62,1.477,.261,.207,glass)
 for(let i=-5;i<=5;i++)b.box(.114*i,-.268,2.755,.075,.117,.077,i%3?lit:warm)
 for(const s of side){
  const x=s*1.218
  // Inset hangar apron, edge lamps and a pair of towing lanes.
  b.box(s*.645,.55,.08,.019,.016,5.63,trim)
  for(const z of [-2.64,-2.36,2.38,2.66])b.box(s*.31,.555,z,.42,.019,.062,cream,-s*.48)
  for(let j=0;j<6;j++){
   b.box(s*.537,.555,-2.1+j*.82,.019,.013,.73,0x8997a1)
   b.box(s*.915,.559,-2.3+j*.91,.06,.044,.094,j===0?warm:lit)
  }
  b.skin(1).plate(x,.792,-.669,.54,.69,2.62,armor,.118,.76,.042)
  b.skin(0).box(x,.825,-1.996,.389,.24,.05,tar)
  for(let i=0;i<4;i++)b.box(x,.737+i*.059,-2.024,.34,.023,.023,armor)
  b.plate(x,1.142,-.82,.751,.212,1.289,glass,.126,.976,.022)
  b.plate(x,1.292,-.883,.781,.097,1.31,red,.16,.91)
  deckLights(b,s*1.592,1.148,-.837,6,.137,.092,cold)
  for(let i=-2;i<=2;i++){
   b.box(x+.112*i,1.152,-1.468,.083,.061,.035,i===0?warm:cold)
   b.box(x+.112*i,1.14,-.17,.086,.07,.029,cold)
  }
  b.box(x,.941,-1.962,.48,.058,.23,red)
  b.cyl(x,1.384,-.58,.22,.115,iron,10,.153)
  b.cyl(x,1.48,-.58,.15,.086,trim,10,.076)
  beacon(b,x,1.34,-1.17,.63,lit)
  b.rod([x,1.37,-.776],[x,1.74,-1.17],.019,armor)
  b.box(x,1.773,-1.17,.384,.055,.091,iron)
  b.plate(s*.78,-.311,-2.418,1.37,.766,1.187,iron,.259,.84,.057)
  b.plate(s*.78,-.048,-2.67,1.26,.122,.81,red,.14,.93,.039)
  for(let i=0;i<6;i++)b.box(s*(.29+i*.183),.142,-2.984,.105,.052,.054,i%2?warm:cream)
  for(let j=0;j<8;j++){
   b.box(s*1.43,-.241,-1.87+j*.522,.157,.316,.39,j%3===0?red:armor)
   b.box(s*1.52,-.168,-1.87+j*.522,.042,.049,.248,j%4?tar:lit)
  }
  b.box(s*.58,-.868,.114,.146,.119,3.54,tar)
  for(let i=0;i<7;i++)b.box(s*.59,-.932,-1.21+i*.426,.107,.041,.19,i%3?warm:lit)
  for(let j=0;j<4;j++)b.box(x,.665,1.98-.31*j,.42,.18,.196,armor)
  deckLights(b,s*1.561,.238,.14,18,.274,.189,lit)
  loft(b,s,[[1.27,-.071,.058,2.35,.361],[2.32,.132,-.2,1.61,.327],[3.57,.037,-.689,1.36,.173],[4.12,.34,-1.29,.89,.091]],red)
  b.rod([s*1.26,-.493,.71],[s*3.47,.094,1.268],.174,armor,7)
  b.rod([s*1.16,-.637,-1.27],[s*3.244,.113,-1.611],.267,armor,7)
  b.plate(s*3.83,.354,-1.62,.26,.88,1.45,armor,.067,.68,.052,0,-.234)
  for(const z of [-1.55,1.265]){
   const x=s*(z>0?2.826:3.022)
   b.cyl(x,.24,z,.848,.54,iron,18,.929)
   b.cyl(x,.511,z,.856,.051,tar,18)
   b.cyl(x,-.063,z,.727,.118,lit,14,.676)
   arch(b,x,.477,z,.878,.088,armor,16)
   for(let j=0;j<8;j++){
    const a=TAU*j/8
    b.box(x+.912*sin(a),.25,z+.912*cos(a),.185,.41,.122,j%2?red:armor,a)
    b.box(x+.912*sin(a),.483,z+.912*cos(a),.107,.046,.128,j===0||j===4?warm:lit,a)
   }
   b.cyl(x,-.116,z,.469,.097,iron,14,.536)
   b.cyl(x,-.176,z,.271,.054,tar,10)
   b.cyl(x,-.213,z,.149,.032,lit,10)
   const fan=part('spin',x,.559,z,s*Math.sign(z))
   for(let j=0;j<9;j++){
    const a=TAU*j/9
    fan.box(.452*cos(a),0,-.452*sin(a),.652,.041,.117,armor,a+.29)
    fan.box(.706*cos(a),.015,-.706*sin(a),.076,.054,.115,trim,a+.29)
   }
   fan.cyl(0,.051,0,.208,.155,red,10,.115)
   fan.cyl(0,.131,0,.107,.035,lit,10)
  }
  for(const x of [.482,1.049])drum(b,s*x,-.228,-2.738,.297,red,lit)
  b.plate(s*1.598,1.082,-2.63,.24,.077,.69,red,.05,.79,.023,-s*.13)
  b.box(s*1.677,1.156,-2.623,.073,.088,.097,s>0?cold:[3,.115,.041])
  b.rod([s*1.24,-.12,-2.22],[s*1.71,1.084,-2.685],.184,armor,5,.078)
 }
}
function queen(b,part,{red,armor,lit}){
 // Armoured abdomen, loosely suspended talons and two pairs of veined wings.
 const amber=0xe6bc69
 for(let j=0;j<7;j++){
  const z=1.387-j*.596,h=.31+.55*sin(.41+j*.432)
  b.cyl(0,-.074*j,z,h,.821,j%2?armor:0x394223,11,h*.826,2)
  b.cyl(0,.077-.074*j,z+.12,h*.935,.166,j%2?red:lit,11,h*.93,2)
  for(const s of side){
   b.rod([s*h*.75,.11-.074*j,z],[s*h*1.14,.28,z-.66],.143,armor,5,.018)
   b.rod([s*.31,-.23-.08*j,z],[s*.73,-1.1-.12*sin(j),z-.24],.108,tar,5,.062)
   b.rod([s*.73,-1.1-.12*sin(j),z-.24],[s*.46,-1.37,z+.21],.081,amber,5,.014)
  }
 }
 b.plate(0,.13,1.364,1.363,1.074,1.372,armor,.285,.616)
 for(const s of side){
  b.cyl(s*.32,.16,2.027,.179,.275,lit,8,.112,2)
  b.rod([s*.37,-.128,1.76],[s*.794,-.262,2.31],.175,red,6,.092)
  b.rod([s*.794,-.262,2.31],[s*.233,-.355,2.712],.103,amber,6,.012)
  b.rod([s*.287,.56,1.715],[s*.643,1.05,2.22],.047,tar,5,.017)
  for(let i=0;i<2;i++){
   const k=i?.73:1
   const wing=part(i?'hinder':'membrane',s*.534,.28,.66-i*1.39,s)
   loft(wing,s,[[0,0,0,.47,.091],[1*k,.179,-.242,.868*k,.132],[2.25*k,.37,-.602,.79*k,.087],[3.423*k,.12,-.665,.116,.044]],i?0x717f3f:0x9ebd58)
   wing.rod([0,.076,.375],[s*2.35*k,.411,.163],.081,red,5,.042)
   wing.rod([s*2.35*k,.411,.163],[s*3.47*k,.12,-.49],.05,armor,5,.008)
   for(let j=0;j<7;j++){
    const u=j*.315+.062
    wing.rod([s*u*k,.144+u*.121,.36-.08*u],[s*(u+.74)*k,.121+u*.139,-.78-.231*u],.024,j%3?armor:lit,4,.012)
   }
  }
 }
}
function titan(b,part,{red,armor,lit,trim}){
 b.skin(1).plate(0,2.14,0,3.994,1.27,5.84,iron,.76,.841,.14)
 b.plate(0,2.77,.061,3.56,.663,4.91,red,.46,.91,.085)
 b.plate(0,3.384,-.31,2.926,.801,3.412,armor,.47,.84,.098).skin(0)
 b.cyl(0,4.022,-.47,1.28,.63,bronze,14,.976)
 b.cyl(0,4.438,-.47,1.06,.228,glass,14,1.094)
 b.cyl(0,4.74,-.47,1.091,.414,red,14,.742)
 b.cyl(0,5.022,-.47,.581,.253,iron,14,.287)
 beacon(b,0,5.16,-.47,1.119,warm)
 b.plate(0,2.868,2.211,1.882,1.03,1.513,iron,.25,.78)
 for(let i=-4;i<=4;i++)b.box(i*.16,2.933,2.924,.088,.63,.184,i%2?lit:warm)
 for(let j=0;j<18;j++){
  const a=TAU*j/18
  b.box(1.075*sin(a),4.452,-.47+1.075*cos(a),.234,.101,.091,warm,a)
 }
 for(const s of side){
  for(let j=0;j<3;j++){
   const z=j*1.77-1.77
   b.cyl(s*1.971,2.238,z,.58,.68,iron,10,.55,0)
   b.cyl(s*2.33,2.238,z,.443,.068,bronze,10,undefined,0)
   b.plate(s*1.632,2.891,z,.74,.516,1.108,red,.151,.65)
  }
  for(const z of [-1.69,-.94]){
   b.cyl(s*1.294,4.068,z,.335,1.841,iron,10,.236)
   for(let i=0;i<3;i++)b.cyl(s*1.294,4.286+i*.328,z,.31,.117,bronze,10)
   b.cyl(s*1.294,5.019,z,.196,.073,lit,10)
  }
  deckLights(b,s*1.42,3.42,.09,7,.256,.14,warm)
 }
}
function eclipse(b,part,{red,armor,lit,trim}){
 b.cyl(0,0,0,1.147,1.56,glass,8,.897,2)
 b.cyl(0,0,.623,.927,.46,red,8,.74,2)
 b.cyl(0,0,.956,.674,.546,lit,8,.157,2)
 b.cyl(0,0,-.71,.732,.71,lit,8,.92,2)
 for(let layer=0;layer<2;layer++){
  const ring=part('halo',0,0,.11-layer*.38,layer?-1:1)
  const r=layer?2.595:1.55,n=layer?12:8
  arch(ring,0,0,0,r,.097,trim,n*2,2)
  for(let j=0;j<n;j++){
   const a=j*TAU/n,x=cos(a),y=sin(a)
   ring.rod([x*(r-.288),y*(r-.288),-.31],[x*(r+.396),y*(r+.396),.219],.27,armor,5,.149)
   ring.cyl(x*r,y*r,0,.196,.934,red,6,.168,2)
   ring.cyl(x*r,y*r,.562,.171,.352,lit,5,.018,2)
   ring.rod([x*r,y*r,-.471],[x*(r+.326),y*(r+.326),-.96],.091,iron,5,.012)
  }
 }
 for(const s of side)b.rod([s*.8,0,0],[s*1.58,0,-.035],.157,armor,6,.12)
}
function manta(b,part,{red,armor,lit,trim}){
 b.skin(1).plate(0,-.016,.138,1.689,1.022,4.134,armor,.617,.77,.076)
 b.skin(0).plate(0,.37,.474,1.283,.394,2.733,red,.395,.712)
 b.plate(0,.548,.878,.876,.287,1.263,glass,.243,.57)
 b.rod([0,0,-1.49],[0,.124,-3.86],.249,iron,8,.043)
 for(const s of side){
  const fin=part('fin',s*.666,.023,.34,s)
  loft(fin,s,[[0,0,0,1.67,.42],[.94,.152,.117,1.472,.269],[2.29,.336,-.127,.918,.15],[3.329,.139,-.72,.451,.104],[4.252,-.117,-1.52,.092,.03]],armor)
  loft(fin,s,[[.146,.338,.138,.839,.098],[1.035,.371,.12,.781,.106],[2.19,.47,-.296,.503,.048],[3.63,.092,-.986,.092,.022]],red)
  for(let i=0;i<6;i++){
   const x=.22+.338*i,h=.28+.101*i,z=1.263-i*.108
   fin.rod([s*x,h,z],[s*(x+.48),h+.06,z-1.562],.04,i%2?trim:iron,5,.016)
   fin.rod([s*x,-.29+.067*i,z],[s*(x+.58),-.293+.076*i,z-1.739],.055,i%2?red:lit,5,.031)
  }
  fin.rod([s*2.1,.37,.789],[s*3.327,.132,-.311],.041,lit,5,.016)
  b.rod([s*.39,.018,1.358],[s*1.147,.134,2.625],.153,red,6,.036)
  b.box(s*.389,.132,1.954,.38,.108,.174,lit)
  drum(b,s*.476,-.092,-1.614,.343,red,lit)
 }
}
export function colossus(k,b,part,colors){
 const build=[bastion,carrier,queen,titan,eclipse,manta][k-18]
 if(!build)throw new Error('Unknown enemy model')
 build(b,part,colors)
}
