/* Mythic effects, batch 4: the ultimates that were still plain rings or scratch lines. Sky Roc's Tempest, Rain Cloud's Mirage Flood, Iron
   Colossus' Titan Stomp, Storm Archer's Thunderstorm, Sun Archer's Rain of Light and the Falconer's Sky Hunt. Same cel style and the same
   limits as mythfx.js: dark outline, 2-3 flat tones, no gradients, no blur, a fixed number of shapes, no rings on the ground.
   Everything follows from the progress k (0..1) and the effect's own numbers. */
import { W, pathPos } from '../../core/game';
import { Head } from '../headroom.js';
import { MANIFEST } from '../../assets/AssetManifest';

const INK = '#1d1216', TAU = Math.PI * 2, c01 = v => v < 0 ? 0 : v > 1 ? 1 : v, out = q => 1 - (1 - q) * (1 - q);
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const layers = (c, L, put) => L.forEach(([g, col], n) => { c.fillStyle = col; c.beginPath(); put(g, n); c.fill(); });   // many shapes, one fill per colour
const oval = (c, x, y, rx, ry) => { if (rx > 0.3 && ry > 0.3) { c.moveTo(x + rx, y); c.ellipse(x, y, rx, ry, 0, 0, TAU); } };
const line = (c, P) => P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
const star = (c, x, y, r, n, inner, rot, flat = 1) => { for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, d = i % 2 ? r * inner : r * (0.8 + 0.2 * rnd(i + n)), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * flat; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); };

/* ---- Sky Roc, Tempest: a tall whirlwind that sweeps down the road, with his own feathers flying round it ---- */
function feather(c, x, y, l, rot, col, tip) {
  c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(-l * 0.3, -l * 0.52, l, -l * 0.06); c.quadraticCurveTo(-l * 0.1, l * 0.46, -l, 0); c.closePath();
  c.strokeStyle = INK; c.lineWidth = 2.4; c.lineJoin = 'round'; c.stroke(); c.fillStyle = col; c.fill();
  c.beginPath(); c.moveTo(l * 0.25, -l * 0.24); c.lineTo(l, -l * 0.06); c.lineTo(l * 0.3, l * 0.16); c.closePath(); c.fillStyle = tip; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-l * 1.25, 0); c.lineTo(l * 0.5, -l * 0.05); c.stroke(); c.restore();
}
function whirl(c, x, y, z, t) {
  const N = 11, sp = t * 13, at = j => { const u = j / (N - 1); return [x + Math.sin(t * 4.2 - u * 3.1) * (2 + 11 * u) * z, y - (u * 78 + u * u * 14) * z, (7 + 9 * u + 22 * u * u) * z * (1 + 0.07 * Math.sin(sp * 0.7 + j * 2.3))]; };
  const orbit = side => { for (let i = 0; i < 7; i++) { const u = 0.12 + (i % 5) * 0.2, a = sp * (0.62 - u * 0.2) + i * 0.9, [cx, cy, w] = at(u * (N - 1)); if ((Math.sin(a) > 0) !== side) continue; const r = w + 7 * z; feather(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.36, (6.5 + i % 3) * z, a + 1.9, i % 3 ? '#f0672f' : '#ffe3bd', i % 3 ? '#ffb27a' : '#f0672f'); } };
  layers(c, [[1.7, '#5c4326'], [0, '#b98d52'], [-3, '#ddbb84']], (g, n) => { for (let j = 0; j < 8; j++) { const a = sp * 0.35 + j * TAU / 8, r = (13 + rnd(j) * 5) * z; oval(c, x + Math.cos(a) * r, y + 3 + Math.sin(a) * r * 0.32 - (n === 2 ? 1.5 : 0), (7 + rnd(j + 4) * 3) * z + g, (4.6 + rnd(j + 4) * 2) * z + g); } });   // dust at its foot
  orbit(false);
  for (const pass of [0, 1]) for (let j = 0; j < N; j++) { const [a, b, w] = at(j); c.beginPath(); c.ellipse(a, b, w + (pass ? 0 : 1.8), w * 0.36 + (pass ? 0 : 1.8), Math.sin(sp * 0.3 + j) * 0.08, 0, TAU); c.fillStyle = pass ? (j % 2 ? '#c9e6e2' : '#9cc9c9') : '#17383f'; c.fill(); }
  { const [a, b, w] = at(N - 1); c.fillStyle = '#5f9599'; c.beginPath(); c.ellipse(a, b - 1, w * 0.72, w * 0.2, 0, 0, TAU); c.fill(); }                               // open at the top
  c.lineCap = 'round'; for (let j = 0; j < N; j++) { const [a, b, w] = at(j), p = (sp + j * 1.45) % TAU; c.strokeStyle = j % 2 ? '#ffffff' : '#5f9599'; c.lineWidth = (j % 2 ? 2.6 : 1.8) * z; c.beginPath(); c.ellipse(a, b + 1, w * 0.86, w * 0.27, 0, p % 1.6, p % 1.6 + 1.5); c.stroke(); }
  for (let j = 0; j < 4; j++) { const [a, b, w] = at(2 + j * 2.4), p = (sp * 0.9 + j * 1.7) % TAU, r = w + (7 + j * 2) * z; for (const [lw, col] of [[4.6, '#17383f'], [2.5, '#eefaf7']]) { c.strokeStyle = col; c.lineWidth = lw * z; c.beginPath(); c.ellipse(a, b, r, r * 0.36, 0, p, p + 1); c.stroke(); } }
  orbit(true);
}
export function drawTempest(c, s) {
  const age = s.d - s.t, z = out(c01(age / 0.3)) * c01(s.t / 0.35) * 0.95, [x, y] = pathPos(Math.max(0, s.pos)); if (z < 0.04) return;
  const go = c2 => { c2.save(); layers(c2, [[0, 'rgba(60,44,26,.28)']], () => { for (let j = 1; j < 5; j++) if (age > j * 0.1) { const [a, b] = pathPos(Math.max(0, s.pos + j * 11)); oval(c2, a, b + 8, 12 - j * 1.8, 4.6 - j * 0.6); } }); whirl(c2, x, y + 6, z, age); c2.restore(); };
  go(c); if (y < 115) Head.draw(go);
}

/* ---- Rain Cloud, Mirage Flood: a great wave rolls back along the road and carries the raiders with it ---- */
const SEA = '#0b2f5e', BLUE = '#2b86dc', SKY = '#6cc0fb', FOAM = '#f4fcff';
function mirageFlood(c, f, k) {
  const e = c01(k / 0.86), roll = e * (1.6 - 0.6 * e), a1 = 1 - c01((k - 0.8) / 0.2); c.save(); c.globalAlpha = a1;
  for (const [lo, hi] of f.cl) {
    const from = hi + 30, to = Math.max(0, lo - 50), head = from + (to - from) * roll, LEN = 74, B = [];
    for (let i = 0; i <= 13; i++) { const u = i / 13, d = head + u * LEN; if (d > hi + 34) break; const p = pathPos(Math.max(0, d)), q = pathPos(Math.max(0, d - 6)); B.push([p[0], p[1] + 9, Math.sin(Math.min(1, (u + 0.10) * 3.2) * Math.PI / 2) * (1 - u * 0.92), q[0] - p[0] > 0.5 ? 1 : q[0] - p[0] < -0.5 ? -1 : 0, i]); }
    // water that stays behind on the road
    c.globalAlpha = a1 * 0.45; layers(c, [[1.4, SEA], [0, BLUE]], g => { for (let d = head + LEN * 0.5, i = 0; d < Math.min(hi + 30, head + 260); d += 13, i++) { const [x, y] = pathPos(Math.max(0, d)); oval(c, x, y + 8, 9.5 + rnd(i) * 3 + g, 4.6 + g); } }); c.globalAlpha = a1;
    if (!B.length) continue; B.sort((p, q) => p[1] - q[1] || q[4] - p[4]);
    const H = 46 * (0.55 + 0.45 * Math.sin(Math.min(1, k * 4) * Math.PI / 2));
    layers(c, [[1.9, SEA], [0, BLUE], [0, SKY]], (g, n) => { for (const [x, y, a, sd, i] of B) {       // the body, in one outline: high at the front, running out behind; the first pieces lean over
      const h = H * a * (n === 2 ? 0.74 : 1) * (sd ? 1 : 0.62), w = (n === 2 ? 6.4 : 10.5) * (sd ? 1 : 1.75), le = sd * (i < 3 ? 13 - i * 4 : 0) * a; if (h < 3) continue; c.moveTo(x - w - g, y + g); c.bezierCurveTo(x - w - g, y - h * 0.6, x + le - w * 0.7 - g, y - h * 0.9 - g, x + le, y - h - g); c.bezierCurveTo(x + le + w * 0.7 + g, y - h * 0.9 - g, x + w + g, y - h * 0.6, x + w + g, y + g); c.closePath(); } });
    c.strokeStyle = FOAM; c.lineCap = 'round'; c.lineWidth = 1.8; c.beginPath(); for (const [x, y, a, sd, i] of B) if (sd && i > 1 && i % 2 && a > 0.2) { c.moveTo(x + 5 * (sd || 1), y - H * a * 0.28); c.quadraticCurveTo(x + (sd || 1) * 2, y - H * a * 0.62, x + sd * 5 * a, y - H * a * 0.84); } else if (!sd && i > 1 && i % 2 && a > 0.2) { const o = (i % 4 - 2) * 5, yy = y - H * 0.4 * a; c.moveTo(x + o - 4, yy + 5); c.quadraticCurveTo(x + o, yy - 3, x + o + 4, yy + 5); } c.stroke();
    // foam along the crest, falling over at the front
    layers(c, [[1.7, SEA], [0, FOAM], [-2.4, '#cdeafe']], (g, n) => { for (const [x, y, a, sd, i] of B) { if (a < 0.16) continue;
      if (!sd) { const e = 0.5 + 0.5 * a, wob = Math.sin(k * 40 + i * 2) * 0.7; if (i < 2) for (let j = -2; j <= 2; j++) oval(c, x + j * 8.4, y - H * 0.62 * a + Math.abs(j) * 4 + i * 5 + (n === 2 ? 1.6 : 0), (7.6 - Math.abs(j)) * e + wob + g, (6.4 - Math.abs(j) * 0.7) * e + g); else for (const m of [-1, 1]) oval(c, x + m * 16, y - H * 0.3 * a, 5 * e + wob + g, 4.4 * e + g); continue; }   // up or down the side roads: a wall of water as wide as the road
      const le = sd * (i < 3 ? 13 - i * 4 : 0) * a, top = y - H * a + 2, r = (i < 4 ? 7.4 - i * 0.5 : 4.6) * (0.55 + 0.45 * a) + Math.sin(k * 40 + i * 2) * 0.6; oval(c, x + le, top + (n === 2 ? 1.8 : 0), r + g, r * 0.86 + g);
      if (i < 2) { oval(c, x + le + sd * 8, top + 7 + (n === 2 ? 1.6 : 0), r * 0.74 + g, r * 0.7 + g); oval(c, x + le + sd * 12, top + 15 + (n === 2 ? 1.4 : 0), r * 0.46 + g, r * 0.46 + g); oval(c, x + sd * 13, y - 1, r * 0.8 + g, r * 0.5 + g); } } });
    const F = B.find(b => b[4] === 0); if (F) layers(c, [[1.2, SEA], [0, SKY]], g => { for (let i = 0; i < 9; i++) { const q = (k * 3.4 + rnd(i)) % 1, dx = (F[3] || (i % 2 ? 1 : -1)) * (10 + 26 * q * (0.6 + rnd(i + 5))), h = 34 * F[2] + Math.sin(q * Math.PI) * 24 - q * 34; oval(c, F[0] + dx, F[1] - h, (2.9 - q * 1.4) + g, (3.3 - q * 1.4) + g); } });
  }
  c.restore();
}

/* ---- Iron Colossus, Titan Stomp: his foot comes down, and the road is thrown up under the raiders, nearest first ---- */
function slab(c, x, y, w, h, rot) {
  c.save(); c.translate(x, y); c.rotate(rot); const P = [-w, 0, -w * 0.72, -h, w * 0.2, -h * 1.18, w, -h * 0.72, w * 0.86, h * 0.1, w * 0.1, h * 0.35];
  const d = (Q, col, lw) => { c.beginPath(); for (let i = 0; i < Q.length; i += 2) i ? c.lineTo(Q[i], Q[i + 1]) : c.moveTo(Q[0], Q[1]); c.closePath(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } c.fillStyle = col; c.fill(); };
  d(P, '#8a6b45', 3); d([-w, 0, -w * 0.72, -h, w * 0.2, -h * 1.18, w, -h * 0.72, w * 0.05, -h * 0.35], '#cda873'); d([-w * 0.6, -h * 0.72, -w * 0.45, -h * 0.98, w * 0.05, -h * 1.04, -w * 0.05, -h * 0.72], '#e7cb98');
  c.strokeStyle = '#6b5033'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(w * 0.05, -h * 0.35); c.lineTo(w * 0.1, h * 0.3); c.stroke(); c.restore();
}
function titanStomp(c, f, k) {
  const fy = f.y + 17, o = out(c01(k / 0.4)); c.save();
  // cracks from his feet outwards, thick to thin; like the dust only in front and beside him, never over his body
  const cr = c01(k / 0.16), end = 1 - c01((k - 0.7) / 0.3); c.globalAlpha = end; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [col, lw] of [['#e2c795', 3.8], ['#5a3d24', 2]]) { c.strokeStyle = col; for (let i = 0; i < 6; i++) { const a = -0.12 + i * 0.676 + 0.16 * rnd(i), L = (17 + rnd(i + 2) * 13) * cr; for (let j = 0; j < 3; j++) { const p = n => [f.x + Math.cos(a + (n % 2 ? 0.16 : -0.1) * (n ? 1 : 0)) * (15 + L * n / 3), fy + Math.sin(a + (n % 2 ? 0.16 : -0.1) * (n ? 1 : 0)) * (6 + L * 0.42 * n / 3)]; c.lineWidth = lw * (1 - j * 0.27); c.beginPath(); c.moveTo(...p(j)); c.lineTo(...p(j + 1)); c.stroke(); } } }
  // dust pressed out low round his feet
  c.globalAlpha = 1 - c01((k - 0.3) / 0.3);
  layers(c, [[1.6, '#5c4326'], [0, '#c7a475'], [-2.6, '#ecd7ae']], (g, n) => { for (let i = 0; i < 11; i++) { const a = -0.35 + i * 0.384, d = 13 + o * (17 + rnd(i) * 6), r = (5.5 + rnd(i + 3) * 3.5) * (0.5 + 0.5 * o) * (1 - c01((k - 0.3) / 0.35)); oval(c, f.x + Math.cos(a) * d, fy + Math.sin(a) * d * 0.4 - o * 3 - (n === 2 ? 1.4 : 0), r * 1.3 + g, r * 0.85 + g); } });
  // the road
  const far = []; for (const p of f.pts) if (far.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 30)) far.push(p);   // room between the slabs, or they melt into one bank
  const R = far.map(([x, y], i) => [x, y, i, c01((k - 0.06 - 0.26 * Math.min(1, Math.hypot(x - f.x, y - f.y) / f.r)) / 0.62)]).filter(p => p[3] > 0).sort((a, b) => a[1] - b[1]); c.globalAlpha = 1;
  for (const [x, y, i, q] of R) {
    const up = q < 0.3 ? out(q / 0.3) : q < 0.52 ? 1 : 1 - out((q - 0.52) / 0.48), g0 = y + 9;
    if (q < 1) { c.globalAlpha = 1 - c01((q - 0.75) / 0.25); layers(c, [[1.6, INK], [0, '#4a3220']], g => oval(c, x, g0, 15 * Math.min(1, q * 6) + g, 5 + g)); c.globalAlpha = 1; }
    if (up > 0.03) { const sd = i % 2 ? 1 : -1; slab(c, x - 6 * sd, g0 - 3 * up, 11.5, 24 * up, -sd * 0.45 * up); slab(c, x + 8 * sd, g0 + 2, 9, 15 * up, sd * 0.55 * up); }
    c.globalAlpha = 1 - q; layers(c, [[1.4, '#5c4326'], [0, '#e2c795']], g => { for (let j = 0; j < 5; j++) { const s = (j - 2) / 2; oval(c, x + s * (10 + 17 * out(q)), g0 + 1 - (1 - Math.abs(s)) * 2 - q * 7, (4.8 - Math.abs(s)) * (0.6 + q * 0.6) + g, (3.6 - Math.abs(s) * 0.6) * (0.6 + q * 0.6) + g); } });
    c.globalAlpha = 1; layers(c, [[1.5, INK], [0, '#a98457']], g => { for (let j = 0; j < 3; j++) { const v = c01(q * 1.15), px = x + (rnd(i * 5 + j) - 0.5) * 46 * v, py = g0 - Math.sin(v * Math.PI) * (28 + rnd(i * 3 + j) * 26), r = 2.5 + rnd(i + j) * 1.5; if (v > 0.02 && v < 1) { c.moveTo(px - r - g, py + g); c.lineTo(px - r * 0.3, py - r - g); c.lineTo(px + r + g, py - r * 0.2); c.lineTo(px + r * 0.4, py + r + g); c.closePath(); } } });
  }
  c.restore();
}

/* ---- Storm Archer, Thunderstorm: one arrow of lightning that leaps from raider to raider ---- */
function leapingBolt(c, f, k) {
  const P = f.pts, n = P.length - 1; if (n < 1) return; c.save(); c.lineJoin = 'miter'; c.miterLimit = 6; c.lineCap = 'round';
  const step = 0.56 / n, S = [];
  for (let i = 0; i < n; i++) {
    const q = (k - i * step) / step; if (q <= 0) continue; const [x0, y0] = P[i], [x1, y1] = P[i + 1], y0f = y0 - (i ? 6 : 0), L = Math.hypot(x1 - x0, y1 - y0), H = i ? Math.min(58, 22 + L * 0.4) : 12, seg = Math.max(5, Math.min(9, Math.round(L / 11))), go = c01(q), old = c01((q - 1) / 2.6); if (old >= 1) continue;
    const side = i && Math.abs(y1 - y0) > Math.abs(x1 - x0) * 1.4 ? (x0 > W / 2 ? -1 : 1) * 0.75 : 0;   // on the side roads he leaps sideways, over the edge of the board
    const at = u => [x0 + (x1 - x0) * u + Math.sin(u * Math.PI) * H * side, y0f + (y1 - 6 - y0f) * u - Math.sin(u * Math.PI) * H * (side ? 0.15 : 1)], Z = [at(0)];
    for (let j = 1; j <= seg; j++) { const u = j / seg; if (u > go + 1e-6) { if (go < 1) Z.push(at(go)); break; } const [x, y] = at(u), a = Math.atan2(at(Math.min(1, u + 0.05))[1] - at(u - 0.05)[1], at(Math.min(1, u + 0.05))[0] - at(u - 0.05)[0]), m = j === seg ? 0 : (j % 2 ? 1 : -1) * (4.5 + rnd(i * 9 + j) * 4.5); Z.push([x - Math.sin(a) * m, y + Math.cos(a) * m]); }
    c.globalAlpha = 1 - old * old; const w = 1 - old * 0.75; for (const [lw, col] of [[9.5, '#2c2338'], [6, '#ffd417'], [2.4, '#fffbe0']]) { c.strokeStyle = col; c.lineWidth = lw * w; c.beginPath(); line(c, Z); c.stroke(); }
    if (go < 1) { const [ax, ay] = at(go), [bx, by] = at(Math.max(0, go - 0.06)), a = Math.atan2(ay - by, ax - bx); c.save(); c.translate(ax, ay); c.rotate(a); c.beginPath(); c.moveTo(13, 0); c.lineTo(-5, -8); c.lineTo(-1, 0); c.lineTo(-5, 8); c.closePath(); c.strokeStyle = '#2c2338'; c.lineWidth = 3.4; c.stroke(); c.fillStyle = '#ffe44a'; c.fill(); c.restore(); }
    else S.push([x1, y1, i, old]);
  }
  for (const [x, y, i, q] of S) {                                 // where it touches a raider: a spiky flash and small sparks running into the road
    c.globalAlpha = 1 - q * q; const r = 17 * (0.55 + 0.75 * out(c01(q * 2.4))); layers(c, [[2, '#2c2338'], [0, '#ffd417'], [0, '#fffbe0']], (g, m) => star(c, x, y - 3, (m === 2 ? r * 0.52 : r) + g * 1.6, 7, 0.45, i + 0.3, 0.82));
    for (const [lw, col] of [[4, '#2c2338'], [1.9, '#ffe44a']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let j = 0; j < 4; j++) { const sd = j % 2 ? 1 : -1, d = 9 + 18 * out(q), yy = y + 7 + (j > 1 ? 5 : 0); c.moveTo(x + sd * d * 0.6, yy); c.lineTo(x + sd * (d * 0.6 + 4), yy - 3); c.lineTo(x + sd * (d * 0.6 + 6), yy + 2); c.lineTo(x + sd * (d * 0.6 + 11), yy - 1); } c.stroke(); }
  }
  c.restore();
}

/* ---- Sun Archer, Rain of Light: golden arrows go up, and come down on the road ---- */
function sunArrow(c, x, y, a, z) {                                  // the point is at (x, y)
  c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z); c.lineJoin = 'round'; c.lineCap = 'butt';
  for (const [lw, col] of [[6.6, '#6b3a06'], [3.4, '#ffb52b'], [1.2, '#fff2b8']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(-34, 0); c.lineTo(-8, 0); c.stroke(); }
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-13, -7); c.lineTo(-10, 0); c.lineTo(-13, 7); c.closePath(); c.strokeStyle = '#6b3a06'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#ffd84a'; c.fill(); c.beginPath(); c.moveTo(-1.5, -0.6); c.lineTo(-12, -5.4); c.lineTo(-9.6, -0.4); c.closePath(); c.fillStyle = '#fff6cf'; c.fill();
  for (const m of [-1, 1]) { c.beginPath(); c.moveTo(-24, m * 1.6); c.lineTo(-31, m * 7); c.lineTo(-40, m * 7); c.lineTo(-34, m * 1.6); c.closePath(); c.strokeStyle = '#6b3a06'; c.lineWidth = 2.6; c.stroke(); c.fillStyle = m < 0 ? '#ff8f1f' : '#e06a10'; c.fill(); } c.restore();
}
function streak(c, x, y, a, L, w) { const s = Math.sin(a), o = Math.cos(a); layers(c, [[1.4, '#c9670c'], [0, '#ffc23a'], [0, '#fff3bf']], (g, n) => { const h = w * (n === 2 ? 0.42 : 1) + g, l = L * (n === 2 ? 0.7 : 1) + g * 3; c.moveTo(x - s * h, y + o * h); c.lineTo(x + s * h, y - o * h); c.lineTo(x - o * l, y - s * l); c.closePath(); }); }
function sunVolley(c, f, k) { c.save(); for (let i = 0; i < f.n; i++) { const q = c01((k - i * 0.075) / 0.5); if (q <= 0 || q >= 1) continue; const a = -Math.PI / 2 + (i - (f.n - 1) / 2) * 0.17 * (i % 2 ? 1 : -1), d = 14 + q * q * 330, x = f.x + Math.cos(a) * d, y = f.y - 22 + Math.sin(a) * d; streak(c, x - Math.cos(a) * 26, y - Math.sin(a) * 26, a, 26 + q * 60, 4); sunArrow(c, x, y, a, 0.8); } c.restore(); }
function sunFall(c, f, k) {
  const a = Math.PI / 2 + 0.30, T = 0.2, gy = f.y + 7, q = c01(k / T); c.save();
  if (q < 1) { const d = (1 - q) * 210, x = f.x - Math.cos(a) * d, y = gy - Math.sin(a) * d; streak(c, x - Math.cos(a) * 30, y - Math.sin(a) * 30, a, 95, 5.5); sunArrow(c, x, y, a, 1.05); c.restore(); return; }
  const b = (k - T) / (1 - T), o = out(c01(b * 2)), al = 1 - c01((b - 0.55) / 0.45);
  // light bursts out of the road: spikes that stand up, tall in the middle, never a ring
  if (b < 0.6) { const m = 1 - b / 0.6; layers(c, [[1.8, '#a34e08'], [0, '#ffab1e'], [0, '#ffe88a']], (g, n) => { const z = n === 2 ? 0.56 : 1; for (let j = 0; j < 9; j++) { const s = (j - 4) / 4, h = (46 - Math.abs(s) * 26) * (0.45 + 0.55 * o) * m * z * (0.82 + 0.3 * rnd(j + 2)), x = f.x + s * 11 * z, tx = f.x + s * (20 + 17 * o) * z, w = 5.2 * z + g; c.moveTo(x - w, gy + 2 + g); c.lineTo(tx, gy - h - g * 2); c.lineTo(x + w, gy + 2 + g); c.closePath(); } }); }
  c.globalAlpha = al; layers(c, [[1.5, '#5a3a10'], [0, '#d79a3c']], g => { for (let j = 0; j < 6; j++) { const s = (j - 2.5) / 2.5; oval(c, f.x + s * (9 + 13 * o), gy + 1 - (1 - Math.abs(s)) * 1.5, 5.2 + g, 3.3 + g); } });
  sunArrow(c, f.x, gy + 3, a + Math.sin(b * 34) * 0.09 * (1 - c01(b * 2.2)), 1.05);
  layers(c, [[1.2, '#a34e08'], [0, '#ffe06a']], g => { for (let j = 0; j < 7; j++) { const v = c01(b * 1.25 - rnd(j) * 0.15), r = 2.6 * (1 - v); if (v > 0 && v < 1) oval(c, f.x + (rnd(j + 4) - 0.5) * 60 * v, gy - Math.sin(Math.min(1, v * 1.1) * 2.4) * (30 + rnd(j) * 22), r + g, r + g); } }); c.restore();
}

/* ---- Falconer, Sky Hunt: his falcons stoop out of the sky, strike, and climb away again ---- */
// his own birds, cut out of his Art Lab picture (tools/art/falcon-fly.py): two pictures side by side, heads to the right
const BIRD = typeof Image === 'undefined' ? null : new Image(); if (BIRD) { BIRD.src = MANIFEST.basePath + 'fx/falcon_fly.webp'; BIRD.decode().then(() => { BIRD.ok = 1; }).catch(() => { }); }
function bird(c, x, y, a, which, flap, z, al) {
  if (!BIRD || !BIRD.ok) return; const l = Math.cos(a) < 0; c.save(); c.globalAlpha = al; c.translate(x, y); if (l) c.scale(-1, 1);
  c.rotate((l ? Math.PI - a : a) * 0.72 + 0.32); c.scale(z, z * (1 + 0.16 * flap)); c.drawImage(BIRD, which * 144, 0, 144, 144, -33, -33, 66, 66); c.restore();
}
function skyHunt(c, f, k) {
  const N = f.pts.length; c.save();
  for (let i = 0; i < N; i++) {
    const [x, y] = f.pts[i], q = c01((k - (i % 8) * 0.045) / 0.66); if (q <= 0 || q >= 1) continue; const sd = i % 2 ? 1 : -1, hit = 0.42, sp = 0.7 + rnd(i + 3) * 0.5;
    const at = u => { if (u < hit) { const e = u / hit, g = 1 - e * e; return [x - sd * 92 * sp * g, y - 6 - 205 * g]; } const e = (u - hit) / (1 - hit); return [x + sd * (40 * e + 95 * e * e) * sp, y - 6 + Math.sin(Math.min(1, e * 5) * Math.PI) * 3 - 190 * Math.pow(e, 1.5)]; };
    const [px, py] = at(q), [ox, oy] = at(q - 0.025), a = Math.atan2(py - oy, px - ox), dive = q < hit;
    if (dive && q > 0.08) { c.lineCap = 'round'; for (const [lw, col] of [[3.6, 'rgba(58,38,22,.55)'], [1.7, '#fff6e2']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (const [m, l] of [[-8, 30], [0, 46], [8, 30]]) { const bx = px - Math.cos(a) * 17 - Math.sin(a) * m, by = py - Math.sin(a) * 17 + Math.cos(a) * m; c.moveTo(bx, by); c.lineTo(bx - Math.cos(a) * l, by - Math.sin(a) * l); } c.stroke(); } }
    if (!dive) { const v = (q - hit) / (1 - hit), o = out(c01(v * 2.2)), al = 1 - c01((v - 0.15) / 0.5); if (al > 0) { c.globalAlpha = al; layers(c, [[2, '#3a2616'], [0, '#ffd9a0'], [0, '#ffffff']], (g, m) => star(c, x, y - 3, (m === 2 ? 0.5 : 1) * (9 + 13 * o) + g * 1.5, 6, 0.4, i + 0.4, 0.85)); c.globalAlpha = 1 - c01((v - 0.4) / 0.6); for (let j = 0; j < 3; j++) { const e = c01(v * 1.3), b = -0.5 - j * 1.05; feather(c, x + Math.cos(b) * 26 * out(e) + Math.sin(e * 9 + j) * 3, y - 6 + Math.sin(b) * 22 * out(e) + e * 22, 4.4, b + e * 4, '#8a5c34', '#d9b27c'); } } }
    bird(c, px, py - 6, dive ? Math.atan2(Math.sin(a), Math.cos(a)) : sd > 0 ? -0.35 : Math.PI + 0.35, i % 2, dive ? -1.2 : Math.sin(k * 52 + i), dive ? 0.84 : 0.92, dive ? c01(q * 9) : 1 - c01((q - 0.8) / 0.2));
  }
  c.restore();
}

const DRAW = { mirage_flood: mirageFlood, titan_stomp: titanStomp, leaping_bolt: leapingBolt, sun_volley: sunVolley, sun_fall: sunFall, sky_hunt: skyHunt };
/** how far above its place each one reaches: what sticks out over the board is drawn on the strip above it too */
const UP = { mirage_flood: 62, titan_stomp: 66, leaping_bolt: 70, sun_volley: 400, sun_fall: 260, sky_hunt: 230 };
export function drawMythUlt(c, f, k) {
  const d = DRAW[f.k]; if (!d) return false; d(c, f, k);
  const top = f.pts ? Math.min(...f.pts.map(p => p[1])) : f.cl ? Math.min(...f.cl.flat().map(v => pathPos(v)[1])) : f.y; if (top < UP[f.k]) Head.draw(c2 => d(c2, f, k)); return true;
}
