"""Rebuild the original sound bank with numpy, scipy and ffmpeg. Optional for web builds."""
import json, subprocess
from pathlib import Path
import numpy as np
from scipy import signal
rng=np.random.default_rng(81531)
F=44100
clips={}
def clock(d):return np.arange(round(d*F))/F
def unit(y):return y/np.sqrt(np.mean(y*y)+1e-12)
def wave(t,f):
 return np.sin(2*np.pi*np.cumsum(f+0*t)/F)
def grit(t,lo,hi):
 sos=signal.butter(2,[lo,hi],'bandpass',fs=F,output='sos')
 return unit(signal.sosfilt(sos,rng.normal(size=len(t))))
def env(t,attack,decay):
 return (1-np.exp(-t/attack))*np.exp(-t/decay)
def put(buf,x,sec,gain=1):
 a=round(sec*F);n=min(len(buf)-a,len(x))
 if n>0:buf[a:a+n]+=x[:n]*gain
def room(y,kind=.26):
 t=clock(1.47)
 h=unit(grit(t,88,1460)*env(t,.034,.315)+.58*grit(t,360,7600)*env(t,.018,.116))
 h[:1200]=0
 for a,v in [(.041,1.),(.072,.78),(.127,.63),(.182,-.46),(.241,.37),(.31,-.27)]:
  h[round(a*F)]+=v*223
 h=h/np.linalg.norm(h)
 return y+kind*signal.fftconvolve(y,h)[:len(y)]
def save(name,y,reverb=.0,sat=1.4,loop=False):
 if reverb:y=room(y,reverb)
 y=signal.sosfilt(signal.butter(2,29,'highpass',fs=F,output='sos'),y)
 if loop:
  n=round(.3*F);a=np.linspace(0,1,n)
  y[-n:]=y[-n:]*np.sqrt(1-a)+y[:n]*np.sqrt(a)
  y=y[n:]
 else:
  y[:35]*=np.linspace(0,1,35)
  n=min(len(y)//5,5900);y[-n:]*=np.linspace(1,0,n)**1.5
 y=np.tanh(sat*y/np.max(abs(y)))
 clips[name]=.91*y/max(abs(y))
def toll(d,f):
 t=clock(d);out=t*0
 for j,ratio in enumerate([1,1.489,2.411,2.938,3.951,5.23,7.244,8.527]):
  out+=wave(t,f*ratio*rng.uniform(.984,1.016))*env(t,.0009,d/(4+.81*j))/(1+j*.31)
 return out
def iron(d,f):
 t=clock(d)
 return (grit(t,1800,10220)*.69*env(t,.0004,.007)+grit(t,193,1071)*env(t,.0012,.024)
       +.55*toll(d,f)+.58*wave(t,121+90*np.exp(-t*82))*env(t,.002,.06))
def thud(d,f):
 t=clock(d)
 return (wave(t,f*(.91+.28*np.exp(-t*9)+2.35*np.exp(-t*59)))*env(t,.006,d*.195)
 +.86*grit(t,f*.74,f*2.7)*env(t,.018,d*.242)+grit(t,120,565)*env(t,.002,.072))
def blast(d,f,snap,metal):
 t=clock(d)
 y=1.6*thud(d,f)
 y+=grit(t,535,9400)*env(t,.00063,.023)*snap+grit(t,158,2741)*env(t,.00094,.065)*1.51
 y+=grit(t,167,680)*env(t,.028,d*.164)*.78
 for at in [.024,.052,.086,.173,.276,.428]:
  if at>d*.57:break
  put(y,thud(.42,f*rng.uniform(1,1.44)),at,.59/(1+at*3))
  put(y,grit(t,110,1103)*env(t,.0015,.08),at,.83/(1+at*11))
 if metal:put(y,iron(.55,metal),.017,1.02)
 return y
for name,len_,f,snap,metal,rv in [('broadside',2.91,43,1.55,189,.33),('secondary',1.33,71,1.29,246,.23),
 ('heavy',1.51,84,1.95,391,.29),('burst',1.64,68,.93,0,.4),('break',2.21,55,.62,132,.34),
 ('hit',.91,108,1.32,376,.18),('boom',1.71,59,.71,0,.38),('crack',.568,117,1.82,538,.15)]:
 y=blast(len_,f,snap,metal)
 if name=='broadside':
  put(y,blast(1.76,38,.51,0),.34,.42);put(y,iron(1.25,143),.687,1.44)
 if name in ['break','burst','hit']:
  for j in range(8):put(y,iron(.36,rng.uniform(380,1400)),rng.uniform(.087,len_*.57),rng.uniform(.09,.31))
 save(name,y,rv,1.87)
# Mechanically uneven clusters with independent motor, pulse and bolt layers.
for name,d,period,bass in [('rotary',.41,.054,167),('rapid',.48,.088,141),('chain',.654,.032,117)]:
 t=clock(d);y=0*t
 y+=wave(t,58.+92*np.exp(-t*5))*.45*env(t,.035,.288)
 y+=grit(t,310,837)*.43*env(t,.024,.195)
 for i,a in enumerate(np.arange(.002,d-.132,period)):
  u=clock(.13)
  pulse=grit(u,526,4502)*env(u,.00054,.009)+.89*grit(u,94,966)*env(u,.0009,.025)
  pulse+=wave(u,bass+347*np.exp(-u*121))*env(u,.0012,.03)
  put(y,pulse,a+rng.uniform(-.001,.001),rng.uniform(.72,1.35))
  put(y,iron(.143,bass*3.1),a+.017,.27 if i%3 else .59)
 save(name,y,.113,1.49)
for name,d,r in [('launch',1.85,1.),('comet',1.556,1.52),('pass',2.57,.61)]:
 t=clock(d)
 k=1/(1+np.exp((t-.36*d)*15))
 e=np.exp(-((t-.35*d)/(.195*d))**2) if name=='pass' else env(t,.083,.392)
 base=r*(201+186*k)
 y=e*(grit(t,126,1260)+.57*grit(t,933,7714)+.48*wave(t,base)+.22*wave(t,base*2.1)+.27*wave(t,base*.519))
 if name!='pass':
  y+=.49*blast(d,61,.38,0)
  put(y,iron(.42,289),.029,.56)
  y+=.38*grit(t,725,7000)*env(t,.192,.33)+.22*wave(t,146+368*t)*env(t,.21,.39)
 save(name,y,.21,1.49)
# Multi-stage hydraulic ratchet, steel latch and load transfer.
for name,d,f in [('clamp',1.16,256),('drop',2.08,101),('jack',1.47,131),('step',.97,174),('tap',.23,571)]:
 t=clock(d);y=iron(d,f)
 if name!='tap':
  put(y,thud(d,f*.19+27),.027,1.12)
  put(y,iron(d*.53,f*1.41),.091,.63)
  put(y,iron(.41,471),.138,.29)
  y+=.25*grit(t,317,2642)*env(t,.008,.153)
 if name=='drop':
  put(y,thud(1.92,36),.065,1.86)
  for a in [.103,.157,.302,.385]:put(y,iron(.784,112),a,.67/(1+3*a))
 save(name,y,.27 if name!='tap' else .04,1.52)
for name,d,s in [('servo',1.36,1),('piston',1.72,-1),('vent',.935,1)]:
 t=clock(d);v=t/d
 gate=np.sin(v*np.pi)**.86
 f=74+105*gate+39*s*v+1.6*np.sin(t*41)
 y=gate*(wave(t,f)*.32+.34*wave(t,2.056*f)+.19*wave(t,3.013*f)+.092*wave(t,5.22*f)+.69*grit(t,64,471))
 y+=(.88*grit(t,2193,9141)+.5*grit(t,422,1467))*env(t,.051,.21)
 if name=='vent':y*=env(t,.003,.164)
 else:
  for a in np.arange(0,d-.1,.073):put(y,iron(.162,215),a,.24)
  put(y,iron(.83,189),d*.68,.82)
 save(name,y,.14,1.31)
for name,base,tones in [('upgrade',396,[1,1.5,2]),('wave',110,[1,1.5,2,2.5]),('ability',82,[1,1.5,2,3]),('online',220,[1,2,2.99])]:
 t=clock(1.51);y=0*t
 for i,j in enumerate(tones):
  f=base*j
  v=wave(t,f)+.57*wave(t,f*1.003)+.287*wave(t,f*2.001)+.197*wave(t,f*3.016)
  put(y,env(t,.012,.235)*v,.068*i,.72+.26*i)
 if name=='ability':put(y,thud(1.42,49),.36,1.72)
 save(name,y,.45)
for name,f in [('crawler',42),('wheel',57),('walker',37)]:
 t=clock(5.5);freq=f+.61*np.sin(t*2.6)+.19*np.sin(t*5.7)
 y=.92*wave(t,freq)+.53*wave(t,2.012*freq)+.288*wave(t,3.119*freq)+.162*wave(t,5.1*freq)
 y+=(.73*grit(t,53,237)+.156*grit(t,384,1724))*(.96+.185*wave(t,freq/4))
 if name=='crawler':
  for a in np.arange(.01,5.37,.136):put(y,iron(.49,166),a+rng.uniform(-.021,.021),1.157)
 if name=='walker':
  y+=.59*wave(t,125+26*np.sin(t*4.3))
 save(name,y,loop=True)
t=clock(7.84)
save('air',(grit(t,96,508)+.19*grit(t,963,4408)+.42*grit(t,425,1148))*(1+.19*wave(t,.313)+.32*wave(t,.21)),loop=True)
# The city has a different acoustic signature in each landscape.
for key,n in [('surf',8.62),('rain',7.9),('gale',7.1),('metro',6.9)]:
 t=clock(n)
 if key=='surf':
  v=(.52+.46*np.cos(t*1.57+.5*np.sin(t*.73)))**2
  y=(.67+v)*grit(t,47,380)+(.12+v*.49)*grit(t,510,7700)
 elif key=='rain':
  y=.39*grit(t,160,1190)+.29*grit(t,1380,8609)
  for a in rng.uniform(.002,n-.052,1800):
   u=clock(.047);f=rng.uniform(750,3780)
   put(y,(wave(u,f*(1+u*5))+.73*grit(u,990,8410))*env(u,.0005,.0067),a,rng.uniform(.1,.78))
 elif key=='gale':
  w=.41+.28*np.sin(t*1.73)+.16*np.sin(t*3.1)
  y=(.41+w)*grit(t,50,430)+w*.28*grit(t,860,2150)+w*w*.49*wave(t,285+31*w+6*np.sin(t*1.61))
 else:
  y=.71*grit(t,37,156)+.23*grit(t,128,1146)+.25*wave(t,63+1.1*np.sin(t*9))
  y+=.18*env(t,.51,2.4)*wave(t,149+9*np.sin(t*.72))
 save(key,y,loop=True)
t=clock(3.64)
y=blast(3.64,41,.053,0)+grit(t,39,243)*env(t,.069,.72)+.41*grit(t,166,928)*env(t,.103,.47)
for a in [.29,.53,.793,1.08]:
 put(y,thud(2.4,39+a*9),a,.67/(a+1))
save('horizon',y,.43,1.28)
t=clock(1.74);sweep=1/(1+np.exp((t-.53)*19))
y=(wave(t,498+490*sweep)*.25+grit(t,270,1730)+.38*grit(t,2074,7400))*np.exp(-((t-.52)/.207)**2)
save('whistle',y,.17)
t=clock(3.34)
y=0*t
for f in [36.71,54.86,73.41,110.53]:
 for j in range(1,13):
  y+=wave(t,(1+.039*np.exp(-t*5))*f*j)*env(t,.094+.007*j,1.31/(1+.162*j))/(1+j*.29)
put(y,thud(2.5,43),.178,2.67)
save('arrival',y,.43)
t=clock(3.17)
y=grit(t,78,349)*env(t,.13,.61)*.37
for j in [1,1.5,2,3]:
 y+=wave(t,146.83*j*(1-.32*np.maximum(0,t-.27)))*env(t,.021,.394)
put(y,iron(1.02,145),.47,.73)
save('offline',y,.29)
for name,d,notes in [('chime',1.64,[293.66,440,587.33]),('fault',1.28,[195.99,146.83,110]),('uplink',1.67,[440,587.33,880]),('mend',1.57,[220,329.63,440])]:
 t=clock(d);y=0*t
 for i,f in enumerate(notes):
  put(y,(wave(t,f)+.57*wave(t,f*1.997)+.14*wave(t,f*3.014))*env(t,.007,.176),i*.107,.94)
 if name=='fault':put(y,blast(1.07,91,.76,539),.0,.94)
 if name=='uplink':put(y,grit(t,940,3483)*env(t,.019,.082),.102,.25)
 save(name,y,.34)
t=clock(1.26)
v=np.sin(t*2.85)**2
y=(.23*grit(t,54,300)+.32*grit(t,302,1291)+.51*wave(t,120+244*v)+.19*wave(t,364+740*v))*env(t,.117,.41)
put(y,iron(.41,424),.031,.4)
save('liftoff',y,.09)
t=clock(1.42);y=0*t
for a in [.006,.238,.47,.86]:
 d=clock(.42)
 y0=(grit(d,1750,8400)*.64+grit(d,416,1283)+.33*wave(d,315+37*np.sin(174*d)))*env(d,.012,.077)
 put(y,y0,a,.7)
 for j in range(5):put(y,iron(.098,rng.uniform(980,2977)),a+rng.uniform(.012,.14),.21)
save('welder',y,.14)
t=clock(3.08)
y=thud(3.08,46)*1.5
put(y,thud(1.21,64),.25,.84)
save('pulse',y,.12)
# Contact foley. Keep transients separate from the longer blast beds.
t=clock(.246)
y=.91*iron(.246,957)+.84*grit(t,1170,9300)*env(t,.00044,.011)
y+=wave(t,1160+880*np.exp(-t*36))*env(t,.001,.038)*.42
put(y,iron(.17,754),.032,.32)
save('plink',y,.069,1.29)

t=clock(.922)
y=1.46*thud(.922,71)+1.08*iron(.922,207)
y+=grit(t,327,5480)*env(t,.00058,.037)
put(y,toll(.72,112),.012,.72)
put(y,iron(.39,448),.046,.6)
put(y,thud(.46,85),.081,.79)
save('dent',y,.15,1.85)

t=clock(1.87)
y=thud(1.87,60)*.94+grit(t,142,837)*env(t,.011,.44)*.42
for j in range(24):
 a=.006+.92*(j/24)**1.57
 put(y,iron(.55,rng.uniform(136,848)),a,.77*np.exp(-a*1.41))
for j in range(5):
 a=.12+j*.077
 d=clock(.63)
 note=wave(d,(147+j*24)*(1.36-.61*d+.046*np.sin(78*d)))
 put(y,(note+.29*grit(d,420,1370))*env(d,.022,.181),a,.53)
save('rupture',y,.237,1.75)

t=clock(.785)
y=1.42*wave(t,49+114*np.exp(-t*46))*env(t,.004,.138)
y+=.69*wave(t,107+189*np.exp(-t*59))*env(t,.0017,.064)
y+=grit(t,115,1270)*env(t,.002,.071)*.68
put(y,iron(.42,122),.094,.63)
put(y,thud(.44,62),.135,.66)
save('slam',y,.094,1.54)

t=clock(1.81)
y=thud(1.81,54)*.98+grit(t,200,1430)*env(t,.046,.33)
y+=grit(t,1900,7700)*env(t,.068,.36)*.6
for j in range(88):
 a=.06+rng.random()**1.4*1.4
 d=clock(.094)
 put(y,wave(d,rng.uniform(357,2870)*(1+6*d))*env(d,.0016,.014),a,.25)
save('wash',y,.21,1.54)

chunks=[];at=0;offset={}
for name,y in clips.items():
 chunks.append(y)
 offset[name]=[at,len(y)]
 chunks.append(np.zeros(3969))
 at+=len(y)+3969
data=(np.concatenate(chunks)*32760).astype('<i2').tobytes()
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ac','1','-ar',str(F),'-i','pipe:0','-codec:a','libmp3lame','-b:a','144k','public/Foundry.mp3'],input=data,check=True)
Path('src/cues.js').write_text('// Generated by design-sounds.py. Offsets and lengths in 44100 Hz samples.\nexport const cues='+json.dumps(offset,indent=1)+'\n')
print(len(clips),'original cues',round(at/F,2),'seconds')
