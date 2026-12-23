// Limit Breaker signature attack, special, ultimate and tap-skill animations.
// Cel-shaded style matching the Limit Break character sprites (dark ink outlines, crisp 2-3 tone fills,
// Head.draw support for tall sky effects on the top road, and strict content rules: no eyes, no faces, no horns).
import { W, H, pathPos } from '../../core/game';
import { Head } from '../headroom.js';

const INK = '#1d1216';
const TAU = Math.PI * 2;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const PRISM = ['#ff5a7a', '#ffb347', '#fff36a', '#6dffb0', '#5ad7ff', '#7a8cff', '#d27aff'];

function diamond(c, x, y, r, col, stroke = INK) {
  c.beginPath();
  c.moveTo(x, y - r * 1.4); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.4); c.lineTo(x - r, y);
  c.closePath();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = Math.max(0.9, r * 0.35); c.stroke(); }
  c.fillStyle = col; c.fill();
}

function star4(c, x, y, r, col, core = '#ffffff') {
  c.save(); c.translate(x, y);
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r;
    i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.16); c.lineJoin = 'round'; c.stroke();
  c.fillStyle = col; c.fill();
  c.beginPath(); c.arc(0, 0, r * 0.24, 0, TAU); c.fillStyle = core; c.fill();
  c.restore();
}

function crossCut(c, x, y, r, col) {
  c.save(); c.lineCap = 'round';
  for (const [lw, cl] of [[4.8, INK], [2.5, col], [1.1, '#ffffff']]) {
    c.strokeStyle = cl; c.lineWidth = lw;
    c.beginPath();
    c.moveTo(x - r, y - r * 0.78); c.lineTo(x + r, y + r * 0.78);
    c.moveTo(x + r, y - r * 0.78); c.lineTo(x - r, y + r * 0.78);
    c.stroke();
  }
  c.restore();
}

function celFlameBlue(c, x, y, w, h, alt) {
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = Math.max(1, w * 0.2);
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.quadraticCurveTo(x - w * 0.56, y - h * 0.55, x + (alt ? 1 : -1) * w * 0.14, y - h);
  c.quadraticCurveTo(x + w * 0.56, y - h * 0.5, x + w / 2, y);
  c.closePath();
  c.stroke(); c.fillStyle = alt ? '#1f6ae0' : '#3ba3ff'; c.fill();
  c.beginPath();
  c.moveTo(x - w * 0.24, y);
  c.quadraticCurveTo(x - w * 0.2, y - h * 0.42, x, y - h * 0.66);
  c.quadraticCurveTo(x + w * 0.2, y - h * 0.4, x + w * 0.24, y);
  c.closePath();
  c.fillStyle = '#dff6ff'; c.fill();
}

function hexPath(c, x, y, rx, ry, rot = 0) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + i * TAU / 6;
    const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath();
}

// Cel-shaded tapered tentacle whip along centerline points [[x,y]...]
function drawTentacleShape(c, pts, w0, w1, bodyCol = '#1c2b54', rimCol = '#4ad4f5') {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const w = w0 + (w1 - w0) * (i / (pts.length - 1));
    const nx = -dy / len, ny = dx / len;
    L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  c.beginPath();
  L.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
  c.closePath();
  c.fillStyle = bodyCol; c.fill();
  c.strokeStyle = '#090e20'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
  // Cyan suction cups along underside
  c.fillStyle = rimCol;
  for (let i = 2; i < L.length - 1; i += 2) {
    const r = Math.max(1.1, 2.5 * (1 - i / L.length));
    c.beginPath(); c.arc(L[i][0], L[i][1], r, 0, TAU); c.fill();
  }
}

// Swooping cel-shaded golden falcon silhouette (faceless V-wing stoop, no eyes)
function drawFalconSilhouette(c, x, y, ang, sc) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(sc, sc);
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(15, 0);                 // sharp beak/head apex
  c.lineTo(4, -4.5);
  c.quadraticCurveTo(-5, -17, -15, -19);   // swept upper wing
  c.quadraticCurveTo(-9, -8, -7, -3.5);
  c.lineTo(-17, -5);               // fanned tail
  c.lineTo(-13, 0);
  c.lineTo(-17, 5);
  c.lineTo(-7, 3.5);
  c.quadraticCurveTo(-9, 8, -15, 19);      // swept lower wing
  c.quadraticCurveTo(-5, 17, 4, 4.5);
  c.closePath();
  c.fillStyle = '#e09a2c'; c.fill(); c.stroke();
  // Golden-cream wing leading-edge highlight
  c.fillStyle = '#fff0b5';
  c.beginPath();
  c.moveTo(12, 0); c.lineTo(3, -3.2); c.lineTo(-11, -15); c.lineTo(-4, -2); c.closePath();
  c.fill();
  c.restore();
}

// Crescent cleave helper used by melee Limit Breakers
function drawCrescentBand(c, R, a0, a1, outerCol, midCol, coreCol) {
  const N = 14, pts = [];
  for (let s = 0; s <= N; s++) {
    const a = a0 + (a1 - a0) * s / N, th = R * 0.36 * Math.sin(Math.PI * s / N);
    pts.push([a, th]);
  }
  const band = (r0, f0) => {
    c.beginPath();
    pts.forEach(([a], s) => { const x = Math.cos(a) * r0 - 6, y = Math.sin(a) * r0; s ? c.lineTo(x, y) : c.moveTo(x, y); });
    for (let s = N; s >= 0; s--) { const [a, th] = pts[s], r = r0 - th * f0; c.lineTo(Math.cos(a) * r - 6, Math.sin(a) * r); }
    c.closePath();
  };
  c.lineJoin = 'round';
  band(R, 1); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillStyle = outerCol; c.fill();
  band(R, 0.56); c.fillStyle = midCol; c.fill();
  band(R, 0.2); c.fillStyle = coreCol; c.fill();
  return pts;
}

// ==================== 1. MELEE LIMIT BREAKER BASIC ATTACKS ====================
export function drawLbSlash(c, f, t, k) {
  switch (f.u) {
    case 'ink3_x': {   // Ink Kraken: whipping midnight-navy tentacle lash + cyan splash & gold kintsugi sparks
      c.save(); c.translate(f.x, f.y); c.rotate(f.ang); c.globalAlpha = 1 - k * k;
      // Expanding dark-ink & cyan splash ring at target feet
      const R = 16 + k * 20;
      c.fillStyle = 'rgba(18,28,64,.42)'; c.beginPath(); c.ellipse(0, 3, R, R * 0.42, 0, 0, TAU); c.fill();
      c.strokeStyle = '#4ad4f5'; c.lineWidth = 2.6 * (1 - k) + 0.8;
      c.beginPath(); c.ellipse(0, 3, R * 0.9, R * 0.38, 0, -0.4 + k, 2.5 + k); c.stroke();
      // Whipping S-curve tentacle lash across target
      const sweep = (k - 0.35) * 1.9;
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const q = i / 8, x = -28 + q * 44, y = Math.sin(q * Math.PI * 1.35 + sweep) * (14 - q * 5);
        pts.push([x, y]);
      }
      drawTentacleShape(c, pts, 6.2, 1.4, '#1d2d59', '#5ee0ff');
      // Golden kintsugi crack flash + ink droplets
      if (k < 0.65) star4(c, 4, 0, 11 * (1 - k / 0.65) + 3, '#ffd24a');
      for (let i = 0; i < 6; i++) {
        const a = -1.4 + i * 0.58 + k * 0.5, d = 10 + k * 24;
        const col = i % 3 === 0 ? '#ffd24a' : i % 2 ? '#4ad4f5' : '#1b2850';
        c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 1;
        c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d * 0.75, 2.6 * (1 - k) + 0.7, 0, TAU); c.fill(); c.stroke();
      }
      c.restore();
      return true;
    }
    case 'blaze_x': {   // Blue Flame Sword Master: cel-shaded azure greatsword crescent + blue flame tongues
      c.save(); c.translate(f.x, f.y); c.rotate(f.ang); c.globalAlpha = 1 - k * k;
      const R = 22 + k * 9, a0 = -1.65, a1 = a0 + clamp01(k * 3.2) * 3.15;
      const pts = drawCrescentBand(c, R, a0, a1, '#1958c7', '#4eb3ff', '#e8f8ff');
      for (let s = 2; s < pts.length - 1; s += 3) {
        const [a] = pts[s], h = 9 * (1 - k) + 3.5;
        c.save(); c.translate(Math.cos(a) * R - 6, Math.sin(a) * R); c.rotate(a + Math.PI / 2);
        celFlameBlue(c, 0, 0, 6.4, h, s % 2 === 0);
        c.restore();
      }
      for (let i = 0; i < 6; i++) {
        const a = a0 + i * 0.55 + k * 0.6, d = R + 4 + k * 17;
        diamond(c, Math.cos(a) * d - 6, Math.sin(a) * d, 1.9 * (1 - k) + 0.6, i % 2 ? '#bfeaff' : '#3ba3ff');
      }
      c.restore();
      return true;
    }
    case 'colossus_x': {   // Citadel Engine: heavy brass-piston ground slam + furnace core flash & steam puffs
      c.save(); c.translate(f.x, f.y); c.globalAlpha = 1 - k * k;
      const R = 14 + k * 26;
      // Radial ground cracks
      c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + 0.25;
        c.beginPath(); c.moveTo(Math.cos(a) * 5, 3 + Math.sin(a) * 2);
        c.lineTo(Math.cos(a) * R * 0.95, 3 + Math.sin(a) * R * 0.4); c.stroke();
      }
      // Brass & furnace shockwave ring
      c.lineWidth = 5 * (1 - k) + 1.5; c.strokeStyle = INK;
      c.beginPath(); c.ellipse(0, 3, R, R * 0.44, 0, 0, TAU); c.stroke();
      c.lineWidth = 2.8 * (1 - k) + 0.8; c.strokeStyle = '#ffbe4f'; c.stroke();
      if (k < 0.55) star4(c, 0, -2, 13 * (1 - k / 0.55) + 4, '#ff9a2e', '#fff6d6');
      // Twin rising white steam puffs
      for (const sd of [-1, 1]) {
        const sx = sd * (8 + k * 18), sy = 2 - k * 16, sr = 4.5 + k * 5;
        c.fillStyle = 'rgba(240,244,250,.85)'; c.strokeStyle = '#4a505c'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(sx, sy, sr * (1 - k * 0.4), 0, TAU); c.fill(); c.stroke();
      }
      c.restore();
      return true;
    }
    case 'breaker_x': {   // Worldbreaker: seismic basalt hammer smash with glowing emerald-jade fissures
      c.save(); c.translate(f.x, f.y); c.globalAlpha = 1 - k * k;
      const R = 16 + k * 28;
      // Glowing jade fault cracks along the ground
      for (const [lw, cl] of [[4.2, '#16241c'], [2, '#5eff9e']]) {
        c.strokeStyle = cl; c.lineWidth = lw * (1 - k * 0.4); c.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const a = f.ang + (i - 2) * 0.52, r1 = R * (0.75 + (i % 2) * 0.25);
          c.beginPath(); c.moveTo(0, 3);
          c.lineTo(Math.cos(a + 0.12) * r1 * 0.5, 3 + Math.sin(a + 0.12) * r1 * 0.24);
          c.lineTo(Math.cos(a) * r1, 3 + Math.sin(a) * r1 * 0.44);
          c.stroke();
        }
      }
      // Emerald shock ring
      c.strokeStyle = INK; c.lineWidth = 4.4 * (1 - k) + 1;
      c.beginPath(); c.ellipse(0, 3, R * 0.85, R * 0.36, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#6dffb0'; c.lineWidth = 2.2 * (1 - k) + 0.6; c.stroke();
      // Flying jagged basalt chunks with jade rims
      for (let i = 0; i < 5; i++) {
        const a = -2.5 + i * 0.62, dx = Math.cos(a) * (6 + k * 22), dy = -Math.sin(k * Math.PI) * (12 + (i % 2) * 7) + 2;
        const sz = (4.2 - (i % 2)) * (1 - k * 0.35);
        c.save(); c.translate(dx, dy); c.rotate(k * 5 + i);
        c.fillStyle = '#434a46'; c.strokeStyle = '#6dffb0'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(-sz, -sz * 0.6); c.lineTo(sz * 0.4, -sz); c.lineTo(sz, sz * 0.5); c.lineTo(-sz * 0.5, sz); c.closePath();
        c.fill(); c.stroke();
        c.restore();
      }
      c.restore();
      return true;
    }
    case 'chef_x': {   // Feast Master: twin gleaming steel cleaver X-chop + golden spice sparks
      c.save(); c.translate(f.x, f.y - 4); c.rotate(f.ang * 0.25); c.globalAlpha = 1 - k * k;
      const R = 18 + k * 7;
      for (const sd of [-1, 1]) {
        c.save(); c.scale(1, sd); c.rotate(-0.55);
        drawCrescentBand(c, R, -1.25, -1.25 + clamp01(k * 3.4) * 2.5, '#8c99a6', '#dfe7ee', '#ffffff');
        c.restore();
      }
      if (k < 0.6) star4(c, 0, 0, 9 * (1 - k / 0.6) + 3, '#ffd24a');
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.4 + k, d = 10 + k * 18;
        diamond(c, Math.cos(a) * d, Math.sin(a) * d, 1.7 * (1 - k) + 0.5, '#ffd65a');
      }
      c.restore();
      return true;
    }
    case 'wanderer_x': {   // Dune Emperor: regal golden scimitar crescent sweep + swirling desert sand grains
      c.save(); c.translate(f.x, f.y); c.rotate(f.ang); c.globalAlpha = 1 - k * k;
      const R = 21 + k * 9, a0 = -1.55, a1 = a0 + clamp01(k * 3.2) * 3.0;
      drawCrescentBand(c, R, a0, a1, '#b8741a', '#f5c242', '#fff8d6');
      // Swirling sand ribbon & golden sand motes
      c.strokeStyle = 'rgba(232,192,108,.8)'; c.lineWidth = 2.2 * (1 - k);
      c.beginPath(); c.arc(-4, 0, R + 5, a0 + 0.3, a1 - 0.1); c.stroke();
      for (let i = 0; i < 7; i++) {
        const a = a0 + i * 0.48 + k * 0.8, d = R + 2 + k * 18;
        c.fillStyle = i % 2 ? '#ffe699' : '#d6a24a';
        c.beginPath(); c.arc(Math.cos(a) * d - 5, Math.sin(a) * d, 2 * (1 - k) + 0.6, 0, TAU); c.fill();
      }
      c.restore();
      return true;
    }
  }
  return false;
}

// ==================== 2. RANGED LIMIT BREAKER BASIC PROJECTILES ====================
export function drawLbProj(c, f, P, t, k) {
  switch (f.p) {
    case 'prismfire': {   // Prism Crystal Dragon: blue-flame & rainbow-diamond comet matching its flaming prism wings
      c.save();
      // Blue flame wisps + refracting rainbow diamond trail behind comet
      for (let i = 6; i >= 1; i--) {
        const tk = Math.max(0, k - i * 0.045);
        const px = f.x1 + (P.x2 - f.x1) * tk, py = f.y1 + (P.y2 - f.y1) * tk + Math.sin(i * 1.9 + t * 18) * 2.5;
        c.fillStyle = i % 2 ? 'rgba(58,155,255,.55)' : 'rgba(180,235,255,.65)';
        c.beginPath(); c.arc(px, py, (5.4 - i * 0.55) * P.sc, 0, TAU); c.fill();
        diamond(c, px, py, (4.0 - i * 0.42) * P.sc, PRISM[(i + Math.floor(t * 14)) % 7], null);
      }
      c.translate(P.x, P.y); c.rotate(P.ang); c.scale(P.sc, P.sc);
      // Blue-flame sheath around faceted prism diamond head
      c.beginPath(); c.moveTo(13, 0); c.lineTo(2, -7.2); c.lineTo(-12, -4.5); c.lineTo(-18, 0); c.lineTo(-12, 4.5); c.lineTo(2, 7.2); c.closePath();
      c.fillStyle = '#3898ff'; c.strokeStyle = INK; c.lineWidth = 1.8; c.fill(); c.stroke();
      c.beginPath(); c.moveTo(10, 0); c.lineTo(2, -4.5); c.lineTo(-9, -2.5); c.lineTo(-13, 0); c.lineTo(-9, 2.5); c.lineTo(2, 4.5); c.closePath();
      c.fillStyle = '#8ef0ff'; c.fill();
      c.beginPath(); c.moveTo(8, 0); c.lineTo(1, -2.6); c.lineTo(-6, 0); c.lineTo(1, 2.6); c.closePath();
      c.fillStyle = '#ffffff'; c.fill();
      c.restore();
      if (k > 0.76) {
        const q = (k - 0.76) / 0.24;
        c.save(); c.globalAlpha = 1 - q;
        c.fillStyle = 'rgba(65,165,255,.45)'; c.beginPath(); c.arc(P.x2, P.y2, 8 + q * 18, 0, TAU); c.fill();
        for (let i = 0; i < 7; i++) {
          const a = i * TAU / 7 + q * 0.6, d = 6 + q * 22;
          diamond(c, P.x2 + Math.cos(a) * d, P.y2 + Math.sin(a) * d * 0.75, 2.9 * (1 - q) + 0.8, PRISM[i]);
        }
        c.restore();
      }
      return true;
    }
    case 'dwarfstar': {   // Dwarf Star Dragon: white-blue star core with violet-blue & gold coronal flares
      c.save();
      for (let i = 4; i >= 1; i--) {
        const tk = Math.max(0, k - i * 0.05);
        const px = f.x1 + (P.x2 - f.x1) * tk, py = f.y1 + (P.y2 - f.y1) * tk;
        c.fillStyle = i % 2 ? 'rgba(138,108,255,.72)' : 'rgba(255,212,98,.78)';
        c.beginPath(); c.arc(px, py, (5.5 - i * 0.9) * P.sc, 0, TAU); c.fill();
      }
      c.translate(P.x, P.y); c.scale(P.sc, P.sc);
      c.save(); c.rotate(t * 8);
      for (let i = 0; i < 6; i++) {
        c.rotate(TAU / 6);
        c.fillStyle = i % 2 ? '#ffd666' : '#7b8cff';
        c.strokeStyle = INK; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(-2.2, 4); c.lineTo(0, 10.5); c.lineTo(2.2, 4); c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
      c.fillStyle = '#70b8ff'; c.strokeStyle = INK; c.lineWidth = 1.8;
      c.beginPath(); c.arc(0, 0, 6.2, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 3.3, 0, TAU); c.fill();
      c.restore();
      if (k > 0.78) {
        const q = (k - 0.78) / 0.22;
        c.save(); c.globalAlpha = 1 - q;
        c.strokeStyle = '#ffd666'; c.lineWidth = 2.6;
        c.beginPath(); c.arc(P.x2, P.y2, 8 + q * 20, 0, TAU); c.stroke();
        star4(c, P.x2, P.y2, 10 * (1 - q) + 3, '#8fb8ff');
        c.restore();
      }
      return true;
    }
    case 'stormjav': {   // Tempest Dragon: thrown cyan-white storm javelin + crackling electric bolt wake
      c.save();
      // Jagged cyan lightning trail behind the javelin
      c.lineCap = 'round';
      for (const [lw, col] of [[4.2, 'rgba(38,90,210,.65)'], [1.8, '#dff9ff']]) {
        c.strokeStyle = col; c.lineWidth = lw;
        c.beginPath(); c.moveTo(f.x1, f.y1);
        for (let i = 1; i <= 5; i++) {
          const q = (i / 6) * k, jx = Math.sin(t * 45 + i * 2.7) * 6, jy = Math.cos(t * 40 + i * 3.1) * 6;
          c.lineTo(f.x1 + (P.x2 - f.x1) * q + jx, f.y1 + (P.y2 - f.y1) * q + jy);
        }
        c.lineTo(P.x, P.y); c.stroke();
      }
      // Cel storm javelin matching stormdrg_lb's held lightning arrows
      c.translate(P.x, P.y); c.rotate(P.ang); c.scale(P.sc, P.sc);
      c.strokeStyle = '#141d42'; c.lineWidth = 4.4; c.beginPath(); c.moveTo(-14, 0); c.lineTo(7, 0); c.stroke();
      c.strokeStyle = '#e8fcff'; c.lineWidth = 2.2; c.stroke();
      // Fletching & diamond head
      c.fillStyle = '#6be2ff'; c.strokeStyle = '#141d42'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(14, 0); c.lineTo(5, -4.5); c.lineTo(7, 0); c.lineTo(5, 4.5); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-11, 0); c.lineTo(-16, -4); c.lineTo(-13, 0); c.lineTo(-16, 4); c.closePath(); c.fill(); c.stroke();
      c.restore();
      return true;
    }
    case 'apexbolt': {   // Apex Hunter: golden-winged hunter lance-bolt + wind slipstream & feather burst
      c.save();
      // Wind slipstream streaks
      const tl = 28 * P.sc;
      c.translate(P.x, P.y); c.rotate(P.ang);
      c.strokeStyle = 'rgba(255,228,150,.7)'; c.lineWidth = 1.8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-tl, -2.5); c.lineTo(-4, -1.5); c.moveTo(-tl * 0.8, 2.5); c.lineTo(-4, 1.5); c.stroke();
      c.scale(P.sc, P.sc);
      // Golden hunter bolt
      c.strokeStyle = INK; c.lineWidth = 3.8; c.beginPath(); c.moveTo(-11, 0); c.lineTo(8, 0); c.stroke();
      c.strokeStyle = '#d98c26'; c.lineWidth = 2; c.stroke();
      // Swept golden feather vanes & broadhead
      c.fillStyle = '#fff0b5'; c.strokeStyle = INK; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(-13, -4.2); c.lineTo(-10, 0); c.lineTo(-13, 4.2); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ffd24a';
      c.beginPath(); c.moveTo(14, 0); c.lineTo(6, -4); c.lineTo(8, 0); c.lineTo(6, 4); c.closePath(); c.fill(); c.stroke();
      c.restore();
      if (k > 0.8) {
        const q = (k - 0.8) / 0.2;
        c.save(); c.globalAlpha = 1 - q;
        crossCut(c, P.x2, P.y2 - 4, 6 + q * 8, '#ffd24a');
        c.restore();
      }
      return true;
    }
    case 'aegisbeam': {   // Aegis Orbital Array: twin-rail violet-cyan Aegis pulse + hex impact lock
      c.save();
      c.translate(P.x, P.y); c.rotate(P.ang); c.scale(P.sc, P.sc);
      const g = c.createLinearGradient(-28, 0, 4, 0);
      g.addColorStop(0, 'rgba(130,90,255,0)'); g.addColorStop(0.55, 'rgba(90,225,255,.9)'); g.addColorStop(1, '#ffffff');
      c.strokeStyle = g; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-26, 0); c.lineTo(2, 0); c.stroke();
      // Orbiting prism diamond head
      diamond(c, 3, 0, 4.4, '#8cf4ff');
      c.restore();
      if (k > 0.76) {
        const q = (k - 0.76) / 0.24;
        c.save(); c.globalAlpha = 1 - q;
        hexPath(c, P.x2, P.y2, 8 + q * 16, (8 + q * 16) * 0.55, q);
        c.strokeStyle = '#6be8ff'; c.lineWidth = 2; c.stroke();
        c.restore();
      }
      return true;
    }
    case 'dawnarrow': {   // Dawn Sovereign: celestial silver-azure & gold arrow matching sunarch_lb's bow
      c.save();
      c.translate(P.x, P.y); c.rotate(P.ang); c.scale(P.sc, P.sc);
      const g = c.createLinearGradient(-30, 0, 4, 0);
      g.addColorStop(0, 'rgba(120,185,255,0)'); g.addColorStop(0.5, 'rgba(165,220,255,.85)'); g.addColorStop(1, 'rgba(255,230,130,.95)');
      c.strokeStyle = g; c.lineWidth = 4.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-28, 0); c.lineTo(4, 0); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-11, 0); c.lineTo(8, 0); c.stroke();
      c.strokeStyle = '#ffe58a'; c.lineWidth = 1.8; c.stroke();
      c.fillStyle = '#e8f6ff'; c.strokeStyle = INK; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(14, 0); c.lineTo(6, -3.8); c.lineTo(8, 0); c.lineTo(6, 3.8); c.closePath(); c.fill(); c.stroke();
      c.restore();
      if (k > 0.8) {
        const q = (k - 0.8) / 0.2;
        c.save(); c.globalAlpha = 1 - q; star4(c, P.x2, P.y2 - 3, 9 * (1 - q) + 3, '#ffe07a'); c.restore();
      }
      return true;
    }
  }
  return false;
}

// ==================== 3. SPECIAL ABILITIES, ULTIMATES & TAP SKILLS ====================

function drawTempestClapBolt(c, f, k) {
  if (k > 0.55) return;
  const q = k / 0.55;
  c.save(); c.globalAlpha = 1 - q * 0.85; c.lineCap = 'round'; c.lineJoin = 'round';
  const segs = [[f.x - 14, f.y - 260], [f.x + 12, f.y - 190], [f.x - 16, f.y - 130], [f.x + 10, f.y - 68], [f.x, f.y]];
  for (const [lw, col] of [[11, INK], [7, '#3b82f6'], [3.2, '#e8fcff']]) {
    c.strokeStyle = col; c.lineWidth = lw * (1 - q * 0.35);
    c.beginPath(); segs.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
  }
  c.restore();
}

function drawAegisUplinkBeams(c, f, k) {
  const pts = f.pts || [];
  pts.forEach(([x, y], idx) => {
    const dl = idx * 0.12, q = clamp01((k - dl) / 0.72);
    if (q <= 0) return;
    c.save();
    // Ground hexagonal lock-on reticle
    const rx = (f.r || 55) * (0.45 + 0.55 * Math.min(1, q * 2.4));
    c.globalAlpha = (1 - q * 0.85);
    hexPath(c, x, y, rx, rx * 0.44, q * 1.8 + idx);
    c.strokeStyle = INK; c.lineWidth = 4.2; c.stroke();
    c.strokeStyle = '#5ee8ff'; c.lineWidth = 2.2; c.stroke();
    // Vertical orbital laser column from sky
    const beamFade = q < 0.2 ? q / 0.2 : 1 - (q - 0.2) / 0.8;
    const w = (16 - q * 8) * beamFade;
    if (w > 0.6) {
      c.globalAlpha = beamFade;
      const topY = y - 280;
      c.fillStyle = 'rgba(120,105,255,.45)'; c.fillRect(x - w * 1.25, topY, w * 2.5, y - topY);
      c.fillStyle = '#6beaff'; c.fillRect(x - w * 0.7, topY, w * 1.4, y - topY);
      c.fillStyle = '#ffffff'; c.fillRect(x - w * 0.28, topY, w * 0.56, y - topY);
      star4(c, x, y - 2, 12 * beamFade + 4, '#7cf2ff');
    }
    c.restore();
  });
}

function drawApexSkyhunt(c, f, k) {
  const pts = f.pts || [];
  pts.forEach(([x, y], idx) => {
    const dl = (idx % 6) * 0.06, q = clamp01((k - dl) / 0.66);
    if (q <= 0) return;
    const sx = x + (idx % 2 ? 48 : -48), sy = y - 220;
    c.save();
    if (q < 0.58) {
      const r = q / 0.58, e = r * r;
      const fx = sx + (x - sx) * e, fy = sy + (y - sy) * e;
      const ang = Math.atan2(y - sy, x - sx);
      c.strokeStyle = 'rgba(255,222,120,.75)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx + (fx - sx) * 0.35, sy + (fy - sy) * 0.35); c.lineTo(fx, fy); c.stroke();
      drawFalconSilhouette(c, fx, fy, ang, 1.05);
    } else {
      const b = (q - 0.58) / 0.42;
      c.globalAlpha = 1 - b;
      crossCut(c, x, y - 5, 8 + b * 12, '#ffd24a');
      for (let j = 0; j < 3; j++) {
        const a = -2.3 + j * 0.8 + idx, d = 6 + b * 18;
        diamond(c, x + Math.cos(a) * d, y - 6 + Math.sin(a) * d, 2 * (1 - b) + 0.6, '#ffe89e');
      }
    }
    c.restore();
  });
}

function drawCinderPillars(c, f, k) {
  (f.pts || []).forEach(([x, y], idx) => {
    const dl = (idx % 5) * 0.04, q = clamp01((k - dl) / 0.8);
    if (q <= 0) return;
    const rise = q < 0.3 ? q / 0.3 : 1, fade = q < 0.4 ? 1 : 1 - (q - 0.4) / 0.6;
    const h = 95 * rise, w = 22 * (1 - q * 0.35);
    c.save(); c.globalAlpha = fade;
    c.fillStyle = 'rgba(45,140,255,.38)'; c.beginPath(); c.ellipse(x, y + 3, 24 * rise, 9 * rise, 0, 0, TAU); c.fill();
    celFlameBlue(c, x, y + 2, w, h, idx % 2 === 0);
    if (q < 0.45) star4(c, x, y - 8, 10 * (1 - q / 0.45) + 3, '#7ccbff');
    c.restore();
  });
}

export function drawLbFx(c, f, t, k) {
  switch (f.k) {
    // ---- INK KRAKEN: Ink Tide (sp) & Abyssal Surge (ult) ----
    case 'kraken_tide': {
      c.save(); c.translate(f.x, f.y);
      const R = f.r * (0.28 + 0.78 * Math.pow(k, 0.7)), fade = 1 - k * k;
      c.globalAlpha = fade;
      // Dark abyssal ink pool surge
      const gr = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
      gr.addColorStop(0, 'rgba(255,216,88,.45)');
      gr.addColorStop(0.45, 'rgba(24,42,92,.65)');
      gr.addColorStop(0.85, 'rgba(54,195,235,.55)');
      gr.addColorStop(1, 'rgba(14,22,52,0)');
      c.fillStyle = gr; c.beginPath(); c.ellipse(0, 2, R, R * 0.56, 0, 0, TAU); c.fill();
      // Cel-outlined cyan tidal crest ring
      c.strokeStyle = '#0a1024'; c.lineWidth = 5.5 * (1 - k * 0.5);
      c.beginPath(); c.ellipse(0, 2, R * 0.92, R * 0.5, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#5ee2ff'; c.lineWidth = 2.6 * (1 - k * 0.4); c.stroke();
      // 4 erupting cel tentacles whipping around the tidal ring
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + 0.4 + k * 0.8;
        const bx = Math.cos(a) * R * 0.62, by = 2 + Math.sin(a) * R * 0.34;
        const dir = Math.cos(a) >= 0 ? 1 : -1, h = (34 - k * 8) * Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.65);
        if (h > 4) {
          const pts = [];
          for (let s = 0; s <= 6; s++) {
            const q = s / 6;
            pts.push([bx + dir * (q * 12 + Math.sin(q * 3 + k * 6) * 5), by - q * h]);
          }
          drawTentacleShape(c, pts, 5.2, 1.3, '#1c2b54', '#5ee0ff');
        }
      }
      // Golden diamond core sparks
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 - k * 1.1, d = R * (0.35 + k * 0.65);
        diamond(c, Math.cos(a) * d, 2 + Math.sin(a) * d * 0.52 - Math.sin(k * Math.PI) * 10, 2.5 * (1 - k) + 0.7, i % 2 ? '#ffd24a' : '#5ee2ff');
      }
      c.restore();
      return true;
    }
    case 'ult_abyssal': {   // Ink Kraken Ultimate: Abyssal Surge (replaces TV bluescreen ':(' faces!)
      const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3, open = Math.min(1, k * 3.2);
      const R = Math.min(f.r, 185) * open;
      c.save(); c.globalAlpha = fade;
      // Swirling midnight-navy abyssal maelstrom around Ink Kraken
      c.save(); c.translate(f.x, f.y + 6);
      const vg = c.createRadialGradient(0, 0, 8, 0, 0, R);
      vg.addColorStop(0, 'rgba(12,18,44,.82)');
      vg.addColorStop(0.65, 'rgba(26,46,98,.55)');
      vg.addColorStop(0.92, 'rgba(74,212,245,.45)');
      vg.addColorStop(1, 'rgba(12,18,44,0)');
      c.fillStyle = vg; c.beginPath(); c.ellipse(0, 0, R, R * 0.55, 0, 0, TAU); c.fill();
      c.lineCap = 'round';
      for (let arm = 0; arm < 6; arm++) {
        const a0 = arm * TAU / 6 - k * 4.5;
        c.strokeStyle = arm % 2 ? '#52daf8' : '#ffd24a';
        c.lineWidth = 3 * (1 - k * 0.4);
        c.beginPath(); c.ellipse(0, 0, R * 0.72, R * 0.38, 0, a0, a0 + 0.75); c.stroke();
      }
      c.restore();
      // Giant kraken tentacles erupting & slamming at struck raiders (up to 12) + around the vortex
      const spots = (f.pts && f.pts.length ? f.pts.slice(0, 12) : Array.from({ length: 8 }, (_, i) => [f.x + Math.cos(i * TAU / 8) * R * 0.7, f.y + Math.sin(i * TAU / 8) * R * 0.38]));
      spots.forEach(([tx, ty], i) => {
        const dl = (i % 6) * 0.05, q = clamp01((k - dl) / 0.75);
        if (q <= 0) return;
        const slam = q < 0.38 ? q / 0.38 : 1, curl = q < 0.38 ? -1 : (q - 0.38) / 0.62;
        const dir = i % 2 ? 1 : -1, h = 56 * Math.sin(Math.min(1, q * 1.4) * Math.PI * 0.72);
        const pts = [];
        for (let s = 0; s <= 7; s++) {
          const u = s / 7;
          pts.push([tx - dir * 10 + dir * u * u * (18 + curl * 16), ty + 4 - u * h + (curl > 0 ? u * u * curl * 18 : 0)]);
        }
        c.save(); c.globalAlpha = fade * (q > 0.7 ? (1 - q) / 0.3 : 1);
        c.fillStyle = 'rgba(14,22,52,.7)'; c.beginPath(); c.ellipse(tx, ty + 4, 15 * slam, 6 * slam, 0, 0, TAU); c.fill();
        drawTentacleShape(c, pts, 7.6, 1.8, '#1b2b54', '#5ee2ff');
        if (q > 0.32 && q < 0.68) star4(c, tx, ty - 2, 11 * (1 - Math.abs(q - 0.5) * 5) + 3, '#ffd24a');
        c.restore();
      });
      c.restore();
      return true;
    }

    // ---- BLUE FLAME SWORD MASTER: Blue Flame Cleave (sp) & Cinder Detonate (act) ----
    case 'blaze_cleave': {
      c.save(); c.translate(f.x, f.y); c.globalAlpha = 1 - k * k;
      const R = f.r * (0.3 + 0.72 * Math.pow(k, 0.65));
      // Sweeping azure greatsword wave ring
      c.save(); c.rotate(f.ang || 0);
      drawCrescentBand(c, R * 0.85, -1.85, 1.85, '#1958c7', '#4db5ff', '#e8f9ff');
      c.restore();
      // Circle of 10 roaring blue cel-flames
      for (let i = 0; i < 10; i++) {
        const a = i * TAU / 10 + k * 0.7, px = Math.cos(a) * R * 0.78, py = Math.sin(a) * R * 0.45;
        celFlameBlue(c, px, py + 4, 10, (24 - k * 10) + (i % 2) * 5, i % 2 === 0);
      }
      c.restore();
      return true;
    }
    case 'cinder_detonate': {
      drawCinderPillars(c, f, k);
      Head.draw(c2 => drawCinderPillars(c2, f, k));
      return true;
    }

    // ---- CITADEL ENGINE: Siege Piston (sp) & Steam Vent (act) ----
    case 'citadel_piston': {
      c.save(); c.translate(f.x, f.y);
      const R = f.r * (0.26 + 0.76 * Math.pow(k, 0.65)), fade = 1 - k * k;
      c.globalAlpha = fade;
      // Rotating toothed golden cog shockwave ring on the ground
      c.save(); c.scale(1, 0.5); c.rotate(k * 1.8);
      c.strokeStyle = INK; c.lineWidth = 7 * (1 - k * 0.4);
      c.beginPath(); c.arc(0, 0, R * 0.85, 0, TAU); c.stroke();
      c.strokeStyle = '#e5a93c'; c.lineWidth = 3.8 * (1 - k * 0.4); c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        c.save(); c.rotate(a);
        c.fillStyle = '#ffcf6a'; c.strokeStyle = INK; c.lineWidth = 1.4;
        c.beginPath(); c.rect(-4.5, -R * 0.96, 9, R * 0.16); c.fill(); c.stroke();
        c.restore();
      }
      c.restore();
      // Heavy iron-and-brass piston stamp slamming onto center
      if (k < 0.62) {
        const q = k / 0.62, drop = q < 0.3 ? -55 * (1 - q / 0.3) : 0, al = q < 0.45 ? 1 : 1 - (q - 0.45) / 0.55;
        c.save(); c.globalAlpha = fade * al; c.translate(0, drop);
        c.fillStyle = '#3f4654'; c.strokeStyle = INK; c.lineWidth = 2.4;
        c.beginPath(); c.roundRect(-20, -36, 40, 28, 6); c.fill(); c.stroke();
        c.fillStyle = '#e5a93c'; c.fillRect(-20, -15, 40, 6); c.strokeRect(-20, -15, 40, 6);
        star4(c, 0, -4, 15 * (1 - q * 0.4), '#ff9c38');
        c.restore();
      }
      // Twin pressurised white steam jets
      for (const sd of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const d = 18 + k * 55 + j * 12, sr = (7 + j * 3) * (1 - k * 0.45);
          c.fillStyle = 'rgba(240,245,252,.82)'; c.strokeStyle = '#4e5563'; c.lineWidth = 1.2;
          c.beginPath(); c.arc(sd * d, -4 - k * 14 - j * 4, sr, 0, TAU); c.fill(); c.stroke();
        }
      }
      c.restore();
      return true;
    }
    case 'steam_vent': {
      c.save(); c.globalAlpha = 1 - k * k;
      (f.pts || [[f.x, f.y]]).forEach(([x, y], i) => {
        const q = clamp01((k - (i % 5) * 0.05) / 0.8);
        if (q <= 0) return;
        for (let j = 0; j < 3; j++) {
          const py = y + 2 - (q * 36 + j * 10), pr = (6 + j * 3.5) * (1 - q * 0.35);
          c.fillStyle = j === 0 ? 'rgba(255,205,120,.8)' : 'rgba(242,246,252,.85)';
          c.strokeStyle = '#4c5361'; c.lineWidth = 1.2;
          c.beginPath(); c.arc(x + Math.sin(i + j * 2.1) * 6, py, pr, 0, TAU); c.fill(); c.stroke();
        }
      });
      c.restore();
      return true;
    }

    // ---- WORLDBREAKER: Tectonic Rift (sp), World Landslide (ult), Fault Line (act) ----
    case 'tectonic_rift': {
      c.save(); c.translate(f.x, f.y); c.globalAlpha = 1 - k * k;
      const R = f.r * (0.32 + 0.72 * Math.pow(k, 0.6));
      // Three branching emerald-lit tectonic fault chasms
      for (let b = -1; b <= 1; b++) {
        const a = (f.ang || 0) + b * 0.72;
        const p1 = [Math.cos(a + 0.14) * R * 0.45, Math.sin(a + 0.14) * R * 0.25];
        const p2 = [Math.cos(a - 0.1) * R * 0.95, Math.sin(a - 0.1) * R * 0.5];
        for (const [lw, col] of [[9, INK], [5, '#25a85c'], [2.2, '#b8ffd4']]) {
          c.strokeStyle = col; c.lineWidth = lw * (1 - k * 0.35); c.lineCap = 'round'; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(0, 2); c.lineTo(p1[0], 2 + p1[1]); c.lineTo(p2[0], 2 + p2[1]); c.stroke();
        }
      }
      // Ring of erupting basalt stone spires with jade veins
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + 0.2, px = Math.cos(a) * R * 0.76, py = 4 + Math.sin(a) * R * 0.4;
        const h = (24 - (i % 2) * 6) * Math.sin(Math.min(1, k * 2) * Math.PI * 0.62);
        if (h > 3) {
          c.fillStyle = '#3d4540'; c.strokeStyle = INK; c.lineWidth = 1.8;
          c.beginPath(); c.moveTo(px - 6, py); c.lineTo(px + (i % 2 ? 2 : -2), py - h); c.lineTo(px + 6, py); c.closePath();
          c.fill(); c.stroke();
          c.strokeStyle = '#6dffb0'; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(px, py - 2); c.lineTo(px + (i % 2 ? 1 : -1), py - h * 0.72); c.stroke();
        }
      }
      c.restore();
      return true;
    }
    case 'ult_landslide': {
      const pts = f.pts || [];
      pts.forEach(([x, y], i) => {
        const dl = (i % 6) * 0.06, q = clamp01((k - dl) / 0.7);
        if (q <= 0) return;
        c.save();
        if (q < 0.42) {
          const r = q / 0.42, by = y - 140 * (1 - r * r);
          c.fillStyle = 'rgba(20,28,22,.35)'; c.beginPath(); c.ellipse(x, y + 3, 14 * r + 4, 5 * r + 2, 0, 0, TAU); c.fill();
          c.translate(x, by); c.rotate(r * 2.5 + i);
          c.fillStyle = '#3e4742'; c.strokeStyle = INK; c.lineWidth = 2.2;
          c.beginPath(); c.moveTo(-12, -6); c.lineTo(-2, -13); c.lineTo(12, -5); c.lineTo(9, 10); c.lineTo(-9, 11); c.closePath();
          c.fill(); c.stroke();
          c.strokeStyle = '#6dffb0'; c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(-6, -3); c.lineTo(2, 1); c.lineTo(7, -4); c.moveTo(2, 1); c.lineTo(0, 8); c.stroke();
        } else {
          const b = (q - 0.42) / 0.58;
          c.globalAlpha = 1 - b;
          c.strokeStyle = '#6dffb0'; c.lineWidth = 3 * (1 - b);
          c.beginPath(); c.ellipse(x, y + 3, 12 + b * 24, 5 + b * 10, 0, 0, TAU); c.stroke();
          star4(c, x, y - 2, 9 * (1 - b) + 2, '#6dffb0');
        }
        c.restore();
      });
      return true;
    }
    case 'fault_line': {
      const pts = f.pts || [];
      c.save(); c.globalAlpha = 1 - k * k; c.lineCap = 'round'; c.lineJoin = 'round';
      pts.forEach(([x, y], i) => {
        for (const [lw, col] of [[6, INK], [2.6, '#6dffb0']]) {
          c.strokeStyle = col; c.lineWidth = lw * (1 - k * 0.4);
          c.beginPath(); c.moveTo(x - 16, y + 4); c.lineTo(x - 4, y - 2); c.lineTo(x + 5, y + 5); c.lineTo(x + 17, y - 1); c.stroke();
        }
      });
      c.restore();
      return true;
    }

    // ---- FEAST MASTER: Grand Dice (sp) & Serve the Team (act) ----
    case 'feast_dice': {
      let tx = f.x, ty = f.y;
      if (f.e && f.e.hp > 0) [tx, ty] = pathPos(f.e.d);
      c.save(); c.translate(tx, ty - 6);
      // 8 sequential gleaming cleaver slashes forming a crisp dice cross-grid
      const angles = [-0.75, 0.78, -0.1, 1.48, -0.82, 0.72, 0.18, -1.42];
      const offsets = [[-7, -5], [6, -5], [0, -8], [-8, 0], [7, 5], [-6, 5], [0, 8], [8, 0]];
      for (let i = 0; i < 8; i++) {
        const q = clamp01((k - i * 0.065) / 0.36);
        if (q <= 0 || q >= 1) continue;
        const [ox, oy] = offsets[i], a = angles[i], L = 24 * Math.sin(q * Math.PI * 0.85) + 8;
        c.save(); c.translate(ox, oy); c.rotate(a); c.globalAlpha = 1 - q * 0.7;
        c.lineCap = 'round';
        c.strokeStyle = INK; c.lineWidth = 5.2 * (1 - q * 0.4);
        c.beginPath(); c.moveTo(-L, 0); c.lineTo(L, 0); c.stroke();
        c.strokeStyle = i % 2 ? '#ffe07a' : '#ffffff'; c.lineWidth = 2.6 * (1 - q * 0.4); c.stroke();
        c.restore();
      }
      // Flying diced fruit/veggie cubes & golden stars
      const cubeCols = ['#ff5c6c', '#6cd95c', '#ffb838', '#ffe97a'];
      for (let i = 0; i < 8; i++) {
        const a = -2.6 + i * 0.58, d = 6 + k * 28, lift = Math.sin(k * Math.PI) * 14;
        const px = Math.cos(a) * d, py = Math.sin(a) * d * 0.65 - lift;
        c.save(); c.translate(px, py); c.rotate(k * 7 + i); c.globalAlpha = 1 - k;
        c.fillStyle = cubeCols[i % 4]; c.strokeStyle = INK; c.lineWidth = 1.2;
        c.fillRect(-3, -3, 6, 6); c.strokeRect(-3, -3, 6, 6);
        c.restore();
      }
      if (k < 0.7) star4(c, 0, 0, 10 * (1 - k / 0.7) + 3, '#ffd24a');
      c.restore();
      return true;
    }
    case 'feast_serve': {
      c.save(); c.globalAlpha = 1 - k;
      (f.pts || [[f.x, f.y]]).forEach(([x, y], i) => {
        star4(c, x, y - 22 - k * 14, 7 * (1 - k * 0.4), '#ffd65a');
        c.strokeStyle = 'rgba(255,238,185,.85)'; c.lineWidth = 2; c.lineCap = 'round';
        const sx = x + ((i % 2) ? 6 : -6), sy = y - 10 - k * 18;
        c.beginPath(); c.moveTo(sx, sy + 8); c.bezierCurveTo(sx + 5, sy + 3, sx - 5, sy - 3, sx, sy - 8); c.stroke();
      });
      c.restore();
      return true;
    }

    // ---- DUNE EMPEROR: Sand Blades (sp), Great Sandstorm (ult), Mirage Step (act) ----
    case 'emperor_blades': {
      const pts = f.pts || [];
      pts.forEach((pt, i) => {
        let [tx, ty] = pt;
        if (f.es && f.es[i] && f.es[i].hp > 0) [tx, ty] = pathPos(f.es[i].d);
        const dl = i * 0.055, q = clamp01((k - dl) / 0.65);
        if (q <= 0) return;
        c.save();
        if (q < 0.58) {
          const r = q / 0.58, bend = (i % 2 ? 1 : -1) * 28 * Math.sin(r * Math.PI);
          const ang0 = Math.atan2(ty - f.y0, tx - f.x0);
          const px = f.x0 + (tx - f.x0) * r - Math.sin(ang0) * bend;
          const py = f.y0 + (ty - f.y0) * r + Math.cos(ang0) * bend;
          // Sand wake
          c.strokeStyle = 'rgba(242,196,92,.7)'; c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.moveTo(f.x0, f.y0 - 6); c.quadraticCurveTo((f.x0 + px) / 2 - Math.sin(ang0) * bend, (f.y0 + py) / 2 + Math.cos(ang0) * bend, px, py); c.stroke();
          // Spinning golden sand-scimitar blade
          c.translate(px, py); c.rotate(ang0 + r * 5);
          drawCrescentBand(c, 16, -1.35, 1.35, '#b8741a', '#f5c242', '#fff8d6');
        } else {
          const b = (q - 0.58) / 0.42;
          c.globalAlpha = 1 - b;
          crossCut(c, tx, ty - 4, 8 + b * 11, '#ffd24a');
        }
        c.restore();
      });
      return true;
    }
    case 'ult_sandstorm': {
      c.save(); c.globalAlpha = (1 - k) * 0.92;
      // Sweeping golden desert gale across the whole battlefield
      const cx = W / 2, cy = H / 2, R = 60 + k * 460;
      const gr = c.createRadialGradient(cx, cy, 10, cx, cy, R);
      gr.addColorStop(0, 'rgba(255,236,165,.55)');
      gr.addColorStop(0.55, 'rgba(224,172,78,.42)');
      gr.addColorStop(1, 'rgba(180,125,40,0)');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.lineCap = 'round';
      for (let i = 0; i < 24; i++) {
        const y = (i / 24) * H + Math.sin(k * 8 + i) * 14;
        const x0 = -60 + k * (W + 160) * (0.7 + (i % 4) * 0.12) - (i % 5) * 55;
        c.strokeStyle = i % 3 === 0 ? '#fff4c4' : '#e6b24c';
        c.lineWidth = 3.2 - (i % 3) * 0.7;
        c.beginPath(); c.moveTo(x0 - 75, y); c.quadraticCurveTo(x0 - 35, y - 10, x0, y + 3); c.stroke();
      }
      c.restore();
      return true;
    }
    case 'mirage_step': {
      c.save(); c.translate(f.x, f.y); c.globalAlpha = 1 - k;
      const R = f.r * (0.2 + 0.8 * k);
      c.strokeStyle = '#ffd24a'; c.lineWidth = 3.5 * (1 - k) + 1;
      c.setLineDash([10, 6]); c.beginPath(); c.arc(0, 0, R, k * 3, TAU + k * 3); c.stroke(); c.setLineDash([]);
      c.restore();
      return true;
    }

    // ---- PRISM CRYSTAL DRAGON: Prism Beam (sp), Blue Inferno (ult), Diamond Hide (act) ----
    case 'prism_beams': {
      const pts = f.pts || [];
      const fade = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
      c.save();
      // Prism origin flare at dragon
      if (k < 0.6) star4(c, f.x0, f.y0, 16 * (1 - k / 0.6) + 4, '#8fe8ff');
      pts.forEach((pt, i) => {
        let [tx, ty] = pt;
        if (f.es && f.es[i] && f.es[i].hp > 0) [tx, ty] = pathPos(f.es[i].d);
        const col = PRISM[i % PRISM.length];
        const reach = Math.min(1, k * 4.5);
        const ex = f.x0 + (tx - f.x0) * reach, ey = f.y0 + (ty - f.y0) * reach;
        c.save(); c.globalAlpha = fade; c.lineCap = 'round';
        for (const [lw, cl] of [[8.5, INK], [5.4, col], [2.2, '#ffffff']]) {
          c.strokeStyle = cl; c.lineWidth = lw * (0.5 + 0.5 * fade);
          c.beginPath(); c.moveTo(f.x0, f.y0); c.lineTo(ex, ey); c.stroke();
        }
        if (reach >= 1) {
          star4(c, tx, ty - 3, 11 * fade + 3, col);
          for (let j = 0; j < 4; j++) {
            const a = j * 1.57 + k * 4 + i, d = 6 + k * 20;
            diamond(c, tx + Math.cos(a) * d, ty - 3 + Math.sin(a) * d * 0.75, 2.5 * fade + 0.6, PRISM[(i + j * 2) % 7]);
          }
        }
        c.restore();
      });
      c.restore();
      return true;
    }
    case 'tentacle': {   // Abyssal Evolution: a tentacle comes out of the ink beside a raider and slaps it
      const q = k < 0.4 ? k / 0.4 : 1, up = k < 0.75 ? Math.min(1, k * 4) : (1 - k) / 0.25, s = f.s || 1, pts = [];
      const bend = -1.1 + 2.3 * q * q;
      let x = f.x - s * 20, y = f.y + 9, a = -Math.PI / 2; for (let i = 0; i <= 8; i++) { pts.push([x, y]); a += s * bend * 0.27; x += Math.cos(a) * 5.4 * up; y += Math.sin(a) * 5.4 * up; }
      c.save(); c.globalAlpha = Math.min(1, up * 1.5); c.fillStyle = 'rgba(12,18,46,.75)'; c.beginPath(); c.ellipse(f.x - s * 20, f.y + 10, 10 * up, 4 * up, 0, 0, TAU); c.fill();
      drawTentacleShape(c, pts, 5.4, 1.4, '#26305f', '#5ee2ff');
      if (k > 0.36 && k < 0.62) star4(c, f.x, f.y - 3, 10 * (1 - (k - 0.36) / 0.26) + 2, '#ffd24a');
      c.restore(); return true;
    }
    case 'prismburst': {   // Prismatic Bloom: a crystal bursts (prismfx.js shows it; this is for devices without WebGL)
      if (f._gl !== 0) return true;
      const col = ['#ff6f86', '#ffbe4a', '#5fdc86', '#5cc4ff', '#b47dff'][f.n % 5], R = f.r * (1 - (1 - k) ** 2);
      c.save(); c.translate(f.x, f.y); c.globalAlpha = (1 - k) * 0.55; const g = c.createRadialGradient(0, 0, R * 0.2, 0, 0, R + 1); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, col); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R + 1, 0, TAU); c.fill();
      c.globalAlpha = 1 - k; c.strokeStyle = col; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.arc(0, 0, R * 0.92, 0, TAU); c.stroke();
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + f.n, d = R * (0.45 + 0.5 * ((i * 0.37) % 1)); diamond(c, Math.cos(a) * d, Math.sin(a) * d, (f.big ? 6 : 4.5) * (1 - k) + 0.8, i % 2 ? '#ffffff' : col); }
      if (k < 0.4) star4(c, 0, -4, (f.big ? 26 : 18) * (1 - k / 0.4) + 4, col); c.restore(); return true;
    }
    case 'ult_blue_inferno': {
      const R = 35 + k * 520;
      c.save(); c.globalAlpha = 1 - k;
      // Expanding azure-prismatic fire nova from Prism Crystal Dragon
      const gg = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
      gg.addColorStop(0, 'rgba(245,252,255,1)');
      gg.addColorStop(0.28, 'rgba(110,215,255,.85)');
      gg.addColorStop(0.65, 'rgba(45,115,255,.45)');
      gg.addColorStop(1, 'rgba(30,55,200,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(f.x, f.y, R, 0, TAU); c.fill();
      // Prismatic refraction rays
      c.save(); c.translate(f.x, f.y); c.rotate(k * 1.8);
      for (let i = 0; i < 14; i++) {
        c.rotate(TAU / 14);
        c.fillStyle = PRISM[i % 7]; c.globalAlpha = (1 - k) * 0.55;
        c.beginPath(); c.moveTo(-4, 18); c.lineTo(0, 18 + R * 0.85); c.lineTo(4, 18); c.closePath(); c.fill();
      }
      c.restore();
      // Raining blue-fire crystal meteors onto raiders
      (f.pts || []).forEach(([x, y], i) => {
        const q = clamp01((k - (i % 5) * 0.06) / 0.65);
        if (q <= 0 || q >= 1) return;
        const my = y - 110 * (1 - q);
        celFlameBlue(c, x, my + 8, 12, 26, i % 2 === 0);
        diamond(c, x, my, 4.5, PRISM[i % 7]);
      });
      c.restore();
      return true;
    }
    case 'diamond_hide': {
      c.save(); c.globalAlpha = 1 - k;
      (f.pts || [[f.x, f.y]]).forEach(([x, y], i) => {
        diamond(c, x, y - 20 - k * 10, 6.5 * (1 - k * 0.35), PRISM[i % 7]);
      });
      c.restore();
      return true;
    }

    // ---- DWARF STAR DRAGON: Coronal Burst (sp) & Solar Eclipse (act) ----
    case 'coronal_burst': {
      c.save(); c.translate(f.x, f.y);
      const R = f.r * (0.24 + 0.8 * Math.pow(k, 0.65)), fade = 1 - k * k;
      c.globalAlpha = fade;
      const gg = c.createRadialGradient(0, 0, 2, 0, 0, R);
      gg.addColorStop(0, '#ffffff');
      gg.addColorStop(0.32, 'rgba(155,205,255,.9)');
      gg.addColorStop(0.68, 'rgba(130,92,245,.55)');
      gg.addColorStop(1, 'rgba(255,190,70,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
      // 8 looping golden-violet solar prominence arcs
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + k * 1.4;
        c.save(); c.rotate(a);
        c.strokeStyle = INK; c.lineWidth = 4.4 * (1 - k * 0.4);
        c.beginPath(); c.arc(R * 0.52, 0, R * 0.28, -1.2, 1.2); c.stroke();
        c.strokeStyle = i % 2 ? '#ffd86b' : '#9bb8ff'; c.lineWidth = 2.4 * (1 - k * 0.4); c.stroke();
        c.restore();
      }
      star4(c, 0, 0, 18 * (1 - k * 0.6) + 4, '#ffd86b', '#ffffff');
      c.restore();
      return true;
    }
    case 'solar_eclipse': {
      c.save();
      const fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35, open = Math.min(1, k * 3);
      c.globalAlpha = fade;
      // Blazing dark-disc solar corona above the Dwarf Star Dragon
      const ex = f.x, ey = Math.max(36, f.y - 26), R = 28 * open;
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12 + k * 2;
        c.fillStyle = i % 2 ? '#ffd86b' : '#9bb8ff';
        c.beginPath();
        c.moveTo(ex + Math.cos(a - 0.12) * R, ey + Math.sin(a - 0.12) * R);
        c.lineTo(ex + Math.cos(a) * (R + 18), ey + Math.sin(a) * (R + 18));
        c.lineTo(ex + Math.cos(a + 0.12) * R, ey + Math.sin(a + 0.12) * R);
        c.closePath(); c.fill();
      }
      c.fillStyle = '#121024'; c.strokeStyle = '#fff3c4'; c.lineWidth = 3;
      c.beginPath(); c.arc(ex, ey, R, 0, TAU); c.fill(); c.stroke();
      (f.pts || []).forEach(([x, y]) => {
        if (k < 0.6) star4(c, x, y - 4, 8 * (1 - k / 0.6) + 2, '#ffd86b');
      });
      c.restore();
      return true;
    }

    // ---- TEMPEST DRAGON: Tempest Clap (sp) ----
    case 'tempest_clap': {
      drawTempestClapBolt(c, f, k);
      Head.draw(c2 => drawTempestClapBolt(c2, f, k));
      c.save(); c.translate(f.x, f.y); c.globalAlpha = 1 - k * k;
      const R = f.r * (0.25 + 0.78 * Math.pow(k, 0.6));
      // Jagged lightning shockwave polygon ring
      for (const [lw, col] of [[5.2, INK], [2.8, '#6be6ff']]) {
        c.strokeStyle = col; c.lineWidth = lw * (1 - k * 0.4); c.lineJoin = 'round';
        c.beginPath();
        const N = 18;
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * TAU, jag = 1 + ((i % 2) ? 0.12 : -0.08);
          const px = Math.cos(a) * R * jag, py = Math.sin(a) * R * 0.52 * jag;
          i ? c.lineTo(px, py) : c.moveTo(px, py);
        }
        c.closePath(); c.stroke();
      }
      star4(c, 0, -2, 16 * (1 - k) + 4, '#7ceeff');
      c.restore();
      return true;
    }

    // ---- APEX HUNTER: Apex Dive (sp), Apex Hunt (ult), Apex Mark (act) ----
    case 'apex_dive': {
      const pts = f.pts || [];
      pts.forEach((pt, i) => {
        let [tx, ty] = pt;
        if (f.es && f.es[i] && f.es[i].hp > 0) [tx, ty] = pathPos(f.es[i].d);
        const dl = Math.min(0.32, i * 0.045), q = clamp01((k - dl) / 0.65);
        if (q <= 0) return;
        c.save();
        const cxm = (f.x0 + tx) / 2 + ((i % 2) ? 24 : -24), cym = Math.min(f.y0, ty) - 54 - (i % 3) * 14;
        if (q < 0.62) {
          const r = q / 0.62, u = 1 - r;
          const fx = u * u * f.x0 + 2 * u * r * cxm + r * r * tx;
          const fy = u * u * f.y0 + 2 * u * r * cym + r * r * ty;
          const vx = 2 * u * (cxm - f.x0) + 2 * r * (tx - cxm);
          const vy = 2 * u * (cym - f.y0) + 2 * r * (ty - cym);
          // Golden dive ribbon
          c.strokeStyle = 'rgba(255,220,120,.78)'; c.lineWidth = 3.2; c.lineCap = 'round';
          c.beginPath(); c.moveTo(f.x0, f.y0); c.quadraticCurveTo(cxm, cym, fx, fy); c.stroke();
          drawFalconSilhouette(c, fx, fy, Math.atan2(vy, vx), 0.95);
        } else {
          const b = (q - 0.62) / 0.38;
          c.globalAlpha = 1 - b;
          crossCut(c, tx, ty - 5, 8 + b * 11, '#ffd24a');
          for (let j = 0; j < 3; j++) {
            const a = -2.2 + j * 0.9 + i, d = 5 + b * 16;
            diamond(c, tx + Math.cos(a) * d, ty - 5 + Math.sin(a) * d, 1.8 * (1 - b) + 0.5, '#ffe8a3');
          }
        }
        c.restore();
      });
      return true;
    }
    case 'apex_skyhunt': {
      drawApexSkyhunt(c, f, k);
      Head.draw(c2 => drawApexSkyhunt(c2, f, k));
      return true;
    }
    case 'apex_mark': {
      let tx = f.x, ty = f.y;
      if (f.e && f.e.hp > 0) [tx, ty] = pathPos(f.e.d);
      c.save(); c.translate(tx, ty - 6); c.globalAlpha = 1 - k * 0.8;
      const R = 26 - k * 10;
      c.rotate(k * 2.4);
      c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.strokeStyle = '#ffb838'; c.lineWidth = 2; c.stroke();
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.fillStyle = '#ffe58a'; c.strokeStyle = INK; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(R - 4, 0); c.lineTo(R + 5, -3.5); c.lineTo(R + 5, 3.5); c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
      return true;
    }

    // ---- AEGIS ORBITAL ARRAY: Aegis Uplink (sp) ----
    case 'aegis_uplink': {
      drawAegisUplinkBeams(c, f, k);
      Head.draw(c2 => drawAegisUplinkBeams(c2, f, k));
      return true;
    }

    // ---- DAWN SOVEREIGN: Dawn Volley (sp) & Dawn Call (act) ----
    case 'dawn_volley': {
      const pts = f.pts || [];
      c.save();
      // Golden astrolabe bow-arc flash at Dawn Sovereign
      if (k < 0.5) {
        const q = k / 0.5, a0 = pts.length ? Math.atan2(pts[0][1] - f.y0, pts[0][0] - f.x0) : 0;
        c.save(); c.translate(f.x0, f.y0); c.rotate(a0); c.globalAlpha = 1 - q;
        c.strokeStyle = INK; c.lineWidth = 4.5; c.beginPath(); c.arc(0, 0, 22 + q * 8, -1.1, 1.1); c.stroke();
        c.strokeStyle = '#ffe07a'; c.lineWidth = 2.4; c.stroke();
        c.restore();
      }
      pts.forEach((pt, i) => {
        let [tx, ty] = pt;
        if (f.es && f.es[i] && f.es[i].hp > 0) [tx, ty] = pathPos(f.es[i].d);
        const dl = i * 0.08, q = clamp01((k - dl) / 0.65);
        if (q <= 0) return;
        c.save();
        if (q < 0.52) {
          const r = q / 0.52, arc = Math.sin(r * Math.PI) * (18 + i * 7);
          const px = f.x0 + (tx - f.x0) * r, py = f.y0 + (ty - f.y0) * r - arc;
          const ang = Math.atan2((ty - f.y0) - (1 - 2 * r) * (36 + i * 14), tx - f.x0);
          // Celestial azure-gold ribbon trail
          c.strokeStyle = 'rgba(150,215,255,.75)'; c.lineWidth = 4.5; c.lineCap = 'round';
          c.beginPath(); c.moveTo(f.x0, f.y0); c.quadraticCurveTo((f.x0 + px) / 2, (f.y0 + py) / 2 - arc * 0.5, px, py); c.stroke();
          c.strokeStyle = '#ffe58a'; c.lineWidth = 2.2; c.stroke();
          // Oversized Dawn Arrow
          c.translate(px, py); c.rotate(ang); c.scale(1.35, 1.35);
          c.strokeStyle = INK; c.lineWidth = 3.6; c.beginPath(); c.moveTo(-12, 0); c.lineTo(8, 0); c.stroke();
          c.strokeStyle = '#ffe58a'; c.lineWidth = 1.9; c.stroke();
          c.fillStyle = '#ffffff'; c.strokeStyle = INK; c.lineWidth = 1.3;
          c.beginPath(); c.moveTo(15, 0); c.lineTo(6, -4.2); c.lineTo(8.5, 0); c.lineTo(6, 4.2); c.closePath(); c.fill(); c.stroke();
        } else {
          const b = (q - 0.52) / 0.48;
          c.globalAlpha = 1 - b;
          star4(c, tx, ty - 4, 14 * (1 - b * 0.5) + 3, '#ffd966', '#e8f8ff');
          c.strokeStyle = '#9bd4ff'; c.lineWidth = 2.2 * (1 - b);
          c.beginPath(); c.ellipse(tx, ty + 2, 10 + b * 22, 5 + b * 10, 0, 0, TAU); c.stroke();
        }
        c.restore();
      });
      c.restore();
      return true;
    }
    case 'dawn_call': {
      c.save(); c.translate(f.x, f.y); c.globalAlpha = 1 - k;
      const R = 18 + k * 78;
      c.strokeStyle = INK; c.lineWidth = 4.2 * (1 - k) + 1; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.strokeStyle = '#ffe07a'; c.lineWidth = 2.2 * (1 - k) + 0.8; c.stroke();
      (f.pts || []).forEach(([px, py]) => star4(c, px - f.x, py - f.y - 18 - k * 8, 6 * (1 - k * 0.4), '#9bd8ff'));
      c.restore();
      return true;
    }
  }
  return false;
}
