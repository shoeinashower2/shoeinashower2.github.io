import * as THREE from 'three';
import { mergeGeometries } from '../node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, mat, mesh, canvasTex, rng, fbm, clamp, lerp, ss } from './util.js';

function groundTex(seed, draw, size = 2048, span = 1600) {
  return canvasTex(size, size, (g, w) => {
    const r = rng(seed); g.fillStyle = '#8c6c4a'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 9000; i++) { const s = 3 + r() * r() * 90; g.fillStyle = `rgba(${r() < .5 ? '60,42,28' : '185,150,108'},${.04 + r() * .09})`; g.beginPath(); g.ellipse(r() * w, r() * w, s, s * (.3 + r() * .7), r() * 3, 0, 7); g.fill(); }
    const px = m => w / 2 + m * w / span; draw(g, px, w / span, r);
  });
}
const rect = (g, px, k, x, z, w, d, c) => { g.fillStyle = c; g.fillRect(px(x - w / 2), px(z - d / 2), w * k, d * k); };
function windows(seed, cols, rows, base, lit = .55) {
  const r = rng(seed), on = Array.from({ length: cols * rows }, () => r() < lit);
  const draw = emissive => canvasTex(512, 256, (g, w, h) => { g.fillStyle = emissive ? '#000' : base; g.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const o = on[j * cols + i]; g.fillStyle = emissive ? (o ? '#ffc46e' : '#000') : (o ? '#a98c62' : '#1c232d'); g.fillRect((i + .2) * w / cols, (j + .22) * h / rows, w / cols * .6, h / rows * .52); } }, { srgb: true });
  return new THREE.MeshStandardMaterial({ map: draw(false), emissiveMap: draw(true), emissive: 0xffffff, emissiveIntensity: 1.6, roughness: .85 });
}
function glowSprite() { return canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,230,180,1)'); r.addColorStop(.3, 'rgba(255,170,70,.35)'); r.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); }
function lamps(parent, pts, poolSize = 26) {
  const tex = glowSprite(), sm = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(3, 2.2, 1.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const pm = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(.55, .38, .2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const pole = mat('#2b2b2e'), pg = new THREE.PlaneGeometry(poolSize, poolSize);
  for (const [x, z, h = 8] of pts) {
    mesh(new THREE.CylinderGeometry(.18, .24, h, 6), pole, [x, h / 2, z], parent);
    const s = new THREE.Sprite(sm); s.position.set(x, h + .3, z); s.scale.setScalar(5); parent.add(s);
    const p = mesh(pg, pm, [x, .25 + (x * 7 % 1) * .02, z], parent, false); p.rotation.x = -Math.PI / 2;
  }
  return { set(k) { sm.opacity = k; pm.opacity = k; } };
}
function scorch(parent) {
  const t = canvasTex(256, 256, g => { const r = rng(4); for (let i = 0; i < 260; i++) { const a = r() * 6.3, d = r() * r() * 110; const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; const gr = g.createRadialGradient(x, y, 0, x, y, 8 + r() * 22); gr.addColorStop(0, 'rgba(8,6,5,.55)'); gr.addColorStop(1, 'rgba(8,6,5,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); } });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  return (x, y, z, s) => { const p = mesh(new THREE.PlaneGeometry(s, s), m, [x, y, z], parent, false); p.rotation.x = -Math.PI / 2; p.visible = false; return p; };
}

export function makePowerPlant() {
  const g = new THREE.Group();
  const tex = groundTex(21, (c, px, k, r) => {
    rect(c, px, k, 0, -10, 330, 300, 'rgba(105,95,85,.75)');
    for (const [x, z, w, d] of [[0, 62, 420, 11], [-112, -10, 10, 330], [30, -100, 260, 8], [250, 80, 9, 700], [0, 190, 1600, 9]]) rect(c, px, k, x, z, w, d, '#44403d');
    c.strokeStyle = '#3f5966'; c.lineWidth = 46 * k; c.beginPath(); c.moveTo(px(-800), px(-420)); c.bezierCurveTo(px(-300), px(-260), px(-60), px(-330), px(800), px(-210)); c.stroke();
    for (let i = 0; i < 240; i++) { const x = (r() - .5) * 1500, z = (r() - .5) * 1500; if (Math.abs(x) < 210 && Math.abs(z) < 200) continue; rect(c, px, k, x, z, 14 + r() * 50, 14 + r() * 40, `rgba(${r() < .5 ? '80,88,48' : '140,112,76'},.55)`); }
  });
  const ground = mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), null, g); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
  const plain = mesh(new THREE.PlaneGeometry(14000, 14000), mat('#7d6045', { roughness: 1 }), [0, -1.5, 0], g); plain.rotation.x = -Math.PI / 2; plain.castShadow = false;
  const wall = windows(31, 18, 3, '#8d877c', .6), roof = mat('#6d6f73', { roughness: .6 }), rib = mat('#55585e'), conc = mat('#9a958b', { roughness: .9 });
  const hall = (x, z, w, h, d) => { const b = mesh(new THREE.BoxGeometry(w, h, d), [wall, wall, roof, roof, wall, wall], [x, h / 2, z], g);
    const rf = mesh(new THREE.CylinderGeometry(d / 2, d / 2, w, 24, 1, false, 0, Math.PI), roof, [x, h, z], g); rf.rotation.z = Math.PI / 2; rf.scale.x = .35;
    for (let i = 0; i <= 8; i++) { const t = mesh(new THREE.TorusGeometry(d / 2, .5, 4, 24, Math.PI), rib, [x - w / 2 + i * w / 8, h, z], g); t.rotation.y = Math.PI / 2; t.scale.y = .35; }
    for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(5, 3, 5), conc, [x - w * .4 + i * w * .2, h + d * .175 + 1, z], g); return b; };
  hall(-28, 0, 120, 22, 36); hall(-12, -48, 104, 18, 30);
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(18, 30, 20), [wall, wall, roof, roof, wall, wall], [-70 + i * 30, 15, 30], g);
  // chimneys
  const stripes = canvasTex(64, 512, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#e8e2d8' : '#b23a2a'; c.fillRect(0, i * 64, 64, 64); } });
  const chm = new THREE.MeshStandardMaterial({ map: stripes, roughness: .8 });
  for (let i = 0; i < 4; i++) { const x = -70 + i * 30; mesh(new THREE.CylinderGeometry(3.2, 5.2, 92, 24), chm, [x, 46, 50], g); mesh(new THREE.CylinderGeometry(3.6, 3.6, 1.4, 24), rib, [x, 92, 50], g); mesh(new THREE.CircleGeometry(2.9, 20), mat('#0a0a0a'), [x, 92.8, 50], g).rotation.x = -Math.PI / 2; }
  // fuel tanks
  const tank = mat('#c9c3b4', { roughness: .55, metalness: .3 });
  for (const [x, z, r] of [[78, -52, 19], [122, -52, 19], [80, -6, 17], [122, -6, 17], [102, -98, 14]]) { mesh(new THREE.CylinderGeometry(r, r, 17, 36), tank, [x, 8.5, z], g); mesh(new THREE.ConeGeometry(r, 3, 36), tank, [x, 18.4, z], g); mesh(new THREE.TorusGeometry(r, .4, 6, 40), rib, [x, 17, z], g).rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(r + 6, 1, 4, 40), conc, [x, .6, z], g).rotation.x = Math.PI / 2; }
  // switchyard
  const steel = [], bar = (ax, ay, az, bx, by, bz, r = .28) => { const a = V(ax, ay, az), b = V(bx, by, bz), d = b.clone().sub(a); const c = new THREE.CylinderGeometry(r, r, d.length(), 4, 1, true); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); c.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); steel.push(c); };
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = 40 + i * 14, z = 28 + j * 22; for (const s of [-1, 1]) { bar(x + s * 2.4, 0, z, x + s * .6, 17, z); } for (let h = 3; h < 17; h += 4.5) bar(x - 2, h, z, x + 1.4, h + 4, z, .16); bar(x - 5, 16, z, x + 5, 16, z, .2); if (j < 2) for (const s of [-4, 0, 4]) bar(x + s, 16, z, x + s, 15, z + 22, .08);
    mesh(new THREE.BoxGeometry(4, 4, 5), rib, [x, 2, z + 11], g); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.5, .5, 3, 8), mat('#7a3b2c'), [x + s, 5.5, z + 11], g); }
  mesh(mergeGeometries(steel), mat('#8b9097', { metalness: .6, roughness: .45 }), null, g);
  const r = rng(8);
  for (let i = 0; i < 34; i++) mesh(new THREE.BoxGeometry(8 + r() * 20, 4 + r() * 6, 7 + r() * 12), [wall, wall, roof, roof, wall, wall], [-190 + r() * 90, 3, -130 + r() * 260], g);
  const pts = []; for (let x = -100; x <= 140; x += 30) pts.push([x, 66], [x, -76]); for (let z = -60; z <= 60; z += 30) pts.push([-104, z], [146, z]);
  for (let i = 0; i < 5; i++) pts.push([40 + i * 17, 20, 12], [-60 + i * 26, -24, 12]);
  const L = lamps(g, pts);
  const sc = scorch(g);
  const hits = [V(-55, 26, 4), V(82, 18, -40), V(74, 8, 48), V(8, 21, -48), V(-2, 14, 52)];
  const marks = [sc(-55, 30, 2, 36), sc(82, 20, -40, 30), sc(74, .5, 48, 55), sc(8, 25, -48, 30), sc(-2, .5, 58, 44)];
  return {
    group: g, hits,
    update(t, events) {
      const last = events[events.length - 1].t; let k = 1;
      for (const e of events) { const a = t - e.t; if (a > 0 && a < .35) k *= .35 + .65 * (Math.sin(a * 75) > 0 ? 1 : .1); }
      const a = t - (last + .15); if (a > 0) k *= a > .75 ? 0 : (Math.sin(a * 58) + Math.sin(a * 23) > .2 ? .8 - a * .7 : .04);
      wall.emissiveIntensity = 1.6 * k; L.set(clamp(k)); events.forEach((e, i) => marks[i].visible = t > e.t);
    },
  };
}

export function makeExchange() {
  const g = new THREE.Group();
  const tex = groundTex(41, (c, px, k, r) => {
    rect(c, px, k, 0, 0, 120, 90, '#77706a');
    for (let x = -360; x <= 360; x += 90) rect(c, px, k, x + 45, 0, 11, 800, '#403c3a'); for (let z = -360; z <= 360; z += 80) rect(c, px, k, 0, z + 40, 800, 11, '#403c3a');
  }, 2048, 800);
  const ground = mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), null, g); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
  const plain = mesh(new THREE.PlaneGeometry(14000, 14000), mat('#736050', { roughness: 1 }), [0, -1, 0], g); plain.rotation.x = -Math.PI / 2; plain.castShadow = false;
  const w1 = windows(51, 12, 6, '#b19b78', .5), w2 = windows(52, 9, 5, '#a48d70', .45), roof = mat('#6c655c'), conc = mat('#8d8478');
  const block = (x, z, w, h, d, m) => { mesh(new THREE.BoxGeometry(w, h, d), [m, m, roof, roof, m, m], [x, h / 2, z], g); mesh(new THREE.BoxGeometry(w + 1, 1.2, d + 1), conc, [x, h + .5, z], g);
    for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(3.5, 2, 3), roof, [x - w * .3 + i * w * .2, h + 2, z + (i % 2 ? 3 : -3)], g); };
  block(-21, 4, 30, 25, 20, w1); block(15, -8, 24, 19, 18, w2);
  mesh(new THREE.BoxGeometry(12, 8, 9), conc, [-3, 4, 0], g);
  const r = rng(61), filler = [windows(53, 6, 2, '#9c8466', .3), windows(54, 5, 3, '#8a755c', .25)];
  for (let i = 0; i < 200; i++) { const cx = Math.round((r() - .5) * 7) * 90, cz = Math.round((r() - .5) * 8) * 80; const x = cx + (r() - .5) * 62, z = cz + (r() - .5) * 52;
    if ((Math.abs(x) < 58 && z > -48 && z < 130) ) continue; const h = 4 + r() * 8, m = filler[i % 2]; mesh(new THREE.BoxGeometry(9 + r() * 14, h, 8 + r() * 12), [m, m, roof, roof, m, m], [x, h / 2, z], g); }
  // mast (pivot at base)
  const mast = new THREE.Group(); mast.position.set(27, 0, 14); g.add(mast);
  const parts = [], white = [], H = 58;
  const bar = (list, a, b, rad) => { const d = b.clone().sub(a); const c = new THREE.CylinderGeometry(rad, rad, d.length(), 5, 1, true); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); list.push(c); };
  const corner = (i, y) => { const s = lerp(4.6, 1.1, y / H); return V([-1, 1, 1, -1][i % 4] * s, y, [-1, -1, 1, 1][i % 4] * s); };
  for (let j = 0; j < 12; j++) { const y0 = j * H / 12, y1 = (j + 1) * H / 12; for (let i = 0; i < 4; i++) { bar(parts, corner(i, y0), corner(i, y1), .3); bar(parts, corner(i, y1), corner(i + 1, y1), .16); bar(parts, corner(i, y0), corner(i + 1, y1), .14); bar(parts, corner(i + 1, y0), corner(i, y1), .14); } }
  bar(parts, V(0, H, 0), V(0, H + 9, 0), .18);
  mesh(mergeGeometries(parts), mat('#b8321f', { roughness: .55, metalness: .3, emissive: '#2a0602' }), null, mast);
  const dm = mat('#d8d3c8', { roughness: .5, side: THREE.DoubleSide });
  for (const [y, a, rr] of [[34, .2, 2.4], [40, 2.2, 2], [46, -1.4, 1.8], [52, .9, 1.5], [44, .5, 1.4]]) { const d = new THREE.Group(); d.position.y = y; d.rotation.y = a; mast.add(d); const s = lerp(4.6, 1.1, y / H) * 1.25;
    const dish = mesh(new THREE.SphereGeometry(rr * 1.8, 24, 8, 0, Math.PI * 2, 0, .59), dm, [0, 0, s + rr * 1.3], d); dish.rotation.x = -Math.PI / 2; mesh(new THREE.CylinderGeometry(.12, .12, rr, 6), dm, [0, 0, s + .2], d).rotation.x = Math.PI / 2; }
  const L = lamps(g, [[-48, 30], [-20, 34], [8, 34], [40, 30], [46, -4], [-48, -22], [46, -30], [-10, 58], [24, 62], [-44, 62]], 22);
  const sc = scorch(g);
  const hits = [V(-24, 26, 6), V(15, 20, -6), V(26, 3, 16)];
  const marks = [sc(-24, 26.4, 5, 24), sc(15, 20.4, -8, 20), sc(26, .5, 18, 34)];
  return {
    group: g, hits, mast,
    update(t, events) {
      let k = 1; for (const e of events) { const a = t - e.t; if (a > 0 && a < .3) k *= Math.sin(a * 80) > 0 ? .9 : .15; }
      const a = t - events[2].t - .1; if (a > 0) k *= a > .5 ? 0 : (Math.sin(a * 60) > 0 ? .5 : .05);
      w1.emissiveIntensity = w2.emissiveIntensity = 1.6 * k; filler.forEach(m => m.emissiveIntensity = 1.2 * (.3 + .7 * k)); L.set(clamp(k));
      events.forEach((e, i) => marks[i].visible = t > e.t);
      const f = clamp((t - events[2].t - .2) / 1.25); const ang = Math.pow(f, 2.2) * 1.5;
      mast.rotation.set(ang * .25, 0, ang);   // leans west-south, away from the blocks' roofs
    },
  };
}

export const desertH = (x, z) => { const a = fbm(x / 240 + 3.1, z / 240 + 1.7, 5); const ridge = 1 - Math.abs(fbm(x / 410 + 9, z / 410, 4) * 2 - 1.0); return a * 62 + Math.pow(clamp(ridge), 3) * 46 + fbm(x / 34, z / 34, 3) * 4 - 40; };
export function makeDesert() {
  const g = new THREE.Group(), N = 520, S = 4200;
  const geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, desertH(P.getX(i), P.getZ(i)));
  geo.computeVertexNormals();
  const tex = canvasTex(1024, 1024, (c, w) => { const r = rng(71); c.fillStyle = '#b08257'; c.fillRect(0, 0, w, w); for (let i = 0; i < 26000; i++) { c.fillStyle = `rgba(${r() < .5 ? '92,60,38' : '214,170,118'},${.06 + r() * .16})`; const s = 1 + r() * r() * 12; c.fillRect(r() * w, r() * w, s * 2.5, s); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(30, 30);
  const m = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), null, g);
  const r = rng(72), rock = new THREE.DodecahedronGeometry(1), rm = mat('#9c7450', { roughness: 1 });
  const rocks = new THREE.InstancedMesh(rock, rm, 2200), o = new THREE.Object3D();
  for (let i = 0; i < 2200; i++) { const x = (r() - .5) * 900, z = (r() - .5) * 2000; o.position.set(x, desertH(x, z), z); o.scale.set(.4 + r() * r() * 2.4, .3 + r() * r() * 1.4, .4 + r() * r() * 2.4); o.rotation.set(r(), r() * 6, r()); o.updateMatrix(); rocks.setMatrixAt(i, o.matrix); }
  rocks.receiveShadow = true; rocks.scale.set(1, 1, 1); g.add(rocks);
  return { group: g };
}
