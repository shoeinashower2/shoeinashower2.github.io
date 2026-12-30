import * as THREE from 'three';
import {curve,lerp,clamp,rng,V,ss} from './util.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Skin between rings of points; closed rings get shared normals along the seam.
function loft(rings,uv,flip=false){
  const m=rings.length,n=rings[0].length,pos=[],uvs=[],idx=[];
  rings.forEach((r,i)=>r.forEach((p,j)=>{pos.push(p.x,p.y,p.z);const q=uv?uv(p,i/(m-1),j/(n-1)):[i/(m-1),j/(n-1)];uvs.push(q[0],q[1])}));
  for(let i=0;i<m-1;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+1,c=a+n,d=c+1;flip?idx.push(a,b,c,b,d,c):idx.push(a,c,b,b,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();
  const N=g.attributes.normal;for(let i=0;i<m;i++){const a=i*n,b=a+n-1;const v=V(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,v.x,v.y,v.z);N.setXYZ(b,v.x,v.y,v.z)}
  return g}
const naca=t=>5*t; const thick=(x,t)=>naca(t)*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4);
function foil(n){const a=[];for(let i=0;i<=n;i++){const x=.5+.5*Math.cos(Math.PI*i/n);a.push([x,1])}for(let i=1;i<=n;i++){const x=.5-.5*Math.cos(Math.PI*i/n);a.push([x,-1])}return a}
const FO=foil(18);
// Lifting surface. section(u) -> {o:LE point, c:chord, t:thickness}; axis: thickness direction
function surface(section,steps,axis,flip){const rings=[];
  for(let i=0;i<=steps;i++){const {o,c,t}=section(i/steps);rings.push(FO.map(([x,s])=>o.clone().add(V(0,0,-x*c)).addScaledVector(axis,s*thick(x,t)*c)))}
  const last=rings[steps],cen=last.reduce((a,p)=>a.add(p),V(0,0,0)).divideScalar(last.length);
  rings.push(last.map(p=>p.clone().lerp(cen,.6).setComponent(axis.y?0:1,p.getComponent(axis.y?0:1)*1.004)));rings.push(last.map(()=>cen.clone().setComponent(axis.y?0:1,cen.getComponent(axis.y?0:1)*1.005)));
  return loft(rings,p=>axis.y?[p.x/14,p.z/14]:[p.y/14,p.z/14],flip)}
function lathe(pts,seg=32){const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[1],p[0])),seg);g.rotateX(Math.PI/2);return g}

function tex(c,srgb=true){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=16;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
function weather(g,w,h,r,n,dark=.05){for(let i=0;i<n;i++){const x=r()*w,y=r()*h,l=20+r()*160;g.fillStyle=r()<.55?`rgba(20,26,30,${r()*dark})`:`rgba(215,222,225,${r()*dark*.8})`;g.fillRect(x,y,l,1+r()*7)}}

function wingTexture(){const S=2048,[c,g]=canvas(S,S),r=rng(5);g.fillStyle='#737c80';g.fillRect(0,0,S,S);
  for(let y=0;y<8;y++)for(let x=0;x<14;x++){const v=Math.floor(112+r()*16);g.fillStyle=`rgba(${v},${v+8},${v+12},.55)`;g.fillRect(x*S/14,y*S/8,S/14,S/8)}
  g.save();g.rotate(0);for(let i=0;i<4200;i++){g.fillStyle=r()<.5?`rgba(30,36,40,${r()*.07})`:`rgba(220,226,228,${r()*.06})`;const l=15+r()*130;g.fillRect(r()*S,r()*S,1+r()*5,l)}g.restore();
  g.strokeStyle='rgba(28,33,37,.5)';g.lineWidth=2;for(let i=0;i<=14;i++){g.beginPath();g.moveTo(i*S/14,0);g.lineTo(i*S/14,S);g.stroke()}for(let i=0;i<=8;i++){g.beginPath();g.moveTo(0,i*S/8);g.lineTo(S,i*S/8);g.stroke()}
  g.fillStyle='rgba(25,30,34,.4)';for(let i=0;i<=14;i++)for(let k=0;k<170;k++)g.fillRect(i*S/14+7,k*S/170,2,2);
  return tex(c)}

const LEN=48.5;
function fuselageTextures(){const W=4096,H=2048,[c,g]=canvas(W,H),[rc,q]=canvas(W,H),r=rng(9);
  const X=s=>s/LEN*W,Y=th=>(th/(2*Math.PI)+.5)*H;
  g.fillStyle='#6e777b';g.fillRect(0,0,W,H);q.fillStyle='#00a000';q.fillRect(0,0,W,H);q.fillStyle='rgb(0,150,40)';q.fillRect(0,0,W,H);
  for(let s=0;s<LEN;s+=1.6)for(let k=0;k<12;k++){const v=Math.floor(100+r()*20);g.fillStyle=`rgba(${v},${v+8},${v+12},.5)`;g.fillRect(X(s),k*H/12,X(1.6),H/12)}
  weather(g,W,H,r,5200,.09);
  g.strokeStyle='rgba(25,30,34,.5)';g.lineWidth=2;for(let s=5;s<LEN;s+=1.6){g.beginPath();g.moveTo(X(s),0);g.lineTo(X(s),H);g.stroke()}for(let k=0;k<12;k++){g.beginPath();g.moveTo(X(5),k*H/12);g.lineTo(W,k*H/12);g.stroke()}
  g.fillStyle='rgba(20,24,28,.35)';for(let s=5;s<LEN;s+=1.6)for(let k=0;k<200;k++)g.fillRect(X(s)+6,k*H/200,2,2);
  // darker radome
  const rg=g.createLinearGradient(0,0,X(2.4),0);rg.addColorStop(0,'rgba(38,43,48,.75)');rg.addColorStop(.85,'rgba(50,56,61,.55)');rg.addColorStop(1,'rgba(50,56,61,0)');g.fillStyle=rg;g.fillRect(0,0,X(2.4),H);
  const poly=(p,col)=>{for(const sgn of[-1,1]){for(const [k,f]of[[g,col],[q,'rgb(0,18,120)']]){k.beginPath();p.forEach(([s,th],i)=>k[i?'lineTo':'moveTo'](X(s),Y(sgn*th)));k.closePath();k.fillStyle=f;k.fill();if(k===g){k.strokeStyle='#3f474c';k.lineWidth=5;k.stroke()}}}};
  const glass='#0a1013';
  poly([[2.62,.04],[3.55,.03],[3.6,.36],[2.72,.5]],glass);       // front panes
  poly([[2.78,.58],[3.68,.43],[3.95,.74],[3.1,.98]],glass);     // quarter panes
  poly([[3.2,1.04],[4.05,.8],[4.6,.98],[4.45,1.26],[3.5,1.3]],glass); // side panes
  poly([[4.72,1.0],[5.35,1.05],[5.3,1.28],[4.62,1.27]],glass);
  poly([[3.95,.14],[4.3,.14],[4.36,.42],[4.02,.44]],glass);     // eyebrow windows
  // red rescue / hatch marks seen on the reference photo
  g.fillStyle='#a8402f';for(const [s,t]of[[4.9,.55],[4.9,-.55],[8.2,.6],[8.2,-.6],[9.5,.35],[9.5,-.35]])g.fillRect(X(s),Y(t),16,26);
  g.strokeStyle='rgba(30,34,38,.8)';g.lineWidth=4;for(const t of[-.45,.45]){g.strokeRect(X(5.2),Y(t)-60,X(1.5),120);g.strokeRect(X(8.4),Y(t)-60,X(1.7),120)}
  return[tex(c),tex(rc,false)]}

export function makeB52(){
  const G=new THREE.Group(),[fm,fr]=fuselageTextures(),wt=wingTexture();
  const skin=new THREE.MeshStandardMaterial({map:wt,roughness:.52,metalness:.35});
  const body=new THREE.MeshStandardMaterial({map:fm,roughnessMap:fr,roughness:1,metalness:.3});
  const pod=new THREE.MeshStandardMaterial({color:'#6a7276',roughness:.42,metalness:.5}),dark=new THREE.MeshStandardMaterial({color:'#050607',roughness:.9}),lip=new THREE.MeshStandardMaterial({color:'#8d9599',roughness:.3,metalness:.8});
  const add=(g,m)=>{const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=true;G.add(o);return o};
  // z = 20 at the nose, running back
  const Z=s=>20-s;
  const top=curve([[0,-.9],[.12,-.62],[.5,-.33],[1.5,.05],[2.5,.4],[3.1,.95],[3.8,1.5],[4.8,1.82],[6.5,1.95],[30,1.95],[40,1.85],[48.5,1.5]]),
    bot=curve([[0,-.9],[.12,-1.15],[.5,-1.4],[1.5,-1.68],[3,-1.85],[5,-1.95],[31,-1.95],[37,-1.45],[43,-.45],[48.5,.55]]),
    wid=curve([[0,0],[.12,.28],[.5,.6],[1.5,1],[3,1.32],[4.5,1.48],[6,1.52],[31,1.52],[39,1.25],[45,.85],[48.5,.5]]);
  const rings=[],R=150;for(let i=0;i<=R;i++){const s=i<60?6*(i/60)**1.4:6+(LEN-6)*(i-60)/(R-60),a=top(s),b=bot(s),w=wid(s),r=[];
    for(let j=0;j<=72;j++){const th=(j/72-.5)*2*Math.PI,e=2/lerp(2,2.7,ss(1,7,s)),S=Math.sin(th),C=Math.cos(th);r.push(V(w*Math.sign(S)*Math.abs(S)**e,(a+b)/2+(a-b)/2*Math.sign(C)*Math.abs(C)**e,Z(s)))}rings.push(r)}
  rings.push(rings[R].map(p=>V(0,(top(LEN)+bot(LEN))/2,Z(LEN)-.25)));
  add(loft(rings,(p,i,j)=>[clamp((20-p.z)/LEN),1-j],true),body);
  const wing=x=>{const u=(x-1)/27.2;return{z:Z(12.6)-(x-1)*.745,c:lerp(9.6,4,u),y:1.05+.022*x+.0031*x*x,t:lerp(.135,.085,u)}};
  G.userData.wing=wing;
  for(const sd of[1,-1]){
    add(surface(u=>{const x=1+u*27.2,w=wing(x);return{o:V(sd*x,w.y,w.z),c:w.c,t:w.t}},36,V(0,1,0),sd<0),skin);
    add(surface(u=>({o:V(sd*(.7+u*7.3),.95+u*.12,Z(39.8)-u*5.6),c:lerp(6.2,2,u),t:.09}),8,V(0,1,0),sd<0),skin);
    // twin-engine pods
    for(const px of[10.6,18.6]){const w=wing(px),zf=w.z+4.3,y=w.y-1.75;
      for(const o of[-.72,.72]){
        const n=add(lathe([[-5.6,.4],[-5.5,.46],[-4,.62],[-2.4,.76],[-1,.79],[-.3,.74],[0,.63],[.05,.57]]),pod);n.position.set(sd*px+o,y,zf);
        const l=add(new THREE.TorusGeometry(.585,.05,10,40),lip);l.position.set(sd*px+o,y,zf+.03);
        const i=add(lathe([[.03,.55],[-.7,.52],[-.9,.5],[-.9,0]]),dark);i.material.side=THREE.DoubleSide;i.position.copy(n.position);
        const sp=add(lathe([[-.9,.2],[-.6,.14],[-.42,.001]],16),pod);sp.position.copy(n.position);
        const e=add(lathe([[-5.62,.001],[-5.62,.4]]),dark);e.position.copy(n.position);
      }
      const f=add(surface(u=>({o:V(sd*px,lerp(y+.45,w.y+.1,u),lerp(zf-1.1,w.z+.35,u)),c:lerp(4.6,4.4,u),t:.07}),4,V(1,0,0),true),pod);f.material.side=THREE.DoubleSide;
    }
    const w=wing(24.6);const t=add(lathe([[-3.4,.001],[-3.1,.12],[-1.8,.36],[0,.44],[1.6,.36],[2.5,.16],[2.75,.001]]),pod);t.position.set(sd*24.6,w.y-1.15,w.z-.3);
    add(surface(u=>({o:V(sd*24.6,w.y-.95+u*.95,w.z+1-u*.7),c:2.6,t:.06}),2,V(1,0,0),true),pod);
    // weapons pylon
    const a=wing(5.9);add(new THREE.BoxGeometry(.5,1.0,9.4),pod).position.set(sd*5.9,a.y-1.05,a.z-1.2);
    add(new THREE.BoxGeometry(.9,.22,8.8),pod).position.set(sd*5.9,a.y-1.6,a.z-1.2);
    // nose sensor blisters
    const b=add(new THREE.SphereGeometry(.34,24,16),pod);b.scale.set(1,.95,1.5);b.position.set(sd*.72,-1.55,Z(1.9));
    const k=add(new THREE.SphereGeometry(.3,20,14),pod);k.scale.set(.8,.7,2.6);k.position.set(sd*1.42,-.4,Z(4.8));
  }
  const fin=add(surface(u=>({o:V(0,1.3+u*10.4,Z(36.6)-u*7.4),c:lerp(9.2,3.1,u),t:.085}),12,V(1,0,0),true),skin);fin.material.side=THREE.DoubleSide;
  for(const[y,z,sx]of[[2.0,Z(8.6),.45],[1.97,Z(14),.4],[1.95,Z(21),.42]]){const b=add(new THREE.SphereGeometry(1,24,12),pod);b.scale.set(sx,.2,sx*1.3);b.position.set(0,y,z)}
  const nb=add(new THREE.SphereGeometry(1,20,12),pod);nb.scale.set(.2,.24,.75);nb.position.set(0,.18,Z(1.75));
  return G}

// Where each of the 12 external missiles hangs: two clusters of three per wing
export const SLOTS=[];for(const row of[0,1])for(const[ox,oy]of[[0,-2.18],[.62,-1.55],[-.62,-1.55]])for(const sd of[1,-1])SLOTS.push({x:sd*5.9+ox,y:1.29+oy,z:(row?0:0)+3.75-1.2+(row?-2.2:2.35)});

export function makeMissile(){
  const G=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:'#b4b9b8',roughness:.45,metalness:.25}),d=new THREE.MeshStandardMaterial({color:'#4a5054',roughness:.5,metalness:.4}),k=new THREE.MeshStandardMaterial({color:'#0b0c0d',roughness:.9});
  const add=(g,t,p=G)=>{const o=new THREE.Mesh(g,t);o.castShadow=o.receiveShadow=true;p.add(o);return o};
  const L=6.3,w=curve([[0,0],[.1,.07],[.5,.19],[1.2,.29],[1.9,.31],[5,.31],[6.3,.2]]),a=curve([[0,-.12],[.1,-.05],[.6,.13],[1.3,.27],[2,.31],[5,.31],[6.3,.22]]),b=curve([[0,-.12],[.1,-.19],[.6,-.27],[1.3,-.31],[5,-.31],[6.3,-.2]]);
  const rings=[];for(let i=0;i<=50;i++){const s=L*(i/50)**1.25,r=[];for(let j=0;j<=40;j++){const th=(j/40-.5)*2*Math.PI,S=Math.sin(th),C=Math.cos(th),e=.82;r.push(V(w(s)*Math.sign(S)*Math.abs(S)**e,(a(s)+b(s))/2+(a(s)-b(s))/2*Math.sign(C)*Math.abs(C)**e,3.15-s))}rings.push(r)}
  add(loft(rings,null,true),m);
  const e=add(new THREE.CircleGeometry(.2,24),k);e.position.set(0,.01,-3.17);e.rotation.y=Math.PI;
  for(const z of[1.55,-.9]){const r=add(new THREE.TorusGeometry(.305,.012,6,40),d);r.position.z=z}
  const wings=[];for(const s of[1,-1]){const p=new THREE.Group();p.position.set(s*.12,-.29,.35);G.add(p);add(new THREE.BoxGeometry(1.75,.035,.52),d,p).position.set(s*.9,0,0);wings.push([p,s])}
  const fins=[];for(const[x,y,rz]of[[.22,0,-.35],[-.22,0,Math.PI+.35],[0,.2,Math.PI/2]]){const p=new THREE.Group();p.position.set(x,y,-2.7);p.rotation.z=rz;G.add(p);add(new THREE.BoxGeometry(.78,.03,.42),d,p).position.x=.42;fins.push(p)}
  const inlet=new THREE.Group();inlet.position.set(0,.27,-1.6);G.add(inlet);add(new THREE.BoxGeometry(.3,.2,.7),d,inlet).position.y=.1;add(new THREE.PlaneGeometry(.24,.14),k,inlet).position.set(0,.11,.352);
  const glow=add(new THREE.CircleGeometry(.17,24),new THREE.MeshBasicMaterial({color:new THREE.Color(9,3.4,.9),fog:false}));glow.castShadow=false;glow.position.set(0,.01,-3.19);glow.rotation.y=Math.PI;
  // deploy 0 = folded for carriage, 1 = cruise
  G.userData.set=(dep,burn)=>{for(const[p,s]of wings)p.rotation.y=s*lerp(1.5,.42,ss(0,1,dep));fins.forEach(f=>f.scale.x=lerp(.12,1,ss(0,.6,dep)));inlet.scale.y=lerp(.05,1,ss(.3,.9,dep));glow.visible=burn>.02;glow.material.color.setRGB(9*burn,3.4*burn,.9*burn)};
  G.userData.set(0,0);return G}
