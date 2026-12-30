import * as THREE from 'three';
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const prog=(t,a,b)=>clamp((t-a)/(b-a));
export const smooth=(t,a=0,b=1)=>{const x=prog(t,a,b);return x*x*(3-2*x)};
export const outCubic=x=>1-Math.pow(1-clamp(x),3);
export const outBack=x=>{x=clamp(x);const c=1.4;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
export function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const v3=(x,y,z)=>new THREE.Vector3(x,y,z);
// handheld wobble: smooth and deterministic
export const wob=(t,k)=>Math.sin(t*1.7+k)*.5+Math.sin(t*2.9+k*2.3)*.3+Math.sin(t*5.3+k*4.1)*.2;
export const mix3=(a,b,t)=>a.clone().lerp(b,t);

// Loft a closed skin through rings of equal point count. rings: array of arrays of Vector3
export function loft(rings,{capStart=true,capEnd=true}={}){
  const n=rings[0].length,pos=[],uv=[],idx=[];
  rings.forEach((r,i)=>{for(let j=0;j<=n;j++){const p=r[j%n];pos.push(p.x,p.y,p.z);uv.push(i/(rings.length-1),j/n)}});
  const w=n+1;
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*w+j,b=a+1,c=a+w,d=c+1;idx.push(a,c,b,b,c,d)}
  const cap=(r,flip)=>{const c=r.reduce((s,p)=>s.add(p),new THREE.Vector3()).multiplyScalar(1/n),o=pos.length/3;
    pos.push(c.x,c.y,c.z);uv.push(.5,.5);r.forEach(p=>{pos.push(p.x,p.y,p.z);uv.push(.5,.5)});
    for(let j=0;j<n;j++){const a=o+1+j,b=o+1+(j+1)%n;flip?idx.push(o,b,a):idx.push(o,a,b)}};
  if(capStart)cap(rings[0],false);if(capEnd)cap(rings[rings.length-1],true);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  // weld the normals along the uv seam
  const N=g.attributes.normal;for(let i=0;i<rings.length;i++){const a=i*w,b=a+n;const x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l)}
  return g}
// Lifting surface between sections {x: leading edge (forward +x), y, z, c: chord, t: thickness ratio}
export function surface(secs,{vertical=false,n=14}={}){
  const foil=x=>5*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4);
  const rings=secs.map(s=>{const r=[];
    for(let i=0;i<2*n;i++){const up=i<n,k=up?i/n:(2*n-i)/n,x=.5-.5*Math.cos(Math.PI*k),h=foil(x)*s.t*s.c*(up?1:-1);
      r.push(vertical?v3(s.x-x*s.c,s.y,s.z+h):v3(s.x-x*s.c,s.y+h,s.z))}return r});
  return loft(rings)}
