"""Place each voiceover line on its shot and duck the soundtrack under it.
Usage: python3 voice_mix.py bed.wav voice.wav out.wav   (both 48 kHz; voice mono)"""
import sys,wave,numpy as np
SR=48000
def rd(f):
    w=wave.open(f); return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32768
bed,v=rd(sys.argv[1]).copy(),rd(sys.argv[2])[:,0]; N=len(bed)
# start and end in the recording, start in the reel
CUES=[(0,2.786,.5),(3.483,8.661,4.55),(9.044,13.282,10.3),(13.978,17.217,15.85),(17.391,18.088,20.3),(18.135,19.017,21.5),(19.296,20.271,23.05),
(20.596,24.613,25.9),(24.996,27.98,31.95),(28.003,30.185,35.3),(30.51,32.496,40.5),(32.937,34.818,44.6),(35.201,38.405,47.0)]
def quiet(a,b):  # quietest instant between two words
    if b-a<.012: return (a+b)/2
    h=int(.004*SR); xs=range(int(a*SR),int(b*SR),48); return min(xs,key=lambda i:np.sum(v[max(0,i-h):i+h]**2))/SR
vo=np.zeros(N); talk=np.zeros(N); prev=0.
for k,(a,b,t) in enumerate(CUES):
    s=max(0,a-.12) if k==0 else quiet(CUES[k-1][1],a); s=max(s,a-.12)
    e=min(len(v)/SR,b+.18) if k==len(CUES)-1 else min(quiet(b,CUES[k+1][0]),b+.18)
    x=v[int(s*SR):int(e*SR)].copy(); f=int(.006*SR); x[:f]*=np.linspace(0,1,f); x[-f:]*=np.linspace(1,0,f)
    assert t-(a-s)>=prev, k; prev=t-(a-s)+(e-s); i=max(0,int((t-(a-s))*SR)); vo[i:i+len(x)]+=x[:N-i]; talk[max(0,i-int(.12*SR)):i+len(x)+int(.1*SR)]=1
box=lambda x,d:np.convolve(np.pad(x,(int(d*SR/2),)*2,'edge'),np.ones(int(d*SR))/int(d*SR),'same')[int(d*SR/2):][:N]
duck=box(talk,.24)
on=vo[np.abs(vo)>.01]; vo*=.16/np.sqrt(np.mean(on**2)); vo=np.tanh(vo*1.15)/1.15
low=np.fft.rfft(bed,axis=0); fr=np.fft.rfftfreq(N,1/SR)          # carve speech range out of the bed as well
mid=np.fft.irfft(low*(np.exp(-.5*(np.log2(np.maximum(fr,1)/1500)/1.5)**2))[:,None],N,axis=0)
bed=(bed-mid*(.6*duck)[:,None])*10**(-8.5*duck/20)[:,None]*.85
def sp(x): F=np.fft.rfft(x);F[(fr<300)|(fr>4000)]=0;return np.fft.irfft(F,N)
A,B=sp(vo),sp(bed.mean(1))
for a,b,t in CUES:
    q=slice(int(t*SR),int((t+b-a)*SR)); print(f'{t:5.1f}-{t+b-a:5.1f}s  voice over bed {10*np.log10(np.mean(A[q]**2)/np.mean(B[q]**2)):5.1f} dB')
m=bed+vo[:,None]; pk=np.abs(m).max(1); need=np.maximum(1,pk/.84); w=int(.01*SR)
from numpy.lib.stride_tricks import sliding_window_view as sw
g=1/sw(np.pad(need,(w,w),'edge'),2*w+1).max(1); g=np.minimum(box(g,.01),1/need); m*=g[:,None]
with wave.open(sys.argv[3],'wb') as o:o.setnchannels(2);o.setsampwidth(2);o.setframerate(SR);o.writeframes((m*32767).astype('<i2').tobytes())
