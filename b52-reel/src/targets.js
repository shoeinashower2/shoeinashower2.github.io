// Two stylised target sites: a thermal power plant and a telephone exchange.
import * as THREE from 'three';
import {rng,v3} from './util.js';
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,metalness:.05,...o});
function facade(seed,base,win,ind){const r=rng(seed),c=document.createElement('canvas'),e=document.createElement('canvas');c.width=e.width=512;c.height=e.height=256;const g=c.getContext('2d'),h=e.getContext('2d');g.fillStyle=base;g.fillRect(0,0,512,256);h.fillStyle='#000';h.fillRect(0,0,512,256);
  for(let i=0;i<500;i++){g.fillStyle=`rgba(0,0,0,${r()*.06})`;g.fillRect(r()*512,r()*256,3+r()*20,20+r()*120)}
  if(ind){for(let x=0;x<512;x+=8){g.fillStyle='rgba(0,0,0,.13)';g.fillRect(x,0,3,256)}g.fillStyle='rgba(60,70,80,.5)';g.fillRect(0,232,512,24);for(let x=0;x<16;x++){g.fillStyle='#2a3037';g.fillRect(x*32+3,34,26,26);if(r()<win){h.fillStyle='#ffc27a';h.globalAlpha=.4+r()*.5;h.fillRect(x*32+3,34,26,26);h.globalAlpha=1}}}
  else for(let y=0;y<4;y++)for(let x=0;x<16;x++){g.fillStyle='#22282e';g.fillRect(x*32+7,y*64+16,18,32);if(r()<win){h.fillStyle=r()<.7?'#ffc27a':'#cfe0ff';h.globalAlpha=.4+r()*.6;h.fillRect(x*32+7,y*64+16,18,32);h.globalAlpha=1}}
  const t=x=>{const q=new THREE.CanvasTexture(x);q.colorSpace=THREE.SRGBColorSpace;q.wrapS=q.wrapT=THREE.RepeatWrapping;q.anisotropy=8;return q};return{map:t(c),emissiveMap:t(e)}}
function site(){const g=new THREE.Group(),em=[],lamps=[];
  const add=(geo,m,x,y,z,ry=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=ry;o.castShadow=o.receiveShadow=true;g.add(o);return o};
  const box=(w,h,d,m,x,z,y=0)=>add(new THREE.BoxGeometry(w,h,d),m,x,y+h/2,z);
  const cyl=(a,b,h,m,x,z,y=0,n=36)=>add(new THREE.CylinderGeometry(a,b,h,n),m,x,y+h/2,z);
  const bld=(w,h,d,x,z,seed,base='#a39b8d',win=.45,ind=0)=>{const f=facade(seed,base,win,ind);const mk=(l)=>{const a=f.map.clone(),b=f.emissiveMap.clone();const ry=ind?1:h/14,rx=l/(ind?64:32);a.repeat.set(rx,ry);b.repeat.set(rx,ry);const m=new THREE.MeshStandardMaterial({map:a,emissiveMap:b,emissive:0xffffff,emissiveIntensity:1.5,roughness:.9});em.push(m);return m};const s=mk(d),t=mk(w),r=M(0x6f6a61);const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),[s,s,r,r,t,t]);o.position.set(x,h/2,z);o.castShadow=o.receiveShadow=true;g.add(o);const rr=rng(seed+5);for(let i=0;i<5;i++)box(2+rr()*4,1.5+rr()*2,2+rr()*4,r,x+(rr()-.5)*w*.75,z+(rr()-.5)*d*.7,h);return o};
  // open lattice built from thin bars
  const lattice=(x,z,h,w0,w1,m,arms=[])=>{const P=[];const seg=Math.max(5,Math.round(h/6));const at=k=>{const w=w0+(w1-w0)*k;return[[-w,-w],[w,-w],[w,w],[-w,w]].map(q=>v3(q[0]/2,h*k,q[1]/2))};for(let i=0;i<seg;i++){const a=at(i/seg),b=at((i+1)/seg);for(let j=0;j<4;j++){const n=(j+1)%4;P.push([a[j],b[j],.16],[a[j],b[n],.09],[a[n],b[j],.09],[b[j],b[n],.09])}}
    for(const[y,l]of arms)P.push([v3(0,y,-l),v3(0,y,l),.22],[v3(0,y+2,0),v3(0,y,-l),.1],[v3(0,y+2,0),v3(0,y,l),.1]);
    const im=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,5),m,P.length),q=new THREE.Quaternion(),mt=new THREE.Matrix4();P.forEach(([a,b,r],i)=>{const d=b.clone().sub(a),l=d.length();q.setFromUnitVectors(v3(0,1,0),d.divideScalar(l));mt.compose(a.clone().add(b).multiplyScalar(.5),q,v3(r,l,r));im.setMatrixAt(i,mt)});im.position.set(x,0,z);im.castShadow=true;im.frustumCulled=false;g.add(im);return im};
  const lamp=(x,z,h=9)=>{cyl(.1,.14,h,steel,x,z,0,6);lamps.push([x,h,z])};
  const steel=M(0x7c838a,{metalness:.5,roughness:.5});
  const ground=(w,d,paint)=>{const c=document.createElement('canvas');c.width=c.height=2048;const q=c.getContext('2d'),r=rng(4);q.fillStyle='#7c766d';q.fillRect(0,0,2048,2048);paint(q,2048/w,r);for(let i=0;i<5000;i++){q.fillStyle=`rgba(${r()<.5?'0,0,0':'255,235,200'},${r()*.07})`;const s=4+r()*40;q.fillRect(r()*2048,r()*2048,s,s*r())}
    // feather the edge into the terrain
    const a=document.createElement('canvas');a.width=a.height=256;const k=a.getContext('2d'),gr=k.createRadialGradient(128,128,88,128,128,127);gr.addColorStop(0,'#fff');gr.addColorStop(1,'#000');k.fillStyle=gr;k.fillRect(0,0,256,256);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;const o=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({map:t,alphaMap:new THREE.CanvasTexture(a),transparent:true,roughness:1}));o.rotation.x=-Math.PI/2;o.receiveShadow=true;g.add(o)};
  const finish=()=>{const p=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(lamps.flat(),3));const c=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),gr=q.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'#fff');gr.addColorStop(.18,'rgba(255,225,170,.8)');gr.addColorStop(1,'rgba(255,180,90,0)');q.fillStyle=gr;q.fillRect(0,0,64,64);
    const m=new THREE.PointsMaterial({map:new THREE.CanvasTexture(c),size:7,color:new THREE.Color(3,2.2,1.3),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});g.add(new THREE.Points(p,m));
    g.userData.power=k=>{em.forEach(e=>e.emissiveIntensity=1.6*k);m.opacity=k};g.userData.power(1);return g};
  return{g,box,cyl,bld,lattice,lamp,ground,finish,steel,add}}

export function powerPlant(){const s=site(),{box,cyl,bld,lattice,lamp,steel}=s;const con=M(0x9b948a),tank=M(0xb9b6ae,{metalness:.25,roughness:.55}),red=M(0x9c3a2a),dk=M(0x4d5054);
  s.ground(620,620,(q,k,r)=>{const R=(x,z,w,d,c)=>{q.fillStyle=c;q.fillRect((x+310)*k,(z+310)*k,w*k,d*k)};R(-150,-120,300,240,'#8a867d');R(-310,128,620,12,'#3c3b3a');R(-172,-310,11,620,'#3c3b3a');R(40,30,105,80,'#706f6b')});
  bld(120,30,34,-40,-20,21,'#8f979b',.75,1);bld(120,18,22,-40,10,22,'#a39a88',.6,1);bld(44,14,20,-110,75,24,'#ada492',.5);bld(30,10,18,-55,85,26,'#a0988a',.5);
  for(let i=0;i<4;i++){const x=-88+i*32;box(22,40,24,dk,x,-54);for(let j=0;j<5;j++)box(23,.7,25,steel,x,-54,6+j*7.5);cyl(2.6,4.1,92,con,x,-84);for(const h of[70,80,89])cyl(3.05,3.1,3.4,red,x,-84,h);box(5,4,22,steel,x,-73,18)}
  for(const[x,z,r]of[[62,-80,15],[100,-80,15],[62,-42,15],[100,-42,15],[134,-62,11]]){cyl(r,r,15,tank,x,z);cyl(.5,r,2.4,tank,x,z,15);cyl(r+.15,r+.15,.5,steel,x,z,9)}
  // switchyard
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){const x=52+i*16,z=42+j*17;box(5,4.4,3.6,dk,x,z);for(const d of[-1.4,0,1.4])cyl(.2,.32,2.8,con,x+d,z,4.4,8)}
  for(let j=0;j<4;j++){lattice(46,42+j*17-8,17,1.6,1,steel);lattice(140,42+j*17-8,17,1.6,1,steel);box(94,.8,.8,steel,93,42+j*17-8,16.5)}
  for(let i=0;i<5;i++)lattice(185+i*85,60+i*26,42,8,1.6,steel,[[27,9],[33,7.5],[39,6]]);
  for(let i=0;i<13;i++)lamp(-155+i*25,120);for(let i=0;i<9;i++)lamp(-162,-120+i*28);for(let i=0;i<7;i++)lamp(-100+i*36,34);for(let i=0;i<6;i++)lamp(48+i*18,-18);
  return s.finish()}

export function exchange(){const s=site(),{box,cyl,bld,lattice,lamp,steel,g}=s;const wh=M(0xc9c6bf,{roughness:.5,side:THREE.DoubleSide}),red=M(0xa03c2b,{roughness:.6});
  s.ground(420,420,(q,k)=>{const R=(x,z,w,d,c)=>{q.fillStyle=c;q.fillRect((x+210)*k,(z+210)*k,w*k,d*k)};R(-80,-60,160,130,'#8a867d');R(-210,74,420,12,'#3b3a39');R(88,-210,10,420,'#3b3a39')});
  bld(56,26,26,-14,0,41,'#b1a895',.55);bld(30,16,24,32,2,42,'#a59c8b',.5);bld(24,9,16,-55,38,43,'#a0988a',.4);
  const r=rng(77);for(let i=0;i<26;i++){const a=r()*6.283,d=125+r()*70;const x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.abs(z-80)<20||Math.abs(x-93)<18||z>90||x>105)continue;box(12+r()*14,5+r()*7,10+r()*12,M(0x8d8372),x,z)}
  const mast=new THREE.Group();mast.position.set(30,0,-30);g.add(mast);{const a=lattice(0,0,74,9,1.8,red),b=cyl(.12,.2,12,steel,0,0,74,6);mast.add(a,b)}g.userData.mast=mast;
  for(const[y,a]of[[44,.4],[52,2.2],[60,-1.1],[66,1]]){const d=new THREE.Mesh(new THREE.SphereGeometry(2.6,24,12,0,6.283,0,.75),wh);d.position.set(Math.cos(a)*3.4,y,Math.sin(a)*3.4);d.rotation.set(0,-a,Math.PI/2);d.castShadow=true;mast.add(d)}
  for(const[x,z,k]of[[-52,-34,1],[-24,-38,.7]]){const p=new THREE.Group();const d=new THREE.Mesh(new THREE.SphereGeometry(12,40,18,0,6.283,0,.72),wh);d.scale.setScalar(k);d.position.y=-10*k;d.rotation.x=Math.PI;d.position.y=12*k;d.castShadow=true;p.add(d);const f=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,7*k),steel);f.position.y=4*k;p.add(f);p.position.set(x,12*k,z);p.rotation.z=.75;g.add(p);cyl(.9*k,1.8*k,11*k,steel,x,z)}
  for(let i=0;i<9;i++)lamp(-90+i*22,68,8);for(let i=0;i<6;i++)lamp(82,-90+i*28,8);for(let i=0;i<5;i++)lamp(-50+i*22,24,7);
  return s.finish()}
