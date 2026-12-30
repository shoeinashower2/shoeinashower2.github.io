import * as THREE from 'three';
import { V, mat, mesh, loft, superRing, canvasTex, rng, lerp, ss } from './util.js';
import { makeMissile } from './alcm.js';

function skinTex(seed, along, around, base = '#4a4f54') {
  return canvasTex(2048, 1024, (g, w, h) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '190,200,210'},${.02 + r() * .06})`; g.fillRect(Math.floor(r() * along) * w / along, Math.floor(r() * around) * h / around, w / along * (1 + Math.floor(r() * 2)), h / around); }
    g.strokeStyle = 'rgba(8,10,12,.65)'; g.lineWidth = 2;
    for (let i = 1; i < along; i++) { g.beginPath(); g.moveTo(i * w / along, 0); g.lineTo(i * w / along, h); g.stroke(); }
    for (let i = 1; i < around; i++) { g.beginPath(); g.moveTo(0, i * h / around); g.lineTo(w, i * h / around); g.stroke(); }
    g.fillStyle = 'rgba(10,10,10,.45)';
    for (let i = 0; i < 2600; i++) g.fillRect(Math.floor(r() * along) * w / along + 4, r() * h, 2, 2);
  });
}
function airfoil(x, y, zLE, chord, thick, vertical = false, n = 24) {
  const ring = [];
  for (let j = 0; j < n; j++) {
    const a = j / n * Math.PI * 2, u = (1 - Math.cos(a)) / 2, t = Math.sin(a) * thick * chord * .5 * (1 - u * .75) * 1.6 * Math.sqrt(Math.max(u, .02) < .3 ? Math.max(u, .02) / .3 : 1);
    const z = zLE - u * chord;
    ring.push(vertical ? V(x + t, y, z) : V(x, y + t, z));
  }
  return ring;
}
export const HALF = 28;
export const leZ = x => 9 - Math.abs(x) * Math.tan(36 * Math.PI / 180);
export const chordAt = x => lerp(12.4, 3.4, Math.pow(Math.abs(x) / HALF, .85));
export const wingY = (x, flex) => 1.55 - Math.abs(x) * .012 + flex * Math.pow(Math.abs(x) / HALF, 2.2);

let shared;
function materials() {
  if (shared) return shared;
  const skin = skinTex(3, 34, 14), wing = skinTex(7, 26, 12, '#474c51');
  shared = {
    fus: new THREE.MeshStandardMaterial({ map: skin, roughness: .52, metalness: .35 }),
    wing: new THREE.MeshStandardMaterial({ map: wing, roughness: .55, metalness: .35 }),
    dark: mat('#33373c', { roughness: .55, metalness: .35 }), black: mat('#0c0e11', { roughness: .25, metalness: .5 }),
    lip: mat('#8b9096', { roughness: .3, metalness: .85 }), hot: mat('#231d1a', { roughness: .5, metalness: .8 }),
  };
  return shared;
}
function usafDecal() {
  const t = canvasTex(1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#d9dde0'; g.font = '700 108px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.letterSpacing = '6px'; g.fillText('U.S. AIR FORCE', w / 2, h / 2 + 4); });
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, metalness: .1, polygonOffset: true, polygonOffsetFactor: -4 });
}
export function makeB52({ flex = 3.1, stores = true, detail = true } = {}) {
  const M = materials(), root = new THREE.Group();
  // fuselage: [z, width, height, centreY, exponent]
  const S = [[24.6, .2, .2, -.55, 2], [24.1, 1.3, 1.25, -.5, 2.2], [23, 2.2, 2.3, -.3, 2.4], [21.2, 2.9, 3.4, -.05, 2.8], [19.2, 3.25, 4.1, .1, 3.6], [17, 3.4, 4.25, .1, 4.2], [8, 3.4, 4.25, .1, 4.2], [-4, 3.4, 4.2, .1, 4.2], [-10, 3.2, 3.9, .25, 3.8], [-16, 2.5, 3.1, .6, 3], [-21, 1.6, 2.1, .95, 2.4], [-23.6, .85, 1.1, 1.15, 2], [-24.4, .45, .55, 1.2, 2]];
  const rings = S.map(([z, w, h, cy, e]) => superRing(z, w, h, cy, e));
  mesh(loft(rings, (p, i, v) => [(24.6 - p.z) / 49, v]), M.fus, null, root);
  // radome, cockpit glazing, chin sensor turrets
  mesh(loft(S.slice(0, 3).map(([z, w, h, cy, e]) => superRing(z + .03, w * 1.012, h * 1.012, cy, e))), M.black, null, root);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) { const p = mesh(new THREE.BoxGeometry(.07, .48, .72), M.black, [sx * (1.33 + i * .1), 1.6 + i * .03, 20.8 - i * .82], root); p.rotation.set(0, sx * (.2 - i * .07), sx * .42); }
    const w = mesh(new THREE.BoxGeometry(.85, .55, .07), M.black, [sx * .55, 1.55, 21.62], root); w.rotation.set(-.62, sx * .28, 0);
    const t = mesh(new THREE.SphereGeometry(.46, 20, 14), M.dark, [sx * .78, -1.62, 20.6], root); t.scale.set(1, 1, 1.5);
    mesh(new THREE.SphereGeometry(.24, 14, 10), M.black, [sx * .78, -1.72, 21.15], root);
  }
  if (detail) {
    const dm = usafDecal();
    for (const sx of [-1, 1]) { const d = mesh(new THREE.PlaneGeometry(8.2, 1.02), dm, [sx * 1.715, .25, 12.6], root, false); d.rotation.y = sx * Math.PI / 2; }
    for (const [z, y] of [[5, 2.3], [-6, 2.3], [10, -2.1]]) mesh(new THREE.BoxGeometry(.08, .55, .8), M.dark, [0, y, z], root);
  }
  // wings
  for (const sx of [-1, 1]) {
    const wr = []; for (let i = 0; i <= 26; i++) { const x = lerp(.6, HALF, i / 26); wr.push(airfoil(sx * x, wingY(x, flex), leZ(x), chordAt(x), .085 - .03 * i / 26)); }
    mesh(loft(wr, p => [Math.abs(p.x) / HALF, (p.z - leZ(p.x)) / -chordAt(p.x)]), M.wing, null, root);
    // engines: two twin pods per side
    for (const px of [10.2, 17.6]) {
      const y = wingY(px, flex) - 2.05, z = leZ(px) + 1.7;
      const pyl = []; pyl.push(airfoil(sx * px, wingY(px, flex) - .25, leZ(px) - .2, 4.6, .07, true)); pyl.push(airfoil(sx * px, y, z + .9, 3.4, .09, true));
      mesh(loft(pyl), M.dark, null, root);
      for (const k of [-1, 1]) {
        const cx = sx * px + k * .72;
        const prof = [[2.45, .62], [2.3, .72], [1.2, .78], [-.6, .72], [-1.8, .58], [-2.45, .46]];
        mesh(loft(prof.map(([dz, r]) => superRing(z + dz, r * 2, r * 2, y, 2, 24, cx)), null, false, false), M.dark, null, root);
        mesh(new THREE.TorusGeometry(.62, .075, 10, 28), M.lip, [cx, y, z + 2.45], root);
        mesh(new THREE.CircleGeometry(.6, 24), M.black, [cx, y, z + 2.2], root, false);
        mesh(new THREE.ConeGeometry(.22, .5, 16), M.lip, [cx, y, z + 2.3], root).rotation.x = Math.PI / 2;
        const n = mesh(new THREE.CylinderGeometry(.46, .36, .75, 24, 1, true), M.hot, [cx, y, z - 2.75], root); n.rotation.x = Math.PI / 2;
        mesh(new THREE.CircleGeometry(.36, 20), M.black, [cx, y, z - 2.7], root, false).rotation.y = Math.PI;
      }
      mesh(new THREE.BoxGeometry(.6, .22, 2.8), M.dark, [sx * px, y, z], root);
    }
    // external fuel tank near the tip
    const tx = 23.4, ty = wingY(tx, flex) - 1.25, tz = leZ(tx) - 1.2;
    mesh(loft([[4.6, .06], [3.9, .5], [2.6, .72], [-1.6, .72], [-3.6, .38], [-4.4, .05]].map(([dz, r]) => superRing(tz + dz, r * 2, r * 2, ty, 2, 24, sx * tx))), M.dark, null, root);
    mesh(new THREE.BoxGeometry(.2, .9, 2.6), M.dark, [sx * tx, ty + .85, tz], root);
  }
  // tail
  const fin = [airfoil(0, 1.6, -12.5, 9.6, .07, true), airfoil(0, 3.2, -15.2, 7.2, .07, true), airfoil(0, 8.4, -20.6, 3.6, .06, true)];
  mesh(loft(fin, p => [p.y / 9, p.z / 12]), M.wing, null, root);
  for (const sx of [-1, 1]) {
    const hs = []; for (let i = 0; i <= 6; i++) { const u = i / 6; hs.push(airfoil(sx * lerp(.6, 8.6, u), 1.0 + u * .25, lerp(-16.8, -23.2, u), lerp(5.6, 2.1, u), .07)); }
    mesh(loft(hs, p => [Math.abs(p.x) / 9, p.z / 8]), M.wing, null, root);
  }
  // missile clusters: two of three under each wing
  const missiles = [];
  if (stores) for (const sx of [-1, 1]) for (const px of [4.3, 7.0]) {
    const y = wingY(px, flex) - 1.15, z = leZ(px) - 3.6;
    const top = wingY(px, flex) - .3;
    mesh(loft([airfoil(sx * px, top, z + 2.4, 4.6, .06, true), airfoil(sx * px, y + .2, z + 1.9, 3.8, .06, true)]), M.dark, null, root);
    mesh(new THREE.BoxGeometry(.5, .22, 3.6), M.dark, [sx * px, y + .12, z], root);
    for (const [dx, dy] of [[-.56, -.3], [.56, -.3], [0, -.92]]) {
      const m = makeMissile(); m.group.position.set(sx * px + dx, y + dy, z); root.add(m.group);
      mesh(new THREE.BoxGeometry(.08, .1, 1.6), M.lip, [sx * px + dx * .75, y + dy + .34, z], root);
      missiles.push({ ...m, side: sx, station: px, low: dx === 0, home: m.group.position.clone() });
    }
  }
  return { group: root, missiles };
}
