"""Original score for Iron Bastion. Run from the project root.
python3 score/render.py /path/to/cache --download
Uses the CC0 sounds in samples.json. The distributed game needs no Python or sample downloads.
"""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io.wavfile import read,write
import subprocess,sys,json,hashlib
from functools import lru_cache

here=Path(__file__).resolve().parent
cache=Path(sys.argv[1]) if len(sys.argv)>1 else Path('orchestra')
cache.mkdir(parents=True,exist_ok=True)
manifest=json.loads((here/'samples.json').read_text())
def verify(k):
 path,digest=manifest[k]; f=cache/(k+'.wav')
 def valid():
  if not f.exists():return False
  data=f.read_bytes()
  return hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==digest
 if valid(): return
 if '--download' in sys.argv:
  import urllib.request,urllib.parse
  src='https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/'
  data=urllib.request.urlopen(src+urllib.parse.quote(path),timeout=45).read()
  f.write_bytes(data)
 if not valid():raise ValueError('Missing or invalid CC0 sample '+k)
for k in manifest:verify(k)
F=44100
rng=np.random.default_rng(746392)
beat=.5
names=('Procession','Citadel','Drums')
lengths=(128,128,32)
buffers=[np.zeros((2,sec*F),np.float32) for sec in lengths]
tuning={k:float(k.split('-')[1])-(12 if k.startswith('hp-') else 0) for k in manifest if '-' in k}
def filt(y,hz,kind='highpass',order=2):
 return signal.sosfilt(signal.butter(order,hz,kind,fs=F,output='sos'),y).astype('f')
@lru_cache(None)
def load(k):
 rate,w=read(cache/(k+'.wav'))
 w=w.astype(np.float32)
 if w.ndim==1:w=np.tile(w[:,None],(1,2))
 if rate!=F:w=signal.resample_poly(w,F,rate,axis=0)
 w=filt(w[:F*8].T,29)
 pk=np.max(abs(w))
 if k!='cr':w=w[:,max(0,np.argmax(abs(w).max(0)>.034*pk)-260):]
 # Calibrate with the loud part of the recording rather than the length of its tail.
 m=w.shape[1]//2205
 rms=(w[:,:m*2205].reshape(2,m,2205)**2).mean((0,2))**.5
 return w/max(np.percentile(rms,88),max(rms)*.74,pk*.145)
def render(st,t,v,pan,src):
 p=round(t*F)%buffers[st].shape[1]
 dry=src*np.array([[np.sqrt(1-pan)],[np.sqrt(1+pan)]],np.float32)*v
 n=min(dry.shape[1],buffers[st].shape[1]-p)
 buffers[st][:,p:p+n]+=dry[:,:n]
 if n<dry.shape[1]:buffers[st][:,:dry.shape[1]-n]+=dry[:,n:]
def scale(sample,dt,factor):
 n=min(int(dt*F),int((sample.shape[1]-1)/factor))
 pos=np.arange(n)*factor
 i=pos.astype('i'); frac=(pos-i).astype('f')
 return sample[:,i]*(1-frac)+sample[:,i+1]*frac
def shape(src,attack,tail):
 n=src.shape[1]
 a=min(round(attack*F),n);r=min(round(tail*F),n)
 if a:src[:,:a]*=np.sin(np.linspace(0,np.pi/2,a))**1.5
 if r:src[:,-r:]*=np.cos(np.linspace(0,np.pi/2,r))**1.7
 return src
poses={'cb':.36,'vc':.40,'va':.16,'vn':-.46,'hp':-.38,'ss':.39,'vs':.02,'vnsp':-.55,'bs':.39,'hn':-.30,'tb':.28,'tr':.02,'tu':.26}
@lru_cache(None)
def choose(inst,n,vel,r):
 return min((k for k in tuning if k.startswith(inst+'-')),key=lambda k:abs(n-tuning[k])+abs(int(k.split('-')[2])-vel)*1.1+(int(k[-1])!=r)*.35)
def note(st,inst,t,n,d,v,vel=2,pan=None,spread=0,detune=0):
 t*=beat;d*=beat
 vel=int(vel)
 k=choose(inst,n,vel,rng.integers(1,3))
 short=inst in ['ss','vs','vnsp','bs']
 if pan==None:pan=poses[inst]
 rate=2**((n+detune+rng.uniform(-.027,.027)-tuning[k])/12)
 env={'cb':(.13,.25),'vc':(.105,.22),'va':(.15,.256),'vn':(.118,.26),'hn':(.064,.156),'tb':(.04,.152),'tr':(.052,.15),'tu':(.049,.207),'hp':(.003,.39)}
 a,r=env.get(inst,(.004,.105))
 a=min(a,d*.25)
 y=scale(load(k),d+r*.79,rate)
 if not short and inst!='hp':
  # Bow swell and the front edge of the horns.
  u=np.linspace(0,1,y.shape[1])
  y*=.82+.235*np.sin(np.pi*u)+.2*np.exp(-u*12)
 shape(y,a,r)
 render(st,t-a*.50+rng.uniform(-.011,.011)+spread,v*rng.uniform(.91,1.08),pan+rng.uniform(-.048,.048),y)
def drum(st,k,t,v,pan=0,pitch=1,d=3):
 y=scale(load(k),d,pitch*rng.uniform(.98,1.02))
 render(st,t*beat+rng.uniform(-.008,.008),v,pan,shape(y,.0008,min(d/3,.38)))
def timp(st,t,n,v):
 key,f=min([('t1',180.5),('t2',211.5),('t3',247.5),('t4',282.5)],key=lambda p:abs(p[1]-440*2**((n-69)/12)))
 drum(st,key,t,v,.15,440*2**((n-69)/12)/f,1.75)
def swell(st,t,amount):
 drum(st,'cr',t-5.8,amount,-.3,1.22,4.32)
 drum(st,'cym',t,amount*.87,.28,.84,4.05)
def bass(st,t,n,d,v):
 u=np.arange(round((d*beat+.25)*F))/F
 f=440*2**((n-69)/12)
 y=np.sin(2*np.pi*f*u)+.26*np.sin(4*np.pi*f*u)+.12*np.sin(6*np.pi*f*u)
 render(st,t*beat-.014,v,0,shape(np.tile(y.astype('f'),(2,1)),.085,.28))
def voices(st,t,n,d,v,side):
 # A bank of small detuned voices, filtered by vowel formants.
 u=np.arange(round((d*beat+.56)*F))/F;out=[]
 for j in range(2):
  y=np.zeros_like(u)
  for m in range(4):
   f=440*2**((n-69+rng.uniform(-.094,.094))/12)
   phase=2*np.pi*f*u+.45*np.sin(2*np.pi*u*rng.uniform(4.5,5.6)+m)+rng.random()*6.28
   for h in range(1,1+int(3800/f)):
    amp=.92*np.exp(-((h*f-740)/190)**2)+.4*np.exp(-((h*f-1200)/235)**2)+.21*np.exp(-((h*f-2600)/380)**2)+.85/h
    y+=np.sin(h*phase)*(amp/h**.75)
  out.append(y)
 y=np.array(out,np.float32)
 render(st,t*beat-.16,v/np.mean(y*y)**.5,side,shape(y,.55,.69))
# 64 measures in D minor. The rising fifth returns after the central interlude.
changes="""D D B C D B G A
D B F C G B S A
D F B C G B D A
B C D F G B C A
G D B F G D S A
D B F C G B S A
D B F C G B C A
B C D F G B S A""".split()
# Bass, open string voicings, inner and upper voices
chords={'D':[38,45,50,53,57,62,69],'B':[34,41,46,53,58,62,65],
 'C':[36,43,48,52,55,60,67],'F':[41,48,53,57,60,65,69],
 'G':[31,38,43,50,55,58,67],'S':[33,40,45,52,57,62,69],'A':[33,40,45,52,57,61,69]}
lines=[
 '50:3.5 57:.5','62:2 60:1 57:1','58:2.5 53:.5 55:1','55:3 0:1',
 '50:1.5 57:.5 62:2','65:2 62:1 58:1','55:1.5 58:.5 62:1 60:1','57:3 52:1',
 '50:1.5 57:.5 62:1.5 60:.5','58:2 53:1 58:1','60:1 65:2 64:.5 62:.5','60:3 55:1',
 '58:1.5 62:.5 67:1.5 65:.5','65:2 62:1 58:1','57:1 62:2 64:1','61:2.5 57:1 0:.5',
 '62:1 62:.5 64:.5 65:2','69:2 65:1 60:1','62:2.5 58:.5 62:1','67:2 64:1 60:1',
 '67:2.5 65:.5 62:1','65:1.5 62:.5 58:2','57:1 62:1 65:1 64:1','61:3.5 57:.5',
 '58:1.5 60:.5 62:2','64:1.5 65:.5 67:2','69:3 65:1','60:2.5 65:.5 69:1',
 '70:2.5 69:.5 67:1','65:2 62:1.5 58:.5','60:2 64:1 67:1','69:2 64:1 61:1',
 '55:2 58:1.5 57:.5','53:2 50:2','53:1.5 58:.5 62:2','60:3 57:1',
 '58:2 55:1 58:1','57:2.5 53:.5 50:1','52:1 57:1 62:2','61:2.5 57:1 0:.5',
 '50:1.5 57:.5 62:1.5 60:.5','58:2 53:1 58:1','60:1 65:2 64:.5 62:.5','60:3 55:1',
 '58:1.5 62:.5 67:1.5 65:.5','65:2 62:1 58:1','57:1 62:2 64:1','61:2.5 57:.5 57:1',
 '62:2.5 64:.5 65:1','70:1.5 69:.5 65:1 62:1','60:1.5 65:.5 69:2','67:3 64:.5 60:.5',
 '62:1.5 67:.5 70:1.5 69:.5','65:2 62:1 58:1','60:1.5 64:.5 67:1 72:1','69:3 61:1',
 '62:2 65:1 70:1','67:2 64:1 60:1','69:1.5 65:.5 62:2','60:3 57:1',
 '58:1.5 62:.5 67:2','65:2 62:1 58:1','57:2 62:1 64:1','61:2.5 57:.5 52:1']
for i,(c,line) in enumerate(zip(changes,lines,strict=True)):
 t=4*i;root,fifth,octave,inner,low,mid,high=tones=chords[c]
 part=i//8; pos=i%8
 hush=part==4; fan=part in [2,3,6,7]
 pulse=[.62,.84,1,.95,.32,.82,1,.98][part]
 if i==63:pulse=.46
 note(0,'cb',t,root,4,.45)
 bass(0,t,root-12 if root>=36 else root,3.98,.49)
 note(0,'vc',t,octave,4,.335)
 note(0,'va',t,inner,4,.276)
 note(0,'vn',t,low+12,4,.204 if not hush else .138)
 if part in (1,3,4,5,6,7):
  voices(0,t,mid,4,.15 if hush else .124,.13)
  voices(1,t,inner,4,.19,-.18)
 if part in (3,6,7):
  note(0,'vn',t,high+12,4,.186,2,-.18)
 if c=='S' or i%8==0:drum(0,'bell',t,.24,-.26,2**(((62 if c!='G' else 67)-72)/12),5)
 # Double the melody at the octave; the bright brass only blooms at full intensity.
 onset=t
 for phrase in line.split():
  n,d=phrase.split(':');n=int(n);d=float(d)
  if n:
   a=.83 if d<1 else 1
   if hush:
    note(0,'vc',onset,n,d,.598*a)
    note(0,'vn',onset,n+12,d,.253*a,2,-.29)
   else:
    note(0,'hn',onset,n,d,.68*a,3 if fan else 2,-.23,-.025)
    note(0,'hn',onset,n,d,.45*a,2,.19,.012,.068)
    note(0,'vn',onset,n+12,d,.357*a if part!=0 else .19*a)
    if n>=57 or i>=4:note(0,'tr',onset,n+(12 if n<57 else 0),d,.252*a,1,.10)
   note(1,'tr',onset,n+(12 if n<58 else 0),d,.428*a,3,-.08,-.013)
   note(1,'tb',onset,n-(12 if n>56 else 0),d,.45*a,3,.32,.01)
   if part in (2,3,6,7):note(1,'vn',onset,n+12,d,.31*a,2,.08,-.034,-.037)
  onset+=d
 assert onset==t+4
 # Fingered harp in the quiet sections, broken chords as the orchestra opens out.
 for j,k in enumerate([2,4,5,6,3,4,5,6]):
  if hush or part==0 or j<3:
   note(0,'hp',t+j*.5,tones[k]+(12 if j>3 else 0),2.88,.41 if hush else .19)
 if i%2==0 or fan:
  note(0,'tb',t,root+12 if root<36 else root,2.85,.31*pulse,2)
  note(0,'hn',t,inner,3.87,.203*pulse,2,.36,.065)
 if i<32 or i>=37:
  for j,k in enumerate([0,2,1,0,3,2,1,2]):
   note(0,'ss',t+j*.5,tones[k]+(12 if tones[k]<36 else 0),.39,[.76,.36,.43,.66,.48,.34,.64,.41][j]*pulse)
  for j in [0,1.5,3]:
   note(0,'bs',t+j,root,.49,.59*pulse)
 for j,k in enumerate(([2,4,5,4,6,5,4,3],[2,4,5,6,4,3,5,4])[i%2]):
  note(1,'vs',t+j*.5,tones[k]+(12 if tones[k]<48 else 0),.4,.51 if j%3==0 else .36)
  note(1,'vnsp',t+j*.5+.242,tones[k]+12,.27,.325 if j%2==0 else .22)
 for j,d in [(0,1.28),(1.5,.57),(3,.78)]:
  note(1,'tu',t+j,root,d,.55,3)
  note(1,'tb',t+j,octave,d,.46,3,-.07)
 if i%4==0:
  drum(0,'boom',t,1.32*pulse,-.09,.75,3.1)
  if not hush:drum(0,'gong',t,.355,.12,.76,5)
  drum(1,'metal',t,.247,.46,.39,1.93)
 if i in (0,8,16,24,40,48,56):swell(0,t,.56)
 if i in (4,12,20,28,32,36,44,52,60):swell(1,t,.56)
 if not hush:
  for j,v in [(0,.94),(1.5,.54),(3,.66)]:
   if not j or part!=0:timp(0,t+j,root+19,v*pulse*.83)
  if pos in (3,7):
   for j in range(5):timp(0,t+2.75+j*.25,fifth+12,.28+j*.081)
   drum(0,'roll',t+1.63,.244,-.34,.9,1.28)
 if i%8==7:print('Orchestrated bar',i+1,flush=True)
# Independent 16-bar percussion stem. Each phrase crosses the loop at the same tempo.
for i in range(16):
 t=i*4
 for j,v in [(0,1.42),(.76,.44),(1.5,.89),(2,.91),(3,1.12),(3.5,.55)]:
  if i%2==1 and j in [2,3.5]:continue
  drum(2,'boom' if j==0 else 'boomb',t+j,v,-.17 if j<2 else .21,.63 if j==0 else .85,1.91)
  drum(2,'rim',t+j,v*.61,.32,.42,1.03)
 for j,v in [(0,.42),(1,.83),(1.74,.34),(2.5,.4),(3,.83),(3.76,.31)]:
  drum(2,'snap' if j in (1,3) else 'snapb',t+j,v,-.29,.89,.73)
  drum(2,'rim',t+j+.053,v*.444,.45,.67,.64)
 for j in range(8):
  drum(2,'tam',t+.5*j,.163 if j%2 else .077,.49,.89,.65)
 if i%4==0:
  drum(2,'cym',t,.63,.24,.77,4.18)
  drum(2,'metal',t,.353,-.42,.51,2.27)
 if i%4==3:
  for j in range(7):
   drum(2,'snap' if j%2 else 'snapb',t+2.5+.206*j,.23+j*.067,(-1)**j*.32,.74+j*.028,.6)
def rms(y):return np.sqrt(np.mean(y**2))
def hall(x,side):
 u=np.arange(F*4)/F
 decay=np.exp(-u*2.18)*(1-np.exp(-u*28))
 ir=filt(rng.normal(size=len(u))*decay,180)
 ir=filt(ir,5100,'lowpass')
 ir[:int(F*.031)]=0
 ir/=np.linalg.norm(ir)
 for n,g in [(.041,.37),(.079,-.34),(.115,.23),(.173,.19),(.237,-.13)]:
  ir[round(F*n*(1+side*.071))]+=g
 a=signal.oaconvolve(x,ir)
 a[:len(ir)-1]+=a[len(x):]
 return a[:len(x)]
def report(x,tag):
 print(tag,'rms',round(20*np.log10(rms(x)),2),'peak',round(20*np.log10(abs(x).max()),2),'corr',round(np.corrcoef(x)[0,1],2),flush=True)
def mix(y,st):
 # Circular tails and gentle slow gain riding, with one gain envelope for both channels.
 y=filt(y,31)
 for c in (0,1):
  wet=hall(y[c]*.76+y[1-c]*.24,2*c-1)
  y[c]+=wet*(.311 if st!=2 else .254)
 y=filt(y,16500,'lowpass')
 target=(.146,.092,.116)[st]
 avg=np.sqrt((y.T.reshape(-1,4410,2)**2).mean((1,2)))
 gain=target/np.maximum(np.convolve(np.pad(avg,12,mode='wrap'),np.hanning(25)/12,'valid'),.49*rms(y))**.37/rms(y)**.63
 y*=np.interp(np.arange(y.shape[1])/4410-.5,np.arange(len(gain)),gain,period=len(gain)).astype('f')
 if st==0:
  contours=[.94,.88,.95,1.02,1.02,1.11,1.04,1.07,.67,.68,.85,.98,1.04,1.11,1.08,1.09,.94]
  y*=np.interp(np.arange(y.shape[1])/F,np.arange(17)*8,contours).astype('f')
 y=.92*np.tanh(y/.92)
 report(y,names[st])
 return y
def encode(path,x,rate):
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ac','2','-ar',str(F),'-i','pipe:0','-codec:a','libmp3lame','-b:a',str(rate)+'k',str(path)],input=x.T.astype('<f4').tobytes(),check=True)
for i,n in enumerate(names):
 buffers[i]=mix(buffers[i],i)
 encode(here.parent/'public'/(n+'.mp3'),buffers[i],(160,128,128)[i])
# Standalone listening cut with a separate final cadence.
u=np.arange(128*F)/F
amount=np.interp(u,np.arange(17)*8,[.12,.34,.58,.68,.85,.82,1.,.84,.077,.15,.57,.8,.93,.95,1.,.92,.28]).astype('f')
master=buffers[0]+amount*buffers[1]+np.tile(buffers[2],4)*amount*.92
chord=master[:,:int(F*1.83)].copy()
fade=np.minimum(1,np.arange(F*3)[::-1]/(F*3))
coda=np.zeros((2,3*F),np.float32)
for c in [0,1]:
 tail=signal.oaconvolve(chord[c,:F],filt(rng.normal(size=F*5)*np.exp(-np.arange(F*5)*1.6/F),120))
 tail=tail/rms(tail[:F])*rms(chord[c])*.95
 coda[c]=np.pad(chord[c],(0,F*3-chord.shape[1]))*np.clip((fade-.41)*4,0,1)+tail[:F*3]*np.clip((1-fade)*3,0,1)
master=np.concatenate((master,coda*fade),axis=1).astype('f')
master=.94*np.tanh(master*1.02)
master[:,:1024]*=np.linspace(0,1,1024)
report(master,'concert')
write(cache.parent/'Concert.wav',F,master.T)
encode(here.parent/'public'/'Steel-March.mp3',master,224)
