import { Prism } from '../prismfx.js';
import { drawLBForm, hasLB } from './limitbreak.js';
import { drawD } from '../interp';
import { fieldAt, CH, COLS, CW, FH, GX, GY, H, MYTH, P0, P1x, P1y, TEAMN, UIDX, UNITS, W, pathPos } from '../../core/game';
import { Shared } from '../../state/shared';
import { HEROES, drawHero } from './heroes.js';
import { drawAi, hasAi } from './aiart.js';
import { CD_STAGE, drawCreature, drawCrystalDragon, drawStormDragon, drawSunDragon, drawTriDragon } from './creatures.js';
import { drawBeast2, drawInk, drawMyth2, drawTech, fx2, proj2 } from './art2.js';
import { STONE_COL, drawStone, fx3, slowOverlay, stoneShield, stunOverlay } from './status.js';
import { drawFoe } from './foes.js';
import { iconCanvas } from './icons.js';
import { Sprites } from '../sprites.js';
import { unitSwordsPath } from '../../assets/AssetManifest';
import { Head } from '../headroom.js';
import { drawMythFx } from './mythfx.js';
import { drawLbSlash, drawLbProj, drawLbFx } from './lbfx.js';
import { bossAbove, bossAt, bossBar, bossGeo, bossKey, bossRing, bossSeen, bossWalk, drawBoss } from '../boss.js';

// ==ART== characters (faces without eyes), fruit & vegetable enemies, attack effects
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const LOOK = {
  sword: { sk: 1, out: '#7d8a96', head: 'helm', w: 'sword', beard: 1, armor: 1 },
  shield: { sk: 2, out: '#3f7d4a', head: 'helm', w: 'sword', armor: 1, shield: '#4caf50' },
  twin: { sk: 3, out: '#2f6fb0', head: 'bandana', w: 'twin', armor: 1 },
  master: { sk: 1, out: '#6b3fa0', head: 'turban', w: 'bigblade', beard: 1, cape: '#3d2266', armor: 1 },
  bow: { sk: 0, out: '#5a8f3c', head: 'hood', w: 'bow' },
  longbow: { sk: 2, out: '#3f8a4f', head: 'kettle', w: 'longbow', armor: 1 },
  fire: { sk: 1, out: '#c0392b', head: 'plume', w: 'firebow', armor: 1 },
  storm: { sk: 0, out: '#2b4f8a', head: 'hood', hc: '#3a3f8f', w: 'stormbow', cape: '#5b2e91' }
};
/* moved to S (src/state/shared.ts): OUT, OUTW */
let SHD = false;
// small shield on each raider: orange = resists Physical (vegetables), blue = resists Special (fruits)
function defShield(c, x, y, cls, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(-3.2, -3.4); c.lineTo(3.2, -3.4); c.lineTo(3.2, 0.4); c.quadraticCurveTo(0, 4.2, -3.2, 0.4); c.closePath();
  c.fillStyle = cls === 'v' ? '#ff9a3a' : '#5aa8ff'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = 'rgba(20,12,24,.8)'; c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = 0.9; c.beginPath();
  if (cls === 'v') { c.moveTo(-1.4, 1.2); c.lineTo(1.4, -2); } else { c.moveTo(0, -2.2); c.lineTo(0.6, -0.8); c.lineTo(2, -0.6); c.lineTo(0.8, 0.2); c.lineTo(1.1, 1.6); c.lineTo(0, 0.8); c.lineTo(-1.1, 1.6); c.lineTo(-0.8, 0.2); c.lineTo(-2, -0.6); c.lineTo(-0.6, -0.8); c.closePath(); }
  c.stroke(); c.restore();
}
// text on a rounded bar in a darker shade of the same colour, so it reads on any background
/* The little name plates ('TAP', 'Lv 9', 'Kills 12/100', names of special moves) come back every frame with the same text: each is
   drawn once and then placed as a picture. Kept for the size they are shown at; the oldest go when there are many. */
const PILLS = new Map();
function pillText(c, txt, x, y, col, size, icon, strong) {
  const m = c.canvas.id === 'cv' && c.getTransform ? c.getTransform() : null, k = m ? Math.hypot(m.a, m.b) : 0;
  if (!m || k < 0.5 || k > 8 || Math.abs(m.b) > 0.001) return drawPill(c, txt, x, y, col, size, icon, strong);
  const q = Math.ceil(k * 4) / 4, key = txt + '|' + col + '|' + size + '|' + (strong ? 1 : 0) + '|' + q + '|' + (icon ? icon._pid || (icon._pid = ++pid) : 0) + '|' + (document.fonts && document.fonts.status === 'loaded' ? 1 : 0);
  let p = PILLS.get(key);
  if (!p) {
    c.save(); c.font = (strong ? '900 ' : '800 ') + size + 'px Rubik,sans-serif'; const w = c.measureText(txt).width + size * 1.1 + (icon ? size * 1.5 : 0) + 6, h = size + 13; c.restore();
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * q); cv.height = Math.ceil(h * q); const g = cv.getContext('2d'); g.scale(q, q); drawPill(g, txt, w / 2, h / 2, col, size, icon, strong);
    p = { cv, w: cv.width / q, h: cv.height / q, ox: w / 2, oy: h / 2 }; PILLS.set(key, p);
    if (PILLS.size > 160) PILLS.delete(PILLS.keys().next().value);
  }
  c.drawImage(p.cv, x - p.ox, y - p.oy, p.w, p.h);
}
let pid = 0;
function drawPill(c, txt, x, y, col, size, icon, strong) {
  c.save(); c.font = (strong ? '900 ' : '800 ') + size + 'px Rubik,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(txt).width + size * 1.1 + (icon ? size * 1.5 : 0), h = size + 7, x0 = x - w / 2 - (icon ? size * 0.75 : 0) + (icon ? size * 0.75 : 0);
  const base = col && col[0] === '#' ? col : '#ffffff';
  c.fillStyle = shade(base, 0.32); c.globalAlpha *= 0.92; c.beginPath(); c.roundRect ? c.roundRect(x0, y - h / 2, w, h, h / 2) : c.rect(x0, y - h / 2, w, h); c.fill();
  c.globalAlpha /= 0.92; c.strokeStyle = shade(base, 0.7); c.lineWidth = strong ? 1.8 : 1.2; c.stroke();
  if (icon) c.drawImage(icon, x0 + 2, y - h / 2 + 1, h - 2, h - 2);
  c.fillStyle = strong ? '#ffffff' : shade(base, 1.25); c.fillText(txt, x0 + w / 2 + (icon ? (h - 2) / 2 - 1 : 0), y + 0.5); c.restore();
}
function shadeGrad(c) { if (!c.__shg) { const g = c.createLinearGradient(-15, -46, 13, 5); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.42, 'rgba(255,255,255,0)'); g.addColorStop(0.58, 'rgba(30,10,30,0)'); g.addColorStop(1, 'rgba(30,10,30,.34)'); c.__shg = g; } return c.__shg; }
function F(c) { c.fill(); if (SHD && Shared.OUT) { const fs = c.fillStyle; c.fillStyle = shadeGrad(c); c.fill(); c.fillStyle = fs; } if (Shared.OUT) { c.save(); c.lineWidth = Shared.OUTW * 0.62; c.strokeStyle = 'rgba(48,30,24,.72)'; c.lineJoin = 'round'; c.stroke(); c.restore(); } }
function rrp(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  r = Math.round(Math.min(255, r * f)); g = Math.round(Math.min(255, g * f)); b = Math.round(Math.min(255, b * f));
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function pth(c, pts, close) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); if (close !== false) c.closePath(); }
function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); F(c); }
function ell(c, x, y, rx, ry, col, rot) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 7); F(c); }
function ln(c, a, b, d, e, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }

// weapon drawn with hand at origin, pointing to +x
function weapon(c, w, t) {
  switch (w) {
    case 'bow': case 'firebow': {
      c.strokeStyle = w === 'bow' ? '#7a4a1e' : '#a3361b'; c.lineWidth = 2.2; c.beginPath(); c.arc(-3, 0, 10, -1.2, 1.2); c.stroke();
      ln(c, 1, -9.3, 1, 9.3, '#eee', 0.8);
      ln(c, -1, 0, 12, 0, '#5b3a1a', 1.4); pth(c, [14, 0, 10, -2.5, 10, 2.5]); c.fillStyle = '#9aa'; F(c);
      if (w === 'firebow') { circ(c, 14, 0, 3, '#ff8a1f'); circ(c, 14.5, 0, 1.6, '#ffe08a'); }
      break;
    }
    case 'longbow': case 'stormbow': {
      c.strokeStyle = w === 'longbow' ? '#6b4423' : '#3a3f8f'; c.lineWidth = 2.4; c.beginPath(); c.arc(-5, 0, 14, -1.15, 1.15); c.stroke();
      ln(c, 1.3, -12.8, 1.3, 12.8, '#eee', 0.8); ln(c, -1, 0, 14, 0, '#5b3a1a', 1.4); pth(c, [16, 0, 12, -2.5, 12, 2.5]); c.fillStyle = '#9aa'; F(c);
      if (w === 'stormbow') { ln(c, 4, -10, 8, -6, '#bfe9ff', 1.2); ln(c, 8, -6, 6, -3, '#bfe9ff', 1.2); circ(c, 16, 0, 2.4, '#bfe9ff'); }
      break;
    }
    case 'bigblade': c.strokeStyle = '#e6edf2'; c.lineWidth = 4.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(13, 0, 21, -9); c.stroke(); ln(c, 1, -5, 1, 5, '#f2b705', 2.4); circ(c, -3, 0, 1.8, '#f2b705'); break;
    case 'sword': ln(c, 0, 0, 15, 0, '#dfe6ec', 3); ln(c, 2, -4, 2, 4, '#c9a227', 2.4); ln(c, -3, 0, 0, 0, '#5b3a1a', 3); break;
    case 'twin': ln(c, 0, -3, 14, -6, '#dfe6ec', 2.6); ln(c, 0, 3, 14, 6, '#dfe6ec', 2.6); ln(c, 1, -6, 1, 0, '#c9a227', 2); ln(c, 1, 0, 1, 6, '#c9a227', 2); break;
    case 'sling': ln(c, 0, 0, 8, -4, '#7a4a1e', 1.6); ln(c, 0, 0, 8, 4, '#7a4a1e', 1.6); circ(c, 9, 0, 3, '#8f8f8f'); break;
    case 'bag': circ(c, 3, 3, 6, '#c8962e'); ln(c, 0, -2, 6, -2, '#7a4a1e', 2); circ(c, 3, 4, 2.2, '#f2d36b'); break;
    case 'coinw': circ(c, 6, 0, 7, '#f2b705'); circ(c, 6, 0, 4.5, '#ffd84d'); ln(c, 6, -2.5, 6, 2.5, '#b8860b', 1.4); break;
    case 'xbow': ln(c, -4, 0, 14, 0, '#6b4423', 3); c.strokeStyle = '#4a4a4a'; c.lineWidth = 2; c.beginPath(); c.arc(16, 0, 8, 2.2, 4.1); c.stroke(); ln(c, 10, -6, 10, 6, '#ddd', 0.8); break;
    case 'jar': c.fillStyle = '#bfe9ff'; c.beginPath(); c.roundRect ? c.roundRect(0, -6, 10, 12, 3) : c.rect(0, -6, 10, 12); F(c); circ(c, 5, -7, 3, '#e6f7ff'); ln(c, 2, -2, 8, 4, '#fff', 1); break;
    case 'pot': ell(c, 5, 1, 6, 5.5, '#a0522d'); c.fillStyle = '#8b4513'; c.fillRect(2.5, -6, 5, 3); circ(c, 5, -8, 2.5, '#ff8a1f'); break;
    case 'spear': ln(c, -6, 0, 20, 0, '#7a4a1e', 2.2); pth(c, [25, 0, 19, -3, 19, 3]); c.fillStyle = '#cfd6dc'; F(c); break;
    case 'hammer': ln(c, -2, 0, 14, 0, '#7a4a1e', 2.6); c.fillStyle = '#8c949c'; c.fillRect(12, -6, 7, 12); c.fillStyle = '#b8c0c8'; c.fillRect(12, -6, 7, 3); break;
    case 'trebuchet': ln(c, -4, 2, 14, -8, '#7a4a1e', 3); ell(c, 15, -9, 4, 3, '#5b3a1a'); circ(c, 15, -11, 3, '#7d7d7d'); break;
    case 'fan': for (let k = -3; k <= 3; k++) { c.save(); c.rotate(k * 0.22); ln(c, 0, 0, 14, 0, '#7a4a1e', 1); c.restore(); } c.fillStyle = 'rgba(58,160,160,.85)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 15, -0.7, 0.7); c.closePath(); F(c); break;
    case 'rod': ln(c, -3, 0, 15, 0, '#b87333', 2.4); for (let k = 0; k < 3; k++) ln(c, 6 + k * 3, -3, 6 + k * 3, 3, '#d19a4a', 1.2); circ(c, 16, 0, 2.6, '#bfe9ff'); if (Math.sin(t * 20) > 0) ln(c, 17, 0, 21, -3, '#fff', 1); break;
    case 'lance': ln(c, -6, 0, 26, 0, '#e8e3d0', 2.6); pth(c, [31, 0, 25, -3, 25, 3]); c.fillStyle = '#ffd84d'; F(c); pth(c, [4, -1, 12, -1, 8, -7]); c.fillStyle = '#d6453d'; F(c); break;
    case 'scimitar': c.strokeStyle = '#e6edf2'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -1, 16, -7); c.stroke(); ln(c, 1, -4, 1, 4, '#f2b705', 2); break;
  }
}
function headgear(c, h, sk, hc) {
  switch (h) {
    case 'hood': c.fillStyle = hc || '#3f6b2a'; c.beginPath(); c.arc(0, -29, 8.6, Math.PI, 0); c.lineTo(8.6, -25); c.lineTo(6, -25); c.lineTo(6, -29); c.lineTo(-6, -29); c.lineTo(-6, -25); c.lineTo(-8.6, -25); c.closePath(); F(c); pth(c, [-3, -37, 0, -41, 3, -37]); F(c); break;
    case 'helm': case 'plume': c.fillStyle = '#aeb7bf'; c.beginPath(); c.arc(0, -29, 8, Math.PI, 0); F(c); c.fillStyle = '#8c959d'; c.fillRect(-8.5, -30, 17, 2.4); ln(c, 0, -30, 0, -25.5, '#8c959d', 1.8);
      if (h === 'plume') { c.fillStyle = '#d6453d'; c.beginPath(); c.ellipse(-2, -39, 6, 3, -0.4, 0, 7); F(c); }
      break;
    case 'visor': c.fillStyle = '#9aa3ab'; c.beginPath(); c.arc(0, -29, 8.4, 0, 7); F(c); c.fillStyle = '#7d868e'; c.fillRect(-8.4, -30, 16.8, 2); for (let k = -1; k <= 1; k++) circ(c, k * 3, -25, 0.9, '#3b4248'); break;
    case 'cap': c.fillStyle = '#6b4a2a'; c.beginPath(); c.arc(0, -30, 7.5, Math.PI, 0); F(c); c.fillRect(0, -31, 11, 2.2); break;
    case 'turban': case 'sultan': ell(c, 0, -33, 9, 5.5, h === 'sultan' ? '#f7f2e6' : '#e9e0c9'); ell(c, 0, -36, 7, 4, h === 'sultan' ? '#fffaf0' : '#d8ccb0');
      if (h === 'sultan') { circ(c, 0, -34, 2.2, '#d6453d'); ell(c, 2, -42, 1.6, 4.5, '#f2b705', 0.3); }
      break;
    case 'kettle': ell(c, 0, -31, 12, 2.4, '#8c959d'); c.fillStyle = '#aeb7bf'; c.beginPath(); c.arc(0, -31, 6.5, Math.PI, 0); F(c); break;
    case 'fur': ell(c, 0, -33, 9.5, 5, '#f4f7fa'); ell(c, 0, -36.5, 6.5, 3.5, '#dfe7ee'); break;
    case 'band': ln(c, -7.6, -31, 7.6, -31, '#d6453d', 2.4); break;
    case 'bandana': c.fillStyle = '#d6453d'; c.beginPath(); c.arc(0, -29.5, 7.8, Math.PI, 0); F(c); pth(c, [-7, -31, -12, -28, -11, -33]); F(c); break;
    case 'hard': c.fillStyle = '#f2c40c'; c.beginPath(); c.arc(0, -30, 7.8, Math.PI, 0); F(c); c.fillRect(-10, -31, 20, 2.2); c.fillStyle = '#d9a900'; c.fillRect(-1, -37.5, 2, 7); break;
    case 'royal': c.fillStyle = '#e0b52b'; c.beginPath(); c.arc(0, -29, 8.2, Math.PI, 0); F(c); pth(c, [-6, -36, -3, -41, 0, -36, 3, -41, 6, -36]); F(c); ell(c, -1, -44, 2.2, 6, '#2fd6a6', -0.3); break;
    case 'vizier': c.fillStyle = '#b23a3a'; pth(c, [-7, -32, 7, -32, 4, -45, -4, -45]); F(c); ell(c, 0, -32, 8.5, 2.6, '#f2b705'); circ(c, 0, -46, 2, '#f2b705'); break;
  }
}
// chibi character: feet at (0,0). st: {a: attack progress 0..1 (1=start), ang, melee, t, sp}
function drawChar(c, u, x, y, s, st) {
  const L = LOOK[u.id], sk = SKIN[L.sk];
  let ang = st.ang || 0; const flip = Math.cos(ang) < 0;
  c.save(); c.translate(x, y); c.scale(s, s);
  const a = st.a || 0;
  if (st.melee && a > 0) { const k = Math.sin(a * Math.PI) * 6; c.translate(Math.cos(ang) * k, Math.sin(ang) * k * 0.5); }
  else if (a > 0) c.translate(-Math.cos(ang) * a * 2, 0);
  Shared.OUT = false; ell(c, 0, 0, 11, 3.2, 'rgba(50,30,10,.28)');
  if (flip) { c.scale(-1, 1); ang = Math.PI - ang; }
  const bob = Math.abs(Math.sin((st.t || 0) * 3.2 + x)) * 1.3;
  c.translate(0, -bob);
  if (st.sp > 0) { c.fillStyle = 'rgba(255,240,170,' + st.sp * 0.8 + ')'; c.beginPath(); c.arc(0, -16, 21, 0, 7); c.fill(); }
  Shared.OUT = true; Shared.OUTW = 1.3;
  if (L.cape) { c.fillStyle = L.cape; pth(c, [-6, -14, 6, -14, 9.5, -3, -9.5, -3]); F(c); }
  ell(c, -4, -1.6, 3.4, 2.3, '#4a3520'); ell(c, 4, -1.6, 3.4, 2.3, '#4a3520');
  c.fillStyle = L.out; rrp(c, -7.5, -14.5, 15, 12.5, 5); F(c);
  c.fillStyle = shade(L.out, 0.7); c.fillRect(-7, -7.6, 14, 2);
  if (L.armor) { c.fillStyle = '#d3d9de'; rrp(c, -4.5, -13.5, 9, 5.5, 2); F(c); ell(c, -7.5, -12.5, 3.4, 2.5, '#b8c0c8'); ell(c, 7.5, -12.5, 3.4, 2.5, '#b8c0c8'); }
  circ(c, -8, -8, 2.4, sk);
  if (L.shield) { circ(c, -8.5, -8, 6.5, '#8a6a3b'); circ(c, -8.5, -8, 4.8, L.shield); circ(c, -8.5, -8, 1.6, '#f2d36b'); }
  // big round head (old head space scaled up)
  c.save(); c.translate(0, -25); c.scale(1.6, 1.6); c.translate(0, 28); Shared.OUTW = 0.85;
  circ(c, -7.1, -28, 2.2, sk); circ(c, 7.1, -28, 2.2, sk);
  circ(c, 0, -28, 7, sk);
  Shared.OUT = false;
  ell(c, -1.8, -31.5, 2.4, 1.2, 'rgba(255,255,255,.35)');
  if (L.beard) { Shared.OUT = true; c.fillStyle = shade(sk, 0.42); c.beginPath(); c.arc(0, -25.6, 5.6, 0.05, Math.PI - 0.05); c.closePath(); F(c); Shared.OUT = false; }
  ell(c, -4.3, -25.8, 1.7, 1.05, 'rgba(255,105,120,.6)'); ell(c, 4.3, -25.8, 1.7, 1.05, 'rgba(255,105,120,.6)');
  if (a > 0.25) { ell(c, 0, -24.2, 1.6, 1.4, '#5a1e14'); ell(c, 0, -23.7, 0.9, 0.6, '#ff7b8a'); }
  else { c.strokeStyle = '#5a1e14'; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.arc(0, -25.6, 1.9, 0.35, Math.PI - 0.35); c.stroke(); }
  Shared.OUT = true;
  headgear(c, L.head, sk, L.hc);
  c.restore(); Shared.OUTW = 1.3;
  // weapon arm
  c.save(); c.translate(6.5, -9);
  let wa = 0;
  if (st.melee) wa = a > 0 ? -1.3 + (1 - a) * 2.4 : -0.5;
  else wa = a > 0 || st.aim ? Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(ang), Math.abs(Math.cos(ang))))) : 0;
  if (L.w === 'bag' || L.w === 'coinw' || L.w === 'jar' || L.w === 'pot') wa *= 0.4;
  c.rotate(wa); c.scale(1.1, 1.1);
  Shared.OUTW = 1; weapon(c, L.w, st.t || 0);
  Shared.OUTW = 1.2; circ(c, 0, 0, 2.5, sk);
  c.restore();
  Shared.OUT = false;
  c.restore();
}
// shared pose: translate to feet, lunge/recoil, shadow, flip, bob. returns adjusted angle
function pose(c, x, y, s, st, shadowW) {
  let ang = st.ang || 0; const flip = Math.cos(ang) < 0, a = st.a || 0;
  c.translate(x, y); c.scale(s, s);
  if (st.melee && a > 0) { const k = Math.sin(a * Math.PI) * 7; c.translate(Math.cos(ang) * k, Math.sin(ang) * k * 0.5); }
  else if (a > 0) c.translate(-Math.cos(ang) * a * 2, 0);
  Shared.OUT = false;   // (no ground shadow under characters)
  if (flip) { c.scale(-1, 1); ang = Math.PI - ang; }
  if (st.sp > 0) { c.fillStyle = 'rgba(255,240,170,' + st.sp * 0.8 + ')'; c.beginPath(); c.arc(0, -16, 22, 0, 7); c.fill(); }
  return ang;
}
const aimOf = (ang) => Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(ang), Math.abs(Math.cos(ang)))));
function blush(c, x, y, r) { const o = Shared.OUT; Shared.OUT = false; ell(c, x, y, r, r * 0.6, 'rgba(255,105,120,.6)'); Shared.OUT = o; }

// ---------- animals (mouths and ears, no eyes) ----------
function drawAnimal(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0;
  c.save();
  const ang = pose(c, x, y, s, st, 12);
  Shared.OUT = true; Shared.OUTW = 1.3;
  switch (u.id) {
    case 'fox': {
      c.translate(0, -Math.abs(Math.sin(t * 4 + x)) * 1.5);
      c.save(); c.rotate(Math.sin(t * 3) * 0.15); ell(c, -10, -9, 7, 4.2, '#ee9440', -0.6); Shared.OUT = false; ell(c, -14.5, -12.5, 2.8, 2.2, '#fff8ea', -0.6); Shared.OUT = true; c.restore();
      for (const lx of [-5, -1, 4, 8]) ell(c, lx, -1.5, 1.9, 2.4, '#b8651e');
      ell(c, 1, -7, 9, 5.6, '#f0a04b'); Shared.OUT = false; ell(c, 2, -5.4, 5, 2.8, '#fff1dc'); Shared.OUT = true;
      c.fillStyle = '#f0a04b'; pth(c, [2, -19, -1, -31, 6.5, -21]); F(c); pth(c, [8.5, -21, 13, -32, 13.5, -19]); F(c);
      Shared.OUT = false; c.fillStyle = '#ffb3a7'; pth(c, [2.8, -20, 1, -27, 5.5, -21]); c.fill(); pth(c, [9.5, -21, 12.3, -28.5, 12.5, -20]); c.fill(); Shared.OUT = true;
      ell(c, 5.5, -11.2, 5.4, 2.5, '#2f8f8a', -0.3); c.fillStyle = '#2f8f8a'; pth(c, [2.5, -10.5, 0.5, -5.5, 3.6, -6.6]); F(c);
      circ(c, 8, -16, 7.2, '#f0a04b');
      Shared.OUT = false; ell(c, 11.5, -13.5, 4.4, 3.2, '#fff1dc'); circ(c, 15.3, -14.3, 1.4, '#2b1d14'); blush(c, 7, -12.5, 1.8);
      if (a > 0.25) { ell(c, 12.5, -11.4, 1.8, 1.4, '#5a1e14'); ell(c, 12.5, -11, 1, 0.6, '#ff7b8a'); } else { c.strokeStyle = '#5a1e14'; c.lineWidth = 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(11, -11.4); c.lineTo(14, -11.6); c.stroke(); }
      break;
    }
    case 'falcon': {
      const f = Math.sin(t * 12) * 0.5, hov = -6 + Math.sin(t * 2.5) * 1.5;
      c.translate(0, hov);
      if (a > 0) c.rotate(aimOf(ang) * 0.4);
      ell(c, -3, -18, 11, 4.2, '#7a4a22', -0.6 + f);
      c.fillStyle = '#6b4423'; pth(c, [-5, -9, -12, -4, -10, -1, -3, -7]); F(c);
      ell(c, 0, -13, 6.5, 8.5, '#a0703c'); Shared.OUT = false; ell(c, 1.8, -11, 3.6, 5.6, '#f3e3c3'); Shared.OUT = true;
      ell(c, -2, -13, 9, 3.6, '#8b5a2b', 0.5 - f);
      circ(c, 3, -23, 5.6, '#a0703c'); Shared.OUT = false; blush(c, 4, -21.5, 1.5); Shared.OUT = true;
      c.fillStyle = '#6b3d22'; c.beginPath(); c.arc(3, -23.4, 6, Math.PI * 0.95, Math.PI * 0.15); c.quadraticCurveTo(6, -21.6, 3, -22); c.quadraticCurveTo(-1, -21.6, -2.8, -21.6); c.closePath(); F(c);
      Shared.OUT = false; c.fillStyle = '#e0b54a'; c.fillRect(-2.6, -24.2, 11, 1.1); Shared.OUT = true; ell(c, 2, -30.5, 1.6, 3.4, '#c0392b', -0.3);
      c.fillStyle = '#f2b705'; pth(c, [7.5, -24.5, 13, -22.4, 7.5, -20.3]); F(c);
      ln(c, -1, -4.5, -1, -2, '#f2b705', 1.4); ln(c, 2, -4.5, 2, -2, '#f2b705', 1.4);
      break;
    }
    case 'camel': {
      c.translate(0, -Math.abs(Math.sin(t * 2.5 + x)) * 0.8);
      for (const lx of [-8, -4, 4, 8]) { c.fillStyle = '#c49a5c'; rrp(c, lx - 1.3, -10, 2.6, 10, 1); F(c); }
      ln(c, -11, -13, -14, -7, '#8a6a3b', 1.4);
      ell(c, 0, -12, 11.5, 6.8, '#d9b27a'); circ(c, -2, -18, 6.2, '#d9b27a');
      c.fillStyle = '#c0392b'; rrp(c, -8, -21, 12, 8, 3); F(c); Shared.OUT = false; c.fillStyle = '#f2b705'; c.fillRect(-8, -14.5, 12, 1.4); for (let k = 0; k < 4; k++) circ(c, -7 + k * 3.5, -12, 1, '#f2b705'); Shared.OUT = true;
      c.fillStyle = '#d9b27a'; pth(c, [6, -16, 10, -15, 15, -25, 11, -27]); F(c);
      ell(c, 15, -27, 6.2, 4.4, '#d9b27a'); ell(c, 11, -31, 1.6, 2.4, '#c49a5c');
      Shared.OUT = false; ell(c, 19.2, -26, 2.6, 2.8, '#e8c899'); blush(c, 14, -25.5, 1.6);
      if (a > 0.25) ell(c, 19, -24, 1.5, 1.2, '#5a1e14'); else ln(c, 17.5, -24.3, 20.5, -24.3, '#5a1e14', 1);
      break;
    }
    case 'tiger': {
      const pounce = a > 0 ? Math.sin(a * Math.PI) : 0;
      c.translate(0, -Math.abs(Math.sin(t * 3 + x)) * 1 - pounce * 3); c.rotate(-pounce * 0.15);
      c.strokeStyle = '#2b1d14'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-10, -9); c.quadraticCurveTo(-18, -8, -17, -17); c.stroke(); c.strokeStyle = '#f4f4f8'; c.lineWidth = 2; c.stroke();
      for (const [q, w] of [[0.35, 1], [0.7, 1]]) { const tx = -10 - 8 * q, ty = -9 - 4 * q; ln(c, tx - 1, ty - 1.2, tx + 1, ty + 1.2, '#2b1d14', 1.2); }
      for (const lx of [-8, -4, 3, 7]) { c.fillStyle = '#e8e8f0'; pth(c, [lx - 2.4, -8, lx + 2.4, -8, lx + 2, -1, lx - 2.4, -1]); F(c); }
      c.fillStyle = '#f4f4f8'; c.beginPath(); c.moveTo(-11, -8); c.quadraticCurveTo(-10, -16, -1, -15.5); c.lineTo(7, -15); c.quadraticCurveTo(11, -10, 8, -6); c.lineTo(-9, -5); c.closePath(); F(c);
      Shared.OUT = false; for (const sx of [-8, -4.5, -1, 2.5]) { c.fillStyle = '#2b1d14'; pth(c, [sx, -15.6, sx + 1.6, -15.6, sx + 0.4, -10.5]); c.fill(); } Shared.OUT = true;
      c.fillStyle = '#f2c14e'; pth(c, [3, -16, 9, -14.5, 8.5, -11.5, 3.5, -12.5]); F(c); Shared.OUT = false; circ(c, 6.2, -13.6, 1.1, '#2fd6a6'); Shared.OUT = true;
      c.save(); c.translate(8, -19);
      c.fillStyle = '#f4f4f8'; pth(c, [-5, 2, -9.5, 4.5, -6, -1]); F(c); pth(c, [5.5, 3, 10, 5, 7, -0.5]); F(c);
      c.fillStyle = '#f4f4f8'; c.beginPath(); c.moveTo(-6.6, 1); c.lineTo(-5.5, -5.5); c.quadraticCurveTo(0, -8.6, 5.6, -5.4); c.lineTo(7, 1.5); c.quadraticCurveTo(3, 6.4, -1, 6); c.quadraticCurveTo(-5.5, 5, -6.6, 1); c.closePath(); F(c);
      c.fillStyle = '#e8e8f0'; pth(c, [-5.2, -5.2, -6.6, -10, -2.2, -7.2]); F(c); pth(c, [3.4, -7.2, 6.4, -10.2, 5.8, -4.8]); F(c);
      Shared.OUT = false; c.fillStyle = '#ffb3c0'; pth(c, [-5, -6.2, -5.8, -8.6, -3.6, -7.2]); c.fill();
      for (const [sx, sy, r] of [[-1.4, -6.8, 0.2], [1.4, -6.6, -0.2], [-4.2, -2, 0.9], [5.2, -1.6, -0.9]]) { c.save(); c.translate(sx, sy); c.rotate(r); c.fillStyle = '#2b1d14'; pth(c, [-0.7, 0, 0.7, 0, 0, 3]); c.fill(); c.restore(); }
      ell(c, 2.6, 1.8, 3.8, 2.8, '#ffffff'); c.fillStyle = '#ff9fb0'; pth(c, [1.5, -0.4, 3.9, -0.4, 2.7, 1]); c.fill(); blush(c, -2.6, 1.4, 1.6);
      if (a > 0.25) { ell(c, 3, 4, 2.4, 1.8, '#5a1e14'); c.fillStyle = '#fff'; pth(c, [1.4, 2.6, 2.3, 2.6, 1.85, 4]); c.fill(); pth(c, [3.7, 2.6, 4.6, 2.6, 4.15, 4]); c.fill(); }
      else { c.strokeStyle = '#5a1e14'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(1.4, 3.2); c.lineTo(2.7, 2.4); c.lineTo(4, 3.2); c.stroke(); }
      Shared.OUT = true; c.restore();
      break;
    }
    case 'lion': {
      c.translate(0, -Math.abs(Math.sin(t * 2.4 + x)) * 1);
      c.strokeStyle = '#2b1d14'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-10, -9); c.quadraticCurveTo(-17, -10, -15, -18); c.stroke();
      c.strokeStyle = '#e8b04a'; c.lineWidth = 2; c.stroke(); circ(c, -15, -18.5, 2.4, '#a5541a');
      for (const lx of [-8, -4, 3, 7]) ell(c, lx, -1.8, 2.4, 2.8, '#d99a34');
      ell(c, -1, -8.5, 11, 7, '#e8b04a');
      c.fillStyle = '#2b5f8a'; c.beginPath(); c.moveTo(-9, -14); c.quadraticCurveTo(-1, -18.5, 6, -14); c.lineTo(6, -9); c.lineTo(3, -7.5); c.lineTo(0, -9); c.lineTo(-3, -7.5); c.lineTo(-6, -9); c.lineTo(-10, -8); c.closePath(); F(c); Shared.OUT = false; c.fillStyle = '#e0b54a'; c.fillRect(-9, -10.2, 15, 1.1); Shared.OUT = true;
      for (let k = 0; k < 14; k++) { const aa = k / 14 * 6.283; c.fillStyle = k % 2 ? '#a5541a' : '#c06a22'; pth(c, [7 + Math.cos(aa - 0.28) * 8, -17 + Math.sin(aa - 0.28) * 8, 7 + Math.cos(aa) * 14, -17 + Math.sin(aa) * 14, 7 + Math.cos(aa + 0.28) * 8, -17 + Math.sin(aa + 0.28) * 8]); F(c); }
      circ(c, 7, -17, 9, '#c06a22');
      circ(c, 2.5, -24.5, 2.4, '#e8b04a'); circ(c, 11.5, -24.5, 2.4, '#e8b04a');
      circ(c, 7, -17, 6.8, '#f0c060');
      Shared.OUT = false; ell(c, 9.5, -14.3, 4.2, 3.2, '#fff1dc'); c.fillStyle = '#2b1d14'; pth(c, [8.4, -17.2, 12, -17.2, 10.2, -15.2]); c.fill(); blush(c, 4.5, -14, 1.8);
      if (a > 0.25) { ell(c, 10, -12.4, 2.4, 1.8, '#5a1e14'); c.fillStyle = '#fff'; pth(c, [8.3, -13.6, 9.3, -13.6, 8.8, -12.3]); c.fill(); pth(c, [10.7, -13.6, 11.7, -13.6, 11.2, -12.3]); c.fill(); }
      else { c.strokeStyle = '#5a1e14'; c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(7.8, -12.6); c.quadraticCurveTo(10.2, -13.4, 12.6, -12.6); c.stroke(); }
      break;
    }
  }
  Shared.OUT = false; c.restore();
}

// ---------- objects (siege machines) ----------
function drawObject(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0;
  c.save();
  const ang = pose(c, x, y, s, st, 13);
  Shared.OUT = true; Shared.OUTW = 1.3;
  const wood = '#8b5a2b', woodL = '#a8703a';
  switch (u.id) {
    case 'slingpost': {
      ell(c, -5, -1.5, 4, 2.4, '#9a9a9a'); ell(c, 4, -1.5, 4.5, 2.6, '#8a8a8a');
      c.fillStyle = wood; rrp(c, -2, -20, 4, 19, 1); F(c);
      ln(c, 0, -19, -7, -28, '#2b1d14', 4.2); ln(c, 0, -19, 7, -28, '#2b1d14', 4.2); ln(c, 0, -19, -7, -28, wood, 2.6); ln(c, 0, -19, 7, -28, wood, 2.6);
      const pull = a > 0 ? (1 - a) * 6 : 6;
      c.strokeStyle = '#5b3a1a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-7, -28); c.lineTo(0, -28 + pull); c.lineTo(7, -28); c.stroke();
      if (a <= 0.2) circ(c, 0, -27 + pull, 2.8, '#8f8f8f');
      c.fillStyle = '#e4572e'; pth(c, [2, -19, 9, -17, 2, -15]); F(c);
      break;
    }
    case 'ballista': {
      c.fillStyle = wood; rrp(c, -11, -8, 22, 4.5, 1.5); F(c);
      circ(c, -7, -3, 3.4, '#5b3a1a'); circ(c, 7, -3, 3.4, '#5b3a1a'); Shared.OUT = false; circ(c, -7, -3, 1, '#c9a227'); circ(c, 7, -3, 1, '#c9a227'); Shared.OUT = true;
      c.fillStyle = woodL; rrp(c, -1.5, -14, 3, 7, 1); F(c);
      c.save(); c.translate(0, -15); c.rotate(a > 0 || st.aim ? aimOf(ang) : 0); c.translate(a > 0 ? -a * 3 : 0, 0);
      c.fillStyle = wood; rrp(c, -10, -1.8, 20, 3.6, 1); F(c);
      c.strokeStyle = '#2b1d14'; c.lineWidth = 3.6; c.beginPath(); c.arc(4, 0, 11, -1.1, 1.1); c.stroke(); c.strokeStyle = '#6b4423'; c.lineWidth = 2.2; c.stroke();
      ln(c, 8.9, -9.8, -2, 0, '#eee', 0.9); ln(c, 8.9, 9.8, -2, 0, '#eee', 0.9);
      if (a <= 0.3) { ln(c, -4, 0, 14, 0, '#3b2a1a', 2); c.fillStyle = '#c7ced5'; pth(c, [18, 0, 13, -2.6, 13, 2.6]); F(c); }
      c.restore();
      break;
    }
    case 'cauldron': {
      for (let k = 0; k < 3; k++) { const fl = Math.sin(t * 14 + k * 2) * 1.5; Shared.OUT = false; c.fillStyle = k === 1 ? '#ffd166' : '#ff8a1f'; pth(c, [-6 + k * 6 - 3, -2, -6 + k * 6, -9 + fl, -6 + k * 6 + 3, -2]); c.fill(); Shared.OUT = true; }
      ln(c, -9, 0, -6, -6, '#2b1d14', 1.8); ln(c, 9, 0, 6, -6, '#2b1d14', 1.8);
      ell(c, 0, -11, 10.5, 7.5, '#3b3b3b'); Shared.OUT = false; ell(c, -4, -13, 2.5, 3.5, 'rgba(255,255,255,.18)'); Shared.OUT = true;
      ell(c, 0, -17, 10.5, 2.8, '#5a5a5a'); Shared.OUT = false; ell(c, 0, -17, 8.6, 1.9, '#ff8a1f');
      for (let k = 0; k < 3; k++) { const p = (t * 1.5 + k / 3) % 1; circ(c, -4 + k * 4, -18 - p * 6, 1.4 * (1 - p) + 0.4, 'rgba(255,170,60,' + (1 - p) + ')'); }
      if (a > 0.3) circ(c, 3, -24 - (1 - a) * 6, 2.6, '#ff8a1f');
      Shared.OUT = true; ell(c, -11.5, -15, 2, 1.4, '#5a5a5a'); ell(c, 11.5, -15, 2, 1.4, '#5a5a5a');
      break;
    }
    case 'cannon': {
      const rec = a > 0 ? a * 3 : 0;
      c.fillStyle = '#6b4423'; pth(c, [-12, -8, 10, -8, 12, -3, -13, -3]); F(c);
      Shared.OUT = false; for (const sx of [-8, -2, 4]) circ(c, sx, -5.5, 0.8, '#f2c14e'); Shared.OUT = true;
      for (const wx of [-7.5, 6.5]) { circ(c, wx, -2.8, 4.2, '#5b3a1a'); Shared.OUT = false; for (let k = 0; k < 6; k++) { const aa = k * 1.047 + (wx > 0 ? 0.5 : 0); ln(c, wx, -2.8, wx + Math.cos(aa) * 3.4, -2.8 + Math.sin(aa) * 3.4, '#8a6a3b', 0.9); } circ(c, wx, -2.8, 1.2, '#f2c14e'); Shared.OUT = true; }
      c.save(); c.translate(-2, -11); c.rotate(a > 0 || st.aim ? aimOf(ang) * 0.8 - 0.15 : -0.15); c.translate(-rec, 0);
      c.fillStyle = '#c98a3a'; pth(c, [-8, -4.6, 15, -3.2, 15, 3.2, -8, 4.6]); F(c);
      Shared.OUT = false; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-6, -3.6, 18, 1.2); c.fillStyle = '#8a5a1a'; for (const bx of [-4, 4, 11]) c.fillRect(bx, -4.3, 1.6, 8.6); Shared.OUT = true;
      ell(c, 15.5, 0, 1.8, 3.8, '#b07a2a'); Shared.OUT = false; ell(c, 16.2, 0, 1, 2.6, '#2a1d16'); Shared.OUT = true;
      circ(c, -9, 0, 2.8, '#b07a2a');
      if (a > 0.4) { Shared.OUT = false; for (let k = 0; k < 3; k++) { const p = 1 - a + k * 0.15; circ(c, 18 + p * 10, -p * 4 + k * 2 - 2, 2.5 + p * 4, 'rgba(200,200,200,' + Math.max(0, a - 0.3) + ')'); } circ(c, 18, 0, 3 * a, 'rgba(255,200,90,' + a + ')'); Shared.OUT = true; }
      c.restore();
      break;
    }
    case 'catapult': {
      c.fillStyle = wood; rrp(c, -13, -8, 26, 4.5, 1.5); F(c);
      circ(c, -9, -3, 3.6, '#5b3a1a'); circ(c, 9, -3, 3.6, '#5b3a1a');
      c.fillStyle = woodL; pth(c, [-6, -7, 0, -19, 6, -7]); F(c);
      const arm = a > 0 ? -0.9 + (1 - a) * 2.2 : -0.9;
      c.save(); c.translate(0, -17); c.rotate(-arm);
      c.fillStyle = wood; rrp(c, -17, -1.6, 24, 3.2, 1.2); F(c);
      c.fillStyle = '#6b6b6b'; rrp(c, 5, -4, 6, 8, 1); F(c);
      c.fillStyle = '#5b3a1a'; c.beginPath(); c.arc(-17, -2, 4.4, 0, Math.PI); F(c);
      if (a <= 0.3) circ(c, -17, -3.5, 3.4, '#7d7d7d');
      c.restore();
      c.fillStyle = '#e4572e'; pth(c, [0, -19, 0, -27, 6, -24.5]); F(c); ln(c, 0, -19, 0, -27, '#5b3a1a', 1);
      break;
    }
  }
  Shared.OUT = false; c.restore();
}

// ---------- Mythics: four standout designs ----------
function mythAura(c, u, t) {
  const pal = { blaze: ['255,140,60', '#ffb37a'], ranger: ['255,230,140', '#fff0b0'], tiger: ['225,235,255', '#ffffff'], cannon: ['255,200,120', '#ffd98a'], chef: ['255,225,160', '#fff0c8'], ink2: ['120,150,255', '#c8d4ff'], ink3: ['120,150,255', '#c8d4ff'], keeper: ['255,120,90', '#ffd0c0'], tortoise: ['140,220,160', '#c8ffd8'], spirit: ['120,220,255', '#c8f6ff'], colossus: ['255,170,90', '#ffd0a0'], sat: ['120,230,255', '#c8f6ff'], pc: ['200,150,255', '#e6ccff'], dragon: ['255,120,60', '#ffb37a'], rifle: ['255,190,110', '#ffd98a'], crystal: ['150,240,255', '#c8f6ff'], lance: ['255,236,170', '#ffe9a8'], astro: ['150,200,255', '#bfe3ff'], roc: ['120,230,210', '#b9fff0'], clock: ['255,200,90', '#ffd98a'], sundragon: ['255,190,90', '#ffe08a'] }[u.id] || ['255,220,150', '#fff0c0'];
  const leg = u.tier < MYTH; c.save(); c.translate(0, -20); if (leg) c.globalAlpha = 0.55;
  c.rotate(t * 0.6);
  for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); const g = c.createLinearGradient(0, 0, 0, -30); g.addColorStop(0, 'rgba(' + pal[0] + ',.55)'); g.addColorStop(1, 'rgba(' + pal[0] + ',0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-3, 0); c.lineTo(0, -30); c.lineTo(3, 0); c.fill(); }
  c.restore();
  for (let k = 0; k < (leg ? 3 : 5); k++) { const p = (t * 0.5 + k / 5) % 1, ax = Math.sin(k * 2.4 + t) * 16; c.fillStyle = pal[1]; c.globalAlpha = 1 - p; c.save(); c.translate(ax, -4 - p * 40); c.rotate(t * 3 + k); pth(c, [0, -2.6, 0.8, -0.8, 2.6, 0, 0.8, 0.8, 0, 2.6, -0.8, 0.8, -2.6, 0, -0.8, -0.8]); c.fill(); c.restore(); }
  c.globalAlpha = 1;
}
function drawMythic(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0;
  c.save();
  const ang = pose(c, x, y, s, st, 14);
  Shared.OUT = false; mythAura(c, u, t);
  Shared.OUT = true; Shared.OUTW = 1.3;
  switch (u.id) {
    case 'lance': { // Crescent Knight: white and gold Andalusian knight
      const sk = SKIN[1], wave = Math.sin(t * 3) * 2;
      c.fillStyle = '#f7f4ea'; c.beginPath(); c.moveTo(-7, -16); c.lineTo(7, -16); c.quadraticCurveTo(13, -6, 12 + wave, -1); c.lineTo(-12 + wave, -1); c.quadraticCurveTo(-13, -6, -7, -16); F(c);
      Shared.OUT = false; ln(c, -12 + wave, -1.6, 12 + wave, -1.6, '#f2b705', 1.4); Shared.OUT = true;
      ell(c, -4, -1.6, 3.5, 2.3, '#c9a227'); ell(c, 4, -1.6, 3.5, 2.3, '#c9a227');
      c.fillStyle = '#e8edf2'; rrp(c, -8, -16, 16, 14, 5); F(c);
      Shared.OUT = false; c.fillStyle = '#0f8a7a'; c.fillRect(-8, -9, 16, 2.2); c.fillStyle = '#f2b705'; c.beginPath(); c.arc(0, -12.5, 2.6, 0, 7); c.fill(); c.fillStyle = '#e8edf2'; c.beginPath(); c.arc(1, -13, 2.1, 0, 7); c.fill(); Shared.OUT = true;
      ell(c, -8, -14.5, 3.8, 2.8, '#f2b705'); ell(c, 8, -14.5, 3.8, 2.8, '#f2b705');
      circ(c, -9.5, -8, 7, '#0f8a7a'); Shared.OUT = false; circ(c, -9.5, -8, 5.2, '#f7f4ea'); c.fillStyle = '#f2b705'; c.beginPath(); c.arc(-9.5, -8, 3.4, 0, 7); c.fill(); c.fillStyle = '#f7f4ea'; c.beginPath(); c.arc(-8.4, -8.6, 2.8, 0, 7); c.fill(); Shared.OUT = true;
      c.save(); c.translate(0, -27); c.scale(1.6, 1.6); c.translate(0, 28); Shared.OUTW = 0.85;
      circ(c, 0, -28, 7, sk);
      Shared.OUT = false; blush(c, -4.3, -25.8, 1.7); blush(c, 4.3, -25.8, 1.7);
      if (a > 0.25) ell(c, 0, -24.2, 1.5, 1.3, '#5a1e14'); else { c.strokeStyle = '#5a1e14'; c.lineWidth = 0.9; c.beginPath(); c.arc(0, -25.6, 1.8, 0.35, Math.PI - 0.35); c.stroke(); }
      Shared.OUT = true;
      c.fillStyle = '#e8edf2'; c.beginPath(); c.arc(0, -29, 8.2, Math.PI, 0); c.lineTo(8.2, -25); c.lineTo(6, -25); c.lineTo(6, -29.5); c.lineTo(-6, -29.5); c.lineTo(-6, -25); c.lineTo(-8.2, -25); c.closePath(); F(c);
      c.fillStyle = '#f2b705'; c.fillRect(-8.4, -30.5, 16.8, 1.8);
      c.save(); c.translate(0, -40); c.rotate(-0.3); c.fillStyle = '#f2b705'; c.beginPath(); c.arc(0, 0, 5, 0.6, Math.PI * 2 - 0.6); c.arc(2.6, -0.6, 4, Math.PI * 2 - 0.9, 0.9, true); c.closePath(); F(c); c.restore();
      ln(c, 0, -37, 0, -35, '#f2b705', 1.6);
      c.restore(); Shared.OUTW = 1.3;
      c.save(); c.translate(6.5, -9); c.rotate(st.melee && a > 0 ? -0.2 + (1 - a) * 0.4 : -0.25);
      const glow = 0.5 + 0.5 * Math.sin(t * 5);
      Shared.OUT = false; ell(c, 30, 0, 9, 3.5, 'rgba(255,233,160,' + (0.35 + glow * 0.3) + ')'); Shared.OUT = true;
      ln(c, -6, 0, 28, 0, '#2b1d14', 4.4); ln(c, -6, 0, 28, 0, '#f2e6c0', 2.6);
      c.fillStyle = '#fff3c4'; pth(c, [36, 0, 27, -3.6, 27, 3.6]); F(c);
      c.fillStyle = '#0f8a7a'; pth(c, [5, -1, 15, -1, 11, -8]); F(c);
      circ(c, 0, 0, 2.6, SKIN[1]);
      c.restore();
      break;
    }
    case 'astro': { // Star Astronomer: navy and gold robe, astrolabe ring, bow of light
      const sk = SKIN[2];
      c.save(); c.translate(0, -22); c.rotate(t * 0.8); c.strokeStyle = '#f2b705'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, 20, 7, 0.4, 0, 7); c.stroke(); c.rotate(-t * 1.6); c.beginPath(); c.ellipse(0, 0, 18, 6, -0.6, 0, 7); c.stroke();
      for (let k = 0; k < 4; k++) { const aa = t * 2 + k * 1.57; circ(c, Math.cos(aa) * 19, Math.sin(aa) * 6.5, 1.6, '#ffe58a'); }
      c.restore();
      c.fillStyle = '#1d2f6b'; c.beginPath(); c.moveTo(-8, -16); c.lineTo(8, -16); c.lineTo(11, -1); c.lineTo(-11, -1); c.closePath(); F(c);
      Shared.OUT = false; c.fillStyle = '#f2b705'; c.fillRect(-11, -3, 22, 1.6); c.fillRect(-1, -16, 2, 14);
      for (const [sx, sy] of [[-6, -11], [5, -7], [-4, -5], [6, -13]]) { c.save(); c.translate(sx, sy); pth(c, [0, -1.6, 0.5, -0.5, 1.6, 0, 0.5, 0.5, 0, 1.6, -0.5, 0.5, -1.6, 0, -0.5, -0.5]); c.fillStyle = '#ffe58a'; c.fill(); c.restore(); }
      Shared.OUT = true;
      ell(c, -4, -1, 3.2, 2, '#2b1d14'); ell(c, 4, -1, 3.2, 2, '#2b1d14');
      circ(c, -8.5, -9, 2.4, sk);
      c.save(); c.translate(0, -27); c.scale(1.6, 1.6); c.translate(0, 28); Shared.OUTW = 0.85;
      circ(c, -7.1, -28, 2.2, sk); circ(c, 7.1, -28, 2.2, sk); circ(c, 0, -28, 7, sk);
      Shared.OUT = false; blush(c, -4.3, -25.8, 1.7); blush(c, 4.3, -25.8, 1.7);
      c.fillStyle = shade(sk, 0.4); c.beginPath(); c.arc(0, -25.4, 5.4, 0.1, Math.PI - 0.1); c.fill();
      if (a > 0.25) ell(c, 0, -24, 1.4, 1.2, '#5a1e14'); else { c.strokeStyle = '#f3e3c3'; c.lineWidth = 0.9; c.beginPath(); c.arc(0, -25.4, 1.6, 0.35, Math.PI - 0.35); c.stroke(); }
      Shared.OUT = true;
      ell(c, 0, -33, 9.5, 5.2, '#1d2f6b'); ell(c, 0, -36.5, 7.2, 4, '#2a428f');
      Shared.OUT = false; c.fillStyle = '#f2b705'; c.fillRect(-9.3, -32.6, 18.6, 1.2); Shared.OUT = true;
      c.save(); c.translate(0, -35); c.rotate(t); c.fillStyle = '#ffe58a'; pth(c, [0, -3.2, 1, -1, 3.2, 0, 1, 1, 0, 3.2, -1, 1, -3.2, 0, -1, -1]); F(c); c.restore();
      c.restore(); Shared.OUTW = 1.3;
      c.save(); c.translate(6.5, -10); c.rotate(a > 0 ? aimOf(ang) : 0);
      Shared.OUT = false; c.strokeStyle = 'rgba(150,220,255,.45)'; c.lineWidth = 5; c.beginPath(); c.arc(-4, 0, 14, -1.15, 1.15); c.stroke(); Shared.OUT = true;
      c.strokeStyle = '#bfe9ff'; c.lineWidth = 2; c.beginPath(); c.arc(-4, 0, 14, -1.15, 1.15); c.stroke();
      ln(c, 2.4, -12.8, 2.4, 12.8, '#fff', 0.8);
      if (a <= 0.3) { ln(c, 0, 0, 13, 0, '#ffe58a', 1.4); c.save(); c.translate(15, 0); c.rotate(t * 4); c.fillStyle = '#ffe58a'; pth(c, [0, -3, 1, -1, 3, 0, 1, 1, 0, 3, -1, 1, -3, 0, -1, -1]); F(c); c.restore(); }
      circ(c, 0, 0, 2.5, sk);
      c.restore();
      break;
    }
    case 'roc': { // Sky Roc: giant bird of the old tales, teal and gold
      const f = Math.sin(t * 5) * 0.35, hov = -8 + Math.sin(t * 2) * 2;
      Shared.OUT = false; for (let k = 0; k < 6; k++) { const aa = t * 3 + k; circ(c, Math.cos(aa) * 12, -1 + Math.sin(aa) * 2.5, 1.6, 'rgba(214,180,110,.7)'); } Shared.OUT = true;
      c.translate(0, hov);
      for (const side of [-1, 1]) { c.save(); c.translate(-1, -18); c.scale(side, 1); c.rotate(-0.5 + f * side * -1 + (side < 0 ? 0.2 : 0));
        c.fillStyle = side < 0 ? '#0f6b66' : '#16958c'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(14, -16, 30, -10); c.lineTo(24, -6); c.lineTo(27, -3); c.lineTo(20, -1); c.lineTo(22, 2); c.quadraticCurveTo(10, 4, 0, 4); c.closePath(); F(c);
        Shared.OUT = false; c.strokeStyle = '#f2b705'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(2, 0); c.quadraticCurveTo(14, -12, 28, -9); c.stroke(); Shared.OUT = true; c.restore(); }
      for (let k = -1; k <= 1; k++) { c.fillStyle = k ? '#16958c' : '#f2b705'; c.beginPath(); c.moveTo(-2, -10); c.quadraticCurveTo(-12 + k * 3, -2, -16 + k * 4, 6 + Math.abs(k) * -2); c.lineTo(-13 + k * 3, 6); c.quadraticCurveTo(-8, -2, 1, -9); c.closePath(); F(c); }
      ell(c, 0, -15, 8, 10, '#1aa79c'); Shared.OUT = false; ell(c, 2, -12.5, 4.6, 7, '#f6e7c1'); Shared.OUT = true;
      circ(c, 3, -27, 6.5, '#1aa79c');
      for (let k = 0; k < 3; k++) { c.fillStyle = k === 1 ? '#f2b705' : '#ff8a1f'; c.save(); c.translate(0, -32); c.rotate(-0.9 + k * 0.35); ell(c, 0, -6, 1.8, 6, c.fillStyle); c.restore(); }
      Shared.OUT = false; blush(c, 4.5, -25, 1.8); Shared.OUT = true;
      c.fillStyle = '#f2b705'; pth(c, [8.5, -29, 15.5, -26, 8.5, -23]); F(c);
      if (a > 0.25) { Shared.OUT = false; ell(c, 10.5, -26, 1.6, 1, '#5a1e14'); Shared.OUT = true; }
      ln(c, -1, -5.5, -1, -2.5, '#f2b705', 1.6); ln(c, 3, -5.5, 3, -2.5, '#f2b705', 1.6);
      break;
    }
    case 'clock': { // Elephant Clock: al-Jazari inspired mechanical elephant with a clock tower
      const bob = Math.abs(Math.sin(t * 2 + x)) * 0.8; c.translate(0, -bob);
      for (const lx of [-9, -4, 4, 9]) { c.fillStyle = '#7f95ab'; rrp(c, lx - 2.2, -9, 4.4, 9, 1.4); F(c); Shared.OUT = false; c.fillStyle = '#f2b705'; c.fillRect(lx - 2.2, -2.5, 4.4, 1.2); Shared.OUT = true; }
      ell(c, 0, -12, 13, 8, '#8fa7bd');
      c.fillStyle = '#b8323a'; c.beginPath(); c.moveTo(-10, -18); c.lineTo(10, -18); c.lineTo(11, -9); c.quadraticCurveTo(0, -6, -11, -9); c.closePath(); F(c);
      Shared.OUT = false; c.fillStyle = '#f2b705'; c.fillRect(-10.5, -10.5, 21, 1.4); for (let k = 0; k < 5; k++) circ(c, -8 + k * 4, -8.3, 1, '#f2b705'); Shared.OUT = true;
      ell(c, 12.5, -15.5, 5.5, 7, '#7f95ab');
      circ(c, 15, -16, 6.8, '#8fa7bd');
      const tr = a > 0 ? -0.7 + (1 - a) * 0.4 : Math.sin(t * 2) * 0.15;
      c.save(); c.translate(19, -13); c.rotate(tr); c.fillStyle = '#8fa7bd'; c.beginPath(); c.moveTo(0, -2.5); c.quadraticCurveTo(7, 0, 6, 9); c.lineTo(3, 9); c.quadraticCurveTo(3, 2, -1, 2.5); c.closePath(); F(c); c.restore();
      c.fillStyle = '#f7f4ea'; pth(c, [17, -12, 20, -12, 18.5, -7]); F(c);
      Shared.OUT = false; blush(c, 13.5, -13, 1.8); Shared.OUT = true;
      c.fillStyle = '#e8edf2'; rrp(c, -7, -34, 14, 16, 2); F(c);
      Shared.OUT = false; c.fillStyle = '#2b8fd6'; c.fillRect(-7, -22, 14, 1.6); c.fillStyle = '#f2b705'; c.fillRect(-7, -34, 14, 1.6); Shared.OUT = true;
      circ(c, 0, -27, 4.6, '#f7f4ea'); Shared.OUT = false; ln(c, 0, -27, Math.cos(t) * 3.4, -27 + Math.sin(t) * 3.4, '#2b1d14', 1); ln(c, 0, -27, Math.cos(t / 12) * 2.4, -27 + Math.sin(t / 12) * 2.4, '#2b1d14', 1.3); for (let k = 0; k < 12; k++) circ(c, Math.cos(k * 0.52) * 3.8, -27 + Math.sin(k * 0.52) * 3.8, 0.35, '#2b1d14'); Shared.OUT = true;
      c.fillStyle = '#f2b705'; c.beginPath(); c.moveTo(-8, -34); c.quadraticCurveTo(-8, -44, 0, -46); c.quadraticCurveTo(8, -44, 8, -34); c.closePath(); F(c);
      c.save(); c.translate(0, -48); c.rotate(Math.sin(t * 3) * 0.2); ell(c, 0, 0, 3, 2, '#2fd6a6'); c.fillStyle = '#f2b705'; pth(c, [2.6, -0.6, 5, 0, 2.6, 0.8]); F(c); c.restore();
      break;
    }
  }
  Shared.OUT = false; c.restore();
}

function drawUnit(c, u, x, y, s, st) {
  if (hasAi(u.id)) return drawAi(c, u, x, y, s, st);   // the owner's Art Lab picture, when he has chosen one (aiart.js); it wins over the bundled picture
  if (HEROES[u.id]) return Sprites.draw(c, u.id, x, y, s, st) || drawHero(c, u, x, y, s, st);   // bundled picture when it has loaded
  if (u.tier === 4) { c.save(); c.translate(x, y); c.scale(s, s); const o = Shared.OUT; Shared.OUT = false; mythAura(c, u, st.t || 0); Shared.OUT = o; c.restore(); }
  if (Sprites.draw(c, u.id, x, y, s, st)) return;
  SHD = true; Shared.SHG = shadeGrad(c);
  try {
    if (u.id === 'sundragon') return drawSunDragon(c, u, x, y, s, st);
    if (u.id === 'stormdrg') return drawStormDragon(c, u, x, y, s, st);
    if (u.id === 'tridragon') return drawTriDragon(c, u, x, y, s, st);
    if (u.id === 'jewel') return drawCrystalDragon(c, u, x, y, s, st);
    if (u.id === 'spirit' || u.id === 'colossus' || u.id === 'tortoise') return drawMyth2(c, u, x, y, s, st);
    if (u.grow || u.summon) return drawInk(c, u, x, y, s, st);
    if (u.fam === 'tech' || u.id === 'sat') return drawTech(c, u, x, y, s, st);
    if (u.id === 'tiger' || u.id === 'camel') return drawBeast2(c, u, x, y, s, st);
    if (u.fam === 'elem') return drawCreature(c, u, x, y, s, st);
    if (u.tier === MYTH) return drawMythic(c, u, x, y, s, st);
    if (u.fam === 'beast') return drawAnimal(c, u, x, y, s, st);
    return drawObject(c, u, x, y, s, st);
  } finally { SHD = false; Shared.SHG = null; }
}
// HOW BIG A PICTURE STANDS ON ITS TILE. The owner's rule (aiart.js, 11 Dec): every non-Mythic is much smaller than any
// Mythic. So the families stand at a little over half a tile and grow a little with each rarity, a Mythic fills most of
// its tile, and a Limit Break form is the most impressive at about one tile. Every tile keeps space around its figure.
// (Effects may leave the tile; the figure does not.)
const FILL = [0.56, 0.58, 0.61, 0.65, 0.69, 0.88];   // share of the tile's height, Common .. Mythic
const FILL_LB = 1.0, FILL_TF = 0.93;
const FILL_ID = { breaker: 1.0, colossus: 0.96 };       // the two heaviest: a hammer bigger than its owner, and the widest body of all
const STACK = [1, 1, 0.8, 0.72];                     // two or three on one tile stand smaller
const STACK_POS = [null, [[0, 0]], [[-12, 1], [12, 1]], [[0, -9], [-14, 4], [14, 4]]];
function unitFill(u, st) {
  if (u.summon) return 0.84;                                       // the Inkling: half a fighter (see SIZE in sprites.js)
  if (u.grow) return [0, 0.84, 0.82, 0.9][u.grow];                 // living ink grows: drop, brute, titan
  if (u.gl) return [0.52, 0.62, 0.72, 0.79, 0.84][CD_STAGE((st && st.lv) || 1)];   // the Crystal Dragon grows with its power
  if (u.id === 'tridragon') return FILL_LB;                          // three dragons in one: as large as a Limit Break form
  if (FILL_ID[u.id]) return FILL_ID[u.id];
  return /_tf$/.test(u.id) ? FILL_TF : FILL[u.tier] || 0.76;
}
/** The Crystal Dragon has its own picture at Lv 3, 6, 9 and 10 (jewel_<lv>); below Lv 3, or while one is missing, its first one. */
const CD_KEYS = ['jewel', 'jewel_3', 'jewel_6', 'jewel_9', 'jewel_10'];
function crystalKey(u, st) {
  if (!u.gl) return u;
  const k = CD_KEYS[CD_STAGE((st && st.lv) || 1)];
  return k !== u.id && Sprites.has(k) ? { ...u, id: k } : u;
}
/** the scale a picture of `u` is drawn at when n of it share a tile; 0 when it has no picture. st: { lb, tf, lv } */
export function groupScale(u, n, st) {
  if (u.lbOf) { st = { ...st, lb: 1 }; u = UNITS[UIDX(u.lbOf)]; }
  if (st && st.lb && Sprites.has(u.id + '_lb')) return Sprites.fitScale(u.id + '_lb', FILL_LB, CW, CH);
  if (st && st.tf && Sprites.has(u.id + '_tf')) u = { ...u, id: u.id + '_tf' };
  u = crystalKey(u, st);
  return Sprites.has(u.id) ? Sprites.fitScale(u.id, unitFill(u, st), CW, CH) * (STACK[n] || 1) : 0;
}
/** The Armory's Limit Break preview: the form's picture standing on the ring at (x, y + 40), a little larger than on the
    board; the drawn form when there is no picture. Same arguments as drawLBForm. */
export function drawLBPreview(c, u, x, y, st) {
  const key = u.id + '_lb';
  if (Sprites.has(key) && Sprites.draw(c, key, x, y + 40, Sprites.fitScale(key, 1.7, CW, CH), { ...st, lb: 1 })) return true;
  return drawLBForm(c, u, x, y, st);
}
// The Crystal Dragon's levels, visible: Lv 1 small; Lv 3 bigger; Lv 6 a cold blue glow; Lv 9 crystal shards orbit it;
// Lv 10 blue flames burn round its feet. The size step comes from unitFill; this adds the rest (behind, then in front).
function crystalStage(c, u, x, y, s, stg, t, back) {
  const h = Sprites.dim(u.id, s) * Sprites.box(u.id)[0], w = h * 0.55;
  c.save();
  if (back && stg >= 1) {   // a crystal ring on the ground from Lv 3, wider each level
    c.strokeStyle = 'rgba(150,225,255,' + (0.35 + stg * 0.12) + ')'; c.lineWidth = Math.max(1, h * 0.03); c.beginPath(); c.ellipse(x, y - h * 0.02, w * (0.7 + stg * 0.08), h * 0.09, 0, 0, 7); c.stroke();
  }
  if (back && stg >= 4) {   // Lv 10: blue flames behind and round the feet
    for (let i = 0; i < 7; i++) {
      const fx = x + (i - 3) * w * 0.26, fl = h * (0.26 + 0.12 * Math.sin(t * 7 + i * 1.7)) * (1 - Math.abs(i - 3) * 0.12), g = c.createLinearGradient(fx, y, fx, y - fl);
      g.addColorStop(0, 'rgba(70,150,255,.9)'); g.addColorStop(0.55, 'rgba(120,215,255,.65)'); g.addColorStop(1, 'rgba(200,245,255,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(fx - w * 0.13, y); c.quadraticCurveTo(fx - w * 0.1, y - fl * 0.6, fx, y - fl); c.quadraticCurveTo(fx + w * 0.1, y - fl * 0.6, fx + w * 0.13, y); c.closePath(); c.fill();
    }
  }
  if (!back && stg >= 3) {   // Lv 9 and 10: small crystal shards circling it
    for (let i = 0; i < 4; i++) {
      const a = t * 1.6 + i * Math.PI / 2, px = x + Math.cos(a) * w * 0.85, py = y - h * 0.55 + Math.sin(a) * h * 0.12, r = h * 0.05;
      c.fillStyle = 'rgba(190,240,255,.95)'; c.strokeStyle = 'rgba(40,110,170,.9)'; c.lineWidth = Math.max(0.6, r * 0.25);
      c.beginPath(); c.moveTo(px, py - r * 1.5); c.lineTo(px + r, py); c.lineTo(px, py + r * 1.5); c.lineTo(px - r, py); c.closePath(); c.fill(); c.stroke();
    }
  }
  c.restore();
}
// group of 1-3 figures on a tile
function drawGroup(c, u, n, cx, cy, st) {
  if (u.lbOf) { st = { ...st, lb: 1 }; u = UNITS[UIDX(u.lbOf)]; }   // a Limit Break unit is drawn as its base Mythic's form
  if (st.lb && Sprites.draw(c, u.id + '_lb', cx, cy + 22, Sprites.fitScale(u.id + '_lb', FILL_LB, CW, CH), st)) return;   // Limit Break picture
  if (st.lb && hasLB(u.id)) return drawLBForm(c, u, cx, cy, st);   // Limit Break: its new form
  if (st.tf && typeof HEROES !== 'undefined' && HEROES[u.id + '_tf']) u = { ...u, id: u.id + '_tf' };
  if (!st.lb) u = crystalKey(u, st);
  const myth = u.tier === MYTH;
  const spr = Sprites.has(u.id);
  if (spr) {   // a picture: sized to its tile
    const s = Sprites.fitScale(u.id, unitFill(u, st), CW, CH) * (STACK[n] || 1);
    const stg = u.gl ? CD_STAGE(st.lv || 1) : -1;
    if (stg >= 0) crystalStage(c, u, cx, cy + 22, s, stg, st.t || 0, true);
    if (stg >= 2) { c.save(); c.shadowColor = 'rgba(110,205,255,.95)'; c.shadowBlur = [0, 0, 6, 10, 14][stg] * Math.abs(c.getTransform().a); }
    (STACK_POS[n] || STACK_POS[1]).forEach(([dx, dy], k) => drawUnit(c, u, cx + dx, cy + 22 + dy, s, { ...st, nocen: n > 1, t: (st.t || 0) + k * 0.7, a: Math.max(0, (st.a || 0) - k * 0.08) }));   // 2-3 on a tile keep their own spacing
    if (stg >= 2) c.restore();
    if (stg >= 0) crystalStage(c, u, cx, cy + 22, s, stg, st.t || 0, false);
    return;
  }
  const pos = n === 1 ? [[0, 0]] : n === 2 ? [[-14, 1], [14, 1]] : [[0, -6], [-15, 4], [15, 4]];
  const big = (u.summon ? 0.9 : u.grow ? [0, 1.1, 1.38, 1.7][u.grow] : myth ? (n === 1 ? 1.55 : 1.05) : 1 + u.tier * 0.03 + (u.id === 'tiger' || u.id === 'rifle' || u.id === 'pc' ? 0.06 : 0)) * (u.gl ? [0.72, 0.9, 1.08, 1.24, 1.26][CD_STAGE(st.lv || 1)] : 1);
  const sc = (n === 1 ? 1.12 : n === 2 ? 0.92 : 0.84) * big * (u.fam === 'beast' && u.id !== 'tiger' ? 0.95 : 1);
  pos.forEach(([dx, dy], k) => drawUnit(c, u, cx + dx, cy + 22 + dy, sc, { ...st, t: (st.t || 0) + k * 0.7, a: Math.max(0, (st.a || 0) - k * 0.08) }));
}
// ---------- fruit & vegetable enemies (mouths, teeth, ears, helmets, armor; no eyes) ----------
function mouth(c, x, y, w, kind) {
  const o = Shared.OUT; Shared.OUT = false;
  if (kind === 'smile') { c.strokeStyle = '#4a1a10'; c.lineWidth = Math.max(1, w * 0.28); c.lineCap = 'round'; c.beginPath(); c.arc(x, y - w * 0.35, w * 0.55, 0.5, Math.PI - 0.5); c.stroke(); }
  else if (kind === 'o') { ell(c, x, y, w * 0.32, w * 0.4, '#4a1a10'); ell(c, x, y + w * 0.14, w * 0.2, w * 0.14, '#ff7b8a'); }
  // not every raider grins: a flat line (unimpressed), a frown (grumpy), clenched teeth (angry), a lopsided smirk (smug)
  else if (kind === 'flat' || kind === 'frown' || kind === 'smirk') {
    c.strokeStyle = '#4a1a10'; c.lineWidth = Math.max(1, w * 0.28); c.lineCap = 'round'; c.beginPath();
    if (kind === 'flat') { c.moveTo(x - w * 0.5, y); c.lineTo(x + w * 0.5, y); }
    else if (kind === 'frown') c.arc(x, y + w * 0.6, w * 0.6, Math.PI + 0.55, Math.PI * 2 - 0.55);
    else { c.moveTo(x - w * 0.5, y + w * 0.05); c.quadraticCurveTo(x + w * 0.15, y + w * 0.4, x + w * 0.62, y - w * 0.32); }
    c.stroke();
  } else if (kind === 'grit') {
    c.fillStyle = '#4a1a10'; rrp(c, x - w * 0.66, y - w * 0.32, w * 1.32, w * 0.66, w * 0.2); c.fill();
    c.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { rrp(c, x - w * 0.56 + k * w * 0.29, y - w * 0.22, w * 0.25, w * 0.46, w * 0.06); c.fill(); }
    c.fillStyle = '#4a1a10'; c.fillRect(x - w * 0.58, y - w * 0.03, w * 1.16, Math.max(0.6, w * 0.07));
  }
  else if (kind === 'teeth') {
    c.fillStyle = '#4a1a10'; c.beginPath(); c.arc(x, y - w * 0.25, w * 0.62, 0.12, Math.PI - 0.12); c.closePath(); c.fill();
    ell(c, x, y + w * 0.12, w * 0.3, w * 0.13, '#ff7b8a');
    c.fillStyle = '#fff'; pth(c, [x - w * 0.46, y - w * 0.18, x - w * 0.2, y - w * 0.18, x - w * 0.33, y + w * 0.14]); c.fill(); pth(c, [x + w * 0.2, y - w * 0.18, x + w * 0.46, y - w * 0.18, x + w * 0.33, y + w * 0.14]); c.fill();
  } else {
    c.fillStyle = '#4a1a10'; c.beginPath(); c.moveTo(x - w, y - w * 0.3); c.quadraticCurveTo(x, y - w * 0.45, x + w, y - w * 0.3); c.quadraticCurveTo(x + w * 0.85, y + w * 0.8, x, y + w * 0.8); c.quadraticCurveTo(x - w * 0.85, y + w * 0.8, x - w, y - w * 0.3); c.fill();
    ell(c, x, y + w * 0.48, w * 0.45, w * 0.22, '#ff7b8a');
    c.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { const tx = x - w * 0.7 + k * w * 0.36; rrp(c, tx, y - w * 0.36, w * 0.3, w * 0.3, w * 0.08); c.fill(); }
  }
  Shared.OUT = o;
}
function cheeks(c, r, yo) { const o = Shared.OUT; Shared.OUT = false; ell(c, -r * 0.52, r * (yo || 0.12), r * 0.2, r * 0.12, 'rgba(255,105,130,.6)'); ell(c, r * 0.52, r * (yo || 0.12), r * 0.2, r * 0.12, 'rgba(255,105,130,.6)'); Shared.OUT = o; }
function shine(c, r) { const o = Shared.OUT; Shared.OUT = false; ell(c, -r * 0.4, -r * 0.45, r * 0.22, r * 0.13, 'rgba(255,255,255,.55)', -0.5); Shared.OUT = o; }
function helmet(c, r, col) { c.fillStyle = col || '#9aa3ab'; c.beginPath(); c.arc(0, -r * 0.55, r * 0.75, Math.PI, 0); F(c); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-r * 0.5, -r * 1.05, r * 0.3, r * 0.15); c.fillStyle = shade(col || '#9aa3ab', 0.75); c.fillRect(-r * 0.8, -r * 0.6, r * 1.6, r * 0.16); }
function armorPlate(c, r) { c.fillStyle = '#aeb7bf'; pth(c, [-r * 0.55, r * 0.15, r * 0.55, r * 0.15, r * 0.45, r * 0.75, 0, r * 0.9, -r * 0.45, r * 0.75]); F(c); circ(c, -r * 0.3, r * 0.4, r * 0.07, '#6b737a'); circ(c, r * 0.3, r * 0.4, r * 0.07, '#6b737a'); }
function earPair(c, r, col) { ell(c, -r * 0.95, -r * 0.25, r * 0.28, r * 0.38, col); ell(c, r * 0.95, -r * 0.25, r * 0.28, r * 0.38, col); }
function fruit(c, kind, v, r, boss, t) {
  const leaf = '#3f9b3a';
  if (kind === 0 && v === 0) { // tomato
    circ(c, 0, 0, r, '#e8402f'); circ(c, -r * 0.35, -r * 0.35, r * 0.3, '#f37a66');
    c.fillStyle = leaf; for (let k = 0; k < 5; k++) { c.save(); c.translate(0, -r * 0.9); c.rotate(k * 1.256); ell(c, 0, -r * 0.25, r * 0.16, r * 0.35, leaf); c.restore(); }
    shine(c, r); cheeks(c, r, 0.2); mouth(c, 0, r * 0.35, r * 0.45, boss ? 'big' : 'smile');
  } else if (kind === 0) { // blueberry
    circ(c, 0, 0, r * 0.9, '#4a62c9'); circ(c, -r * 0.3, -r * 0.3, r * 0.25, '#7c90e0');
    c.fillStyle = '#2c3d8a'; pth(c, [-r * 0.3, -r * 0.8, -r * 0.15, -r * 1.05, 0, -r * 0.8, r * 0.15, -r * 1.05, r * 0.3, -r * 0.8]); F(c);
    shine(c, r); cheeks(c, r * 0.9, 0.2); mouth(c, 0, r * 0.3, r * 0.45, 'o');
  } else if (kind === 1 && v === 0) { // carrot soldier
    c.fillStyle = '#f08a24'; c.beginPath(); c.moveTo(-r * 0.75, -r * 0.6); c.quadraticCurveTo(0, -r * 0.9, r * 0.75, -r * 0.6); c.lineTo(0, r * 1.3); c.closePath(); F(c);
    for (let k = 0; k < 3; k++) ln(c, -r * 0.4 + k * 0.1 * r, -r * 0.1 + k * r * 0.35, -r * 0.1 + k * 0.1 * r, -r * 0.05 + k * r * 0.35, '#c96a12', 1);
    ell(c, -r * 0.3, -r * 1.25, r * 0.15, r * 0.4, leaf, -0.4); ell(c, r * 0.3, -r * 1.25, r * 0.15, r * 0.4, leaf, 0.4);
    helmet(c, r * 0.95); cheeks(c, r * 0.8, -0.05); mouth(c, 0, r * 0.05, r * 0.38, 'grit');
  } else if (kind === 1) { // eggplant brawler
    ell(c, 0, r * 0.1, r * 0.8, r * 1.05, '#6b3a8f'); ell(c, -r * 0.3, -r * 0.2, r * 0.2, r * 0.4, '#8f5bb5');
    earPair(c, r * 0.85, '#55306f');
    c.fillStyle = leaf; pth(c, [-r * 0.7, -r * 0.65, r * 0.7, -r * 0.65, r * 0.4, -r * 1.0, 0, -r * 0.85, -r * 0.4, -r * 1.0]); F(c);
    shine(c, r); cheeks(c, r * 0.85, 0.2); mouth(c, 0, r * 0.25, r * 0.42, 'flat');
  } else if (kind === 2 && v === 0) { // pumpkin brute
    ell(c, -r * 0.45, 0, r * 0.6, r * 0.85, '#e07b1d'); ell(c, r * 0.45, 0, r * 0.6, r * 0.85, '#e07b1d'); ell(c, 0, 0, r * 0.6, r * 0.9, '#f0912f');
    earPair(c, r * 1.05, '#c4651a');
    c.fillStyle = '#5b3a1a'; c.fillRect(-r * 0.1, -r * 1.15, r * 0.2, r * 0.35);
    shine(c, r); cheeks(c, r, -0.15); armorPlate(c, r * 0.9); mouth(c, 0, -0.02 * r, r * 0.42, 'frown');
  } else if (kind === 2) { // potato tank
    ell(c, 0, 0, r * 1.0, r * 0.85, '#b9874f'); for (const [a, b] of [[-0.5, -0.4], [0.4, 0.3], [0.6, -0.3]]) circ(c, a * r, b * r, r * 0.08, '#8e6334');
    earPair(c, r * 0.9, '#9c6f3c');
    helmet(c, r * 0.95, '#7d868e'); cheeks(c, r, -0.1); armorPlate(c, r * 0.85); mouth(c, 0, -r * 0.05, r * 0.42, 'teeth');
  } else if (kind === 3 && v === 0) { // pineapple knight
    ell(c, 0, r * 0.1, r * 0.8, r * 1.0, '#e8b923');
    c.save(); c.beginPath(); c.ellipse(0, r * 0.1, r * 0.78, r * 0.98, 0, 0, 7); c.clip(); c.strokeStyle = 'rgba(184,134,11,.55)'; c.lineWidth = 0.9; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * r * 0.35 - r * 0.4, -r * 0.7); c.lineTo(k * r * 0.35 + r * 0.4, r * 0.9); c.stroke(); c.beginPath(); c.moveTo(k * r * 0.35 + r * 0.4, -r * 0.7); c.lineTo(k * r * 0.35 - r * 0.4, r * 0.9); c.stroke(); } c.restore();
    c.fillStyle = leaf; for (let k = -2; k <= 2; k++) { pth(c, [k * r * 0.18 - r * 0.12, -r * 0.8, k * r * 0.3, -r * 1.55, k * r * 0.18 + r * 0.12, -r * 0.8]); F(c); }
    ell(c, 0, -r * 0.72, r * 0.85, r * 0.16, '#8c959d');
    cheeks(c, r * 0.9, 0.05); mouth(c, 0, r * 0.25, r * 0.48, 'big');
  } else { // watermelon titan
    circ(c, 0, 0, r * 1.05, '#2f8f3a'); c.strokeStyle = '#1f6b28'; c.lineWidth = r * 0.14; for (let k = -1; k <= 1; k++) { c.beginPath(); c.ellipse(k * r * 0.45, 0, r * 0.18, r * 0.95, 0, 0, 7); c.stroke(); }
    ell(c, -r * 1.05, -r * 0.35, r * 0.4, r * 0.28, '#9aa3ab'); ell(c, r * 1.05, -r * 0.35, r * 0.4, r * 0.28, '#9aa3ab');
    helmet(c, r * 1.05, '#8c959d');
    shine(c, r); cheeks(c, r, 0.1); mouth(c, 0, r * 0.2, r * 0.5, 'smirk');
  }
  if (boss) { // boss crown-helm and spiked armor collar
    c.fillStyle = '#f2b705'; pth(c, [-r * 0.55, -r * 1.05, -r * 0.35, -r * 1.45, -r * 0.12, -r * 1.12, 0, -r * 1.55, r * 0.12, -r * 1.12, r * 0.35, -r * 1.45, r * 0.55, -r * 1.05]); F(c);
    c.fillStyle = '#6b737a'; for (let k = -3; k <= 3; k++) { pth(c, [k * r * 0.25 - r * 0.1, r * 0.95, k * r * 0.25 + r * 0.1, r * 0.95, k * r * 0.25, r * 1.25]); F(c); }
  }
}
// splitter raider: a glowing crack down the middle and a little x2 badge
function splitMark(c, r, t, e) {
  const q = 0.55 + 0.45 * Math.sin(t * 6 + (e.id || 0));
  c.lineJoin = 'round'; c.lineCap = 'round';
  const crack = () => { c.beginPath(); c.moveTo(r * 0.05, -r * 1.02); c.lineTo(-r * 0.16, -r * 0.55); c.lineTo(r * 0.14, -r * 0.18); c.lineTo(-r * 0.12, r * 0.22); c.lineTo(r * 0.06, r * 0.62); };
  crack(); c.strokeStyle = 'rgba(40,20,30,.8)'; c.lineWidth = 3; c.stroke();
  crack(); c.strokeStyle = 'rgba(255,236,150,' + q + ')'; c.lineWidth = 1.4; c.stroke();
  const bx = -r * 0.95, by = -r * 0.8; c.fillStyle = '#7a3fb0'; c.beginPath(); c.arc(bx, by, 4.6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 0.9; c.stroke();
  c.fillStyle = '#fff'; c.font = '900 5.6px Rubik,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×2', bx, by + 0.3); c.textBaseline = 'alphabetic';
}
// lightning path between the points of a chain effect; re-rolled a few times so it flickers
function zigzag(f) {
  const step = Math.floor(f.t * 14);
  if (f._zz && f._zs === step) return f._zz;
  const out = [f.pts[0]];
  for (let i = 1; i < f.pts.length; i++) { const [ax, ay] = f.pts[i - 1], [bx, by] = f.pts[i], n = 4; for (let j = 1; j < n; j++) out.push([ax + (bx - ax) * j / n + (Math.random() - 0.5) * 12, ay + (by - ay) * j / n + (Math.random() - 0.5) * 12]); out.push([bx, by]); }
  f._zz = out; f._zs = step; return out;
}
// Raider classes use distinct fruit, vegetable and stone colours; shield colours still indicate damage type.
const CLS_HEX = { f: '#ff6f8a', v: '#5cc85a', r: '#b8b0a2' };
const SH_HEX = { p: '#ff9a3a', s: '#5aa8ff' };   // a shield's colour is the type it blocks
function speedKind(e) {   // fast or bulky compared with the other raiders on the road right now
  const G = Shared.G; if (!G) return '';
  if (speedKind.g !== G.enemies.length) { speedKind.g = G.enemies.length; const sp = G.enemies.filter(q => !q.boss && q.cls !== 'r').map(q => q.spd).sort((p, q) => p - q); speedKind.m = sp.length >= 4 ? sp[sp.length >> 1] : 0; }
  if (!speedKind.m) return ''; const q = e.spd / speedKind.m; return e.cls === 'r' || q < 0.85 ? 'bulk' : q > 1.12 ? 'fast' : '';
}
function clsIcon(c, x, y, cls) {   // a pink drop for a fruit, a green leaf for a vegetable, a grey pebble for a stone
  c.save(); c.translate(x, y); c.lineWidth = 0.8; c.fillStyle = CLS_HEX[cls] || CLS_HEX.f; c.strokeStyle = 'rgba(20,12,16,.9)'; c.beginPath();
  if (cls === 'v') { c.moveTo(-2.4, 2.4); c.bezierCurveTo(-2.4, -1, 0, -2.6, 2.6, -2.6); c.bezierCurveTo(2.6, 0, 1.2, 2.4, -2.4, 2.4); }
  else if (cls === 'r') c.ellipse(0, 0.3, 2.6, 2.1, 0, 0, 7);
  else { c.moveTo(0, -2.8); c.bezierCurveTo(2.4, -0.4, 2.6, 2.6, 0, 2.6); c.bezierCurveTo(-2.6, 2.6, -2.4, -0.4, 0, -2.8); }
  c.closePath(); c.fill(); c.stroke(); c.restore();
}
function speedMark(c, x, y, sk) {   // ">>" for fast, a small anvil for bulky
  c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round';
  if (sk === 'fast') { c.strokeStyle = '#fff'; c.lineWidth = 1.2; for (const ox of [0, 3]) { c.beginPath(); c.moveTo(ox, -2); c.lineTo(ox + 2.2, 0); c.lineTo(ox, 2); c.stroke(); } }
  else { c.fillStyle = '#4b4f57'; c.strokeStyle = '#111'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(0, -2.4); c.lineTo(6.6, -2.4); c.lineTo(5.2, -0.6); c.lineTo(4.2, -0.6); c.lineTo(5, 2.4); c.lineTo(1.6, 2.4); c.lineTo(2.4, -0.6); c.lineTo(1.4, -0.6); c.closePath(); c.fill(); c.stroke(); }
  c.restore();
}
function drawEnemy(c, e, t) {
  if (e.sh) { const r0 = (e.boss ? 20 : 11) * 1.25, q = 0.5 + 0.5 * Math.sin(t * 5 + e.id); c.save(); c.globalAlpha = 0.35 + 0.15 * q; c.fillStyle = SH_HEX[e.sh]; c.strokeStyle = SH_HEX[e.sh]; c.lineWidth = 1.6; const [bx, by] = pathPos(e.d); c.beginPath(); c.arc(bx, by - r0 * 0.5, r0, 0, 7); c.fill(); c.globalAlpha = 0.9; c.stroke(); c.restore(); }   // shield bubble
  let [x, y] = pathPos(drawD(e)); const stone = e.kind === 4, slow = e.slowT > 0, stun = e.stunT > 0;
  const r = (e.boss ? 18 : stone ? 11.5 : [8.5, 9.5, 11, 12][e.kind]) * (1 + Shared.FTH * 0.05) * (e.mini ? 0.66 : e.split ? 1.1 : 1);
  // an illustrated boss (boss.js): taller than the road is wide, so it has its own walk, ring, bar and place
  const bk = bossKey(e), bw = bk ? bossWalk(e, t, drawD(e), slow, stun) : null, bg = bk ? bossGeo(bk, r) : null;
  if (bk) { [x, y] = bossAt(bk, x, y, r); bossSeen(e, bk); }
  const hop = bw ? bw.hop : stun ? 0 : Math.abs(Math.sin(t * (stone ? 4.5 : 9) * (slow ? 0.45 : 1) + e.d * 0.07)) * (e.boss ? 2 : stone ? 1.2 : 2.5) * (slow ? 0.5 : 1);
  const jx = stun ? Math.sin(t * 55 + (e.id || 0)) * 0.9 : 0, jr = stun ? Math.sin(t * 7 + (e.id || 0)) * (bk ? 0.05 : 0.13) : 0, glow = e.hitT > 0 ? Math.min(0.75, e.hitT * 4) : 0;
  c.save(); c.translate(x, y);
  if (Shared.DOOM) { const q = 0.5 + 0.5 * Math.sin(t * 4 + e.d * 0.1); ell(c, 0, r * 0.95, r * 1.25, r * 0.45, 'rgba(255,60,30,' + (0.18 + 0.14 * q) + ')'); }
  ell(c, 0, r * 0.95, bg ? bg.hw * 0.82 : r * 0.9, bg ? bg.hw * 0.24 : r * 0.3, 'rgba(60,40,15,.3)');
  if (bk) bossRing(c, bk, r, t);
  if (slow) ell(c, 0, r * 0.98, bg ? bg.hw * 1.05 : r * 1.2, bg ? bg.hw * 0.34 : r * 0.4, 'rgba(170,225,255,.6)');
  c.translate(0, -hop);
  if (stun) { c.translate(jx, 0); c.rotate(jr); }
  if (bk) drawBoss(c, bk, r, bw, glow);
  else {
    const fk = !e.boss ? Sprites.foeKey(e, Shared.FTH) : '';
    if (fk) {
      const rock = stun ? 0 : Math.sin(t * (stone ? 4.5 : 9) * (slow ? 0.45 : 1) + e.d * 0.07) * 0.06;
      c.save();
      if (rock) c.rotate(rock);
      c.scale(Sprites.foeFace(e, x), 1);
      Sprites.drawFoe(c, fk, r, glow);
      c.restore();
    } else {
      const foot = stone ? shade(STONE_COL[Shared.FTH] || STONE_COL[0], 0.55) : '#4a3520';
      ell(c, -r * 0.4, r * 0.95, r * 0.28, r * 0.18, foot); ell(c, r * 0.4, r * 0.95, r * 0.28, r * 0.18, foot);
      Shared.OUT = true; Shared.OUTW = e.boss ? 1.6 : 1.2;
      if (stone) drawStone(c, e.v, r, e.boss, t, Shared.FTH); else if (Shared.FTH > 0) drawFoe(c, e.kind, e.v, r, e.boss, t, Shared.FTH); else fruit(c, e.kind, e.v, r, e.boss, t);
      Shared.OUT = false;
      if (e.hitT > 0) { c.globalAlpha = e.hitT * 4; circ(c, 0, 0, r * 1.05, '#fff'); c.globalAlpha = 1; }
    }
  }
  if (bk) { c.save(); c.translate(0, bg.feet - bg.h * 0.5); c.scale(bg.h * 0.4 / r, bg.h * 0.4 / r); }   // status marks sit on its body, at its size
  if (e.split) splitMark(c, r, t, e);
  else if (e.mini) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1; c.beginPath(); c.moveTo(r * 0.15, -r * 0.95); c.lineTo(-r * 0.1, -r * 0.45); c.lineTo(r * 0.12, -r * 0.1); c.stroke(); }
  if (slow) slowOverlay(c, r, t, e);
  if (stun) stunOverlay(c, r, t, e);
  if (e.brkT > 0) { ln(c, -r * 0.5, -r * 0.2, r * 0.1, r * 0.3, '#3b2a1a', 1.2); ln(c, r * 0.1, r * 0.3, r * 0.4, -r * 0.1, '#3b2a1a', 1.2); }
  if (bk) c.restore();
  c.restore();
  if (bk) { bossAbove(bk, x + jx, y - hop, r, bw, glow, jr); bossBar(c, e, bk, x, y - hop, r, fmtHp(e.hp) + ' / ' + fmtHp(e.max)); }
  if (e.boss && !bk) { c.strokeStyle = '#e4572e'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y - 2, r + 8 + Math.sin(t * 6) * 1.5, 0, 7); c.stroke(); }
  if (e.boss && !bk) { const w = 58, top = y - r - 34; c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2 - 2, top - 2, w + 4, 9, 4) : c.rect(x - w / 2 - 2, top - 2, w + 4, 9); c.fill(); c.fillStyle = CLS_HEX[e.cls] || '#e4572e'; c.fillRect(x - w / 2, top, w * Math.max(0, e.hp / e.max), 5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - w / 2, top, w * Math.max(0, e.hp / e.max), 1.6);
    const txt = fmtHp(e.hp) + ' / ' + fmtHp(e.max); c.font = '800 9.5px Rubik,sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#1d1216'; c.strokeText(txt, x, top - 4); c.fillStyle = '#fff'; c.fillText(txt, x, top - 4); }
  { const sx = bk ? x + bg.hw * 0.8 : x + r * 0.85, sy = bk ? Math.max(14, y + bg.feet - bg.h * 0.7) : y - r * 0.75, ss = bk ? 2 : e.boss ? 1.6 : 1;
    if (e.cls === 'r') stoneShield(c, sx, sy, ss); else if (e.cls) defShield(c, sx, sy, e.cls, ss); }
  if (!e.boss) {   // always shown: colour + icon = fruit or vegetable, length = health, mark = fast or bulky
    const sk = speedKind(e), th = sk === 'bulk' ? 5 : sk === 'fast' ? 3 : 4, w = 18, top = y - r - 12;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x - w / 2, top, w, th); c.fillStyle = CLS_HEX[e.cls] || CLS_HEX.f; c.fillRect(x - w / 2, top, w * Math.max(0, e.hp / e.max), th);
    clsIcon(c, x - w / 2 - 4, top + th / 2, e.cls); if (sk) speedMark(c, x + w / 2 + 2, top + th / 2, sk);
    if (e.sh) { c.fillStyle = SH_HEX[e.sh]; c.fillRect(x - w / 2, top - 3.4, w * e.shN / e.shM, 2.4); }   // shield bar: shrinks with every hit
  }
  if (e.burnT > 0) for (let k = 0; k < 2; k++) { const q = (t * 2 + k * 0.5) % 1; c.fillStyle = 'rgba(255,' + (120 + q * 80) + ',40,' + (1 - q) + ')'; c.beginPath(); c.arc(x + (k ? 3 : -3), y - r * 0.6 - q * 8, 2 * (1 - q) + 0.6, 0, 7); c.fill(); }
}

// ---------- illustrated ground helper & map-specific atmospheres (all 8 maps) ----------
function drawEnvImage(c, im, w, h) {
  const sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height;
  if (!sw || !sh) return;
  const sc = Math.max(w / sw, h / sh), dw = sw * sc, dh = sh * sc;
  c.save();
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
  c.restore();
}
// In Classic mode, blend an optional illustrated ground onto the cached board canvas without hiding the road or tiles.
Sprites.onEnv(() => { Shared.boardCv = null; });
function applyClassicEnvGround() {
  const bcv = Shared.boardCv, th = Shared.THEME | 0;
  if (!bcv || bcv._envApplied === th) return;
  const im = Sprites.envGround(th);
  if (!im) return;
  bcv._envApplied = th;
  const c = bcv.getContext('2d');
  if (!c) return;
  const sc = bcv.width / W;
  c.save();
  c.setTransform(sc, 0, 0, sc, 0, 0);
  // Subtle illustrated texture inside each fort field (behind units, keeping tile marks legible)
  for (let fi = 0; fi < TEAMN; fi++) {
    const [ox, oy] = fieldAt(fi), fy = GY - 2 + oy, fw = CW * COLS + 4, fh = CH * 3 + 4;
    c.save();
    rrp(c, GX - 2 + ox, fy, fw, fh, 10); c.clip();
    c.globalAlpha = 0.42;
    drawEnvImage(c, im, W, H);
    c.restore();
  }
  // Outer margin outside the road perimeter
  c.save();
  c.beginPath();
  c.rect(0, 0, W, H);
  c.rect(P0 - 21, P0 - 21, W - 2 * P0 + 42, H - 2 * P0 + 42);
  c.clip('evenodd');
  c.globalAlpha = 0.88;
  drawEnvImage(c, im, W, H);
  c.restore();
  // Soft vignette so road and tiles stay super readable
  const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(18,10,4,.28)');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);
  c.restore();
}

function drawAtmosphere(c, t) {
  const th = Shared.THEME | 0;
  c.save();
  if (th === 0) {
    // Map 0 (Oasis Gate): warm golden sun motes + lush oasis palm frond silhouettes & water shimmer accents
    const sg = c.createLinearGradient(0, 0, W * 0.55, H * 0.55);
    sg.addColorStop(0, 'rgba(255,238,170,.12)'); sg.addColorStop(1, 'rgba(255,238,170,0)');
    c.fillStyle = sg; c.fillRect(0, 0, W, H);
    // Oasis water shimmer glint at top-right & bottom-left corners
    for (const [wx, wy, ph] of [[W - 18, 14, 0], [18, H - 14, 2.2]]) {
      const q = 0.5 + 0.5 * Math.sin(t * 2.2 + ph);
      c.fillStyle = `rgba(64,196,210,${0.16 + 0.12 * q})`;
      c.beginPath(); c.ellipse(wx, wy, 22, 8, -0.2, 0, 7); c.fill();
      c.fillStyle = `rgba(220,252,255,${0.22 * q})`;
      c.fillRect(wx - 8 + Math.sin(t + ph) * 3, wy - 1.5, 10, 1.2);
    }
    // Swaying oasis palm frond accents in corners
    for (const [px, py, baseAng] of [[6, 6, 0.55], [W - 6, H - 6, -2.55]]) {
      const sw = Math.sin(t * 1.4 + px) * 0.06;
      c.save(); c.translate(px, py); c.rotate(baseAng + sw);
      c.fillStyle = 'rgba(42,108,46,.32)';
      for (let k = -2; k <= 2; k++) {
        c.save(); c.rotate(k * 0.28);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(18, -5, 34, 0); c.quadraticCurveTo(18, 5, 0, 0); c.fill();
        c.restore();
      }
      c.restore();
    }
    // Warm golden sun motes drifting lazily
    for (let i = 0; i < 18; i++) {
      const x = ((i * 89 + t * (6 + (i % 4) * 2.5)) % (W + 20)) - 10;
      const y = ((i * 53 + Math.sin(t * 0.9 + i * 1.7) * 14 + H) % H);
      const a = 0.22 + 0.25 * Math.sin(t * 2.1 + i * 2.3);
      c.fillStyle = `rgba(255,240,175,${a})`;
      c.beginPath(); c.arc(x, y, 1.1 + (i % 3) * 0.55, 0, 7); c.fill();
    }
  } else if (th === 1) {
    // Map 1 (Dune Road): sweeping wind-blown golden sand streaks across the dunes
    c.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const spd = 65 + (i % 5) * 24, len = 26 + (i % 4) * 14;
      const x = ((i * 73 + t * spd) % (W + len + 40)) - len;
      const y = ((i * 41 + t * (10 + (i % 3) * 5) + Math.sin(t * 1.6 + i) * 6) % (H + 20)) - 10;
      const a = 0.14 + 0.14 * Math.sin(t * 2.4 + i * 1.9);
      c.strokeStyle = i % 3 === 0 ? `rgba(255,232,168,${a})` : `rgba(222,174,98,${a})`;
      c.lineWidth = 0.9 + (i % 3) * 0.45;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y + len * 0.16); c.stroke();
    }
  } else if (th === 2) {
    // Map 2 (Rock Canyon): warm terracotta rim shadows + drifting red canyon dust motes
    const topSh = c.createLinearGradient(0, 0, 0, 42);
    topSh.addColorStop(0, 'rgba(92,34,14,.28)'); topSh.addColorStop(1, 'rgba(92,34,14,0)');
    c.fillStyle = topSh; c.fillRect(0, 0, W, 42);
    const botSh = c.createLinearGradient(0, H - 42, 0, H);
    botSh.addColorStop(0, 'rgba(72,24,10,0)'); botSh.addColorStop(1, 'rgba(72,24,10,.30)');
    c.fillStyle = botSh; c.fillRect(0, H - 42, W, 42);
    for (let i = 0; i < 24; i++) {
      const x = ((i * 67 + t * (10 + (i % 4) * 4)) % (W + 20)) - 10;
      const y = ((i * 47 + Math.sin(t * 1.1 + i * 2.1) * 10 + H) % H);
      const a = 0.2 + 0.2 * Math.sin(t * 1.8 + i);
      c.fillStyle = i % 2 ? `rgba(224,118,74,${a})` : `rgba(255,178,128,${a * 0.85})`;
      c.beginPath(); c.arc(x, y, 1.2 + (i % 3) * 0.6, 0, 7); c.fill();
    }
  } else if (th === 3) {
    // Map 3 (Storm Plains): diagonal rain streaks + occasional subtle distant lightning flash
    c.fillStyle = 'rgba(28,44,68,.09)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(195,225,255,.32)'; c.lineCap = 'round';
    for (let i = 0; i < 42; i++) {
      const spd = 210 + (i % 5) * 38, len = 11 + (i % 3) * 5;
      const rawY = (i * 37 + t * spd) % (H + 30);
      const rawX = (i * 61 - t * spd * 0.34 + W * 20) % (W + 30);
      c.lineWidth = i % 3 === 0 ? 1.1 : 0.75;
      c.beginPath(); c.moveTo(rawX, rawY - len); c.lineTo(rawX - len * 0.34, rawY); c.stroke();
    }
    // Subtle distant lightning pulse every ~7.5 seconds
    const cyc = (t * 0.133) % 1;
    let flash = 0;
    if (cyc > 0.92 && cyc < 0.945) flash = Math.sin((cyc - 0.92) / 0.025 * Math.PI) * 0.17;
    else if (cyc > 0.955 && cyc < 0.975) flash = Math.sin((cyc - 0.955) / 0.02 * Math.PI) * 0.11;
    if (flash > 0.005) {
      c.fillStyle = `rgba(220,240,255,${flash})`;
      c.fillRect(0, 0, W, H);
    }
  } else if (th === 4) {
    // Map 4 (Iron Citadel): drifting orange forge embers & cool steel dust
    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,26,38,.22)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 20; i++) {
      const q = (t * (0.14 + (i % 4) * 0.04) + i * 0.19) % 1;
      const x = ((i * 83 + Math.sin(t * 2.2 + i * 1.5) * 14 + W) % W);
      const y = H + 8 - q * (H + 16);
      const a = Math.sin(q * Math.PI) * 0.75;
      c.fillStyle = i % 3 === 0 ? `rgba(255,212,110,${a})` : `rgba(255,122,42,${a})`;
      c.beginPath(); c.arc(x, y, 1.1 + (i % 3) * 0.45, 0, 7); c.fill();
    }
    for (let i = 0; i < 14; i++) {
      const x = ((i * 97 + t * (12 + (i % 3) * 4)) % (W + 16)) - 8;
      const y = ((i * 59 + Math.cos(t * 1.1 + i) * 8 + H) % H);
      c.fillStyle = 'rgba(185,202,224,.22)';
      c.fillRect(x, y, 1.4, 1.4);
    }
  } else {
    // Maps 5-7 (Ember Wadi, Black Dunes, The Last Qal'a): rising glowing volcanic embers & ominous crimson haze
    const lvl = Math.min(2, Math.max(0, th - 5));
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
    const haze = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.26, W / 2, H / 2, Math.max(W, H) * 0.74);
    haze.addColorStop(0, 'rgba(180,24,18,0)');
    haze.addColorStop(1, `rgba(${165 + lvl * 20},${22 - lvl * 5},${18 + lvl * 6},${0.22 + lvl * 0.06 + pulse * 0.08})`);
    c.fillStyle = haze; c.fillRect(0, 0, W, H);
    const count = 26 + lvl * 7;
    for (let i = 0; i < count; i++) {
      const q = (t * (0.18 + (i % 5) * 0.045) + i * 0.137) % 1;
      const x = ((i * 71 + Math.sin(t * 2.6 + i * 1.9) * 18 + t * 8 + W) % W);
      const y = H + 10 - q * (H + 20);
      const a = Math.sin(q * Math.PI) * (0.72 + lvl * 0.08);
      const r = 1.1 + (i % 3) * 0.6;
      c.fillStyle = i % 4 === 0 ? `rgba(255,235,145,${a})` : i % 2 ? `rgba(255,112,34,${a})` : `rgba(232,46,28,${a})`;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }
  c.restore();
}

// ---------- ongoing ultimate casts ----------
/** a falcon in flight, wings spread, seen from above and behind; its head wears the falconer's hood (no eyes) */
function drawFalcon(c, x, y, face, wing, alpha, dive, k = 1) {
  c.save(); c.translate(x, y); c.rotate(face * (0.35 + dive * 0.9)); c.scale(1.05 * k, 1.05 * k); c.globalAlpha = alpha; c.lineJoin = 'round'; c.strokeStyle = '#24160c'; c.lineWidth = 1.7;
  const f = 0.72 + 0.28 * Math.sin(wing), fold = 1 - dive * 0.45;
  c.fillStyle = '#6d4728'; c.beginPath(); c.moveTo(-2.5, 5); c.lineTo(-5.5, 14); c.lineTo(0, 12.5); c.lineTo(5.5, 14); c.lineTo(2.5, 5); c.closePath(); c.fill(); c.stroke();   // tail
  for (const m of [-1, 1]) { c.save(); c.scale(m * fold, f);
    c.fillStyle = '#8a5c34'; c.beginPath(); c.moveTo(2, -5); c.quadraticCurveTo(10, -13, 21, -8); c.lineTo(17.5, -4.5); c.lineTo(17, -0.5); c.lineTo(12.5, -0.5); c.lineTo(11, 3.5); c.lineTo(6.5, 2.5); c.lineTo(2, 6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d9b27c'; c.beginPath(); c.moveTo(3, -4); c.quadraticCurveTo(9, -9.5, 15, -7); c.quadraticCurveTo(9, -5, 3, 0); c.closePath(); c.fill(); c.restore(); }
  c.fillStyle = '#a87643'; c.beginPath(); c.ellipse(0, 0, 4.4, 8, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#f0b429'; c.beginPath(); c.moveTo(-1.6, -10.5); c.lineTo(0, -14.5); c.lineTo(1.6, -10.5); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#b3402f'; c.beginPath(); c.arc(0, -8.5, 3.6, 0, 7); c.fill(); c.stroke(); c.restore();
}
/** a desert warrior: helmet, face wrapped in cloth, round shield and curved sword */
function drawWarrior(c, x, y, t, face, hit, alpha) {
  const st = Math.sin(t * 9), bob = Math.abs(st) * 1.6; c.save(); c.translate(x, y + 11); c.scale(face * 0.78, 0.78); c.globalAlpha = alpha; c.lineJoin = 'round'; c.lineCap = 'round'; const O = '#1d1522';
  const P = (d, f, w = 2) => { c.fillStyle = f; c.strokeStyle = O; c.lineWidth = w; const p = new Path2D(d); c.fill(p); c.stroke(p); };
  c.save(); c.translate(-3 + st * 2.4, 0); P('M-3 -6L3 -6L3.500 0L-3.500 0Z', '#5b3a1a'); c.restore(); c.save(); c.translate(3.5 - st * 2.4, 0); P('M-3 -6L3 -6L4.500 0L-3 0Z', '#6e4824'); c.restore();
  c.translate(0, -bob);
  P('M-7 -17C-13 -14 -13 -8 -15 -3C-11 -4 -8 -4 -6 -5Z', '#8f2f2a');   // cloak
  P('M-7 -18L7 -18L8.500 -4C3 -2.500 -3 -2.500 -8.500 -4Z', '#e8d6ae'); P('M-8 -10.500L8 -10.500L8.200 -7.500L-8.200 -7.500Z', '#b3402f', 1.6);   // tunic, sash
  P('M-7 -25C-7 -16 7 -16 7.500 -25Z', '#e9c98f'); P('M-8 -26L8.500 -26L8 -19.500C3 -16.500 -3 -16.500 -7.500 -19.500Z', '#c94f3d');   // cloth over the whole face
  c.strokeStyle = '#8f2f2a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, -22); c.quadraticCurveTo(1, -19.5, 7, -23); c.stroke();
  P('M-9 -25C-9 -36 9 -36 9.500 -25C3 -27 -3 -27 -9 -25Z', '#aab4be'); P('M-9.500 -26.500C-3 -29 3 -29 10 -26.500L10 -23.800C3 -26 -3 -26 -9.500 -23.800Z', '#d9a93a', 1.6); P('M-1.200 -33L0 -39L1.500 -33Z', '#d9a93a', 1.4);   // helmet, rim, point
  c.save(); c.translate(7, -14); c.rotate(hit ? 1.25 - hit * 1.7 : 0.35 + st * 0.06); P('M0 -2C5 -8 6 -15 2 -21C10 -17 11 -7 3.500 1Z', '#e6edf3', 1.8); P('M-2 -1L5 -1L5 1.500L-2 1.500Z', '#d9a93a', 1.4); c.restore();
  c.fillStyle = '#3b6a8f'; c.strokeStyle = O; c.lineWidth = 2; c.beginPath(); c.arc(-5, -11, 6.2, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#d9a93a'; c.beginPath(); c.arc(-5, -11, 2.2, 0, 7); c.fill();
  c.restore();
}
function fmtHp(n) { n = Math.max(0, n); return n < 1000 ? Math.ceil(n) + '' : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'K' : (n / 1e6).toFixed(1) + 'M'; }
/** the Ink Kraken's pool, r wide: thin enough to see the road through it */
function inkPool(c, r) {
  c.save(); const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(10,16,44,.62)'); g.addColorStop(0.75, 'rgba(16,26,66,.46)'); g.addColorStop(0.95, 'rgba(24,44,96,.42)'); g.addColorStop(1, 'rgba(24,44,96,0)');
  c.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, q = r * (0.97 + 0.018 * Math.sin(a * 7) + 0.012 * Math.sin(a * 11 + 1)); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(90,200,235,.5)'; c.lineWidth = 2.5; c.stroke();
  c.lineCap = 'round'; for (let i = 0; i < 11; i++) { const a = i * 2.4, q = r * (0.25 + (i * 0.37 % 1) * 0.62); c.strokeStyle = i % 3 ? 'rgba(90,200,235,.2)' : 'rgba(6,10,28,.4)'; c.lineWidth = 3 + i % 3 * 2; c.beginPath(); c.arc(0, 0, q, a, a + 0.35 + (i % 4) * 0.12); c.stroke(); }
  c.restore();
}
const PRISM5 = [['#ff8f9c', '#d8405c'], ['#ffd27a', '#e08a1e'], ['#9df2a8', '#2fa35a'], ['#9ae2ff', '#2b86d8'], ['#d9b0ff', '#8248d0']];
/** a crystal cluster of Prismatic Bloom: ch 0..1 is how full it is, k the number of its colour */
function drawBloom(c, x, y, k, ch, grow, t) {
  const [lite, deep] = PRISM5[k % 5], h = (13 + ch * 21) * grow; c.save(); c.translate(x, y + 7); c.lineJoin = 'round';
  if (ch > 0) { const q = 0.75 + 0.25 * Math.sin(t * 6 + k); c.globalAlpha = (0.25 + 0.5 * ch) * q; const g = c.createRadialGradient(0, -h * 0.5, 2, 0, -h * 0.5, 16 + ch * 20); g.addColorStop(0, lite); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, -h * 0.5, 16 + ch * 20, 0, 7); c.fill(); c.globalAlpha = 1; }
  const shard = (dx, rot, len, w) => { c.save(); c.translate(dx, 0); c.rotate(rot); c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * 1.1, -len * 0.7); c.lineTo(0, -len); c.lineTo(w * 1.1, -len * 0.7); c.lineTo(w, 0); c.closePath(); c.fillStyle = deep; c.fill();
    c.save(); c.clip(); c.fillStyle = lite; c.fillRect(-w * 1.2, -len, w * 1.1, len); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(-w * 0.75, -len * 0.75, w * 0.35, len * 0.5); c.restore(); c.strokeStyle = '#171a33'; c.lineWidth = 2; c.stroke(); c.restore(); };
  shard(-6, -0.45, h * 0.62, 3.2); shard(6, 0.45, h * 0.7, 3.2); shard(0, 0, h, 4.8);
  for (let i = 0; i < 4; i++) { c.fillStyle = i < Math.round(ch * 4) ? lite : '#2a2d48'; c.strokeStyle = '#171a33'; c.lineWidth = 1.2; c.beginPath(); c.arc((i - 1.5) * 6, 6, 2.3, 0, 7); c.fill(); c.stroke(); }   // quarters filled
  c.restore();
}
function drawCasts(c, G, t) {
  applyClassicEnvGround();
  drawAtmosphere(c, t);
  for (const e of G.enemies) {
    if (e.bfT > 0 && e.hp > 0) {   // blue flames on a marked raider
      const [x, y] = pathPos(e.d), q = Math.min(1, e.bfT * 2); c.save(); c.translate(x, y - 12);
      for (let i = 0; i < 4; i++) { const ph = (t * 2.4 + i * 0.25 + e.id * 0.13) % 1; c.globalAlpha = q * (1 - ph) * 0.85; c.fillStyle = ph < 0.35 ? '#d8f0ff' : '#3f9dff'; c.beginPath(); c.arc(Math.sin(i * 2.2 + t * 6) * 7, 8 - ph * 24, 4.6 - ph * 3, 0, 7); c.fill(); }
      c.restore();
    }
    if (e.markT > 0 && e.hp > 0) {   // Mark Prey / Apex Mark: rotating golden hunter reticle on the marked target
      const [x, y] = pathPos(e.d), R = (e.boss ? 20 : 12) + Math.sin(t * 7) * 1.5;
      c.save(); c.translate(x, y - 4); c.rotate(t * 1.8); c.globalAlpha = Math.min(0.9, e.markT);
      c.strokeStyle = '#1d1216'; c.lineWidth = 3.2; c.setLineDash([7, 5]); c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
      c.strokeStyle = '#ffd24a'; c.lineWidth = 1.7; c.stroke(); c.setLineDash([]);
      c.restore();
    }
  }
  for (const s of G.casts) {
    if (s.k === 'flame') { const q = Math.min(1, (s.d - s.t) * 4, s.t * 4); c.save(); c.translate(s.cx, s.cy); c.rotate(s.ang);
      for (let i = 0; i < 34; i++) { const d = ((t * 170 + i * 23) % (s.r + 20)), sp = (((i * 37) % 21) - 10) / 10 * 0.45 * d / s.r * 40, r = 3 + d * 0.11, f = d / (s.r + 20);
        c.globalAlpha = q * (1 - f) * 0.9; c.fillStyle = f < 0.3 ? '#fff3c4' : f < 0.6 ? '#ffb347' : '#e8452a'; c.beginPath(); c.arc(d, sp, r, 0, 7); c.fill(); }
      c.restore(); c.globalAlpha = 1; }
    if (s.k === 'flamesword') {   // Blue Flame Chain Reaction: a giant blue-flame greatsword stuck point-down in the road
      const [x, y] = pathPos(s.pos), q = Math.min(1, (s.d - s.t) * 5, s.t * 2), drop = Math.max(0, 1 - (s.d - s.t) * 6) * 120;
      c.save(); c.translate(x, y - drop); c.globalAlpha = q;
      const pulse = 0.85 + Math.sin(t * 9) * 0.15;
      c.fillStyle = 'rgba(40,140,255,' + (0.38 * pulse) + ')'; c.beginPath(); c.ellipse(0, 4, s.r, s.r * 0.42, 0, 0, 7); c.fill();   // burning ring on the ground
      c.scale(1.35, 1.35);
      for (let i = 0; i < 14; i++) {   // blue flames licking up the blade
        const ph = (t * 2.2 + i * 0.37) % 1, fx = Math.sin(i * 2.1 + t * 5) * 9, fy = -6 - ph * 70;
        c.globalAlpha = q * (1 - ph) * 0.85; c.fillStyle = ph < 0.25 ? '#d8f0ff' : ph < 0.6 ? '#4fb0ff' : '#1f62d6';
        c.beginPath(); c.arc(fx, fy, 6 - ph * 4, 0, 7); c.fill();
      }
      c.globalAlpha = q; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#16304f';
      c.fillStyle = '#bfe6ff'; c.beginPath(); c.moveTo(0, 6); c.lineTo(-7, -8); c.lineTo(-6, -64); c.lineTo(6, -64); c.lineTo(7, -8); c.closePath(); c.fill(); c.stroke();   // blade, point in the ground
      c.fillStyle = '#4fb6ff'; c.fillRect(-2, -60, 4, 54);   // glowing fuller
      c.fillStyle = '#d9a93a'; c.beginPath(); c.roundRect(-20, -72, 40, 9, 3); c.fill(); c.stroke();   // gold crossguard
      c.fillStyle = '#2a3e63'; c.beginPath(); c.roundRect(-4, -94, 8, 23, 2); c.fill(); c.stroke();   // grip
      c.fillStyle = '#d9a93a'; c.beginPath(); c.arc(0, -98, 6, 0, 7); c.fill(); c.stroke();   // pommel
      c.restore(); c.globalAlpha = 1; }
    if (s.k === 'rush') {   // Royal Kitchen Rush: the Feast Master himself beside his raider, blades flashing
      const px = s._x == null ? s.x : s._x, py = s._y == null ? s.y : s._y; s._x = px + (s.x - px) * 0.35; s._y = py + (s.y - py) * 0.35;
      const face = s.x >= px ? 1 : -1, beat = (s.d + (s.ext || 0) - s.t) * 10;
      c.save(); c.globalAlpha = 0.35; c.fillStyle = '#ffd678'; c.beginPath(); c.ellipse(s._x, s._y + 8, 24, 9, 0, 0, 7); c.fill(); c.globalAlpha = 1;
      drawGroup(c, s.u, 1, s._x - face * 18, s._y - 12 + Math.sin(beat * 3.1) * 2, { t, ang: face > 0 ? 0 : Math.PI, a: 1 - beat % 1, lb: 1 });
      c.translate(s.x, s.y); c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const q = (beat + i / 3) % 1, a = -0.9 + i * 0.9 + (Math.floor(beat + i / 3) % 2) * 0.7; c.globalAlpha = 1 - q; c.strokeStyle = i % 2 ? '#fff6df' : '#ffcf6a'; c.lineWidth = 4 * (1 - q); c.beginPath(); c.arc(0, -6, 13 + q * 9, a - 0.7, a + 0.7); c.stroke(); }
      c.restore(); }
    if (s.k === 'fracture' && s.e) {   // World Fracture: the road is split open under the boss; every piece he breaks off lets more of the glow out
      const [x, y] = pathPos(s.e.d), q = Math.min(1, (s.d - s.t) * 5, s.t * 2.5), R0 = 40, hot = 0.75 + Math.sin(t * 6) * 0.25;
      c.save(); c.beginPath(); c.rect(x - 90, y + 2, 180, 60); c.clip(); c.translate(x, y + 13); c.scale(1, 0.34); c.globalAlpha = q; c.lineJoin = 'round';   // only the ground in front of its feet: never over the boss itself
      const ring = (r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, rr = r * (i % 2 ? 1.22 : 0.86) * (1 + 0.08 * Math.sin(i * 5.1)); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); };
      ring(R0 + 7, '#2a1608'); ring(R0 - 1, '#6b3d1c'); c.globalAlpha = q * hot; ring(R0 * (0.52 + 0.1 * s.n), '#ff8a2e'); ring(R0 * (0.3 + 0.1 * s.n), '#ffd98a'); c.restore();
      c.save(); c.translate(x, y + 16); c.globalAlpha = q; c.strokeStyle = '#2a1608'; c.lineWidth = 1.8; c.lineJoin = 'round';
      [[-34, 2, 9], [-19, 9, 12], [0, 12, 10], [18, 9, 13], [35, 2, 9]].forEach(([px, py, h], i) => { if (i % 5 < s.n) return; c.fillStyle = i % 2 ? '#b98a55' : '#9c6f40'; c.beginPath(); c.moveTo(px - 7, py + 3); c.lineTo(px - 3 - px * 0.05, py - h); c.lineTo(px + 3 - px * 0.08, py - h * 0.75); c.lineTo(px + 7, py + 3); c.closePath(); c.fill(); c.stroke(); });   // the slabs still standing round it
      c.restore(); c.globalAlpha = 1; }
    if (s.k === 'bloom') { s._a = (s._a || 0) + 1 / 60; s.list.forEach((p, k) => { if (p.gone) return; const q = Math.max(0, Math.min(1, s._a * 3 - k * 0.2)); if (!q) return; p._c = p._c == null ? p.ch : p._c + (p.ch - p._c) * 0.15; const [x, y] = pathPos(p.d); if (!Prism.stand(c, x, y, k, p._c, q * (2 - q), t)) drawBloom(c, x, y, k, p._c, q * (2 - q), t); }); }
    if (s.k === 'army') {   // King's Dominion: human desert warriors, faces wrapped (no eyes), marching in from outside the map
      const into = Math.min(1, (s.d - s.t) / 0.9), out = Math.min(1, s.t * 2);
      s.list.slice().sort((p, w) => pathPos(p.d)[1] - pathPos(w.d)[1]).forEach(w => { const [x, y] = pathPos(w.d), [x2, y2] = pathPos(w.d + 4), nx = y2 - y, ny = -(x2 - x), nl = Math.hypot(nx, ny) || 1, off = (1 - into) * 110;   // the road runs clockwise: its left side is outside
        const k = s.list.indexOf(w), face = w.a > 0 && w.dir ? w.dir : x2 >= x + 0.1 ? 1 : x2 <= x - 0.1 ? -1 : 1; drawWarrior(c, x + nx / nl * off, y + ny / nl * off, t + k * 0.21, face, w.a > 0 ? w.a / 0.3 : 0, Math.min(out, into * 3)); }); }
    if (s.k === 'predator') {   // Predator's Execution: five falcons round the target, the others round their master
      const age = s.d - s.t, q = Math.min(1, age * 3, s.t * 3);
      if (s.e && s.e.hp > 0) { const [x, y] = pathPos(s.e.d); s._x = s._x == null ? s.cx : s._x + (x - s._x) * 0.18; s._y = s._y == null ? s.cy : s._y + (y - s._y) * 0.18; }
      const X0 = s._x == null ? s.cx : s._x, Y0 = s._y == null ? s.cy : s._y;
      for (let i = 0; i < 5; i++) { const ph = ((age / 0.6 + i / 5) % 1), dive = ph > 0.7 ? Math.sin((ph - 0.7) / 0.3 * Math.PI) : 0, a = t * 3.2 + i * 1.2566, r = 44 * (1 - dive * 0.85), px = X0 + Math.cos(a) * r, py = Y0 - 26 + Math.sin(a) * r * 0.45 + dive * 20; drawFalcon(c, px, py, -Math.sin(a) >= 0 ? 1 : -1, t * 14 + i, q, dive); }
      for (let i = 0; i < (s.free || 0); i++) { const a = t * 1.5 + i * 6.283 / s.free; drawFalcon(c, s.cx + Math.cos(a) * 30, s.cy - 30 + Math.sin(a) * 9, -Math.sin(a) >= 0 ? 1 : -1, t * 9 + i, q, 0, 0.75); }
      c.globalAlpha = 1; }
    if (s.k === 'cascade') {   // Piston Cascade: a wall of cracked stone and steam rolling down the road
      const [x, y] = pathPos(s.pos), [x2, y2] = pathPos(s.pos - 6), a = Math.atan2(y2 - y, x2 - x), q = Math.min(1, s.t * 5);
      c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = q; c.lineCap = 'round';
      for (let i = 0; i < 4; i++) { c.strokeStyle = ['#fff1cf', '#ffc46b', '#c98436', 'rgba(110,70,30,.6)'][i]; c.lineWidth = [4, 7, 8, 9][i]; c.globalAlpha = q * (1 - i * 0.2); c.beginPath(); c.arc(-22 - i * 9, 0, 32, -0.95, 0.95); c.stroke(); }
      for (let i = 0; i < 9; i++) { const ph = (t * 3 + i * 0.31) % 1; c.globalAlpha = q * (1 - ph) * 0.9; c.fillStyle = i % 2 ? '#8a6a45' : '#e9ddc8'; const yy = ((i * 37) % 60) - 30; c.beginPath(); c.arc(6 - ph * 46, yy - ph * 10, 3 + ph * 4, 0, 7); c.fill(); }
      c.restore(); c.globalAlpha = 1; }
    if (s.k === 'corona' && !s._gl) {   // Solar Corona without WebGL (starfx.js draws it otherwise): the burning road, then the rolling ring
      for (const f of s.fire) { const [x, y] = pathPos(f.d), q = Math.min(1, f.t * 1.2); c.save(); c.translate(x, y); c.globalAlpha = q * 0.45; c.fillStyle = '#ff7a1c'; c.beginPath(); c.ellipse(0, 4, 20, 13, 0, 0, 7); c.fill();
        for (let i = 0; i < 4; i++) { const ph = (t * 1.9 + i * 0.27 + f.d * 0.013) % 1; c.globalAlpha = q * (1 - ph) * 0.9; c.fillStyle = ph < 0.3 ? '#fff0b0' : ph < 0.65 ? '#ffb02e' : '#f0561d'; c.beginPath(); c.arc(((i * 11 + f.d) % 26) - 13, 6 - ph * 20, 4.6 - ph * 3.2, 0, 7); c.fill(); }
        c.restore(); }
      const U = s.u.ult; if (s.t > U.trail) { const [x, y] = pathPos(s.pos), q = Math.min(1, (s.d - s.t) * 4, (s.t - U.trail) * 4); c.save(); c.translate(x, y); c.lineCap = 'round';
        const gg = c.createRadialGradient(0, 0, 12, 0, 0, 50); gg.addColorStop(0, 'rgba(255,240,170,0)'); gg.addColorStop(0.62, 'rgba(255,190,60,.55)'); gg.addColorStop(1, 'rgba(255,110,20,0)'); c.globalAlpha = q; c.fillStyle = gg; c.beginPath(); c.arc(0, 0, 50, 0, 7); c.fill();
        for (let i = 0; i < 12; i++) { const a = -t * 5 + i * 0.5236, R = 31 + Math.sin(t * 9 + i * 1.7) * 3; c.strokeStyle = i % 2 ? '#fff3bd' : '#ffab2e'; c.lineWidth = i % 2 ? 4 : 7; c.beginPath(); c.arc(0, 0, R, a, a + 0.36); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(Math.cos(a) * (R + 3), Math.sin(a) * (R + 3)); c.lineTo(Math.cos(a - 0.25) * (R + 12), Math.sin(a - 0.25) * (R + 12)); c.stroke(); }
        c.restore(); }
      c.globalAlpha = 1; }
    if (s.k === 'eyestorm' && !s._gl) {   // Eye of the Storm without WebGL (stormfx.js draws it otherwise): turning cloud arms around a calm centre
      const [x, y] = pathPos(s.pos), q = Math.min(1, (s.d - s.t) * 3, s.t * 3), R = s.r;
      c.save(); c.translate(x, y); c.scale(1, 0.62); c.globalAlpha = q;
      const g0 = c.createRadialGradient(0, 0, 14, 0, 0, R); g0.addColorStop(0, 'rgba(190,235,255,.05)'); g0.addColorStop(0.3, 'rgba(70,100,150,.45)'); g0.addColorStop(1, 'rgba(40,60,100,0)');
      c.fillStyle = g0; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.lineCap = 'round';
      for (let arm = 0; arm < 5; arm++) for (let i = 0; i < 9; i++) { const f = i / 9, a = t * (5.5 - f * 2.5) + arm * 1.257 + f * 2.4, rr = 18 + f * (R - 22);
        c.globalAlpha = q * (0.75 - f * 0.55); c.strokeStyle = i % 3 === 0 ? '#dff5ff' : i % 3 === 1 ? '#8fbfe6' : '#5b7fb0'; c.lineWidth = 9 - f * 4; c.beginPath(); c.arc(0, 0, rr, a, a + 0.42); c.stroke(); }
      c.globalAlpha = q * 0.9; c.strokeStyle = '#bfe9ff'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 17 + Math.sin(t * 9) * 1.5, 0, 7); c.stroke();   // the calm eye
      c.restore(); c.globalAlpha = 1; }
    if (s.k === 'tornado') { const [x, y] = pathPos(s.pos), q = Math.min(1, (s.d - s.t) * 3, s.t * 3); c.save(); c.translate(x, y); c.globalAlpha = q;
      for (let i = 0; i < 8; i++) { const yy = -i * 6, rx = 7 + i * 3.2, ph = t * 14 + i * 0.7; c.strokeStyle = i % 2 ? 'rgba(120,230,210,.9)' : 'rgba(240,230,200,.9)'; c.lineWidth = 3; c.beginPath(); c.ellipse(Math.sin(ph * 0.3) * 2, yy, rx, rx * 0.32, 0, ph % 6.28, ph % 6.28 + 4.2); c.stroke(); }
      for (let i = 0; i < 6; i++) { const aa = t * 8 + i, rr = 10 + (i % 3) * 8; c.fillStyle = '#b98d52'; c.fillRect(Math.cos(aa) * rr, -10 - i * 5 + Math.sin(aa) * 3, 2.4, 2.4); }
      c.restore(); }
  }
  if (G.tstopT > 0) { const q = Math.min(1, G.tstopT * 2, (3 - G.tstopT) * 4); c.save(); c.globalAlpha = q;
    c.fillStyle = 'rgba(60,90,140,.28)'; c.fillRect(0, 0, W, H);
    c.translate(W / 2, H / 2); c.globalAlpha = q * 0.55; c.strokeStyle = '#f2c14e'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.stroke();
    for (let i = 0; i < 12; i++) { const aa = i * 0.5236; c.beginPath(); c.moveTo(Math.cos(aa) * 58, Math.sin(aa) * 58); c.lineTo(Math.cos(aa) * 66, Math.sin(aa) * 66); c.stroke(); }
    c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(-t * 3) * 50, Math.sin(-t * 3) * 50); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(-t * 0.6) * 34, Math.sin(-t * 0.6) * 34); c.stroke();
    c.globalAlpha = q; c.font = '900 18px Rubik,sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1d2a30'; c.strokeText('TIME STOP', 0, 96); c.fillStyle = '#ffe58a'; c.fillText('TIME STOP', 0, 96);
    c.restore(); }
}
// ---------- attack effects ----------
/* Where a projectile is now: position (with the lob arc), heading and size. Shared by Classic and HD. */
function projPose(f, k) {
  let x2 = f.x2, y2 = f.y2;
  if (f.e && f.e.hp > 0) [x2, y2] = pathPos(f.e.d);
  const x = f.x1 + (x2 - f.x1) * k, yl = f.y1 + (y2 - f.y1) * k;
  const lob = f.p === 'oil' || f.p === 'meteor' || f.p === 'stone' || f.p === 'pebble' || f.p === 'spit' || f.p === 'ball' ? Math.sin(k * Math.PI) * (f.p === 'meteor' ? 70 : f.p === 'oil' || f.p === 'ball' ? 38 : f.p === 'spit' ? 20 : 14) : 0;
  const y = yl - lob, ang = Math.atan2(y2 - f.y1 - (lob ? (1 - 2 * k) * 60 : 0), x2 - f.x1);
  const sc = f.big ? 1.5 : 1;
  return { x, y, ang, sc, x2, y2 };
}
/* The projectile itself, drawn at (0,0) pointing along ang. Shared by Classic and HD (HD bakes it once). */
function projHead(c, f, ang, t, k) {
      switch (f.p) {
    case 'arrow': c.rotate(ang); ln(c, -9, 0, 5, 0, '#6b4423', 1.6); pth(c, [8, 0, 4, -2.5, 4, 2.5]); c.fillStyle = '#d0d6da'; F(c); ln(c, -9, -2, -6, 0, '#e4572e', 1.2); ln(c, -9, 2, -6, 0, '#e4572e', 1.2); break;
    case 'bolt': c.rotate(ang); ln(c, -7, 0, 6, 0, '#3b2a1a', 2.6); pth(c, [10, 0, 5, -3, 5, 3]); c.fillStyle = '#9aa3ab'; F(c); break;
    case 'pebble': c.rotate(k * 12); c.fillStyle = '#8f8a84'; c.beginPath(); c.ellipse(0, 0, 2.6, 2.1, 0, 0, 7); F(c); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(-0.8, -0.8, 0.8, 0, 7); c.fill(); break;
    case 'bullet': { c.rotate(ang); const tl = 26; const gb = c.createLinearGradient(-tl, 0, 0, 0); gb.addColorStop(0, 'rgba(255,230,150,0)'); gb.addColorStop(1, 'rgba(255,240,190,.95)'); c.strokeStyle = gb; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-tl, 0); c.lineTo(0, 0); c.stroke(); circ(c, 0, 0, 1.8, '#fff6d8'); break; }
    case 'heavy': { c.rotate(ang); const tl = 40; const gb = c.createLinearGradient(-tl, 0, 0, 0); gb.addColorStop(0, 'rgba(255,120,60,0)'); gb.addColorStop(0.7, 'rgba(255,170,80,.7)'); gb.addColorStop(1, 'rgba(255,240,200,1)'); c.strokeStyle = gb; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-tl, 0); c.lineTo(0, 0); c.stroke(); c.fillStyle = 'rgba(255,160,80,.45)'; c.beginPath(); c.arc(0, 0, 5.5, 0, 7); c.fill(); circ(c, 0, 0, 2.6, '#fff3d0'); break; }
    case 'wave': case 'sonic': case 'static': case 'glitch': case 'signal': case 'water': case 'flysword': proj2(c, f.p, ang, t, k, f); break;
    case 'stone': circ(c, 0, 0, 3.2, '#8a8a8a'); circ(c, -1, -1, 1.2, '#b5b5b5'); break;
    case 'coin': circ(c, 0, 0, 3.6 * Math.abs(Math.cos(t * 12)) + 0.8, '#f2b705'); break;
    case 'ice': c.rotate(ang); ell(c, -6, 0, 6, 1.6, 'rgba(191,233,255,.5)'); pth(c, [6, 0, 0, -3, -4, 0, 0, 3]); c.fillStyle = '#d9f4ff'; F(c); break;
    case 'oil': circ(c, 0, 0, 4, '#ff8a1f'); circ(c, -1, -1, 1.8, '#ffd166'); circ(c, -Math.cos(ang) * 5, -Math.sin(ang) * 5, 2.2, 'rgba(255,138,31,.6)'); break;
    case 'spit': circ(c, 0, 0, 3.6, '#cfe8a9'); circ(c, -1, -1, 1.4, '#f4ffe6'); circ(c, -Math.cos(ang) * 4, -Math.sin(ang) * 4, 2, 'rgba(207,232,169,.6)'); break;
    case 'ember': circ(c, -Math.cos(ang) * 4, -Math.sin(ang) * 4, 2.6, 'rgba(255,138,31,.55)'); circ(c, 0, 0, 4, '#ff8a1f'); circ(c, -0.8, -0.8, 2, '#ffd166'); break;
    case 'icebreath': for (let i = 4; i >= 0; i--) { const d = i * 4.5, r = 6 - i * 0.8; c.fillStyle = i % 2 ? 'rgba(90,170,255,.75)' : 'rgba(200,240,255,.85)'; c.beginPath(); c.arc(-Math.cos(ang) * d, -Math.sin(ang) * d, r, 0, 7); c.fill(); } c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, -3); c.lineTo(2, 0); c.lineTo(0, 3); c.lineTo(-2, 0); c.closePath(); c.fill(); break;
    case 'bluefire': for (let i = 6; i >= 0; i--) { const d = i * 5, r = 9 - i * 1.1; c.fillStyle = i % 2 ? 'rgba(50,110,255,.8)' : 'rgba(130,215,255,.9)'; c.beginPath(); c.arc(-Math.cos(ang) * d + Math.sin(i * 2.3) * 1.5, -Math.sin(ang) * d, r, 0, 7); c.fill(); } c.fillStyle = '#f2fbff'; c.beginPath(); c.arc(0, 0, 3.4, 0, 7); c.fill(); break;
    case 'breath': for (let i = 4; i >= 0; i--) { const d = i * 4.5, r = 6 - i * 0.8; c.fillStyle = i % 2 ? 'rgba(255,120,40,.75)' : 'rgba(255,200,80,.85)'; c.beginPath(); c.arc(-Math.cos(ang) * d, -Math.sin(ang) * d, r, 0, 7); c.fill(); } c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(0, 0, 2.4, 0, 7); c.fill(); break;
    case 'sunfire': c.save(); c.rotate(t * 6); c.fillStyle = 'rgba(255,215,110,.5)'; for (let i = 0; i < 8; i++) { c.rotate(0.785); c.fillRect(-0.8, 4, 1.6, 4); } c.restore(); c.fillStyle = '#ffb347'; c.beginPath(); c.arc(0, 0, 5.2, 0, 7); c.fill(); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(0, 0, 2.6, 0, 7); c.fill(); break;
    case 'sunarrow': c.rotate(ang); c.fillStyle = 'rgba(255,220,120,.5)'; c.beginPath(); c.ellipse(-8, 0, 10, 2.6, 0, 0, 7); c.fill(); ln(c, -9, 0, 6, 0, '#f2c14e', 1.8); pth(c, [10, 0, 5, -2.8, 5, 2.8]); c.fillStyle = '#fff3c4'; c.fill(); break;
    case 'ball': circ(c, 0, 0, 4.4, '#2b2b30'); circ(c, -1.4, -1.4, 1.4, '#7a7a85'); circ(c, -Math.cos(ang) * 6, -Math.sin(ang) * 6 + 2, 3, 'rgba(180,180,180,.45)'); break;
    case 'feather': c.rotate(ang); ell(c, 0, 0, 7, 2.2, '#a0703c'); ln(c, -7, 0, 6, 0, '#f3e3c3', 0.8); break;
    case 'star': c.rotate(t * 10); c.fillStyle = 'rgba(255,229,138,.45)'; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); c.fillStyle = '#ffe58a'; pth(c, [0, -5, 1.4, -1.4, 5, 0, 1.4, 1.4, 0, 5, -1.4, 1.4, -5, 0, -1.4, -1.4]); c.fill(); break;
    case 'gust': c.rotate(t * 18); c.strokeStyle = 'rgba(120,230,210,.95)'; c.lineWidth = 2.4; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 3 + i * 3, i, i + 3.6); c.stroke(); } break;
    case 'gear': c.rotate(t * 12); c.fillStyle = '#f2b705'; for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * 0.785); c.fillRect(-1.2, -6, 2.4, 3); c.restore(); } c.beginPath(); c.arc(0, 0, 4.4, 0, 7); c.fill(); c.fillStyle = '#b8860b'; c.beginPath(); c.arc(0, 0, 1.6, 0, 7); c.fill(); break;
    case 'fire': for (let i = 1; i <= 4; i++) circ(c, -Math.cos(ang) * i * 3, -Math.sin(ang) * i * 3, 3.5 - i * 0.6, 'rgba(255,138,31,' + (0.7 - i * 0.15) + ')'); circ(c, 0, 0, 4, '#ff8a1f'); circ(c, 0, 0, 2, '#ffe08a'); break;
    case 'spear': c.rotate(ang); ln(c, -12, 0, 8, 0, '#7a4a1e', 1.8); pth(c, [13, 0, 7, -2.6, 7, 2.6]); c.fillStyle = '#cfd6dc'; F(c); ln(c, -4, -4, 0, 0, '#bfe9ff', 1); break;
    case 'meteor': for (let i = 1; i <= 5; i++) circ(c, -Math.cos(ang) * i * 4, -Math.sin(ang) * i * 4 + i, 6 - i, 'rgba(255,120,30,' + (0.6 - i * 0.1) + ')'); circ(c, 0, 0, 6, '#6e6259'); circ(c, -2, -2, 2.2, '#9c8f84'); break;
    case 'wind': c.rotate(t * 20); c.strokeStyle = 'rgba(120,220,220,.9)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 3 + i * 2.5, i, i + 3.5); c.stroke(); } break;
    case 'zap': break;
    case 'sand': c.fillStyle = 'rgba(214,180,110,.85)'; for (let i = 0; i < 6; i++) circ(c, Math.cos(i + t * 10) * 5, Math.sin(i * 2 + t * 10) * 4, 2, 'rgba(214,180,110,.85)'); break;
  }
}
// ---------- Ronin of a Thousand Swords (keeper_x): his own swords, cut from his pose art ----------
/* public/assets/units/keeper/keeper_lb_swords.webp: 7 cells of 96 x 192, every sword tip-down:
   0 Iron (silver longsword) · 1 Frost (ice blade) · 2 Storm (purple blade) · 3 Sun (gold blade) · 4 silver dagger ·
   5 curved blade · 6 the flaming Sun Sword (Sunfall). Until the strip has loaded the swords are simply left out. */
const RONIN_SWORDS = { im: null, asked: false };
function roninSwords() {
  if (!RONIN_SWORDS.asked && typeof Image !== 'undefined') {
    RONIN_SWORDS.asked = true; const im = new Image(); im.decoding = 'async'; im.src = unitSwordsPath('keeper_lb');
    im.decode().then(() => { RONIN_SWORDS.im = im; }, e => console.error('[art] could not load the Ronin swords', e));
  }
  return RONIN_SWORDS.im;
}
const INK = '#1d1216';
const clampQ = v => v < 0 ? 0 : v > 1 ? 1 : v;
/* Sword `cell` from his strip, h tall, its tip at (0, 0) pointing down (+y). */
function blade(c, cell, h) {
  const im = roninSwords(); if (!im) return;
  c.drawImage(im, cell * 96, 0, 96, 192, -h / 4, -h * 0.985, h / 2, h);
}
/* A cel flame tongue standing on (x, y), h tall, w wide; two tones and a dark outline (no face, no glow). */
function celFlame(c, x, y, w, h, i) {
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = Math.max(1, w * 0.2);
  c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x - w * 0.55, y - h * 0.55, x + (i % 2 ? 1 : -1) * w * 0.12, y - h); c.quadraticCurveTo(x + w * 0.55, y - h * 0.5, x + w / 2, y); c.closePath();
  c.stroke(); c.fillStyle = i % 2 ? '#e0402a' : '#ff8a1f'; c.fill();
  c.beginPath(); c.moveTo(x - w * 0.22, y); c.quadraticCurveTo(x - w * 0.2, y - h * 0.4, x, y - h * 0.62); c.quadraticCurveTo(x + w * 0.2, y - h * 0.38, x + w * 0.22, y); c.closePath(); c.fillStyle = '#ffd166'; c.fill();
}
/* A cross-slash flash: two strokes, dark outline under a bright core. */
function crossSlash(c, x, y, r, col) {
  c.lineCap = 'round';
  for (const [lw, cl] of [[5, INK], [2.6, col], [1.1, '#ffffff']]) { c.strokeStyle = cl; c.lineWidth = lw; c.beginPath(); c.moveTo(x - r, y - r * 0.8); c.lineTo(x + r, y + r * 0.8); c.moveTo(x + r, y - r * 0.8); c.lineTo(x - r, y + r * 0.8); c.stroke(); }
}
function diamond(c, x, y, r, col) { c.beginPath(); c.moveTo(x, y - r * 1.4); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.4); c.lineTo(x - r, y); c.closePath(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); c.fillStyle = col; c.fill(); }
const EDGE_CELLS = [0, 1, 2, 3], EDGE_COLS = ['#cfd6dc', '#5ad7ff', '#b97aff', '#ffb347'];   // Iron, Frost, Storm, Sun
/* Basic attack: a golden-crimson Sun Sword crescent with flame tongues and sparks, at the target, turned toward it. */
function roninSlash(c, f, k) {
  roninSwords();   // his basic attacks come first: start fetching the swords his skills use
  c.translate(f.x, f.y); c.rotate(f.ang); c.globalAlpha = 1 - k * k;
  const R = 20 + k * 7, a0 = -1.65, a1 = a0 + clampQ(k * 3.2) * 3.1, N = 14, pts = [];
  for (let s = 0; s <= N; s++) { const a = a0 + (a1 - a0) * s / N, th = R * 0.36 * Math.sin(Math.PI * s / N); pts.push([a, th]); }
  const band = (r0, f0) => { c.beginPath(); pts.forEach(([a], s) => { const x = Math.cos(a) * r0 - 6, y = Math.sin(a) * r0; s ? c.lineTo(x, y) : c.moveTo(x, y); }); for (let s = N; s >= 0; s--) { const [a, th] = pts[s], r = r0 - th * f0; c.lineTo(Math.cos(a) * r - 6, Math.sin(a) * r); } c.closePath(); };
  c.lineJoin = 'round';
  band(R, 1); c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(); c.fillStyle = '#e0402a'; c.fill();   // crimson body
  band(R, 0.55); c.fillStyle = '#ffcf4a'; c.fill();                                                     // golden edge
  band(R, 0.18); c.fillStyle = '#fff6d8'; c.fill();                                                     // bright rim
  for (let s = 3; s < N; s += 3) {   // flame tongues licking off the outer edge
    const [a] = pts[s], h = 8 * (1 - k) + 3, bx = Math.cos(a) * R - 6, by = Math.sin(a) * R;
    c.save(); c.translate(bx, by); c.rotate(a + Math.PI / 2); celFlame(c, 0, 0, 6, h, s); c.restore();
  }
  for (let i = 0; i < 6; i++) { const a = a0 + i * 0.55 + k * 0.6, d = R + 3 + k * 16; diamond(c, Math.cos(a) * d - 6, Math.sin(a) * d, 1.8 * (1 - k) + 0.6, i % 2 ? '#ffd166' : '#ff8a1f'); }
}
/* Thousand Edges: his Iron, Frost, Storm and Sun swords rise above him, then plunge onto the target one after
   another, each with a cross-slash where it lands. */
function roninEdges(c, f, k) {
  let tx = f.x, ty = f.y; if (f.e && f.e.hp > 0) [tx, ty] = pathPos(f.e.d);
  const H = 40;
  for (let i = 0; i < f.n; i++) {
    const dl = f.n > 1 ? i / (f.n - 1) * 0.5 : 0, q = clampQ((k - dl) / 0.5); if (q <= 0) continue;
    const cell = EDGE_CELLS[i % 4], col = EDGE_COLS[i % 4], hx = f.x0 + (i - (f.n - 1) / 2) * 7, hy = f.y0 - 34 - (i % 3) * 7, lx = tx + (i % 3 - 1) * 8, ly = ty + 4;
    c.save();
    if (q < 0.35) {          // rise
      const r = q / 0.35, e = 1 - (1 - r) * (1 - r);
      c.globalAlpha = Math.min(1, r * 3); c.translate(hx, f.y0 + 6 + (hy - f.y0 - 6) * e); blade(c, cell, H);
    } else if (q < 0.62) {   // plunge, tip first
      const r = (q - 0.35) / 0.27, e = r * r, x = hx + (lx - hx) * e, y = hy + (ly - hy) * e;
      c.strokeStyle = 'rgba(255,246,216,.75)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx + (x - hx) * 0.4, hy + (y - hy) * 0.4 - H * 0.5); c.lineTo(x, y - H * 0.5); c.stroke();
      c.translate(x, y); c.rotate(Math.atan2(ly - hy, lx - hx) - Math.PI / 2); blade(c, cell, H);
    } else {                 // stuck in the road, a cross-slash, then gone
      const b = (q - 0.62) / 0.38; c.globalAlpha = 1 - b * b;
      c.save(); c.translate(lx, ly); c.rotate((i % 3 - 1) * 0.12); blade(c, cell, H); c.restore();
      if (b < 0.6) { c.globalAlpha = 1 - b / 0.6; crossSlash(c, lx, ly - 8, 7 + b * 10, col); for (let j = 0; j < 4; j++) { const a = j * 1.571 + 0.785 + i, d = 4 + b * 18; diamond(c, lx + Math.cos(a) * d, ly - 8 + Math.sin(a) * d, 1.6, col); } }
    }
    c.restore();
  }
}
/* Sunfall: his Sun Sword, very big, falls tip-first out of the sky into the target and stays stuck in the road while
   it fades. The landing shakes the screen and throws one ring of dust. */
function roninSunfall(c, f, k) {
  const x = f.x, y = f.y + 6, H = Math.min(200, Math.max(110, y + Head.units - 6)), land = 0.3;   // as big as the room above the target allows (a raider on the top road)
  if (k < land) {
    const r = k / land, e = r * r, ty = y - 320 * (1 - e);
    c.globalAlpha = 0.2 + r * 0.35; c.fillStyle = INK; c.beginPath(); c.ellipse(x, y, 34 * (0.3 + r), 10 * (0.3 + r), 0, 0, 7); c.fill();   // its shadow grows
    c.globalAlpha = 1; c.save(); c.translate(x, ty); blade(c, 6, H); c.restore();
    return;
  }
  const b = (k - land) / (1 - land), fade = b < 0.6 ? 1 : 1 - (b - 0.6) / 0.4;
  if (!f._shook) { f._shook = 1; Shared.uiShake = Math.max(Shared.uiShake || 0, 0.55); }
  const q = clampQ(b * 2.2);   // one ring of dust
  if (q < 1) { c.globalAlpha = 1 - q; c.lineWidth = 6 * (1 - q) + 2; c.strokeStyle = INK; c.beginPath(); c.ellipse(x, y, f.r * (0.2 + q * 0.8), f.r * (0.08 + q * 0.32), 0, 0, 7); c.stroke(); c.lineWidth = 3 * (1 - q) + 1; c.strokeStyle = '#ffe58a'; c.stroke(); }
  c.globalAlpha = fade; c.save(); c.translate(x, y + H * 0.06); blade(c, 6, H); c.restore();   // stuck, its tip in the road
  if (b < 0.2) { const r = b / 0.2; c.globalAlpha = (1 - r) * 0.85; c.fillStyle = '#fff6d8'; c.beginPath(); c.ellipse(x, y - 4, 50 * (0.5 + r), 18 * (0.5 + r), 0, 0, 7); c.fill(); }   // impact flash
}
/* Rain of Blades: one of his swords falls straight down onto each raider (pts, at most 28), slashes, and stays stuck
   in the ground for a moment. */
function roninRain(c, f, k) {
  const H = 44;
  f.pts.forEach(([x, y], j) => {
    const dl = (j % 7) * 0.05, q = clampQ((k - dl) / 0.6); if (q <= 0) return;
    const cell = j % 6, col = EDGE_COLS[j % 4], fall = 0.42;
    c.save();
    if (q < fall) {
      const r = q / fall, e = r * r, sy = y + 4 - 160 * (1 - e);
      c.strokeStyle = col; c.globalAlpha = 0.7; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, sy - H - 50); c.lineTo(x, sy - H); c.stroke();
      c.globalAlpha = 1; c.translate(x, sy); blade(c, cell, H);
    } else {
      const b = (q - fall) / (1 - fall); c.globalAlpha = b < 0.7 ? 1 : 1 - (b - 0.7) / 0.3;
      c.save(); c.translate(x, y + 4); c.rotate((j % 3 - 1) * 0.14); blade(c, cell, H); c.restore();
      if (b < 0.4) { c.globalAlpha = 1 - b / 0.4; crossSlash(c, x, y - 8, 6 + b * 14, col); }
    }
    c.restore();
  });
}
function drawFx(c, f, t, opt) {
  if (f._gl || f.eye && f._gl == null && f.t > f.d - 0.03) return;   // the light engine draws this one (its first frame comes a moment later)
  const k = 1 - f.t / f.d; // progress 0..1
  c.save();
  switch (f.k) {
    case 'shbreak': {   // a shield shatters: shards in its colour fly out
      c.strokeStyle = SH_HEX[f.c] || '#fff'; c.lineWidth = 2; c.globalAlpha = 1 - k; c.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3, r0 = 6 + 16 * k, r1 = r0 + 5; c.beginPath(); c.moveTo(f.x + Math.cos(a) * r0, f.y - 8 + Math.sin(a) * r0); c.lineTo(f.x + Math.cos(a) * r1, f.y - 8 + Math.sin(a) * r1); c.stroke(); }
      break;
    }
    case 'proj': {
      const P = projPose(f, k), x2 = P.x2, y2 = P.y2;
      if (drawLbProj(c, f, P, t, k)) break;
      if (!(opt && opt.noHead)) { c.translate(P.x, P.y); c.scale(P.sc, P.sc); projHead(c, f, P.ang, t, k); }
      c.restore(); c.save();
      if (f.p === 'zap' && k < 0.7) { c.strokeStyle = '#e8f8ff'; c.lineWidth = f.big ? 3 : 2; c.beginPath(); c.moveTo(f.x1, f.y1); for (let i = 1; i < 6; i++) c.lineTo(f.x1 + (x2 - f.x1) * i / 6 + (Math.random() - 0.5) * 10, f.y1 + (y2 - f.y1) * i / 6 + (Math.random() - 0.5) * 10); c.lineTo(x2, y2); c.stroke(); }
      if (k > 0.85 && (f.p === 'oil' || f.p === 'meteor' || f.p === 'fire' || f.p === 'spit' || f.p === 'gust' || f.p === 'star' || f.p === 'ember' || f.p === 'breath' || f.p === 'sunfire' || f.p === 'icebreath' || f.p === 'bluefire')) { const col = f.p === 'icebreath' || f.p === 'bluefire' ? '110,190,255' : f.p === 'spit' ? '207,232,169' : f.p === 'gust' ? '120,230,210' : f.p === 'star' || f.p === 'sunfire' ? '255,215,110' : '255,138,31'; c.fillStyle = 'rgba(' + col + ',.55)'; c.beginPath(); c.arc(x2, y2, (f.p === 'meteor' ? 26 : 16) * (k - 0.7) * 3, 0, 7); F(c); }
      break;
    }
    case 'slash': {
      if (f.u === 'keeper_x') { roninSlash(c, f, k); break; }   // Ronin of a Thousand Swords: the Sun Sword cleave
      if (drawLbSlash(c, f, t, k)) break;                        // Melee Limit Breakers: their own cel attacks
      if (f.tier >= 3) { const col = f.tier === 4 ? '255,215,110' : '200,150,255'; c.save(); c.translate(f.x, f.y); c.rotate(f.ang); c.globalAlpha = 1 - k; c.strokeStyle = 'rgba(' + col + ',.55)'; c.lineWidth = 9 - k * 5; c.beginPath(); c.arc(-4, 0, 18 + k * 8, -1.4 + k * 1.2, 1.1 + k * 1.2); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.stroke(); for (let i = 0; i < 6; i++) { const aa = i * 1.05 + k * 2, d = 6 + k * 22; c.fillStyle = 'rgba(' + col + ',1)'; c.beginPath(); c.arc(Math.cos(aa) * d, Math.sin(aa) * d, 1.8 * (1 - k) + 0.4, 0, 7); c.fill(); } c.restore(); }
      c.translate(f.x, f.y); c.rotate(f.ang);
      const col = f.u === 'lance' ? '#ffd84d' : f.u === 'shield' ? '#a5e6a8' : f.u === 'lava' ? '#ff8a3d' : f.u === 'golem' ? '#c7ccd1' : '#ffffff';
      c.globalAlpha = 1 - k;
      if (f.u === 'fox' || f.u === 'lion' || f.u === 'tiger') { const big = f.u === 'fox' ? 1 : 1.6; for (let i = -1; i <= 1; i++) ln(c, -8 * big, i * 4 * big - 6 * big + k * 8 * big, 6 * big, i * 4 * big + 2 * big + k * 8 * big, '#fff', (f.big ? 3 : 2) * big - k); }
      else if (f.u === 'blaze_x') { c.strokeStyle = '#2f8cff'; c.lineWidth = 7 - k * 3; c.beginPath(); c.arc(-4, 0, 16 + k * 14, -1.5 + k, 1.3 + k); c.stroke(); c.strokeStyle = '#bfe6ff'; c.lineWidth = 2.4; c.stroke(); }   // Blue Flame Sword Master
      else if (f.u === 'blaze') { c.strokeStyle = '#ff8a1f'; c.lineWidth = 6 - k * 3; c.beginPath(); c.arc(-4, 0, 14 + k * 12, -1.4 + k, 1.2 + k); c.stroke(); c.strokeStyle = '#ffd166'; c.lineWidth = 2; c.stroke(); }
      else if (f.u === 'master') { c.strokeStyle = '#e9d7ff'; c.lineWidth = 4 - k * 2; c.beginPath(); c.arc(0, 0, 10 + k * 14, k * 6, k * 6 + 4.5); c.stroke(); }
      else if (f.u === 'shield' || f.u === 'golem' || f.u === 'lava' || f.u === 'crystal') { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 4, 6 + k * 16, 3 + k * 6, 0, 0, 7); c.stroke(); for (let i = 0; i < 4; i++) circ(c, -8 + i * 5, 2 - k * 10, 1.6, '#b98d52'); }
      else if (f.u === 'lance') { ln(c, -30 + k * 20, 0, 6 + k * 6, 0, col, 4); pth(c, [14, 0, 6, -5, 6, 5]); c.fillStyle = col; F(c); }
      else {
        const arcs = f.u === 'twin' ? 2 : 1;
        for (let i = 0; i < arcs; i++) { c.strokeStyle = col; c.lineWidth = (f.big ? 4 : 2.6) - k * 1.5; c.beginPath(); c.arc(-6 + i * 4, i * 4 - 2, 12 + i * 2, -1.2 + k * 0.8, 0.9 + k * 0.8); c.stroke(); }
      }
      break;
    }
    case 'arc': { c.globalAlpha = f.t / f.d; c.strokeStyle = f.c; c.lineWidth = 2; c.beginPath(); c.moveTo(f.x1, f.y1); const mx = (f.x1 + f.x2) / 2 + (Math.random() - 0.5) * 12, my = (f.y1 + f.y2) / 2 + (Math.random() - 0.5) * 12; c.lineTo(mx, my); c.lineTo(f.x2, f.y2); c.stroke(); break; }
    case 'burst': {
      c.globalAlpha = 1 - k; c.strokeStyle = f.c; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + k * 0.8), 0, 7); c.stroke();
      const col = f.u === 'blaze_x' ? '#4aa8ff' : f.u === 'blaze' || f.u === 'fire' || f.u === 'cauldron' || f.u === 'lava' || f.u === 'slime' || f.u === 'dragon' || f.u === 'sundragon' ? '#ff8a1f' : f.u === 'golem' ? '#9aa0a8' : f.u === 'master' ? '#e9d7ff' : f.u === 'sword' ? '#fff' : '#fff2d6';
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + k; circ(c, f.x + Math.cos(a) * f.r * k, f.y + Math.sin(a) * f.r * k * 0.7, 3 * (1 - k) + 1, col); }
      if (f.u === 'master') { c.strokeStyle = 'rgba(127,224,224,.8)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(f.x, f.y, f.r * 0.3 * (i + 1) * (0.5 + k), k * 10 + i, k * 10 + i + 4); c.stroke(); } }
      break;
    }
    case 'flurry': c.globalAlpha = 1 - k; for (let i = 0; i < 4; i++) { const a = i * 0.8 + k * 3; ln(c, f.x - Math.cos(a) * 14, f.y - Math.sin(a) * 14, f.x + Math.cos(a) * 14, f.y + Math.sin(a) * 14, '#fff', 2.2); } break;
    case 'frost': c.globalAlpha = 1 - k * 0.8; c.fillStyle = 'rgba(191,233,255,.25)'; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); F(c); for (let i = 0; i < 8; i++) { const a = i * 0.785, rr = f.r * 0.7; c.save(); c.translate(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr); c.rotate(a); pth(c, [0, -6, 3, 0, 0, 6, -3, 0]); c.fillStyle = '#e6f7ff'; F(c); c.restore(); } break;
    case 'sandstorm': c.globalAlpha = 1 - k * 0.7; c.fillStyle = 'rgba(214,180,110,.25)'; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); F(c); for (let i = 0; i < 24; i++) { const a = i * 0.26 + k * 6, rr = f.r * ((i % 4) + 1) / 4; circ(c, f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * 0.6, 2.2, '#d6b46e'); } break;
    case 'crit': { c.translate(f.x, f.y - 6); c.globalAlpha = 1 - k; const r = 6 + k * 10; c.fillStyle = '#fff3c4'; c.beginPath(); for (let i = 0; i < 16; i++) { const aa = i * 0.3927, rr = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } c.closePath(); c.fill(); c.strokeStyle = f.c; c.lineWidth = 1.5; c.stroke(); c.font = '900 10px Rubik,sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; pillText(c, 'CRIT', 0, -r - 7 - k * 6, '#ff6a5a', 9); break; }
    case 'ulttxt': { const y = f.y - k * 14, sc = k < 0.12 ? 0.6 + k * 3.4 : 1; c.globalAlpha = Math.min(1, (1 - k) * 3); c.translate(f.x, y); c.scale(sc, sc); const ic = f.u && typeof iconCanvas === 'function' ? iconCanvas(f.u, 'ult') : null; pillText(c, f.n, ic ? 9 : 0, 0, f.c, 13, ic, true); break; }
    case 'ult_cuts': { c.globalAlpha = 1 - k; const P = f.bolt ? zigzag(f) : f.pts, CC = f.col || '200,150,255'; c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, col] of [[9, 'rgba(' + CC + ',.5)'], [3, '#fff']]) { c.strokeStyle = col; c.lineWidth = w * (1 - k * 0.5); c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
      P.slice(1).forEach(([x, y], i) => { const r = 7 + k * 6; c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.beginPath(); if (f.claw) { for (let j = -1; j <= 1; j++) { c.moveTo(x - r + j * 4, y - r); c.lineTo(x + r * 0.4 + j * 4, y + r); } } else { c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); } c.stroke(); c.fillStyle = 'rgba(' + CC + ',.7)'; c.beginPath(); c.arc(x, y, 4 * (1 - k) + 1, 0, 7); c.fill(); }); break; }
    case 'ult_cloud': { c.globalAlpha = Math.min(1, (1 - k) * 4, k * 8); const cx = f.x, cy = f.y - 46; for (const [dx, dy, r] of [[-22, 4, 13], [-8, -4, 16], [10, -2, 15], [24, 5, 12], [0, 8, 14]]) { c.fillStyle = '#3d4466'; c.beginPath(); c.arc(cx + dx, cy + dy, r, 0, 7); c.fill(); } c.fillStyle = 'rgba(120,140,200,.5)'; c.beginPath(); c.arc(cx - 6, cy - 8, 9, 0, 7); c.fill(); if (Math.sin(t * 30) > 0.6) { c.strokeStyle = '#e8f8ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + 4, cy + 10); c.lineTo(cx - 2, cy + 20); c.lineTo(cx + 3, cy + 20); c.lineTo(cx - 4, cy + 32); c.stroke(); } break; }
    case 'ult_roar': { for (let i = 0; i < 4; i++) { const q = Math.max(0, Math.min(1, k * 1.4 - i * 0.12)); c.globalAlpha = (1 - q) * 0.9; c.strokeStyle = i % 2 ? '#ffd86b' : '#fff3d1'; c.lineWidth = 6 - i; c.beginPath(); c.arc(f.x, f.y, f.r * q, 0, 7); c.stroke(); }
      c.globalAlpha = 1 - k; c.strokeStyle = '#ffd86b'; c.lineWidth = 2.4; for (let i = 0; i < 12; i++) { const aa = i * 0.5236, r0 = 18 + k * 30; c.beginPath(); c.moveTo(f.x + Math.cos(aa) * r0, f.y + Math.sin(aa) * r0); c.lineTo(f.x + Math.cos(aa) * (r0 + 12), f.y + Math.sin(aa) * (r0 + 12)); c.stroke(); } break; }
    case 'ult_crescent': { c.globalAlpha = 1 - k * k; const q = Math.min(1, k * 3); ln(c, f.x0, f.y0, f.x0 + (f.x - f.x0) * q, f.y0 + (f.y - f.y0) * q, 'rgba(255,233,160,.8)', 8 * (1 - k));
      c.save(); c.translate(f.x, f.y); c.rotate(-0.6 + k * 1.2); const R = f.r * (0.35 + q * 0.65);
      c.fillStyle = 'rgba(255,240,190,.35)'; c.beginPath(); c.arc(0, 0, R * 1.08, 0, 7); c.fill();
      c.fillStyle = '#ffe58a'; c.beginPath(); c.arc(0, 0, R, 0.5, Math.PI * 2 - 0.5); c.arc(R * 0.42, -R * 0.08, R * 0.82, Math.PI * 2 - 0.95, 0.95, true); c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.restore(); break; }
    case 'ult_map': { c.globalAlpha = Math.min(1, (1 - k) * 2.5); c.strokeStyle = 'rgba(255,229,138,.85)'; c.lineWidth = 1.6; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(f.x, f.y - 20); f.pts.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); c.setLineDash([]);
      f.pts.forEach(([x, y], i) => { c.save(); c.translate(x, y); c.rotate(t * 2 + i); c.fillStyle = '#ffe58a'; pth(c, [0, -5, 1.4, -1.4, 5, 0, 1.4, 1.4, 0, 5, -1.4, 1.4, -5, 0, -1.4, -1.4]); c.fill(); c.restore(); });
      c.save(); c.translate(f.x, f.y - 20); c.rotate(t); c.strokeStyle = 'rgba(242,193,78,.9)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 26 + k * 10, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { c.rotate(0.5236); c.beginPath(); c.moveTo(0, 26 + k * 10); c.lineTo(0, 31 + k * 10); c.stroke(); } c.restore(); break; }
    case 'fallstar': { const sx = f.x + 50, sy = f.y - 160, q = Math.min(1, k * 1.8), x = sx + (f.x - sx) * q, y = sy + (f.y - sy) * q;
      if (q < 1) { c.strokeStyle = 'rgba(255,229,138,.7)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 18, y - 55); c.lineTo(x, y); c.stroke(); c.save(); c.translate(x, y); c.rotate(t * 10); c.fillStyle = '#fff3c4'; pth(c, [0, -7, 2, -2, 7, 0, 2, 2, 0, 7, -2, 2, -7, 0, -2, -2]); c.fill(); c.restore(); }
      else { const b = (k - 0.55) / 0.45; c.globalAlpha = 1 - b; c.fillStyle = 'rgba(255,229,138,.6)'; c.beginPath(); c.arc(f.x, f.y, 10 + b * 26, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); } break; }
    case 'muzzle': { c.translate(f.x, f.y); c.rotate(f.ang); const b = f.big ? 1.6 : 1; c.globalAlpha = 1 - k;
      c.fillStyle = 'rgba(255,200,90,.85)'; c.beginPath(); c.moveTo(0, -3 * b); c.lineTo(14 * b * (1 - k * 0.4), 0); c.lineTo(0, 3 * b); c.lineTo(4 * b, 0); c.closePath(); c.fill(); circ(c, 2, 0, 3.2 * b * (1 - k * 0.5), '#fff6d8');
      c.fillStyle = 'rgba(210,205,200,' + (0.55 * (1 - k)) + ')'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(4 + i * 4 + k * 8, -k * 6 - i, (2.5 + k * 5) * b * 0.8, 0, 7); c.fill(); } break; }
    case 'ult_beam': { c.translate(f.x, f.y); c.rotate(f.ang); const w = 16 * (1 - k * 0.7) * (f.len ? 0.7 : 1), L = f.len || 640, bc = f.col || '255,215,110'; c.globalAlpha = 1 - k * k;
      const gg = c.createLinearGradient(0, -w, 0, w); gg.addColorStop(0, 'rgba(' + bc + ',0)'); gg.addColorStop(0.5, 'rgba(' + bc + ',.95)'); gg.addColorStop(1, 'rgba(' + bc + ',0)'); c.fillStyle = gg; c.fillRect(0, -w, L, w * 2);
      c.fillStyle = '#fffbe8'; c.fillRect(0, -w * 0.22, L, w * 0.44); for (let i = 0; i < 10; i++) { const px = ((i * 71 + k * 400) % L); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(px, Math.sin(i * 3 + k * 20) * w * 0.7, 1.6, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,240,190,.8)'; c.beginPath(); c.arc(0, 0, 10 + k * 10, 0, 7); c.fill(); break; }
    case 'ult_spikes': { c.globalAlpha = Math.min(1, (1 - k) * 3); const q = Math.min(1, k * 5);
      for (const [x, y] of f.pts) for (let j = -1; j <= 1; j++) { const h = (14 - Math.abs(j) * 5) * q; c.fillStyle = j ? '#7fe3f5' : '#c8f6ff'; c.beginPath(); c.moveTo(x + j * 5 - 3, y + 3); c.lineTo(x + j * 5 + j * 2, y + 3 - h); c.lineTo(x + j * 5 + 3, y + 3); c.closePath(); c.fill(); c.strokeStyle = '#2a6a80'; c.lineWidth = 1; c.stroke(); }
      c.strokeStyle = 'rgba(150,240,255,' + (1 - k) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, 20 + k * 60, 0, 7); c.stroke(); break; }
    // the Ronin's swords reach above the board on the top road: drawn on the board and on the room above it (headroom.js)
    case 'ronin_edges': roninEdges(c, f, k); Head.draw(c2 => roninEdges(c2, f, k)); break;
    case 'ult_sunfall': roninSunfall(c, f, k); Head.draw(c2 => roninSunfall(c2, f, k)); break;
    case 'rain_blades': roninRain(c, f, k); Head.draw(c2 => roninRain(c2, f, k)); break;
    case 'ult_inferno': { const q = Math.min(1, k * 2.5), B = f.u === 'blaze_x'; c.globalAlpha = 1 - k * k;   // B: the Blue Flame Sword Master's fire is blue
      ln(c, f.x0, f.y0, f.x0 + (f.x - f.x0) * q, f.y0 + (f.y - f.y0) * q, B ? 'rgba(60,150,255,.85)' : 'rgba(255,140,40,.85)', 10 * (1 - k));
      const R = f.r * (0.3 + q * 0.7); const gg = c.createRadialGradient(f.x, f.y, R * 0.2, f.x, f.y, R); gg.addColorStop(0, B ? 'rgba(225,245,255,.9)' : 'rgba(255,240,180,.9)'); gg.addColorStop(0.5, B ? 'rgba(60,150,255,.6)' : 'rgba(255,140,40,.6)'); gg.addColorStop(1, B ? 'rgba(20,60,200,0)' : 'rgba(200,40,20,0)'); c.fillStyle = gg; c.beginPath(); c.arc(f.x, f.y, R, 0, 7); c.fill();
      for (let i = 0; i < 10; i++) { const aa = i * 0.628 + k, rr = R * 0.75, px = f.x + Math.cos(aa) * rr, py = f.y + Math.sin(aa) * rr * 0.6, h = 18 * (1 - k) + 6; c.fillStyle = B ? (i % 2 ? '#bfe6ff' : '#2f8cff') : i % 2 ? '#ffd166' : '#ff6a1f'; c.beginPath(); c.moveTo(px - 4, py); c.quadraticCurveTo(px - 2, py - h * 0.6, px, py - h); c.quadraticCurveTo(px + 2, py - h * 0.6, px + 4, py); c.closePath(); c.fill(); }
      c.strokeStyle = B ? '#e6f6ff' : '#fff3c4'; c.lineWidth = 3 * (1 - k); c.beginPath(); c.arc(f.x, f.y, R, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); break; }
    case 'ult_nova': { const R = 30 + k * 520; c.globalAlpha = 1 - k; const gg = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, R); gg.addColorStop(0, 'rgba(255,255,240,1)'); gg.addColorStop(0.3, 'rgba(255,220,120,.85)'); gg.addColorStop(0.7, 'rgba(255,140,40,.4)'); gg.addColorStop(1, 'rgba(255,100,20,0)'); c.fillStyle = gg; c.beginPath(); c.arc(f.x, f.y, R, 0, 7); c.fill();
      c.save(); c.translate(f.x, f.y); c.rotate(k * 2); c.fillStyle = 'rgba(255,240,180,.7)'; for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(-4, 20); c.lineTo(0, 20 + R * 0.9); c.lineTo(4, 20); c.closePath(); c.fill(); } c.restore();
      c.strokeStyle = '#fff3c4'; c.lineWidth = 6 * (1 - k); c.beginPath(); c.arc(f.x, f.y, R * 0.55, 0, 7); c.stroke(); break; }
    case 'roar': c.globalAlpha = 1 - k; for (let i = 0; i < 3; i++) { c.strokeStyle = i % 2 ? '#f0c060' : '#fff3d1'; c.lineWidth = 4 - i; c.beginPath(); c.arc(f.x, f.y, f.r * (0.25 + k * 0.75) * (1 - i * 0.2), 0, 7); c.stroke(); } break;
    case 'chime': c.globalAlpha = 1 - k * 0.8; c.fillStyle = 'rgba(255,217,138,.18)'; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); c.strokeStyle = '#f2b705'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const aa = i * 0.524 + k; ln(c, f.x + Math.cos(aa) * f.r * 0.82, f.y + Math.sin(aa) * f.r * 0.82, f.x + Math.cos(aa) * f.r * 0.92, f.y + Math.sin(aa) * f.r * 0.92, '#f2b705', 2); } ln(c, f.x, f.y, f.x + Math.cos(k * 6) * f.r * 0.6, f.y + Math.sin(k * 6) * f.r * 0.6, '#f2b705', 3); break;
    case 'sky': { c.globalAlpha = 1 - k; c.strokeStyle = '#fff'; c.lineWidth = f.big ? 6 : 4; if (f.big) { c.shadowColor = '#9fd8ff'; c.shadowBlur = 12; } c.beginPath(); let px = f.x + 10, py = 0; c.moveTo(px, py); for (let i = 1; i <= 6; i++) { px = f.x + (Math.random() - 0.5) * 18; py = f.y * i / 6; c.lineTo(px, py); } c.lineTo(f.x, f.y); c.stroke(); c.fillStyle = 'rgba(232,248,255,.5)'; c.beginPath(); c.arc(f.x, f.y, 20, 0, 7); F(c); break; }
    case 'charge': c.globalAlpha = 1 - k; ln(c, f.x1, f.y1, f.x1 + (f.x2 - f.x1) * Math.min(1, k * 2), f.y1 + (f.y2 - f.y1) * Math.min(1, k * 2), '#ffd84d', 6); circ(c, f.x2, f.y2, 14 * k + 4, 'rgba(255,216,77,.5)'); break;
    case 'coins': for (let i = 0; i < f.n; i++) { const a = -1.57 + (i - (f.n - 1) / 2) * 0.5; circ(c, f.x + Math.cos(a) * k * 26, f.y - 20 + Math.sin(a) * k * 26 + k * k * 20, 3.4, '#f2b705'); } break;
    case 'pop': c.globalAlpha = 1 - k; { const col = CLS_HEX[f.cls] || CLS_HEX.f, fleck = f.cls === 'v' ? '#b1e989' : f.cls === 'r' ? '#89857e' : '#3a2418'; for (let i = 0; i < (f.boss ? 14 : 7); i++) { const a = i * (6.283 / (f.boss ? 14 : 7)), d = k * (f.boss ? 50 : 18); circ(c, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, f.boss ? 4 : 2.4, i % 2 ? col : fleck); } } break;
    case 'sptxt': { c.globalAlpha = Math.min(1, (1 - k) * 2); const ic = f.u && typeof iconCanvas === 'function' ? iconCanvas(f.u, 'sp') : null; pillText(c, f.n + '!', f.x + (ic ? 7 : 0), f.y - k * 16, f.c, 11, ic); break; }
    default: if (!drawMythFx(c, f, k) && !drawLbFx(c, f, t, k) && !fx3(c, f, t, k)) fx2(c, f, t, k);
  }
  c.restore();
}
// ==ART END==

export { projPose, projHead, F, aimOf, circ, defShield, drawAtmosphere, drawCasts, inkPool, drawEnemy, drawEnvImage, drawFx, drawGroup, drawUnit, ell, fmtHp, fruit, ln, mythAura, pillText, pose, pth, rrp, shade, shadeGrad, shine, splitMark };
