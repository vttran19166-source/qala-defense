import { Shared } from '../../state/shared';
import { F, circ, ell, pillText, pth, shade } from './art.js';
import { texture } from './foes.js';

// ==STATUS== stone raiders, clear stun and slow pictures, frost/lightning hits and doom blasts
/* moved to S (src/state/shared.ts): FTH, DOOM */   // FTH: which raider look the level uses, DOOM: red embers under raiders on doom maps
const STONE_COL = ['#c9a873', '#d6ad70', '#a8735a', '#7d8894', '#5a606b'];
const qrng = s => { s = (Math.abs(s | 0) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

// Stone raiders: slow boulders. A stone brow ledge covers the eye line; firm mouth, no eyes, no horns.
function drawStone(c, v, r, boss, t, th) {
  const base = STONE_COL[th] || STONE_COL[0], dark = shade(base, 0.68), lite = shade(base, 1.22);
  for (const s of [-1, 1]) ell(c, s * r * 1.04, r * 0.3, r * 0.3, r * 0.36, dark, s * 0.4);
  c.fillStyle = base; c.beginPath();
  if (!v) {
    c.moveTo(-r * 1.1, r * 0.3); c.quadraticCurveTo(-r * 1.22, -r * 0.5, -r * 0.62, -r * 0.92); c.quadraticCurveTo(-r * 0.1, -r * 1.25, r * 0.5, -r * 1.0);
    c.quadraticCurveTo(r * 1.18, -r * 0.7, r * 1.1, r * 0.25); c.quadraticCurveTo(r * 0.95, r * 1.02, 0, r * 1.0); c.quadraticCurveTo(-r * 1.0, r * 1.0, -r * 1.1, r * 0.3);
  } else {
    c.moveTo(-r * 0.88, r * 0.98); c.lineTo(-r * 0.98, -r * 0.55); c.quadraticCurveTo(-r * 0.95, -r * 1.22, -r * 0.25, -r * 1.25); c.lineTo(r * 0.4, -r * 1.28);
    c.quadraticCurveTo(r * 1.0, -r * 1.2, r * 0.97, -r * 0.5); c.lineTo(r * 0.9, r * 0.98); c.quadraticCurveTo(0, r * 1.1, -r * 0.88, r * 0.98);
  }
  c.closePath(); F(c);
  texture(c, r, () => {
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(-r * 0.42, -r * 0.55, r * 0.5, r * 0.3, -0.5, 0, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(r * 0.5, r * 0.5, r * 0.65, r * 0.48, 0.3, 0, 7); c.fill();
    c.strokeStyle = shade(base, 0.48); c.lineWidth = r * 0.07; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(r * 0.25, -r * 1.12); c.lineTo(r * 0.08, -r * 0.78); c.lineTo(r * 0.32, -r * 0.62);
    c.moveTo(-r * 0.86, r * 0.32); c.lineTo(-r * 0.55, r * 0.5); c.lineTo(-r * 0.62, r * 0.82); c.moveTo(r * 0.55, r * 0.15); c.lineTo(r * 0.78, r * 0.45); c.stroke();
    for (const [x, y, s] of [[-0.48, 0.74, 0.1], [0.66, 0.0, 0.08], [0.3, 0.84, 0.07], [-0.2, 0.55, 0.06]]) { c.fillStyle = dark; c.beginPath(); c.arc(x * r, y * r, s * r, 0, 7); c.fill(); }
  });
  const top = v ? -1.22 : -1.02, moss = th === 4 ? '#4f6a3a' : th === 3 ? '#5f8a46' : '#6f9e3f';
  if (!boss) {
    for (const [x, y, s] of [[-0.38, 0.06, 0.26], [0.05, -0.04, 0.3], [0.42, 0.08, 0.22]]) ell(c, x * r, (top + y) * r, s * r, s * r * 0.55, moss);
    if (th === 0) { const o = Shared.OUT; Shared.OUT = false; circ(c, r * 0.12, (top - 0.16) * r, r * 0.12, '#ff8fb1'); circ(c, r * 0.12, (top - 0.16) * r, r * 0.05, '#ffe066'); Shared.OUT = o; }
  }
  // stone brow ledge across the eye line
  c.fillStyle = dark; c.beginPath(); c.moveTo(-r * 0.98, -r * 0.4); c.quadraticCurveTo(0, -r * 0.68, r * 0.98, -r * 0.4); c.lineTo(r * 0.9, -r * 0.1); c.quadraticCurveTo(0, -r * 0.32, -r * 0.9, -r * 0.1); c.closePath(); F(c);
  { const o = Shared.OUT; Shared.OUT = false; c.strokeStyle = lite; c.lineWidth = r * 0.07; c.beginPath(); c.moveTo(-r * 0.8, -r * 0.43); c.quadraticCurveTo(0, -r * 0.64, r * 0.8, -r * 0.43); c.stroke();
    c.strokeStyle = '#2a1e16'; c.lineWidth = r * 0.11; c.lineCap = 'round'; c.beginPath(); c.moveTo(-r * 0.3, r * 0.38); c.quadraticCurveTo(0, r * 0.27, r * 0.3, r * 0.38); c.stroke(); Shared.OUT = o; }
  if (boss) { // fortress crown: square stone blocks with a gold band, plus a moss mantle
    const y0 = top * r - r * 0.05;
    c.fillStyle = lite; c.beginPath(); c.rect(-r * 0.62, y0 - r * 0.28, r * 1.24, r * 0.3); F(c);
    for (const k of [-1, 0, 1]) { c.beginPath(); c.rect(k * r * 0.44 - r * 0.15, y0 - r * 0.52, r * 0.3, r * 0.26); F(c); }
    { const o = Shared.OUT; Shared.OUT = false; c.fillStyle = '#d9a63a'; c.fillRect(-r * 0.62, y0 - r * 0.08, r * 1.24, r * 0.09); circ(c, 0, y0 - r * 0.15, r * 0.07, '#e4572e'); Shared.OUT = o; }
    for (const [x, s] of [[-0.75, 0.3], [-0.3, 0.26], [0.3, 0.26], [0.75, 0.3]]) ell(c, x * r, y0 + r * 0.12, s * r, s * r * 0.5, moss);
  }
}

function tintBody(c, r, col) { c.save(); c.beginPath(); c.arc(0, 0, r * 1.12, 0, 7); c.clip(); c.fillStyle = col; c.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6); c.restore(); }
function star5(c, x, y, R, fill, stroke) {
  c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 0.9; c.strokeStyle = stroke; c.stroke();
}
function flake(c, x, y, s, col) { c.strokeStyle = col; c.lineWidth = Math.max(0.8, s * 0.35); c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; c.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } c.stroke(); }
function zig(c, x1, y1, x2, y2, n, j, R) { c.beginPath(); c.moveTo(x1, y1); for (let i = 1; i < n; i++) { const q = i / n; c.lineTo(x1 + (x2 - x1) * q + (R() - 0.5) * j, y1 + (y2 - y1) * q + (R() - 0.5) * j); } c.lineTo(x2, y2); }
// slowed: icy blue body, frost on top, feet stuck in ice, snowflakes drifting up
function slowOverlay(c, r, t, e) {
  const o = Shared.OUT; Shared.OUT = false;
  tintBody(c, r, 'rgba(95,180,255,.4)');
  c.fillStyle = 'rgba(236,248,255,.92)'; c.beginPath(); c.arc(0, 0, r * 1.04, Math.PI * 1.13, Math.PI * 1.87);
  for (let k = 6; k >= 0; k--) { const a = Math.PI * (1.13 + 0.74 * k / 6), rr = r * (k % 2 ? 0.66 : 0.84); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.closePath(); c.fill(); c.strokeStyle = '#8fd0ff'; c.lineWidth = 0.9; c.stroke();
  c.fillStyle = 'rgba(165,222,255,.82)'; pth(c, [-r * 0.9, r * 1.12, -r * 1.0, r * 0.72, -r * 0.5, r * 0.56, -r * 0.05, r * 0.7, r * 0.45, r * 0.52, r * 1.0, r * 0.74, r * 0.88, r * 1.12]); c.fill();
  c.strokeStyle = '#eaf8ff'; c.lineWidth = 1; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-r * 0.75, r * 0.78); c.lineTo(-r * 0.5, r * 0.66); c.moveTo(r * 0.5, r * 0.64); c.lineTo(r * 0.72, r * 0.8); c.stroke();
  for (let k = 0; k < 3; k++) { const q = (t * 0.7 + k * 0.33 + (e.id || 0) * 0.17) % 1; c.globalAlpha = 1 - q; flake(c, Math.sin(k * 2.3 + t * 1.5) * r * 1.1, -r * 0.9 - q * r * 1.2, Math.max(2, r * 0.22), '#dff4ff'); }
  c.globalAlpha = 1; Shared.OUT = o;
}
// stunned: flickering yellow body, lightning crackles and dizzy stars circling the head
function stunOverlay(c, r, t, e) {
  const o = Shared.OUT, id = e.id || 0, fl = 0.5 + 0.5 * Math.sin(t * 38 + id); Shared.OUT = false;
  tintBody(c, r, 'rgba(255,226,80,' + (0.2 + 0.2 * fl) + ')');
  const R = qrng(Math.floor(t * 12) * 131 + id * 7);
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    const a = R() * 6.28, x1 = Math.cos(a) * r * 1.0, y1 = Math.sin(a) * r * 1.0, x2 = Math.cos(a + 0.5) * r * 1.6, y2 = Math.sin(a + 0.5) * r * 1.6;
    zig(c, x1, y1, x2, y2, 4, r * 0.35, R); c.strokeStyle = '#ffc400'; c.lineWidth = 2.4; c.stroke(); c.strokeStyle = '#fffbe0'; c.lineWidth = 1; c.stroke();
  }
  c.strokeStyle = 'rgba(255,214,0,' + (0.5 + 0.4 * fl) + ')'; c.lineWidth = 1.4; c.setLineDash([3, 3]); c.lineDashOffset = -t * 30; c.beginPath(); c.arc(0, 0, r * 1.18, 0, 7); c.stroke(); c.setLineDash([]);
  const s = Math.max(2.8, r * 0.3);
  for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.094, z = Math.sin(a); star5(c, Math.cos(a) * r * 0.95, -r * 1.42 + z * r * 0.25, s * (z > 0 ? 1 : 0.72), '#ffe14d', '#9a6a00'); }
  Shared.OUT = o;
}
/* The same two marks for a crowd. In a late wave most of 90 raiders are slowed or stunned, and drawing every line of these marks
   for each of them cost more than anything else on the board. So each part is drawn once per size (and screen sharpness) and then
   placed as a picture; the moving parts (flakes, stars, flicker, crackles) still move the same way. Bosses keep the drawn version. */
const PART = new Map(); let sharp = 2;
/** screen pixels per board unit now (set by the main loop); a change draws the parts again */
function markScale(s) { const q = Math.min(6, Math.max(1, Math.round(s * 4) / 4)); if (q !== sharp) { sharp = q; PART.clear(); } }
function part(key, half, draw) {
  let p = PART.get(key);
  if (!p) { const cv = document.createElement('canvas'), n = Math.ceil(half * 2 * sharp); cv.width = cv.height = Math.max(1, n); const c = cv.getContext('2d'); c.scale(sharp, sharp); c.translate(half, half); const o = Shared.OUT; Shared.OUT = false; draw(c); Shared.OUT = o; p = { cv, half }; PART.set(key, p); }
  return p;
}
const put = (c, p, x, y, k) => { const h = p.half * (k || 1); c.drawImage(p.cv, x - h, y - h, h * 2, h * 2); };
function slowQuick(c, r, t, e) {
  const a0 = c.globalAlpha, fs = Math.max(2, r * 0.22);
  put(c, part('slow' + r, r * 1.5, g => {
    tintBody(g, r, 'rgba(95,180,255,.4)');
    g.fillStyle = 'rgba(236,248,255,.92)'; g.beginPath(); g.arc(0, 0, r * 1.04, Math.PI * 1.13, Math.PI * 1.87);
    for (let k = 6; k >= 0; k--) { const a = Math.PI * (1.13 + 0.74 * k / 6), rr = r * (k % 2 ? 0.66 : 0.84); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.strokeStyle = '#8fd0ff'; g.lineWidth = 0.9; g.stroke();
    g.fillStyle = 'rgba(165,222,255,.82)'; pth(g, [-r * 0.9, r * 1.12, -r * 1.0, r * 0.72, -r * 0.5, r * 0.56, -r * 0.05, r * 0.7, r * 0.45, r * 0.52, r * 1.0, r * 0.74, r * 0.88, r * 1.12]); g.fill();
    g.strokeStyle = '#eaf8ff'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-r * 0.75, r * 0.78); g.lineTo(-r * 0.5, r * 0.66); g.moveTo(r * 0.5, r * 0.64); g.lineTo(r * 0.72, r * 0.8); g.stroke();
  }), 0, 0);
  const fl = part('flake' + fs, fs * 1.4, g => flake(g, 0, 0, fs, '#dff4ff'));
  for (let k = 0; k < 3; k++) { const q = (t * 0.7 + k * 0.33 + (e.id || 0) * 0.17) % 1; c.globalAlpha = a0 * (1 - q); put(c, fl, Math.sin(k * 2.3 + t * 1.5) * r * 1.1, -r * 0.9 - q * r * 1.2); }
  c.globalAlpha = a0;
}
const CRACKS = 24;   // different crackles drawn ahead; one is picked 12 times a second, as before
function stunQuick(c, r, t, e) {
  const id = e.id || 0, fl = 0.5 + 0.5 * Math.sin(t * 38 + id), a0 = c.globalAlpha, s = Math.max(2.8, r * 0.3);
  c.globalAlpha = a0 * (0.2 + 0.2 * fl); put(c, part('stun' + r, r * 1.3, g => tintBody(g, r, 'rgb(255,226,80)')), 0, 0);
  c.globalAlpha = a0;
  const n = (Math.floor(t * 12) * 7 + id * 5) % CRACKS;
  put(c, part('zig' + n + '|' + r, r * 2.1, g => {
    const R = qrng(n * 131 + 7); g.lineJoin = 'round'; g.lineCap = 'round';
    for (let k = 0; k < 2; k++) { const a = R() * 6.28, x1 = Math.cos(a) * r, y1 = Math.sin(a) * r, x2 = Math.cos(a + 0.5) * r * 1.6, y2 = Math.sin(a + 0.5) * r * 1.6; zig(g, x1, y1, x2, y2, 4, r * 0.35, R); g.strokeStyle = '#ffc400'; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = '#fffbe0'; g.lineWidth = 1; g.stroke(); }
  }), 0, 0);
  const turn = Math.floor(((t * 30) % 6) / 6 * 8);   // the dashed ring, eight steps of one dash length
  c.globalAlpha = a0 * (0.5 + 0.4 * fl); put(c, part('ring' + turn + '|' + r, r * 1.35, g => { g.strokeStyle = 'rgb(255,214,0)'; g.lineWidth = 1.4; g.setLineDash([3, 3]); g.lineDashOffset = -turn * 0.75; g.beginPath(); g.arc(0, 0, r * 1.18, 0, 7); g.stroke(); }), 0, 0);
  c.globalAlpha = a0;
  const st = part('star' + s, s * 1.3, g => star5(g, 0, 0, s, '#ffe14d', '#9a6a00'));
  for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.094, z = Math.sin(a); put(c, st, Math.cos(a) * r * 0.95, -r * 1.42 + z * r * 0.25, z > 0 ? 1 : 0.72); }
}
// small shield, stone version: half orange (resists Physical), half blue (resists Special), stone rim
function stoneShield(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(-3.4, -3.6); c.lineTo(3.4, -3.6); c.lineTo(3.4, 0.4); c.quadraticCurveTo(0, 4.4, -3.4, 0.4); c.closePath();
  c.save(); c.clip(); c.fillStyle = '#ff9a3a'; c.fillRect(-4, -4, 4, 9); c.fillStyle = '#5aa8ff'; c.fillRect(0, -4, 4, 9); c.restore();
  c.lineWidth = 1.3; c.strokeStyle = '#4a4038'; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, -3); c.lineTo(0, 2.4); c.stroke();
  c.restore();
}

// effects: lightning strike when a stun lands, ice burst when a slow lands, slow zones, doom blasts
function fx3(c, f, t, k) {
  switch (f.k) {
    case 'stunhit': { const R = qrng(Math.floor(f.x * 7 + f.y * 13 + k * 6)); c.globalAlpha = 1 - k; c.lineJoin = 'round'; c.lineCap = 'round';
      zig(c, f.x + 5, f.y - 40, f.x, f.y - 6, 5, 9, R); c.strokeStyle = '#ffc400'; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = '#fffbe0'; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = 'rgba(255,220,60,.95)'; c.lineWidth = 2.2; c.beginPath(); c.arc(f.x, f.y - 4, 6 + k * 15, 0, 7); c.stroke();
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6, d = 6 + k * 14; star5(c, f.x + Math.cos(a) * d, f.y - 4 + Math.sin(a) * d * 0.7, 2.2, '#ffe14d', '#9a6a00'); } return true; }
    case 'frosthit': { c.globalAlpha = 1 - k; c.strokeStyle = 'rgba(160,220,255,.95)'; c.lineWidth = 2; c.beginPath(); c.arc(f.x, f.y - 4, 5 + k * 13, 0, 7); c.stroke();
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, d = 4 + k * 15, x = f.x + Math.cos(a) * d, y = f.y - 4 + Math.sin(a) * d * 0.8;
        c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#c9ecff'; c.beginPath(); c.moveTo(3.5, 0); c.lineTo(0, -1.6); c.lineTo(-2.5, 0); c.lineTo(0, 1.6); c.closePath(); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 0.6; c.stroke(); c.restore(); }
      flake(c, f.x, f.y - 12 - k * 6, 3.2, '#ffffff'); return true; }
    case 'slowwave': { c.globalAlpha = (1 - k) * 0.9; const rr = f.r * (0.3 + 0.7 * k);
      c.fillStyle = 'rgba(120,200,255,.16)'; c.beginPath(); c.ellipse(f.x, f.y, rr, rr * 0.7, 0, 0, 7); c.fill();
      c.strokeStyle = '#bfe9ff'; c.lineWidth = 2.5; c.stroke();
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + k * 1.5; flake(c, f.x + Math.cos(a) * rr * 0.85, f.y + Math.sin(a) * rr * 0.6, 2.6, '#ffffff'); } return true; }
    case 'doomblast': { const q = Math.min(1, k * 2.2); c.globalAlpha = 1 - Math.max(0, (k - 0.5) * 2);
      const g = c.createRadialGradient(f.x, f.y, 2, f.x, f.y, 8 + q * 34); g.addColorStop(0, 'rgba(255,240,200,.95)'); g.addColorStop(0.4, 'rgba(255,90,40,.85)'); g.addColorStop(1, 'rgba(200,20,20,0)');
      c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, 8 + q * 34, 0, 7); c.fill();
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.2, d = 6 + q * 30; c.fillStyle = i % 2 ? '#5a4a3a' : '#ff7a1a'; c.beginPath(); c.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d - q * 8, 2.6 * (1 - k) + 0.8, 0, 7); c.fill(); }
      pillText(c, 'DESTROYED', f.x, f.y - 26 - k * 14, '#ff4a4a', 10, null, true); return true; }
    case 'doommiss': { c.globalAlpha = 1 - k; pillText(c, 'DODGED!', f.x, f.y - 18 - k * 12, '#3ddc84', 10, null, true); return true; }
  }
  return false;
}
// ==STATUS END==

export { STONE_COL, drawStone, fx3, slowOverlay, slowQuick, markScale, stoneShield, stunOverlay, stunQuick };
