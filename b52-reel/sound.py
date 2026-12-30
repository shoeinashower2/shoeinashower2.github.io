"""Synthesised soundtrack for the reel. Usage: python3 sound.py out.wav"""
import sys, wave, numpy as np
SR=48000; D=51.0; N=int(SR*D); T=np.arange(N)/SR; R=np.random.default_rng(4)
mix=np.zeros((N,2))
def band(x,lo,hi,soft=.35):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR)+1e-6
    return np.fft.irfft(F/(1+(lo/f)**(2/soft))**.5/(1+(f/hi)**(2/soft))**.5,len(x))
def noise(d): return R.standard_normal(int(SR*d))
def norm(x): return x/(np.abs(x).max()+1e-9)
def put(x,t,g=1,pan=0):
    i=int(t*SR); x=x[:max(0,N-i)]; mix[i:i+len(x),0]+=x*g*np.cos((pan+1)*np.pi/4)*1.2; mix[i:i+len(x),1]+=x*g*np.sin((pan+1)*np.pi/4)*1.2
def env(d,a,r):
    t=np.arange(int(SR*d))/SR; return np.clip(t/a,0,1)*np.clip((d-t)/r,0,1)
def jet(a,b,g,lo=40,hi=420,whine=0):
    d=b-a
    for p in(-.7,.7):
        x=norm(band(noise(d),lo,hi)); t=np.arange(len(x))/SR
        if whine: x+=whine*np.sin(2*np.pi*(whine*0+2350)*t+2*np.sin(2*np.pi*3*t))*.12
        put(x*env(d,.25,.3)*(1+.15*np.sin(2*np.pi*.7*t+p)),a,g,p)
def whoosh(t,g=.35,d=.7):
    k=np.linspace(0,1,int(SR*d)); lo=norm(band(noise(d),200,900)); hi=norm(band(noise(d),900,5000)); put((lo*(1-k)+hi*k)*np.sin(np.pi*k)**3,t-d*.6,g)
def thump(t,g=.6,f0=95,f1=38,d=.5):
    k=np.arange(int(SR*d))/SR; ph=2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-k*22))/SR; put(np.sin(ph)*np.exp(-k*9),t,g)
def clunk(t,g=.4):
    k=np.arange(int(SR*.35))/SR; x=sum(np.sin(2*np.pi*f*k)*np.exp(-k*q) for f,q in((310,30),(742,42),(1330,55),(2210,80)))+norm(band(noise(.35),600,6000))*np.exp(-k*70); put(norm(x),t,g,.2); thump(t,g*1.1,120,55,.3)
def boom(t,g=1,pan=0):
    k=np.arange(int(SR*4))/SR
    x=np.tanh(2.6*(norm(band(noise(4),25,180))*np.exp(-k*1.5)*1.2+np.sin(2*np.pi*np.cumsum(30+60*np.exp(-k*9))/SR)*np.exp(-k*2.6)))
    c=norm(band(noise(4),300,6500))*(np.exp(-k*11)+.12*np.exp(-k*1.4)); put(norm(x+c*.75)*np.clip(k/.002,0,1),t,g,pan)
    debris=norm(band(noise(4)*(R.random(int(SR*4))>.997),900,7000))*np.exp(-k*1.2)*np.clip(k*2,0,1); put(debris,t+.35,g*.12,-pan)
# music: low drone and a clock-like pulse that builds until impact
def note(f,d,a=.4,r=.6):
    k=np.arange(int(SR*d))/SR; return sum(np.sin(2*np.pi*f*m*(1+dt)*k+m)/m**1.7 for m in(1,2,3,4,5) for dt in(-.0018,.0016))*env(d,a,r)
prog=[(0,36.71),(4.4,43.65),(10,36.71),(15.6,32.70),(20.1,34.65),(25.4,43.65),(31.6,36.71),(36,27.5),(41,32.70),(44.4,36.71),(46.9,43.65),(51,0)]
for (a,f),(b,_) in zip(prog,prog[1:]):
    for m,g,p in((1,.085,0),(1.5,.035,-.6),(2,.035,.6),(2.4 if a<44 else 2.52,.022,.3)): put(note(f*2*m,b-a+.5),a,g,p)
beat=60/100
for i in range(int(47/beat)):
    t=i*beat
    if 36.2<t<44.2: continue
    if t>1: thump(t,.20 if i%2==0 else .11,80,46,.32)
    for j in range(4):
        k=np.arange(int(SR*.05))/SR; put(np.sin(2*np.pi*(1900 if j else 2500)*k)*np.exp(-k*130),t+j*beat/4,.018+.02*min(1,t/34)*(j==0),.5 if j%2 else -.5)
# location sound
jet(0,4.5,.17); jet(4.4,10,.03); jet(10,15.7,.15); jet(15.6,20.2,.19); jet(20.1,25.5,.12,120,900)
k=np.arange(int(SR*2.6))/SR; put(norm(band(noise(2.6),200,3500))*np.clip((k)/.5,0,1)*env(2.6,.1,.4),22.95,.16)
put(np.sin(2*np.pi*np.cumsum(500+1700*(1-np.exp(-k*1.6)))/SR)*env(2.6,.5,.4),22.95,.02)
jet(31.6,36.1,.21,150,2200); jet(46.9,51,.13)
for t in(.55,1.55,2.6,3.5): clunk(15.6+t,.34)
clunk(20.12,.38); clunk(21.5,.30); clunk(21.95,.2); thump(23.05,.5,140,50,.5)
for t in(4.4,10,15.6,20.1,25.4,31.6,36,41,44.4,46.9): whoosh(t,.22)
for t in(1,1.8,2.6):
    q=np.arange(int(SR*.09))/SR; put(np.sin(2*np.pi*1150*q)*np.exp(-q*50),10+t,.10)
for i in range(8):
    q=np.arange(int(SR*.06))/SR; put(np.sin(2*np.pi*900*q)*np.exp(-q*60),25.9+i*.15,.06); thump(44.4+i*.2,.42,150,50,.35)
for t,g,p in((.45,.85,-.3),(1.15,.9,.5),(1.8,.95,-.1),(2.55,.95,.2),(3.2,.7,-.6)): boom(36+t,g,p); whoosh(36+t,.25,.5)
for t,g,p in((.55,.95,-.3),(1.2,.75,.4),(1.95,.95,.3)): boom(41+t,g,p); whoosh(41+t,.25,.5)
for i in range(3): thump(47+i*.35,.45,110,44,.5)
# a little space, then gentle limiting
ir=np.random.default_rng(9).standard_normal((int(SR*1.6),2))*np.exp(-np.arange(int(SR*1.6))/SR*3.6)[:,None]
L=N+len(ir); wet=np.stack([np.fft.irfft(np.fft.rfft(mix[:,c],L)*np.fft.rfft(band(ir[:,c],150,5000),L),L)[:N] for c in(0,1)],1)
mix+=wet/np.abs(wet).max()*.16
mix=np.tanh(mix*1.35); mix*=np.clip((D-T)/.5,0,1)[:,None]; mix*=.89/np.abs(mix).max()
with wave.open(sys.argv[1],'wb') as w: w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype('<i2').tobytes())
