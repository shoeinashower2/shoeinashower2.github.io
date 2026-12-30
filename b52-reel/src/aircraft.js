// Procedural B-52G and AGM-86C. Units are metres. +X is forward, +Y up, +Z the right wing.
import * as THREE from 'three';
import {loft,surface,v3,rng,lerp,clamp,smooth,outBack} from './util.js';

const L=49, X=s=>24-s;                       // s = distance aft of the nose
function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c}
function tex(c,srgb=true){const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}

function grime(g,w,h,r,base){g.fillStyle=base;g.fillRect(0,0,w,h);
  for(let i=0;i<900;i++){const v=r()<.5?0:255;g.fillStyle=`rgba(${v},${v},${v},${.012+r()*.022})`;const a=20+r()*220,b=6+r()*50;g.fillRect(r()*w-a/2,r()*h-b/2,a,b)}
  for(let i=0;i<500;i++){g.fillStyle=`rgba(0,0,0,${r()*.09})`;g.fillRect(r()*w,r()*h,30+r()*160,1.5)}}
function panels(g,w,h,r,nx,ny){g.lineWidth=2;
  for(let i=1;i<nx;i++){g.strokeStyle='rgba(8,10,14,.42)';g.beginPath();g.moveTo(i*w/nx,0);g.lineTo(i*w/nx,h);g.stroke();g.strokeStyle='rgba(255,255,255,.05)';g.beginPath();g.moveTo(i*w/nx+2,0);g.lineTo(i*w/nx+2,h);g.stroke()}
  for(let j=0;j<ny;j++){const y=j*h/ny;g.strokeStyle='rgba(8,10,14,.35)';g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}
  for(let i=0;i<nx*ny*.5;i++){const x=Math.floor(r()*nx)*w/nx,y=Math.floor(r()*ny)*h/ny;const v=r()<.5?0:255;g.fillStyle=`rgba(${v},${v},${v},.05)`;g.fillRect(x,y,w/nx,h/ny)}
}
function fuselageTex(){const r=rng(7),W=4096,H=1024;
  const paint=(g,w,h,rough)=>{
    if(rough){g.fillStyle='rgb(0,150,0)';g.fillRect(0,0,w,h);for(let i=0;i<500;i++){g.fillStyle=`rgba(0,${r()<.5?90:200},0,.12)`;g.fillRect(r()*w,r()*h,200*r(),50*r())}}
    else{grime(g,w,h,r,'#62666c');panels(g,w,h,r,46,18);
      g.fillStyle='#23272e';g.fillRect(0,0,w*.013,h)}
    // cockpit glass. v runs 0 = top, .25 = right side, .5 = belly, .75 = left side
    const S=s=>s/L*w,V=v=>((v+1)%1)*h;
    const win=(pts)=>{for(const m of[1,-1]){g.beginPath();for(const wrap of[0,h]){pts.forEach(([s,v],i)=>{const y=(m*v)*h+wrap;i?g.lineTo(S(s),y):g.moveTo(S(s),y)});g.closePath()}
      if(rough){g.fillStyle='rgb(0,14,0)';g.fill()}else{g.fillStyle='#06080b';g.fill();g.strokeStyle='#33393f';g.lineWidth=5;g.stroke()}}};
    win([[3.05,.006],[4.0,.006],[4.05,.058],[3.15,.068]]);
    win([[3.17,.076],[4.07,.066],[4.2,.112],[3.42,.128]]);
    win([[4.2,.07],[5.0,.075],[5.05,.112],[4.32,.115]]);
    win([[5.12,.078],[5.8,.085],[5.72,.112],[5.17,.112]]);
    if(!rough){
      g.fillStyle='rgba(12,14,18,.75)';g.font='700 58px "Barlow Condensed",sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.save();g.translate(S(10.5),.25*h);g.scale(-1.5,1);g.fillText('U.S. AIR FORCE',0,0);g.restore();
      g.save();g.translate(S(10.5),.75*h);g.scale(1.5,-1);g.fillText('U.S. AIR FORCE',0,0);g.restore();
      // bomb bay and gear doors
      g.strokeStyle='rgba(5,6,8,.75)';g.lineWidth=4;g.strokeRect(S(18),h*.42,S(8.5),h*.16);g.beginPath();g.moveTo(S(18),h/2);g.lineTo(S(26.5),h/2);g.stroke();
      for(const s of[12.2,28.5]){g.strokeRect(S(s),h*.41,S(3.6),h*.075);g.strokeRect(S(s),h*.515,S(3.6),h*.075)}
      g.fillStyle='rgba(180,60,30,.8)';for(const s of[6.6,7.6]){g.fillRect(S(s),V(.03),14,14);g.fillRect(S(s),V(-.03)-14,14,14)}
    }};
  const t=[tex(canvas(W,H,(g,w,h)=>paint(g,w,h,false))),tex(canvas(W/2,H/2,(g,w,h)=>paint(g,w,h,true)),false)];t.forEach(x=>x.flipY=false);return{map:t[0],roughnessMap:t[1]}}

function ring(x,cy,w,ht,hb,e,n=48){const p=[];for(let i=0;i<n;i++){const a=i/n*2*Math.PI,c=Math.cos(a),s=Math.sin(a);
  p.push(v3(x,cy+Math.sign(c)*Math.pow(Math.abs(c),2/e)*(c>0?ht:hb),Math.sign(s)*Math.pow(Math.abs(s),2/e)*w))}return p}
function catmull(keys,s){let i=0;while(i<keys.length-2&&s>keys[i+1][0])i++;const a=keys[Math.max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[Math.min(keys.length-1,i+2)],t=clamp((s-b[0])/(c[0]-b[0]));
  return b.map((_,k)=>{const m1=(c[k]-a[k])/((c[0]-a[0])||1)*(c[0]-b[0]),m2=(d[k]-b[k])/((d[0]-b[0])||1)*(c[0]-b[0]),t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*b[k]+(t3-2*t2+t)*m1+(-2*t3+3*t2)*c[k]+(t3-t2)*m2})}

export const WING={z0:0,z1:28.2};
export function wingAt(z){const a=Math.abs(z),k=a/28.2;return{x:X(12.2+a*.742),y:1.25+.5*k+2.1*k*k,z,c:lerp(10.6,3.6,k),t:lerp(.135,.085,k)}}

let shared;
function mats(){if(shared)return shared;const r=rng(3);
  const f=fuselageTex();
  const wing=tex(canvas(2048,1024,(g,w,h)=>{grime(g,w,h,r,'#62666c');panels(g,w,h,r,34,16)}));
  const plain=tex(canvas(512,512,(g,w,h)=>{grime(g,w,h,r,'#626366');panels(g,w,h,r,5,6)}));
  const mis=tex(canvas(1024,512,(g,w,h)=>{grime(g,w,h,r,'#a9adb0');for(const x of[.13,.3,.52,.72,.88]){g.fillStyle='rgba(20,22,26,.5)';g.fillRect(x*w,0,3,h)}g.fillStyle='#4a4f55';g.fillRect(0,0,w*.05,h);
    g.fillStyle='#b5762a';g.fillRect(w*.33,0,w*.012,h)}));
  const S=(o)=>new THREE.MeshStandardMaterial({metalness:.12,roughness:.58,...o});
  return shared={fus:S({...f,roughness:1}),wing:S({map:wing}),grey:S({map:plain}),dark:S({color:0x14171b,roughness:.5}),metal:S({color:0x7d7a76,metalness:.75,roughness:.42}),
    black:new THREE.MeshBasicMaterial({color:0x020203}),mis:S({map:mis,roughness:.5}),misDark:S({color:0x3b4046,roughness:.6}),glass:S({color:0x050709,roughness:.08,metalness:.3})}}
const mesh=(g,m,o)=>{const x=new THREE.Mesh(g,m);x.castShadow=x.receiveShadow=true;if(o)x.position.copy(o);return x};

function engine(m){const g=new THREE.Group();
  const prof=[[-3,.33],[-2.7,.42],[-2,.5],[-.5,.6],[1,.63],[2.1,.6],[2.55,.545],[2.62,.5],[2.55,.455],[2.2,.43],[1.5,.43]];
  const lat=new THREE.LatheGeometry(prof.map(([y,r])=>new THREE.Vector2(r,y)),36);lat.rotateZ(-Math.PI/2);
  g.add(mesh(lat,Object.assign(m.grey.clone(),{side:THREE.DoubleSide})));
  const fan=new THREE.Mesh(new THREE.CircleGeometry(.44,32),m.black);fan.rotation.y=Math.PI/2;fan.position.x=1.6;g.add(fan);
  const lip=mesh(new THREE.TorusGeometry(.52,.05,10,40),m.metal);lip.rotation.y=Math.PI/2;lip.position.x=2.57;g.add(lip);
  const cone=mesh(new THREE.ConeGeometry(.15,.5,20),m.metal);cone.rotation.z=-Math.PI/2;cone.position.x=1.85;g.add(cone);
  const noz=mesh(new THREE.CylinderGeometry(.36,.27,.7,28,1,true),Object.assign(m.metal.clone(),{side:THREE.DoubleSide}));noz.rotation.z=-Math.PI/2;noz.position.x=-3.1;g.add(noz);
  const b=new THREE.Mesh(new THREE.CircleGeometry(.3,24),m.black);b.rotation.y=-Math.PI/2;b.position.x=-3.2;g.add(b);
  return g}

export function makeMissile(){const m=mats(),g=new THREE.Group();
  // 6.3 m long; wedge nose, flat-bottomed body
  const K=[[0,-.1,.02,.02,.02],[.25,-.09,.13,.09,.08],[.8,-.05,.24,.19,.16],[1.5,0,.31,.29,.25],[2.2,0,.315,.315,.29],[4.6,0,.315,.315,.29],[5.5,.02,.27,.28,.23],[6.1,.05,.19,.2,.15],[6.3,.05,.16,.17,.12]];
  const rs=[];for(let i=0;i<=44;i++){const k=catmull(K,i/44*6.3);rs.push(ring(3.15-k[0],k[1],k[2],k[3],k[4],lerp(2.1,3.2,smooth(k[0],.2,2)),32))}
  g.add(mesh(loft(rs),m.mis));
  const noz=new THREE.Mesh(new THREE.CircleGeometry(.12,20),m.black);noz.rotation.y=-Math.PI/2;noz.position.set(-3.16,.07,0);g.add(noz);
  const wings=[1,-1].map(sg=>{const p=new THREE.Group();p.position.set(.35,-.3,sg*.1);
    const w=mesh(surface([{x:.28,y:0,z:0,c:.56,t:.09},{x:-.42,y:0,z:sg*1.72,c:.34,t:.08}]),m.misDark);p.add(w);g.add(p);return p});
  const tails=[1,-1].map(sg=>{const p=new THREE.Group();p.position.set(-2.45,.02,sg*.2);p.add(mesh(surface([{x:.25,y:0,z:0,c:.5,t:.07},{x:0,y:0,z:sg*.72,c:.32,t:.07}]),m.misDark));g.add(p);return p});
  const fin=new THREE.Group();fin.position.set(-2.45,.22,0);fin.add(mesh(surface([{x:.25,y:0,z:0,c:.5,t:.07},{x:0,y:.72,z:0,c:.32,t:.07}],{vertical:true}),m.misDark));g.add(fin);
  const inlet=new THREE.Group();inlet.position.set(-1.55,.24,0);
  const ir=[];for(let i=0;i<=8;i++){const k=i/8;ir.push(ring(.32-k*1.1,.0,.17*(1-.5*k*k),.27*(1-k*k)+.02,.05,2.6,20))}inlet.add(mesh(loft(ir),m.mis));
  const im=new THREE.Mesh(new THREE.CircleGeometry(.12,20),m.black);im.rotation.y=Math.PI/2;im.position.set(.33,.12,0);im.scale.set(1.05,1,1);inlet.add(im);g.add(inlet);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0xffa45a,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));glow.position.set(-3.35,.07,0);g.add(glow);
  // deploy: tail and wing 0..1, engine 0..1
  g.userData.set=(tail,wing,eng)=>{const w=outBack(wing),tl=outBack(tail);
    wings.forEach((p,i)=>{const s=i?-1:1;p.rotation.y=-s*lerp(1.5,.1,w);p.position.y=lerp(-.27,-.31,w)});
    tails.forEach((p,i)=>{const s=i?-1:1;p.rotation.x=s*lerp(1.5,.12,tl);p.position.y=lerp(.22,.02,tl);p.position.z=s*lerp(.29,.2,tl)});
    fin.rotation.x=lerp(1.45,0,tl);fin.position.y=lerp(.27,.22,tl);fin.scale.y=lerp(.42,1,tl);
    inlet.position.y=lerp(-.04,.25,outBack(eng*2));glow.scale.setScalar(.001+1.1*eng);glow.material.opacity=.9*eng};
  g.userData.set(0,0,0);return g}
let _glow;export function glowTex(){return _glow??=tex(canvas(128,128,(g)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.2,'rgba(255,255,255,.55)');r.addColorStop(.5,'rgba(255,255,255,.13)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)}))}

export function makeB52({missiles=true}={}){const m=mats(),g=new THREE.Group();
  //      s   cy    halfW top  bottom exp
  const F=[[0,-.72,.03,.03,.03,2],[.35,-.7,.42,.4,.42,2],[1.2,-.6,.82,.78,.82,2.05],[2.4,-.42,1.13,1.12,1.18,2.15],[3.1,-.3,1.25,1.36,1.38,2.25],[4,-.12,1.36,1.76,1.6,2.4],[5,0,1.42,1.86,1.74,2.6],[7,0,1.5,1.86,1.84,3],[12,0,1.52,1.85,1.88,3.3],[29,0,1.52,1.85,1.85,3.3],[35,.05,1.42,1.8,1.55,3],[41,.25,1.15,1.55,1.05,2.6],[46,.45,.82,1.2,.65,2.3],[48.3,.5,.62,.95,.5,2.2],[49,.5,.42,.7,.35,2.1]];
  const rs=[];for(let i=0;i<=110;i++){const s=L*i/110,k=catmull(F,s);rs.push(ring(X(s),k[1],k[2],k[3],k[4],k[5]))}
  g.add(mesh(loft(rs),m.fus));
  // wings
  for(const sg of[1,-1]){const secs=[];for(let i=0;i<=18;i++)secs.push(wingAt(sg*28.2*i/18));const tip=wingAt(sg*28.7);secs.push({...tip,x:tip.x-.5,c:2.6,t:.03});
    g.add(mesh(surface(secs,{n:18}),m.wing))}
  // tail
  for(const sg of[1,-1])g.add(mesh(surface([{x:X(39.2),y:.75,z:0,c:7,t:.1},{x:X(44.6),y:.95,z:sg*8.3,c:2.7,t:.08},{x:X(45.3),y:.96,z:sg*8.5,c:1.9,t:.03}]),m.grey));
  g.add(mesh(surface([{x:X(37.5),y:1.2,z:0,c:9.2,t:.09},{x:X(40),y:3.2,z:0,c:7.2,t:.09},{x:X(44.6),y:8.1,z:0,c:3.7,t:.09},{x:X(45.2),y:8.35,z:0,c:2.6,t:.04}],{vertical:true}),m.grey));
  // nose sensor blisters and spine antennas
  for(const sg of[1,-1]){const b=mesh(new THREE.SphereGeometry(.42,24,18),m.grey,v3(X(2.4),-1.35,sg*.62));b.scale.set(1.5,1,.9);g.add(b);
    const w=mesh(new THREE.SphereGeometry(.22,18,14),m.glass,v3(X(1.92),-1.38,sg*.62));g.add(w)}
  for(const s of[9.5,14.5,18])g.add(mesh(new THREE.SphereGeometry(.35,18,10).scale(1.4,.6,1),m.grey,v3(X(s),1.83,0)));
  // engines
  for(const sg of[1,-1])for(const z of[10.5,18.4]){const w=wingAt(sg*z),e=new THREE.Group();const ex=w.x+2.6,ey=w.y-1.75;
    for(const d of[-.62,.62]){const n=engine(m);n.position.z=d;e.add(n)}
    const fair=mesh(new THREE.SphereGeometry(1,20,14).scale(2.9,.55,.42),m.grey,v3(-.2,.1,0));e.add(fair);
    e.position.set(ex,ey,sg*z);g.add(e);
    g.add(mesh(surface([{x:ex+1.2,y:ey+.3,z:sg*z,c:5.6,t:.06},{x:w.x+.4,y:w.y-.05,z:sg*z,c:6,t:.05}],{vertical:true}),m.grey))}
  // external tanks
  for(const sg of[1,-1]){const w=wingAt(sg*25);const t=[];for(let i=0;i<=20;i++){const k=i/20,r=.46*Math.pow(Math.sin(Math.PI*Math.pow(k,.75)),.6)+.01;t.push(ring(3.1-6.2*k,0,r,r,r,2,20))}
    const p=mesh(loft(t),m.grey,v3(w.x+.6,w.y-1.25,sg*25));g.add(p);g.add(mesh(surface([{x:w.x+1.4,y:w.y-1.1,z:sg*25,c:2.4,t:.07},{x:w.x,y:w.y,z:sg*25,c:2.4,t:.06}],{vertical:true}),m.grey))}
  // missile pylons: two clusters of three on each side
  const slots=[];
  for(const sg of[1,-1]){const z=sg*5.7,w=wingAt(z),py=w.y-1.35;
    const beam=[];for(const[s,hh]of[[0,.05],[.6,.2],[2,.27],[11.5,.27],[13.2,.12]])beam.push(ring(w.x+4.1-s,py,.17,hh,hh,3,16));g.add(mesh(loft(beam),m.grey,v3(0,0,z)));
    g.add(mesh(surface([{x:w.x+.6,y:py+.1,z,c:7.4,t:.05},{x:w.x-.5,y:w.y,z,c:7,t:.05}],{vertical:true}),m.grey));
    for(const cx of[w.x+1.1,w.x-5.6])for(const[dy,dz,rx]of[[-.66,0,0],[-.1,.62,-1.05],[-.1,-.62,1.05]]){const p=v3(cx,py+dy,z+dz);
      if(missiles){const q=makeMissile();q.position.copy(p);q.rotation.x=rx;g.add(q);slots.push({m:q,p,rx,sg})}else slots.push({p,rx,sg})}}
  g.userData.slots=slots;return g}
