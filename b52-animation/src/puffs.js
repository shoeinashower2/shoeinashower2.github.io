import * as THREE from 'three';
import {rng,clamp,ss,lerp,V,fbm} from './util.js';
const MAX=9000,ST=14;
function noiseTex(){const N=256,d=new Uint8Array(N*N*4),f=new Float32Array(N*N);
  const at=(x,y)=>{const u=x/N,v=y/N,s=7;const g=(a,b)=>fbm(a*s+3,b*s+5,6);return g(u,v)*(1-u)*(1-v)+g(u-1,v)*u*(1-v)+g(u,v-1)*(1-u)*v+g(u-1,v-1)*u*v};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)f[y*N+x]=at(x,y);let lo=1,hi=0;f.forEach(v=>{lo=Math.min(lo,v);hi=Math.max(hi,v)});
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,g=v=>(v-lo)/(hi-lo),v=g(f[i]),dx=g(f[y*N+(x+1)%N])-g(f[y*N+(x+N-1)%N]),dy=g(f[((y+1)%N)*N+x])-g(f[((y+N-1)%N)*N+x]);
    d[i*4]=v*255;d[i*4+1]=clamp(.5+dx*3)*255;d[i*4+2]=clamp(.5+dy*3)*255;d[i*4+3]=255}
  const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
let NT;
// Every fire / smoke / dust / contrail element is one lit, noise-eroded billboard, sorted back to front.
export class Puffs{
  constructor(scene,sun,fog,sunCol,amb){this.p=[];this.n=0;const q=new THREE.InstancedBufferGeometry();q.setIndex([0,1,2,0,2,3]);q.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    this.buf=new THREE.InstancedInterleavedBuffer(new Float32Array(MAX*ST),ST);this.buf.setUsage(THREE.DynamicDrawUsage);
    q.setAttribute('a',new THREE.InterleavedBufferAttribute(this.buf,4,0));q.setAttribute('b',new THREE.InterleavedBufferAttribute(this.buf,4,4));q.setAttribute('c',new THREE.InterleavedBufferAttribute(this.buf,4,8));q.setAttribute('g',new THREE.InterleavedBufferAttribute(this.buf,2,12));
    this.mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      uniforms:{N:{value:NT??=noiseTex()},sun:{value:sun},sunCol:{value:sunCol},amb:{value:amb},fogC:{value:fog.color},fogD:{value:fog.density}},
      vertexShader:`attribute vec4 a,b,c;attribute vec2 g;varying vec2 u;varying vec4 vb,vc;varying vec3 sv;varying float fd,wy,gy,rot;uniform vec3 sun;
      void main(){u=position.xy;vb=b;vc=c;rot=b.x;gy=g.x;vec4 m=viewMatrix*vec4(a.xyz,1.);vec2 o=position.xy*a.w;m.xy+=o;
      wy=a.y+(vec4(0,1,0,0)*viewMatrix*0.).x+dot(vec3(viewMatrix[1][0],viewMatrix[1][1],0.),vec3(o,0.));sv=(viewMatrix*vec4(sun,0.)).xyz;fd=-m.z;gl_Position=projectionMatrix*m;}`,
      // b: rotation, seed, temperature, alpha   c: albedo rgb, softness   g.x: ground height
      fragmentShader:`uniform sampler2D N;uniform vec3 sunCol,amb,fogC;uniform float fogD;varying vec2 u;varying vec4 vb,vc;varying vec3 sv;varying float fd,wy,gy,rot;
      vec3 bb(float t){return vec3(1.,.36,.07)*smoothstep(.02,.5,t)*1.6+vec3(1.,.62,.2)*smoothstep(.35,.85,t)*5.+vec3(1.,.9,.7)*smoothstep(.75,1.2,t)*14.;}
      void main(){float r=length(u);if(r>1.)discard;float c=cos(rot),s=sin(rot);vec2 q=mat2(c,s,-s,c)*u;vec2 o=vec2(vb.y,vb.y*1.7);
        vec4 n=texture2D(N,q*.21+o),k=texture2D(N,q*.55+o*2.3);float e=n.x*.65+k.x*.35;
        float d=smoothstep(0.,mix(.32,1.1,vc.w),(1.-r)*1.25-e*.72);float al=d*vb.w*smoothstep(-.5,2.5,wy-gy);if(al<.003)discard;
        vec2 bn=mat2(c,-s,s,c)*((n.yz-.5)*2.6+(k.yz-.5)*1.7);vec3 nn=normalize(vec3(u*.95-bn,sqrt(max(.05,1.-r*r))));
        float L=clamp(dot(nn,sv)*.6+.4,0.,1.);L*=L;float ao=mix(.55,1.,smoothstep(.2,.7,1.-e+.15*nn.y));
        vec3 col=vc.rgb*(sunCol*L+amb*(.75+.35*nn.y))*ao;float T=vb.z*(1.25-e*1.05)*(.65+.6*(1.-r));col=mix(col,col*.35,smoothstep(.02,.3,T))+bb(T);
        float f=1.-exp(-fd*fd*fogD*fogD);col=mix(col,fogC,f);gl_FragColor=vec4(col*al,al);}`});
    this.mesh=new THREE.Mesh(q,this.mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=10;scene.add(this.mesh)}
  begin(){this.p.length=0}
  add(x,y,z,size,rot,seed,temp,alpha,col,soft=.3,ground=-1e6){if(alpha>.004&&size>0)this.p.push([x,y,z,size,rot,seed,temp,alpha,col[0],col[1],col[2],soft,ground,0])}
  end(cam){const f=new THREE.Vector3();cam.getWorldDirection(f);const c=cam.position,P=this.p;for(const p of P)p.d=(p[0]-c.x)*f.x+(p[1]-c.y)*f.y+(p[2]-c.z)*f.z;
    P.sort((a,b)=>b.d-a.d);const n=Math.min(P.length,MAX),A=this.buf.array;for(let i=0;i<n;i++){const p=P[i+P.length-n];for(let k=0;k<ST;k++)A[i*ST+k]=p[k]}this.buf.needsUpdate=true;this.mesh.geometry.instanceCount=n}
}
const SM=[.055,.05,.048],GR=[.3,.28,.26],DU=[.5,.36,.24];
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export function explosion(P,t,o,S,seed,fuel=0,wind=V(3.5,0,1.5)){
  if(t<0)return;const r=rng(seed),gy=o.y;
  if(t<.16)P.add(o.x,o.y+S*.35,o.z,S*(1.1+t*9),0,.3,2.4*(1-t/.2),1-t/.16,[1,1,1],1);
  // fireball
  for(let i=0;i<70;i++){const th=r()*6.283,u=r(),el=Math.asin(.05+.95*u),R=S*(.35+.75*r()),k=1-Math.exp(-t*(3.2+2*r())),rot=r()*6.3,sd=r()*9,cool=(fuel?.34:.75)*(.7+.9*r()),up=S*(fuel?.55:.32)*r();
    const lift=up*t*Math.exp(-t*.12);const x=o.x+Math.cos(th)*Math.cos(el)*R*k+wind.x*t*.6,z=o.z+Math.sin(th)*Math.cos(el)*R*k+wind.z*t*.6,y=o.y+S*.12+Math.sin(el)*R*k*1.15+lift;
    const T=1.25*Math.exp(-t*cool),life=5+4*r();P.add(x,y,z,S*(.2+.3*k+.05*t),rot+t*.25*(r()-.5),sd,T,(1-ss(life*.45,life,t))*Math.min(1,t*40),mix3(SM,GR,ss(1,7,t)),.3,gy)}
  // standing column, fed for many seconds
  const N=80,T=22;for(let i=0;i<N;i++){const te=.25+i/N*T,a=t-te,h=r(),rot=r()*6.3,sd=r()*9,ox=r()-.5,oz=r()-.5;if(a<0)continue;const rise=S*(1.05*a**.8)*(.8+.4*h),sz=S*(.16+.13*a**.75);
    P.add(o.x+ox*S*(.35+.12*a)+wind.x*a**1.25*.75,o.y+rise*.62,o.z+oz*S*(.35+.12*a)+wind.z*a**1.25*.75,sz,rot+a*.12,sd,(fuel?1.05:.8)*Math.exp(-a*(fuel?1:1.9)),.85*(1-ss(7,15,a))*ss(0,.25,a),mix3(SM,GR,ss(2,13,a)*(fuel?.45:.9)),.4,gy)}
  // low dust skirt driven out by the blast
  for(let i=0;i<60;i++){const th=i/60*6.283+r()*.1,R=S*(1.1+1.1*r()),k=1-Math.exp(-t*(1.7+r())),h=r();P.add(o.x+Math.cos(th)*R*k+wind.x*t*.5,o.y+S*(.05+.16*h*k),o.z+Math.sin(th)*R*k+wind.z*t*.5,S*(.1+.26*k+.02*t),r()*6.3,r()*9,0,.6*Math.exp(-t*.3)*ss(0,.12,t),DU,.6,gy)}
  // smoking ejecta streamers
  for(let i=0;i<18;i++){const th=r()*6.283,el=.5+r()*.95,v=S*(1.1+1.5*r()),sd=r()*9,l=1.2+r();for(let k=0;k<14;k++){const a=t-k*.05;if(a<=0||t>l+1.8)continue;const q=(1-Math.exp(-a*1.3))/1.3,y=o.y+Math.sin(el)*v*q-4.9*a*a;if(y<gy)continue;
    P.add(o.x+Math.cos(th)*Math.cos(el)*v*q,y,o.z+Math.sin(th)*Math.cos(el)*v*q,S*(.022+.009*k+.02*a),sd+k,sd+k*.3,1.3*Math.exp(-(a*1.5+k*.45)),(1-ss(l*.5,l+1.6,t))*(1-k/15)*.75,SM,.3,gy)}}
}
export const flash=t=>t<0?0:Math.exp(-t*3.2)*(1+.25*Math.sin(t*37)*Math.exp(-t));
