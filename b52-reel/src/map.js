// Paper-chart look for the globe and the theatre map, drawn from Natural Earth borders.
import * as THREE from 'three';
const D=Math.PI/180;
export const P={sea:'#7fa9b5',land:'#d9c7a0',line:'#8b7650',iraq:'#ecdcb6',ink:'#22211d',red:'#d63a16'};
function rings(f){const g=f.geometry;return g.type==='Polygon'?g.coordinates:g.coordinates.flat()}
function trace(g,rs,X,Y,wrap){for(const r of rs){let px=null;r.forEach(([a,b],i)=>{if(px!==null&&Math.abs(a-px)>180){px=a;g.moveTo(X(a),Y(b));return}px=a;i?g.lineTo(X(a),Y(b)):g.moveTo(X(a),Y(b))})}}

export function makeGlobe(world){const c=document.createElement('canvas');c.width=8192;c.height=4096;const g=c.getContext('2d');const X=l=>(l+180)/360*8192,Y=l=>(90-l)/180*4096;
  g.fillStyle=P.sea;g.fillRect(0,0,8192,4096);
  g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=2.5;for(let i=0;i<=36;i++){g.beginPath();g.moveTo(i*8192/36,0);g.lineTo(i*8192/36,4096);g.stroke()}for(let i=1;i<18;i++){g.beginPath();g.moveTo(0,i*4096/18);g.lineTo(8192,i*4096/18);g.stroke()}
  g.lineJoin='round';for(const f of world.features){g.beginPath();trace(g,rings(f),X,Y);const n=f.properties.name;g.fillStyle=n==='Iraq'?P.red:n==='Antarctica'?'#e9e4d6':P.land;g.fill('evenodd');g.strokeStyle='rgba(120,98,60,.75)';g.lineWidth=2.5;g.stroke()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  const s=new THREE.Scene();s.background=new THREE.Color('#173f4a');
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,128,96),new THREE.ShaderMaterial({uniforms:{t:{value:t}},vertexShader:`varying vec2 u;varying vec3 n,w;void main(){u=uv;n=normalize(position);w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 u;varying vec3 n,w;uniform sampler2D t;void main(){vec3 c=texture2D(t,u).rgb;vec3 v=normalize(cameraPosition-w);float f=max(dot(n,v),0.);c*=.34+.72*pow(f,.55);c+=vec3(.35,.6,.66)*pow(1.-f,3.5)*.45;gl_FragColor=vec4(c,1.);}`}));s.add(m);
  const h=new THREE.Mesh(new THREE.SphereGeometry(1.16,64,48),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,vertexShader:`varying vec3 n,w;void main(){n=normalize(position);w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 n,w;void main(){float f=max(-dot(n,normalize(cameraPosition-w)),0.);gl_FragColor=vec4(.42,.72,.78,pow(f*1.75,3.)*.55);}`}));s.add(h);return s}
export const ll=(lon,lat,r=1)=>new THREE.Vector3(r*Math.cos(lat*D)*Math.cos(lon*D),r*Math.sin(lat*D),-r*Math.cos(lat*D)*Math.sin(lon*D));

const LON0=31,LON1=55,LAT0=23,LAT1=47,K=Math.cos(33*D);
export const CH=(lon,lat,h=0)=>new THREE.Vector3((lon-43)*K,h,-(lat-33));
export function makeChart(world){const w=3072,s=w/((LON1-LON0)*K),hgt=Math.round((LAT1-LAT0)*s),c=document.createElement('canvas');c.width=w;c.height=hgt;const g=c.getContext('2d');const X=l=>(l-LON0)*K*s,Y=l=>(LAT1-l)*s;
  g.fillStyle=P.sea;g.fillRect(0,0,w,hgt);g.lineJoin='round';
  const near=world.features.filter(f=>rings(f).some(r=>r.some(([a,b])=>a>LON0-2&&a<LON1+2&&b>LAT0-2&&b<LAT1+2)));
  for(const f of near){g.beginPath();trace(g,rings(f),X,Y);g.fillStyle=P.land;g.fill('evenodd')}
  // paper tooth and soft relief
  let sd=9;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let i=0;i<2600;i++){const a=r()*w,b=r()*hgt,q=20+r()*150;const gr=g.createRadialGradient(a,b,0,a,b,q);const d=r()<.5;gr.addColorStop(0,d?'rgba(110,80,35,.05)':'rgba(255,245,215,.055)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(a-q,b-q,q*2,q*2)}
  const iq=near.find(f=>f.properties.name==='Iraq');g.save();g.beginPath();trace(g,rings(iq),X,Y);g.fillStyle='rgba(255,244,212,.62)';g.fill();g.clip();g.beginPath();trace(g,rings(iq),X,Y);g.strokeStyle='rgba(214,58,22,.30)';g.lineWidth=36;g.stroke();g.restore();
  for(const f of near){g.beginPath();trace(g,rings(f),X,Y);g.strokeStyle=P.line;g.lineWidth=4;g.setLineDash([18,8]);g.stroke();g.setLineDash([])}
  g.beginPath();trace(g,rings(iq),X,Y);g.strokeStyle=P.red;g.lineWidth=7;g.stroke();
  g.strokeStyle='rgba(40,60,70,.20)';g.lineWidth=2;for(let l=LON0;l<=LON1;l+=1){g.beginPath();g.moveTo(X(l),0);g.lineTo(X(l),hgt);g.stroke()}for(let l=LAT0;l<=LAT1;l+=1){g.beginPath();g.moveTo(0,Y(l));g.lineTo(w,Y(l));g.stroke()}
  // rivers, simplified
  g.strokeStyle='#6d9fb0';g.lineWidth=7;g.lineCap='round';for(const R of[[[42.4,37.1],[43.1,36.35],[43.3,35.5],[43.8,34.6],[44.4,33.3],[45.8,32.5],[46.6,31.8],[47.4,31],[48.5,29.95]],[[38.9,35.9],[40.2,35.3],[41,34.4],[42.4,34],[43.3,33.4],[44.2,32.5],[45.3,31.3],[46.3,31],[47.4,31]]]){g.beginPath();R.forEach(([a,b],i)=>{if(!i)g.moveTo(X(a),Y(b));else{const p=R[i-1];g.quadraticCurveTo(X(p[0])+(i%2?14:-14),Y(p[1])+20,X((p[0]+a)/2),Y((p[1]+b)/2));g.lineTo(X(a),Y(b))}});g.stroke()}
  const T=(t,lon,lat,z,sp)=>{g.font=`600 ${z}px "Barlow Condensed"`;g.letterSpacing=sp+'px';g.fillStyle='rgba(70,56,32,.62)';g.textAlign='center';g.fillText(t,X(lon),Y(lat))};
  T('Iraq',42.1,32.55,120,14);T('Saudi Arabia',43.4,27.6,110,12);T('Syria',38.3,34.9,76,8);T('Iran',50.2,33.6,110,12);T('Jordan',36.8,31.1,56,4);T('Kuwait',47.55,29.2,44,2);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;const W=(LON1-LON0)*K,H=LAT1-LAT0;const sc=new THREE.Scene();sc.background=new THREE.Color(P.land);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:t}));m.rotation.x=-Math.PI/2;m.position.set(((LON0+LON1)/2-43)*K,0,-((LAT0+LAT1)/2-33));sc.add(m);return sc}
export const miles=(a,b)=>{const p=a[1]*D,q=b[1]*D,d=(b[0]-a[0])*D;return 3958.8*Math.acos(Math.sin(p)*Math.sin(q)+Math.cos(p)*Math.cos(q)*Math.cos(d))};
