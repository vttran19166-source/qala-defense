// Limit Break forms: new, stronger designs grown from each base Mythic.
// Each form = its base drawing (bigger), a recolour that keeps the shading (painted 'source-atop' on an
// offscreen copy), and new parts behind and in front of it. Content rules: no eyes, no horns, no halos,
// no wings on people. The red Limit Break glow is added by the board renderers on top of this.
import { UNITS, UIDX } from '../../core/game';
import { drawGroup } from './art.js';

const TAU = Math.PI * 2;
const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, k) => g.addColorStop(k / (stops.length - 1), s)); return g; };
const RAINBOW = ['#ff5a7a', '#ffb347', '#fff36a', '#6dffb0', '#5ad7ff', '#7a8cff', '#d27aff'];

// a sword stuck in the ground: the blade rises from the ground (gx, gy), hilt on top, glowing in its colour
const SWORD_COLS = [['#e9eef2', '#a7b0b8'], ['#d4ecff', '#2b8fd6'], ['#ead6ff', '#a259e6'], ['#fff3c4', '#f2b705']];
function plantedSword(c, gx, gy, len, tilt, k, t) {
  const [hi, col] = SWORD_COLS[k % 4], glow = 0.55 + 0.45 * Math.sin(t * 3 + k * 1.7);
  c.save(); c.translate(gx, gy); c.rotate(tilt); c.scale(1.25, 1.25);
  c.shadowColor = col; c.shadowBlur = 10 * glow;
  c.beginPath(); c.moveTo(-2.4, 0); c.lineTo(-2.2, -len); c.lineTo(2.2, -len); c.lineTo(2.4, 0); c.closePath();
  c.fillStyle = lg(c, -2.4, 0, 2.4, 0, [col, hi, col]); c.fill(); c.shadowBlur = 0;
  c.strokeStyle = 'rgba(40,30,40,.55)'; c.lineWidth = 0.7; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-0.6, -2); c.lineTo(-0.6, -len + 2); c.stroke();
  c.fillStyle = k === 3 ? '#f2c14e' : '#c9a227'; c.beginPath(); c.roundRect(-7, -len - 2.6, 14, 2.8, 1.2); c.fill(); c.strokeStyle = '#6b4a1e'; c.lineWidth = 0.6; c.stroke();
  c.fillStyle = '#5a3a24'; c.fillRect(-1.5, -len - 9.5, 3, 7);
  c.fillStyle = col; c.beginPath(); c.arc(0, -len - 11, 2.2, 0, TAU); c.fill(); c.strokeStyle = '#3a2a20'; c.lineWidth = 0.5; c.stroke();
  c.fillStyle = 'rgba(80,55,30,.35)'; c.beginPath(); c.ellipse(0, 1, 5, 1.6, 0, 0, TAU); c.fill();   // the crack where it stands
  c.restore();
}

// ---------- new parts per form (local units: body centre at 0,0; feet near +34; head top near -62) ----------
const PARTS = {
  // Prism Crystal Dragon: prism wing panels and refraction rays behind, orbiting prism shards in front
  prism: {
    behind(c, t) {
      c.save(); c.globalAlpha = 0.18;
      for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.32 + Math.sin(t * 0.8) * 0.05; c.fillStyle = RAINBOW[k]; c.beginPath(); c.moveTo(0, -18); c.lineTo(Math.cos(a - 0.06) * 120, -18 + Math.sin(a - 0.06) * 120); c.lineTo(Math.cos(a + 0.06) * 120, -18 + Math.sin(a + 0.06) * 120); c.closePath(); c.fill(); }
      c.restore();
      for (const sd of [-1, 1]) {
        const f = Math.sin(t * 3 + (sd > 0 ? 0.6 : 0)) * 0.08;
        c.save(); c.translate(sd * 8, -26); c.scale(sd, 1); c.rotate(-0.15 + f);
        const P = [[0, 0], [30, -40], [62, -46], [52, -22], [70, -10], [40, 2]];
        c.beginPath(); P.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
        c.fillStyle = lg(c, 0, -46, 70, 2, ['rgba(255,255,255,.75)', 'rgba(214,240,255,.55)', 'rgba(255,230,250,.5)']); c.fill();
        c.strokeStyle = lg(c, 0, -46, 70, 2, RAINBOW); c.lineWidth = 2.4; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.9; for (const [x, y] of [[62, -46], [52, -22], [70, -10]]) { c.beginPath(); c.moveTo(4, -2); c.lineTo(x, y); c.stroke(); }
        c.restore();
      }
    },
    front(c, t) {
      for (let k = 0; k < 4; k++) {
        const a = t * 1.3 + k * TAU / 4, x = Math.cos(a) * 46, y = -10 + Math.sin(a) * 15, sc = 0.8 + 0.25 * Math.sin(a);
        if (Math.sin(a) < 0) continue;   // the back half is hidden behind the dragon
        c.save(); c.translate(x, y); c.rotate(a * 1.7); c.scale(sc, sc);
        c.beginPath(); c.moveTo(0, -7); c.lineTo(5.5, 4); c.lineTo(-5.5, 4); c.closePath(); c.fillStyle = lg(c, -6, -7, 6, 4, ['#ffffff', RAINBOW[(k * 2) % 7], RAINBOW[(k * 2 + 3) % 7]]); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 0.9; c.stroke();
        c.restore();
      }
      for (let k = 0; k < 6; k++) { const q = (t * 0.7 + k / 6) % 1, x = Math.sin(k * 2.1) * 40, y = 20 - q * 80; c.fillStyle = `rgba(255,255,255,${(1 - q) * 0.9})`; c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + 1, y); c.lineTo(x, y + 3); c.lineTo(x - 1, y); c.closePath(); c.fill(); }
    },
    behindBack(c, t) {   // shards passing behind
      for (let k = 0; k < 4; k++) { const a = t * 1.3 + k * TAU / 4; if (Math.sin(a) >= 0) continue; const x = Math.cos(a) * 46, y = -10 + Math.sin(a) * 15; c.save(); c.translate(x, y); c.rotate(a * 1.7); c.scale(0.7, 0.7); c.globalAlpha = 0.7; c.beginPath(); c.moveTo(0, -7); c.lineTo(5.5, 4); c.lineTo(-5.5, 4); c.closePath(); c.fillStyle = RAINBOW[(k * 2) % 7]; c.fill(); c.restore(); }
    },
  },
  // Sunblade Sovereign: flame banners behind the shoulders, a giant sun blade in front
  sovereign: {
    behind(c, t) {   // sun fire fanning out behind him: flame tongues in three layers, flickering
      const tongue = (a, len, w, cols, ph) => {
        const fl = 1 + 0.12 * Math.sin(t * 9 + ph), L = len * fl;
        c.save(); c.translate(0, -14); c.rotate(a);
        c.beginPath(); c.moveTo(0, -w); c.bezierCurveTo(L * 0.45, -w * 1.1, L * 0.8, -w * 0.3 + Math.sin(t * 7 + ph) * 3, L, 0); c.bezierCurveTo(L * 0.8, w * 0.3, L * 0.45, w * 1.1, 0, w); c.closePath();
        c.fillStyle = lg(c, 0, 0, L, 0, cols); c.fill(); c.restore();
      };
      for (const [layer, len, w, cols] of [[0, 74, 13, ['#c0392b', '#e4572e', 'rgba(228,87,46,0)']], [1, 60, 10, ['#ff8a1f', '#ffb347', 'rgba(255,179,71,0)']], [2, 44, 7, ['#ffe08a', '#fff3c4', 'rgba(255,243,196,0)']]])
        for (let j = 0; j < 11; j++) { const a = Math.PI * 0.7 + j * (Math.PI * 1.6) / 10; tongue(a, len * (j % 2 ? 0.85 : 1), w, cols, j * 1.7 + layer); }
      // his sword collection stuck in the ground behind him: Iron, Frost, Storm, Sun, and more
      [[-62, 52, 48, -0.2, 1], [-40, 46, 58, -0.09, 2], [40, 46, 58, 0.09, 0], [62, 52, 48, 0.22, 3], [-21, 42, 50, -0.04, 0], [21, 42, 50, 0.05, 1]]
        .forEach(([x, y, l, r, k], j) => plantedSword(c, x, y, l, r, k, t + j));
    },
    front(c, t) {
      const glow = 0.6 + 0.4 * Math.sin(t * 4);
      c.save(); c.translate(26, -6); c.rotate(-0.78);
      c.shadowColor = `rgba(255,200,80,${glow})`; c.shadowBlur = 14;
      c.beginPath(); c.moveTo(0, -3.4); c.lineTo(58, -2.2); c.lineTo(66, 0); c.lineTo(58, 2.2); c.lineTo(0, 3.4); c.closePath();
      c.fillStyle = lg(c, 0, -3, 0, 3, ['#ffffff', '#ffe08a', '#f2a33a']); c.fill(); c.shadowBlur = 0; c.strokeStyle = '#b07a10'; c.lineWidth = 0.9; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(4, -0.8); c.lineTo(56, -0.6); c.stroke();
      c.fillStyle = '#f2c14e'; c.beginPath(); c.ellipse(0, 0, 2.6, 9, 0, 0, TAU); c.fill(); c.strokeStyle = '#8a5a10'; c.stroke();
      c.fillStyle = '#7a3a1e'; c.fillRect(-12, -2, 12, 4); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(-13, 0, 2.6, 0, TAU); c.fill();
      for (let k = 0; k < 6; k++) { const q = (t * 2 + k / 6) % 1, x = 8 + k * 9; c.fillStyle = `rgba(255,${150 + q * 80 | 0},60,${0.9 - q * 0.9})`; c.beginPath(); c.arc(x + q * 2, -4 - q * 8, 2.2 * (1 - q) + 0.5, 0, TAU); c.fill(); }
      c.restore();
      // two more swords planted in front, at his feet
      plantedSword(c, -48, 64, 42, -0.24, 3, t + 7); plantedSword(c, 50, 66, 40, 0.26, 2, t + 9);
    },
  },
  // Ink Kraken: six waving tentacles behind, orbiting ink drops in front
  kraken: {
    behind(c, t) {
      for (let k = 0; k < 6; k++) {
        const sd = k < 3 ? -1 : 1, j = k % 3, base = [sd * 26, 34], ph = t * 2.2 + k;
        const pts = []; for (let s = 0; s <= 10; s++) { const q = s / 10, ang = sd * (0.5 + j * 0.45) + Math.sin(ph + q * 3) * 0.35 * q; pts.push([base[0] + Math.sin(ang) * q * (100 + j * 16), base[1] - Math.cos(ang) * q * (52 + j * 28) + q * q * 22 * (j === 0 ? 1 : -0.4)]); }
        for (let s = 0; s < 10; s++) { const w = 21 * (1 - s / 10) + 3; c.strokeStyle = s % 2 ? '#4a2580' : '#5a2c99'; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[s]); c.lineTo(...pts[s + 1]); c.stroke(); }
        c.fillStyle = 'rgba(214,186,255,.9)'; for (let s = 2; s < 9; s += 2) { c.beginPath(); c.arc(pts[s][0], pts[s][1] + 3, 2.6 * (1 - s / 12), 0, TAU); c.fill(); }
      }
    },
    front(c, t) {
      // (no orbiting drops in front of the body: dark dots on the chest would read like eyes)
      for (let k = 0; k < 4; k++) { const q = (t * 0.9 + k / 4) % 1; c.fillStyle = `rgba(59,29,99,${1 - q})`; c.beginPath(); c.arc(-14 + k * 9, 30 + q * 10, 2 * (1 - q) + 0.6, 0, TAU); c.fill(); }
    },
  },
  // Dune Emperor: a sandstorm ring around him and three floating sand blades
  emperor: {
    ring(c, t, frontHalf) {
      for (let k = 0; k < 46; k++) { const a = t * 1.8 + k * TAU / 46, s = Math.sin(a); if ((s > 0) !== frontHalf) continue; const r = 1 + 0.15 * Math.sin(k * 3.7); c.fillStyle = `rgba(${200 + (k % 3) * 18},${160 + (k % 4) * 12},90,${0.55 + 0.35 * s * (frontHalf ? 1 : -1)})`; c.beginPath(); c.arc(Math.cos(a) * 66 * r, 18 + s * 20 * r - (k % 5) * 4, 2.2 + (k % 3) * 0.8, 0, TAU); c.fill(); }
    },
    blades(c, t, frontHalf) {
      for (let k = 0; k < 3; k++) { const a = -t * 1.1 + k * TAU / 3, s = Math.sin(a); if ((s > 0) !== frontHalf) continue; const x = Math.cos(a) * 54, y = -30 + s * 12;
        c.save(); c.translate(x, y); c.rotate(a + 1.2); c.scale(1.8, 1.8); c.beginPath(); c.moveTo(-10, 2); c.quadraticCurveTo(0, -8, 12, -3); c.quadraticCurveTo(2, -2, -10, 2); c.fillStyle = lg(c, -10, 0, 12, 0, ['#fff3c4', '#e0b25c']); c.globalAlpha = frontHalf ? 1 : 0.6; c.fill(); c.strokeStyle = '#8a5a1e'; c.lineWidth = 0.8; c.stroke(); c.restore(); }
    },
    behind(c, t) { PARTS.emperor.ring(c, t, false); PARTS.emperor.blades(c, t, false); },
    front(c, t) { PARTS.emperor.ring(c, t, true); PARTS.emperor.blades(c, t, true); },
  },
  // Feast Master: a big copper pot on his back with steam, a second cleaver crossed in front
  feast: {
    behind(c, t) {
      c.save(); c.translate(-44, -6); c.scale(1.4, 1.4);
      c.fillStyle = lg(c, -18, -14, 18, 14, ['#e8945a', '#b4612e', '#7a3a1e']); c.beginPath(); c.ellipse(0, 0, 18, 15, -0.2, 0, TAU); c.fill(); c.strokeStyle = '#4a2410'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#5a2c14'; c.beginPath(); c.ellipse(-2, -12, 15, 4.5, -0.2, 0, TAU); c.fill(); c.strokeStyle = '#f2c14e'; c.lineWidth = 1.4; c.stroke();
      c.strokeStyle = '#c9c9c9'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, -12); c.lineTo(14, -30); c.stroke(); c.fillStyle = '#d9d9d9'; c.beginPath(); c.ellipse(15, -31, 3.4, 2.2, -0.6, 0, TAU); c.fill();
      for (let k = 0; k < 4; k++) { const q = (t * 0.6 + k / 4) % 1; c.strokeStyle = `rgba(255,255,255,${0.75 * (1 - q)})`; c.lineWidth = 2.4 * (1 - q) + 0.6; c.beginPath(); const x = -8 + k * 5 + Math.sin(t * 2 + k) * 3, y = -16 - q * 34; c.moveTo(x, y); c.bezierCurveTo(x + 6, y - 6, x - 6, y - 10, x, y - 16); c.stroke(); }
      c.restore();
    },
    front(c, t) {
      c.save(); c.translate(-24, -4); c.rotate(-2.4 + Math.sin(t * 3) * 0.06);
      c.beginPath(); c.moveTo(0, -1.6); c.lineTo(10, -1.6); c.lineTo(10, 1.6); c.lineTo(0, 1.6); c.closePath(); c.fillStyle = '#5a3a24'; c.fill();
      c.beginPath(); c.moveTo(10, -9); c.lineTo(30, -9); c.quadraticCurveTo(33, 0, 30, 5); c.lineTo(10, 5); c.closePath(); c.fillStyle = lg(c, 10, -9, 30, 5, ['#ffffff', '#cfd6dc', '#9aa3ab']); c.fill(); c.strokeStyle = '#59636e'; c.lineWidth = 0.9; c.stroke();
      c.fillStyle = '#f2c14e'; c.fillRect(10, -9, 20, 2.2); c.fillStyle = '#5a3a24'; c.beginPath(); c.arc(25, -3, 1.6, 0, TAU); c.fill();
      c.restore();
      for (let k = 0; k < 5; k++) { const q = (t * 0.8 + k / 5) % 1, x = -30 + k * 15, y = 10 - q * 60; c.fillStyle = `rgba(255,215,94,${1 - q})`; c.beginPath(); c.arc(x, y, 1.4, 0, TAU); c.fill(); }
    },
  },
};

/** The five Limit Break forms. base = the Mythic it grows from; how to draw that base at full power; size; recolour. */
export const LB_FORMS = {
  jewel: { name: 'Prism Crystal Dragon', parts: 'prism', scale: 1.2, base: { lv: 10 }, tint: [RAINBOW, 0.95], wash: 0.08 },
  keeper: { name: 'Sunblade Sovereign', parts: 'sovereign', scale: 1.18, base: { sword: 3, scar: 1 }, tint: [['#ffe08a', '#f2b705', '#c9772e'], 0.55], wash: 0.05 },
  ink3: { name: 'Ink Kraken', parts: 'kraken', scale: 1.16, base: {}, tint: [['#8a4fd0', '#3a1d63'], 0.85], wash: 0 },
  wanderer: { name: 'Dune Emperor', parts: 'emperor', scale: 1.18, base: { tf: 1 }, tint: [['#ffe3a0', '#d9a441', '#a0662a'], 0.55], wash: 0.04 },
  chef: { name: 'Feast Master', parts: 'feast', scale: 1.16, base: {}, tint: [['#fff6d8', '#f2c14e'], 0.3], wash: 0.03 },
};

// offscreen copy of the base drawing, recoloured with a 'color' blend: the new hues, the old light and
// shade (bright spots stay bright, so nothing turns into dark dots), masked back to the unit's own shape.
const BOX = { w: 200, h: 220, cx: 100, cy: 140 };
let OFF = null, MASK = null;
function recoloured(u, st, F, res) {
  const W = Math.ceil(BOX.w * res), H = Math.ceil(BOX.h * res);
  if (!OFF) { OFF = document.createElement('canvas'); MASK = document.createElement('canvas'); }
  for (const cv of [OFF, MASK]) if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = OFF.getContext('2d'), m = MASK.getContext('2d');
  for (const x of [g, m]) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.setTransform(res, 0, 0, res, 0, 0); }
  drawGroup(g, u, 1, BOX.cx, BOX.cy, { ...st, ...F.base, lb: 0, lbBase: 1 });
  m.setTransform(1, 0, 0, 1, 0, 0); m.drawImage(OFF, 0, 0);
  const [stops, a] = F.tint;
  g.globalCompositeOperation = 'color'; g.globalAlpha = a; g.fillStyle = lg(g, 0, 20, BOX.w, BOX.h - 20, stops); g.fillRect(0, 0, BOX.w, BOX.h);
  if (F.wash) { g.globalCompositeOperation = 'screen'; g.globalAlpha = F.wash; g.fillStyle = '#ffffff'; g.fillRect(0, 0, BOX.w, BOX.h); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(MASK, 0, 0);
  g.globalCompositeOperation = 'source-over';
  return OFF;
}

/** size of the new parts (fire, wings, tentacles, sand ring) relative to their drawing */
const PART_SCALE = 0.86;

/** true when this Mythic has a Limit Break form */
export const hasLB = id => !!LB_FORMS[id];

/** Draw a Limit Break form with its body centre at (x, y). st = the usual drawing state (t, a, ang, ...). */
export function drawLBForm(c, u, x, y, st) {
  const F = LB_FORMS[u.id]; if (!F) return false;
  const P = PARTS[F.parts], t = st.t || 0, S = F.scale;
  const m = c.getTransform(), res = Math.min(4, Math.max(1.5, Math.hypot(m.a, m.b) * S));
  const img = recoloured(u, st, F, res);
  // the new parts stay within about one tile around the unit, so neighbours stay visible on the board
  const PS = PART_SCALE;
  c.save(); c.translate(x, y);
  c.save(); c.scale(PS, PS); if (P.behindBack) P.behindBack(c, t); P.behind(c, t); c.restore();
  c.save(); c.scale(S, S); c.drawImage(img, -BOX.cx, -BOX.cy, BOX.w, BOX.h); c.restore();
  c.save(); c.scale(PS, PS); P.front(c, t); c.restore();
  c.restore();
  return true;
}

export const lbName = id => (LB_FORMS[id] && LB_FORMS[id].name) || '';
export const LB_IDS = Object.keys(LB_FORMS).filter(id => UIDX(id) >= 0 && UNITS[UIDX(id)]);
