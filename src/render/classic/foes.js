import { Shared } from '../../state/shared';
import { F, circ, ell, ln, pth, shade, shine } from './art.js';

// ==FOES== level themes for raiders. 0 = Oasis (cute fruit, art.js), 1 Dune Road citrus bandits, 2 Rock Canyon root gang,
// 3 Storm Plains pepper legion, 4 Iron Citadel iron harvest. Every raider covers its eye line with a band, a helmet or a visor. No eyes, no horns.
/* moved to S (src/state/shared.ts): THEME */
const FOE_NAMES = [
  ['Tomato & Berry', 'Carrot & Eggplant', 'Pumpkin & Potato', 'Pineapple & Melon'],
  ['Lemon Scout', 'Orange Raider', 'Grapefruit Brute', 'Melon Bruiser'],
  ['Radish Runner', 'Onion Guard', 'Beet Brawler', 'Yam Golem'],
  ['Chili Lancer', 'Pepper Soldier', 'Corn Knight', 'Broccoli Brute'],
  ['Coconut Sentry', 'Artichoke Knight', 'Durian Crusher', 'Iron Pumpkin']
];
// mood: 0 open and fanged (as before), 1 clenched teeth, 2 a frown, 3 a lopsided smirk. Raiders of one level differ in mood.
function foeMouth(c, x, y, w, fangs, open, mood) {
  const o = Shared.OUT; Shared.OUT = false;
  if (mood) {
    if (mood === 1) {
      c.fillStyle = '#3a0f0c'; c.beginPath(); c.roundRect ? c.roundRect(x - w * 0.8, y - w * 0.2, w * 1.6, w * 0.62, w * 0.18) : c.rect(x - w * 0.8, y - w * 0.2, w * 1.6, w * 0.62); c.fill();
      c.fillStyle = '#fff8ee'; for (let i = 0; i < 4; i++) c.fillRect(x - w * 0.68 + i * w * 0.35, y - w * 0.1, w * 0.3, w * 0.42);
      c.fillStyle = '#3a0f0c'; c.fillRect(x - w * 0.7, y + w * 0.08, w * 1.4, Math.max(0.6, w * 0.07));
    } else {
      c.strokeStyle = '#3a0f0c'; c.lineWidth = Math.max(1, w * 0.26); c.lineCap = 'round'; c.beginPath();
      if (mood === 2) c.arc(x, y + w * 0.75, w * 0.7, Math.PI + 0.6, Math.PI * 2 - 0.6);
      else { c.moveTo(x - w * 0.6, y + w * 0.15); c.quadraticCurveTo(x + w * 0.15, y + w * 0.5, x + w * 0.7, y - w * 0.2); }
      c.stroke();
      if (fangs) { c.fillStyle = '#fff8ee'; const fy = mood === 2 ? y + w * 0.12 : y + w * 0.22; for (const sx of [-0.34, 0.3]) { c.beginPath(); c.moveTo(x + sx * w - w * 0.11, fy); c.lineTo(x + sx * w + w * 0.11, fy); c.lineTo(x + sx * w, fy - w * 0.3); c.closePath(); c.fill(); } }
    }
    Shared.OUT = o; return;
  }
  c.fillStyle = '#3a0f0c'; c.beginPath(); c.moveTo(x - w, y - w * 0.1); c.quadraticCurveTo(x, y - w * (0.55 + open * 0.2), x + w, y - w * 0.1); c.quadraticCurveTo(x + w * 0.7, y + w * (0.55 + open * 0.5), x, y + w * (0.6 + open * 0.5)); c.quadraticCurveTo(x - w * 0.7, y + w * (0.55 + open * 0.5), x - w, y - w * 0.1); c.fill();
  c.fillStyle = '#c94a5a'; c.beginPath(); c.ellipse(x, y + w * (0.38 + open * 0.3), w * 0.42, w * 0.16, 0, 0, 7); c.fill();
  c.fillStyle = '#fff8ee';
  const n = fangs ? 2 : 3;
  for (let i = 0; i < n; i++) { const fx = fangs ? x + (i ? 1 : -1) * w * 0.5 : x - w * 0.5 + i * w * 0.5; const fh = fangs ? w * 0.48 : w * 0.26; c.beginPath(); c.moveTo(fx - w * 0.16, y - w * 0.22); c.lineTo(fx + w * 0.16, y - w * 0.22); c.lineTo(fx, y - w * 0.22 + fh); c.closePath(); c.fill(); }
  Shared.OUT = o;
}
function foeArm(c, s, r, col, hand) { ell(c, s * r * 0.98, r * 0.12, r * 0.18, r * 0.3, col, s * 0.5); circ(c, s * r * 1.12, r * 0.38, r * 0.22, hand || col); }
function bandana(c, r, col, wide) {
  const y1 = -r * 0.46, y2 = -r * 0.02, w = r * (wide || 1.02);
  c.fillStyle = col; c.beginPath(); c.moveTo(-w, y1 + r * 0.08); c.quadraticCurveTo(0, y1 - r * 0.1, w, y1 + r * 0.08); c.lineTo(w * 0.98, y2); c.quadraticCurveTo(0, y2 - r * 0.12, -w * 0.98, y2); c.closePath(); F(c);
  c.fillStyle = shade(col, 0.75); pth(c, [w * 0.9, y1 + r * 0.1, w * 1.35, y1 - r * 0.15, w * 1.25, y1 + r * 0.25]); F(c); pth(c, [w * 0.9, y2 - r * 0.05, w * 1.4, y2 + r * 0.2, w * 1.15, y2 + r * 0.32]); F(c);
  const o = Shared.OUT; Shared.OUT = false; c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * r * 0.36, (y1 + y2) / 2, r * 0.06, 0, 7); c.fill(); } Shared.OUT = o;
}
function rockCap(c, r) {
  c.fillStyle = '#8f8576'; pth(c, [-r * 1.02, -r * 0.02, -r * 0.95, -r * 0.62, -r * 0.6, -r * 1.02, -r * 0.1, -r * 1.12, r * 0.45, -r * 1.05, r * 0.92, -r * 0.7, r * 1.02, -r * 0.02, r * 0.5, -r * 0.12, 0, -r * 0.06, -r * 0.5, -r * 0.12]); F(c);
  const o = Shared.OUT; Shared.OUT = false; c.fillStyle = 'rgba(255,255,255,.22)'; pth(c, [-r * 0.6, -r * 0.92, -r * 0.1, -r * 1.02, -r * 0.3, -r * 0.7]); c.fill(); c.strokeStyle = 'rgba(40,30,20,.45)'; c.lineWidth = r * 0.06; c.beginPath(); c.moveTo(-r * 0.2, -r * 0.95); c.lineTo(r * 0.05, -r * 0.55); c.lineTo(-r * 0.1, -r * 0.3); c.stroke(); Shared.OUT = o;
}
function rockPads(c, r) { for (const s of [-1, 1]) { c.fillStyle = '#7d7466'; pth(c, [s * r * 0.7, -r * 0.05, s * r * 1.2, -r * 0.25, s * r * 1.32, r * 0.15, s * r * 1.05, r * 0.4, s * r * 0.72, r * 0.3]); F(c); } }
function ironHelm(c, r, col, trim, crest) {
  col = col || '#8c959d';
  c.fillStyle = col; c.beginPath(); c.moveTo(-r * 1.0, r * 0.02); c.lineTo(-r * 1.0, -r * 0.5); c.quadraticCurveTo(-r * 0.9, -r * 1.12, 0, -r * 1.16); c.quadraticCurveTo(r * 0.9, -r * 1.12, r * 1.0, -r * 0.5); c.lineTo(r * 1.0, r * 0.02); c.quadraticCurveTo(0, -r * 0.1, -r * 1.0, r * 0.02); c.closePath(); F(c);
  const o = Shared.OUT; Shared.OUT = false;
  c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(-r * 0.45, -r * 0.72, r * 0.16, r * 0.3, -0.4, 0, 7); c.fill();
  c.fillStyle = shade(col, 0.7); c.fillRect(-r * 0.08, -r * 1.12, r * 0.16, r * 1.05);
  c.fillStyle = trim || '#5a6270'; c.beginPath(); c.moveTo(-r * 1.0, -r * 0.04); c.quadraticCurveTo(0, -r * 0.18, r * 1.0, -r * 0.04); c.lineTo(r * 1.0, r * 0.06); c.quadraticCurveTo(0, -r * 0.06, -r * 1.0, r * 0.06); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; for (const x of [-0.7, -0.35, 0.35, 0.7]) { c.beginPath(); c.arc(x * r, -r * 0.3, r * 0.05, 0, 7); c.fill(); }
  Shared.OUT = o;
  if (crest) { c.fillStyle = crest; c.beginPath(); c.ellipse(0, -r * 1.28, r * 0.2, r * 0.3, 0, 0, 7); F(c); const o2 = Shared.OUT; Shared.OUT = false; c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = r * 0.05; for (const k of [-0.08, 0.06]) { c.beginPath(); c.moveTo(k * r, -r * 1.05); c.lineTo(k * r * 1.5, -r * 1.48); c.stroke(); } Shared.OUT = o2; }
}
function chestPlate(c, r, col, trim) { c.fillStyle = col || '#aeb7bf'; pth(c, [-r * 0.62, r * 0.18, r * 0.62, r * 0.18, r * 0.52, r * 0.78, 0, r * 0.96, -r * 0.52, r * 0.78]); F(c); if (trim) { const o = Shared.OUT; Shared.OUT = false; c.fillStyle = trim; c.fillRect(-r * 0.62, r * 0.18, r * 1.24, r * 0.1); c.beginPath(); c.arc(0, r * 0.52, r * 0.12, 0, 7); c.fill(); Shared.OUT = o; } }
function spikedPads(c, r, col, trim) { for (const s of [-1, 1]) { c.fillStyle = col; c.beginPath(); c.ellipse(s * r * 0.98, -r * 0.02, r * 0.38, r * 0.28, s * 0.3, 0, 7); F(c); c.fillStyle = trim; for (const k of [-1, 0, 1]) { pth(c, [s * r * (0.92 + k * 0.08) - r * 0.08, -r * 0.24 + k * r * 0.12, s * r * (1.42 + k * 0.05), -r * 0.36 + k * r * 0.18, s * r * (0.95 + k * 0.08) + r * 0.08 * s, -r * 0.1 + k * r * 0.12]); F(c); } } }
function roundShield(c, r, col, trim) { circ(c, -r * 1.12, r * 0.35, r * 0.42, col); circ(c, -r * 1.12, r * 0.35, r * 0.16, trim); }
function club(c, r, col, metal) { c.save(); c.translate(r * 1.15, r * 0.3); c.rotate(-0.6); c.fillStyle = '#6b4423'; c.beginPath(); c.rect(-r * 0.07, -r * 0.9, r * 0.14, r * 0.95); F(c); if (metal) { circ(c, 0, -r * 0.95, r * 0.24, metal); c.fillStyle = metal; for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.78; pth(c, [Math.cos(a) * r * 0.2, -r * 0.95 + Math.sin(a) * r * 0.2, Math.cos(a) * r * 0.4, -r * 0.95 + Math.sin(a) * r * 0.4, Math.cos(a + 0.5) * r * 0.2, -r * 0.95 + Math.sin(a + 0.5) * r * 0.2]); F(c); } } else ell(c, 0, -r * 0.92, r * 0.2, r * 0.3, col || '#8a5a2b'); c.restore(); }
function spear(c, r) { c.save(); c.translate(r * 1.12, r * 0.4); c.rotate(-0.25); c.fillStyle = '#6b4423'; c.beginPath(); c.rect(-r * 0.05, -r * 1.7, r * 0.1, r * 2.1); F(c); c.fillStyle = '#cfd6dc'; pth(c, [-r * 0.14, -r * 1.65, 0, -r * 2.1, r * 0.14, -r * 1.65]); F(c); c.restore(); }
function crown(c, r) { c.fillStyle = '#f2c14e'; pth(c, [-r * 0.55, -r * 1.05, -r * 0.55, -r * 1.45, -r * 0.28, -r * 1.22, 0, -r * 1.55, r * 0.28, -r * 1.22, r * 0.55, -r * 1.45, r * 0.55, -r * 1.05]); F(c); const o = Shared.OUT; Shared.OUT = false; circ(c, 0, -r * 1.2, r * 0.07, '#e4572e'); Shared.OUT = o; }
function texture(c, r, fn) { c.save(); c.clip(); const o = Shared.OUT; Shared.OUT = false; fn(); Shared.OUT = o; c.restore(); }

const MOOD = (kind, v, boss) => boss ? 0 : [0, 1, 3, 2][(kind + (v ? 2 : 0)) % 4];
function drawFoe(c, kind, v, r, boss, t, th) {
  const lf = '#3f9b3a', s2 = v ? 0.9 : 1;
  const bossGear = () => { if (boss) crown(c, r); };
  if (th === 1) { // ---- Dune Road: citrus & melon bandits with desert bandanas
    const band = v ? '#3a4f9e' : '#c0392b';
    if (kind >= 1) { foeArm(c, -1, r, '#b9874f'); }
    if (kind === 0) { c.fillStyle = shade('#f2d531', s2); c.beginPath(); c.moveTo(-r * 1.15, r * 0.05); c.quadraticCurveTo(-r * 0.95, -r * 0.9, 0, -r * 0.88); c.quadraticCurveTo(r * 0.95, -r * 0.9, r * 1.15, r * 0.05); c.quadraticCurveTo(r * 0.95, r * 0.95, 0, r * 0.92); c.quadraticCurveTo(-r * 0.95, r * 0.95, -r * 1.15, r * 0.05); c.closePath(); F(c);
      ell(c, 0.15 * r, -r * 0.95, r * 0.14, r * 0.3, lf, 0.6); }
    else if (kind === 1) { circ(c, 0, 0, r, shade('#f39c12', s2)); texture(c, r, () => { c.fillStyle = 'rgba(160,80,0,.25)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(Math.cos(i * 2.4) * r * 0.7, Math.sin(i * 2.4) * r * 0.7, r * 0.05, 0, 7); c.fill(); } }); ell(c, r * 0.25, -r * 1.02, r * 0.3, r * 0.14, lf, -0.4); }
    else if (kind === 2) { circ(c, 0, 0, r * 1.06, shade('#f4845f', s2)); texture(c, r, () => { c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(-r * 0.3, -r * 0.4, r * 0.5, 0, 7); c.fill(); }); ell(c, 0, -r * 1.08, r * 0.12, r * 0.18, '#5b3a1a'); c.strokeStyle = '#6b4423'; c.lineWidth = r * 0.16; c.beginPath(); c.moveTo(-r * 0.85, -r * 0.1); c.lineTo(r * 0.7, r * 0.75); c.stroke(); }
    else { circ(c, 0, 0, r * 1.08, shade('#d9c38a', s2)); c.beginPath(); c.arc(0, 0, r * 1.06, 0, 7); texture(c, r, () => { c.strokeStyle = 'rgba(120,140,80,.55)'; c.lineWidth = r * 0.06; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(k * r * 0.3 - r, -r); c.lineTo(k * r * 0.3 + r, r); c.stroke(); c.beginPath(); c.moveTo(k * r * 0.3 + r, -r); c.lineTo(k * r * 0.3 - r, r); c.stroke(); } });
      c.fillStyle = '#7a4a2a'; pth(c, [-r * 0.9, r * 0.2, r * 0.9, r * 0.2, r * 0.75, r * 0.85, -r * 0.75, r * 0.85]); F(c); }
    shine(c, r); bandana(c, r, band, kind === 0 ? 1.12 : 1.04);
    foeMouth(c, 0, r * 0.38, r * (kind >= 2 ? 0.46 : 0.38), kind >= 2, boss ? 0.6 : 0, MOOD(kind, v, boss));
    if (kind >= 1) foeArm(c, 1, r, '#b9874f');
    if (kind >= 2) club(c, r, '#8a5a2b');
    bossGear(); return;
  }
  if (th === 2) { // ---- Rock Canyon: root gang in rock armour
    if (kind >= 2) foeArm(c, -1, r, '#8f8576', '#7d7466');
    if (kind === 0) { c.fillStyle = '#f4f1ea'; pth(c, [-r * 0.3, r * 0.6, 0, r * 1.5, r * 0.3, r * 0.6]); F(c); circ(c, 0, 0, r * 0.92, shade('#d6336c', s2)); for (const a of [-0.5, 0, 0.5]) ell(c, Math.sin(a) * r * 0.5, -r * 1.05, r * 0.16, r * 0.42, lf, a); }
    else if (kind === 1) { c.fillStyle = shade('#9b59b6', s2); c.beginPath(); c.moveTo(0, -r * 1.25); c.quadraticCurveTo(r * 0.3, -r * 0.8, r * 0.95, -r * 0.2); c.quadraticCurveTo(r * 1.1, r * 0.8, 0, r * 0.98); c.quadraticCurveTo(-r * 1.1, r * 0.8, -r * 0.95, -r * 0.2); c.quadraticCurveTo(-r * 0.3, -r * 0.8, 0, -r * 1.25); c.closePath(); F(c);
      texture(c, r, () => { c.strokeStyle = 'rgba(70,20,90,.45)'; c.lineWidth = r * 0.07; for (const k of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(k * r * 0.4, -r * 1.2); c.quadraticCurveTo(k * r * 1.6, 0, k * r * 0.5, r); c.stroke(); } }); ell(c, 0, -r * 1.35, r * 0.1, r * 0.22, '#7fb24a'); }
    else if (kind === 2) { c.fillStyle = '#7b1f4b'; pth(c, [-r * 0.2, r * 0.8, 0, r * 1.45, r * 0.2, r * 0.8]); F(c); circ(c, 0, 0, r * 1.02, shade('#8e2156', s2)); for (const a of [-0.6, -0.2, 0.25, 0.65]) { ell(c, Math.sin(a) * r * 0.7, -r * 1.1, r * 0.2, r * 0.5, '#3f8f3a', a); const o = Shared.OUT; Shared.OUT = false; ln(c, Math.sin(a) * r * 0.55, -r * 0.8, Math.sin(a) * r * 0.85, -r * 1.4, '#a8325e', r * 0.06); Shared.OUT = o; } }
    else { c.fillStyle = shade('#a0522d', s2); c.beginPath(); c.moveTo(-r * 1.15, 0); c.quadraticCurveTo(-r * 1.1, -r * 0.95, 0, -r * 0.92); c.quadraticCurveTo(r * 1.15, -r * 0.95, r * 1.15, r * 0.05); c.quadraticCurveTo(r * 1.1, r * 1.0, 0, r * 0.98); c.quadraticCurveTo(-r * 1.2, r * 0.95, -r * 1.15, 0); c.closePath(); F(c);
      c.fillStyle = '#8f8576'; for (const [x, y, s] of [[-0.6, 0.45, 0.3], [0.55, 0.5, 0.32], [0, 0.75, 0.26]]) { c.beginPath(); c.ellipse(x * r, y * r, s * r, s * r * 0.75, 0, 0, 7); F(c); } }
    shine(c, r); rockCap(c, r * (kind === 0 ? 0.92 : 1)); if (kind >= 1) rockPads(c, r);
    foeMouth(c, 0, r * 0.32, r * (kind >= 2 ? 0.48 : 0.38), kind >= 1, boss ? 0.6 : 0, MOOD(kind, v, boss));
    if (kind >= 2) foeArm(c, 1, r, '#8f8576', '#7d7466');
    if (kind >= 3 || boss) club(c, r, '#8f8576');
    bossGear(); return;
  }
  if (th === 3) { // ---- Storm Plains: pepper legion in iron helmets
    if (kind >= 1) foeArm(c, -1, r, '#5a6270', '#8c959d');
    if (kind >= 2) roundShield(c, r, '#22305e', '#f2c14e');
    if (kind === 0) { c.save(); c.rotate(0.25); c.fillStyle = shade('#d62828', s2); c.beginPath(); c.moveTo(-r * 0.7, -r * 0.55); c.quadraticCurveTo(0, -r * 0.95, r * 0.7, -r * 0.55); c.quadraticCurveTo(r * 0.8, r * 0.6, r * 0.1, r * 1.35); c.quadraticCurveTo(-r * 0.75, r * 0.6, -r * 0.7, -r * 0.55); c.closePath(); F(c); c.restore(); }
    else if (kind === 1) { c.fillStyle = shade('#3a9d3a', s2); c.beginPath(); c.moveTo(-r * 0.95, -r * 0.5); c.quadraticCurveTo(0, -r * 1.0, r * 0.95, -r * 0.5); c.quadraticCurveTo(r * 1.05, r * 0.6, r * 0.55, r * 0.95); c.quadraticCurveTo(r * 0.25, r * 0.75, 0, r * 1.0); c.quadraticCurveTo(-r * 0.25, r * 0.75, -r * 0.55, r * 0.95); c.quadraticCurveTo(-r * 1.05, r * 0.6, -r * 0.95, -r * 0.5); c.closePath(); F(c); }
    else if (kind === 2) { c.fillStyle = shade('#f2c94c', s2); c.beginPath(); c.ellipse(0, 0, r * 0.85, r * 1.1, 0, 0, 7); F(c); texture(c, r, () => { c.fillStyle = 'rgba(200,140,20,.45)'; for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) { c.beginPath(); c.ellipse(j * r * 0.26 + (i % 2) * r * 0.13, i * r * 0.26, r * 0.1, r * 0.09, 0, 0, 7); c.fill(); } });
      for (const s of [-1, 1]) { c.fillStyle = '#6aa84f'; c.beginPath(); c.moveTo(s * r * 0.3, r * 1.1); c.quadraticCurveTo(s * r * 1.3, r * 0.4, s * r * 0.95, -r * 0.9); c.quadraticCurveTo(s * r * 0.85, r * 0.2, s * r * 0.1, r * 1.0); c.closePath(); F(c); } chestPlate(c, r, '#aeb7bf', '#22305e'); }
    else { c.fillStyle = '#9ccc65'; c.beginPath(); c.rect(-r * 0.35, r * 0.1, r * 0.7, r * 0.95); F(c); for (const [x, y, s] of [[-0.75, -0.25, 0.5], [0.75, -0.25, 0.5], [-0.4, -0.75, 0.55], [0.4, -0.75, 0.55], [0, -0.35, 0.6], [0, -1.05, 0.45]]) circ(c, x * r, y * r, s * r, shade('#2e7d32', s2 * (0.95 + y * -0.05)));
      chestPlate(c, r, '#8c959d', '#f2c14e'); }
    shine(c, r); ironHelm(c, r * (kind === 0 ? 0.85 : 1), '#8c959d', '#22305e', kind >= 3 || boss ? '#2b8fd6' : null);
    foeMouth(c, 0, r * (kind >= 3 ? 0.05 : 0.32), r * (kind >= 2 ? 0.46 : 0.36), kind >= 1, boss ? 0.6 : 0, MOOD(kind, v, boss));
    if (kind >= 1) foeArm(c, 1, r, '#5a6270', '#8c959d');
    if (kind >= 2) spear(c, r);
    bossGear(); return;
  }
  // ---- Iron Citadel: iron harvest in dark full plate with gold trim
  const iron = '#3a3f4a', gold = '#d9a63a';
  foeArm(c, -1, r, '#2e333c', iron);
  if (kind === 0) { circ(c, 0, 0, r * 0.98, shade('#6b4423', s2)); texture(c, r, () => { c.strokeStyle = 'rgba(40,25,10,.4)'; c.lineWidth = r * 0.05; for (let i = 0; i < 18; i++) { const a = i * 0.35; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); } }); }
  else if (kind === 1) { for (let row = 0; row < 4; row++) for (let i = -2 + (row % 2) * 0.5; i <= 2; i++) { c.fillStyle = shade(row % 2 ? '#7a9a5a' : '#6b8e4e', s2); pth(c, [i * r * 0.4 - r * 0.22, r * (0.9 - row * 0.45), i * r * 0.4, r * (0.35 - row * 0.45), i * r * 0.4 + r * 0.22, r * (0.9 - row * 0.45)]); F(c); } }
  else if (kind === 2) { c.fillStyle = shade('#a8b83a', s2); for (let i = 0; i < 14; i++) { const a = i * 0.449; pth(c, [Math.cos(a - 0.2) * r, Math.sin(a - 0.2) * r, Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35, Math.cos(a + 0.2) * r, Math.sin(a + 0.2) * r]); F(c); } circ(c, 0, 0, r * 1.02, shade('#b5c447', s2)); texture(c, r, () => { c.fillStyle = 'rgba(90,100,20,.4)'; for (let i = 0; i < 16; i++) { const a = i * 2.4, d = (i % 4 + 1) * r * 0.22; pth(c, [Math.cos(a) * d - r * 0.07, Math.sin(a) * d, Math.cos(a) * d, Math.sin(a) * d - r * 0.14, Math.cos(a) * d + r * 0.07, Math.sin(a) * d]); c.fill(); } }); }
  else { ell(c, -r * 0.5, 0, r * 0.62, r * 0.9, shade('#c65a14', s2)); ell(c, r * 0.5, 0, r * 0.62, r * 0.9, shade('#c65a14', s2)); ell(c, 0, 0, r * 0.62, r * 0.95, shade('#d96a1e', s2)); }
  shine(c, r); spikedPads(c, r, iron, gold); chestPlate(c, r, iron, gold);
  ironHelm(c, r * (kind === 0 ? 0.92 : 1.02), '#4a515e', gold, kind >= 2 || boss ? '#c0392b' : null);
  foeMouth(c, 0, r * 0.06, r * 0.44, true, boss ? 0.7 : 0.2, MOOD(kind, v, boss));
  foeArm(c, 1, r, '#2e333c', iron);
  if (kind >= 2 || boss) club(c, r, null, '#5a6270'); else spear(c, r);
  bossGear();
}
// ==FOES END==

export { drawFoe, texture };
