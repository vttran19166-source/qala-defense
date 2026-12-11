/* Personality on the board.
   Brief: every Mythic has its own small ground effect (flames, sand, crystal shards, stars, steam) and shows its mood with
   symbols above its head, never with eyes. The whole-figure part of each mood (the owl nodding off, the golem's stomp, the
   dragon's roll) lives in sprites.js (MOOD); this file draws the small things around the figure.
   Everything is worked out from the clock, so nothing is stored and nothing is allocated per frame.
   Drawn on the 2D canvas, which lies over the board in both HD and Classic graphics. No game rule is touched. */
import { CH, CW } from '../core/game';

// g: what lies at its feet, o: what happens over its head
const WHO = {
  breaker: { g: 'chips', o: 'flex' },        // the show-off
  blaze: { g: 'flames', o: 'sparks' },       // never stands still
  chef: { g: 'steam', o: 'tears' },          // the crying one
  wanderer: { g: 'sand', o: 'cloud' },       // the sad one
  falcon: { g: 'feathers' },                 // calm and proud
  astro: { g: 'stars', o: 'zzz' },           // the sleepy one
  colossus: { g: 'dust', o: 'steam' },       // the grumpy giant
  sunarch: { g: 'glints', o: 'sweat' },      // the nervous one
  sundragon: { g: 'embers', o: 'puffs' },    // the playful one
  jewel: { g: 'shards', o: 'sparkle' },      // the vain one
  sat: { g: 'ticks', o: 'blink' },           // the busy one
  roc: { g: 'feathers' }, clock: { g: 'ticks' }, spirit: { g: 'drops' }, tortoise: { g: 'dust' }, storm: { g: 'zaps', o: 'sparks' },
  stormdrg: { g: 'drops', o: 'sparks' },     // rises out of its own thundercloud: rain under it, sparks over it
  tridragon: { g: 'embers', o: 'sparkle' },  // three dragons in one (team play)
  caravan: { g: 'coins' }, keeper: { g: 'leaves' }, ink1: { g: 'ink' }, ink2: { g: 'ink' }, ink3: { g: 'ink' }, inkling: { g: 'ink' },
};
const BIG = 1.5;
const fr = v => v - Math.floor(v);
const rnd = n => fr(Math.sin(n * 127.1 + 311.7) * 43758.5453);   // a fixed scatter, the same every frame
function dot(c, x, y, r, col, a) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function diamond(c, x, y, r, col, a) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.62, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.62, y); c.closePath(); c.fill(); }
function star4(c, x, y, r, col, a) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4, d = k & 1 ? r * 0.36 : r; c.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } c.closePath(); c.fill(); }
function drop(c, x, y, r, col, a) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r * 1.6); c.quadraticCurveTo(x + r * 1.1, y, x, y + r); c.quadraticCurveTo(x - r * 1.1, y, x, y - r * 1.6); c.fill(); }
function zig(c, x, y) { c.beginPath(); c.moveTo(x + 1.7, y - 6.2); c.lineTo(x - 1.5, y - 2.3); c.lineTo(x + 1.3, y - 2.3); c.lineTo(x - 1.7, y + 1.6); }   // a tiny lightning bolt
function puff(c, x, y, r, col, a) { dot(c, x, y, r, col, a); dot(c, x + r * 0.8, y + r * 0.2, r * 0.7, col, a); dot(c, x - r * 0.8, y + r * 0.25, r * 0.65, col, a); }

function ground(c, kind, x, fy, t, sd) {
  const w = CW * 0.3;
  if (kind === 'flames') for (let k = 0; k < 5; k++) { const px = x + (k - 2) * w * 0.42, f = 0.6 + 0.4 * Math.sin(t * 9 + k * 2.1 + sd), h = 5 + 3.5 * f; c.globalAlpha = 0.9; c.fillStyle = k & 1 ? '#ffd24a' : '#ff8a2a'; c.beginPath(); c.moveTo(px - 2.6, fy + 1); c.quadraticCurveTo(px - 2.2 + Math.sin(t * 7 + k) * 1.2, fy - h * 0.5, px + Math.sin(t * 6 + k) * 1.4, fy - h); c.quadraticCurveTo(px + 2.4, fy - h * 0.4, px + 2.6, fy + 1); c.fill(); }
  else if (kind === 'embers') for (let k = 0; k < 5; k++) { const p = fr(t * 0.55 + k / 5 + sd); dot(c, x + (rnd(k + sd) - 0.5) * w * 2 + Math.sin(t * 2 + k) * 2, fy - p * 13, 1.5 * (1 - p) + 0.4, k & 1 ? '#ffd24a' : '#ff9a3a', Math.sin(Math.PI * p) * 0.9); }
  else if (kind === 'sand') for (let k = 0; k < 6; k++) { const p = fr(t * 0.42 + k / 6 + sd); dot(c, x - w + p * w * 2.1, fy + 1 - Math.sin(Math.PI * p) * (2 + rnd(k) * 4), 1.15, '#f3dfb0', Math.sin(Math.PI * p) * 0.85); }
  else if (kind === 'shards') for (let k = 0; k < 4; k++) { const px = x + (k - 1.5) * w * 0.58, tw = Math.max(0, Math.sin(t * 2.6 + k * 1.9 + sd)); diamond(c, px, fy - 1.5, 3.4 + (k & 1), '#9fe6ff', 0.85); diamond(c, px - 0.6, fy - 2.4, 1.3, '#ffffff', tw * tw); }
  else if (kind === 'stars') for (let k = 0; k < 5; k++) { const tw = Math.max(0, Math.sin(t * 2.2 + k * 1.7 + sd)); star4(c, x + (rnd(k + 3) - 0.5) * w * 2.1, fy - 1 - rnd(k + 9) * 5, 1.4 + 2 * tw, '#ffe27a', 0.25 + 0.75 * tw); }
  else if (kind === 'steam') for (let k = 0; k < 3; k++) { const p = fr(t * 0.5 + k / 3 + sd); puff(c, x + (k - 1) * w * 0.55 + Math.sin(t * 1.6 + k) * 1.5, fy - 2 - p * 12, 2.2 + p * 2.4, '#ffffff', Math.sin(Math.PI * p) * 0.5); }
  else if (kind === 'dust') { const p = fr(t / 2.6 + sd); if (p < 0.3) { const q = p / 0.3; c.globalAlpha = (1 - q) * 0.75; c.strokeStyle = '#e9d3a6'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, fy + 1, w * (0.5 + q * 0.9), w * 0.22 * (0.5 + q * 0.9), 0, 0, 7); c.stroke(); } }
  else if (kind === 'chips') for (let k = 0; k < 4; k++) { const px = x + (k - 1.5) * w * 0.6; c.globalAlpha = 0.9; c.fillStyle = k & 1 ? '#8d8f93' : '#b3b6ba'; c.beginPath(); c.moveTo(px - 2.6, fy + 1.5); c.lineTo(px - 1, fy - 2 - (k & 1)); c.lineTo(px + 2.4, fy + 1.5); c.closePath(); c.fill(); }
  else if (kind === 'drops') for (let k = 0; k < 5; k++) { const p = fr(t * 0.9 + k / 5 + sd); drop(c, x + (rnd(k + 5) - 0.5) * w * 1.8, fy - 16 + p * 16, 1.5, '#7fd0ff', (1 - p) * 0.9); }
  else if (kind === 'glints') for (let k = 0; k < 3; k++) { const p = fr(t * 0.8 + k / 3 + sd); diamond(c, x + (rnd(k + 2) - 0.5) * w * 2, fy - 2 - rnd(k + 7) * 4, 1 + 2.2 * Math.sin(Math.PI * p), '#fff3a8', Math.sin(Math.PI * p)); }
  else if (kind === 'feathers') for (let k = 0; k < 2; k++) { const p = fr(t * 0.22 + k / 2 + sd), px = x + (k ? 1 : -1) * w * 0.7 + Math.sin(p * 9 + k) * 3, py = fy - 16 + p * 16; c.globalAlpha = Math.sin(Math.PI * p) * 0.9; c.strokeStyle = '#f4ead2'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(px - 2.4, py - 1.5); c.quadraticCurveTo(px, py + 1.6, px + 2.6, py - 1); c.stroke(); }
  else if (kind === 'leaves') for (let k = 0; k < 2; k++) { const p = fr(t * 0.25 + k / 2 + sd); c.globalAlpha = Math.sin(Math.PI * p) * 0.9; c.fillStyle = '#8fc06a'; c.beginPath(); c.ellipse(x - w + p * w * 2 + k * 3, fy - 3 - Math.sin(p * 7 + k) * 4, 2.6, 1.2, p * 5, 0, 7); c.fill(); }
  else if (kind === 'coins') for (let k = 0; k < 2; k++) { const p = fr(t * 0.6 + k / 2 + sd), sq = Math.abs(Math.cos(t * 6 + k * 2)); c.globalAlpha = Math.sin(Math.PI * p); c.fillStyle = '#f6b525'; c.beginPath(); c.ellipse(x + (k ? 1 : -1) * w * 0.75, fy - 2 - Math.sin(Math.PI * p) * 9, 2.4 * Math.max(0.25, sq), 2.4, 0, 0, 7); c.fill(); }
  else if (kind === 'ticks') for (let k = 0; k < 3; k++) { const on = Math.floor(t * 3 + sd) % 3 === k; dot(c, x + (k - 1) * 5.5, fy + 2, 1.5, on ? '#ffe27a' : '#5b6a72', on ? 1 : 0.7); }
  // the two ability signs (see ROLE SIGNS below): a stunner crackles, a slower stirs the air around its feet
  else if (kind === 'zaps') for (let k = 0; k < 2; k++) { if (Math.floor(t * 4 + sd * 5 + k * 1.5) % 3 === 0) continue; const px = x + (k ? 1 : -1) * w * 0.82; c.globalAlpha = 0.95; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#4a3300'; c.lineWidth = 2.7; zig(c, px, fy - 1); c.stroke(); c.strokeStyle = '#ffe24a'; c.lineWidth = 1.4; zig(c, px, fy - 1); c.stroke(); }
  else if (kind === 'swirl') for (let k = 0; k < 2; k++) { const a = t * 1.3 + k * Math.PI + sd; c.lineCap = 'round'; c.globalAlpha = 0.9; c.strokeStyle = '#1d5f86'; c.lineWidth = 2.7; c.beginPath(); c.ellipse(x, fy + 1, w * 0.84, w * 0.27, 0, a, a + 1.5); c.stroke(); c.strokeStyle = '#a9e6ff'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, fy + 1, w * 0.84, w * 0.27, 0, a, a + 1.5); c.stroke(); }
  else if (kind === 'ink') for (let k = 0; k < 3; k++) { const p = fr(t * 0.45 + k / 3 + sd); dot(c, x + (k - 1) * w * 0.6, fy + 1 - p * 5, 1.2 + 1.6 * Math.sin(Math.PI * p), '#2b3f8f', Math.sin(Math.PI * p) * 0.85); }
}
function above(c, kind, x, top, fy, t, sd, face) {
  if (kind === 'zzz') { const p = fr(t / 3.2 + sd); if (p < 0.72) for (let k = 0; k < 3; k++) { const q = fr(p / 0.72 * 1.4 + k / 3); star4(c, x + face * (5 + q * 9 + Math.sin(q * 9 + k) * 2), top + 2 - q * 15, 1.4 + q * 1.8, '#ffe27a', Math.sin(Math.PI * q) * 0.95); } }
  else if (kind === 'tears') for (let k = 0; k < 2; k++) { const p = fr(t * 0.85 + k * 0.5 + sd); drop(c, x + face * 3 + (k ? 4 : -4), top + 13 + p * 13, 1.5, '#8fdcff', (1 - p) * 0.95); }
  else if (kind === 'cloud') { const bob = Math.sin(t * 1.1 + sd) * 1.2; puff(c, x, top - 5 + bob, 4.6, '#e3cf9d', 0.92); puff(c, x + 1, top - 4.4 + bob, 3.2, '#f3e4bd', 0.9); for (let k = 0; k < 3; k++) { const p = fr(t * 0.9 + k / 3 + sd); dot(c, x - 5 + k * 5, top + p * 8, 0.9, '#e3cf9d', (1 - p) * 0.9); } }
  else if (kind === 'sweat') for (let k = 0; k < 2; k++) { const p = fr(t * 1.5 + k * 0.5 + sd); drop(c, x + (k ? 1 : -1) * (7 + p * 6), top + 5 - Math.sin(Math.PI * p) * 5 + p * 5, 1.3, '#bfeaff', (1 - p) * 0.95); }
  else if (kind === 'sparks') for (let k = 0; k < 3; k++) { const p = fr(t * 1.7 + k / 3 + sd), a = rnd(k + Math.floor(t * 1.7 + k / 3 + sd)) * 6.28; diamond(c, x + Math.cos(a) * (6 + p * 12), top + 16 + Math.sin(a) * (5 + p * 9), 1.7 * (1 - p) + 0.4, k & 1 ? '#ffd24a' : '#ff9a3a', 1 - p); }
  else if (kind === 'puffs') { const p = fr(t / 1.6 + sd); if (p < 0.45) { const q = p / 0.45; puff(c, x + face * (13 + q * 7), top + 14 - q * 3, 1.6 + q * 2.2, q < 0.5 ? '#ffb347' : '#ffe08a', (1 - q) * 0.9); } }
  else if (kind === 'sparkle') for (let k = 0; k < 3; k++) { const p = fr(t * 0.7 + k / 3 + sd); star4(c, x + (rnd(k + 11) - 0.5) * 26, top + 6 + rnd(k + 17) * 22, 1 + 2.6 * Math.sin(Math.PI * p), '#ffffff', Math.sin(Math.PI * p)); }
  else if (kind === 'steam') for (let k = 0; k < 2; k++) { const p = fr(t * 0.75 + k * 0.5 + sd); puff(c, x + (k ? 7 : -7), top + 1 - p * 11, 1.8 + p * 2.6, '#ffffff', Math.sin(Math.PI * p) * 0.7); }
  else if (kind === 'blink') for (let k = 0; k < 3; k++) { const on = Math.floor(t * 5 + sd * 7) % 3 === k; dot(c, x + (k - 1) * 4.5, top + 5, 1.3, on ? '#7dffb0' : '#4a5a62', on ? 1 : 0.6); }
  else if (kind === 'flex') { const p = fr(t / 2.4 + sd); if (p < 0.22) { const q = p / 0.22; star4(c, x + face * 11, top + 9, 1.5 + 3.2 * Math.sin(Math.PI * q), '#fff3a8', Math.sin(Math.PI * q)); } }
}
export const Persona = {
  on: true,
  /** c: the 2D context; u: the unit; cell: its tile's state; (x, y): the tile's centre after its own animation; i: tile number */
  draw(c, u, cell, x, y, t, i) {
    if (!this.on || !u) return;
    // ROLE SIGNS: one sign per ability, the same for every defender that has it, taken from the game's own data
    // (u.cc and u.coin): a stunner has small yellow bolts at its feet, a slower a pale blue swirl, a coin finder coins.
    const w = WHO[u.lbOf || u.id], role = u.cc === 'stun' ? 'zaps' : u.cc === 'slow' ? 'swirl' : u.coin ? 'coins' : '';
    if (!w && !role) return;
    const fy = y + 18, top = fy - CH * 0.82, sd = i * 0.37, face = Math.cos(cell && cell.ang != null ? cell.ang : 0) < -0.05 ? -1 : 1;
    c.save();
    try {   // drawn half as large again, so the marks read on a phone
      if (w && w.g) { c.save(); c.translate(x, fy); c.scale(BIG, BIG); c.translate(-x, -fy); ground(c, w.g, x, fy, t, sd); c.restore(); }
      if (role && !(w && w.g === role)) { c.save(); c.translate(x, fy); c.scale(BIG, BIG); c.translate(-x, -fy); ground(c, role, x, fy, t, sd + 0.5); c.restore(); }
      if (w && w.o) { c.save(); c.translate(x, top + 10); c.scale(BIG, BIG); c.translate(-x, -(top + 10)); above(c, w.o, x, top, fy, t, sd, face); c.restore(); }
    }
    catch (e) { if (!this._err) { this._err = 1; console.error('[persona] drawing failed', e); } }
    c.restore();
  },
};
