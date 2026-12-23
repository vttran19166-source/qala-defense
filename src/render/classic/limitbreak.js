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
        c.save(); c.translate(sd * 14, -34); c.scale(sd * 1.15, 1.15); c.rotate(-0.22 + f);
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
  // Ronin of a Thousand Swords (Sword Keeper Limit Break): flame banners behind the shoulders, a giant sun blade in front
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
    front(c, t) {   // (he holds the Sun Sword himself, overhead)
      // two more swords planted in front, at his feet
      plantedSword(c, -48, 64, 42, -0.24, 3, t + 7); plantedSword(c, 50, 66, 40, 0.26, 2, t + 9);
    },
  },
  // Ink Kraken: golden sparks and midnight-cyan ink droplets around the base
  kraken: {
    behind() {},
    front(c, t) {
      for (let k = 0; k < 4; k++) { const q = (t * 0.9 + k / 4) % 1; c.fillStyle = k % 2 ? `rgba(74,212,245,${1 - q})` : `rgba(255,212,90,${1 - q})`; c.beginPath(); c.arc(-16 + k * 11, 28 - q * 18, 1.9 * (1 - q) + 0.6, 0, TAU); c.fill(); }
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
  // Blue Flame Sword Master (Flame Sword Master LB; fallback drawing): radiant solar sunburst behind shoulders, orbiting solar scimitars in front
  solarblade: {
    behind(c, t) {
      c.save(); c.translate(0, -14);
      for (let k = 0; k < 12; k++) {
        const a = t * 0.35 + k * TAU / 12, len = 56 + (k % 2 ? 18 : 6) + Math.sin(t * 5 + k) * 5;
        c.save(); c.rotate(a);
        c.beginPath(); c.moveTo(0, -5); c.lineTo(len, 0); c.lineTo(0, 5); c.closePath();
        c.fillStyle = lg(c, 0, 0, len, 0, ['rgba(255,244,196,.85)', 'rgba(255,138,31,.65)', 'rgba(228,60,24,0)']);
        c.fill(); c.restore();
      }
      c.restore();
      // swirling ember ring at feet (back half)
      for (let k = 0; k < 14; k++) {
        const a = t * 2.1 + k * TAU / 14; if (Math.sin(a) >= 0) continue;
        c.fillStyle = k % 2 ? 'rgba(255,190,70,.75)' : 'rgba(255,95,30,.7)';
        c.beginPath(); c.arc(Math.cos(a) * 54, 24 + Math.sin(a) * 14, 2.4, 0, TAU); c.fill();
      }
    },
    front(c, t) {
      for (let k = 0; k < 2; k++) {
        const a = t * 1.9 + k * Math.PI, s = Math.sin(a);
        if (s < -0.1) continue;
        const x = Math.cos(a) * 52, y = -4 + s * 16;
        c.save(); c.translate(x, y); c.rotate(a * 0.6 + 0.4);
        c.beginPath(); c.moveTo(-16, 4); c.quadraticCurveTo(2, -10, 22, -4); c.quadraticCurveTo(4, 0, -16, 4); c.closePath();
        c.fillStyle = lg(c, -16, -6, 22, 4, ['#fff8d6', '#ff9d2e', '#e4421a']); c.fill();
        c.strokeStyle = '#7a220c'; c.lineWidth = 0.8; c.stroke();
        c.restore();
      }
      for (let k = 0; k < 6; k++) {
        const q = (t * 0.9 + k / 6) % 1, x = Math.sin(k * 2.7 + t) * 38, y = 26 - q * 76;
        c.fillStyle = `rgba(255,220,110,${(1 - q) * 0.9})`;
        c.beginPath(); c.arc(x, y, 2 * (1 - q) + 0.6, 0, TAU); c.fill();
      }
    },
  },
  // Citadel Engine (Iron Colossus LB): twin fortress smokestacks & rotating brass gear behind, steam jets & furnace sparks in front
  citadel: {
    behind(c, t) {
      // rotating golden cogwheel behind torso
      c.save(); c.translate(0, -16); c.rotate(t * 0.7);
      c.fillStyle = '#c8922e'; c.strokeStyle = '#4a3214'; c.lineWidth = 1.4;
      for (let k = 0; k < 10; k++) {
        c.save(); c.rotate(k * TAU / 10);
        c.fillRect(-5, -52, 10, 12); c.strokeRect(-5, -52, 10, 12);
        c.restore();
      }
      c.beginPath(); c.arc(0, 0, 42, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#3a3f4a'; c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill(); c.stroke();
      c.restore();
      // twin iron fortress smokestacks with rising steam puffs
      for (const sd of [-1, 1]) {
        const sx = sd * 38;
        c.fillStyle = lg(c, sx - 8, -72, sx + 8, -20, ['#6a7280', '#3d424d', '#242830']);
        c.beginPath(); c.roundRect(sx - 7, -68, 14, 48, 3); c.fill();
        c.strokeStyle = '#1b1e24'; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = '#d9a63a'; c.fillRect(sx - 8.5, -68, 17, 4.5);
        for (let k = 0; k < 3; k++) {
          const q = (t * 0.75 + k / 3 + (sd > 0 ? 0.5 : 0)) % 1;
          c.fillStyle = `rgba(235,240,248,${(1 - q) * 0.65})`;
          c.beginPath(); c.arc(sx + sd * q * 12, -72 - q * 32, 5 + q * 8, 0, TAU); c.fill();
        }
      }
    },
    front(c, t) {
      // glowing furnace core vent & drifting forge sparks
      const p = 0.6 + 0.4 * Math.sin(t * 6);
      c.fillStyle = `rgba(255,140,40,${0.25 * p})`;
      c.beginPath(); c.ellipse(0, 22, 48, 12, 0, 0, TAU); c.fill();
      for (let k = 0; k < 6; k++) {
        const q = (t * 1.1 + k / 6) % 1, sd = k % 2 ? 1 : -1;
        c.fillStyle = `rgba(255,175,60,${1 - q})`;
        c.beginPath(); c.arc(sd * (22 + q * 28), 10 - q * 38, 1.8 * (1 - q) + 0.7, 0, TAU); c.fill();
      }
    },
  },
  // Dwarf Star Dragon (Sun Dragon LB; was Solar Flare Dragon), the drawn form when its picture is missing: blazing layered solar wing-flares behind, orbiting miniature suns in front
  solarflare: {
    behind(c, t) {
      c.save(); c.globalAlpha = 0.24;
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k - 4) * 0.28 + Math.sin(t * 1.2 + k) * 0.04;
        c.fillStyle = k % 2 ? '#ffe082' : '#ff8a1f';
        c.beginPath(); c.moveTo(0, -18); c.lineTo(Math.cos(a - 0.06) * 108, -18 + Math.sin(a - 0.06) * 108); c.lineTo(Math.cos(a + 0.06) * 108, -18 + Math.sin(a + 0.06) * 108); c.closePath(); c.fill();
      }
      c.restore();
      for (const sd of [-1, 1]) {
        const fl = Math.sin(t * 3.4 + (sd > 0 ? 0.5 : 0)) * 0.09;
        c.save(); c.translate(sd * 16, -28); c.scale(sd * 1.12, 1.12); c.rotate(-0.18 + fl);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(26, -42, 66, -34); c.quadraticCurveTo(50, -14, 62, -2); c.quadraticCurveTo(38, 6, 0, 8); c.closePath();
        c.fillStyle = lg(c, 0, -40, 66, 8, ['#fff8cc', '#ffb347', '#e8501a']); c.fill();
        c.strokeStyle = '#fff2a6'; c.lineWidth = 1.6; c.stroke();
        c.restore();
      }
    },
    front(c, t) {
      for (let k = 0; k < 3; k++) {
        const a = t * 1.5 + k * TAU / 3, s = Math.sin(a);
        if (s < 0) continue;
        const x = Math.cos(a) * 50, y = -12 + s * 16;
        c.fillStyle = 'rgba(255,190,60,.45)'; c.beginPath(); c.arc(x, y, 8.5, 0, TAU); c.fill();
        c.fillStyle = '#fff6c2'; c.beginPath(); c.arc(x, y, 4.2, 0, TAU); c.fill();
      }
    },
  },
  // Tempest Dragon (Storm Dragon LB): thundercloud mantle & crackling lightning wings behind, storm vortex arcs in front
  tempest: {
    behind(c, t) {
      // dark storm cloud bank behind shoulders
      c.fillStyle = 'rgba(42,52,96,.68)';
      for (const [cx, cy, r] of [[-42, -26, 20], [-20, -40, 24], [20, -40, 24], [42, -26, 20], [0, -46, 22]]) {
        c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
      }
      // crackling cyan lightning arcs fanning behind
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const sd of [-1, 1]) {
        const j = Math.sin(t * 14 + sd) * 5;
        c.strokeStyle = 'rgba(90,210,255,.55)'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(sd * 14, -26); c.lineTo(sd * 38, -42 + j); c.lineTo(sd * 48, -28); c.lineTo(sd * 68, -48 - j); c.stroke();
        c.strokeStyle = '#e8fbff'; c.lineWidth = 2; c.stroke();
      }
    },
    front(c, t) {
      // whipping wind & electric rings around the base
      c.strokeStyle = 'rgba(130,225,255,.8)'; c.lineWidth = 2.2;
      for (let k = 0; k < 2; k++) {
        const a = t * 4.5 + k * Math.PI;
        c.beginPath(); c.ellipse(0, 16 - k * 14, 52 - k * 6, 12, 0, a, a + 1.8); c.stroke();
      }
    },
  },
  // Worldbreaker (Mountain Breaker LB): rising basalt spires & magma cracks behind, seismic shockwaves & orbiting boulders in front
  worldbreaker: {
    behind(c, t) {
      const spires = [[-56, 32, -46, -42, -34, 32], [-34, 32, -24, -56, -12, 32], [12, 32, 24, -56, 34, 32], [34, 32, 46, -42, 56, 32]];
      for (const [x1, y1, x2, y2, x3, y3] of spires) {
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath();
        c.fillStyle = lg(c, x2, y2, x2, y1, ['#6b5a52', '#3d312c', '#1e1614']); c.fill();
        c.strokeStyle = '#ff6a24'; c.lineWidth = 1.2; c.stroke();
      }
      // magma glow rising from between the spires
      const g = 0.55 + 0.45 * Math.sin(t * 4);
      c.fillStyle = `rgba(255,100,30,${0.32 * g})`;
      c.beginPath(); c.ellipse(0, 26, 62, 16, 0, 0, TAU); c.fill();
    },
    front(c, t) {
      // pulsing seismic shockwave ring at feet
      const q = (t * 0.85) % 1;
      c.strokeStyle = `rgba(255,165,70,${(1 - q) * 0.85})`; c.lineWidth = 3 * (1 - q) + 0.8;
      c.beginPath(); c.ellipse(0, 28, 22 + q * 48, 8 + q * 14, 0, 0, TAU); c.stroke();
      // floating cracked boulders orbiting slowly
      for (let k = 0; k < 3; k++) {
        const a = t * 1.1 + k * TAU / 3, s = Math.sin(a);
        if (s < 0) continue;
        const x = Math.cos(a) * 52, y = 4 + s * 14;
        c.save(); c.translate(x, y); c.rotate(a);
        c.fillStyle = '#5a4d47'; c.strokeStyle = '#ff7b2e'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-6, -4); c.lineTo(2, -7); c.lineTo(7, -1); c.lineTo(4, 6); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke();
        c.restore();
      }
    },
  },
  // Apex Hunter (Desert Falcon LB): sweeping golden-bronze gale wing trails behind, orbiting razor feather-darts in front
  apexhunter: {
    behind(c, t) {
      for (const sd of [-1, 1]) {
        const w = Math.sin(t * 5 + (sd > 0 ? 0.4 : 0)) * 0.08;
        c.save(); c.translate(sd * 14, -22); c.scale(sd, 1); c.rotate(-0.2 + w);
        for (let k = 0; k < 3; k++) {
          c.beginPath(); c.moveTo(0, k * 6 - 4); c.quadraticCurveTo(32, -26 + k * 8, 64 - k * 8, -16 + k * 14);
          c.quadraticCurveTo(34, -8 + k * 10, 0, k * 6 + 4); c.closePath();
          c.fillStyle = lg(c, 0, 0, 64, 0, ['rgba(255,232,150,.85)', 'rgba(218,140,42,.7)', 'rgba(160,90,24,0)']);
          c.fill();
        }
        c.restore();
      }
    },
    front(c, t) {
      for (let k = 0; k < 4; k++) {
        const a = t * 2.4 + k * TAU / 4, s = Math.sin(a);
        if (s < 0) continue;
        const x = Math.cos(a) * 48, y = -10 + s * 18;
        c.save(); c.translate(x, y); c.rotate(a + 0.8);
        c.beginPath(); c.moveTo(-9, 0); c.lineTo(0, -3); c.lineTo(11, 0); c.lineTo(0, 3); c.closePath();
        c.fillStyle = '#fff0b8'; c.strokeStyle = '#9c5a18'; c.lineWidth = 0.8; c.fill(); c.stroke();
        c.restore();
      }
    },
  },
  // Aegis Orbital Array (Orbital Tower LB): hexagonal cyan Aegis lattice & dual relay dishes behind, orbiting targeting prisms in front
  aegisarray: {
    behind(c, t) {
      c.save(); c.translate(0, -18);
      // outer cyan radar ring & hexagonal shield frame
      c.strokeStyle = 'rgba(80,220,255,.55)'; c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, 52, 0, TAU); c.stroke();
      c.rotate(t * 0.45);
      c.strokeStyle = 'rgba(160,245,255,.75)'; c.lineWidth = 1.6;
      c.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6, px = Math.cos(a) * 44, py = Math.sin(a) * 44;
        if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath(); c.stroke();
      c.restore();
      // dual orbital relay dishes at shoulders
      for (const sd of [-1, 1]) {
        const dy = Math.sin(t * 2.5 + sd) * 3;
        c.save(); c.translate(sd * 48, -26 + dy); c.rotate(sd * 0.4);
        c.fillStyle = '#c8f4ff'; c.strokeStyle = '#1f5e8a'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(0, 0, 10, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = '#40d8ff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -13); c.stroke();
        c.restore();
      }
    },
    front(c, t) {
      for (let k = 0; k < 3; k++) {
        const a = -t * 1.8 + k * TAU / 3, s = Math.sin(a);
        if (s < 0) continue;
        const x = Math.cos(a) * 46, y = -8 + s * 16;
        c.save(); c.translate(x, y);
        c.fillStyle = 'rgba(130,245,255,.9)'; c.strokeStyle = '#1a5a8a'; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 0); c.lineTo(0, 7); c.lineTo(-5, 0); c.closePath(); c.fill(); c.stroke();
        c.restore();
      }
    },
  },
  // Dawn Sovereign (Sun Archer LB): geometric golden astrolabe arc & dawn shafts behind (no halo), floating sun-arrows in front
  dawnsovereign: {
    behind(c, t) {
      c.save(); c.translate(0, -14);
      // geometric brass astrolabe wheel behind the torso
      c.strokeStyle = 'rgba(242,193,78,.8)'; c.lineWidth = 2.2;
      c.beginPath(); c.arc(0, 0, 48, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(255,240,180,.55)'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(0, 0, 38, 0, TAU); c.stroke();
      c.rotate(t * 0.4);
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8;
        c.beginPath(); c.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); c.lineTo(Math.cos(a) * 56, Math.sin(a) * 56); c.stroke();
      }
      c.restore();
    },
    front(c, t) {
      // floating golden sun-arrows pointing outward in a fan
      for (let k = 0; k < 4; k++) {
        const sd = k < 2 ? -1 : 1, idx = k % 2, bob = Math.sin(t * 3.5 + k * 1.3) * 3;
        const x = sd * (38 + idx * 12), y = -28 + idx * 24 + bob;
        c.save(); c.translate(x, y); c.rotate(sd * (idx ? 0.15 : -0.15));
        c.strokeStyle = '#ffe58a'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-12 * sd, 0); c.lineTo(12 * sd, 0); c.stroke();
        c.fillStyle = '#fff8d6'; c.beginPath(); c.moveTo(16 * sd, 0); c.lineTo(8 * sd, -3.5); c.lineTo(8 * sd, 3.5); c.closePath(); c.fill();
        c.restore();
      }
    },
  },
};


// ---------- forms with their own body (not a recoloured base) ----------
// a tapered limb as a filled shape along a list of points (tentacles), widths from base to tip
function limb(c, pts, w0, w1, fill) {
  const L = [], Rr = [];
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, w = w0 + (w1 - w0) * k / (pts.length - 1);
    L.push([pts[k][0] - dy / n * w, pts[k][1] + dx / n * w]); Rr.push([pts[k][0] + dy / n * w, pts[k][1] - dx / n * w]);
  }
  c.beginPath(); L.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); for (let k = Rr.length - 1; k >= 0; k--) c.lineTo(...Rr[k]); c.closePath();
  c.fillStyle = fill; c.fill(); c.strokeStyle = '#1e0c33'; c.lineWidth = 1.1; c.stroke();
  return L;   // the underside, for suckers
}
// tentacle centreline: from a root, sweeping out and curling at the tip
function tentacle(root, dir, len, curl, t, ph) {
  const pts = []; let x = root[0], y = root[1], a = dir;
  for (let k = 0; k <= 14; k++) { pts.push([x, y]); const q = k / 14; a += curl * q * q * q * 0.32 + Math.sin(t * 2.2 + ph + q * 3) * 0.05; /* straight out first, curling only near the tip */ x += Math.cos(a) * len / 14; y += Math.sin(a) * len / 14; }
  return pts;
}
const BODIES = {
  // Ink Kraken (Option B Leviathan): muscular midnight-navy ink titan torso, smooth faceless orb head, cyan highlights, golden diamond core & kintsugi cracks, whip arms and kraken tentacles
  kraken(c, t, st) {
    const bob = Math.sin(t * 2) * 1.5, lunge = st.a > 0 ? Math.sin(st.a * Math.PI) * 5 : 0;
    c.fillStyle = 'rgba(14,22,48,.5)'; c.beginPath(); c.ellipse(0, 32, 70, 12, 0, 0, TAU); c.fill();
    const ink = lg(c, 0, -70, 0, 40, ['#2f497e', '#1c2b52', '#0f1730']);
    // upper back tentacles rearing behind shoulders
    [[-18, -22, -2.15, 64, 1.9, 0], [18, -22, -0.99, 64, -1.9, 1]].forEach(([x, y, d, l, cu, ph]) => {
      const P = tentacle([x, y + bob], d, l, cu, t, ph); const U = limb(c, P, 7.5, 1.8, ink);
      c.fillStyle = 'rgba(84,212,240,.85)'; for (let k = 3; k < 13; k += 2) { c.beginPath(); c.arc(U[k][0], U[k][1], 1.4 * (1 - k / 16), 0, TAU); c.fill(); }
    });
    // lower coiled kraken tentacles at the base
    [[-18, 14, 2.85, 62, 2.5, 2], [18, 14, 0.29, 62, -2.5, 3], [-8, 18, 2.35, 50, 2.3, 4], [8, 18, 0.79, 50, -2.3, 5]].forEach(([x, y, d, l, cu, ph]) => {
      const P = tentacle([x, y + bob], d, l + lunge * 0.4, cu, t, ph); const U = limb(c, P, 8.2, 1.8, ink);
      c.fillStyle = 'rgba(84,212,240,.9)'; for (let k = 2; k < 13; k += 2) { c.beginPath(); c.arc(U[k][0], U[k][1], 1.5 * (1 - k / 16), 0, TAU); c.fill(); }
    });
    // massive tentacle-whip arms on left and right
    [[-30, -18, 2.55, 68, -2.8, 6], [30, -18, 0.59, 68, 2.8, 7]].forEach(([x, y, d, l, cu, ph], sd) => {
      const P = tentacle([x, y + bob - lunge * 0.3], d + (sd ? 1 : -1) * lunge * 0.04, l + lunge, cu, t, ph);
      const U = limb(c, P, 10.5, 2.2, ink);
      c.fillStyle = 'rgba(84,212,240,.9)'; for (let k = 3; k < 13; k += 2) { c.beginPath(); c.arc(U[k][0], U[k][1], 1.6 * (1 - k / 16), 0, TAU); c.fill(); }
    });
    // muscular ink titan torso + smooth faceless orb head
    c.save(); c.translate(0, bob - lunge * 0.25);
    c.beginPath(); c.moveTo(-22, 16); c.quadraticCurveTo(-26, -2, -36, -16); c.bezierCurveTo(-40, -34, -22, -44, -12, -40);
    c.lineTo(12, -40); c.bezierCurveTo(22, -44, 40, -34, 36, -16); c.quadraticCurveTo(26, -2, 22, 16); c.quadraticCurveTo(0, 22, -22, 16); c.closePath();
    c.fillStyle = ink; c.fill(); c.strokeStyle = '#0a1022'; c.lineWidth = 1.8; c.stroke();
    // cyan shoulder gloss
    c.fillStyle = 'rgba(82,224,250,.55)'; c.beginPath(); c.ellipse(-25, -32, 8, 3.2, -0.45, 0, TAU); c.fill(); c.beginPath(); c.ellipse(25, -32, 8, 3.2, 0.45, 0, TAU); c.fill();
    // smooth featureless ink dome head sunk between shoulders (strictly no eyes)
    c.beginPath(); c.arc(0, -44, 15.5, 0, TAU); c.fillStyle = lg(c, -12, -60, 12, -28, ['#36558f', '#1c2c54', '#101935']); c.fill(); c.stroke();
    c.fillStyle = 'rgba(95,232,255,.65)'; c.beginPath(); c.ellipse(-6, -52, 5.5, 2.5, -0.55, 0, TAU); c.fill();
    // golden kintsugi lightning cracks & faceted chest diamond core
    c.strokeStyle = '#ffd55a'; c.lineWidth = 1.7; c.lineCap = 'round';
    for (const seg of [[[0, -14], [-14, -20], [-26, -28]], [[0, -14], [14, -20], [26, -28]], [[0, -14], [-11, 2], [-16, 14]], [[0, -14], [11, 2], [16, 14]]]) {
      c.beginPath(); seg.forEach(([px, py], j) => j ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke();
    }
    c.beginPath(); c.moveTo(0, -25); c.lineTo(8, -14); c.lineTo(0, -3); c.lineTo(-8, -14); c.closePath();
    c.fillStyle = lg(c, -8, -25, 8, -3, ['#fff7bf', '#ffd23f', '#e09612']); c.fill(); c.strokeStyle = '#4a2c06'; c.lineWidth = 1.2; c.stroke();
    c.restore();
  },
  // Prism Crystal Dragon, facing the viewer: faceted gem body, neck and head straight at you, wide stance
  prismFront(c, t, st) {
    const bob = Math.sin(t * 2.4) * 1.2, rise = st.a > 0 ? Math.sin(st.a * Math.PI) * 3 : 0;
    const prism = (x0, y0, x1, y1, a) => { const g = lg(c, x0, y0, x1, y1, RAINBOW); return g; };
    const gem = (pts, x0, y0, x1, y1, cx, cy) => {
      c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
      c.fillStyle = '#f4fbff'; c.fill(); c.globalAlpha = 0.62; c.fillStyle = prism(x0, y0, x1, y1); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.8; for (const [x, y] of pts) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(x, y); c.stroke(); }
      c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.strokeStyle = '#2c2a5a'; c.lineWidth = 1.3; c.stroke();
    };
    c.save(); c.translate(0, bob - rise);
    // tail curling out beside the right leg, crystal tip
    const tw = Math.sin(t * 2.6) * 3;
    c.beginPath(); c.moveTo(12, 18); c.quadraticCurveTo(44, 30, 50 + tw * 0.3, 8 + tw); c.lineTo(46 + tw * 0.3, 6 + tw); c.quadraticCurveTo(40, 22, 12, 12); c.closePath(); c.fillStyle = prism(12, 0, 50, 30); c.fill(); c.strokeStyle = '#2c2a5a'; c.lineWidth = 1.1; c.stroke();
    gem([[50 + tw * 0.3, -6 + tw], [56 + tw * 0.3, 6 + tw], [48 + tw * 0.3, 10 + tw], [44 + tw * 0.3, 4 + tw]], 44, -6, 56, 10, 50 + tw * 0.3, 4 + tw);
    // hind legs, wide stance
    for (const sd of [-1, 1]) gem([[sd * 18, 8], [sd * 30, 14], [sd * 30, 34], [sd * 20, 34], [sd * 18, 22]], sd * 18, 8, sd * 30, 34, sd * 24, 22);
    // body: a large faceted gem
    gem([[-20, -30], [0, -40], [20, -30], [24, -4], [12, 16], [-12, 16], [-24, -4]], -24, -40, 24, 16, 0, -10);
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(-12, -28); c.lineTo(-2, -34); c.lineTo(-6, -16); c.closePath(); c.fill();
    // crystal shards on the shoulders (never on the head)
    for (const sd of [-1, 1]) for (const [x, h] of [[16, 14], [24, 10]]) gem([[sd * (x - 4), -30], [sd * x, -30 - h], [sd * (x + 4), -28]], sd * (x - 4), -30 - h, sd * (x + 4), -28, sd * x, -32);
    // front legs with crystal claws
    for (const sd of [-1, 1]) { gem([[sd * 6, 4], [sd * 16, 4], [sd * 15, 34], [sd * 7, 34]], sd * 6, 4, sd * 16, 34, sd * 11, 18);
      c.fillStyle = '#ffffff'; for (const q of [-3, 0, 3]) { c.beginPath(); c.moveTo(sd * 11 + q - 1.4, 34); c.lineTo(sd * 11 + q, 38); c.lineTo(sd * 11 + q + 1.4, 34); c.closePath(); c.fill(); } }
    // neck rising to the head
    gem([[-9, -36], [9, -36], [7, -54], [-7, -54]], -9, -54, 9, -36, 0, -45);
    // head straight at the viewer: a faceted wedge, broad brow, snout pointing down at you; no eyes, no horns
    const H = [[-14, -76], [-6, -82], [6, -82], [14, -76], [15, -64], [7, -52], [0, -49], [-7, -52], [-15, -64]];
    gem(H, -15, -82, 15, -49, 0, -64);
    c.strokeStyle = 'rgba(44,42,90,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-5, -54); c.quadraticCurveTo(0, -51.5, 5, -54); c.stroke();   // closed mouth line
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(-9, -76); c.lineTo(-3, -79); c.lineTo(-6, -68); c.closePath(); c.fill();
    c.restore();
  },
};

/** Limit Break forms. base = the Mythic it grows from; how to draw that base at full power; size; recolour. */
export const LB_FORMS = {
  jewel: { name: 'Prism Crystal Dragon', parts: 'prism', scale: 1.2, body: 'prismFront', base: { lv: 10 } },
  keeper: { name: 'Ronin of a Thousand Swords', parts: 'sovereign', scale: 1.18, hero: 'keeper_lb', base: { sword: 3, scar: 1 }, tint: [['#fff6d8', '#f2c14e'], 0], wash: 0.02 },
  ink3: { name: 'Ink Kraken', parts: 'kraken', scale: 0.98, body: 'kraken', base: {} },
  wanderer: { name: 'Dune Emperor', parts: 'emperor', scale: 1.18, hero: 'wanderer_lb', base: {}, tint: [['#fff6d8', '#f2c14e'], 0], wash: 0.02 },
  chef: { name: 'Feast Master', parts: 'feast', scale: 1.16, hero: 'chef_lb', base: {}, tint: [['#fff6d8', '#f2c14e'], 0], wash: 0.02 },
  blaze: { name: 'Blue Flame Sword Master', parts: 'solarblade', scale: 1.18, base: {}, tint: [['#d8f0ff', '#2f8cff'], 0.22], wash: 0.08 },   // drawn only if blaze_lb.webp is missing
  colossus: { name: 'Citadel Engine', parts: 'citadel', scale: 1.2, base: {}, tint: [['#ffd98a', '#b85a2a'], 0.2], wash: 0.06 },
  sundragon: { name: 'Dwarf Star Dragon', parts: 'solarflare', scale: 1.2, base: {}, tint: [['#fff8c8', '#ff8c1a'], 0.24], wash: 0.09 },
  stormdrg: { name: 'Tempest Dragon', parts: 'tempest', scale: 1.2, base: {}, tint: [['#d8f4ff', '#3a78ff'], 0.24], wash: 0.08 },
  breaker: { name: 'Worldbreaker', parts: 'worldbreaker', scale: 1.2, base: {}, tint: [['#ffe0b2', '#d94a1e'], 0.22], wash: 0.06 },
  falcon: { name: 'Apex Hunter', parts: 'apexhunter', scale: 1.18, base: {}, tint: [['#fff0c2', '#d48b28'], 0.2], wash: 0.08 },
  sat: { name: 'Aegis Orbital Array', parts: 'aegisarray', scale: 1.18, base: {}, tint: [['#d8ffff', '#2b9dff'], 0.22], wash: 0.08 },
  sunarch: { name: 'Dawn Sovereign', parts: 'dawnsovereign', scale: 1.18, base: {}, tint: [['#fff6c4', '#f2a51a'], 0.22], wash: 0.08 },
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
  drawGroup(g, F.hero ? { ...u, id: F.hero } : u, 1, BOX.cx, BOX.cy, { ...st, ...F.base, lb: 0, lbBase: 1 });
  m.setTransform(1, 0, 0, 1, 0, 0); m.drawImage(OFF, 0, 0);
  const [stops, a] = F.tint;
  g.globalCompositeOperation = 'color'; g.globalAlpha = a; g.fillStyle = lg(g, 0, 20, BOX.w, BOX.h - 20, stops); g.fillRect(0, 0, BOX.w, BOX.h);
  if (F.wash && F.tint[1] === 0) { g.globalCompositeOperation = 'source-over'; }
  if (F.wash) { g.globalCompositeOperation = 'screen'; g.globalAlpha = F.wash; g.fillStyle = '#ffffff'; g.fillRect(0, 0, BOX.w, BOX.h); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(MASK, 0, 0);
  g.globalCompositeOperation = 'source-over';
  return OFF;
}

/** size of the new parts (fire, wings, tentacles, sand ring) relative to their drawing */
const PART_SCALE = 0.86;
/** overall size of a form on the board (1 = the first, bigger version) */
const FORM_SCALE = 0.64;

/** true when this Mythic has a Limit Break form */
export const hasLB = id => !!LB_FORMS[id];

/** Draw a Limit Break form with its body centre at (x, y). st = the usual drawing state (t, a, ang, ...). */
export function drawLBForm(c, u, x, y, st) {
  const F = LB_FORMS[u.id]; if (!F) return false;
  const P = PARTS[F.parts], t = st.t || 0, S = F.scale;
  const m = c.getTransform(), res = Math.min(4, Math.max(1.5, Math.hypot(m.a, m.b) * S));
  const img = F.body ? null : recoloured(u, st, F, res);
  // the new parts stay within about one tile around the unit, so neighbours stay visible on the board
  const PS = PART_SCALE;
  c.save(); c.translate(x, y); c.scale(FORM_SCALE, FORM_SCALE);
  c.save(); c.scale(PS, PS); if (P.behindBack) P.behindBack(c, t); P.behind(c, t); c.restore();
  c.save(); c.scale(S, S); if (F.body) BODIES[F.body](c, t, st); else c.drawImage(img, -BOX.cx, -BOX.cy, BOX.w, BOX.h); c.restore();
  c.save(); c.scale(PS, PS); P.front(c, t); c.restore();
  c.restore();
  return true;
}

export const lbName = id => (LB_FORMS[id] && LB_FORMS[id].name) || '';
export const LB_IDS = Object.keys(LB_FORMS).filter(id => UIDX(id) >= 0 && UNITS[UIDX(id)]);
