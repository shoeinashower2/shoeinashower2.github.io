import * as THREE from 'three';
import { W, H, FPS, DUR, V, clamp, lerp, ss, ease, fbm, rng } from './util.js';
import { makePost, envFromSky } from './post.js';
import { makeB52, wingY, leZ } from './b52.js';
import { makeMissile } from './alcm.js';
import { makePowerPlant, makeExchange, makeDesert, desertH } from './targets.js';
import { makeGlobe, makeChart, llVec, cx } from './maps.js';
import { makeExplosions } from './fx.js';
import { headline, footnote, callout, planeIcon, textLine, boxes, F } from './overlay.js';

const out = document.getElementById('out'), ctx = out.getContext('2d');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
for (const w of [500, 600, 700]) { const f = new FontFace('Barlow Condensed', `url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2)`, { weight: String(w) }); await f.load(); document.fonts.add(f); }

export const EVENTS = {
  cuts: [0, 4, 10, 16, 20, 25, 32, 36, 41, 44, 47, 51],
  release: Array.from({ length: 11 }, (_, i) => 16.35 + i * .29),
  drop: 20.3, wings: 21.8, engine: 23.35,
  plant: [37.1, 37.8, 38.5, 39.2, 39.9], exchange: [41.45, 41.95, 42.45], topple: 42.65,
  strikes: Array.from({ length: 8 }, (_, i) => 44.35 + i * .23),
};
const post = makePost(renderer);

/* ---------- helpers ---------- */
const sunDir = (x, y, z) => V(x, y, z).normalize();
function lights(scene, dir, { sun = 3.4, sunCol = 0xffa35c, sky = 0x6f8fd0, gnd = 0x8a6a5c, hemi = 1.1, box = 40, far = 300 } = {}) {
  const d = new THREE.DirectionalLight(sunCol, sun); d.position.copy(dir).multiplyScalar(far / 2); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  Object.assign(d.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 1, far }); d.shadow.bias = -.0004; d.shadow.normalBias = box / 700; d.shadow.radius = 3;
  const h = new THREE.HemisphereLight(sky, gnd, hemi); scene.add(d, d.target, h); return { d, h };
}
function camera(fov = 45, near = 1, far = 100000) { return new THREE.PerspectiveCamera(fov, W / H, near, far); }
function aim(cam, pos, look, t, { roll = 0, hand = 1, shiftY = 0, shiftX = 0, shake = 0, up = V(0, 1, 0) } = {}) {
  const d = pos.distanceTo(look), j = (s, f) => (fbm(t * f, s, 3) - .45) * 2;
  cam.position.copy(pos); cam.up.copy(up);
  const L = look.clone().add(V(j(1.3, .9), j(7.1, .8), j(3.7, .7)).multiplyScalar(.007 * d * hand));
  cam.position.add(V(j(11, .6), j(13, .7), j(17, .5)).multiplyScalar(.003 * d * hand));
  if (shake > .001) cam.position.add(V(j(21, 17), j(23, 19), j(29, 15)).multiplyScalar(shake * d * .012));
  cam.lookAt(L); cam.rotateZ(roll + j(5, .5) * .006 * hand + shake * j(31, 14) * .02);
  cam.setViewOffset(W, H, -shiftX, -shiftY, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
const project = (cam, p) => { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };
function setSky(dir, { stars = 1, warm = 1, cover = .53, t = 0 } = {}) { post.skyU.uSun.value.copy(dir); post.skyU.uStars.value = stars; post.skyU.uSkyWarm.value = warm; post.cloud.uCover.value = cover; post.cloud.uDrift.value.set(t * 14, 0, t * 230); }
const env = envFromSky(renderer, sunDir(.8, .2, -.4));

/* ---------- bombers above the clouds (shots 1, 3, 4, 5, 11) ---------- */
function makeAir() {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = .6;
  const L = lights(scene, sunDir(1, .2, 0), { box: 34, sun: 2.9, sunCol: 0xffc89c, sky: 0x8ea6d8, gnd: 0x8d8590, hemi: 1.1 });
  const bounce = new THREE.DirectionalLight(0xb4aeb8, .7); bounce.position.set(-20, -100, 10); scene.add(bounce);
  const lead = makeB52({ flex: 3.1 }); scene.add(lead.group);
  const wingmen = [[-92, 16, -125], [112, 30, -190], [-190, 42, -330], [55, 52, -350], [-35, -6, -480], [215, 12, -430]].map((p, i) => { const b = makeB52({ flex: 3.1, stores: i < 2, detail: false }); b.group.position.set(...p); b.group.traverse(o => o.castShadow = o.receiveShadow = false); scene.add(b.group); return { ...b, p: V(...p), i }; });
  const solo = makeMissile(); scene.add(solo.group);
  const setSun = d => { L.d.position.copy(d).multiplyScalar(150); };
  function reset(t) {
    lead.group.position.set(0, 0, 0); lead.group.rotation.set(0, 0, 0); solo.group.visible = false;
    for (const m of lead.missiles) { m.group.visible = true; m.group.position.copy(m.home); m.group.rotation.set(0, 0, 0); m.set(0, 0); }
    for (const w of wingmen) { w.group.visible = true; w.group.position.copy(w.p).add(V(Math.sin(t * .5 + w.i) * 1.2, Math.sin(t * .7 + w.i * 2) * .9, 0)); w.group.rotation.z = Math.sin(t * .6 + w.i) * .012; }
  }
  return { scene, lead, wingmen, solo, setSun, reset };
}
const air = makeAir();
/* release order: alternate wings, lowest missile of a cluster first */
const order = air.lead.missiles.map((m, i) => ({ m, k: (m.low ? 0 : 1) * 10 + (m.station > 5 ? 0 : 1) * 2 + (m.side > 0 ? 0 : 1) + i * .001 })).sort((a, b) => a.k - b.k).map(o => o.m);
function fall(obj, home, a, side) {
  obj.position.copy(home).add(V(side * a * a * .25, -(a < 1.6 ? 3.2 * a * a : 8.2 + 10.2 * (a - 1.6)), -(a < 1.6 ? 1.5 * a * a : 3.84 + 4.8 * (a - 1.6))));
  obj.rotation.set(Math.min(a, 1.5) * .16, 0, side * Math.sin(a * 2.1) * .09);
}

/* ---------- globe ---------- */
const globe = await makeGlobe();
const globeScene = new THREE.Scene(); const spin = new THREE.Group(); spin.add(globe.group); globeScene.add(spin);
lights(globeScene, sunDir(.55, .35, .75), { sun: 2.3, sunCol: 0xffd2a0, sky: 0x8aa4d8, gnd: 0x2a2f45, hemi: .75, box: 1 });
const ROUTE = [[32.5, -93.66], [35, -77], [39, -52], [37, -24], [35.9, -5.6], [37.5, 6], [34.5, 19], [32.5, 28], [28.5, 33.5], [26.5, 37.5], [27.8, 40.2], [29.6, 42.5]];
const route = new THREE.CatmullRomCurve3(ROUTE.map(([a, o]) => V(o, a, 0))).getSpacedPoints(300).map(p => [p.y, p.x]);

/* ---------- desert ---------- */
const desert = makeDesert(); const desertScene = new THREE.Scene(); desertScene.environment = env; desertScene.environmentIntensity = .55; desertScene.add(desert.group);
const desertSun = sunDir(-.85, .2, .3);
const dL = lights(desertScene, desertSun, { box: 90, far: 500, sun: 4.2, sky: 0x8a9fd0, gnd: 0x9a6a48, hemi: .9 });
desertScene.fog = new THREE.FogExp2(new THREE.Color(.33, .27, .29), .00062);
const flight = [V(0, 0, 0), V(-6, 1.6, 9), V(6, -1.4, 17)].map(o => { const m = makeMissile(); m.group.scale.setScalar(1); desertScene.add(m.group); return { m, o }; });
const flightY = z => { let h = -1e9, s = 0; for (let k = -4; k <= 4; k++) h = Math.max(h, desertH(0, z + k * 22), desertH(-7, z + k * 22), desertH(8, z + k * 22)); return h + 13; };

/* ---------- targets ---------- */
function targetScene(make, times, scales, groundY) {
  const T = make(), scene = new THREE.Scene(); scene.add(T.group); scene.environment = env; scene.environmentIntensity = .35;
  const sun = sunDir(-.8, .24, .45);
  lights(scene, sun, { box: 260, far: 900, sun: 2.5, sunCol: 0xff9a55, sky: 0x5a74b8, gnd: 0x6a4c3e, hemi: .85 });
  scene.fog = new THREE.FogExp2(new THREE.Color(.17, .15, .2), .00052);
  const events = T.hits.map((pos, i) => ({ t: times[i], pos, scale: scales[i] }));
  const fx = makeExplosions(scene, events, { groundY });
  return { scene, T, fx, events, sun };
}
const plant = targetScene(makePowerPlant, EVENTS.plant, [2.5, 2.4, 2.1, 2.0, 2.3], .2);
const exch = targetScene(makeExchange, EVENTS.exchange, [1.15, 1.05, .95], .2);
const dustPuffs = exch.fx.puffs;

/* ---------- chart ---------- */
const chart = await makeChart(); const chartScene = new THREE.Scene(); chartScene.add(chart.group);
const TARGETS = [[36.34, 43.13, 'Mosul'], [30.51, 47.78, 'Basra'], [35.35, 44.35], [34.45, 43.55], [33.45, 43.25], [33.25, 44.55], [32.4, 44.55], [31.1, 46.2]];
const COUNTS = [5, 5, 4, 5, 4, 4, 4, 4];
const LAUNCH = [29.55, 42.5];
const trails = (() => { const r = rng(12), list = []; COUNTS.forEach((n, ti) => { const [la, lo] = TARGETS[ti]; for (let i = 0; i < n; i++) { const a = cx(...LAUNCH), b = cx(la, lo), d = b.clone().sub(a), nrm = V(-d.z, 0, d.x).normalize(); const bend = (ti - 3.5) * .09 + (i - (n - 1) / 2) * .13 + (r() - .5) * .08; const c = a.clone().addScaledVector(d, .5).addScaledVector(nrm, bend * 2.2); list.push({ curve: new THREE.QuadraticBezierCurve3(a, c, b).getPoints(60), delay: r() * .9, ti }); } }); return list; })();
console.assert(trails.length === 35);
function drawTrail(c, cam, tr, p, alpha, width) {
  const n = Math.floor(p * 60); if (n < 1) return; c.save(); c.strokeStyle = `rgba(190,45,18,${alpha})`; c.lineWidth = width; c.lineCap = 'round'; c.beginPath(); let q;
  for (let i = 0; i <= n; i++) { q = project(cam, tr.curve[i]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke();
  if (p < 1) { c.fillStyle = '#c4361a'; c.beginPath(); c.arc(q[0], q[1], width * 1.25, 0, 7); c.fill(); } c.restore();
}
function marker(c, q, lit, burst) {
  c.save(); c.translate(q[0], q[1]); c.lineWidth = 5; c.strokeStyle = '#1f1b14'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fillStyle = lit ? '#cf3d1b' : 'rgba(250,240,215,.85)'; c.fill(); c.stroke();
  c.beginPath(); for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { c.moveTo(x * 20, y * 20); c.lineTo(x * 33, y * 33); } c.stroke();
  if (burst >= 0 && burst < 1) { c.strokeStyle = `rgba(207,61,27,${1 - burst})`; c.lineWidth = 8 * (1 - burst) + 2; c.beginPath(); c.arc(0, 0, 22 + burst * 75, 0, 7); c.stroke();
    c.fillStyle = `rgba(255,205,90,${Math.max(0, 1 - burst * 3)})`; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.fill(); }
  c.restore();
}
function chartView(t, a, dur, shake = 0) {
  const cam = camera(36, .5, 500); const k = ease(a / dur);
  const center = cx(lerp(32.7, 33.0, k), lerp(44.9, 44.75, k)), D = lerp(29.5, 27, k), el = 58 * Math.PI / 180;
  aim(cam, center.clone().add(V(lerp(-1.2, .4, k), Math.sin(el) * D, Math.cos(el) * D)), center, t, { hand: .45, shiftY: 10, shake });
  return cam;
}
function chartLabels(c, cam, alpha) {
  const q = (la, lo) => project(cam, cx(la, lo));
  const m = q(36.34, 43.13), b = q(30.51, 47.78), l = q(...LAUNCH);
  textLine(c, 'Mosul', m[0] + 44, m[1] + 4, 54, { ink: true, alpha }); textLine(c, 'Basra', b[0] - 8, b[1] + 84, 54, { ink: true, alpha, align: 'center' });
  textLine(c, 'Launch point', l[0] + 6, l[1] + 70, 50, { ink: true, alpha, align: 'left' });
  c.save(); c.globalAlpha = alpha; c.strokeStyle = '#1f1b14'; c.lineWidth = 6; c.beginPath(); c.arc(l[0], l[1], 17, 0, 7); c.stroke(); c.fillStyle = '#1f1b14'; c.beginPath(); c.arc(l[0], l[1], 6, 0, 7); c.fill(); c.restore();
}

/* ---------- shots: each returns {scene, cam, opts, draw(ctx)} ---------- */
const SHOTS = [
  // 1: front-side, sink beneath the lead aircraft, roll to show the missiles
  (t, a) => {
    air.reset(t); const sun = sunDir(.8, .15, -.5); air.setSun(sun); setSky(sun, { t });
    const k = ease((a - .5) / 3.3), cam = camera(46);
    const az = lerp(.62, .93, k), r = lerp(141, 25, k * k), elev = lerp(.13, -.52, k);
    const look = V(lerp(0, 4.8, k), lerp(-1, .6, k), lerp(0, 1.2, k));
    const pos = look.clone().add(V(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev)).multiplyScalar(r));
    aim(cam, pos, look, t, { roll: lerp(0, -.3, k), shiftY: lerp(180, 160, k) });
    return { scene: air.scene, cam, opts: { sky: 1, clouds: 1 }, draw: c => headline(c, 'These bombers struck Iraq without crossing its border', 'January 1991', a + .2, { size: 94 }) };
  },
  // 2: the globe
  (t, a) => {
    const k = ease((a - .25) / 4.9);
    const lat = lerp(31, 30, k), lon = lerp(-80, 24, k);
    const v = llVec(lat, lon, 1), e = V(0, 1, 0).cross(v).normalize(), n = v.clone().cross(e);
    spin.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, n, v).transpose()); spin.updateMatrixWorld(true);
    const cam = camera(35, 1, 400), D = lerp(78, 68, k); aim(cam, V(0, 0, D), V(0, 0, 0), t, { hand: .4, shiftY: 210 });
    const sun = sunDir(.8, .1, -.6); setSky(sun, { warm: 0, stars: 1 });
    const prog = clamp(ease((a - .4) / 4.6));
    return { scene: globeScene, cam, opts: { sky: 1, clouds: 0, bloom: .2 }, draw: c => {
      const n = Math.floor(prog * (route.length - 1)), pt = i => spin.localToWorld(llVec(route[i][0], route[i][1], 10.04));
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#ee3a20'; c.lineWidth = 9; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 8; c.beginPath(); let pen = false;
      for (let i = 0; i <= n; i++) { const p = pt(i); if (p.clone().normalize().dot(cam.position.clone().sub(p).normalize()) < .03) { pen = false; continue; } const q = project(cam, p); pen ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); pen = true; } c.stroke(); c.restore();
      const i = Math.max(1, n), p1 = project(cam, pt(i)), p0 = project(cam, pt(i - 1));
      planeIcon(c, p1[0], p1[1], Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1])), 1.7, '#fff');
      headline(c, 'Seven B-52Gs. One secret mission.', 'Louisiana to Saudi Arabia', a, { size: 94 });
      const hours = prog >= .995 ? '14+' : String(Math.floor(prog * 14));
      textLine(c, hours, 70, 700, 150, { name: 'counter' }); c.font = F(150); textLine(c, 'hours', 70 + c.measureText(hours).width + 22, 700, 68, { weight: 600, name: 'hours' });
    } };
  },
  // 3: push toward the missiles, with callouts
  (t, a) => {
    air.reset(t); const sun = sunDir(.75, -.02 + .12, .62); air.setSun(sunDir(.7, -.1, .7)); setSky(sun, { t });
    const k = ease(a / 6), cam = camera(40);
    const m = air.lead.missiles.find(m => m.side > 0 && m.station > 5 && !m.low && m.home.x > 7).home;
    const look = m.clone().add(V(-.5, 0, 0));
    const pos = look.clone().add(V(1.6, -13, lerp(1.8, .5, k)).normalize().multiplyScalar(lerp(25, 20.5, k)));
    aim(cam, pos, look, t, { hand: .35, shiftY: 90, up: V(-1, 0, 0) });
    return { scene: air.scene, cam, opts: { sky: 1, clouds: 1, exposure: 1.2 }, draw: c => {
      headline(c, '39 cruise missiles under the wings', 'AGM-86C, never before used in combat', a);
      const P = (dz, dy = 0) => project(cam, m.clone().add(V(0, dy, dz)));
      const nose = P(3.15), tail = P(-3.15);
      callout(c, 'GPS guidance', P(.6, -.3), [70, 640], ss(.9, 1.4, a));
      // dimension line under the whole missile
      const kd = ss(2.3, 2.9, a); if (kd > 0) { c.save(); c.globalAlpha = kd; c.strokeStyle = '#fff'; c.lineWidth = 3; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 8;
        const under = dz => project(cam, m.clone().add(V(.85, -.3, dz))); const n2 = under(3.15), t2 = under(-3.15); c.beginPath(); c.moveTo(n2[0], n2[1]); c.lineTo(t2[0], t2[1]); for (const [p, q] of [[n2, nose], [t2, tail]]) { c.moveTo(p[0] + (q[0] - p[0]) * .25, p[1] - 14); c.lineTo(p[0], p[1] + 14); } c.stroke(); c.restore();
        textLine(c, '20 ft 9 in long', (n2[0] + t2[0]) / 2, Math.max(n2[1], t2[1]) + 72, 46, { weight: 600, align: 'center', alpha: kd }); }
      callout(c, 'Jet engine, off until launch', P(-2.7, -.2), [110, 1390], ss(3.8, 4.4, a));
    } };
  },
  // 4: release
  (t, a) => {
    air.reset(t); const sun = sunDir(.8, .14, .35); air.setSun(sunDir(.8, -.05, .5)); setSky(sun, { t });
    order.forEach((m, i) => { const td = EVENTS.release[i]; if (td !== undefined && t > td) { const u = t - td; fall(m.group, m.home, u, m.side); m.set(ss(1, 2, u), ss(1.9, 2.3, u), t); } });
    const k = ease(a / 4), cam = camera(48);
    const look = V(lerp(3, 2.5, k), lerp(-3.5, -9, k), lerp(1, -2, k));
    const pos = V(lerp(27, 33, k), lerp(-14, -19, k), lerp(29, 33, k));
    aim(cam, pos, look, t, { roll: -.12, shiftY: 110 });
    return { scene: air.scene, cam, opts: { sky: 1, clouds: 1, exposure: 1.15 }, draw: c => headline(c, '35 launch. 4 stay behind.', 'Faults kept four on board', a) };
  },
  // 5: follow one missile down, circling it
  (t, a) => {
    air.reset(t); const sun = sunDir(.85, .16, -.2); air.setSun(sun); setSky(sun, { t, cover: .55 });
    const m = order[0], home = m.home; m.group.visible = false;
    order.slice(1).forEach(x => x.group.visible = false);
    const s = air.solo; s.group.visible = true;
    const td = EVENTS.drop, u = Math.max(0, t - td), ue = Math.max(0, t - EVENTS.engine);
    // fall, then level off and accelerate once the engine lights
    const drop = u < 1.5 ? 4.2 * u * u : 9.45 + 12.6 * (u - 1.5);
    const level = ue > 0 ? 12.6 * (ue - (1 - Math.exp(-1.6 * ue)) / 1.6) : 0;
    s.group.position.copy(home).add(V(u * .9, -(drop - level * .95), -u * 1.2 + ue * ue * 5));
    s.group.rotation.set(.16 * ss(0, .8, u) * (1 - ss(0, 1, ue)) - .03, 0, .1 * Math.sin(u * 2.4) * Math.exp(-u * .5));
    const deploy = ss(EVENTS.wings, EVENTS.wings + 1.0, t); s.set(deploy, 1.7 * ss(EVENTS.engine, EVENTS.engine + .25, t), t);
    const p = s.group.position;
    const az = lerp(2.25, .35, ease(a / 5)) + ss(3.2, 5, a) * 1.9, el = lerp(-.1, .42, ss(.3, 1.9, a)) - ss(3.1, 4.2, a) * .22;
    const r = lerp(19, 16.5, ss(0, 2, a)) + ss(4.2, 5, a) * 4;
    const cam = camera(46);
    aim(cam, p.clone().add(V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r)), p, t, { shiftY: 120, hand: .7 });
    const stage = t < EVENTS.wings ? 0 : t < EVENTS.engine ? 1 : 2;
    const [h, sub, since] = [['Drop.', 'The missile falls clear', EVENTS.drop], ['Wings open.', 'Wings, tail and inlet unfold', EVENTS.wings], ['Engine lights.', 'The jet engine takes over', EVENTS.engine]][stage];
    return { scene: air.scene, cam, opts: { sky: 1, clouds: 1, exposure: 1.1, bloom: .5 }, draw: c => { if (t >= EVENTS.drop) headline(c, h, sub, t - since + .08, { size: 120 }); } };
  },
  // 6: chart, trails fan out
  (t, a) => {
    const cam = chartView(t, a, 7);
    return { scene: chartScene, cam, opts: { film: 0, bloom: 0, grain: .035 }, ink: true, draw: c => {
      for (const tr of trails) drawTrail(c, cam, tr, ease((a - .35 - tr.delay * .8) / 4.6), .78, 3.6);
      TARGETS.forEach(([la, lo], i) => marker(c, project(cam, cx(la, lo)), false, -1));
      // seven bombers reach the launch point, then turn for home
      for (let i = 0; i < 7; i++) {
        const u = clamp((a - .6 - i * .16) / 4.8), L = cx(...LAUNCH);
        const path = new THREE.CubicBezierCurve3(L.clone().add(V(-.15 * (i % 3), 0, .3)), L.clone().add(V(-.3 - i * .1, 0, -.9 - i * .04)), L.clone().add(V(-1.5 - i * .06, 0, -.8)), L.clone().add(V(-1.2 - (i % 4) * .3, 0, .15 + i * .14)));
        const p = project(cam, path.getPoint(ease(u))), q = project(cam, path.getPoint(Math.min(1, ease(u) + .02))), o = u >= 1 ? project(cam, path.getPoint(.98)) : null;
        const d = o ? [p[0] - o[0], p[1] - o[1]] : [q[0] - p[0], q[1] - p[1]];
        planeIcon(c, p[0], p[1], Math.atan2(d[0], -d[1]), .95, '#2a2a30');
      }
      chartLabels(c, cam, ss(.2, .6, a));
      headline(c, '35 missiles, 8 targets', 'Launched about 100 miles south of Iraq', a, { ink: true });
    } };
  },
  // 7: low over desert hills
  (t, a) => {
    const z = -420 + a * 235;
    const y = flightY(z);
    flight.forEach(({ m, o }, i) => { const zz = z + o.z; m.group.position.set(o.x, y + o.y + Math.sin(t * 2 + i * 2) * .25, zz); m.group.rotation.set(0, 0, Math.sin(t * 1.3 + i) * .06); m.set(1, .55, t + i); });
    dL.d.target.position.set(0, y - 15, z); dL.d.position.copy(dL.d.target.position).addScaledVector(desertSun, 250); dL.d.target.updateMatrixWorld();
    const k = ease((a - .6) / 2.9), lead = V(0, y, z + 8.5);
    const az = lerp(Math.PI - .12, Math.PI / 2 + .12, k), r = lerp(30, 53, k), el = lerp(.25, .09, k);
    const pos = lead.clone().add(V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r));
    pos.y = Math.max(pos.y, desertH(pos.x, pos.z) + 5);
    const cam = camera(46, 1, 20000); aim(cam, pos, lead, t, { shiftY: 110, hand: 1.3 });
    setSky(desertSun, { stars: .5 });
    return { scene: desertScene, cam, opts: { sky: 1, clouds: 0 }, draw: c => headline(c, 'Low, and below radar', 'Guided by GPS', a, { size: 104 }) };
  },
  // 8: power plant
  (t, a) => {
    const P = plant, k = a / 5;
    P.T.update(t, P.events);
    const cam = camera(44, 2, 30000); const pos = V(lerp(285, 225, k), lerp(430, 390, k), lerp(465, 420, k));
    const sh = P.fx.shake(t);
    aim(cam, pos, V(12, 30, -6), t, { shiftY: 110, hand: .6, shake: Math.min(sh, 1.3) });
    setSky(P.sun, { stars: .7 }); P.fx.update(t, cam, P.sun);
    return { scene: P.scene, cam, opts: { sky: 1, clouds: 0, bloom: .6, exposure: 1.05 }, draw: c => headline(c, 'Power plants near Mosul', 'Some 450 miles from the launch point', a) };
  },
  // 9: telephone exchange
  (t, a) => {
    const E = exch, k = a / 3;
    E.T.update(t, E.events);
    const cam = camera(56, 1, 30000); const sh = E.fx.shake(t);
    aim(cam, V(lerp(-16, -8, k), 7, lerp(146, 134, k)), V(2, 30, 0), t, { shiftY: 40, hand: .8, shake: Math.min(sh, 1.2) });
    setSky(E.sun, { stars: .7 }); E.fx.update(t, cam, E.sun);
    // dust where the mast comes down
    const land = EVENTS.topple + 1.25, u = t - land;
    if (u > 0) { for (let i = 0; i < 26; i++) { const f = i / 26, p = V(27 - .45 * 58 * f + Math.sin(i * 7) * 3, 1 + u * 2, 14 + .89 * 58 * f + Math.cos(i * 5) * 3); dustPuffs.add(p, 3 + u * 7, .55 * Math.exp(-u * 1.5), i, (i * .137) % 1, [.42, .3, .2]); } dustPuffs.commit(cam, E.sun); }
    return { scene: E.scene, cam, opts: { sky: 1, clouds: 0, bloom: .55, exposure: 1.05 }, draw: c => headline(c, 'Telephone exchange in Basra', 'Part of the communications network', a) };
  },
  // 10: chart, all eight struck
  (t, a) => {
    let sh = 0; for (const s of EVENTS.strikes) if (t > s) sh += .18 * Math.exp(-(t - s) * 9);
    const cam = chartView(t, a + 2, 6, sh);
    return { scene: chartScene, cam, opts: { film: 0, bloom: 0, grain: .035 }, ink: true, draw: c => {
      for (const tr of trails) drawTrail(c, cam, tr, 1, .42, 3);
      TARGETS.forEach(([la, lo], i) => marker(c, project(cam, cx(la, lo)), t >= EVENTS.strikes[i], (t - EVENTS.strikes[i]) / .7));
      chartLabels(c, cam, 1);
      headline(c, 'Eight targets, one wave', 'Unnamed targets are illustrative', a, { ink: true });
    } };
  },
  // 11: into the sun
  (t, a) => {
    air.reset(t); const sun = sunDir(.09, .085, 1); air.setSun(sunDir(.35, .25, .9)); setSky(sun, { t: t * .5, stars: 1 });
    air.wingmen.forEach(w => w.group.visible = false);
    air.lead.group.position.set(-6 + a * 1.2, -1 + a * .8, -2 + a * 30); air.lead.group.rotation.z = -.02 * a;
    const cam = camera(46); aim(cam, V(-27, 15, -112), V(-2, 8, 60), t, { shiftY: 80, hand: .5 });
    return { scene: air.scene, cam, opts: { sky: 1, clouds: 1, bloom: .45, exposure: .72, fade: ss(3.25, 3.95, a) }, draw: c => {
      const al = 1 - ss(3.35, 3.9, a);
      [['35 hours in the air', .1], ['14,000 miles flown nonstop', .75], ['1 year before the secret came out', 1.4]].forEach(([s, at], i) => textLine(c, s, 70, 300 + i * 112 + (1 - ss(at, at + .3, a)) * 16, i === 0 ? 100 : 70, { alpha: ss(at, at + .3, a) * al, name: 'end' + i }));
    } };
  },
];

export function renderFrame(t, frame = Math.round(t * FPS)) {
  let s = 0; while (s < SHOTS.length - 1 && t >= EVENTS.cuts[s + 1] - 1e-6) s++;
  const a = t - EVENTS.cuts[s];
  const shot = SHOTS[s](t, a);
  const flash = s > 0 ? .6 * Math.max(0, 1 - a / .13) : 0;
  post.render(shot.scene, shot.cam, { ...shot.opts, flash, seed: (frame * 13.7) % 97 });
  ctx.drawImage(renderer.domElement, 0, 0);
  boxes.length = 0; shot.draw(ctx);
  if (shot.opts.fade === undefined || shot.opts.fade < .2) footnote(ctx, !!shot.ink);
  const p = shot.cam.position; return { shot: s + 1, boxes: boxes.slice(), clearance: s === 6 ? p.y - desertH(p.x, p.z) : s === 7 || s === 8 ? p.y : null };
}
window.renderFrame = renderFrame; window.EVENTS = EVENTS; window.ready = true;
