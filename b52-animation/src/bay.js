import * as THREE from 'three';
import {V,curve,ss} from './util.js';
// Bomb bay: an opening cut in the belly, two hinged doors, a lit interior and racked display bombs.
export const BAY={z0:-4.6,z1:4.6,w:.98};
const belly=x=>-1.95*(1-(Math.abs(x)/1.52)**2.7)**(1/2.7),HY=belly(BAY.w);
export function cutBelly(mat){mat.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vL;').replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif(abs(vL.x)<${BAY.w}&&vL.y<-1.&&vL.z>${BAY.z0.toFixed(2)}&&vL.z<${BAY.z1.toFixed(2)})discard;`)}}
export function makeBay(doorSkin){
  const G=new THREE.Group(),{z0,z1,w}=BAY,L=z1-z0,mid=(z0+z1)/2,TOP=1.25;
  const std=(color,roughness=.6,metalness=.1,o={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...o});
  const wall=std('#a9aea4'),rib=std('#c3c7bd',.5,.2),steel=std('#575d5e',.4,.6),pipe=std('#8d9496',.3,.8),wire=std('#23272a',.8),olive=std('#4a5035',.78,.05),band=std('#c9a227',.5),red=std('#9c2f24',.6),inner=std('#b9beb4',.55,.15);
  const add=(g,m,x=0,y=0,z=0,p=G)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
  const box=(a,b,c,m,x,y,z,p)=>add(new THREE.BoxGeometry(a,b,c),m,x,y,z,p);
  const H=TOP-HY,cy=(TOP+HY)/2;
  for(const s of[1,-1]){box(.05,H,L,wall,s*(w+.02),cy,mid);
    for(const y of[-1.2,-.4,.4])box(.05,.05,L,rib,s*(w-.03),y,mid);
    const c=(r,m,x,y)=>{const o=add(new THREE.CylinderGeometry(r,r,L,12),m,x,y,mid);o.rotation.x=Math.PI/2};
    c(.035,pipe,s*(w-.1),-1.36);c(.02,wire,s*(w-.09),-1.05);c(.02,wire,s*(w-.09),-.98);c(.018,red,s*(w-.09),-.9);
    box(.05,.09,L,rib,s*(w+.0),HY+.03,mid)}
  box(2*w+.1,.05,L,wall,0,TOP,mid);
  for(const z of[z0,z1]){box(2*w+.1,H,.06,wall,0,cy,z);for(const x of[-.5,0,.5])box(.06,H-.1,.07,rib,x,cy,z-Math.sign(z)*.05)}
  for(const z of[z0-.03,z1-.03]){const S=new THREE.Shape();S.moveTo(-w,HY+.05);for(let i=0;i<=24;i++){const x=-w+2*w*i/24;S.lineTo(x,belly(x))}S.lineTo(w,HY+.05);add(new THREE.ExtrudeGeometry(S,{depth:.06,bevelEnabled:false}),wall,0,0,z)}
  for(let i=1;i<14;i++){const z=z0+i*L/14;for(const s of[1,-1])box(.1,H,.045,rib,s*(w-.05),cy,z);box(2*w,.1,.045,rib,0,TOP-.06,z)}
  // racks and bombs: three stations, three columns, three high
  const prof=[[-1.12,.001],[-1.1,.07],[-.6,.17],[-.3,.205],[.35,.21],[.7,.175],[.95,.1],[1.08,.045],[1.1,.001]];
  const lathe=p=>{const q=curve(p),a=[],n=48;for(let i=0;i<=n;i++){const z=p[0][0]+(p[p.length-1][0]-p[0][0])*i/n;a.push(new THREE.Vector2(Math.max(.001,q(z)),z))}const g=new THREE.LatheGeometry(a,32);g.rotateX(Math.PI/2);return g};
  const body=lathe(prof),ring=new THREE.CylinderGeometry(.19,.196,.055,32,1,true).rotateX(Math.PI/2),fin=new THREE.BoxGeometry(.52,.014,.34),lug=new THREE.BoxGeometry(.05,.09,.1);
  for(const z of[-2.95,0,2.95]){
    for(const x of[-.305,.305]){for(const dz of[-.42,.42])box(.06,2.75,.09,steel,x,-.12,z+dz);for(const y of[-1.32,-.6,.12,.84])box(.045,.09,.95,steel,x,y,z)}
    for(const x of[-.61,0,.61])for(const y of[-1.06,-.36,.34]){const b=new THREE.Group();b.position.set(x,y,z);b.scale.setScalar(1.12);G.add(b);
      add(body,olive,0,0,0,b);add(ring,band,0,0,.55,b);for(const a of[Math.PI/4,-Math.PI/4])add(fin,olive,0,0,-.95,b).rotation.z=a;for(const dz of[-.2,.2])add(lug,steel,0,.23,dz,b)}}
  // work lamps along both walls
  const glow=new THREE.MeshBasicMaterial({color:new THREE.Color(5,4.6,3.8)}),lamps=[];
  for(const z of[-3.9,-1.48,1.48,3.9])for(const s of[1,-1]){const o=box(.05,.07,.3,glow,s*(w-.1),-1.22,z);o.castShadow=false}
  for(const z of[-3.2,0,3.2]){const l=new THREE.PointLight('#ffe9c8',0,4.6,1.5);l.position.set(0,-1.62,z);G.add(l);lamps.push(l)}
  // doors: three panels a side, following the belly curve when closed
  const hinges=[];for(const s of[1,-1]){const h=new THREE.Group();h.position.set(s*w,HY,0);G.add(h);hinges.push([h,s]);
    const pts=[];for(let i=0;i<=14;i++){const x=.006+(w-.006)*i/14;pts.push([x,belly(x)])}
    const sh=(a,b)=>{const S=new THREE.Shape(),o=pts.map(([x,y])=>[s*(x-w),y-HY+a]),n=pts.map(([x,y])=>[s*(x-w),y-HY+b]).reverse();[...o,...n].forEach(([x,y],i)=>S[i?'lineTo':'moveTo'](x,y));return S};
    for(let k=0;k<3;k++){const len=L/3-.012,z=z0+k*L/3+.015;const ex=(S,l)=>new THREE.ExtrudeGeometry(S,{depth:l,bevelEnabled:false});
      add(ex(sh(0,.025),len),doorSkin,0,0,z,h);add(ex(sh(.026,.05),len-.08),inner,0,0,z+.04,h);
      for(let j=0;j<5;j++)add(ex(sh(.05,.11),.04),rib,0,0,z+.12+j*(len-.28)/4,h)}
    for(let k=0;k<6;k++)box(.07,.07,.22,steel,0,.03,z0+.6+k*L/6.6,h)}
  G.userData.set=(open,on)=>{const light=on*ss(0,.25,open);for(const[h,s]of hinges)h.rotation.z=s*1.75*open;lamps.forEach(l=>l.intensity=light*5);glow.color.setRGB(5*light+.02,4.6*light+.02,3.8*light+.02)};
  G.userData.set(0,0);return G}
