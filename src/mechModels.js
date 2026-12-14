import {TAU,cos,sin} from './mesh.js'
import {rigs} from './mechs.js'
const sides=[-1,1],tar=0x1d2126,steel=0x4a5155,bronze=0xad743c,glass=0x243b4c,warm=[4.3,1.58,.27]

// All legs of the same model use the same three geometries. Hinges are
// transverse to the bend plane. Soles have a separate, terrain-aligned frame.
export function buildLimbs(k,part,{red,armor,lit,trim}){
 const w=rigs[k].width,shin=part('lower',0,0,0),thigh=part('upper',0,0,0),foot=part('pad',0,0,0)
 const r=w*.32
 for(const [link,j] of [[thigh,0],[shin,1]]){
  link.cyl(0,.5,0,r*.66,.93,tar,8,r*.61)
  link.skin(1).plate(0,.42,r*.19,w*.62,.64,w*.54,j?red:armor,.105*w,j?1.06:.83,.032).skin(0)
  link.box(0,.52,r,w*.37,.12,.038,trim)
  link.box(0,.34,r,w*.33,.054,.041,tar)
  for(const s of sides){
   const x=s*w*.257
   link.cyl(x,.44,-r*.64,.075*w,.54,tar,6)
   link.cyl(x,.72,-r*.64,.054*w,.37,trim,6)
   link.cyl(x,.61,-r*.64,.088*w,.094,bronze,6)
   link.cyl(s*.36*w,.072,0,r*.74,.067*w,armor,9,r*.74,0)
   link.cyl(s*.395*w,.072,0,r*.48,.023*w,tar,9,r*.48,0)
   link.cyl(s*.41*w,.072,0,r*.29,.031*w,lit,7,r*.29,0)
  }
  link.cyl(0,.068,0,r,.68*w,steel,10,r,0)
 }
 shin.plate(0,.88,.015,w*.69,.187,w*.7,steel,.14*w,.86,.021)
 foot.plate(0,.092*w,0,w,.184*w,1.22*w,tar,.18*w,.93,.018)
 foot.plate(0,.223*w,0,.91*w,.143*w,1.12*w,armor,.17*w,.76,.019)
 foot.cyl(0,.304*w,0,.275*w,.167*w,steel,9)
 for(const s of sides){
  foot.box(s*.25*w,.107*w,.49*w,.31*w,.179*w,.39*w,steel)
  foot.box(s*.443*w,.191*w,0,.038*w,.052*w,.59*w,warm)
 }
}
function scout(b,part,{red,armor,trim,lit}){
 b.skin(1).plate(0,1.64,0,1.02,.377,.84,steel,.13,.86)
 b.cyl(0,1.892,0,.301,.37,tar,9)
 b.skin(4).plate(0,2.185,0,1.1,.64,1.189,red,.19,.68,.054,0,-.153).skin(0)
 b.plate(0,2.322,.411,.683,.37,.528,glass,.11,.73,.027,0,-.14)
 b.box(0,2.297,.641,.477,.061,.061,lit)
 b.plate(0,2.557,-.16,.52,.094,.69,armor,.082,.93)
 b.plate(0,2.114,-.71,.56,.58,.464,tar,.067,.83)
 for(const s of sides){
  b.cyl(s*.412,1.66,0,.221,.309,armor,9,.188,0)
  b.cyl(s*.58,1.66,0,.157,.045,red,9,.176,0)
  b.plate(s*.693,2.265,-.082,.447,.443,.885,armor,.102,.88)
  b.box(s*.694,2.35,.355,.281,.079,.038,trim)
  b.box(s*.891,2.278,-.121,.045,.214,.532,tar)
  for(let i=0;i<5;i++)b.box(s*.918,2.269,-.315+i*.097,.024,.126,.041,i===4?lit:steel)
  b.box(s*.72,2.487,-.136,.119,.024,.495,red)
  for(const z of [-.408,.24])b.cyl(s*.691,2.49,z,.037,.04,trim,6)
  b.cyl(s*.725,2.079,.311,.154,1.09,tar,8,.117,2)
  b.cyl(s*.725,2.079,.758,.126,.23,red,8,.124,2)
  b.cyl(s*.725,2.079,.877,.071,.016,lit,8,.071,2)
  b.rod([s*.397,2.33,-.461],[s*.616,2.918,-.726],.038,steel,6,.018)
  for(let i=0;i<4;i++)b.box(s*.156,2.003+i*.093,-.918,.187,.041,.087,i?steel:warm)
 }
}
function ram(b,part,{red,armor,trim,lit}){
 b.skin(1).plate(0,1.68,0,1.85,.67,3.21,steel,.38,.84)
 b.skin(4).plate(0,2.057,.05,1.77,.44,2.83,red,.31,.79).skin(0)
 b.plate(0,1.94,1.53,1.11,.64,.65,armor,.11,.75,.054,0,-.25)
 for(let i=-2;i<=2;i++)b.box(i*.143,1.941,1.745,.089,.155,.063,lit)
 for(const s of sides){
  for(const z of [-1.03,1.03]){
   b.cyl(s*.93,1.65,z,.343,.524,tar,9,.339,0)
   b.cyl(s*1.214,1.65,z,.23,.082,bronze,8,.214,0)
   b.plate(s*.928,2.023,z,.558,.47,.86,red,.132,.88)
   b.box(s*1.164,2.053,z,.074,.085,.625,trim)
  }
  const pa=part('gimbal',s*.622,2.36,.1,s)
  pa.skin(1).plate(0,0,-.21,.66,.68,1.65,armor,.135,.84).skin(0)
  for(const x of sides){
   pa.box(x*.316,0,-.334,.031,.287,.884,tar)
   for(let j=0;j<7;j++)pa.box(x*.336,0,-.695+j*.118,.021,.229,.064,j%3?steel:bronze)
  }
  pa.plate(0,.331,-.392,.38,.081,.873,red,.062,.784)
  pa.cyl(0,0,.914,.21,1.21,tar,10,.151,2)
  for(const z of [.74,1.23,1.488])pa.cyl(0,0,z,.21,.122,bronze,10,.202,2)
  pa.cyl(0,0,1.562,.136,.045,lit,9,.136,2)
  b.cyl(s*.452,2.504,-1.23,.174,.992,steel,8,.132)
  for(let i=0;i<3;i++)b.cyl(s*.452,2.65+i*.145,-1.23,.191,.063,i?bronze:tar,9)
  b.box(s*.964,1.84,0,.174,.36,1.069,tar)
  for(let i=0;i<5;i++)b.box(s*1.053,1.84,i*.177-.36,.032,.257,.081,i===2?warm:bronze)
 }
 b.plate(0,2.525,-.51,.49,.59,1.083,red,.09,.9)
 b.box(0,2.68,.005,.35,.09,.117,lit)
}
function star(b,part,{red,armor,trim,lit}){
 b.skin(1).plate(0,2.09,0,2.72,.829,5.51,steel,.63,.95,.095)
 b.skin(4).plate(0,2.55,0,2.52,.62,5.01,red,.52,.76,.083).skin(0)
 for(const s of sides)for(const z of rigs[26].rows){
  b.cyl(s*1.342,2.07,z,.406,.63,tar,10,.349,0)
  b.cyl(s*1.66,2.07,z,.293,.074,armor,10,.244,0)
  b.plate(s*1.175,2.55,z,.777,.673,1.28,armor,.211,.58)
  b.box(s*1.516,2.499,z,.093,.076,.761,lit)
  for(const i of [-1,0,1])b.box(s*1.149,2.876,z+i*.157,.328,.049,.093,tar)
  b.cyl(s*1.711,2.07,z,.128,.077,lit,8,.137,0)
  b.rod([s*.884,2.6,z],[s*1.59,3.46-.092*Math.abs(z),z-.36],.201,red,5,.048)
 }
 b.cyl(0,2.885,0,1.23,.578,tar,12,1.033)
 b.cyl(0,3.162,0,.847,.371,armor,12,.76)
 b.cyl(0,3.61,0,.431,1.3,lit,6,.182)
 b.cyl(0,4.087,0,.244,.572,trim,6,.026)
 for(const s of sides){
  const ring=part('spin',0,3.56+s*.22,0,s)
  for(let i=0;i<12;i++){
   const a=TAU*i/12
   ring.box(1.14*sin(a),0,1.14*cos(a),.556,.138,.145,i%2?red:trim,a)
   ring.box(1.24*sin(a),0,1.24*cos(a),.367,.069,.077,lit,a)
  }
  b.plate(0,2.652,s*2.114,1.34,.83,.793,armor,.133,.73)
  b.box(0,2.64,s*2.493,.71,.144,.123,lit)
 }
}
export function buildMech(k,...args){
 return ({24:scout,25:ram,26:star})[k](...args)
}
