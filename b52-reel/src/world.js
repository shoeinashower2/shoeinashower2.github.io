// Sky, volumetric cloud deck, desert, smoke and fire, and the final grade.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {rng,clamp} from './util.js';

export const SUN=new THREE.Vector3(.60,.19,.78).normalize();
export const skyU={uSun:{value:SUN.clone()},uNight:{value:0}};
export const SKY=/*glsl*/`
uniform vec3 uSun;uniform float uNight;
vec3 skyColor(vec3 d){
  float y=max(d.y,-.04);float az=dot(normalize(d.xz+1e-5),normalize(uSun.xz))*.5+.5;
  vec3 zen=vec3(.035,.085,.21),mid=vec3(.12,.21,.37),hor=mix(vec3(.27,.29,.39),vec3(.92,.47,.25),pow(az,1.5));
  vec3 c=mix(hor,mid,smoothstep(-.02,.24,y));c=mix(c,zen,smoothstep(.14,.75,y));
  float s=max(dot(d,uSun),0.);c+=vec3(1.,.55,.25)*(pow(s,9.)*.35+pow(s,90.)*.8);
  vec3 n=mix(vec3(.05,.075,.13),vec3(.34,.17,.10),pow(az,4.));n=mix(n,vec3(.012,.022,.055),smoothstep(-.02,.32,y));
  return mix(c,n,uNight);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;

function noise3D(n=64){const r=rng(11),d=new Uint8Array(n*n*n*2);
  const grid=f=>{const g=new Float32Array(f**3).map(()=>r());return(x,y,z)=>{x*=f;y*=f;z*=f;const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let a=x-X,b=y-Y,c=z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);const q=(i,j,k)=>g[((X+i)%f)+((Y+j)%f)*f+((Z+k)%f)*f*f];
    const l=(u,v,w)=>u+(v-u)*w;return l(l(l(q(0,0,0),q(1,0,0),a),l(q(0,1,0),q(1,1,0),a),b),l(l(q(0,0,1),q(1,0,1),a),l(q(0,1,1),q(1,1,1),a),b),c)}};
  const wor=f=>{const g=Array.from({length:f**3},()=>[r(),r(),r()]);return(x,y,z)=>{x*=f;y*=f;z*=f;const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let m=9;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){const p=g[((X+i+f)%f)+((Y+j+f)%f)*f+((Z+k+f)%f)*f*f];const a=X+i+p[0]-x,b=Y+j+p[1]-y,c=Z+k+p[2]-z;m=Math.min(m,a*a+b*b+c*c)}return 1-Math.min(1,Math.sqrt(m))}};
  const g=[4,8,16].map(grid),w=[4,8,16].map(wor);
  for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i+=2){const a=x/n,b=y/n,c=z/n;const p=.55*g[0](a,b,c)+.3*g[1](a,b,c)+.15*g[2](a,b,c),q=.6*w[0](a,b,c)+.28*w[1](a,b,c)+.12*w[2](a,b,c);d[i]=clamp(p*.45+q*.7)*255;d[i+1]=clamp(.5*w[1](a,b,c)+.5*w[2](a,b,c))*255}
  const t=new THREE.Data3DTexture(d,n,n,n);t.format=THREE.RGFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t}

const FSQ=new THREE.PlaneGeometry(2,2);
export function makeBackdrop(renderer){
  const rt=new THREE.WebGLRenderTarget(540,960,{type:THREE.HalfFloatType,depthBuffer:false});
  const u={...skyU,uN:{value:noise3D()},uCam:{value:new THREE.Vector3()},uInv:{value:new THREE.Matrix4()},uOff:{value:new THREE.Vector3()},uCloud:{value:1},uTop:{value:-260},uBot:{value:-900}};
  const mat=new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`precision highp sampler3D;varying vec2 v;uniform sampler3D uN;uniform vec3 uCam,uOff;uniform mat4 uInv;uniform float uCloud,uTop,uBot;${SKY}
  float dens(vec3 p,bool fine){float h=(p.y-uBot)/(uTop-uBot);if(h<0.||h>1.)return 0.;vec3 q=p+uOff;
    float a=texture(uN,q*vec3(.00031,.00052,.00031)).r,b=texture(uN,q*.0011+.3).r;float cov=vn(q.xz*.00022)*.16;
    float d=a*.62+b*.38-.47-h*h*.34+cov+(1.-h)*.12;if(fine)d-=(1.-texture(uN,q*.0052).g)*.13;return clamp(d*4.2,0.,1.);}
  void main(){vec4 w=uInv*vec4(v,1.,1.);vec3 d=normalize(w.xyz/w.w-uCam);vec3 sky=skyColor(d);
    // stars, high up only
    vec3 col=sky;vec2 sp=d.xz/(abs(d.y)+.4)*190.;float st=step(.9965,hash(floor(sp)))*smoothstep(.5,.1,length(fract(sp)-.5));col+=st*smoothstep(.25,.7,d.y)*vec3(.5,.55,.7)*(.25+uNight);
    if(uCloud>.5){float t0=(uTop-uCam.y)/d.y,t1=(uBot-uCam.y)/d.y;if(t0>t1){float x=t0;t0=t1;t1=x;}t0=max(t0,0.);t1=min(t1,26000.);
      if(uCam.y<uTop&&uCam.y>uBot){t0=0.;t1=min(max((uTop-uCam.y)/d.y,(uBot-uCam.y)/d.y),26000.);}
      if(t1>t0&&t0<26000.){float n=64.,len=min(t1-t0,9000.),dt=len/n,t=t0+dt*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float T=1.;vec3 L=vec3(0.);float ph=.55+1.5*pow(max(dot(d,uSun),0.),5.);float far=t0;bool hit=false;
        for(float i=0.;i<n;i++){vec3 p=uCam+d*t;float k=dens(p,true);if(k>.003){if(!hit){far=t;hit=true;}
          vec3 sd=normalize(uSun+vec3(0.,.22,0.));float sh=dens(p+sd*70.,false)+dens(p+sd*190.,false)*1.4;float lit=exp(-sh*1.7);float h=(p.y-uBot)/(uTop-uBot);
          vec3 c=vec3(1.5,.78,.42)*lit*ph+mix(vec3(.10,.15,.26),vec3(.30,.40,.60),h)*.85;
          float a=1.-exp(-k*dt*.013);L+=T*a*c;T*=1.-a;if(T<.02)break;}t+=dt;}
        float fg=1.-exp(-far*.00011);vec3 below=mix(vec3(.05,.08,.13),skyColor(vec3(d.x,0.,d.z)),.35+.6*fg);
        vec3 c=L+T*(d.y<0.?below:sky);col=mix(c,skyColor(normalize(vec3(d.x,.01,d.z))),hit||d.y<0.?fg:0.);}
      else if(d.y<0.)col=skyColor(normalize(vec3(d.x,.01,d.z)));}
    gl_FragColor=vec4(col,1.);}`});
  const s=new THREE.Scene();s.add(new THREE.Mesh(FSQ,mat));const oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  return{rt,u,render(cam){cam.updateMatrixWorld();u.uCam.value.setFromMatrixPosition(cam.matrixWorld);u.uInv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);renderer.setRenderTarget(rt);renderer.render(s,oc);renderer.setRenderTarget(null)}}}

export function skyDome(){return new THREE.Mesh(new THREE.SphereGeometry(500,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:skyU,vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 d;${SKY}void main(){vec3 n=normalize(d);vec3 c=skyColor(n);if(n.y<0.)c=mix(c,vec3(.26,.30,.38)*(1.-uNight*.85),smoothstep(0.,-.25,n.y));gl_FragColor=vec4(c,1.);}`}))}

// Desert whose height is a function of world position, so it can scroll for ever
export function makeDesert({size=5200,seg=520,flat=0}={}){
  const g=new THREE.PlaneGeometry(size,size,seg,seg);g.rotateX(-Math.PI/2);
  const u={...skyU,uO:{value:new THREE.Vector2()},uC:{value:new THREE.Vector2()},uFlat:{value:flat},uVal:{value:flat?0:1},uFog:{value:.00042},uAmb:{value:new THREE.Color(.30,.38,.56)},uKey:{value:new THREE.Color(2.2,1.35,.85)},
    uBoom:{value:Array.from({length:6},()=>new THREE.Vector4(0,-999,0,0))}};
  const H=`uniform float uVal;float height(vec2 p){float r=1.-abs(vn(p*.0011+7.)*2.-1.);float m=smoothstep(.42,.9,fbm(p*.00062+3.))*r;float h=m*170.+fbm(p*.0042)*26.+(1.-abs(vn(p*.013+fbm(p*.006)*2.)*2.-1.))*3.4;
    if(uVal>0.)h=mix(fbm(p*.0042)*20.,h,smoothstep(90.,620.,abs(p.y+420.)));if(uFlat>0.)h=mix(-1.2,h*1.2-14.,smoothstep(uFlat,uFlat*2.6,length(p)));return h;}`;
  const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:`varying vec3 w;varying vec2 q;uniform vec2 uO,uC;uniform float uFlat;${SKY}${H}void main(){vec3 p=position;p.xz+=uC;q=p.xz+uO;p.y=height(q);w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec3 w;varying vec2 q;uniform float uFlat,uFog;uniform vec3 uAmb,uKey;uniform vec4 uBoom[6];${SKY}${H}
  void main(){float e=1.6;float h=height(q);vec3 n=normalize(vec3(h-height(q+vec2(e,0.)),e,h-height(q+vec2(0.,e))));
    float dist=length(w-cameraPosition);float det=exp(-dist*.004);n=normalize(n+det*vec3(vn(q*1.9)-.5,0.,vn(q*1.9+9.)-.5)*.5);
    float rock=smoothstep(.93,.72,n.y);vec3 a=mix(vec3(.47,.37,.26),vec3(.30,.23,.165),fbm(q*.02));a=mix(a,vec3(.22,.155,.115),rock);a*=.72+.5*fbm(q*.35);
    a*=1.-.5*smoothstep(.80,.88,vn(q*.9)*.6+vn(q*.17)*.42)*det;
    float dl=max(dot(n,normalize(uSun+vec3(0.,.09,0.))),0.);vec3 c=a*(uKey*dl+uAmb*(.55+.45*n.y));
    for(int i=0;i<6;i++){vec3 l=uBoom[i].xyz-w;float d2=dot(l,l);c+=a*vec3(1.,.5,.18)*uBoom[i].w*max(dot(n,normalize(l)),.15)/(1.+d2*.004);}
    vec3 vd=normalize(w-cameraPosition);c=mix(c,skyColor(normalize(vec3(vd.x,max(vd.y,.015),vd.z))),1.-exp(-dist*uFog-dist*dist*2.5e-8));gl_FragColor=vec4(c,1.);}`});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.userData.u=u;const st=size/seg;
  // keep the grid snapped so the ground does not shimmer as it scrolls
  mesh.userData.follow=(cx,cz)=>u.uC.value.set(Math.round(cx/st)*st,Math.round(cz/st)*st);return mesh}

// Smoke, dust, fire and sparks. Every particle is a pure function of time.
export function makeFX(max=5000){
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
  const A=(n,s)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*s),s);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a};
  const aP=A('aP',4),aC=A('aC',4),aD=A('aD',4),aV=A('aV',3);
  const nt=(()=>{const n=256,r=rng(5),d=new Uint8Array(n*n*4);const mk=f=>{const q=new Float32Array(f*f).map(()=>r());return(x,y)=>{x*=f/n;y*=f/n;const X=Math.floor(x),Y=Math.floor(y);let a=x-X,b=y-Y;a=a*a*(3-2*a);b=b*b*(3-2*b);const k=(i,j)=>q[((X+i)%f)+((Y+j)%f)*f];return(k(0,0)*(1-a)+k(1,0)*a)*(1-b)+(k(0,1)*(1-a)+k(1,1)*a)*b}};const L=[8,16,32,64,128].map(mk);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){let s=0,a=.5;for(const l of L){s+=a*(1-Math.abs(l(x,y)*2-1));a*=.5}const v=clamp(s*1.05)*255;d.set([v,v,v,255],(y*n+x)*4)}
    const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})();
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    uniforms:{uT:{value:nt},uS:{value:SUN},uKey:{value:new THREE.Color(1.5,.8,.45)},uAmb:{value:new THREE.Color(.22,.28,.4)}},
    vertexShader:`attribute vec4 aP,aC,aD;attribute vec3 aV;varying vec2 u;varying vec4 c,d;varying vec3 sv;uniform vec3 uS;void main(){u=position.xy;c=aC;d=aD;sv=normalize((viewMatrix*vec4(uS,0.)).xyz);vec4 p=viewMatrix*vec4(aP.xyz,1.);
      if(d.w>.5){vec3 v=(viewMatrix*vec4(aV,0.)).xyz;vec2 a=normalize(v.xy+1e-4);p.xy+=a*position.x*(aP.w+length(v.xy)*.022)+vec2(-a.y,a.x)*position.y*aP.w;}
      else{float s=sin(d.y),k=cos(d.y);p.xy+=mat2(k,s,-s,k)*position.xy*aP.w;}gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 u;varying vec4 c,d;varying vec3 sv;uniform sampler2D uT;uniform vec3 uKey,uAmb;
    void main(){float r=length(u);if(r>1.)discard;if(d.w>.5){float a=pow(1.-r,1.5);gl_FragColor=vec4(c.rgb*a*c.a,0.);return;}
      float s=sin(d.y),k=cos(d.y);vec2 q=u*.21+vec2(d.z,d.z*1.7);float n=texture2D(uT,q).r,n2=texture2D(uT,q*2.3+.4).r;float f=n*.65+n2*.35;
      float a=smoothstep(0.,.55,(1.-r)*1.25+(f-.62)*1.15);a*=smoothstep(1.,.72,r);
      float nx=texture2D(uT,q+vec2(.02,0.)).r-n,ny=texture2D(uT,q+vec2(0.,.02)).r-n;vec3 N=normalize(vec3(u*.95-vec2(nx,ny)*3.2,sqrt(max(0.,1.-r*r))+.25));N.xy=mat2(k,s,-s,k)*N.xy;
      float l=clamp(dot(N,sv)*.65+.4,0.,1.);vec3 col=c.rgb*(uKey*l+uAmb*(.6+.5*N.y));
      float h=d.x*(.35+1.25*f)*(1.15-.45*r);vec3 fire=vec3(4.2,1.45,.32)*smoothstep(.22,1.,h)+vec3(3.,2.6,1.7)*smoothstep(.85,1.7,h)+vec3(.55,.07,.01)*smoothstep(.08,.35,h);
      a*=c.a;gl_FragColor=vec4((col*(1.-smoothstep(.1,.7,h)*.8)+fire)*a,a);}`});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=10;let L=[];
  return{mesh,mat:m,begin(){L=[]},
    puff(x,y,z,s,cr,cg,cb,a,heat,rot,seed){if(a>.004&&s>0)L.push([x,y,z,s,cr,cg,cb,a,heat,rot,seed,0,0,0,0])},
    spark(x,y,z,s,vx,vy,vz,cr,cg,cb,a){if(a>.004)L.push([x,y,z,s,cr,cg,cb,a,0,0,0,1,vx,vy,vz])},
    end(cam){const e=cam.position,d=new THREE.Vector3();cam.getWorldDirection(d);for(const p of L)p.k=(p[0]-e.x)*d.x+(p[1]-e.y)*d.y+(p[2]-e.z)*d.z;L=L.filter(p=>p.k>1).sort((a,b)=>b.k-a.k).slice(-max);
      L.forEach((p,i)=>{aP.setXYZW(i,p[0],p[1],p[2],p[3]);aC.setXYZW(i,p[4],p[5],p[6],p[7]);aD.setXYZW(i,p[8],p[9],p[10],p[11]);aV.setXYZ(i,p[12],p[13],p[14])});
      for(const a of[aP,aC,aD,aV])a.needsUpdate=true;g.instanceCount=L.length;mesh.visible=L.length>0}}}

export function explosion(fx,t,{p,s=1,seed=1,smoke=1}){if(t<0)return 0;const r=rng(seed*977+13),[X,Y,Z]=p,PI2=Math.PI*2;
  if(t<.14)fx.spark(X,Y+4*s,Z,(26+t*160)*s,0,0,0,9,6.5,4,1-t/.14);
  for(let i=0;i<54;i++){ // fireball that cools into black smoke
    const a=r()*PI2,e=Math.pow(r(),.7)*1.45,v=(9+r()*17)*s,life=1.5+r()*2.4,k=1-Math.exp(-3.6*t),rise=(2.5+r()*4.2)*s*t*(1+.25*t)*.9,z=r(),sd=r()*9,q=t/life;if(q>1)continue;
    const heat=1.75*Math.exp(-t*(1.0+z*1.5)),g=.075+.05*z;fx.puff(X+Math.cos(a)*Math.cos(e)*v*k*.72,Y+1.5*s+Math.sin(e)*v*k*.85+rise,Z+Math.sin(a)*Math.cos(e)*v*k*.72,(2.4+7.5*k+2.2*t)*s*(.65+.6*z),g,g*.95,g*.92,Math.min(1,t*30)*(1-q*q)*.92,heat,a+t*(z-.5)*.7,sd)}
  for(let i=0;i<46;i++){ // ground dust ring
    const a=r()*PI2,v=(24+r()*26)*s,k=1-Math.exp(-2.1*t),z=r(),sd=r()*9,q=t/(2.6+z*2.4);if(q>1)continue;fx.puff(X+Math.cos(a)*v*k,Y+(1.6+z*3+t*1.2)*s,Z+Math.sin(a)*v*k,(2+5.5*k+1.3*t)*s*(.6+.6*z),.25,.205,.165,Math.min(1,t*12)*(1-q)*.42,.5*Math.exp(-t*7),a+t*.2,sd)}
  for(let i=0;i<46*smoke;i++){ // column, fed for several seconds
    const b=.25+i*.12,z=r(),z2=r(),z3=r(),sd=r()*9,u=t-b;if(u<0)continue;const q=u/8.5;if(q>1)continue;const g=.05+.045*z,h=(8.5*u-.32*u*u)*s;
    fx.puff(X+((z2-.5)*5+u*1.5)*s,Y+2*s+h,Z+((z3-.5)*5+u*.55)*s,(2.8+2.5*u)*s*(.75+.5*z),g,g*.96,g*.94,Math.min(1,u*3)*(1-q*q)*.8,1.15*Math.exp(-u*1.7),z*6+u*.25,sd)}
  for(let i=0;i<110;i++){ // sparks and debris
    const a=r()*PI2,e=.25+r()*1.2,v=(24+r()*52)*s,life=.7+r()*1.7,z=r();if(t>life)continue;const d=(1-Math.exp(-1.1*t))/1.1,vx=Math.cos(a)*Math.cos(e)*v,vy=Math.sin(e)*v,vz=Math.sin(a)*Math.cos(e)*v,y=Y+vy*d-4.9*t*t;if(y<Y-1)continue;
    const c=Math.exp(-t*1.1);fx.spark(X+vx*d,y,Z+vz*d,(.13+.2*z)*s,vx*Math.exp(-1.1*t),vy*Math.exp(-1.1*t)-9.8*t,vz*Math.exp(-1.1*t),7*c,2.7*c,.7*c,1-t/life)}
  return s*s*(260*Math.exp(-t*9)+46*Math.exp(-t*1.5)*(.85+.15*Math.sin(t*31+seed)))}

export function makeComposer(renderer,W,H){
  const rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4});const comp=new EffectComposer(renderer,rt);comp.setPixelRatio(1);comp.setSize(W,H);
  const rp=new RenderPass(new THREE.Scene(),new THREE.PerspectiveCamera());comp.addPass(rp);
  const bloom=new UnrealBloomPass(new THREE.Vector2(W/2,H/2),.34,.65,1.0);comp.addPass(bloom);
  const fin=new ShaderPass({uniforms:{tDiffuse:{value:null},uT:{value:0},uExp:{value:1},uFlash:{value:0},uChart:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D tDiffuse;uniform float uT,uExp,uFlash,uChart;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){vec3 c=texture2D(tDiffuse,v).rgb;float r=length((v-.5)*vec2(.8,1.));
    if(uChart<.5){c=aces(c*uExp);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.22);c*=1.-.42*smoothstep(.32,.78,r);}
    else{c=pow(clamp(c,0.,1.),vec3(1./2.2));c*=1.-.16*smoothstep(.3,.75,r);}
    c+=(h(gl_FragCoord.xy+fract(uT)*917.)-.5)*.028;c=mix(c,vec3(1.,.96,.9),uFlash);gl_FragColor=vec4(c,1.);}`});comp.addPass(fin);
  return{comp,rp,bloom,fin}}
