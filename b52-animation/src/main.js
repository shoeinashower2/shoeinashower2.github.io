import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {makeB52} from './models.js';
import {Puffs} from './puffs.js';
import {curve,ss,lerp,V,rng,GLSL_NOISE} from './util.js';

export const DURATION=46;
const SPEED=220,ALT=6500;
const U={sun:{value:V(0,1,0)},dusk:{value:0},off:{value:new THREE.Vector2()},cloud:{value:0},yaw:{value:0}};
// Sky and ground haze share this function, so the horizon has no seam.
const SKY=`uniform vec3 sun;uniform float dusk;
vec3 skyCol(vec3 d){float y=max(d.y,0.),m=max(dot(d,sun),0.);float az=max(dot(normalize(d.xz+1e-5),normalize(sun.xz)),0.);
 vec3 day=mix(vec3(.60,.66,.76),vec3(.10,.23,.50),1.-exp(-y*3.2));
 vec3 hz=mix(vec3(.30,.20,.30),vec3(1.15,.42,.13),pow(az,2.5));vec3 ev=mix(hz,vec3(.055,.085,.20),1.-exp(-y*4.5));
 return mix(day,ev,dusk)+mix(vec3(1.,.95,.85)*.25,vec3(1.5,.55,.15)*.8,dusk)*pow(m,mix(60.,24.,dusk));}`;

const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(35,16/9,.5,400000);
scene.fog=new THREE.FogExp2('#9aa3b4',.00002);

const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...U,disc:{value:1}},
  vertexShader:`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:SKY+`uniform float disc;varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=skyCol(n);
   if(n.y<0.)c=mix(c,mix(vec3(.36,.27,.21),vec3(.10,.06,.07),dusk),disc>.5?0.:smoothstep(0.,-.3,n.y));
   c+=disc*vec3(28.,17.,8.)*smoothstep(.99994,.99998,dot(n,sun));gl_FragColor=vec4(c,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(100,48,32),skyMat);sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);

const planeVS=`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(700000,700000),new THREE.ShaderMaterial({uniforms:U,vertexShader:planeVS,
  fragmentShader:SKY+GLSL_NOISE+`uniform vec2 off;uniform float yaw;varying vec3 w;
  float ln(float x,float wd,float fw){return smoothstep(wd+fw,wd,abs(x))*min(1.,wd/fw*1.6);}
  void main(){vec2 p=vec2(w.x*cos(yaw)+w.z*sin(yaw),w.z*cos(yaw)-w.x*sin(yaw))+off;float D=distance(w,cameraPosition);vec3 vd=(w-cameraPosition)/D;float fw=max(length(fwidth(p)),.01);
   float a=fb(p/5200.),b=fb(p/900.+20.),c=fb(p/140.+7.);float fine=smoothstep(60.,8.,fw);
   vec3 col=mix(vec3(.25,.165,.115),vec3(.40,.29,.205),smoothstep(.3,.7,a));col=mix(col,vec3(.31,.20,.16),smoothstep(.45,.75,b)*.6);
   col*=mix(1.,.72+.56*c,.5+.5*fine);
   // scrub speckle
   col*=1.-.28*fine*smoothstep(.6,.75,vn(p/17.));
   // dry washes
   float wsh=abs(fb(p/3000.+40.)-.5);col=mix(col,vec3(.52,.42,.31),.5*smoothstep(.014,.0,wsh)*smoothstep(.4,.6,a));
   // pale dune fields
   float s=fb(p/3600.+vec2(3.1,8.4))+.10*(b-.5);float sand=smoothstep(.69,.73,s);float dune=.88+.2*vn(vec2(p.x+p.y*.4+90.*b,p.y*.3)/60.);
   col=mix(col,vec3(.56,.44,.25)*dune,sand*.9);
   // tracks and clearings
   vec2 q=mat2(.94,.34,-.34,.94)*p;q+=34.*(vec2(vn(p/700.),vn(p/700.+9.))-.5);vec3 rc=vec3(.60,.50,.39);float rd=0.;
   vec2 cell=floor(q/620.),f=(fract(q/620.)-.5)*620.;float k=h21(cell);
   vec2 pad=(vec2(h21(cell+3.),h21(cell+5.))-.5)*380.;vec2 e=abs(f-pad)-vec2(20.,15.);float on=step(.38,k);
   rd=max(rd,on*smoothstep(fw,-fw,max(e.x,e.y)));
   if(k>.5)rd=max(rd,ln(f.y-pad.y,3.,fw)*step(f.x,pad.x)*step(-310.,f.x)*.9);else rd=max(rd,on*ln(f.x-pad.x,3.,fw)*step(f.y,pad.y));
   vec2 g=(fract(q/620.)-.5)*620.;rd=max(rd,ln(abs(g.x)-310.,3.5,fw)*step(.45,h21(cell+vec2(0.,floor(0.)))));
   vec2 G=(fract(q/7300.+.3)-.5)*7300.;rd=max(rd,max(ln(G.x,9.,fw),ln(G.y,8.,fw)));
   col=mix(col,rc,rd*.95*(1.-.5*sand)*smoothstep(130.,30.,fw));
   float el=max(sun.y,0.);vec3 lit=mix(vec3(1.75,1.62,1.45),vec3(1.,.42,.2)*.5,dusk)*mix(1.,el*3.,dusk)+mix(vec3(.25,.3,.4),vec3(.10,.10,.17),dusk);
   col*=lit;vec3 hz=skyCol(normalize(vec3(vd.x,.015,vd.z)));
   float h=1.-exp(-D*mix(.000019,.00004,dusk));col=mix(col,hz*mix(1.,.8,dusk),h);gl_FragColor=vec4(col,1.);}`}));
ground.rotation.x=-Math.PI/2;ground.position.y=-ALT;scene.add(ground);

// Broken cloud deck: a stack of thin slices, which gives real parallax and thickness.
const decks=[];for(let i=0;i<30;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(400000,400000),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...U,lv:{value:i/29}},vertexShader:planeVS,
  fragmentShader:SKY+GLSL_NOISE+`uniform vec2 off;uniform float yaw;uniform float cloud,lv;varying vec3 w;
  float dn(vec2 p){return fb(p/2600.)*.72+fb(p/620.+11.)*.28;}
  void main(){vec2 p=vec2(w.x*cos(yaw)+w.z*sin(yaw),w.z*cos(yaw)-w.x*sin(yaw))+off;float D=distance(w,cameraPosition);vec3 vd=(w-cameraPosition)/D;float th=mix(.45,.70,lv);float d=dn(p);float al=smoothstep(th,th+.05,d)*cloud*.34;if(al<.01)discard;
   float s=dn(p+sun.xz*420.);float L=clamp(.5+(d-s)*5.,0.,1.);
   vec3 dy=mix(vec3(.55,.6,.7),vec3(1.5),L*.6+lv*.4);vec3 ev=mix(vec3(.12,.09,.15),vec3(1.5,.58,.25),L*(.35+.65*lv));
   vec3 c=mix(dy,ev,dusk);vec3 hz=skyCol(normalize(vec3(vd.x,.012,vd.z)));c=mix(c,hz*.9,1.-exp(-D*.000028));
   gl_FragColor=vec4(c,al*exp(-D*.000008));}`}));
  m.rotation.x=-Math.PI/2;m.position.y=-2300+i*20;m.renderOrder=1+i*.01;scene.add(m);decks.push(m)}

const plane=makeB52(),rig=new THREE.Group();rig.rotation.order='YXZ';rig.add(plane);scene.add(rig);
const key=new THREE.DirectionalLight('#fff',3);key.castShadow=true;key.shadow.mapSize.set(4096,4096);Object.assign(key.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:10,far:260});key.shadow.bias=-.0004;key.shadow.normalBias=.12;scene.add(key,key.target);
const hemi=new THREE.HemisphereLight('#b9cbe6','#8a6a50',.6);scene.add(hemi);

const sunCol=new THREE.Color(),amb=new THREE.Color(),puffs=new Puffs(scene,U.sun.value,scene.fog,sunCol,amb);
// Reflections, one for day and one for dusk
const pm=new THREE.PMREMGenerator(renderer);
function env(sun,dusk){U.sun.value.copy(sun);U.dusk.value=dusk;skyMat.uniforms.disc.value=0;const s=new THREE.Scene(),m=new THREE.Mesh(sky.geometry,skyMat);m.frustumCulled=false;s.add(m);const t=pm.fromScene(s,0,.1,1000).texture;skyMat.uniforms.disc.value=1;return t}
const SUN_DAY=V(-.55,.72,.42).normalize(),SUN_EVE=V(.52,.085,.85).normalize();
const ENV=[env(SUN_DAY,0),env(SUN_EVE,1)];

const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(16,16,{type:THREE.HalfFloatType,samples:4}));
composer.addPass(new RenderPass(scene,cam));const bloom=new UnrealBloomPass(new THREE.Vector2(16,16),.22,.6,1.1);composer.addPass(bloom);
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},fade:{value:1},t:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;uniform float fade,t;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.)*43758.5453);}
  void main(){vec3 c=texture2D(tDiffuse,v).rgb;vec2 q=v-.5;c*=1.-.55*dot(q,q);c*=1.+.035*(h(gl_FragCoord.xy)-.5);gl_FragColor=vec4(c*fade,1.);}`});
composer.addPass(grade);composer.addPass(new OutputPass());

// The aircraft stays at the origin; ground and contrails move past it. turn = heading rate, rad/s
function contrails(t,turn,strength){const r0=rng(77),phase=[];for(let i=0;i<8;i++)phase.push(r0()*9);const step=.01,first=Math.floor(t/step);
  const M=rig.matrixWorld,w=plane.userData.wing;[10.6,-10.6,18.6,-18.6].forEach((x,j)=>{const p=w(Math.abs(x)),e=V(x,p.y-1.75,p.z-1.5).applyMatrix4(M);
    for(let i=0;i<940;i++){const k=first-i,a=t-k*step;if(a<0)continue;const r=rng(k*4+j+100000),d=a*SPEED;const px=turn?(1-Math.cos(turn*a))*SPEED/turn:0,pz=turn?-Math.sin(turn*a)*SPEED/turn:-d;
      const g=Math.sqrt(a),ex=.15+.75*g;
      puffs.add(e.x+px+(r()-.5)*ex,e.y-.7*a+(r()-.5)*ex,e.z+pz,1.1+2*g,r()*6.28,r()*9,0,strength*ss(.05,.22,a)*(1-ss(4,9.2,a))*.75,[.92,.93,.96],.8)}})}

const at=(p,l,fov)=>{cam.position.copy(p);cam.lookAt(l);cam.fov=fov;cam.updateProjectionMatrix()};
const mv=(a,b,k)=>a.clone().lerp(b,k);
// Bomb bay shot, 16-26 s: camera keys as [time, x,y,z, look x,y,z, fov]
const KEYS=[[16,-14,-6.5,21,0,-1,3,36],[18.6,-7.5,-7.6,12.5,0,-1.3,.8,38],[21,-1.4,-5.0,7.2,0,-.6,.4,46],[23.4,.7,-4.3,4.6,0,-.3,-1.4,52],[26,5,-9,14,0,-1.2,0,40]];
const PATH=[1,2,3,4,5,6,7].map(i=>curve(KEYS.map(k=>[k[0],k[i]])));
export function setTime(t){t=Math.min(Math.max(t,0),DURATION);const T=t,inBay=t>=16&&t<26;if(t>=26)t-=10;
  const dusk=!inBay&&t>=25;U.sun.value.copy(dusk?SUN_EVE:SUN_DAY);if(t>=16&&!dusk)U.sun.value.set(.5,.75,.35).normalize().applyAxisAngle(V(0,1,0),-.026*(t-16));U.dusk.value=+dusk;scene.environment=ENV[+dusk];scene.environmentIntensity=dusk?1.9:.5;
  key.color.set(dusk?'#ff9a55':'#fff1dd');key.intensity=dusk?4.2:4;key.position.copy(U.sun.value).multiplyScalar(130);
  hemi.color.set(dusk?'#50608c':'#d3d8de');hemi.groundColor.set(dusk?'#4a3038':'#a07a5c');hemi.intensity=dusk?1.3:.7;
  sunCol.set(dusk?'#ff9a5a':'#fff3e2').multiplyScalar(dusk?2:1.5);amb.set(dusk?'#6a6484':'#b8c8e0').multiplyScalar(dusk?1.5:1.1);
  scene.fog.color.set(dusk?'#a06048':'#a9b2c2');puffs.mat.uniforms.fogC.value=scene.fog.color;
  renderer.toneMappingExposure=dusk?.85:.68;bloom.strength=dusk?.32:.12;
  if(inBay)t=15.99;const w=.026,psi=t>=16&&!dusk?w*(t-16):0;U.yaw.value=psi;
  U.off.value.set(psi?SPEED/w*(1-Math.cos(psi)):0,psi?9000+SPEED/w*Math.sin(psi):SPEED*(inBay?T:t)+(dusk?31000:t>=16?9000:0));U.cloud.value=dusk?1:0;decks.forEach(d=>d.visible=dusk);
  // slow air movement
  let roll=.012*Math.sin(t*.7),pitch=.006*Math.sin(t*.5+1),bob=.35*Math.sin(t*.6),turn=0,trail=0;
  plane.userData.bay(inBay?ss(17,19.2,T)*(1-ss(23.9,25.7,T)):0,inBay?1:0);
  if(inBay){hemi.intensity=1.5;scene.environmentIntensity=.8;roll=.012*Math.sin(T*.7);pitch=.006*Math.sin(T*.5+1);bob=.1*Math.sin(T*.6);const q=PATH.map(f=>f(T));at(V(q[0],q[1],q[2]),V(q[3],q[4],q[5]),q[6])}
  else if(t<9){const k=ss(0,9,t),a=lerp(-.02,.62,k);at(V(Math.sin(a)*68,lerp(44,28,k),Math.cos(a)*68+2),V(0,-1,-1),lerp(39,37,k))}
  else if(t<16){const k=(t-9)/7;at(mv(V(-37,8,32),V(-42,5,8),ss(-.15,1.15,k)),mv(V(-12,.2,5),V(-13,.8,-4),k),32)}
  else if(t<25){const k=(t-16)/9,b=ss(.05,.6,k);roll-=.50*b;turn=.026;trail=1;at(mv(V(80,38,58),V(44,50,88),ss(0,1,k)),V(6,-3,lerp(-14,-24,k)),40)}
  else{const k=(t-25)/11,e=ss(0,1,k);at(mv(V(-26,13,-60),V(-90,24,-240),e*e*.8+k*.2),mv(V(6,3,0),V(22,14,0),e),lerp(38,32,e))}
  rig.position.y=bob;rig.rotation.set(-pitch,0,roll);rig.updateMatrixWorld(true);
  puffs.begin();if(trail)contrails(t,turn,trail);
  // keep the camera's own near field clear of trail puffs
  puffs.p=puffs.p.filter(p=>Math.hypot(p[0]-cam.position.x,p[1]-cam.position.y,p[2]-cam.position.z)>p[3]*2.5);
  cam.updateMatrixWorld();puffs.end(cam);
  grade.uniforms.fade.value=ss(0,.8,t)*(1-ss(33.8,35.9,t));grade.uniforms.t.value=t%10;composer.render()}
function resize(w=innerWidth,h=innerHeight){const W=Math.min(w,h*16/9),H=W*9/16;renderer.setSize(W,H);composer.setSize(W,H);cam.aspect=16/9}
addEventListener('DOMContentLoaded',()=>{document.body.append(renderer.domElement);resize();window.setTime=setTime;window.ready=true;
  if(!location.hash.includes('offline')){addEventListener('resize',()=>resize());const s=performance.now();(function f(){setTime((performance.now()-s)/1000%DURATION);requestAnimationFrame(f)})()}});
