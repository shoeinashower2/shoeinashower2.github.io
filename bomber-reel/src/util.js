import * as THREE from 'three';
export const W = 1080, H = 1920, FPS = 30, DUR = 51;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function vnoise(x, y = 0) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
export function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= .5; } return s; }
export function canvasTex(w, h, draw, { srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: .2, ...o });
export function mesh(geo, m, pos, parent, shadow = true) { const o = new THREE.Mesh(geo, m); if (pos) o.position.set(...pos); o.castShadow = o.receiveShadow = shadow; parent?.add(o); return o; }
/* loft: rings = array of arrays of Vector3, all the same length (closed loops) */
export function loft(rings, uvFn, capStart = true, capEnd = true) {
  const n = rings[0].length, pos = [], uv = [], idx = [];
  rings.forEach((r, i) => { for (let j = 0; j <= n; j++) { const p = r[j % n]; pos.push(p.x, p.y, p.z); uv.push(...(uvFn ? uvFn(p, i, j / n) : [i / (rings.length - 1), j / n])); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const cap = (i, flip) => { const c = rings[i].reduce((s, p) => s.add(p), V()).divideScalar(n); const base = pos.length / 3; pos.push(c.x, c.y, c.z); uv.push(.5, .5);
    for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; flip ? idx.push(base, a + 1, a) : idx.push(base, a, a + 1); } };
  if (capStart) cap(0, true); if (capEnd) cap(rings.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // orient outward
  const P = g.attributes.position, N = g.attributes.normal; let vol = 0; const A = V(), B = V(), C = V();
  for (let k = 0; k < idx.length; k += 3) { A.fromBufferAttribute(P, idx[k]); B.fromBufferAttribute(P, idx[k + 1]); C.fromBufferAttribute(P, idx[k + 2]); vol += A.dot(B.clone().cross(C)); }
  if (vol < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
export function superRing(z, w, h, cy = 0, e = 3, n = 40, cx = 0) {
  const r = []; for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    r.push(V(cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * w / 2, cy + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * h / 2, z)); } return r;
}
