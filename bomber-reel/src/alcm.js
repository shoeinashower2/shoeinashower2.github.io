import * as THREE from 'three';
import { V, mat, mesh, loft, superRing, lerp, clamp, ss, canvasTex } from './util.js';
let M;
const mats = () => M ||= { body: mat('#b9bec2', { roughness: .42, metalness: .25 }), nose: mat('#24272b', { roughness: .5, metalness: .2 }), band: mat('#e0701c', { roughness: .5 }),
  wing: mat('#a7adb2', { roughness: .45, metalness: .3 }), dark: mat('#1b1d20', { roughness: .4, metalness: .6 }), line: mat('#787f86') };
const ring = (z, w, h, cy = 0, e = 2.7) => superRing(z, w, h, cy, e, 28);
/* 6.3 m, nose at +z. set(deploy, engine): wings, tail and inlet folded at 0, open at 1 */
export function makeMissile() {
  const m = mats(), group = new THREE.Group();
  const body = [[1.95, .6, .6, .0], [-1.9, .62, .62, 0], [-2.7, .5, .5, .03], [-3.15, .3, .3, .05]];
  mesh(loft(body.map(a => ring(...a))), m.body, null, group);
  // dark wedge nose
  mesh(loft([ring(3.15, .3, .04, -.05, 2), ring(2.75, .46, .25, -.03, 2.2), ring(1.95, .6, .6, 0)]), m.nose, null, group);
  for (const [z, l, c] of [[1.45, .2, m.band], [.2, .025, m.line], [-1.1, .025, m.line]]) mesh(loft([ring(z, .612, .612), ring(z - l, .612 + (z < 0 ? .006 : 0), .612)], null, false, false), c, null, group);
  const plate = (len, chord, taper, th) => { const g = loft([[0, chord, 0], [len, chord * taper, 0]].map(([x, c]) => [V(x, th, c / 2), V(x, th, -c / 2), V(x, -th, -c / 2), V(x, -th, c / 2)])); g.computeVertexNormals(); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .1, -.335 + s * .012, .25); mesh(plate(1.72, .46, .62, .022), m.wing, null, p); group.add(p); return { p, s }; });
  const tails = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .27, 0, -2.55); mesh(plate(.8, .46, .55, .018), m.wing, null, p); group.add(p); return { p, s }; });
  const fin = new THREE.Group(); fin.position.set(0, -.23, -2.6); mesh(plate(.62, .5, .55, .018), m.wing, null, fin); group.add(fin);
  const inlet = new THREE.Group(); inlet.position.set(0, .2, -1.35); group.add(inlet);
  mesh(loft([ring(.45, .3, .2, .1, 4), ring(-.7, .26, .16, .08, 4)]), m.wing, null, inlet);
  mesh(new THREE.PlaneGeometry(.24, .14), m.dark, [0, .1, .456], inlet, false);
  mesh(new THREE.CircleGeometry(.14, 20), m.dark, [0, .05, -3.155], group, false).rotation.y = Math.PI;
  // exhaust
  const glow = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,215,140,.85)'); r.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const flame = new THREE.Group(); flame.position.set(0, .05, -3.2); group.add(flame);
  const am = new THREE.MeshBasicMaterial({ map: glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const cm = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .85, .08), transparent: true, depthWrite: true, opacity: .92 });
  const cone = mesh(new THREE.ConeGeometry(.17, 2.1, 16, 1, true), cm, [0, 0, -1.05], flame, false); cone.rotation.x = -Math.PI / 2;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(3.6, 1.25, .18), transparent: true, depthWrite: true, alphaTest: .35 })); spr.position.z = -.1; flame.add(spr);
  function set(deploy = 0, engine = 0, t = 0) {
    const w = ss(0, .65, deploy), tl = ss(.25, .85, deploy), il = ss(.5, 1, deploy);
    for (const { p, s } of wings) { const sweep = lerp(Math.PI / 2 - .015, 25 * Math.PI / 180, w); p.rotation.y = s > 0 ? sweep : Math.PI - sweep; }
    for (const { p, s } of tails) { p.rotation.z = s > 0 ? -.12 : Math.PI + .12; p.rotation.y = s * lerp(Math.PI / 2, .3, tl); }
    fin.rotation.set(0, lerp(Math.PI / 2, 0, tl), -Math.PI / 2, 'ZYX');
    inlet.position.y = lerp(.06, .24, il); inlet.scale.y = lerp(.25, 1, il);
    flame.visible = engine > 0.01; const f = engine * (1 + .15 * Math.sin(t * 90) + .1 * Math.sin(t * 57));
    flame.scale.setScalar(.01 + f); spr.scale.setScalar(1.9 + .3 * Math.sin(t * 70));
  }
  set(0, 0);
  return { group, set };
}
