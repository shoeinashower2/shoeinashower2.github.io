import { W, H, clamp, ss } from './util.js';
export const F = (s, w = 700) => `${w} ${s}px "Barlow Condensed"`;
function wrap(c, text, max) { const out = []; let line = ''; for (const word of text.split(' ')) { const t = line ? line + ' ' + word : word; if (c.measureText(t).width > max && line) { out.push(line); line = word; } else line = t; } out.push(line); return out; }
function style(c, ink) { c.fillStyle = ink ? '#1f1b14' : '#fff'; c.shadowColor = ink ? 'rgba(245,235,205,.95)' : 'rgba(0,0,0,.6)'; c.shadowBlur = ink ? 18 : 16; c.shadowOffsetY = ink ? 0 : 3; }
export const boxes = [];                                   // text rectangles of the current frame, for the overlap check
const note = (name, x, y, w, h) => boxes.push({ name, x, y, w, h });
export function textLine(c, str, x, y, size, { weight = 700, ink = false, alpha = 1, align = 'left', name = str } = {}) {
  if (alpha <= 0) return; c.save(); c.globalAlpha = alpha; c.font = F(size, weight); c.textAlign = align; style(c, ink); c.fillText(str, x, y); if (ink) c.fillText(str, x, y);
  const w = c.measureText(str).width; note(name, align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, y - size * .78, w, size); c.restore();
}
export function headline(c, head, sub, a, { ink = false, size = 100, max = 860 } = {}) {
  c.save(); c.font = F(size); const lines = wrap(c, head, max); c.restore();
  const k = ss(0, .28, a), dy = (1 - k) * 18; let y = 300 + dy;
  for (const l of lines) { textLine(c, l, 70, y, size, { ink, alpha: k, name: 'headline' }); y += size * .98; }
  if (sub) textLine(c, sub, 72, y - size * .2 + 8, 50, { weight: 500, ink, alpha: ss(.15, .45, a), name: 'sub' });
}
export function footnote(c, ink) { textLine(c, 'Simplified reconstruction. Unnamed targets and flight paths are illustrative.', 70, 1494, 31, { weight: 500, ink, alpha: .9, name: 'footnote' }); }
export function callout(c, label, p, at, k) {
  if (k <= 0) return; c.save(); c.globalAlpha = k; c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 3; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 8;
  c.font = F(46, 600); const w = c.measureText(label).width, ax = clamp(at[0], 60, W - 160 - w), ay = at[1], above = ay < p[1];
  const ex = clamp(p[0], ax + 12, ax + w - 12), ey = above ? ay + 16 : ay - 48;
  c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + (ex - p[0]) * k, p[1] + (ey - p[1]) * k); c.stroke(); c.beginPath(); c.arc(p[0], p[1], 7, 0, 7); c.fill();
  c.beginPath(); c.moveTo(ax, ey); c.lineTo(ax + w, ey); c.stroke(); c.restore(); textLine(c, label, ax, ay, 46, { weight: 600, alpha: k });
}
export function planeIcon(c, x, y, ang, s, color) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s); c.fillStyle = color; c.beginPath();
  const half = [[0, -24], [3, -18], [3.5, -7], [28, 8], [28, 12], [3.5, 3], [3, 15], [10, 21], [10, 24], [0, 22]];
  half.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); half.slice().reverse().forEach(p => c.lineTo(-p[0], p[1])); c.fill(); c.restore();
}
