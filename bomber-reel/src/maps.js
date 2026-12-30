import * as THREE from 'three';
import * as topojson from 'topojson-client';
import { V, canvasTex, rng, mesh } from './util.js';

const get = async n => (await fetch(`/node_modules/world-atlas/${n}.json`)).json();
function trace(c, geom, proj) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  for (const poly of polys) for (const ring of poly) { let last = null; ring.forEach((p, i) => { const q = proj(p); const jump = last && Math.abs(p[0] - last[0]) > 180; i && !jump ? c.lineTo(...q) : c.moveTo(...q); last = p; }); }
}
const features = (topo, key) => topojson.feature(topo, topo.objects[key]).features;
function paperGrain(c, w, h, seed, n) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${r() < .5 ? '80,60,30' : '255,250,230'},${.03 + r() * .08})`; const s = 1 + r() * 2.5; c.fillRect(r() * w, r() * h, s, s * (.5 + r())); }
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = 80 + r() * 420; const g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(120,95,50,${.02 + r() * .05})`); g.addColorStop(1, 'rgba(120,95,50,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); }
}
const LAND = '#d7c193', SEA = '#86a9b5', INK = '#4a4133', RED = '#cf4a22';

export async function makeGlobe() {
  const [c50] = await Promise.all([get('countries-50m')]);
  const cs = features(c50, 'countries');
  const tex = canvasTex(4096, 2048, (c, w, h) => {
    const P = ([lo, la]) => [(lo + 180) / 360 * w, (90 - la) / 180 * h];
    c.fillStyle = SEA; c.fillRect(0, 0, w, h);
    c.beginPath(); cs.forEach(f => trace(c, f.geometry, P)); c.fillStyle = LAND; c.fill(); c.strokeStyle = 'rgba(74,65,51,.55)'; c.lineWidth = 1.3; c.stroke();
    c.strokeStyle = 'rgba(40,60,70,.22)'; c.lineWidth = 1.5;
    for (let lo = -180; lo <= 180; lo += 15) { c.beginPath(); c.moveTo(...P([lo, 90])); c.lineTo(...P([lo, -90])); c.stroke(); }
    for (let la = -75; la <= 75; la += 15) { c.beginPath(); c.moveTo(...P([-180, la])); c.lineTo(...P([180, la])); c.stroke(); }
    c.beginPath(); trace(c, cs.find(f => f.id === '368').geometry, P); c.strokeStyle = RED; c.lineWidth = 5; c.stroke();
    paperGrain(c, w, h, 3, 60000);
  });
  const group = new THREE.Group();
  const globe = mesh(new THREE.SphereGeometry(10, 128, 96), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }), null, group, false);
  const atm = new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 n,v; void main(){ n=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); v=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 n,v; void main(){ float d=dot(normalize(-n),normalize(v)); float a=pow(smoothstep(0.,.42,d),2.2); gl_FragColor=vec4(vec3(.25,.5,1.)*a*.9,a); }` });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(10.55, 96, 64), atm));
  return { group };
}
export const llVec = (lat, lon, r = 10) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return V(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)).multiplyScalar(r); };

export const cx = (lat, lon) => V((lon - 44) * .84, 0, -(lat - 33));
export async function makeChart() {
  const c10 = await get('countries-10m');
  const cs = features(c10, 'countries');
  const LO0 = 30, LO1 = 58, LA0 = 18, LA1 = 54, W = 4096, ppu = W / ((LO1 - LO0) * .84), Hh = Math.round((LA1 - LA0) * ppu);
  const P = ([lo, la]) => [(lo - LO0) * .84 * ppu, (LA1 - la) * ppu];
  const tex = canvasTex(W, Hh, (c, w, h) => {
    c.fillStyle = SEA; c.fillRect(0, 0, w, h);
    // coastal shallows
    c.beginPath(); cs.forEach(f => trace(c, f.geometry, P)); c.lineJoin = 'round';
    for (const [lw, col] of [[34, 'rgba(225,235,225,.18)'], [16, 'rgba(225,235,225,.3)']]) { c.strokeStyle = col; c.lineWidth = lw; c.stroke(); }
    c.fillStyle = LAND; c.fill();
    const r = rng(9);
    // terrain tint over the mountain belt and faint contour rings
    for (let i = 0; i < 700; i++) { const t = r(); const lo = 36 + t * 20 + (r() - .5) * 3, la = 39.5 - t * 11 + (r() - .5) * 2.2; const [x, y] = P([lo, la]); const s = 20 + r() * 80;
      c.fillStyle = 'rgba(150,110,55,.07)'; c.beginPath(); c.ellipse(x, y, s * 1.5, s * .7, .5, 0, 7); c.fill(); c.strokeStyle = 'rgba(130,95,48,.22)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, s, s * .42, .5 + r() * .3, 0, 6 + r()); c.stroke(); }
    c.strokeStyle = SEA; c.lineCap = 'round';
    const river = (pts, lw) => { c.lineWidth = lw; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...P([p[0] + Math.sin(i * 9) * .08, p[1] + Math.cos(i * 7) * .08])) : c.moveTo(...P(p))); c.stroke(); };
    river([[42.2, 37.3], [42.6, 36.9], [43.1, 36.35], [43.3, 35.6], [43.6, 35], [43.7, 34.4], [43.9, 34], [44.4, 33.35], [44.9, 32.9], [45.8, 32.5], [46.6, 32.1], [47.2, 31.6], [47.4, 31.0], [47.8, 30.5], [48.5, 30.0]], 8);
    river([[38.5, 37.4], [38, 36.6], [38.5, 35.9], [39.6, 35.4], [40.9, 34.5], [42, 34.4], [43.3, 33.4], [44.0, 32.6], [44.6, 31.9], [45.4, 31.3], [46.4, 31], [47.4, 31.0]], 8);
    c.beginPath(); cs.forEach(f => trace(c, f.geometry, P)); c.strokeStyle = 'rgba(74,65,51,.6)'; c.lineWidth = 2.2; c.stroke();
    // graticule with tick marks
    c.strokeStyle = 'rgba(50,60,80,.35)'; c.lineWidth = 1.6;
    for (let lo = LO0; lo <= LO1; lo++) { c.beginPath(); c.moveTo(...P([lo, LA0])); c.lineTo(...P([lo, LA1])); c.stroke(); for (let m = LA0; m < LA1; m += 1 / 6) { const [x, y] = P([lo, m]); c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.stroke(); } }
    for (let la = LA0; la <= LA1; la++) { c.beginPath(); c.moveTo(...P([LO0, la])); c.lineTo(...P([LO1, la])); c.stroke(); for (let m = LO0; m < LO1; m += 1 / 6) { const [x, y] = P([m, la]); c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); } }
    c.fillStyle = 'rgba(50,50,70,.6)'; c.font = '500 26px "Barlow Condensed"';
    for (let lo = 36; lo <= 52; lo += 2) for (let la = 27; la <= 39; la += 2) { const [x, y] = P([lo, la]); c.fillText(`${la}°00′N  ${lo}°00′E`, x + 10, y - 9); }
    // compass roses and airways
    const rose = (lo, la, R) => { const [x, y] = P([lo, la]); c.strokeStyle = 'rgba(105,70,120,.5)'; c.lineWidth = 2; for (const q of [R, R * .86]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.stroke(); }
      for (let a = 0; a < 360; a += 5) { const t = a * Math.PI / 180, l = a % 30 ? .93 : .86; c.beginPath(); c.moveTo(x + Math.cos(t) * R * l, y + Math.sin(t) * R * l); c.lineTo(x + Math.cos(t) * R, y + Math.sin(t) * R); c.stroke(); }
      c.beginPath(); c.moveTo(x, y - R * .8); c.lineTo(x + 8, y); c.lineTo(x - 8, y); c.closePath(); c.stroke(); };
    rose(41, 33.4, 130); rose(46.4, 28.8, 150); rose(49.5, 35, 120);
    c.strokeStyle = 'rgba(105,70,120,.3)'; c.lineWidth = 2.5; for (const [a, b] of [[[36, 33.5], [50, 29]], [[38, 27], [52, 37]], [[40, 39], [48, 24]], [[35, 30], [54, 31.5]]]) { c.beginPath(); c.moveTo(...P(a)); c.lineTo(...P(b)); c.stroke(); }
    c.beginPath(); trace(c, cs.find(f => f.id === '368').geometry, P); c.strokeStyle = 'rgba(207,74,34,.25)'; c.lineWidth = 26; c.stroke(); c.strokeStyle = RED; c.lineWidth = 9; c.stroke();
    const name = (t, lo, la, s, col = INK) => { c.font = `600 ${s}px "Barlow Condensed"`; c.letterSpacing = `${s * .28}px`; c.fillStyle = col; c.textAlign = 'center'; c.fillText(t, ...P([lo, la])); c.letterSpacing = '0px'; };
    name('Iraq', 42.6, 32.6, 92, 'rgba(160,55,25,.75)'); name('Saudi Arabia', 44.9, 26.9, 80, 'rgba(74,65,51,.65)'); name('Iran', 50.2, 32.8, 80, 'rgba(74,65,51,.6)'); name('Syria', 38.8, 35, 60, 'rgba(74,65,51,.6)'); name('Turkey', 40.5, 38.4, 60, 'rgba(74,65,51,.6)'); name('Jordan', 37, 31, 46, 'rgba(74,65,51,.6)');
    paperGrain(c, w, h, 5, 140000);
  }, { aniso: 16 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry((LO1 - LO0) * .84, LA1 - LA0), new THREE.MeshBasicMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2; m.position.copy(cx((LA0 + LA1) / 2, (LO0 + LO1) / 2));
  const group = new THREE.Group(); group.add(m); return { group };
}
