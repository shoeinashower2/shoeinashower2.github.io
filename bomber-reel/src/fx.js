import * as THREE from 'three';
import { V, rng, clamp, lerp, ss } from './util.js';

/* billboard puffs: one instanced draw, sorted back to front, premultiplied so fire and smoke share a pass */
export function makePuffs(max, noiseSeed = 5) {
  const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(2, 2); geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.setAttribute('uv', q.attributes.uv);
  const A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); geo.setAttribute(n, a); return a; };
  const off = A('iPos', 3), par = A('iPar', 4), col = A('iCol', 4);
  const N = 256, data = new Uint8Array(N * N * 4), r = rng(noiseSeed);
  const grids = [8, 16, 32, 64].map(n => ({ n, a: Float32Array.from({ length: n * n }, r) }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, w = .5; for (const g of grids) { const X = x / N * g.n, Y = y / N * g.n, i = X | 0, j = Y | 0, f = X - i, h = Y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h); const at = (a, b) => g.a[(b % g.n) * g.n + (a % g.n)]; s += w * lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v); w *= .55; }
    data.fill(clamp((s - .5) * 1.7 + .5) * 255, (y * N + x) * 4, (y * N + x) * 4 + 4); }
  const tex = new THREE.DataTexture(data, N, N); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uN: { value: tex }, uSunV: { value: V(0, 1, 0) }, uGround: { value: 0 }, uSunCol: { value: new THREE.Color(1.5, .9, .55) }, uAmb: { value: new THREE.Color(.22, .25, .36) } },
    vertexShader: `attribute vec3 iPos; attribute vec4 iPar, iCol; varying vec2 vUv; varying vec4 vPar, vCol; varying float vY, vR;
      void main(){ vec4 mv=viewMatrix*vec4(iPos,1.); float a=iPar.z; vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy; mv.xy+=p*iPar.x;
        vUv=position.xy; vPar=iPar; vCol=iCol; vR=iPar.x; vY=(inverse(viewMatrix)*mv).y; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uN; uniform vec3 uSunV,uSunCol,uAmb; uniform float uGround; varying vec2 vUv; varying vec4 vPar,vCol; varying float vY,vR;
      void main(){ float r=length(vUv); if(r>1.) discard; float seed=vPar.w;
        vec2 uv=vUv*.42+vec2(seed*7.31,seed*3.17);
        float n=texture2D(uN,uv).r, n2=texture2D(uN,uv*2.3+seed).r;
        float body=smoothstep(1.,.12,r+(n-.5)*.8+(n2-.5)*.3); body*=.55+.6*n2;
        float a=body*vPar.y*smoothstep(uGround-.3,uGround+vR*.35,vY); if(a<.004) discard;
        vec3 nrm=normalize(vec3(vUv+(vec2(n,n2)-.5)*1.2,sqrt(max(0.,1.-r*r))+.25));
        float lit=max(dot(nrm,uSunV),0.);
        vec3 c=vCol.rgb*(uAmb+uSunCol*lit);
        float heat=vCol.a*clamp((n*.75+n2*.55)*1.5-.45-r*.25,0.,1.6);
        vec3 fire=mix(vec3(.9,.09,.005),vec3(1.6,.55,.04),smoothstep(.2,.8,heat));
        fire=mix(fire,vec3(2.2,1.7,.8),smoothstep(.8,1.4,heat));
        gl_FragColor=vec4(c*a+fire*heat*a*2.3, a); }` });
  const obj = new THREE.Mesh(geo, m); obj.frustumCulled = false; obj.renderOrder = 10;
  const list = [];
  return {
    obj, uniforms: m.uniforms,
    reset() { list.length = 0; },
    add(p, size, alpha, rot, seed, color, heat = 0) { if (alpha > .003 && size > 0) list.push({ p, size, alpha, rot, seed, color, heat }); },
    commit(cam, sun) {
      cam.updateMatrixWorld(); m.uniforms.uSunV.value.copy(sun).transformDirection(cam.matrixWorldInverse);
      const f = V(); cam.getWorldDirection(f);
      list.sort((a, b) => (b.p.x * f.x + b.p.y * f.y + b.p.z * f.z) - (a.p.x * f.x + a.p.y * f.y + a.p.z * f.z));
      const n = Math.min(list.length, max);
      for (let i = 0; i < n; i++) { const e = list[i]; off.setXYZ(i, e.p.x, e.p.y, e.p.z); par.setXYZW(i, e.size, e.alpha, e.rot, e.seed); col.setXYZW(i, e.color[0], e.color[1], e.color[2], e.heat); }
      geo.instanceCount = n; off.needsUpdate = par.needsUpdate = col.needsUpdate = true;
    },
  };
}
const SMOKE = [.085, .074, .068], DUST = [.42, .3, .19], FIREBODY = [.09, .05, .03];
/* explosions are pure functions of (t - t0), so any frame can be rendered on its own */
export function makeExplosions(scene, events, { groundY = 0 } = {}) {
  const puffs = makePuffs(2600); scene.add(puffs.obj); puffs.uniforms.uGround.value = groundY;
  const lights = events.map(() => { const l = new THREE.PointLight(0xff8a3a, 0, 0, 1.6); scene.add(l); return l; });
  const ns = 150;
  const sg = new THREE.BufferGeometry(); const sp = new Float32Array(events.length * ns * 6), sc = new Float32Array(events.length * ns * 6);
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  sparks.frustumCulled = false; sparks.renderOrder = 11; scene.add(sparks);
  const data = events.map((e, i) => {
    const r = rng(100 + i * 17), s = e.scale;
    const dir = () => { const a = r() * Math.PI * 2, y = r() * 1.3 - .25, h = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))); return V(Math.cos(a) * h, y, Math.sin(a) * h); };
    return {
      fire: Array.from({ length: 46 }, () => ({ d: dir(), rr: Math.pow(r(), .5), sz: .45 + r() * .55, seed: r(), rot: r() * 6.3, spin: r() - .5 })),
      col: Array.from({ length: 60 }, (_, k) => ({ born: .25 + k * .085 + r() * .05, jx: r() - .5, jz: r() - .5, seed: r(), rot: r() * 6.3, spin: r() - .5, sz: .7 + r() * .5 })),
      ring: Array.from({ length: 54 }, (_, k) => ({ a: k / 54 * Math.PI * 2 + r() * .2, v: .75 + r() * .4, seed: r(), rot: r() * 6.3, sz: .6 + r() * .6 })),
      sparks: Array.from({ length: ns }, () => { const a = r() * Math.PI * 2, up = .25 + r() * .95, sp = (18 + r() * 42) * s; return { v: V(Math.cos(a) * sp * (1.1 - up * .6), up * sp, Math.sin(a) * sp * (1.1 - up * .6)), life: .7 + r() * 1.5 }; }),
    };
  });
  const wind = V(2.2, 0, -1.2);
  return {
    puffs,
    update(t, cam, sun) {
      puffs.reset(); sp.fill(0); sc.fill(0);
      events.forEach((e, i) => {
        const a = t - e.t, l = lights[i], D = data[i], s = e.scale, P = e.pos;
        l.intensity = 0; if (a < 0) return;
        l.position.set(P.x, P.y + 7 * s, P.z);
        l.intensity = s * s * (2600 * Math.exp(-a * 9) + 900 * Math.exp(-a * 1.4) * (1 + .25 * Math.sin(a * 37)));
        if (a < .16) puffs.add(P.clone().add(V(0, 3 * s, 0)), (10 + a * 90) * s, 1 - a / .16, i, .3, [1, 1, 1], 3);
        const grow = 1 - Math.exp(-a * 4.2);
        for (const f of D.fire) {
          const p = f.d.clone().multiplyScalar(f.rr * 11.5 * s * grow); p.y = p.y * .8 + 3.5 * s * grow + a * a * .25 * s + a * 3.4 * s; p.add(P).addScaledVector(wind, a * .7);
          const heat = Math.max(0, 1.6 * Math.exp(-a * (.7 + f.rr * .75)) - .05);
          const cool = ss(.3, 1.8, a); const c = [lerp(FIREBODY[0], SMOKE[0], cool), lerp(FIREBODY[1], SMOKE[1], cool), lerp(FIREBODY[2], SMOKE[2], cool)];
          puffs.add(p, (2.4 + 4.6 * f.sz) * s * (.35 + .65 * grow) * (1 + a * .16), (1 - ss(2.2, 5.5, a)) * .85, f.rot + f.spin * a, f.seed, c, heat);
        }
        for (const k of D.col) {
          const age = a - k.born; if (age < 0) continue;
          const h = (1 - Math.exp(-age * .75)) * 15 * s + age * 3.2 * s;
          const p = V(P.x + k.jx * (3 + age * 2.2) * s, P.y + h + 1.5 * s, P.z + k.jz * (3 + age * 2.2) * s).addScaledVector(wind, age * age * .45);
          puffs.add(p, k.sz * (2.4 + age * 1.5) * s, .6 * ss(0, .3, age) * (1 - ss(5, 9, age)), k.rot + k.spin * age, k.seed, SMOKE, Math.max(0, .55 - age * 1.1) * (k.born < 1.2 ? 1 : 0));
        }
        for (const g of D.ring) {
          const R = (1 - Math.exp(-a * 1.9)) * 34 * s * g.v;
          const p = V(P.x + Math.cos(g.a) * R, groundY + (.8 + a * .55) * s, P.z + Math.sin(g.a) * R);
          puffs.add(p, g.sz * (1.6 + a * 2) * s, .5 * ss(0, .15, a) * (1 - ss(1.2, 4, a)), g.rot, g.seed, DUST, 0);
        }
        D.sparks.forEach((q, j) => {
          if (a > q.life) return;
          const at = u => V(P.x + q.v.x * u, P.y + 2 * s + q.v.y * u - 14 * u * u, P.z + q.v.z * u);
          const p0 = at(a), p1 = at(Math.max(0, a - .07)); if (p0.y < groundY) return;
          const k = (i * ns + j) * 6, f = (1 - a / q.life);
          sp.set([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z], k); sc.set([9 * f, 4 * f, 1 * f, 2 * f, .5 * f, .05 * f], k);
        });
      });
      sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true;
      puffs.commit(cam, sun);
    },
    shake(t) { let s = 0; for (const e of events) { const a = t - e.t; if (a >= 0) s += Math.exp(-a * 5.5) * e.scale; } return s; },
  };
}
