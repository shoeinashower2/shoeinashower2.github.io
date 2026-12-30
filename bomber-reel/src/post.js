import * as THREE from 'three';
import { W, H, rng } from './util.js';

export const SKY_GLSL = /* glsl */`
uniform vec3 uSun; uniform float uStars; uniform float uSkyWarm;
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 skyColor(vec3 d){
  float y=max(d.y,-.25);
  vec3 zen=vec3(.004,.016,.075), mid=vec3(.028,.11,.33), hor=vec3(.36,.36,.46);
  vec3 c=mix(hor,mid,smoothstep(-.02,.17,y)); c=mix(c,zen,smoothstep(.14,.75,y));
  float s=max(dot(d,uSun),0.);
  float az=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz)),0.);
  c=mix(c,vec3(1.15,.43,.13),pow(az,3.)*(1.-smoothstep(-.03,.2,y))*uSkyWarm);
  c+=vec3(1.,.5,.18)*(pow(s,10.)*.22+pow(s,120.)*.8)*uSkyWarm;
  c+=vec3(1.,.82,.55)*smoothstep(.99975,.99988,s)*14.;
  if(uStars>0.&&d.y>.12){ vec3 q=d*330.; vec3 i=floor(q); float h=h13(i);
    if(h>.9972){ vec3 f=fract(q)-.5; c+=vec3(.75,.8,1.)*smoothstep(.34,.05,length(f))*(h-.9972)*260.*smoothstep(.12,.5,d.y)*uStars; } }
  return c;
}`;
const VS = `out vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const fsq = new THREE.PlaneGeometry(2, 2);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function pass(fs, uniforms, o = {}) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 outC;\n${fs}`, uniforms, depthTest: false, depthWrite: false, ...o });
  const s = new THREE.Scene(); s.add(new THREE.Mesh(fsq, m)); return { s, m, u: uniforms };
}
function noise3D(N = 64) {
  const r = rng(11), grid = n => { const a = new Float32Array(n * n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return { a, n }; };
  const octs = [grid(4), grid(8), grid(16), grid(32)], wor = [grid(5), grid(5), grid(5)];
  const s = t => t * t * (3 - 2 * t);
  const val = (g, x, y, z) => { const n = g.n, X = x * n, Y = y * n, Z = z * n, i = X | 0, j = Y | 0, k = Z | 0, f = s(X - i), h = s(Y - j), l = s(Z - k);
    const at = (a, b, c) => g.a[((c % n) * n + (b % n)) * n + (a % n)], mx = (b, c) => at(i, b, c) * (1 - f) + at(i + 1, b, c) * f;
    return (mx(j, k) * (1 - h) + mx(j + 1, k) * h) * (1 - l) + (mx(j, k + 1) * (1 - h) + mx(j + 1, k + 1) * h) * l; };
  const worley = (x, y, z) => { const n = 5; let best = 9; const i = Math.floor(x * n), j = Math.floor(y * n), k = Math.floor(z * n);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const ii = (i + a + n) % n, jj = (j + b + n) % n, kk = (k + c + n) % n, q = (kk * n + jj) * n + ii;
      const dx = i + a + wor[0].a[q] - x * n, dy = j + b + wor[1].a[q] - y * n, dz = k + c + wor[2].a[q] - z * n; best = Math.min(best, dx * dx + dy * dy + dz * dz); }
    return Math.max(0, 1 - Math.sqrt(best)); };
  const data = new Uint8Array(N * N * N * 2);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = z / N, q = ((z * N + y) * N + x) * 2;
    const f = val(octs[0], u, v, w) * .5 + val(octs[1], u, v, w) * .27 + val(octs[2], u, v, w) * .15 + val(octs[3], u, v, w) * .08;
    data[q] = f * 255; data[q + 1] = worley(u, v, w) * 255;
  }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export function makePost(renderer) {
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const scene = rt(W, H, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) });
  const cloudRT = rt(W / 2, H / 2), comp = rt(W, H);
  const down = [2, 4, 8, 16, 32].map(d => rt(Math.round(W / d), Math.round(H / d))), up = [2, 4, 8, 16].map(d => rt(Math.round(W / d), Math.round(H / d)));
  const noise = noise3D();
  const camU = () => ({ uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() } });
  const RAY = `uniform mat4 uInvProj,uCamWorld; vec3 viewDir(vec2 uv){vec4 v=uInvProj*vec4(uv*2.-1.,1.,1.);return v.xyz/v.w;}`;
  const skyU = { uSun: { value: new THREE.Vector3(0, .15, 1).normalize() }, uStars: { value: 1 }, uSkyWarm: { value: 1 } };

  const cloud = pass(`${RAY}${SKY_GLSL}
  uniform sampler3D uN; uniform sampler2D uDepth; uniform vec3 uDrift; uniform float uBase,uTop,uCover;
  float dens(vec3 p,bool fine){
    float hf=(p.y-uBase)/(uTop-uBase); if(hf<0.||hf>1.) return 0.;
    p+=uDrift;
    float big=texture(uN,vec3(p.x/9000.,.37,p.z/9000.)).r;
    vec2 a=texture(uN,p/vec3(2300.,1500.,2300.)).rg;
    float shape=a.r*.62+a.g*.38;
    float cov=uCover+(big-.5)*.55;
    float d=shape-(1.-cov)-smoothstep(.25,1.,hf)*.22-(1.-smoothstep(0.,.18,hf))*.2;
    if(d<=-.08) return 0.;
    if(fine){ vec2 b=texture(uN,p/520.+.31).rg; d-=(1.-(b.r*.5+b.g*.5))*.14; }
    return clamp(d*4.5,0.,1.);
  }
  void main(){
    vec3 rv=viewDir(vUv); vec3 rd=normalize((uCamWorld*vec4(rv,0.)).xyz); vec3 ro=uCamWorld[3].xyz;
    float z=texture(uDepth,vUv).r; float maxT=1e9;
    if(z<1.){ vec4 v=uInvProj*vec4(vUv*2.-1.,z*2.-1.,1.); maxT=length(v.xyz/v.w); }
    float t0=(uTop-ro.y)/rd.y, t1=(uBase-ro.y)/rd.y; float a=min(t0,t1), b=max(t0,t1);
    a=max(a,0.); b=min(min(b,maxT),60000.);
    if(b<=a){outC=vec4(0);return;}
    float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    float T=1.; vec3 L=vec3(0); float t=a+jit*60.; float wd=0., ws=0.;
    float mu=dot(rd,uSun); float phase=.65+.9*pow(max(mu,0.),6.);
    vec3 sunC=vec3(2.3,1.22,.62); 
    for(int i=0;i<64;i++){
      if(t>b||T<.03) break;
      float dt=max(55.,(t)*.035);
      vec3 p=ro+rd*t; float d=dens(p,t<14000.);
      if(d>0.){
        float sh=dens(p+uSun*90.,false)+dens(p+uSun*260.,false)*1.4+dens(p+uSun*600.,false)*1.6;
        float hf=(p.y-uBase)/(uTop-uBase);
        vec3 col=sunC*exp(-sh*1.25)*phase + vec3(.085,.13,.27)*(.45+hf*1.1);
        float al=1.-exp(-d*dt*.011);
        L+=T*al*col; wd+=T*al*t; ws+=T*al; T*=1.-al;
      } else dt*=1.5;
      t+=dt;
    }
    float op=1.-T;
    if(ws>0.){ float dist=wd/ws; float f=1.-exp(-dist/26000.); vec3 hz=skyColor(normalize(vec3(rd.x,.0,rd.z))); L=mix(L,hz*op,f); }
    outC=vec4(L,op);
  }`, { ...camU(), ...skyU, uN: { value: noise }, uDepth: { value: scene.depthTexture }, uDrift: { value: new THREE.Vector3() }, uBase: { value: -1500 }, uTop: { value: -750 }, uCover: { value: .5 } });

  const composite = pass(`${RAY}${SKY_GLSL}
  uniform sampler2D uScene,uDepth,uCloud; uniform float uSky,uClouds;
  void main(){
    vec3 c=texture(uScene,vUv).rgb; float a=texture(uScene,vUv).a;
    if(uSky>0.){ vec3 rd=normalize((uCamWorld*vec4(viewDir(vUv),0.)).xyz); c+=skyColor(rd)*(1.-clamp(a,0.,1.)); }
    if(uClouds>0.){ vec2 px=1./vec2(${W / 2}.,${H / 2}.);
      vec4 k=texture(uCloud,vUv)*.4+(texture(uCloud,vUv+vec2(px.x,px.y)*.8)+texture(uCloud,vUv-vec2(px.x,px.y)*.8)+texture(uCloud,vUv+vec2(px.x,-px.y)*.8)+texture(uCloud,vUv+vec2(-px.x,px.y)*.8))*.15;
      c=c*(1.-k.a)+k.rgb; }
    outC=vec4(c,1.);
  }`, { ...camU(), ...skyU, uScene: { value: scene.texture }, uDepth: { value: scene.depthTexture }, uCloud: { value: cloudRT.texture }, uSky: { value: 1 }, uClouds: { value: 1 } });

  const bright = pass(`uniform sampler2D t; uniform float uThr; void main(){ vec3 c=texture(t,vUv).rgb; float l=max(c.r,max(c.g,c.b)); outC=vec4(min(c*max(l-uThr,0.)/max(l,1e-4),vec3(12.)),1.); }`, { t: { value: null }, uThr: { value: 1.1 } });
  const blur = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture(t,vUv).rgb*.25;
    c+=(texture(t,vUv+px*vec2(1,1)).rgb+texture(t,vUv+px*vec2(-1,1)).rgb+texture(t,vUv+px*vec2(1,-1)).rgb+texture(t,vUv+px*vec2(-1,-1)).rgb)*.1875; outC=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const add = pass(`uniform sampler2D a,b; void main(){ outC=vec4(texture(a,vUv).rgb+texture(b,vUv).rgb,1.);}`, { a: { value: null }, b: { value: null } });
  const final = pass(`uniform sampler2D t,bl; uniform float uBloom,uExp,uFlash,uFade,uSeed,uFilm,uGrain;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){
      vec3 c=texture(t,vUv).rgb+texture(bl,vUv).rgb*uBloom; c*=uExp;
      if(uFilm>0.){ c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.08);
        c+=vec3(-.006,.002,.014)*(1.-smoothstep(0.,.4,l)); c*=mix(vec3(1.),vec3(1.04,1.,.95),smoothstep(.4,1.,l)); }
      c=pow(clamp(c,0.,1.),vec3(1./2.2));
      vec2 q=vUv-.5; q.x*=.8; c*=1.-smoothstep(.28,.72,length(q))*(uFilm>0.?.34:.22);
      float g=h(gl_FragCoord.xy+uSeed)+h(gl_FragCoord.xy*1.7+uSeed*3.1)-1.; c+=g*uGrain*(1.-.5*dot(c,vec3(.33)));
      c=mix(c,vec3(1.,.96,.9),uFlash); c*=1.-uFade;
      outC=vec4(c,1.);
    }`, { t: { value: comp.texture }, bl: { value: up[0].texture }, uBloom: { value: .5 }, uExp: { value: 1 }, uFlash: { value: 0 }, uFade: { value: 0 }, uSeed: { value: 0 }, uFilm: { value: 1 }, uGrain: { value: .028 } });

  const run = (p, target) => { renderer.setRenderTarget(target); renderer.render(p.s, ortho); };
  return {
    skyU, cloud: cloud.u,
    render(sc, cam, o) {
      renderer.setRenderTarget(scene); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
      cam.updateMatrixWorld();
      for (const p of [cloud, composite]) { p.u.uInvProj.value.copy(cam.projectionMatrixInverse); p.u.uCamWorld.value.copy(cam.matrixWorld); }
      composite.u.uSky.value = o.sky ? 1 : 0; composite.u.uClouds.value = o.clouds ? 1 : 0;
      if (o.clouds) run(cloud, cloudRT);
      run(composite, comp);
      bright.u.t.value = comp.texture; run(bright, down[0]);
      for (let i = 1; i < down.length; i++) { blur.u.t.value = down[i - 1].texture; blur.u.px.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); run(blur, down[i]); }
      let prev = down[4];
      for (let i = 3; i >= 0; i--) { add.u.a.value = down[i].texture; add.u.b.value = prev.texture; run(add, up[i]); prev = up[i]; }
      const u = final.u; u.uBloom.value = o.bloom ?? .35; u.uExp.value = o.exposure ?? 1; u.uFlash.value = o.flash ?? 0; u.uFade.value = o.fade ?? 0; u.uSeed.value = o.seed ?? 0; u.uFilm.value = o.film ?? 1; u.uGrain.value = o.grain ?? .028;
      run(final, null);
    },
  };
}
export function envFromSky(renderer, sun) {
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uSun: { value: sun.clone() }, uStars: { value: 0 }, uSkyWarm: { value: 1 } },
    vertexShader: `varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${SKY_GLSL} varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=skyColor(n); if(n.y<0.) c=mix(c,vec3(.42,.34,.33),smoothstep(0.,-.25,n.y)); gl_FragColor=vec4(min(c,vec3(4.)),1.);}` });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), m));
  const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(s).texture; pm.dispose(); return t;
}
