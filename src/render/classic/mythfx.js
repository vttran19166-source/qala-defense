/* The ultimates of the normal Mythics that used to borrow another character's effect (batch 1: Mountain Breaker's Landslide, Crystal
   Dragon's Crystal Breath, Sand Wanderer's Sand Vortex, Ink Brute's Ink Geyser). Same cel style as lbfx.js: dark outlines, 2-3 flat
   tones. Kept cheap for phones on purpose: no gradients, no shadows, no blur, and a fixed limit on how many raiders get their own
   shape. Everything follows from the progress k (0..1) and the effect's own numbers, so a pause or a replay looks the same. */
import { pathPos } from '../../core/game';
import { Head } from '../headroom.js';

const INK = '#1d1216', TAU = Math.PI * 2;
const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const out = q => 1 - (1 - q) * (1 - q);                       // fast, then settling
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };   // the same "chance" every frame
const blob = (c, x, y, rx, ry, fill, lw) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); } };
const poly = (c, p, fill, lw) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.closePath(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } c.fillStyle = fill; c.fill(); };

/* ---- Mountain Breaker, Landslide: boulders come rolling along the road from behind and break on the raiders ---- */
const ROLL = 120;                                             // how far back on the road a boulder starts
let ROCK = null;                                              // drawn once, then only turned and scaled
function rock() {
  if (ROCK) return ROCK; const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'); c.translate(48, 48); c.scale(3.2, 3.2);
  poly(c, [-12, -3, -7, -11, 3, -12, 11, -6, 12, 4, 5, 11, -6, 12, -12, 5], '#8d745a', 2.6);
  poly(c, [-9, -3, -5.5, -8.8, 2.4, -9.6, 6, -5, -1, -1.5, -6.5, 1.5], '#b89d7c');          // lit side
  poly(c, [4, 9, 10, 3.6, 9.5, -2, 5, 3, -1, 8], '#69543f');                                  // shaded side
  c.strokeStyle = '#4d3b2b'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-2, -2); c.lineTo(2, 2.5); c.lineTo(0, 7); c.moveTo(2, 2.5); c.lineTo(7, 1); c.stroke();
  return ROCK = cv;
}
function boulder(c, x, y, r, rot) { const h = r * 1.25; c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(rock(), -h, -h, h * 2, h * 2); c.restore(); }
function landslide(c, f, k) {
  const ds = f.ds || [];
  for (let i = 0; i < ds.length; i++) {
    const q = c01((k - rnd(i + 3) * 0.26) / 0.72); if (q <= 0) continue;
    const [x, y] = pathPos(ds[i]), R = 8.5 + rnd(i) * 6.5;
    c.save();
    if (q < 0.45) {
      const e = q / 0.45, d = ds[i] - ROLL * (1 - e); let [bx, by] = pathPos(Math.max(0, d));
      if (d < 0 || (bx - x) ** 2 + (by - y) ** 2 > (ROLL * 1.2) ** 2) { bx = x - 60 * (1 - e); by = y; }   // no road behind him: it rolls in from the side
      const hop = Math.abs(Math.sin(e * 9 + i)) * 7 * (1 - e * 0.5);
      blob(c, bx, by + 6, R * 0.95, R * 0.36, 'rgba(30,20,10,.32)');
      for (let j = 1; j < 4; j++) { const [px, py] = pathPos(Math.max(0, d - j * 11)); if (d - j * 11 > 0 && (px - bx) ** 2 + (py - by) ** 2 < 2500) { c.globalAlpha = 0.5 - j * 0.12; blob(c, px, py + 4 - j, 5 + j * 1.6, 3.6 + j, '#d9c3a0'); } }
      c.globalAlpha = 1; boulder(c, bx, by - 3 - hop, R, e * 10 + i);
    } else {
      const b = (q - 0.45) / 0.55, o = out(b); c.globalAlpha = 1 - b * b;
for (const [g, col, from, to] of [[1.3, '#8c7048', 0, 6], [0, '#dfc9a3', 2, 6], [0, '#f3e4c8', 0, 2]]) {   // dust, low along the road: one cloud with one edge, three fills in all
        c.fillStyle = col; c.beginPath();
        for (let j = from; j < to; j++) { const sd = j % 2 ? 1 : -1, n = j >> 1, s = 4 + n * 5 + o * (8 + n * 7), r = (8.5 - n * 1.7) * (0.6 + 0.6 * o) * (1 - b * 0.3) + g, px = x + sd * s, py = y + 7 - n * 1.5 - o * (3 + n); c.moveTo(px + r, py); c.ellipse(px, py, r, r * 0.74, 0, 0, TAU); }
        c.fill();
      }
      for (let j = 0; j < 4; j++) { const a = -0.45 - j * 0.72 - rnd(i * 7 + j) * 0.2, s = 7 + o * (20 + rnd(i + j * 3) * 10), px = x + Math.cos(a) * s, py = y + Math.sin(a) * s * 0.9 + b * b * 26, z = 3.6 - j * 0.35; poly(c, [px - z, py, px - z * 0.2, py - z, px + z, py - z * 0.1, px + z * 0.4, py + z], j % 2 ? '#8d745a' : '#b89d7c', 1.3); }   // chips
    }
    c.restore();
  }
}

/* ---- Crystal Dragon, Crystal Breath: a stream of ice from his mouth, and crystals that grow where it lands ---- */
function crystal(c, x, y, h, w, lean) {
  const tx = x + lean, ty = y - h, s = h * 0.32;
  poly(c, [x - w, y, x - w * 0.9 + lean * 0.65, y - h + s, tx, ty, x + w * 0.9 + lean * 0.65, y - h + s, x + w, y], '#7fd0f5', 2);
  poly(c, [x - w, y, x - w * 0.9 + lean * 0.65, y - h + s, tx, ty, x + lean * 0.5, y - h + s * 1.2, x, y], '#dcf6ff');
}
function crystalBreath(c, f, k) {
  const P = f.pts || [], n = P.length; if (!n) return;
  if (k < 0.62) {                                               // the breath: three flat bands that sweep from the first raider to the last
    const e = k / 0.62, on = Math.sin(Math.min(1, e * 1.15) * Math.PI), at = Math.min(n - 1, e * n), a = P[Math.floor(at)], b = P[Math.min(n - 1, Math.floor(at) + 1)], m = at % 1;
    const tx = a[0] + (b[0] - a[0]) * m, ty = a[1] + (b[1] - a[1]) * m - 2, L = Math.hypot(tx - f.x, ty - f.y) || 1, nx = -(ty - f.y) / L, ny = (tx - f.x) / L, N = 13, reach = out(c01(e / 0.16));
    c.save(); c.globalAlpha = Math.min(1, on * 1.8);
    const puff = (j, grow) => { const s = ((j + (k * 26) % 1) / N) * reach, w = Math.sin(j * 1.9 + k * 20) * 5.5 * s; return [f.x + (tx - f.x) * s + nx * w, f.y + (ty - f.y) * s + ny * w, (2.6 + 12.5 * s * (0.86 + 0.28 * rnd(j))) * (0.7 + 0.3 * on) + grow]; };
    for (const [grow, col] of [[1.5, '#2f6f9f'], [0, '#8fd6f7'], [-2.6, '#d3f2ff'], [-6, '#ffffff']]) { c.fillStyle = col; c.beginPath(); for (let j = 0; j < N; j++) { const [px, py, r] = puff(j, grow); if (r > 0.6) { c.moveTo(px + r, py); c.arc(px, py, r, 0, TAU); } } c.fill(); }
    for (let i = 0; i < 9; i++) { const s = (e * 3.4 + i / 9) % 1, o = (rnd(i) - 0.5) * 40 * s, px = f.x + (tx - f.x) * s * 1.06 + nx * o, py = f.y + (ty - f.y) * s * 1.06 + ny * o, z = 1.6 + s * 2.6; poly(c, [px, py - z * 1.5, px + z, py, px, py + z * 1.5, px - z, py], i % 2 ? '#ffffff' : '#7fd0f5', 1); }
    c.restore();
  }
  for (let i = 0; i < n; i++) {                                  // the crystals: up as the breath passes, then they shatter
    const q = c01((k - 0.1 - 0.42 * i / n) / 0.48); if (q <= 0 || q >= 1) continue;
    const [x, y0] = P[i], y = y0 + 6;
    c.save();
    if (q < 0.62) {
      const g = out(Math.min(1, q / 0.24)), pop = q < 0.24 ? 1 + 0.18 * Math.sin(q / 0.24 * Math.PI) : 1, h = 21 * g * pop;
      blob(c, x, y, 13 * g, 5 * g, 'rgba(190,236,255,.75)');
      crystal(c, x - 7, y, h * 0.66, 3.4, -4); crystal(c, x + 7, y, h * 0.72, 3.6, 4); crystal(c, x, y + 1.5, h, 4.6, i % 2 ? 1.5 : -1.5);
    } else {
      const b = (q - 0.62) / 0.38, o = out(b); c.globalAlpha = 1 - b;
      for (let j = 0; j < 7; j++) { const a = -0.3 - j * 0.43, s = 5 + o * 23, z = 3.8 * (1 - b * 0.4), px = x + Math.cos(a) * s, py = y - 9 + Math.sin(a) * s + b * b * 17; poly(c, [px, py - z * 1.4, px + z * 0.8, py, px, py + z * 1.4, px - z * 0.8, py], j % 2 ? '#dcf6ff' : '#7fd0f5', 1.2); }
    }
    c.restore();
  }
}

/* ---- Sand Wanderer, Sand Vortex: one sand whirl that races through the raiders ---- */
function along(P, s) { let L = 0; const l = []; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); l.push(d); L += d; } let r = s * L; for (let i = 0; i < l.length; i++) { if (r <= l[i] || i === l.length - 1) { const m = l[i] ? Math.min(1, r / l[i]) : 1; return [P[i][0] + (P[i + 1][0] - P[i][0]) * m, P[i][1] + (P[i + 1][1] - P[i][1]) * m]; } r -= l[i]; } return P[0]; }
function funnel(c, x, y, z, spin) {
  const N = 9, at = j => { const u = j / (N - 1); return [x + Math.sin(spin * 0.45 - u * 3.4) * (2 + 6.5 * u) * z, y - (u * 46 + u * u * 6) * z, (6 + 6 * u + 13 * u * u) * z * (1 + 0.08 * Math.sin(spin * 1.3 + j * 2.3))]; };
  for (const pass of [0, 1]) for (let j = 0; j < N; j++) {                    // first every ring's dark edge, then its colour: one outline round the whole whirl
    const [a, b, w] = at(j); c.beginPath(); c.ellipse(a, b, w + (pass ? 0 : 1.7), w * 0.42 + (pass ? 0 : 1.7), Math.sin(spin * 0.4 + j) * 0.09, 0, TAU); c.fillStyle = pass ? (j % 2 ? '#e3bf7e' : '#cc9f5a') : INK; c.fill();
  }
  c.lineCap = 'round';
  for (let j = 1; j < N; j++) { const [a, b, w] = at(j), p = spin * 1.7 + j * 1.5; c.strokeStyle = j % 2 ? '#fbeabf' : '#96692f'; c.lineWidth = (j % 2 ? 2 : 1.6) * z; c.beginPath(); c.ellipse(a, b, w * 0.8, w * 0.32, 0, p % TAU, p % TAU + 1.7); c.stroke(); }
  for (let j = 0; j < 4; j++) {                                               // loose streaks of sand flung round it
    const [a, b, w] = at(2 + j * 2), p = (spin * 1.25 + j * 1.7) % TAU, r = w + (6 + j * 1.5) * z;
    for (const [lw, col] of [[4, INK], [2.1, '#f3d99e']]) { c.strokeStyle = col; c.lineWidth = lw * z; c.beginPath(); c.ellipse(a, b, r, r * 0.4, 0, p, p + 0.95); c.stroke(); }
  }
}
function sandVortex(c, f, k) {
  const P = f.pts || []; if (P.length < 2) return;
  const e = c01(k / 0.82), s = e * e * (3 - 2 * e), [x, y] = along(P, s), z = k < 0.12 ? out(k / 0.12) : k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1, spin = k * 30;
  c.save();
  for (let i = 1; i < P.length; i++) {                            // sand thrown up where it passed a raider
    const q = c01((s - (i - 0.35) / (P.length - 1)) * (P.length - 1) / 1.8); if (q <= 0 || q >= 1) continue; const o = out(q), [px, py] = P[i];
    c.globalAlpha = 1 - q; for (let j = 0; j < 5; j++) { const a = -0.25 - j * 0.66, d = 6 + o * 19; blob(c, px + Math.cos(a) * d, py + 2 + Math.sin(a) * d * 0.6, 5.4 * (1 - q * 0.4), 4.2 * (1 - q * 0.4), j % 2 ? '#f0d59a' : '#cfa25c', 1.1); }
  }
  c.globalAlpha = Math.min(1, z * 1.3);
  for (let j = 3; j > 0; j--) { const [a, b] = along(P, Math.max(0, s - j * 0.035)); blob(c, a, b + 5, (11 - j * 1.6) * z, (4.6 - j * 0.6) * z, 'rgba(232,203,142,.55)'); }   // trail
  if (z > 0.03) {
    blob(c, x, y + 5, 15 * z, 5.6 * z, '#c69a56', 1.6); funnel(c, x, y + 4, z, spin);
    for (let i = 0; i < 6; i++) { const a = spin * 0.55 + i * TAU / 6, u = 0.25 + (i % 3) * 0.3, r = (13 + 14 * u) * z; if (Math.sin(a) > -0.25) blob(c, x + Math.cos(a) * r, y - u * 46 * z + Math.sin(a) * r * 0.3, 2.3, 2.3, i % 2 ? '#fff0c4' : '#a97a3c', 1); }   // grains circling it
  }
  c.restore();
}

/* ---- Ink Brute, Ink Geyser: blue ink bursts up from under the raiders in one tall and four small splashes, and rains back down ---- */
const EDGE = '#0a1838', DEEP = '#123a94', MID = '#2563d6', LITE = '#8cc4ff';
const JETS = [[0, 0, 1, 0], [-0.6, 0.02, 0.5, 0.07], [0.62, 0, 0.56, 0.04], [-0.32, 0.12, 0.34, 0.14], [0.33, 0.14, 0.38, 0.1]];   // where (share of the radius), how tall, how late
const TONG = [[0, 1, 0], [-0.34, 0.74, -1], [0.36, 0.8, 1], [-0.72, 0.46, -1], [0.74, 0.5, 1]];   // tongues of one splash: lean, height, curl
function tongue(c, x, y, H, w, lean, curl, g) {                  // wide at the foot, a curling pointed tip
  const tx = x + lean * H * 0.62, ty = y - H, m = x + lean * H * 0.2, cu = curl * w * 1.15;
  c.moveTo(x - w - g, y + g); c.bezierCurveTo(x - w * 0.75 - g, y - H * 0.42, m - w * 0.42 - g, y - H * 0.72, tx + cu * 0.2, ty - g * 1.5);
  c.quadraticCurveTo(tx + cu + g * curl, ty + w * 0.1, tx + cu * 1.35 + g * curl, ty + w * 1.05 + g); c.quadraticCurveTo(tx + cu * 0.55, ty + w * 0.75 + g, tx + w * 0.38 + g, ty + w * 1.9);
  c.bezierCurveTo(m + w * 0.5 + g, y - H * 0.5, x + w * 0.8 + g, y - H * 0.3, x + w + g, y + g); c.closePath();
}
function jet(c, x, y, H, w, wob, n) {                            // one splash: all tongues share one dark edge
  for (const [g, col, z] of [[1.7, EDGE, 1], [0, DEEP, 1], [0, MID, 0.62]]) { c.fillStyle = col; c.beginPath(); for (let j = 0; j < n; j++) { const [l, t, cl] = TONG[j], h = H * t * (1 + 0.05 * Math.sin(wob + j * 2)) * (z < 1 ? 0.84 : 1); tongue(c, x + l * w * 0.7, y, h, w * (j ? 0.62 : 0.8) * z, l, cl || 0.5, g); } c.fill(); }
  c.strokeStyle = LITE; c.lineCap = 'round'; c.lineWidth = Math.max(1.2, w * 0.18); c.beginPath(); c.moveTo(x - w * 0.22, y - H * 0.16); c.quadraticCurveTo(x - w * 0.2, y - H * 0.5, x - w * 0.02, y - H * 0.78); c.stroke();
}
function inkGeyser(c, f, k) {
  const R = f.r * 0.82, g = out(c01(k / 0.2)), y = f.y + 7, end = 1 - Math.max(0, (k - 0.76) / 0.24);
  c.save(); c.globalAlpha = 0.5 * end;                          // a flat, see-through pool: the raiders stay visible
  for (const [e, col] of [[1.8, EDGE], [0, DEEP]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.4, d = i % 2 ? 0.42 : 0.56, rx = R * (0.46 + 0.07 * Math.sin(i * 3)) * g + e, ry = R * 0.105 * g + e, px = f.x + Math.cos(a) * R * d * g, py = y + Math.sin(a) * R * 0.11 * g; c.moveTo(px + rx, py); c.ellipse(px, py, rx, ry, 0, 0, TAU); } c.fill(); }
  c.globalAlpha = end; c.strokeStyle = LITE; c.lineWidth = 1.6; c.lineCap = 'round';
  for (let i = 0; i < 2; i++) { const q = (k * 1.7 + i / 2) % 1; c.beginPath(); c.ellipse(f.x, y, R * (0.3 + q * 0.6) * g, R * 0.24 * (0.3 + q * 0.6) * g, 0, 0.4 + i * 2.6, 1.5 + i * 2.6); c.stroke(); }
  for (const i of [1, 2, 0, 3, 4]) {
    const [dx, dy, tall, late] = JETS[i], q = c01((k - 0.1 - late) / 0.62); if (q <= 0 || q >= 1) continue;
    const up = q < 0.28 ? out(q / 0.28) : 1 - ((q - 0.28) / 0.72) ** 2; if (up > 0.05) jet(c, f.x + dx * R, y + dy * R * 0.5, 64 * tall * up, 5 + 7.5 * tall, k * 22 + i * 2, i ? 3 : 5);
  }
  for (let i = 0; i < 14; i++) {                                  // drops thrown out of the jets; each ends in a small ring
    const J = JETS[i % 5], q = c01((k - 0.24 - J[3] - rnd(i) * 0.08) / 0.46); if (q <= 0) continue;
    const a = i * 2.4, d = (12 + rnd(i + 9) * 30) * q, px = f.x + J[0] * R + Math.cos(a) * d, gy = y + J[1] * R * 0.5 + Math.sin(a) * d * 0.3, h = 62 * J[2] * (1 - q) + Math.sin(q * Math.PI) * 24;
    if (q < 1) { const z = 3.8 - (i % 3) * 0.7; blob(c, px, gy - h, z * 0.85, z * 1.15, i % 3 ? MID : LITE, 1.2); }
    else if (k < 0.92) { c.strokeStyle = LITE; c.lineWidth = 1.4; c.beginPath(); c.ellipse(px, gy, 5.5, 2, 0, 0, TAU); c.stroke(); }
  }
  c.restore();
}

/* ================= Batch 2: specials that all shared one plain ring. They come often, so they are small and short. =================
   Fire and ink run along the road (f.d0: the target's place on it), so they never cover the defenders. */
const road = (d, s) => d + s < 0 ? null : pathPos(d + s);
/** many shapes, one fill per colour: put(grow, layer) adds the shapes to the open path */
const layers = (c, L, put) => L.forEach(([g, col], n) => { c.fillStyle = col; c.beginPath(); put(g, n); c.fill(); });
function flameP(c, x, y, w, h, lean, g) { c.moveTo(x - w / 2 - g, y + g); c.quadraticCurveTo(x - w * 0.62 - g, y - h * 0.5, x + lean, y - h - g * 1.6); c.quadraticCurveTo(x + w * 0.62 + g, y - h * 0.42, x + w / 2 + g, y + g); c.quadraticCurveTo(x, y + w * 0.22 + g, x - w / 2 - g, y + g); }
const FIRE = [[1.6, '#7a2607'], [0, '#f2751d'], [-1, '#ffd24f']], GOLD = [[1.6, '#8a4a06'], [0, '#ffa71c'], [-1, '#fff0a0']];

// Sun Dragon, Solar Flare: golden fire rolls out both ways along the road
function solarFlare(c, f, k) {
  const L = f.r * 0.9, P = [];
  for (let i = 0; i < 15; i++) { const s = (i - 7) / 7 * L, late = Math.abs(s) / L, q = c01((k - late * 0.36) / 0.6), p = road(f.d0, s); if (p && q > 0 && q < 1) P.push([p[0], p[1] + 9, Math.sin(Math.min(1, q * 1.8) * Math.PI / 2) * (1 - q * q), i, s < 0 ? -1 : s > 0 ? 1 : 0]); }
  c.save(); layers(c, GOLD, (g, n) => { const m = n === 2 ? 0.5 : 1;                 // a low wall of fire: round embers at the foot, flames leaning outwards
    for (const [x, y, a, i, sd] of P) { const r = 9.5 * a * m + g; if (r > 1) { c.moveTo(x + r * 1.35, y - 3); c.ellipse(x, y - 3, r * 1.35, r * 0.72, 0, 0, TAU); } const h = (24 + rnd(i) * 15) * a * m; if (h > 3) flameP(c, x, y, 19 * m * (0.5 + 0.5 * a), h, sd * 7 * a + Math.sin(k * 24 + i * 2) * 3, g); } });
  c.fillStyle = '#ffd24f'; c.beginPath(); for (const [x, y, a, i, sd] of P) if (i % 2) { const r = 2.2 * a, px = x + sd * 8 + 4, py = y - 30 - k * 20 - rnd(i) * 8; c.moveTo(px + r, py); c.arc(px, py, r, 0, TAU); } c.fill(); c.restore();
}
// Storm Dragon, Thunderclap: a small dark cloud, one heavy bolt, and the clap running over the ground
function bolt(c, x, y0, y1, w, seed) { const p = []; for (let i = 0; i <= 5; i++) p.push([x + (i === 5 ? 0 : (i % 2 ? 1 : -1) * (5 + rnd(seed + i) * 5)), y0 + (y1 - y0) * i / 5]); for (const [lw, col] of [[w + 3.4, '#2a2350'], [w, '#ffe14d'], [w * 0.4, '#ffffff']]) { c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'miter'; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); } }
function thunderclap(c, f, k) {
  const y = f.y + 5, cy = f.y - 58, pop = out(c01(k / 0.18)), end = 1 - c01((k - 0.72) / 0.28); c.save();
  if (k > 0.2) { const q = c01((k - 0.2) / 0.6), R = f.r * 0.78 * out(q); c.globalAlpha = 1 - q; for (const [lw, col] of [[5.5, '#4a4390'], [2.6, '#ffe97a']]) { c.strokeStyle = col; c.lineWidth = lw * (1 - q * 0.5); c.beginPath(); for (let i = 0; i <= 26; i++) { const a = i * TAU / 26, r = R * (i % 2 ? 1 : 0.88); i ? c.lineTo(f.x + Math.cos(a) * r, y + Math.sin(a) * r * 0.36) : c.moveTo(f.x + r, y); } c.closePath(); c.stroke(); } }
  c.globalAlpha = end;
  if (k > 0.16 && k < 0.58 && !(k > 0.34 && k < 0.4)) { bolt(c, f.x, cy + 6, y, k < 0.34 ? 6 : 4, k < 0.34 ? 1 : 9); const z = k < 0.34 ? 1 : 0.7; for (let i = 0; i < 6; i++) { const a = -0.2 - i * 0.55, l = 13 * z; c.strokeStyle = '#ffe14d'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(f.x + Math.cos(a) * 5, y + Math.sin(a) * 4); c.lineTo(f.x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8); c.stroke(); } }
  const B = [[-17, 3, 9], [-7, -4, 11], [6, -5, 12], [17, 2, 9.5], [0, 5, 11]];
  layers(c, [[1.8, '#1f1c38'], [0, '#5a5f8c']], g => { for (const [a, b, r] of B) { const R = r * pop + g; c.moveTo(f.x + a * pop + R, cy + b); c.arc(f.x + a * pop, cy + b, R, 0, TAU); } });
  layers(c, [[0, '#8f96c4']], () => { for (const [a, b, r] of B.slice(0, 4)) { const R = r * 0.62 * pop; c.moveTo(f.x + a * pop + R, cy + b - 3); c.arc(f.x + a * pop, cy + b - 3, R, 0, TAU); } }); c.restore();
}
// Tri-Crown Dragon, Three Roars: three waves after each other, fire, then ice, then lightning
function threeRoars(c, f, k) {
  const y = f.y + 5; c.save();
  for (let w = 0; w < 3; w++) {
    const q = c01((k - w * 0.19) / 0.6); if (q <= 0 || q >= 1) continue; const R = f.r * 0.86 * out(q), a1 = 1 - q * q, P = [];
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + w * 0.35; P.push([f.x + Math.cos(a) * R, y + Math.sin(a) * R * 0.42, i]); }
    P.sort((a, b) => a[1] - b[1]); c.globalAlpha = Math.min(1, a1 * 1.3);
    c.strokeStyle = ['#ff9a3a', '#a9e4ff', '#ffe97a'][w]; c.lineWidth = 4.5 * (1 - q * 0.6); c.beginPath(); c.ellipse(f.x, y, R, R * 0.42, 0, 0, TAU); c.stroke();
    if (w === 0) { const Q = []; for (let i = 0; i < 16; i++) { const a = i * TAU / 16; Q.push([f.x + Math.cos(a) * R, y + Math.sin(a) * R * 0.42, i]); } Q.sort((a, b) => a[1] - b[1]); layers(c, FIRE, (g, n) => { const m = n === 2 ? 0.5 : 1; for (const [px, py, i] of Q) flameP(c, px, py + 4, (13 + R * 0.11) * m, (19 + rnd(i) * 11) * a1 * m, (px - f.x) / R * 6 + Math.sin(k * 22 + i) * 2, g); }); }
    else if (w === 1) for (const [px, py, i] of P) crystal(c, px, py + 4, (17 + i % 2 * 6) * a1, 3.6, (px - f.x) / R * 6);
    else for (const [lw, col] of [[4.6, '#2a2350'], [2.2, '#ffe14d']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (const [px, py, i] of P) { const h = (20 + i % 2 * 8) * a1; c.moveTo(px, py + 3); c.lineTo(px + 4, py - h * 0.4); c.lineTo(px - 3, py - h * 0.5); c.lineTo(px + 2, py - h); } c.stroke(); }
  }
  c.restore();
}
// Flame Sword Master, Flame Cut: one wide arc of fire in the direction he swings
function flameCut(c, f, k) {
  const R = f.r * 0.62, sw = out(c01(k / 0.36)), a0 = f.ang - 1.3, a1 = a0 + 2.6 * sw, tail = a0 + 2.6 * c01((k - 0.28) / 0.62); if (a1 - tail < 0.08) return;
  const cx = f.x - Math.cos(f.ang) * R * 0.7, cy = f.y - Math.sin(f.ang) * R * 0.7, at = (u, r) => { const a = tail + (a1 - tail) * u; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  c.save(); c.globalAlpha = 1 - c01((k - 0.62) / 0.38);
  layers(c, [[1.7, '#7a2607'], [0, '#f2751d'], [0, '#ffc23a'], [0, '#fff6cf']], (g, n) => {
    const [oute, inn] = [[17, 9], [17, 9], [9.5, 6], [3.4, 2.6]][n], N = 24;                     // a crescent: thin at the tail, full near the blade, its outer edge licking like fire
    for (let i = 0; i <= N; i++) { const u = i / N, w = Math.sin(Math.pow(u, 1.5) * Math.PI), lick = n < 3 ? 1 + 0.34 * Math.sin(u * 17 - k * 26) : 1, [px, py] = at(u, R + oute * w * lick + g); i ? c.lineTo(px, py) : c.moveTo(px, py); }
    for (let i = N; i >= 0; i--) { const u = i / N, w = Math.sin(Math.pow(u, 1.5) * Math.PI), [px, py] = at(u, R - inn * w - g); c.lineTo(px, py); } c.closePath();
  });
  layers(c, [[1.4, '#7a2607'], [0, '#ffb02e']], g => { for (let i = 0; i < 6; i++) { const q = c01(k * 1.5 - rnd(i) * 0.3); if (q <= 0 || q >= 1) continue; const [px, py] = at(0.15 + rnd(i + 3) * 0.75, R + 18 + q * 20), r = 3.2 * (1 - q) + g; c.moveTo(px + r, py - q * 8); c.arc(px, py - q * 8, r, 0, TAU); } }); c.restore();
}
// Iron Colossus, Piston Punch: the blow presses out a ring of steam and the road stones jump up
function pistonPunch(c, f, k) {
  const y = f.y + 7, o = out(c01(k / 0.6)), a1 = 1 - c01((k - 0.45) / 0.55); c.save(); c.globalAlpha = a1;
  c.strokeStyle = '#5a4632'; c.lineWidth = 4 * (1 - k * 0.6); c.beginPath(); c.ellipse(f.x, y, f.r * 0.6 * o, f.r * 0.2 * o, 0, 0, TAU); c.stroke();
  // a low bank of grey steam that hugs the road all round the blow (flat and all the way round on purpose: two tall white plumes looked like wings)
  const S = []; for (let j = 0; j < 14; j++) { const a = j * TAU / 14 + 0.2, d = 0.72 + 0.34 * rnd(j); S.push([f.x + Math.cos(a) * f.r * 0.5 * d * o, y - 2 + Math.sin(a) * f.r * 0.15 * d * o - k * 5, (6 + rnd(j + 3) * 4.5) * (0.5 + 0.5 * o)]); } S.sort((a, b) => a[1] - b[1]);
  layers(c, [[1.5, '#5b5f66'], [0, '#a9afb8'], [-2.6, '#d5dae0']], (g, n) => { for (const [x, b, r] of S) { const R = r + g; if (R > 0.6) { c.moveTo(x + R * 1.25, b - (n === 2 ? 1.6 : 0)); c.ellipse(x, b - (n === 2 ? 1.6 : 0), R * 1.25, R * 0.8, 0, 0, TAU); } } });
  c.globalAlpha = 1 - c01((k - 0.7) / 0.3);
  for (let j = 0; j < 8; j++) { const q = c01((k - rnd(j) * 0.08) / 0.78), sd = j % 2 ? 1 : -1, x = f.x + sd * (6 + rnd(j + 2) * 40) * q, h = Math.sin(q * Math.PI) * (24 + rnd(j + 6) * 22), z = 4.2 + rnd(j + 4) * 2.6; if (q > 0 && q < 1) { c.save(); c.translate(x, y - h); c.rotate(sd * q * 5); poly(c, [-z, -z * 0.5, -z * 0.2, -z * 0.9, z, -z * 0.3, z * 0.7, z * 0.7, -z * 0.7, z * 0.7], j % 3 ? '#b08a5a' : '#d8ad6e', 1.6); c.restore(); } }
  if (k < 0.3) { c.globalAlpha = 1 - k / 0.3; const r = 16 + k * 40; c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, d = i % 2 ? r * 0.45 : r; i ? c.lineTo(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * 0.8) : c.moveTo(f.x + d, f.y); } c.closePath(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); c.fillStyle = '#ffcf6a'; c.fill(); }
  c.restore();
}
// Ink Titan, Ink Flood: a curling wave of blue ink that runs along the road over the whole group
function inkFlood(c, f, k) {
  const L = f.r * 0.95, head = -L + 2 * L * c01(k / 0.82), P = []; c.save(); c.globalAlpha = 1 - c01((k - 0.8) / 0.2);
  for (let i = 0; i < 15; i++) { const s = (i - 7) / 7 * L, p = road(f.d0, s), n = road(f.d0, s + 6); if (!p || !n || s > head + 6) continue; const back = (head - s) / (L * 0.62); P.push([p[0], p[1] + 9, back < 0 ? 0.5 : back < 1 ? 1 - back * 0.8 : 0, n[0] - p[0] >= -0.5 ? 1 : -1, i, c01((head - s) / 20)]); }
  c.save(); c.globalAlpha *= 0.5; layers(c, [[1.4, EDGE], [0, DEEP]], g => { for (const [x, y, , , i, w] of P) { const rx = (11 + i % 3 * 2) * w + g, ry = 5.4 * w + g; c.moveTo(x + rx, y); c.ellipse(x, y, rx, ry, 0, 0, TAU); } }); c.restore();
  layers(c, [[1.7, EDGE], [0, DEEP], [0, MID]], (g, n) => { for (const [x, y, a, sd, i] of P) { const h = (31 + i % 2 * 5) * a; if (h > 5) tongue(c, x, y, h * (n === 2 ? 0.82 : 1), 9 * (n === 2 ? 0.55 : 1) * (0.5 + 0.5 * a), sd * 0.32, sd, g); } });
  c.fillStyle = LITE; c.beginPath(); for (const [x, y, a, sd, i] of P) if (a > 0.55) { const px = x + sd * (13 + i % 2 * 5), py = y - 32 * a - (i % 3) * 5, r = 2.1; c.moveTo(px + r, py); c.arc(px, py, r, 0, TAU); } c.fill(); c.restore();
}

const DRAW = { myth_landslide: landslide, crystal_breath: crystalBreath, sand_vortex: sandVortex, ink_geyser: inkGeyser,
  solar_flare: solarFlare, thunderclap, three_roars: threeRoars, flame_cut: flameCut, piston_punch: pistonPunch, ink_flood: inkFlood };
/** tall ones are drawn on the strip above the board too, so they are not cut off on the top road */
const TALL = { sand_vortex: f => Math.min(...f.pts.map(p => p[1])) < 75, ink_geyser: f => f.y < 100, crystal_breath: f => Math.min(...f.pts.map(p => p[1])) < 40,
  solar_flare: f => f.y < 60, thunderclap: f => f.y < 85, three_roars: f => f.y < 90, flame_cut: f => f.y < f.r, piston_punch: f => f.y < 60, ink_flood: f => f.y < 60 };
export function drawMythFx(c, f, k) {
  const d = DRAW[f.k]; if (!d) return false;
  d(c, f, k); if (TALL[f.k] && (f.pts ? f.pts.length : 1) && TALL[f.k](f)) Head.draw(c2 => d(c2, f, k));
  return true;
}
