import { INK, cel, fi, ink } from './heroes.js';
import { aimOf, mythAura, pose, rrp } from './art.js';

// ==CREATURES== golem, ember slime, lava walker, young dragon, Sun Dragon (no eyes, no horns)
function crMouth(c, x, y, w, open, teeth, col) {
  if (open) { c.beginPath(); c.ellipse(x, y, w, w * 0.7, 0, 0, 7); fi(c, col || '#5a1e14', 0.9); c.fillStyle = '#ff7b8a'; c.beginPath(); c.ellipse(x, y + w * 0.3, w * 0.55, w * 0.3, 0, 0, 7); c.fill(); }
  else { c.strokeStyle = col || '#5a1e14'; c.lineWidth = 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - w * 0.8, y); c.quadraticCurveTo(x, y - w * 0.25, x + w * 0.8, y); c.stroke(); }
  if (teeth) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - w * 0.7, y - w * 0.2); c.lineTo(x - w * 0.3, y - w * 0.2); c.lineTo(x - w * 0.5, y + w * 0.35); c.closePath(); c.fill(); }
}
function drawCreature(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0;
  c.save();
  const ang = pose(c, x, y, s, st, u.id === 'dragon' ? 14 : 12);
  switch (u.id) {
    case 'golem': {
      c.translate(0, -Math.abs(Math.sin(t * 3 + x)) * 1);
      const punch = a > 0 ? Math.sin(a * Math.PI) : 0;
      for (const sx of [-4, 4]) { c.beginPath(); c.ellipse(sx, -2.4, 3.6, 2.8, 0, 0, 7); fi(c, '#7d8188'); }
      c.beginPath(); c.ellipse(-12, -11 + punch * 2, 3.8, 3.4, 0, 0, 7); fi(c, '#868a91');
      const body = () => { c.beginPath(); c.moveTo(-9, -4); c.lineTo(-11.5, -13); c.lineTo(-9, -24); c.lineTo(-3, -28); c.lineTo(5, -27.5); c.lineTo(10.5, -22); c.lineTo(11.5, -12); c.lineTo(9, -4); c.closePath(); };
      cel(c, body, '#9aa0a8', '#7a8088', [-11.5, -28, 23, 24], () => { c.strokeStyle = '#6e737a'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6, -20); c.lineTo(-2, -16); c.lineTo(-5, -10); c.moveTo(4, -22); c.lineTo(7, -15); c.stroke(); });
      for (const [mx, my, r] of [[-5, -26.5, 3.6], [1, -28, 3], [6, -26.6, 3.2]]) { c.beginPath(); c.ellipse(mx, my, r, r * 0.55, 0, 0, 7); fi(c, '#6fae4f', 1); }
      c.fillStyle = '#9ad36c'; c.beginPath(); c.ellipse(0, -28.4, 1.4, 0.7, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,110,120,.45)'; c.beginPath(); c.ellipse(-5.5, -15.5, 2, 1.1, 0, 0, 7); c.ellipse(6, -15.5, 2, 1.1, 0, 0, 7); c.fill();
      crMouth(c, 0.5, -15, 2.4, a > 0.25, false, '#3a3036');
      c.save(); c.translate(12.5, -12); c.rotate(-punch * 0.6); c.translate(punch * 5, 0); c.beginPath(); c.ellipse(0, 0, 4.6, 4, 0, 0, 7); fi(c, '#9aa0a8'); c.restore();
      break;
    }
    case 'crystal': {
      const pulse = 0.6 + 0.4 * Math.sin(t * 3), slam = a > 0 ? Math.sin(a * Math.PI) : 0;
      c.translate(0, -Math.abs(Math.sin(t * 2.6 + x)) * 1);
      for (const sx of [-5, 5]) { c.beginPath(); c.moveTo(sx - 3.6, -1); c.lineTo(sx - 2.6, -8); c.lineTo(sx + 2.6, -8); c.lineTo(sx + 3.6, -1); c.closePath(); fi(c, '#6b6f80'); }
      const cg = (x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#d8fbff'); g.addColorStop(0.5, '#6fd8f0'); g.addColorStop(1, '#5a6fd6'); return g; };
      c.save(); c.translate(-13, -13 + slam * 2); c.beginPath(); c.moveTo(-3, -4); c.lineTo(3, -5); c.lineTo(4.4, 2); c.lineTo(0, 5); c.lineTo(-4.2, 2); c.closePath(); c.fillStyle = cg(-4, -5, 4, 5); c.fill(); ink(c, 1.1); c.restore();
      const body = () => { c.beginPath(); c.moveTo(-9, -7); c.lineTo(-11, -17); c.lineTo(-6, -26); c.lineTo(2, -28); c.lineTo(9, -24); c.lineTo(11.5, -15); c.lineTo(9, -7); c.closePath(); };
      body(); c.fillStyle = cg(-10, -28, 10, -7); c.fill();
      c.save(); body(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6, -26); c.lineTo(-2, -15); c.lineTo(-9, -7); c.moveTo(-2, -15); c.lineTo(9, -24); c.moveTo(-2, -15); c.lineTo(9, -7); c.stroke(); c.fillStyle = 'rgba(40,60,140,.25)'; c.beginPath(); c.moveTo(-2, -15); c.lineTo(11.5, -15); c.lineTo(9, -7); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,' + (0.5 + pulse * 0.4) + ')'; c.beginPath(); c.arc(-1, -14, 3.4 + pulse, 0, 7); c.fill(); c.fillStyle = 'rgba(150,240,255,.9)'; c.beginPath(); c.arc(-1, -14, 2, 0, 7); c.fill(); c.restore();
      body(); ink(c, 1.3);
      for (const [sx, sy, r, h] of [[-8, -24, -0.7, 8], [7.5, -24, 0.6, 9], [11, -18, 1.1, 6]]) { c.save(); c.translate(sx, sy); c.rotate(r); c.beginPath(); c.moveTo(-2.2, 0); c.lineTo(0, -h); c.lineTo(2.2, 0); c.closePath(); c.fillStyle = cg(-2, -h, 2, 0); c.fill(); ink(c, 1); c.restore(); }
      c.strokeStyle = 'rgba(30,40,90,.9)'; c.lineWidth = 1.1; c.beginPath(); if (a > 0.25) c.ellipse(1, -19.5, 2.4, 1.4, 0, 0, 7); else { c.moveTo(-1.6, -19.6); c.lineTo(1, -18.8); c.lineTo(3.6, -19.6); } c.stroke();
      c.save(); c.translate(13 + slam * 5, -13); c.beginPath(); c.moveTo(-3.6, -4.6); c.lineTo(3.4, -5); c.lineTo(5, 2); c.lineTo(0, 5.4); c.lineTo(-4.6, 2); c.closePath(); c.fillStyle = cg(-4, -5, 5, 5); c.fill(); ink(c, 1.1); c.restore();
      break;
    }
    case 'slime': {
      const sq = Math.sin(t * 5 + x) * 0.08 - (a > 0 ? Math.sin(a * Math.PI) * 0.15 : 0);
      c.scale(1 + sq, 1 - sq);
      for (let k = 0; k < 4; k++) { const p = (t * 0.8 + k / 4) % 1; c.fillStyle = 'rgba(255,170,60,' + (1 - p) + ')'; c.beginPath(); c.arc(Math.sin(k * 2.3) * 8, -14 - p * 18, 1.3 * (1 - p) + 0.3, 0, 7); c.fill(); }
      const fl = k => Math.sin(t * 9 + k * 1.7) * 1.6;
      const body = () => { c.beginPath(); c.moveTo(-11, -2); c.quadraticCurveTo(-13, -11, -6, -15); c.quadraticCurveTo(-6, -21 + fl(0), -3, -24 + fl(0)); c.quadraticCurveTo(-1, -19, 0, -18); c.quadraticCurveTo(1, -26 + fl(1), 3.5, -28 + fl(1)); c.quadraticCurveTo(4.5, -21, 5.5, -17); c.quadraticCurveTo(8, -21 + fl(2), 9, -22 + fl(2)); c.quadraticCurveTo(13, -12, 11, -2); c.quadraticCurveTo(0, 0.5, -11, -2); c.closePath(); };
      body(); const g = c.createLinearGradient(0, -28, 0, 0); g.addColorStop(0, '#ffd166'); g.addColorStop(0.45, '#ff9a2e'); g.addColorStop(1, '#e4572e'); c.fillStyle = g; c.fill();
      c.save(); body(); c.clip(); c.fillStyle = 'rgba(255,245,200,.55)'; c.beginPath(); c.ellipse(-5, -10, 2.6, 4, -0.4, 0, 7); c.fill(); c.fillStyle = 'rgba(160,40,20,.25)'; c.beginPath(); c.ellipse(9, -6, 4, 7, 0, 0, 7); c.fill(); c.restore();
      body(); ink(c);
      c.fillStyle = 'rgba(255,90,110,.5)'; c.beginPath(); c.ellipse(-5.5, -6, 2, 1.1, 0, 0, 7); c.ellipse(5.5, -6, 2, 1.1, 0, 0, 7); c.fill();
      crMouth(c, 0, -5.8, 2, a > 0.25, false, '#7a1e10');
      break;
    }
    case 'lava': {
      c.translate(0, -Math.abs(Math.sin(t * 2.4 + x)) * 1.2);
      const glow = 0.6 + 0.4 * Math.sin(t * 4);
      const lavaCol = 'rgba(255,' + Math.round(120 + glow * 60) + ',40,1)';
      for (const sx of [-5, 5]) { c.beginPath(); rrp(c, sx - 3.4, -8, 6.8, 8, 2.4); fi(c, '#4a3a3a'); c.strokeStyle = lavaCol; c.lineWidth = 0.9; c.beginPath(); c.moveTo(sx - 1, -7); c.lineTo(sx + 1, -3); c.stroke(); }
      c.beginPath(); c.ellipse(-13.5, -10, 4.6, 5.2, 0.2, 0, 7); fi(c, '#4a3a3a');
      const body = () => { c.beginPath(); c.moveTo(-10, -6); c.quadraticCurveTo(-15, -16, -10, -25); c.quadraticCurveTo(-4, -31, 3, -30.5); c.quadraticCurveTo(12, -29, 13, -19); c.quadraticCurveTo(13, -10, 10, -6); c.closePath(); };
      cel(c, body, '#56443f', '#3a2c2a', [-15, -31, 28, 25], () => {
        c.strokeStyle = lavaCol; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-7, -24); c.lineTo(-3, -19); c.lineTo(-6, -13); c.lineTo(-2, -8); c.moveTo(6, -26); c.lineTo(4, -20); c.lineTo(8, -15); c.moveTo(-1, -28); c.lineTo(1, -24); c.stroke();
        c.fillStyle = 'rgba(255,140,40,.25)'; c.beginPath(); c.ellipse(0, -14, 9, 7, 0, 0, 7); c.fill();
      });
      for (const [rx, ry, r] of [[-7.5, -27, 2.8], [-0.5, -29.6, 3.2], [6.5, -28, 2.6]]) { c.beginPath(); c.ellipse(rx, ry, r, r * 0.7, 0, 0, 7); fi(c, '#3a2c2a', 1); c.fillStyle = 'rgba(255,255,255,.15)'; c.beginPath(); c.ellipse(rx - r * 0.3, ry - r * 0.2, r * 0.35, r * 0.2, 0, 0, 7); c.fill(); }
      c.beginPath(); c.moveTo(-5, -16); c.quadraticCurveTo(0.5, a > 0.25 ? -9 : -12.5, 6, -16); c.quadraticCurveTo(0.5, -14.4, -5, -16); c.closePath(); fi(c, lavaCol, 1);
      c.fillStyle = '#2a1f1f'; for (const tx of [-3, 0.5, 4]) { c.beginPath(); c.moveTo(tx - 1, -15.8); c.lineTo(tx + 1, -15.8); c.lineTo(tx, -14.2); c.closePath(); c.fill(); }
      const punch = a > 0 ? Math.sin(a * Math.PI) : 0;
      c.save(); c.translate(13.5, -12); c.translate(punch * 6, 0); c.beginPath(); c.ellipse(0, 0, 5.4, 5.8, 0, 0, 7); fi(c, '#4a3a3a'); c.strokeStyle = lavaCol; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-2, -3); c.lineTo(0, 0); c.lineTo(-1.5, 3); c.stroke(); c.restore();
      const p = (t * 0.7 + x * 0.01) % 1; c.fillStyle = lavaCol; c.beginPath(); c.ellipse(-9, -12 + p * 10, 1.2, 1.8 * (1 - p) + 0.3, 0, 0, 7); c.fill();
      break;
    }
    case 'dragon': { // sharp crimson wyvern-style dragon, frill instead of horns
      const flap = Math.sin(t * 7) * 0.32, rear = a > 0 ? Math.sin(a * Math.PI) * 0.18 : 0, br = 0.5 + 0.5 * Math.sin(t * 4);
      c.translate(0, -2 - Math.abs(Math.sin(t * 3.4 + x)) * 1.2); c.rotate(-rear);
      // tail with blade fin
      c.beginPath(); c.moveTo(-5, -8); c.quadraticCurveTo(-16, -4, -21, -12); c.quadraticCurveTo(-23, -16, -20, -19); c.quadraticCurveTo(-19, -14, -15, -11); c.quadraticCurveTo(-11, -9, -4, -12); c.closePath(); fi(c, '#b02a24');
      c.beginPath(); c.moveTo(-20, -18.5); c.lineTo(-27, -24); c.lineTo(-24, -15.5); c.lineTo(-28.5, -13.5); c.lineTo(-21, -12.5); c.closePath(); fi(c, '#f2a33a', 1);
      for (const [sx, sy, r] of [[-12, -9.6, -0.2], [-16.5, -11, 0.3]]) { c.save(); c.translate(sx, sy); c.rotate(r); c.beginPath(); c.moveTo(-1.6, 0); c.lineTo(0, -3.2); c.lineTo(1.6, 0); c.closePath(); fi(c, '#f2a33a', 0.9); c.restore(); }
      // far wing
      const wing = (side, col, mem) => { c.save(); c.translate(-2, -21); c.rotate(-0.55 - flap * side - (side < 0 ? 0.25 : 0)); c.scale(side < 0 ? 0.8 : 1, 1);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(-6, -15); c.lineTo(-21, -19); c.lineTo(-17, -13); c.lineTo(-24, -10.5); c.lineTo(-17.5, -7.5); c.lineTo(-22, -3); c.lineTo(-14, -2.4); c.lineTo(-15, 2.6); c.lineTo(-6, 1.6); c.closePath();
        const gg = c.createLinearGradient(0, 0, -22, -14); gg.addColorStop(0, mem); gg.addColorStop(1, col); c.fillStyle = gg; c.fill(); ink(c, 1.1);
        c.strokeStyle = '#5a1410'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(-6, -15); c.lineTo(-21, -19); c.moveTo(-6, -15); c.lineTo(-17, -13); c.moveTo(-6, -15); c.lineTo(-17.5, -7.5); c.moveTo(-6, -15); c.lineTo(-14, -2.4); c.stroke(); c.restore(); };
      wing(-1, '#7a1814', '#c8322a');
      // legs with talons
      for (const [lx, back] of [[-4, 1], [4.5, 0]]) { c.beginPath(); c.moveTo(lx - 3, -10); c.quadraticCurveTo(lx - 4.5, -4, lx - 1.5, -2.2); c.lineTo(lx + 3, -2.2); c.quadraticCurveTo(lx + 2.6, -6, lx + 3, -10); c.closePath(); fi(c, back ? '#9e2620' : '#b02a24'); for (const k of [0, 1.8, 3.6]) { c.beginPath(); c.moveTo(lx - 1.4 + k, -2.4); c.lineTo(lx - 0.6 + k, 0.4); c.lineTo(lx + 0.4 + k, -2.4); c.closePath(); fi(c, '#f2e6c0', 0.7); } }
      // body
      const body = () => { c.beginPath(); c.moveTo(-7, -8); c.quadraticCurveTo(-9, -17, -3, -22); c.lineTo(6, -24); c.quadraticCurveTo(10, -16, 7, -8); c.quadraticCurveTo(0, -5.5, -7, -8); c.closePath(); };
      cel(c, body, '#c8322a', '#9a221c', [-9, -24, 19, 18.5], () => { c.fillStyle = '#f2d59a'; c.beginPath(); c.moveTo(0, -21); c.quadraticCurveTo(7, -17, 6, -8.5); c.quadraticCurveTo(2, -7, -1, -8.5); c.quadraticCurveTo(-2, -15, 0, -21); c.fill(); c.strokeStyle = '#c99a4a'; c.lineWidth = 0.7; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-1, -19 + k * 2.4); c.lineTo(6.4, -18.4 + k * 2.4); c.stroke(); }
        c.fillStyle = 'rgba(255,170,60,' + (0.35 + br * 0.35) + ')'; c.beginPath(); c.ellipse(3, -15, 2.4, 3, 0, 0, 7); c.fill(); });
      // dorsal spikes along the back
      for (const [sx, sy, r] of [[-6.5, -16, -0.6], [-5, -20, -0.3], [-1.6, -23.2, 0]]) { c.save(); c.translate(sx, sy); c.rotate(r); c.beginPath(); c.moveTo(-1.8, 0); c.lineTo(-0.4, -4.4); c.lineTo(1.8, 0); c.closePath(); fi(c, '#f2a33a', 0.9); c.restore(); }
      // neck and head
      c.save(); c.translate(5, -24); c.rotate(a > 0 ? aimOf(ang) * 0.35 - 0.1 : -0.12 + Math.sin(t * 2) * 0.05);
      c.beginPath(); c.moveTo(-3.5, 2.5); c.quadraticCurveTo(-2, -6, 2, -9); c.lineTo(6.5, -6); c.quadraticCurveTo(3, -1, 3.5, 3); c.closePath(); fi(c, '#c8322a');
      // frill fan behind head
      c.save(); c.translate(2.6, -9.5); for (let k = 0; k < 4; k++) { c.save(); c.rotate(-2.5 + k * 0.32); c.beginPath(); c.moveTo(0, 0); c.lineTo(0.9, -9 + k * 0.6); c.lineTo(2.6, -1); c.closePath(); fi(c, k % 2 ? '#f2a33a' : '#e07a2a', 0.8); c.restore(); } c.restore();
      const jaw = a > 0.2 ? 0.35 : 0.06;
      c.save(); c.translate(4, -9); c.rotate(jaw); c.beginPath(); c.moveTo(0, 0.6); c.lineTo(11, 1.6); c.lineTo(10, 3.6); c.quadraticCurveTo(4, 4, 0.6, 3.4); c.closePath(); fi(c, '#b02a24', 1); c.fillStyle = '#fff'; for (const k of [4, 7]) { c.beginPath(); c.moveTo(k, 1.4); c.lineTo(k + 0.8, 0.1); c.lineTo(k + 1.6, 1.4); c.closePath(); c.fill(); } c.restore();
      const head = () => { c.beginPath(); c.moveTo(-1, -12.5); c.quadraticCurveTo(5, -15.5, 9, -13); c.lineTo(16, -10.6); c.quadraticCurveTo(16.6, -9, 15.4, -8.2); c.lineTo(5, -8); c.quadraticCurveTo(0, -7.4, -1.6, -9.5); c.closePath(); };
      cel(c, head, '#d63a2e', '#a82a22', [-1.6, -15.5, 18.2, 7.5], () => { c.strokeStyle = '#7a1814'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(3, -12.6); c.lineTo(9.5, -12.1); c.stroke(); });
      c.fillStyle = '#5a1410'; c.beginPath(); c.ellipse(14.4, -10, 0.8, 0.5, 0, 0, 7); c.fill();
      if (a > 0.2) { c.fillStyle = '#ffd166'; c.beginPath(); c.ellipse(13, -7.2, 2.4, 1.4, 0.3, 0, 7); c.fill(); }
      for (let k = 0; k < 2; k++) { const p = (t * 0.9 + k * 0.5) % 1; c.fillStyle = 'rgba(120,110,110,' + (0.5 * (1 - p)) + ')'; c.beginPath(); c.arc(16 + p * 5, -11.5 - p * 6, 1 + p * 1.6, 0, 7); c.fill(); }
      c.restore();
      wing(1, '#a32a22', '#f0663a');
      break;
    }
  }
  c.restore();
}
function drawSunDragon(c, u, x, y, s, st) { // golden serpent dragon with a sun halo
  const t = st.t || 0, a = st.a || 0, cast = st.ult || 0;
  c.save();
  pose(c, x, y, s, st, 15);
  mythAura(c, u, t);
  c.translate(0, -7 + Math.sin(t * 2) * 1.8);
  for (let k = 0; k < 3; k++) { const cx = -13 + k * 13, cy = 0 + (k % 2) * 1.5; c.fillStyle = 'rgba(255,250,236,.95)'; c.beginPath(); c.arc(cx, cy, 4.2, 0, 7); c.arc(cx + 4.4, cy - 1.2, 3.3, 0, 7); c.arc(cx - 4.2, cy + 0.2, 3, 0, 7); c.fill(); }
  const N = 16, pts = [];
  for (let k = 0; k < N; k++) { const p = k / (N - 1); pts.push([-19 + p * 28, -9 - Math.sin(p * 5.4 + t * 2.6) * 6 - p * 14, 2.6 + Math.sin(p * Math.PI) * 3.4]); }
  const [hx, hy] = pts[N - 1];
  // sun halo behind the head
  c.save(); c.translate(hx + 2, hy - 2); c.rotate(t * 0.7);
  const hr = 13 + cast * 8;
  c.fillStyle = 'rgba(255,190,80,' + (0.25 + cast * 0.4) + ')'; c.beginPath(); c.arc(0, 0, hr + 5, 0, 7); c.fill();
  for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.fillStyle = k % 2 ? '#ffd86b' : '#ff9f3d'; c.beginPath(); c.moveTo(-2, hr - 2); c.lineTo(0, hr + 6 + (k % 2) * 3); c.lineTo(2, hr - 2); c.closePath(); c.fill(); }
  c.strokeStyle = '#ffe9a8'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, hr - 1, 0, 7); c.stroke();
  c.restore();
  // little legs with talons
  for (const k of [4, 10]) { const [px, py] = pts[k]; c.save(); c.translate(px, py + 3); c.rotate(0.3); c.beginPath(); c.moveTo(-1.5, 0); c.lineTo(1.5, 0); c.lineTo(2.2, 5); c.lineTo(-1, 5); c.closePath(); fi(c, '#f2c14e', 0.9); for (const q of [-1, 0.6, 2.2]) { c.beginPath(); c.moveTo(q - 0.7, 5); c.lineTo(q, 7.2); c.lineTo(q + 0.7, 5); c.closePath(); fi(c, '#fff3d1', 0.6); } c.restore(); }
  // body: outline pass then diamond scales, sharp dorsal fins
  for (const [px, py, r] of pts) { c.beginPath(); c.arc(px, py, r + 1.2, 0, 7); c.fillStyle = INK; c.fill(); }
  for (let k = 0; k < N; k++) {
    const [px, py, r] = pts[k], g = c.createLinearGradient(px, py - r, px, py + r); g.addColorStop(0, '#ffe9a8'); g.addColorStop(0.5, '#f2b83a'); g.addColorStop(1, '#d98a1c');
    c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(px, py - r * 0.7); c.lineTo(px + r * 0.35, py - r * 0.1); c.lineTo(px, py + r * 0.4); c.lineTo(px - r * 0.35, py - r * 0.1); c.closePath(); c.fill();
    c.fillStyle = '#fff3d1'; c.beginPath(); c.ellipse(px, py + r * 0.55, r * 0.75, r * 0.32, 0, 0, 7); c.fill();
    if (k > 1 && k < N - 2) { c.beginPath(); c.moveTo(px - 2.2, py - r + 0.6); c.lineTo(px + 0.6, py - r - 5.5 - (k % 2) * 1.5 + Math.sin(t * 6 + k) * 0.6); c.lineTo(px + 2.4, py - r + 0.6); c.closePath(); fi(c, k % 2 ? '#ff7a2a' : '#ffb347', 0.8); }
  }
  // flame tail tip
  const [tx, ty] = pts[0];
  for (let k = 0; k < 3; k++) { c.save(); c.translate(tx, ty); c.rotate(2.4 + k * 0.35 + Math.sin(t * 5 + k) * 0.12); c.beginPath(); c.moveTo(0, -2); c.lineTo(10 - k * 1.5, 0); c.lineTo(0, 2); c.closePath(); fi(c, k === 1 ? '#ffd86b' : '#ff7a2a', 0.8); c.restore(); }
  // head: long wedge snout, jaw, flame mane, whiskers
  c.save(); c.translate(hx + 2, hy - 1); c.rotate(-0.1 + (a > 0 ? -0.15 : 0));
  for (let k = 0; k < 6; k++) { c.save(); c.rotate(-2.7 + k * 0.28 + Math.sin(t * 4 + k) * 0.07); c.beginPath(); c.moveTo(-1.6, -2); c.lineTo(0, -14 - (k % 2) * 3); c.lineTo(1.8, -2); c.closePath(); fi(c, k % 2 ? '#fff3d1' : '#ffd86b', 0.9); c.restore(); }
  const jaw = a > 0.2 || cast > 0 ? 0.4 : 0.08;
  c.save(); c.translate(1, 1.5); c.rotate(jaw); c.beginPath(); c.moveTo(0, 0); c.lineTo(12, 1.6); c.lineTo(11, 3.6); c.quadraticCurveTo(5, 4.2, 0, 3); c.closePath(); fi(c, '#e8a32a', 1); c.fillStyle = '#fff'; for (const k of [5, 8.4]) { c.beginPath(); c.moveTo(k, 1.6); c.lineTo(k + 0.8, 0.2); c.lineTo(k + 1.6, 1.6); c.closePath(); c.fill(); } c.restore();
  const hd = () => { c.beginPath(); c.moveTo(-6, -2); c.quadraticCurveTo(-4, -7.5, 3, -6.8); c.lineTo(15, -2.6); c.quadraticCurveTo(16, -0.8, 14.6, 0.4); c.lineTo(2, 2); c.quadraticCurveTo(-5, 2.6, -6, -2); c.closePath(); };
  cel(c, hd, '#ffd86b', '#e8a32a', [-6, -7.5, 22, 10], () => { c.strokeStyle = '#c97a14'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -5.6); c.lineTo(8, -4.4); c.stroke(); });
  c.fillStyle = '#9a5a10'; c.beginPath(); c.ellipse(13.4, -1.6, 0.8, 0.5, 0, 0, 7); c.fill();
  if (a > 0.2 || cast > 0) { c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(13, 2.6, 2.6, 1.6, 0.4, 0, 7); c.fill(); }
  c.strokeStyle = '#ff8a3d'; c.lineWidth = 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(11, 0.6); c.quadraticCurveTo(17, 3 + Math.sin(t * 3) * 2.5, 22, 0); c.moveTo(9, 1.4); c.quadraticCurveTo(14, 7 + Math.sin(t * 3 + 1) * 2.5, 18, 7); c.stroke();
  c.restore();
  c.restore();
}
// Crystal Dragon: a faceted gem dragon with no eyes and no horns. It grows at Lv 3, 6 and 9; at Lv 10 it bursts into blue flames.
const CD_STAGE = lv => lv >= 10 ? 4 : lv >= 9 ? 3 : lv >= 6 ? 2 : lv >= 3 ? 1 : 0;
function blueFire(c, t, back, k0) {
  c.save();
  if (back) { const g = c.createRadialGradient(2, -18, 4, 2, -18, 34); g.addColorStop(0, 'rgba(70,150,255,.45)'); g.addColorStop(1, 'rgba(70,150,255,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(2, -18, 34, 26, 0, 0, 7); c.fill(); }
  const N = back ? 11 : 6;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2 + (back ? 0 : 0.4) + (k0 || 0), bx = 2 + Math.cos(a) * (back ? 21 : 15), by = -17 + Math.sin(a) * (back ? 13 : 9);
    const h = (back ? 16 : 11) + Math.sin(t * 9 + k * 1.7) * 4 + Math.sin(t * 13 + k) * 2, w = back ? 5.5 : 4, sway = Math.sin(t * 7 + k * 2.1) * 2.4;
    const path = (sc) => { c.beginPath(); c.moveTo(bx - w * sc, by); c.quadraticCurveTo(bx - w * 0.9 * sc + sway * 0.4, by - h * 0.55 * sc, bx + sway, by - h * sc); c.quadraticCurveTo(bx + w * 0.9 * sc + sway * 0.4, by - h * 0.55 * sc, bx + w * sc, by); c.closePath(); };
    const g = c.createLinearGradient(bx, by, bx, by - h); g.addColorStop(0, back ? 'rgba(25,70,230,.9)' : 'rgba(35,95,255,.92)'); g.addColorStop(0.55, 'rgba(70,165,255,.9)'); g.addColorStop(1, 'rgba(190,235,255,.6)');
    path(1); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(15,40,140,.55)'; c.lineWidth = 0.7; c.stroke();
    path(0.45); c.fillStyle = 'rgba(225,248,255,' + (back ? 0.55 : 0.8) + ')'; c.fill();
  }
  c.restore();
}
function drawCrystalDragon(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0, cast = st.ult || 0, lv = st.lv || 1, stg = CD_STAGE(lv);
  const [HI, MID, LO, EDGE] = [['#f2fdff', '#a6e6f7', '#5fb3d9', '#3a7fae'], ['#eaf7ff', '#7fd0f5', '#3f8fdb', '#2a5fa8'], ['#e8eeff', '#86acff', '#4064e0', '#26409e'], ['#f3ebff', '#a497ff', '#5a46e0', '#30239a'], ['#ffffff', '#8fe0ff', '#2f7bff', '#183c9a']][stg];
  const ws = [0.55, 0.8, 1.05, 1.3, 1.35][stg], spikes = 3 + stg * 2, open = a > 0.15 || cast > 0;
  c.save();
  pose(c, x, y, s, st, 14);
  mythAura(c, u, t);
  if (lv >= 10) blueFire(c, t, true);
  c.translate(0, Math.sin(t * 2.4) * 1.1);
  const flap = Math.sin(t * (stg >= 2 ? 4.5 : 7)) * (stg >= 2 ? 0.16 : 0.1);
  const facets = (pts, cx, cy) => { c.save(); c.strokeStyle = EDGE; c.globalAlpha = 0.45; c.lineWidth = 0.6; for (const [px, py] of pts) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, py); c.stroke(); } c.restore(); };
  const poly = pts => () => { c.beginPath(); pts.forEach(([px, py], k) => k ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); };
  // wings: crystal membranes on a bright leading edge, the far one darker and behind the body
  const wing = (front) => {
    c.save(); c.translate(-1, -20); c.rotate(-flap * (front ? 1 : 0.8) + (front ? 0 : -0.18)); c.scale(ws, ws);
    const P = [[0, 0], [-4, -14], [-13, -21], [-24, -19], [-20, -12], [-23, -6], [-15, -4], [-14, 1], [-6, 0]];
    c.beginPath(); P.forEach(([px, py], k) => k ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath();
    const g = c.createLinearGradient(0, -21, -22, 0); g.addColorStop(0, front ? 'rgba(220,246,255,.92)' : 'rgba(150,200,245,.8)'); g.addColorStop(1, front ? MID : LO);
    c.fillStyle = g; c.fill(); ink(c, 1.1);
    c.strokeStyle = front ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.35)'; c.lineWidth = 0.8;
    for (const [px, py] of [[-24, -19], [-20, -12], [-15, -4]]) { c.beginPath(); c.moveTo(-3, -4); c.lineTo(px, py); c.stroke(); }
    c.strokeStyle = HI; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(-4, -14); c.lineTo(-13, -21); c.lineTo(-24, -19); c.stroke();
    c.restore();
  };
  wing(false);
  // tail with a crystal shard tip
  const tw = Math.sin(t * 2.6) * 2;
  c.beginPath(); c.moveTo(-8, -9); c.quadraticCurveTo(-17, -6 + tw * 0.4, -22, -12 + tw); c.lineTo(-20, -14.5 + tw); c.quadraticCurveTo(-15, -10, -8, -14); c.closePath(); fi(c, LO, 1);
  c.save(); c.translate(-22, -13.4 + tw); c.rotate(-0.5); c.beginPath(); c.moveTo(0, -3.6); c.lineTo(-7, 0); c.lineTo(0, 3.6); c.lineTo(2, 0); c.closePath(); fi(c, HI, 0.9); c.restore();
  // far legs
  for (const lx of [-6, 6]) { c.beginPath(); c.moveTo(lx - 2.2, -8); c.lineTo(lx + 2.6, -8); c.lineTo(lx + 2, 0); c.lineTo(lx - 1.6, 0); c.closePath(); fi(c, EDGE, 0.9); }
  // body: one big faceted gem
  const BODY = [[-11, -12], [-7, -21], [2, -23.5], [10, -20], [12, -12], [7, -6], [-4, -5], [-10, -7.5]];
  cel(c, poly(BODY), MID, LO, [-11, -23.5, 23, 18.5], () => facets(BODY, 0.5, -14));
  ink(c, 1.2); poly(BODY)(); ink(c, 1.2);
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(-6, -19); c.lineTo(0, -21.5); c.lineTo(-2, -15); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(-8, -8); c.lineTo(6, -7); c.lineTo(9, -11); c.lineTo(-6, -11.5); c.closePath(); c.fillStyle = HI; c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1;
  // crystal shards along the spine (never on the head)
  for (let k = 0; k < spikes; k++) {
    const p = (k + 0.5) / spikes, bx = -10 + p * 17, by = -21 - Math.sin(p * Math.PI) * 2.4, hgt = 3.5 + stg * 1.3 + (k % 2) * 1.6;
    c.beginPath(); c.moveTo(bx - 1.8, by + 1); c.lineTo(bx - 0.6, by - hgt); c.lineTo(bx + 1.8, by + 1); c.closePath(); fi(c, k % 2 ? HI : MID, 0.8);
  }
  // near legs with little crystal claws
  for (const lx of [-3, 9]) {
    c.beginPath(); c.moveTo(lx - 2.6, -9); c.lineTo(lx + 2.8, -9); c.lineTo(lx + 2.4, 0); c.lineTo(lx - 2, 0); c.closePath(); fi(c, LO, 1);
    c.fillStyle = HI; for (const q of [-1.6, 0.4, 2.4]) { c.beginPath(); c.moveTo(lx + q - 0.9, 0); c.lineTo(lx + q + 0.2, 1.8); c.lineTo(lx + q + 1, 0); c.closePath(); c.fill(); }
  }
  // neck and head: smooth faceted wedge, no eyes, no horns; the jaw opens when it breathes
  const nh = [0, 2, 4, 6, 6][stg];
  c.beginPath(); c.moveTo(6, -19); c.quadraticCurveTo(10, -25 - nh, 13, -28 - nh); c.lineTo(17, -26 - nh); c.quadraticCurveTo(14, -20, 11, -15); c.closePath(); fi(c, MID, 1);
  c.save(); c.translate(15, -29 - nh); c.rotate(-0.08 + (open ? -0.12 : 0));
  const jaw = open ? 0.42 : 0.06;
  c.save(); c.translate(1, 1.2); c.rotate(jaw); c.beginPath(); c.moveTo(-2, 0); c.lineTo(10, 1); c.lineTo(9, 3); c.quadraticCurveTo(3, 4, -2, 2.6); c.closePath(); fi(c, LO, 1);
  c.fillStyle = '#fff'; for (const q of [4, 7]) { c.beginPath(); c.moveTo(q, 0.9); c.lineTo(q + 0.7, -0.4); c.lineTo(q + 1.4, 0.9); c.closePath(); c.fill(); } c.restore();
  const HEAD = [[-4, -2], [-1, -6.5], [6, -7], [12, -3.4], [12.6, -0.6], [3, 1.6], [-3, 1.4]];
  cel(c, poly(HEAD), MID, LO, [-4, -7, 16.6, 8.6], () => facets(HEAD, 3, -2.6));
  poly(HEAD)(); ink(c, 1.1);
  c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-1.5, -5.4); c.lineTo(6, -6.1); c.lineTo(11, -3.2); c.stroke();   // a glint along the top edge (no eyes)
  if (open) {   // breath: icy sparkle below Lv 10, a blue flame jet at Lv 10
    c.save();
    const L = lv >= 10 ? 26 : 12, g = c.createLinearGradient(11, 1, 11 + L, 3); g.addColorStop(0, 'rgba(235,250,255,.95)'); g.addColorStop(0.35, lv >= 10 ? 'rgba(60,150,255,.92)' : 'rgba(140,215,255,.8)'); g.addColorStop(1, lv >= 10 ? 'rgba(30,80,240,0)' : 'rgba(120,200,255,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(11, 0.6); c.quadraticCurveTo(11 + L * 0.5, -4 - Math.sin(t * 20) * 1.5, 11 + L, 1); c.quadraticCurveTo(11 + L * 0.5, 7 + Math.sin(t * 17) * 1.5, 11, 3); c.closePath(); c.fill(); c.restore();
  }
  c.restore();
  wing(true);
  if (stg >= 3) for (let k = 0; k < 5; k++) { const q = (t * 0.6 + k * 0.21) % 1, sx = -14 + ((k * 37) % 30), sy = -34 + ((k * 23) % 26) - q * 6; c.fillStyle = 'rgba(255,255,255,' + Math.sin(q * Math.PI) * 0.9 + ')'; c.beginPath(); c.moveTo(sx, sy - 2.2); c.lineTo(sx + 0.6, sy - 0.6); c.lineTo(sx + 2.2, sy); c.lineTo(sx + 0.6, sy + 0.6); c.lineTo(sx, sy + 2.2); c.lineTo(sx - 0.6, sy + 0.6); c.lineTo(sx - 2.2, sy); c.lineTo(sx - 0.6, sy - 0.6); c.closePath(); c.fill(); }
  if (lv >= 10) blueFire(c, t, false, t * 0.5);
  c.restore();
}
// ==CREATURES END==


// Storm Dragon: unlike the others it has no legs. It rises upright out of its own thundercloud, wings spread wide in a V,
// a crackling ball of lightning held in one claw, lightning fins down its neck. Indigo and slate with electric yellow. No eyes, no horns.
function drawStormDragon(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0, cast = st.ult || 0, open = a > 0.15 || cast > 0;
  c.save();
  pose(c, x, y, s, st, 14);
  mythAura(c, u, t);
  const bob = Math.sin(t * 2) * 1.6; c.translate(0, -4 + bob);
  const zig = (x0, y0, x1, y1, w, col, seed) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); const n = 5; for (let k = 1; k <= n; k++) { const q = k / n, j = k < n ? Math.sin(seed * 13.7 + k * 4.1) * 3.2 : 0; c.lineTo(x0 + (x1 - x0) * q - (y1 - y0) / 30 * j, y0 + (y1 - y0) * q + (x1 - x0) / 30 * j); } c.stroke(); };
  const flick = Math.floor(t * 9);
  // wings: wide V behind the body, indigo membranes with lightning veins
  const flap = Math.sin(t * 3.2) * 0.1;
  const wing = (dir) => {
    c.save(); c.translate(dir * 3, -24); c.scale(dir, 1); c.rotate(-0.25 + flap);
    const P = [[0, 0], [4, -12], [12, -24], [24, -30], [21, -21], [29, -19], [22, -12], [27, -7], [17, -4], [10, 2]];
    c.beginPath(); P.forEach(([px, py], k) => k ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath();
    const g = c.createLinearGradient(0, 0, 26, -28); g.addColorStop(0, '#2c2f52'); g.addColorStop(1, '#4b4f86'); c.fillStyle = g; c.fill(); ink(c, 1.2);
    c.strokeStyle = 'rgba(255,225,77,.9)'; c.lineWidth = 0.9;
    for (const [px, py] of [[24, -30], [29, -19], [27, -7]]) { c.beginPath(); c.moveTo(3, -3); c.lineTo(px * 0.5 + 2, py * 0.5 - 1.5); c.lineTo(px * 0.55, py * 0.55 + 1); c.lineTo(px, py); c.stroke(); }
    c.strokeStyle = '#7d82c4'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(4, -12); c.lineTo(12, -24); c.lineTo(24, -30); c.stroke();
    c.restore();
  };
  wing(-1); wing(1);
  // lightning arcing between the wing tips now and then
  if (flick % 5 === 0 || cast > 0) zig(-25, -52, 25, -52, 1.2, 'rgba(255,240,150,.9)', flick);
  // tail curling out of the cloud, ending in a bolt
  c.save(); c.translate(-8, 2); c.rotate(Math.sin(t * 2.5) * 0.1);
  c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(-12, -2, -16, -10); c.lineTo(-13, -11); c.quadraticCurveTo(-10, -5, 0, 2); c.closePath(); fi(c, '#3c4070', 1);
  c.beginPath(); c.moveTo(-15, -10); c.lineTo(-19, -18); c.lineTo(-16, -15); c.lineTo(-22, -16); c.lineTo(-14, -9); c.closePath(); fi(c, '#ffe14d', 0.9);
  c.restore();
  // upright body: long chest rising from the cloud, pale ridged belly
  const body = () => { c.beginPath(); c.moveTo(-8, 2); c.quadraticCurveTo(-11, -14, -4, -26); c.quadraticCurveTo(2, -32, 7, -27); c.quadraticCurveTo(10, -14, 7, 2); c.closePath(); };
  cel(c, body, '#5a5f96', '#2f3360', [-11, -32, 21, 34], () => {
    c.fillStyle = '#c9cfe6'; c.beginPath(); c.moveTo(-3, 0); c.quadraticCurveTo(-5, -12, -1, -24); c.quadraticCurveTo(3, -26, 4, -22); c.quadraticCurveTo(5, -10, 3, 0); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(60,64,112,.5)'; c.lineWidth = 0.7; for (let k = 0; k < 6; k++) { const yy = -3 - k * 3.6; c.beginPath(); c.moveTo(-3.6 + k * 0.2, yy); c.lineTo(3.6 - k * 0.1, yy); c.stroke(); }
  });
  // arms: the front claw holds a crackling ball of lightning
  const orbX = 11, orbY = -16 + Math.sin(t * 3) * 0.8, pr = 4.6 + (open ? 1.4 : 0) + Math.sin(t * 12) * 0.4;
  c.save(); c.strokeStyle = INK; c.lineWidth = 4.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(4, -20); c.quadraticCurveTo(9, -22, orbX - 3, orbY + 2); c.stroke(); c.strokeStyle = '#4b4f86'; c.lineWidth = 2.8; c.stroke(); c.restore();
  const og = c.createRadialGradient(orbX, orbY, 0.5, orbX, orbY, pr * 1.9); og.addColorStop(0, 'rgba(255,255,230,1)'); og.addColorStop(0.45, 'rgba(255,225,77,.9)'); og.addColorStop(1, 'rgba(255,225,77,0)');
  c.fillStyle = og; c.beginPath(); c.arc(orbX, orbY, pr * 1.9, 0, 7); c.fill();
  for (let k = 0; k < 3; k++) { const an = flick * 1.3 + k * 2.1; zig(orbX, orbY, orbX + Math.cos(an) * pr * 1.8, orbY + Math.sin(an) * pr * 1.8, 0.8, '#fff7c2', flick + k); }
  c.save(); c.strokeStyle = INK; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -19); c.quadraticCurveTo(-10, -14, -8, -9); c.stroke(); c.strokeStyle = '#3c4070'; c.lineWidth = 2.2; c.stroke(); c.restore();
  // neck and head: head held high and forward; lightning-shaped fins down the back of the neck (no horns)
  c.save(); c.translate(1, -29);
  for (let k = 0; k < 4; k++) { c.save(); c.translate(-4 - k * 0.6, 2 + k * 4.4); c.rotate(-0.9); c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -1.5); c.lineTo(-4.5, 0.6); c.lineTo(-8.5, 2.6); c.lineTo(0, 3); c.closePath(); fi(c, '#ffe14d', 0.8); c.restore(); }
  c.rotate(-0.12 + (open ? -0.12 : 0) + Math.sin(t * 1.7) * 0.04);
  const jaw = open ? 0.5 : 0.08;
  c.save(); c.translate(1, 1.5); c.rotate(jaw); c.beginPath(); c.moveTo(0, 0); c.lineTo(12, 1.4); c.lineTo(11, 3.6); c.quadraticCurveTo(4, 4.2, 0, 3); c.closePath(); fi(c, '#3c4070', 1); c.restore();
  const hd = () => { c.beginPath(); c.moveTo(-6, -1.5); c.quadraticCurveTo(-4, -8, 3, -7); c.lineTo(15, -2.8); c.quadraticCurveTo(16.2, -0.6, 14.6, 0.6); c.lineTo(1, 2.6); c.quadraticCurveTo(-6, 3, -6, -1.5); c.closePath(); };
  cel(c, hd, '#6c71ad', '#3c4070', [-6, -8, 22, 11], () => { c.strokeStyle = '#ffe14d'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-2, -5.6); c.lineTo(2.5, -4); c.lineTo(0.8, -3); c.lineTo(6, -1.4); c.stroke(); });
  c.fillStyle = '#1e2140'; c.beginPath(); c.ellipse(13.6, -1.8, 0.8, 0.5, 0, 0, 7); c.fill();
  if (open) for (let k = 0; k < 2; k++) zig(14, 2, 26 + k * 3, -3 + k * 7, 1.3, k ? '#fff7c2' : '#ffe14d', flick + k * 3);
  c.restore();
  // the thundercloud it rises out of (in front of the lower body), lit from inside when lightning flickers
  const lit = flick % 7 === 0 || cast > 0;
  const puffs = [[-14, 3, 6.5], [-6, 5, 7.5], [3, 5.5, 7.5], [12, 3.5, 6.5], [-9, -1, 6], [7, -1, 6], [-1, 0, 6.5]];
  for (const [px, py, r] of puffs) { c.beginPath(); c.arc(px + Math.sin(t * 1.5 + px) * 0.6, py, r + 1.1, 0, 7); c.fillStyle = INK; c.fill(); }
  for (const [px, py, r] of puffs) { const g = c.createRadialGradient(px, py - r * 0.5, 1, px, py, r); g.addColorStop(0, lit ? '#b9bedf' : '#7a7fa6'); g.addColorStop(1, lit ? '#6d72a0' : '#40446b'); c.fillStyle = g; c.beginPath(); c.arc(px + Math.sin(t * 1.5 + px) * 0.6, py, r, 0, 7); c.fill(); }
  if (lit) zig(-3, 8, -7, 18, 1.4, 'rgba(255,225,77,.95)', flick);
  c.restore();
}
// Tri-Crown Dragon: Sun, Crystal and Storm Dragon fused. One heavy body, three necks: gold, ice-blue and slate with lightning.
function drawTriDragon(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0, cast = st.ult || 0, open = a > 0.15 || cast > 0;
  c.save();
  pose(c, x, y, s * 1.05, st, 15);
  mythAura(c, u, t);
  c.translate(0, Math.sin(t * 2) * 1);
  const flap = Math.sin(t * 4) * 0.12;
  // wings: one gold, one crystal
  const wing = (dir, cA, cB, vein) => {
    c.save(); c.translate(dir * 4, -22); c.scale(dir, 1); c.rotate(flap - 0.1);
    const P = [[0, 0], [-7, -16], [-18, -25], [-31, -20], [-25, -12], [-30, -4], [-18, -3], [-15, 2], [-5, 1]];
    c.beginPath(); P.forEach(([px, py], k) => k ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath();
    const g = c.createLinearGradient(0, -24, -26, 0); g.addColorStop(0, cA); g.addColorStop(1, cB); c.fillStyle = g; c.fill(); ink(c, 1.1);
    c.strokeStyle = vein; c.lineWidth = 0.9; for (const [px, py] of [[-31, -20], [-25, -12], [-18, -3]]) { c.beginPath(); c.moveTo(-4, -4); c.lineTo(px, py); c.stroke(); }
    c.restore();
  };
  wing(-1, '#ffe9a8', '#d98a1c', 'rgba(255,255,255,.6)');
  wing(1, '#dff6ff', '#3f8fdb', 'rgba(255,255,255,.7)');
  // tail with a lightning tip
  c.save(); c.translate(-14, -4); c.rotate(0.3 + Math.sin(t * 2.6) * 0.08);
  c.beginPath(); c.moveTo(0, -3.5); c.quadraticCurveTo(-11, -1, -19, -7); c.lineTo(-18, -3); c.quadraticCurveTo(-10, 3.5, 0, 3.5); c.closePath(); fi(c, '#6b5a3a', 1);
  c.beginPath(); c.moveTo(-18, -7); c.lineTo(-25, -13); c.lineTo(-22, -8); c.lineTo(-28, -7); c.lineTo(-20, -3); c.closePath(); fi(c, '#ffe14d', 0.9);
  c.restore();
  // heavy body in bronze, with gold, ice and lightning plates on the back
  const body = () => { c.beginPath(); c.ellipse(0, -10, 16, 11, 0, 0, 7); };
  cel(c, body, '#a88a5a', '#6b5a3a', [-16, -21, 32, 22], () => {
    c.fillStyle = '#f3e6c8'; c.beginPath(); c.ellipse(0, -4.5, 10, 4.6, 0, 0, 7); c.fill();
    for (const [px, col] of [[-8, '#f2b83a'], [0, '#8fe0ff'], [8, '#ffe14d']]) { c.beginPath(); c.moveTo(px - 3, -19); c.lineTo(px, -24); c.lineTo(px + 3, -19); c.closePath(); fi(c, col, 0.9); }
  });
  for (const lx of [-9, 7]) { c.save(); c.translate(lx, 0); c.beginPath(); c.moveTo(-3.5, -3); c.lineTo(3.5, -3); c.lineTo(4, 3.5); c.lineTo(-4, 3.5); c.closePath(); fi(c, '#7d6a45', 1); c.restore(); }
  // three necks and heads (no eyes, no horns): left gold with a short flame mane, middle crystal, right storm
  const head = (nx, ny, hx, hy, dir, tilt, cHi, cLo, extra, mouth) => {
    // curved neck from the shoulders to the head
    c.save(); c.lineCap = 'round';
    const neck = () => { c.beginPath(); c.moveTo(nx, ny); c.quadraticCurveTo(nx + (hx - nx) * 0.1, hy + 4, hx, hy); };
    c.strokeStyle = INK; c.lineWidth = 8.6; neck(); c.stroke(); c.strokeStyle = cLo; c.lineWidth = 6.4; neck(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.6; neck(); c.stroke(); c.restore();
    c.save(); c.translate(hx, hy); c.scale(dir * 1.15, 1.15); c.rotate(tilt);
    extra && extra();
    const jaw = open ? 0.4 : 0.08;
    c.save(); c.translate(1, 1.5); c.rotate(jaw); c.beginPath(); c.moveTo(0, 0); c.lineTo(9, 1); c.lineTo(8.2, 3); c.quadraticCurveTo(3, 3.4, 0, 2.6); c.closePath(); fi(c, cLo, 1); c.restore();
    const hd = () => { c.beginPath(); c.moveTo(-4, -1); c.quadraticCurveTo(-2.5, -6, 3, -5.4); c.lineTo(11, -2); c.quadraticCurveTo(12, -0.4, 10.8, 0.6); c.lineTo(1, 2.2); c.quadraticCurveTo(-4, 2.4, -4, -1); c.closePath(); };
    cel(c, hd, cHi, cLo, [-4, -6, 16, 9]);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(10.2, -1.3, 0.7, 0.45, 0, 0, 7); c.fill();
    if (open && mouth) mouth();
    c.restore();
  };
  const sw = Math.sin(t * 2.4), sw2 = Math.sin(t * 2.4 + 2);
  head(-7, -18, -17, -33 + sw * 1.2, -1, 0.15, '#ffd86b', '#e8a32a',
    () => { for (let k = 0; k < 5; k++) { c.save(); c.rotate(-2.6 + k * 0.3 + Math.sin(t * 4 + k) * 0.08); c.beginPath(); c.moveTo(-1.4, -2); c.lineTo(0, -10 - (k % 2) * 2.5); c.lineTo(1.6, -2); c.closePath(); fi(c, k % 2 ? '#fff3d1' : '#ffb347', 0.8); c.restore(); } },
    () => { c.fillStyle = 'rgba(255,170,60,.85)'; c.beginPath(); c.moveTo(11, 1); c.lineTo(20, -2); c.lineTo(19, 5); c.closePath(); c.fill(); });
  head(7, -18, 18, -32 + sw2 * 1.2, 1, 0.1, '#6c71ad', '#3c4070',
    () => { c.strokeStyle = '#ffe14d'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -4.6); c.lineTo(3, -3); c.lineTo(1.4, -2.2); c.lineTo(5, -0.8); c.stroke(); for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-3 + k * 2.6, -4.4); c.lineTo(-4 + k * 2.6, -8.5); c.lineTo(-1 + k * 2.6, -5); c.closePath(); fi(c, '#ffe14d', 0.7); } },
    () => { c.strokeStyle = '#ffe14d'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(11, 1); c.lineTo(15, -2); c.lineTo(17, 3); c.lineTo(22, 0); c.stroke(); });
  head(0, -20, 3, -42 + sw * 0.8, 1, -0.15, '#bfefff', '#3f8fdb',
    () => { for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-3 + k * 2.8, -4.6); c.lineTo(-2 + k * 2.8, -9.5 - (k % 2) * 2); c.lineTo(0 + k * 2.8, -4.8); c.closePath(); fi(c, '#e8f9ff', 0.8); } c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(0, -5); c.lineTo(4, -1); c.moveTo(4, -5.4); c.lineTo(7, -2); c.stroke(); },
    () => { c.fillStyle = 'rgba(200,240,255,.85)'; c.beginPath(); c.moveTo(11, 1); c.lineTo(20, -1); c.lineTo(20, 4); c.closePath(); c.fill(); });
  c.restore();
}
export { CD_STAGE, drawCreature, drawCrystalDragon, drawStormDragon, drawSunDragon, drawTriDragon };
