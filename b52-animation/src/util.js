import * as THREE from 'three';
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
// Seeded random numbers, so every frame is reproducible from its time alone.
export function rng(seed){let a=(seed*2654435761)>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const h2=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
export function noise(x,y){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*f*(f*(f*6-15)+10),v=g*g*g*(g*(g*6-15)+10);
  return lerp(lerp(h2(i,j),h2(i+1,j),u),lerp(h2(i,j+1),h2(i+1,j+1),u),v)}
export function fbm(x,y,o=5){let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*noise(x,y);n+=a;a*=.5;const t=x*1.6-y*1.2;y=x*1.2+y*1.6+17.3;x=t+9.1}return s/n}
export const ridge=(x,y,o=5)=>{let s=0,a=.5,n=0;for(let i=0;i<o;i++){const r=1-Math.abs(2*noise(x,y)-1);s+=a*r*r;n+=a;a*=.5;const t=x*1.6-y*1.2;y=x*1.2+y*1.6+7.7;x=t+3.1}return s/n};
// Smooth interpolation through [x,y] stations
export function curve(p){return x=>{let i=0;while(i<p.length-2&&x>p[i+1][0])i++;
  const g=k=>{if(k<=0)return(p[1][1]-p[0][1])/(p[1][0]-p[0][0]);if(k>=p.length-1)return(p[k][1]-p[k-1][1])/(p[k][0]-p[k-1][0]);
    const a=(p[k][1]-p[k-1][1])/(p[k][0]-p[k-1][0]),b=(p[k+1][1]-p[k][1])/(p[k+1][0]-p[k][0]);return a*b<=0?0:2*a*b/(a+b)};
  const d=p[i+1][0]-p[i][0],t=clamp((x-p[i][0])/d),t2=t*t,t3=t2*t;
  return(2*t3-3*t2+1)*p[i][1]+(t3-2*t2+t)*d*g(i)+(-2*t3+3*t2)*p[i+1][1]+(t3-t2)*d*g(i+1)}}
export const GLSL_NOISE=`
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.97;}
`;
