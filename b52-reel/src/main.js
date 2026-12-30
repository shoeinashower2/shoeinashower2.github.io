import * as THREE from 'three';
import {clamp,lerp,prog,smooth,outCubic,wob,v3,rng} from './util.js';
import {makeB52,makeMissile,wingAt} from './aircraft.js';
import {SUN,skyU,skyDome,makeBackdrop,makeDesert,makeFX,explosion,makeComposer} from './world.js';
import {powerPlant,exchange} from './targets.js';
import {makeGlobe,makeChart,ll,CH,miles,P} from './map.js';

const W=1080,H=1920,CDN='https://cdn.jsdelivr.net/npm/';
export const DURATION=51;
const out=document.getElementById('c'),o=out.getContext('2d',{willReadFrequently:true});
for(const w of[500,600,700]){const f=new FontFace('Barlow Condensed',`url(${CDN}@fontsource/barlow-condensed@5.1.1/files/barlow-condensed-latin-${w}-normal.woff2)`,{weight:w});document.fonts.add(await f.load())}
const topo=await(await fetch(CDN+'world-atlas@2.0.2/countries-50m.json')).json();
const world=topojson.feature(topo,topo.objects.countries);

const R=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});R.setPixelRatio(1);R.setSize(W,H);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;
const {comp,rp,bloom,fin}=makeComposer(R,W,H);const back=makeBackdrop(R);
const cam=new THREE.PerspectiveCamera(40,W/H,.3,30000);
const env=(()=>{const s=new THREE.Scene();s.add(skyDome());const p=new THREE.PMREMGenerator(R);return p.fromScene(s,.02,.1,1000).texture})();

function lit(shadow,ext,key=3.5){const s=new THREE.Scene();s.environment=env;s.environmentIntensity=.8;s.background=back.rt.texture;
  const k=new THREE.DirectionalLight(0xffd0a4,key);k.position.copy(SUN).multiplyScalar(ext*2);k.castShadow=shadow;k.shadow.mapSize.set(4096,4096);Object.assign(k.shadow.camera,{left:-ext,right:ext,top:ext,bottom:-ext,near:1,far:ext*4});k.shadow.bias=-.0006;k.shadow.normalBias=.05;s.add(k,k.target);
  const f=new THREE.DirectionalLight(0x9fb0cc,.55);f.position.set(-.4,-.5,.8);s.add(f);s.userData.key=k;return s}

// ---- air scene
const air=lit(true,34);const lead=makeB52();air.add(lead);const wing=[[-130,-16,150],[-210,14,-150],[-420,6,40]].map(p=>{const b=makeB52();b.position.set(...p);b.traverse(m=>m.castShadow=m.receiveShadow=false);air.add(b);return b});
const slots=lead.userData.slots;const home=slots.map(s=>s.p.clone());
// ---- desert cruise
const des=lit(false,20);const sand=makeDesert();des.add(sand);const cruise=[0,1,2].map(()=>{const m=makeMissile();m.userData.set(1,1,1);des.add(m);return m});
// ---- target sites
const fx=makeFX();const site=(make,ext,flat)=>{const s=lit(true,ext,3);s.fog=new THREE.FogExp2(0x6e6468,.00042);const g=make();s.add(g);const d=makeDesert({flat});s.add(d);const m=[0,1,2,3,4,5].map(()=>{const q=makeMissile();q.userData.set(1,1,1);s.add(q);return q});
  const L=[0,1,2,3,4,5].map(()=>{const l=new THREE.PointLight(0xffb27c,0,700,1.4);s.add(l);return l});return{s,g,d,m,L}};
const plant=site(powerPlant,230,430),exch=site(exchange,150,330);
// ---- maps
const globe=makeGlobe(world),chart=makeChart(world);

const look=(p,t,fov=40,roll=0)=>{cam.fov=fov;cam.near=.3;cam.far=30000;cam.position.copy(p);cam.up.set(0,1,0);cam.lookAt(t);cam.rotateZ(roll);cam.updateProjectionMatrix();cam.updateMatrixWorld()};
const setView=(s,{chart=0,exp=1,flash=0,b=.34}={})=>{rp.scene=s;rp.camera=cam;fin.uniforms.uChart.value=chart;fin.uniforms.uExp.value=exp;fin.uniforms.uFlash.value=flash;bloom.enabled=!chart;bloom.strength=b};
const sky=(T,cloud=1,night=0)=>{back.u.uCloud.value=cloud;skyU.uNight.value=night;back.u.uOff.value.set(T*230+900,0,T*6+2600);back.render(cam)};

// ---- 2D overlay
const F=(w,s)=>`${w} ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`;
function text(s,x,y,size,{w=700,c='#fff',a=1,sh=true,al='left'}={}){if(a<=0)return;o.save();o.globalAlpha=a;o.font=F(w,size);o.textAlign=al;o.textBaseline='alphabetic';if(sh){o.shadowColor='rgba(0,0,0,.62)';o.shadowBlur=size*.28;o.shadowOffsetY=3}o.fillStyle=c;o.fillText(s,x,y);o.restore()}
// headline lines rise in one after another
function cap(t,a,b,lines,{y=330,size=112,sub=[],dark=false,subSize=54}={}){if(t<a||t>b)return;const c=dark?P.ink:'#fff',fade=1-smooth(t,b-.22,b);
  lines.forEach((l,i)=>{const k=outCubic(prog(t,a+i*.13,a+i*.13+.38));text(l,80,y+i*size*.96+(1-k)*46,size,{a:k*fade,c,sh:!dark})});
  const y2=y+(lines.length-1)*size*.96+subSize*1.5;sub.forEach((l,i)=>{const k=outCubic(prog(t,a+.45+i*.12,a+.85+i*.12));text(l,80,y2+i*subSize*1.18+(1-k)*24,subSize,{w:600,a:k*fade*.96,c,sh:!dark})})}
const px=p=>{const q=p.clone().project(cam);return[(q.x*.5+.5)*W,(-q.y*.5+.5)*H,q.z]};
function callout(p,x,y,l,k,{al='left'}={}){if(k<=0)return;const[a,b]=px(p),e=outCubic(k),mx=lerp(a,x+70,e),my=lerp(b,y-56,e);o.save();o.strokeStyle='#fff';o.lineWidth=3;o.shadowColor='rgba(0,0,0,.6)';o.shadowBlur=8;o.beginPath();o.moveTo(a,b);o.lineTo(mx,my);o.stroke();o.fillStyle='#ff5a26';o.beginPath();o.arc(a,b,10,0,7);o.fill();o.restore();
  l.forEach((s,i)=>text(s,x+(al==='left'?16:-16),y+(i?52:4)+(l.length>1?-6:14),i?44:58,{w:i?500:700,a:smooth(k,.5,1),al}))}

// ---- mission data
const LAUNCH=[40.4,30.45];
export const TG=[{p:[43.35,36.45],n:'Mosul',s:'power plants',al:'right'},{p:[42.75,36.2]},{p:[47.8,30.5],n:'Basra',s:'telephone exchange',al:'top'},{p:[44.4,35.4]},{p:[43.5,34.7]},{p:[44.35,33.35]},{p:[45.6,32.6]},{p:[43.1,33.45]}];
const share=[5,5,5,4,4,4,4,4];                 // 35 missiles over 8 targets (split is illustrative)
const TR=[];{const r=rng(31);share.forEach((n,i)=>{for(let j=0;j<n;j++){const a=v3(...CH(LAUNCH[0]+(r()-.5)*.5,LAUNCH[1]+(r()-.5)*.16).toArray()),b=CH(...TG[i].p),d=b.clone().sub(a),s=v3(-d.z,0,d.x).normalize(),k=(j-(n-1)/2)*.17+(r()-.5)*.12,m1=a.clone().addScaledVector(d,.33).addScaledVector(s,k*1.25),m2=a.clone().addScaledVector(d,.72).addScaledVector(s,k*1.0-(r()-.5)*.25);
  TR.push({c:new THREE.CatmullRomCurve3([a,m1,m2,b]).getSpacedPoints(70),d:r()*.16,i})}})}
const ROUTE=[[-93.66,32.5],[-75,36],[-50,38.5],[-25,37.5],[-6,35.95],[8,37.8],[20,35.2],[31,32.2],[34.6,27.6],[37.5,27.2],LAUNCH].map(p=>ll(p[0],p[1],1));
const RC=new THREE.CatmullRomCurve3(ROUTE).getSpacedPoints(260).map(p=>p.normalize().multiplyScalar(1.004));

function plane2D(x,y,a,s,c){o.save();o.translate(x,y);o.rotate(a);o.scale(s,s);o.fillStyle=c;o.strokeStyle='#fff';o.lineWidth=.9;o.lineJoin='round';o.beginPath();[[0,-10],[1.2,-7],[1.2,-3.5],[13,4.5],[13,6.2],[1.2,1.5],[.9,8],[4.6,11],[4.6,12.2],[0,11]].forEach(([u,v],i)=>i?o.lineTo(u,v):o.moveTo(u,v));[[-4.6,12.2],[-4.6,11],[-.9,8],[-1.2,1.5],[-13,6.2],[-13,4.5],[-1.2,-3.5],[-1.2,-7]].forEach(([u,v])=>o.lineTo(u,v));o.closePath();o.stroke();o.fill();o.restore()}

const resetMissiles=()=>slots.forEach((s,i)=>{s.m.visible=true;s.m.position.copy(home[i]);s.m.rotation.set(s.rx,0,0);s.m.userData.set(0,0,0)});
// free-fall, then glide, then powered flight, relative to the bomber
function release(s,i,u){if(u<=0)return;const d=Math.min(u,1.35);let y=-4.9*d*d,x=-1.1*d*d;if(u>1.35){const q=u-1.35;y-=13.2*(1-Math.exp(-q*.75))/.75*.95+3.2*q;x-=2.9*(1-Math.exp(-q*.6))/.6-Math.max(0,q-1.4)**2*2.4}
  s.m.position.copy(home[i]).add(v3(x,y,0));const pit=-.16*smooth(u,.2,1.6)+.12*smooth(u,2.4,4);s.m.rotation.set(s.rx*(1-smooth(u,.15,1.1))+.05*Math.sin(u*3)*Math.exp(-u*.6),0,pit);s.m.userData.set(prog(u,.55,.95),prog(u,1.05,1.65),smooth(u,2.3,2.9))}

function chartCam(k,z=1){const c=v3(lerp(.8,.95,k),0,lerp(-1.5,-1.6,k));look(v3(c.x,17.6*z,c.z+4.6*z),c,44)}
function drawTrails(g,{fade=1}={}){for(const t of TR){const k=clamp((g-t.d)/(1-t.d*1.0));if(k<=0)continue;const n=k*70;o.beginPath();for(let i=0;i<=Math.floor(n);i++){const[x,y]=px(t.c[i]);i?o.lineTo(x,y):o.moveTo(x,y)}const f=Math.floor(n),e=t.c[f].clone().lerp(t.c[Math.min(70,f+1)],n-f),[x,y]=px(e);o.lineTo(x,y);o.strokeStyle=`rgba(214,58,22,${.62*fade})`;o.lineWidth=3.2;o.stroke();if(k<1){o.fillStyle='#fff';o.strokeStyle=P.red;o.lineWidth=4;o.beginPath();o.arc(x,y,7,0,7);o.fill();o.stroke()}}}
function marks(k,hit){TG.forEach((t,i)=>{const e=outCubic(prog(k,i*.05,i*.05+.4));if(e<=0)return;const[x,y]=px(CH(...t.p));const h=hit?prog(hit,i*.2,i*.2+.55):0;
    o.save();o.translate(x,y);if(h>0){o.strokeStyle=P.red;o.globalAlpha=1-h;o.lineWidth=9*(1-h)+1;o.beginPath();o.arc(0,0,22+95*outCubic(h),0,7);o.stroke();o.globalAlpha=1;const s=lerp(1.9,1,outCubic(h));o.scale(s,s);o.fillStyle=P.red;o.beginPath();o.arc(0,0,23,0,7);o.fill();o.strokeStyle='#fff';o.lineWidth=6;o.lineCap='round';o.beginPath();o.moveTo(-9,-9);o.lineTo(9,9);o.moveTo(9,-9);o.lineTo(-9,9);o.stroke()}
    else{o.strokeStyle=P.ink;o.lineWidth=5;o.fillStyle='rgba(255,250,235,.85)';const r=20*e;o.beginPath();o.arc(0,0,r,0,7);o.fill();o.stroke();o.beginPath();o.moveTo(-r-9,0);o.lineTo(r+9,0);o.moveTo(0,-r-9);o.lineTo(0,r+9);o.lineWidth=3;o.stroke()}o.restore();
    if(t.n){const a=smooth(e,.5,1);if(t.al==='right'){text(t.n,x+44,y-14,62,{c:P.ink,a,sh:false});text(t.s,x+44,y+34,46,{w:600,c:P.ink,a,sh:false})}else{text(t.n,x+44,y-104,62,{c:P.ink,a,sh:false,al:'right'});text(t.s,x+44,y-56,46,{w:600,c:P.ink,a,sh:false,al:'right'})}}})}

// strikes: list of {t, p, s}; each missile flies its last seconds along dir
function strike(S,t,T,hits,dir,lean){fx.begin();let on=1;S.s.add(fx.mesh);
  hits.forEach((h,i)=>{const u=t-h.t,m=S.m[i],p=v3(...h.p),d=v3(...(h.d||dir)).normalize();m.visible=u<0&&u>-3;if(m.visible){m.position.copy(p).addScaledVector(d,u*175);m.position.y+=lean*u*u*9;const v=d.clone().multiplyScalar(175).add(v3(0,lean*u*18,0)).normalize();m.quaternion.setFromUnitVectors(v3(1,0,0),v)}
    const I=explosion(fx,u,{p:h.p,s:h.s,seed:i+3,smoke:h.k??1});S.L[i].position.set(h.p[0],h.p[1]+16*h.s,h.p[2]);S.L[i].intensity=I*52;S.d.userData.u.uBoom.value[i].set(h.p[0],h.p[1]+18*h.s,h.p[2],I*.05)});
  for(let i=hits.length;i<6;i++){S.m[i].visible=false;S.L[i].intensity=0}
  fx.end(cam);return hits.reduce((s,h)=>{const u=t-h.t;return s+(u>0?Math.exp(-u*3.2)*h.s:0)},0)}

const PH=[{t:.45,p:[-62,20,-54],s:1.5},{t:1.15,p:[100,8,-42],s:1.75},{t:1.8,p:[-20,16,-18],s:1.6},{t:2.55,p:[92,5,60],s:1.45},{t:3.2,p:[-110,8,-20],s:1.3}];

export const SHOTS=[
{n:'hook',a:0,b:4.4,f(t,T){resetMissiles();const k=smooth(t,0,4.4)*.55+t/4.4*.45;look(v3(lerp(80,37,k),lerp(13,-19,k),lerp(52,25,k)).add(v3(wob(T,1),wob(T,2),wob(T,3)).multiplyScalar(.25)),v3(lerp(-1,2,k),lerp(3,5,k),lerp(-2,1,k)),lerp(43,58,k),lerp(-.1,.3,k));sky(T);setView(air,{exp:1.12});
  cap(t,.15,4.3,['These bombers','struck Iraq without','crossing its border'],{y:300,size:116})}},
{n:'globe',a:4.4,b:10,f(t){const g=smooth(t,.35,4.9),i=g*260,f=Math.floor(i),head=RC[f].clone().lerp(RC[Math.min(260,f+1)],i-f);const lon=lerp(-88,36,g),lat=lerp(28,24,g);look(ll(lon,lat,lerp(4.35,3.1,smooth(t,3.4,5.6))),v3(0,lerp(.12,.2,g),0),36);setView(globe,{chart:1});
  this.over=()=>{o.beginPath();let pen=false;for(let j=0;j<=f;j++){const p=RC[j];if(p.clone().normalize().dot(cam.position.clone().sub(p).normalize())<.02){pen=false;continue}const[x,y]=px(p);pen?o.lineTo(x,y):o.moveTo(x,y);pen=true}const[hx,hy]=px(head);o.lineTo(hx,hy);o.lineWidth=13;o.strokeStyle='rgba(255,255,255,.9)';o.lineJoin='round';o.stroke();o.lineWidth=7;o.strokeStyle=P.red;o.stroke();
    const[bx,by]=px(RC[0]);const a0=1-smooth(t,1.5,2);if(a0>0){o.globalAlpha=a0;o.fillStyle='#fff';o.beginPath();o.arc(bx,by,11,0,7);o.fill();o.globalAlpha=1;text('Barksdale AFB, Louisiana',bx+4,by+70,50,{w:600,al:'center',a:a0})}
    const q=px(RC[Math.min(260,f+3)]),r=px(RC[Math.max(0,f-3)]);plane2D(hx,hy,Math.atan2(q[1]-r[1],q[0]-r[0])+Math.PI/2,4.4,'#1b2730');
    cap(t,.1,5.5,['Seven B-52Gs.','One secret mission.'],{y:300,sub:['Operation Senior Surprise, 16 January 1991']});
    const h=(14*g);text(`${h<13.95?Math.floor(h):'14+'} hours`,80,1500,150,{a:smooth(t,.5,.9)});text('to reach the launch point, refueling in the air',80,1566,50,{w:600,a:smooth(t,.5,.9)})}}},
{n:'missile',a:10,b:15.6,f(t,T){resetMissiles();const k=t/5.6,w=wingAt(5.7);look(v3(lerp(24,17,k),lerp(-6,-4.4,k),lerp(20,19.5,k)).add(v3(wob(T,4),wob(T,5),wob(T,6)).multiplyScalar(.07)),v3(lerp(7.2,8.1,k),lerp(2.1,1.7,k),5.6),lerp(40,38,k),.03);sky(T);setView(air,{exp:1.15});
  const m=home[0],q=x=>v3(m.x+x,m.y-.05,m.z+.25);
  this.over=()=>{cap(t,.1,5.5,['39 cruise missiles','under the wings'],{y:300,sub:['AGM-86C, used in combat for the first time']});
    callout(q(2.2),640,1430,['GPS guidance','plus inertial'],prog(t,1,1.5));callout(q(-.1),390,1610,['20 ft 9 in long','wings folded away'],prog(t,1.8,2.3));callout(q(-2.6),120,1430,['Jet engine','off until launch'],prog(t,2.6,3.1))}}},
{n:'drop',a:15.6,b:20.1,f(t,T){resetMissiles();[[0,.55],[6,1.55],[3,2.6],[9,3.5]].forEach(([i,d])=>release(slots[i],i,t-d));const k=t/4.5;look(v3(lerp(29,27,k),lerp(-8,-10,k),lerp(22,27,k)).add(v3(wob(T,7),wob(T,8),wob(T,9)).multiplyScalar(.12)),v3(6,lerp(1.2,-1.5,smooth(t,.6,3)),4.6),lerp(44,48,k),-.05);sky(T);setView(air,{exp:1.15});
  cap(t,.1,4.4,['35 launch.','4 stay behind.'],{y:300,sub:['Faulty missiles rode all the way home']})}},
{n:'wings',a:20.1,b:25.4,f(t,T){resetMissiles();const u=t*.78+.02;release(slots[6],6,u-1.5);release(slots[0],0,u);const p=slots[0].m.position,k=t/5.3;const an=lerp(.25,1.2,smooth(k)),r=lerp(10,12.5,k);look(v3(p.x+Math.cos(an)*r,p.y+lerp(-2.4,5.2,smooth(k)),p.z+Math.sin(an)*r).add(v3(wob(T,3),wob(T,5),wob(T,1)).multiplyScalar(.1)),v3(p.x,p.y+lerp(1.7,.5,k),p.z-.3),lerp(48,44,k),lerp(.1,-.06,k));sky(T);setView(air,{exp:1.15});
  cap(t,.05,1.35,['Drop.'],{y:300,size:150});cap(t,1.35,2.85,['Wings open.'],{y:300,size:150});cap(t,2.85,5.25,['Engine lights.'],{y:300,size:150,sub:['The bombers turn for home']})}},
{n:'fan',a:25.4,b:31.6,f(t){const g=smooth(t,1.1,5.5);chartCam(t/6.2,lerp(1.06,1,smooth(t,0,2)));setView(chart,{chart:1});
  this.over=()=>{const[lx,ly]=px(CH(...LAUNCH));const bk=smooth(t,.3,.9);
    drawTrails(g);marks(prog(t,.5,2),0);
    const[bx,by]=px(CH(40.4,31.95));o.save();o.globalAlpha=bk;o.strokeStyle=P.ink;o.lineWidth=4;o.setLineDash([12,9]);o.beginPath();o.moveTo(lx,ly);o.lineTo(bx,by);o.stroke();o.restore();
    for(let i=0;i<7;i++){const[a,b]=px(CH(LAUNCH[0]+(i-3)*.33-.9*smooth(t,1,3),LAUNCH[1]-.28-Math.abs(i-3)*.1-1.5*smooth(t,.8,3)));o.globalAlpha=1-smooth(t,2.1,2.6);plane2D(a,b,smooth(t,.6,1.7)*3.35,2.5*bk,P.ink);o.globalAlpha=1}const lk=smooth(t,2.4,2.8);
    text('Launch point',80,1606,62,{c:P.ink,a:lk,sh:false});text('about 100 miles south of the border',80,1656,46,{w:600,c:P.ink,a:lk,sh:false});
    cap(t,.1,6.1,['35 missiles,','8 targets'],{y:300,dark:true,sub:[`About ${Math.round(miles(LAUNCH,TG[0].p)/10)*10} miles to Mosul or Basra`]});
    text('Other targets and paths are illustrative',80,1704,36,{w:600,c:P.ink,a:lk*.8,sh:false})}}},
{n:'cruise',a:31.6,b:36,f(t,T){const x=t*235+300,z=-420;sand.userData.follow(0,0);sand.userData.u.uO.value.set(x,z);const H0=46+2*Math.sin(t*1.3);cruise.forEach((m,i)=>{m.position.set([0,-46,-95][i],H0+[0,7,3][i]+Math.sin(T*2+i*2)*.5,[0,-34,26][i]);m.rotation.set(.1*Math.sin(t*1.5+i),0,.03*Math.sin(T*1.9+i))});const k=t/4.4;look(v3(lerp(-15,8.5,smooth(k)),H0+lerp(5.2,3.6,k),lerp(8,12.5,k)).add(v3(wob(T*1.6,1),wob(T*1.6,2),wob(T*1.6,3)).multiplyScalar(.16)),v3(lerp(3,-1.5,k),H0+lerp(1.6,1.3,k),0),lerp(56,50,k),.03);sky(T,0,.0);setView(des,{exp:1.05});
  cap(t,.1,4.3,['Low, and','below radar'],{y:300,sub:['No pilot. GPS corrects the course','all the way in.']})}},
{n:'plant',a:36,b:41,f(t,T){const S=plant;const k=t/5;const sh0=PH.reduce((s,h)=>s+(t>h.t?Math.exp(-(t-h.t)*3.2)*h.s:0),0)*.9;const an=lerp(.86,.62,k),r=lerp(345,318,k);look(v3(Math.cos(an)*r+wob(T*7,1)*sh0,lerp(84,112,k)+wob(T*7,2)*sh0,Math.sin(an)*r+wob(T*7,3)*sh0),v3(4,lerp(40,44,k),-14),46,wob(T*6,4)*.008*sh0);
  S.g.userData.power(t<2.55?1:t<2.95?(Math.sin(t*70)>0?.75:.1):0);sky(T,0);strike(S,t,T,PH,[.86,-.2,-.42],.9);setView(S.s,{exp:1.12,b:.42});
  cap(t,.1,4.9,['Power plants','near Mosul'],{y:300,sub:['Cut the electricity, and radar','and command posts go dark']})}},
{n:'exchange',a:41,b:44.4,f(t,T){const S=exch;const hs=[{t:.55,p:[-14,14,0],s:1.35},{t:1.2,p:[30,7,-30],s:1.1},{t:1.95,p:[32,9,4],s:1.25}];const k=t/3.4;const sh0=hs.reduce((s,h)=>s+(t>h.t?Math.exp(-(t-h.t)*3.2)*h.s:0),0)*.55;const an=lerp(1.0,1.22,k),r=lerp(196,178,k);look(v3(Math.cos(an)*r+wob(T*7,1)*sh0,lerp(17,26,k)+wob(T*7,2)*sh0,Math.sin(an)*r+wob(T*7,3)*sh0),v3(4,lerp(36,34,k),-10),47,wob(T*6,4)*.008*sh0);
  const f=Math.max(0,t-1.3);S.g.userData.mast.rotation.set(-.12*f*f,0,Math.min(1.45,.16*f*f+.12*f**3));S.g.userData.power(t<.6?1:t<.9?(Math.sin(t*80)>0?.7:.1):0);sky(T,0);strike(S,t,T,hs,[.7,-.24,-.67],.7);setView(S.s,{exp:1.12,b:.42});
  cap(t,.1,3.3,['Telephone exchange','in Basra'],{y:300,sub:['Hit to cut the links','that carried orders']})}},
{n:'tally',a:44.4,b:46.9,f(t){chartCam(1,lerp(1,.96,t/2.5));setView(chart,{chart:1});this.over=()=>{drawTrails(1,{fade:.55});marks(9,t+.05);cap(t,.02,2.45,['Eight targets,','one wave'],{y:300,dark:true,sub:['Reconnaissance later confirmed direct hits']})}}},
{n:'outro',a:46.9,b:51,f(t,T){resetMissiles();[0,6,3,9,1,7,2,8,4,10].forEach(i=>slots[i].m.visible=false);const k=t/4.1;look(v3(lerp(-64,-88,k),lerp(9,14,k),lerp(-46,-62,k)),v3(lerp(8,16,k),lerp(9,14,k),lerp(4,10,k)),46,.04);sky(T);setView(air,{exp:.88});
  this.over=()=>{[['35 hours','in the air'],['14,000 miles','flown nonstop'],['1 year','before the secret came out']].forEach(([a,b],i)=>{const e=outCubic(prog(t,.1+i*.35,.5+i*.35));text(a,80,330+i*205+(1-e)*40,132,{a:e});text(b,80,388+i*205+(1-e)*40,52,{w:600,a:e})});
    const a=smooth(t,1.3,1.7);text('Animated reconstruction. Sites, routes and timing are simplified.',80,1530,36,{w:600,a});text('Sources: U.S. Air Force, Air & Space Forces Magazine',80,1576,36,{w:600,a})}}}];

export function renderAt(T){T=Math.min(T,DURATION-1e-4);const s=SHOTS.find(s=>T>=s.a&&T<s.b);s.over=null;o.clearRect(0,0,W,H);
  // captions called inside f() are queued by drawing after the 3D frame, so render 3D first into a holder
  const q=document.createElement('canvas');q.width=W;q.height=H;const real=o;s.f(T-s.a,T);const layer=o.getImageData(0,0,W,H);q.getContext('2d').putImageData(layer,0,0);
  fin.uniforms.uT.value=T;comp.render();o.clearRect(0,0,W,H);o.drawImage(R.domElement,0,0);o.drawImage(q,0,0);if(s.over)s.over();
  const c=Math.min(T-s.a,99);if(s.a>0&&c<.1){o.fillStyle=`rgba(255,250,240,${.35*(1-c/.1)})`;o.fillRect(0,0,W,H)}
  const e=smooth(T,DURATION-.35,DURATION-.02);if(e>0){o.fillStyle=`rgba(0,0,0,${e})`;o.fillRect(0,0,W,H)}}
window.reel={renderAt,DURATION,SHOTS:SHOTS.map(({n,a,b})=>({n,a,b}))};
if(!new URLSearchParams(location.search).has('render')){const t0=performance.now();const loop=()=>{renderAt(((performance.now()-t0)/1000)%DURATION);requestAnimationFrame(loop)};loop()}
