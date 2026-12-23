import { MYTH } from '../../core/game';
import { Shared } from '../../state/shared';
import { aimOf, mythAura, pillText, pose, rrp } from './art.js';
import { INK, cel, fi } from './heroes.js';

// ==ART2== Tech family, armoured beasts, new Mythics, and their effects (no eyes anywhere)
function rivets(c, pts, col) { c.fillStyle = col || 'rgba(255,255,255,.55)'; for (const [x, y] of pts) { c.beginPath(); c.arc(x, y, 0.7, 0, 7); c.fill(); } }
function stubFeet(c, xs, col) { for (const x of xs) { c.beginPath(); rrp(c, x - 3, -3.6, 6, 3.6, 1.6); fi(c, col || '#2e2a33', 1); } }
function glowDot(c, x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + (a || 0.9) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

function drawTech(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0, pul = a > 0 ? Math.sin(a * Math.PI) : 0;
  c.save();
  const ang = pose(c, x, y, s, st, 13);
  if (u.tier === MYTH) { Shared.OUT = false; mythAura(c, u, t); for (let k = 0; k < 3; k++) { const aa = t * 1.2 + k * 2.09; c.save(); c.translate(Math.cos(aa) * 22, -30 + Math.sin(aa) * 8); c.rotate(aa); c.fillStyle = '#cfe8ff'; c.fillRect(-4, -1.2, 8, 2.4); c.fillStyle = '#2b6fd6'; c.fillRect(-7, -2, 3, 4); c.fillRect(4, -2, 3, 4); c.restore(); } }
  c.translate(0, -Math.abs(Math.sin(t * 3 + x)) * 0.8);
  switch (u.id) {
    case 'radio': {
      stubFeet(c, [-6, 6], '#3a2a20');
      c.lineWidth = 2.4; c.strokeStyle = '#4a3a2a'; c.beginPath(); c.moveTo(-7, -23); c.quadraticCurveTo(0, -31, 7, -23); c.stroke(); c.lineWidth = 1.2; c.strokeStyle = '#8a6a4a'; c.stroke();
      c.save(); c.translate(8, -23); c.rotate(0.45 - pul * 0.15); c.beginPath(); rrp(c, -0.8, -17, 1.6, 17, 0.6); fi(c, '#cfd6dc', 0.8); c.beginPath(); rrp(c, -1.2, -8, 2.4, 8, 0.8); fi(c, '#9aa3ab', 0.8);
      c.beginPath(); c.arc(0, -17.5, 1.9, 0, 7); fi(c, pul > 0.2 ? '#bff7ff' : '#e9eef2', 0.8); if (pul > 0.1) glowDot(c, 0, -17.5, 7, '120,230,255', pul); c.restore();
      cel(c, () => { c.beginPath(); rrp(c, -13, -24, 26, 21, 5); }, '#9a6a3c', '#74502c', [-13, -24, 26, 21]);
      c.beginPath(); rrp(c, -11, -21.5, 22, 15.5, 3.5); fi(c, '#efe2bf', 0.9);
      c.beginPath(); c.arc(-4.2, -13.8, 5.4 + pul * 0.8, 0, 7); fi(c, '#3a2c22', 0.9);
      c.fillStyle = '#6b5240'; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j <= 5) { c.beginPath(); c.arc(-4.2 + i * 1.9, -13.8 + j * 1.9, 0.55, 0, 7); c.fill(); }
      c.beginPath(); rrp(c, 2.5, -19.5, 7, 4.4, 1.2); fi(c, '#ffe9a6', 0.7); c.strokeStyle = '#a07a3a'; c.lineWidth = 0.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(3.4 + i * 1.1, -18.6); c.lineTo(3.4 + i * 1.1, -16.8); c.stroke(); }
      c.strokeStyle = '#c0392b'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(5.8 + Math.sin(t * 2) * 2, -19.2); c.lineTo(5.8 + Math.sin(t * 2) * 2, -15.6); c.stroke();
      for (const kx of [4.4, 8.2]) { c.beginPath(); c.arc(kx, -10.6, 1.8, 0, 7); fi(c, '#5a4232', 0.7); c.fillStyle = '#d9c08a'; c.fillRect(kx - 0.3, -12.2, 0.6, 1.4); }
      break;
    }
    case 'speaker': {
      for (const lx of [-8, 8]) { c.beginPath(); c.moveTo(lx - 1.5, -4); c.lineTo(lx + (lx < 0 ? -2 : 2), 0); c.lineTo(lx + (lx < 0 ? 1 : -1), 0); c.lineTo(lx + 1.5, -4); c.closePath(); fi(c, '#2a2a30', 0.8); }
      cel(c, () => { c.beginPath(); rrp(c, -12, -38, 24, 35, 4); }, '#34303c', '#221f28', [-12, -38, 24, 35]);
      c.strokeStyle = '#5bd46a'; c.lineWidth = 1.3; c.beginPath(); rrp(c, -10.8, -36.8, 21.6, 32.6, 3); c.stroke();
      c.beginPath(); c.arc(0, -29.5, 4.2 + pul * 0.6, 0, 7); fi(c, '#5a5662', 0.8); c.beginPath(); c.arc(0, -29.5, 2.2, 0, 7); fi(c, '#9a96a2', 0.6);
      const wr = 8.6 + pul * 1.8;
      c.beginPath(); c.arc(0, -14, wr, 0, 7); fi(c, '#4a4652', 1); const gg = c.createRadialGradient(-2, -16, 1, 0, -14, wr * 0.85); gg.addColorStop(0, '#6a6672'); gg.addColorStop(1, '#2a2730'); c.fillStyle = gg; c.beginPath(); c.arc(0, -14, wr * 0.82, 0, 7); c.fill();
      c.beginPath(); c.arc(0, -14, 2.8 + pul, 0, 7); fi(c, '#8f8b98', 0.7); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(-1, -15, 1, 0, 7); c.fill();
      if (pul > 0.1) { c.strokeStyle = 'rgba(180,255,190,' + pul * 0.8 + ')'; c.lineWidth = 1.4; for (const r of [12, 16]) { c.beginPath(); c.arc(0, -14, r + pul * 4, -0.8, 0.8); c.stroke(); } }
      c.fillStyle = '#5bd46a'; c.beginPath(); c.arc(8.2, -35, 0.9, 0, 7); c.fill(); glowDot(c, 8.2, -35, 3, '91,212,106', 0.6);
      break;
    }
    case 'tv': {
      for (const s2 of [-1, 1]) { c.beginPath(); c.moveTo(s2 * 6, -6); c.lineTo(s2 * 10, 0); c.lineTo(s2 * 8, 0); c.lineTo(s2 * 4, -6); c.closePath(); fi(c, '#4a3420', 0.8); }
      c.save(); c.translate(3, -33); c.rotate(0.55); c.beginPath(); rrp(c, -0.7, -15, 1.4, 15, 0.6); fi(c, '#cfd6dc', 0.8); c.beginPath(); c.arc(0, -15.5, 1.8, 0, 7); fi(c, '#e9eef2', 0.8); c.restore();
      c.beginPath(); c.ellipse(3, -33.6, 4, 2, 0, Math.PI, 0); fi(c, '#5a4232', 0.8);
      cel(c, () => { c.beginPath(); rrp(c, -15, -34, 30, 28, 6); }, '#a8743f', '#7a5228', [-15, -34, 30, 28]);
      c.strokeStyle = '#2b8fd6'; c.lineWidth = 1.2; c.beginPath(); rrp(c, -14, -33, 28, 26, 5); c.stroke();
      c.beginPath(); rrp(c, -12.5, -31, 18, 21, 5); fi(c, '#2a2f36', 1);
      c.save(); c.beginPath(); rrp(c, -11.4, -30, 15.8, 19, 4.2); c.clip();
      const fr = Math.floor(t * 14); c.fillStyle = pul > 0.2 ? '#cfefff' : '#59636e'; c.fillRect(-12, -31, 17, 21);
      for (let i = 0; i < 46; i++) { const h = ((i * 73 + fr * 31) % 97) / 97; c.fillStyle = h > 0.5 ? 'rgba(255,255,255,.75)' : 'rgba(20,24,30,.55)'; c.fillRect(-11.4 + ((i * 37 + fr * 13) % 16), -30 + ((i * 53 + fr * 7) % 19), 1.4, 1); }
      c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(-6, -25, 6, 3.5, -0.5, 0, 7); c.fill(); c.restore();
      for (const ky of [-27, -21]) { c.beginPath(); c.arc(9.8, ky, 2, 0, 7); fi(c, '#4a3420', 0.7); c.fillStyle = '#e0c07a'; c.fillRect(9.5, ky - 1.8, 0.6, 1.6); }
      c.strokeStyle = '#4a3420'; c.lineWidth = 0.8; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(7.8, -16 + i * 1.8); c.lineTo(11.8, -16 + i * 1.8); c.stroke(); }
      break;
    }
    case 'pc': {
      c.beginPath(); rrp(c, -11, -19, 22, 17, 2.5); c.save(); cel(c, () => { c.beginPath(); rrp(c, -11, -19, 22, 17, 2.5); }, '#4a3a63', '#2e2440', [-11, -19, 22, 17]); c.restore();
      stubFeet(c, [-7, 7], '#241c33');
      c.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 4; i++) c.fillRect(-8.5, -16 + i * 2.2, 8, 1);
      const pw = 0.6 + 0.4 * Math.sin(t * 4); c.strokeStyle = 'rgba(200,130,255,' + pw + ')'; c.lineWidth = 1.3; c.beginPath(); c.arc(5.5, -10.5, 2.6, -1.1, 4.2); c.stroke(); c.beginPath(); c.moveTo(5.5, -13.8); c.lineTo(5.5, -11); c.stroke();
      for (const s2 of [-1, 1]) { c.beginPath(); c.moveTo(s2 * 11, -19); c.lineTo(s2 * 15, -15); c.lineTo(s2 * 11, -7); c.closePath(); fi(c, '#a259e6', 0.8); }
      c.beginPath(); rrp(c, -2.2, -23, 4.4, 4.5, 1); fi(c, '#2e2440', 0.8);
      cel(c, () => { c.beginPath(); c.moveTo(-16, -44); c.lineTo(16, -44); c.lineTo(17, -24); c.lineTo(-17, -24); c.closePath(); }, '#3c3052', '#261d36', [-17, -44, 34, 20]);
      c.beginPath(); rrp(c, -13.6, -41.6, 27.2, 15.4, 2); fi(c, '#0d1220', 0.8);
      c.save(); c.beginPath(); rrp(c, -13, -41, 26, 14.2, 1.8); c.clip();
      c.fillStyle = pul > 0.2 ? 'rgba(120,220,255,.35)' : 'rgba(80,140,255,.12)'; c.fillRect(-14, -42, 28, 16);
      c.strokeStyle = '#4ff0c0'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 26; i++) { const xx = -13 + i, yy = -33.5 + Math.sin(i * 0.7 + t * 9) * (2 + pul * 3) * Math.sin(i * 0.12 + 0.4); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke();
      c.fillStyle = 'rgba(200,140,255,.75)'; for (let i = 0; i < 4; i++) c.fillRect(-12, -40 + i * 1.6, 4 + ((i * 5 + Math.floor(t * 3)) % 7), 0.8);
      c.restore();
      c.strokeStyle = '#c084ff'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-16, -44); c.lineTo(16, -44); c.lineTo(17, -24); c.lineTo(-17, -24); c.closePath(); c.stroke();
      for (const s2 of [-1, 1]) { c.beginPath(); c.moveTo(s2 * 16, -44); c.lineTo(s2 * 21, -40); c.lineTo(s2 * 17, -33); c.closePath(); fi(c, '#a259e6', 0.8); }
      for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; c.globalAlpha = 1 - q; c.strokeStyle = '#d6a8ff'; c.lineWidth = 0.8; c.strokeRect(-20 + i * 16, -50 - q * 10, 3, 3); } c.globalAlpha = 1;
      break;
    }
    case 'sat': {
      c.beginPath(); rrp(c, -14, -8, 28, 8, 2); fi(c, '#3a3f4a', 1); c.fillStyle = '#f2c14e'; c.fillRect(-14, -8, 28, 1.6);
      c.beginPath(); rrp(c, -8, -14, 16, 7, 1.5); fi(c, '#4a515e', 0.9); c.fillStyle = 'rgba(120,230,255,' + (0.6 + 0.3 * Math.sin(t * 5)) + ')'; c.fillRect(-5.5, -12.2, 11, 2.6);
      c.strokeStyle = '#9aa6b3'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-9, -14); c.lineTo(-3, -36); c.moveTo(9, -14); c.lineTo(3, -36); c.stroke();
      c.lineWidth = 0.9; c.beginPath(); for (let i = 0; i < 4; i++) { const y1 = -14 - i * 5.5, y2 = y1 - 5.5, w1 = 9 - i * 1.5, w2 = w1 - 1.5; c.moveTo(-w1, y1); c.lineTo(w2, y2); c.moveTo(w1, y1); c.lineTo(-w2, y2); } c.stroke();
      c.strokeStyle = '#d9a63a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, -25); c.lineTo(6, -25); c.stroke();
      c.save(); c.translate(0, -38); const da = -0.5 + Math.sin(t * 0.8) * 0.12 + aimOf(ang) * 0.5; c.rotate(da);
      c.beginPath(); rrp(c, -3, -1, 6, 4, 1); fi(c, '#5a6270', 0.8);
      c.beginPath(); c.ellipse(0, -2, 16, 6.5, 0, Math.PI, 0); c.quadraticCurveTo(0, 6, -16, -2); fi(c, '#e9eef2', 1.1);
      const dg = c.createLinearGradient(0, -8, 0, 3); dg.addColorStop(0, 'rgba(255,255,255,.6)'); dg.addColorStop(1, 'rgba(120,130,150,.3)'); c.fillStyle = dg; c.beginPath(); c.ellipse(0, -2, 14, 5, 0, Math.PI, 0); c.quadraticCurveTo(0, 4, -14, -2); c.fill();
      c.strokeStyle = '#f2c14e'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, -2, 16, 6.5, 0, Math.PI, 0); c.stroke();
      c.strokeStyle = '#8a96a3'; c.lineWidth = 1; c.beginPath(); c.moveTo(-9, -3); c.lineTo(0, -15); c.lineTo(9, -3); c.stroke();
      glowDot(c, 0, -16, 6 + pul * 6, '120,230,255', 0.9); c.beginPath(); c.arc(0, -16, 2, 0, 7); fi(c, '#bff7ff', 0.7);
      c.restore();
      if (Math.sin(t * 3) > 0.3) glowDot(c, 0, -44, 3.5, '255,80,80', 0.9);
      break;
    }
  }
  c.restore();
}

// ---------- armoured beasts ----------
function drawBeast2(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0, pul = a > 0 ? Math.sin(a * Math.PI) : 0;
  c.save();
  pose(c, x, y, s, st, 16);
  if (u.id === 'tiger') {
    c.translate(-2, -Math.abs(Math.sin(t * 3 + x)) * 0.8 - pul * 3); c.rotate(-pul * 0.12);
    const fur = '#f4f3f7', furD = '#cfd0dc', str = '#27222c';
    // tail
    c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 4.4; c.beginPath(); c.moveTo(-13, -16); c.bezierCurveTo(-22, -16, -24, -26, -19, -32 + Math.sin(t * 3) * 2); c.stroke(); c.strokeStyle = fur; c.lineWidth = 3.2; c.stroke();
    c.strokeStyle = str; c.lineWidth = 1.2; for (const q of [0.3, 0.55, 0.8]) { const px = -13 - 9 * q, py = -16 - 14 * q * q; c.beginPath(); c.moveTo(px - 1.6, py - 0.6); c.lineTo(px + 1.4, py + 0.8); c.stroke(); }
    // back legs
    for (const lx of [-11, -5]) { c.beginPath(); c.moveTo(lx - 3, -14); c.quadraticCurveTo(lx - 4.5, -6, lx - 2.5, 0); c.lineTo(lx + 3, 0); c.quadraticCurveTo(lx + 3.5, -8, lx + 3, -14); c.closePath(); fi(c, lx < -8 ? furD : fur); c.beginPath(); c.ellipse(lx, -1, 3.6, 2, 0, 0, 7); fi(c, '#e2e2ea', 0.8); }
    // body
    cel(c, () => { c.beginPath(); c.moveTo(-15, -14); c.quadraticCurveTo(-16, -25, -6, -26); c.quadraticCurveTo(6, -29, 13, -25); c.quadraticCurveTo(17, -18, 13, -10); c.quadraticCurveTo(0, -7, -13, -9); c.closePath(); }, fur, furD, [-16, -29, 33, 22], () => {
      c.fillStyle = str; for (const sx of [-11, -6.5, -2, 2.5]) { c.beginPath(); c.moveTo(sx - 1.2, -27); c.quadraticCurveTo(sx + 1.8, -21, sx - 0.4, -16); c.quadraticCurveTo(sx + 0.6, -21, sx - 1.2, -27); c.fill(); }
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(4, -10, 10, 3.5, 0, 0, 7); c.fill(); });
    // battle barding: navy saddle plate with gold trim
    c.beginPath(); c.moveTo(-9, -26.5); c.quadraticCurveTo(-2, -30.5, 6, -28.4); c.lineTo(7.5, -18.5); c.quadraticCurveTo(-1, -16.5, -8.5, -18.6); c.closePath(); fi(c, '#22305e');
    c.strokeStyle = '#f2c14e'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-8.5, -18.6); c.quadraticCurveTo(-1, -16.5, 7.5, -18.5); c.stroke(); c.beginPath(); c.arc(-1, -23, 2.4, 0, 7); fi(c, '#f2c14e', 0.8); c.beginPath(); c.arc(-1, -23, 1.1, 0, 7); fi(c, '#5fe0d0', 0.5);
    for (const [px, py] of [[-7, -27.4], [-2, -29.4], [3, -29]]) { c.beginPath(); c.moveTo(px - 2, py + 1); c.lineTo(px, py - 2.6); c.lineTo(px + 2, py + 1); c.closePath(); fi(c, '#f2c14e', 0.7); }
    // front legs (one lifts to swipe)
    for (const [lx, lift] of [[6, 0], [11, pul]]) { c.save(); c.translate(lx, -13); c.rotate(-lift * 0.9); c.beginPath(); c.moveTo(-3.2, 0); c.quadraticCurveTo(-4, 7, -3, 12.6); c.lineTo(3.4, 12.6); c.quadraticCurveTo(3.8, 6, 3.4, 0); c.closePath(); fi(c, lx < 8 ? furD : fur);
      c.strokeStyle = str; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-3, 4); c.lineTo(0, 5); c.moveTo(-3.2, 7.5); c.lineTo(0.2, 8.4); c.stroke();
      c.beginPath(); c.ellipse(0.4, 12.4, 4.2, 2.3, 0, 0, 7); fi(c, '#e2e2ea', 0.8); c.fillStyle = '#fff'; for (const k of [-1.6, 0.4, 2.4]) { c.beginPath(); c.moveTo(k + 1.6, 13.2); c.lineTo(k + 3.4, 14.6); c.lineTo(k + 2.6, 12.6); c.fill(); } c.restore(); }
    // chest plate
    c.beginPath(); c.moveTo(9, -24); c.quadraticCurveTo(17, -22, 16, -14); c.lineTo(10, -12); c.quadraticCurveTo(7, -18, 9, -24); c.closePath(); fi(c, '#22305e'); c.strokeStyle = '#f2c14e'; c.lineWidth = 1; c.stroke();
    // head
    c.save(); c.translate(15, -27); c.rotate(-0.08 + pul * 0.1);
    for (const s2 of [-1, 1]) { c.beginPath(); c.ellipse(-2 + s2 * 6, -9, 3, 3.2, 0, 0, 7); fi(c, fur); c.beginPath(); c.ellipse(-2 + s2 * 6, -8.6, 1.5, 1.7, 0, 0, 7); fi(c, '#2a2430', 0.5); }
    cel(c, () => { c.beginPath(); c.moveTo(-9, -2); c.quadraticCurveTo(-10, -10, -2, -11); c.quadraticCurveTo(7, -11.5, 9, -4); c.quadraticCurveTo(12, 0, 11, 4); c.quadraticCurveTo(6, 9, -1, 8); c.quadraticCurveTo(-9, 6, -9, -2); c.closePath(); }, fur, furD, [-10, -11.5, 22, 20]);
    c.fillStyle = str; for (const [sx, sy, r] of [[-8, 1, 0.4], [-7.6, 4, 0.2], [2, -10.6, 0], [-1.5, -10.4, 0.1]]) { c.save(); c.translate(sx, sy); c.rotate(r); c.beginPath(); c.moveTo(-0.8, 0); c.lineTo(0.8, 0); c.lineTo(0, 3.4); c.closePath(); c.fill(); c.restore(); }
    // gold face plate (chamfron) covers the whole eye line
    c.beginPath(); c.moveTo(-6.5, -9); c.quadraticCurveTo(2, -12, 9, -6.5); c.lineTo(10.6, -1.6); c.quadraticCurveTo(5, -3.2, 1, -0.8); c.quadraticCurveTo(-3, -3, -7, -2.4); c.closePath(); fi(c, '#f2c14e');
    c.fillStyle = '#c9971f'; c.beginPath(); c.moveTo(1, -10.4); c.lineTo(3, -2.2); c.lineTo(-0.6, -2.2); c.closePath(); c.fill(); c.beginPath(); c.arc(1.8, -6.6, 1.3, 0, 7); fi(c, '#5fe0d0', 0.5);
    // snarling muzzle with fangs
    c.beginPath(); c.ellipse(7, 2.4, 5.4, 4, 0.1, 0, 7); fi(c, '#ffffff', 0.9);
    c.fillStyle = '#3a2430'; c.beginPath(); c.ellipse(9.8, -0.4, 1.6, 1.1, 0, 0, 7); c.fill();
    const open = 1.4 + pul * 2.6;
    c.beginPath(); c.moveTo(3.5, 4); c.quadraticCurveTo(8, 3, 12, 3.6); c.quadraticCurveTo(9, 4 + open * 1.6, 4.5, 4.4 + open); c.closePath(); fi(c, '#5a1e24', 0.8);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(5.2, 3.9); c.lineTo(6.2, 6.4); c.lineTo(7, 3.8); c.closePath(); c.fill(); c.beginPath(); c.moveTo(9.4, 3.6); c.lineTo(10.2, 5.8); c.lineTo(11, 3.6); c.closePath(); c.fill();
    c.restore();
  } else { // war camel
    c.translate(-2, -Math.abs(Math.sin(t * 2.5 + x)) * 0.8);
    const hide = '#d2a468', hideD = '#a97d45';
    for (const lx of [-10, -5, 5, 10]) { c.beginPath(); rrp(c, lx - 1.8, -14, 3.6, 14, 1.4); fi(c, lx === -5 || lx === 5 ? hideD : hide); c.beginPath(); rrp(c, lx - 2.2, -7, 4.4, 3, 1); fi(c, '#2b8fd6', 0.7); c.beginPath(); c.ellipse(lx, -0.6, 2.6, 1.4, 0, 0, 7); fi(c, '#5a4232', 0.7); }
    cel(c, () => { c.beginPath(); c.moveTo(-14, -14); c.quadraticCurveTo(-15, -22, -8, -23); c.quadraticCurveTo(-4, -33, 2, -24); c.quadraticCurveTo(9, -24, 12, -18); c.quadraticCurveTo(12, -12, 8, -11); c.lineTo(-11, -11); c.closePath(); }, hide, hideD, [-15, -33, 27, 22]);
    // quilted caparison
    c.beginPath(); c.moveTo(-13, -17); c.quadraticCurveTo(-1, -21, 11, -17); c.lineTo(10, -9); c.lineTo(6.5, -7); c.lineTo(3, -9); c.lineTo(-0.5, -7); c.lineTo(-4, -9); c.lineTo(-7.5, -7); c.lineTo(-11, -9); c.closePath(); fi(c, '#1f5f9e');
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 0.6; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 4 - 2, -18.5); c.lineTo(k * 4 + 2, -10); c.stroke(); c.beginPath(); c.moveTo(k * 4 + 2, -18.5); c.lineTo(k * 4 - 2, -10); c.stroke(); }
    c.strokeStyle = '#f2c14e'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-13, -17); c.quadraticCurveTo(-1, -21, 11, -17); c.stroke(); c.fillStyle = '#f2c14e'; for (const k of [-11, -4, 3, 10]) { c.beginPath(); c.arc(k, -7.6, 0.9, 0, 7); c.fill(); }
    // saddle with round shield and two spears
    c.save(); c.translate(-4, -27); c.strokeStyle = '#6b4423'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-6, 4); c.lineTo(-9, -14); c.moveTo(-3, 4); c.lineTo(-5, -15); c.stroke();
    for (const [sx, sy] of [[-9, -14], [-5, -15]]) { c.beginPath(); c.moveTo(sx - 1.4, sy + 1); c.lineTo(sx - 0.4, sy - 3.4); c.lineTo(sx + 0.8, sy + 1); c.closePath(); fi(c, '#cfd6dc', 0.6); }
    c.beginPath(); rrp(c, -6, -1, 12, 5, 2); fi(c, '#8a2a22'); c.fillStyle = '#f2c14e'; c.fillRect(-6, 2.4, 12, 1);
    c.beginPath(); c.arc(-5, 6, 4.4, 0, 7); fi(c, '#a8743f'); c.beginPath(); c.arc(-5, 6, 2.6, 0, 7); fi(c, '#cfd6dc', 0.7); c.beginPath(); c.arc(-5, 6, 1, 0, 7); fi(c, '#f2c14e', 0.5); c.restore();
    // neck and armoured head
    c.beginPath(); c.moveTo(7, -20); c.quadraticCurveTo(10, -28, 13, -33); c.lineTo(18, -31); c.quadraticCurveTo(14, -24, 12, -15); c.closePath(); fi(c, hide);
    c.beginPath(); c.moveTo(8.6, -23); c.quadraticCurveTo(12, -24, 14.4, -22.4); c.lineTo(13.4, -19); c.quadraticCurveTo(11, -20, 8.2, -19.4); c.closePath(); fi(c, '#1f5f9e', 0.8);
    c.save(); c.translate(17, -34); c.rotate(0.12 + pul * 0.15);
    c.beginPath(); c.ellipse(-3.4, -3, 1.6, 2.4, -0.3, 0, 7); fi(c, hideD);
    cel(c, () => { c.beginPath(); c.moveTo(-5, 1); c.quadraticCurveTo(-5, -5, 1, -5); c.quadraticCurveTo(8, -5, 9.5, 0); c.quadraticCurveTo(10, 4, 6, 4.4); c.quadraticCurveTo(-3, 5, -5, 1); c.closePath(); }, hide, hideD, [-5, -5, 15, 10]);
    // decorated face plate over the eye line
    c.beginPath(); c.moveTo(-4.4, -1.2); c.quadraticCurveTo(1, -5.6, 7.6, -2.6); c.lineTo(7, 0.4); c.quadraticCurveTo(1, -1.4, -4, 1.4); c.closePath(); fi(c, '#2b8fd6', 0.8);
    c.strokeStyle = '#f2c14e'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-4.2, -1); c.quadraticCurveTo(1, -5.2, 7.4, -2.4); c.stroke();
    for (const [tx2, ty2] of [[-2, 1.6], [2, 0.6], [5.6, 0.6]]) { c.strokeStyle = '#c0392b'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(tx2, ty2); c.lineTo(tx2 - 0.4, ty2 + 3.4); c.stroke(); c.fillStyle = '#e74c3c'; c.beginPath(); c.arc(tx2 - 0.4, ty2 + 3.8, 0.9, 0, 7); c.fill(); }
    c.fillStyle = '#5a3a24'; c.beginPath(); c.ellipse(8.4, 0.6, 0.8, 0.6, 0, 0, 7); c.fill();
    c.strokeStyle = '#5a1e14'; c.lineWidth = 0.9; c.beginPath(); if (pul > 0.2) { c.ellipse(7, 3.2, 1.6, 1.1, 0, 0, 7); c.fillStyle = '#5a1e14'; c.fill(); } else { c.moveTo(5.4, 3.4); c.lineTo(9, 3); c.stroke(); }
    c.restore();
  }
  c.restore();
}

// ---------- new Mythics ----------
function drawMyth2(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0, pul = a > 0 ? Math.sin(a * Math.PI) : 0;
  c.save();
  const ang = pose(c, x, y, s, st, 16);
  Shared.OUT = false; mythAura(c, u, t);
  if (u.id === 'spirit') {
    c.translate(0, -Math.sin(t * 2.2) * 2 - 4);
    c.strokeStyle = 'rgba(140,220,255,.6)'; c.lineWidth = 1.2; for (let k = 0; k < 2; k++) { const q = (t * 0.6 + k * 0.5) % 1; c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(0, 4 + Math.sin(t * 2.2) * 2, 8 + q * 14, 2.4 + q * 4, 0, 0, 7); c.stroke(); } c.globalAlpha = 1;
    // flowing arms
    for (const s2 of [-1, 1]) { const w = Math.sin(t * 3 + s2) * 2 + (s2 > 0 ? pul * 6 : 0); c.beginPath(); c.moveTo(s2 * 8, -22); c.quadraticCurveTo(s2 * 17, -20 + w, s2 * 16, -11 - w); c.quadraticCurveTo(s2 * 13, -14, s2 * 7, -15); c.closePath(); c.fillStyle = 'rgba(90,190,240,.75)'; c.fill(); c.strokeStyle = 'rgba(220,250,255,.8)'; c.lineWidth = 0.8; c.stroke(); c.beginPath(); c.arc(s2 * 16, -11 - w, 2.4, 0, 7); c.fillStyle = 'rgba(190,240,255,.9)'; c.fill(); }
    const body = () => { c.beginPath(); c.moveTo(0, -40); c.bezierCurveTo(10, -34, 13, -22, 12, -12); c.bezierCurveTo(11, -2, 5, 2, 0, 2); c.bezierCurveTo(-5, 2, -11, -2, -12, -12); c.bezierCurveTo(-13, -22, -10, -34, 0, -40); c.closePath(); };
    const bg = c.createLinearGradient(0, -40, 0, 2); bg.addColorStop(0, 'rgba(150,230,255,.92)'); bg.addColorStop(0.6, 'rgba(60,160,230,.88)'); bg.addColorStop(1, 'rgba(30,110,200,.9)');
    body(); c.fillStyle = bg; c.fill(); c.strokeStyle = 'rgba(230,252,255,.95)'; c.lineWidth = 1; c.stroke();
    c.save(); body(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.4; for (let k = 0; k < 4; k++) { const yy = -34 + k * 9 + ((t * 8) % 9); c.beginPath(); c.moveTo(-12, yy); c.quadraticCurveTo(0, yy - 4, 12, yy); c.stroke(); } c.restore();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-5, -28, 2.6, 6, -0.3, 0, 7); c.fill();
    glowDot(c, 0, -18, 9 + pul * 4, '120,255,230', 0.9); c.beginPath(); c.arc(0, -18, 3, 0, 7); c.fillStyle = '#e8fffb'; c.fill();
    // lotus crown
    c.save(); c.translate(0, -40);
    for (const [r, col] of [[-1.1, '#f7a8c8'], [1.1, '#f7a8c8'], [-0.55, '#ffc4dc'], [0.55, '#ffc4dc'], [0, '#ffe0ec']]) { c.save(); c.rotate(r); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-3.4, -5, 0, -10); c.quadraticCurveTo(3.4, -5, 0, 0); fi(c, col, 0.8); c.restore(); }
    c.beginPath(); c.arc(0, -1, 1.8, 0, 7); fi(c, '#ffd86b', 0.6); c.restore();
    for (let k = 0; k < 5; k++) { const aa = t * 1.6 + k * 1.257, rx = Math.cos(aa) * 19, ry = -20 + Math.sin(aa) * 7; c.fillStyle = 'rgba(170,235,255,.9)'; c.beginPath(); c.moveTo(rx, ry - 2.6); c.quadraticCurveTo(rx + 2, ry, rx, ry + 1.6); c.quadraticCurveTo(rx - 2, ry, rx, ry - 2.6); c.fill(); }
  } else if (u.id === 'tortoise') { // Fortress Tortoise: a walking fort, helmet over the eye line
    c.translate(0, -Math.abs(Math.sin(t * 1.8 + x)) * 0.6);
    const skin = '#7f9a5a', skinD = '#5e7640', shell = '#8a6d3b', shellD = '#614a24', stone = '#e0c08a', stoneD = '#b8955c';
    c.beginPath(); c.moveTo(-17, -10); c.quadraticCurveTo(-23, -9, -24, -5); c.quadraticCurveTo(-20, -7, -16, -7); c.closePath(); fi(c, skinD);
    for (const lx of [-13, -5, 5, 12]) { c.beginPath(); rrp(c, lx - 3.4, -12, 6.8, 12, 2.6); fi(c, lx === -5 || lx === 5 ? skinD : skin); c.beginPath(); c.ellipse(lx, -0.8, 4.2, 1.8, 0, 0, 7); fi(c, '#4a5e30', 0.7); c.beginPath(); rrp(c, lx - 3.6, -9, 7.2, 2.4, 1); fi(c, '#c9a040', 0.6); }
    // head with bronze helmet plate
    c.save(); c.translate(19, -12); c.rotate(-0.1 + pul * 0.12);
    c.beginPath(); c.moveTo(-6, -2); c.quadraticCurveTo(-3, -6, 2, -6); c.quadraticCurveTo(8, -6, 8.4, -1); c.quadraticCurveTo(8, 4, 2, 4); c.quadraticCurveTo(-4, 4, -6, 2); c.closePath(); fi(c, skin);
    c.beginPath(); c.moveTo(-3, -4); c.quadraticCurveTo(2, -8.4, 8.6, -2.4); c.lineTo(8.4, 0); c.quadraticCurveTo(3, -2.4, -2.6, -1); c.closePath(); fi(c, '#c9a040'); c.beginPath(); c.arc(3, -4.6, 1.1, 0, 7); fi(c, '#5fe0d0', 0.5);
    c.strokeStyle = '#3a4a20'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(3.6, 2.2); c.quadraticCurveTo(6, 1.4, 8.2, 1.6); c.stroke(); c.restore();
    // shell
    cel(c, () => { c.beginPath(); c.moveTo(-19, -10); c.quadraticCurveTo(-18, -30, 0, -31); c.quadraticCurveTo(17, -30, 18, -10); c.closePath(); }, shell, shellD, [-19, -31, 37, 21]);
    c.strokeStyle = 'rgba(40,25,10,.5)'; c.lineWidth = 0.9; for (const [hx, hy] of [[-10, -17], [0, -15], [10, -17], [-5, -25], [5, -25]]) { c.beginPath(); for (let k = 0; k < 6; k++) { const aa = k * 1.047; c.lineTo(hx + Math.cos(aa) * 4.4, hy + Math.sin(aa) * 3.6); } c.closePath(); c.stroke(); }
    c.beginPath(); rrp(c, -20, -12, 39, 3.4, 1.6); fi(c, '#c9a040'); rivets(c, [[-15, -10.3], [-7, -10.3], [1, -10.3], [9, -10.3], [16, -10.3]], '#fff3c4');
    // the fort on its back
    c.beginPath(); rrp(c, -9, -50, 16, 22, 1.5); fi(c, stone); c.save(); c.beginPath(); rrp(c, -9, -50, 16, 22, 1.5); c.clip(); c.fillStyle = stoneD; c.fillRect(2, -50, 5, 22); c.strokeStyle = 'rgba(120,80,40,.4)'; c.lineWidth = 0.6; for (let r = 0; r < 5; r++) { c.beginPath(); c.moveTo(-9, -46 + r * 4.4); c.lineTo(7, -46 + r * 4.4); c.stroke(); } c.restore();
    for (let k = 0; k < 4; k++) { c.beginPath(); rrp(c, -9.4 + k * 4.4, -53.6, 3, 4, 0.6); fi(c, stone, 0.8); }
    c.beginPath(); c.moveTo(-4.4, -28); c.lineTo(-4.4, -33); c.arc(-1.4, -33, 3, Math.PI, 0); c.lineTo(1.6, -28); c.closePath(); fi(c, '#4a3220', 0.8);
    c.strokeStyle = '#5a3a24'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-7, -53.6); c.lineTo(-7, -66); c.stroke(); c.beginPath(); c.moveTo(-7, -66); c.quadraticCurveTo(-1, -64 + Math.sin(t * 5) * 1.5, 4, -65.4); c.lineTo(4, -60.6); c.quadraticCurveTo(-1, -59.4 + Math.sin(t * 5 + 1) * 1.5, -7, -61); c.closePath(); fi(c, '#0f8a7a', 0.8); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(-1.6, -63, 1.2, 0, 7); c.fill();
    c.save(); c.translate(4, -42); c.rotate(aimOf(ang) * 0.6); c.translate(-pul * 2.5, 0); c.beginPath(); rrp(c, 0, -2.4, 11, 4.8, 2); fi(c, '#3a3f4a'); c.beginPath(); rrp(c, 9, -3, 3, 6, 1); fi(c, '#c9a040', 0.8); if (pul > 0.2) glowDot(c, 14, 0, 7, '255,200,120', pul); c.restore();
    c.beginPath(); c.arc(-2.8, -42, 2.6, 0, 7); fi(c, '#4a3220', 0.7);
  } else { // Iron Colossus: steam mech, grille face, no eyes
    c.translate(0, -Math.abs(Math.sin(t * 2.4 + x)) * 0.8);
    const iron = '#5d6675', ironD = '#3c434f', brass = '#c9a040', copper = '#b8693a';
    for (let k = 0; k < 3; k++) { const q = (t * 0.8 + k / 3) % 1; c.fillStyle = 'rgba(220,220,225,' + (0.5 * (1 - q)) + ')'; c.beginPath(); c.arc(-10 - q * 4, -52 - q * 14, 2.5 + q * 4, 0, 7); c.fill(); }
    for (const sx of [-10, -5]) { c.beginPath(); rrp(c, sx - 1.8, -50, 3.6, 16, 1); fi(c, copper, 0.9); c.fillStyle = '#7a4424'; c.fillRect(sx - 2.2, -50, 4.4, 1.6); }
    for (const lx of [-6, 6]) { c.beginPath(); rrp(c, lx - 4.2, -14, 8.4, 12, 2); fi(c, lx < 0 ? ironD : iron); c.beginPath(); rrp(c, lx - 5.4, -4, 10.8, 4, 1.6); fi(c, '#2e333c', 0.9); c.beginPath(); c.arc(lx, -9, 1.6, 0, 7); fi(c, brass, 0.6); }
    // back arm
    c.beginPath(); c.arc(-15, -30, 5, 0, 7); fi(c, ironD); c.beginPath(); rrp(c, -19, -28, 7, 12, 2.5); fi(c, ironD); c.beginPath(); rrp(c, -20.5, -17.5, 10, 8.5, 3); fi(c, '#4a515e');
    cel(c, () => { c.beginPath(); c.moveTo(-14, -40); c.quadraticCurveTo(0, -45, 14, -40); c.lineTo(15, -20); c.quadraticCurveTo(0, -11, -15, -20); c.closePath(); }, iron, ironD, [-15, -45, 30, 34]);
    c.strokeStyle = brass; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-14, -40); c.quadraticCurveTo(0, -45, 14, -40); c.stroke(); c.beginPath(); c.moveTo(15, -20); c.quadraticCurveTo(0, -11, -15, -20); c.stroke();
    rivets(c, [[-12, -38], [-6, -40.5], [0, -41.4], [6, -40.5], [12, -38], [-12, -22], [12, -22]]);
    const fire = 0.6 + 0.4 * Math.sin(t * 7) + pul * 0.5;
    c.beginPath(); rrp(c, -6.5, -34, 13, 11, 3); fi(c, '#2a1d18', 0.9); glowDot(c, 0, -28.5, 10, '255,150,50', Math.min(1, fire * 0.7));
    c.fillStyle = 'rgba(255,' + (150 + fire * 60) + ',60,.95)'; c.beginPath(); rrp(c, -5, -32.5, 10, 8, 2); c.fill(); c.strokeStyle = '#2a1d18'; c.lineWidth = 1; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 2, -33); c.lineTo(i * 2, -24); c.stroke(); }
    for (const s2 of [-1, 1]) { c.beginPath(); c.moveTo(s2 * 12, -43); c.lineTo(s2 * 21, -41); c.lineTo(s2 * 20, -34); c.lineTo(s2 * 13, -35); c.closePath(); fi(c, brass); }
    // head: dome helmet with a grille faceplate (no eyes)
    c.save(); c.translate(1, -46);
    cel(c, () => { c.beginPath(); c.moveTo(-8, 2); c.lineTo(-8.5, -6); c.quadraticCurveTo(0, -14, 8.5, -6); c.lineTo(8, 2); c.closePath(); }, iron, ironD, [-8.5, -14, 17, 16]);
    c.beginPath(); rrp(c, -6, -6, 12, 7, 2); fi(c, '#2a2f38', 0.8); c.strokeStyle = brass; c.lineWidth = 1; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 2.2, -5.6); c.lineTo(i * 2.2, 0.6); c.stroke(); }
    c.beginPath(); rrp(c, -1.2, -15, 2.4, 6, 1); fi(c, brass, 0.7); c.restore();
    // front arm with a huge piston fist
    c.save(); c.translate(15, -32); c.rotate(-0.2 - pul * 1.1 + aimOf(ang) * 0.3);
    c.beginPath(); c.arc(0, 0, 5.4, 0, 7); fi(c, brass); c.beginPath(); rrp(c, -3, 2, 6, 11, 2); fi(c, iron);
    c.strokeStyle = '#cfd6dc'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(2.6, 3); c.lineTo(2.6, 12); c.stroke();
    c.beginPath(); rrp(c, -6, 12, 12, 11, 4); fi(c, '#4a515e'); c.beginPath(); rrp(c, -6, 12, 12, 3.4, 1.6); fi(c, brass, 0.8); rivets(c, [[-3.5, 19], [0, 20], [3.5, 19]]);
    if (pul > 0.3) glowDot(c, 0, 18, 12, '255,200,120', pul * 0.6);
    c.restore();
  }
  c.restore();
}

// ---------- living ink (original creature: glossy liquid body, gold core, no face) ----------
function drawInk(c, u, x, y, s, st) {
  const t = st.t || 0, a = st.a || 0, pul = a > 0 ? Math.sin(a * Math.PI) : 0;
  const stg = u.id === 'inkling' ? 0 : u.grow;
  c.save(); const ang = pose(c, x, y, s, st, 14);
  if (stg >= 2) { Shared.OUT = false; mythAura(c, u, t); }
  const top = ['#5a7ad8', '#4f6fd0', '#465fc4', '#3d55b8'][stg], bot = ['#1d2560', '#1a2058', '#161b4c', '#121640'][stg];
  const H = [24, 26, 36, 46][stg], W = [11, 12, 15, 19][stg];
  const wob = Math.sin(t * 3) * (stg ? 1 : 1.5);
  c.fillStyle = 'rgba(20,24,70,.35)'; c.beginPath(); c.ellipse(0, 0, W * 1.2, 3.2, 0, 0, 7); c.fill();
  for (let k = 0; k < 3 + stg; k++) { const px = -W + (k + 0.5) * (2 * W / (3 + stg)), q = (t * 0.7 + k * 0.37) % 1; c.fillStyle = 'rgba(70,95,200,' + (0.7 * (1 - q)) + ')'; c.beginPath(); c.ellipse(px + Math.sin(k) * 2, -q * 4, 2.2 * (1 - q * 0.5), 1.2, 0, 0, 7); c.fill(); }
  const body = () => { c.beginPath();
    if (stg <= 1) { c.moveTo(-W, 0); c.bezierCurveTo(-W - 2, -H * 0.55, -W * 0.5, -H + wob, 0, -H + wob); c.bezierCurveTo(W * 0.5, -H + wob, W + 2, -H * 0.55, W, 0); c.quadraticCurveTo(0, 3, -W, 0); }
    else { c.moveTo(-W * 0.8, 0); c.lineTo(-W * 0.9, -H * 0.45); c.quadraticCurveTo(-W * 1.25, -H * 0.72, -W * 0.85, -H * 0.82); c.quadraticCurveTo(-W * 0.4, -H * 0.86, -W * 0.36, -H * 0.9 + wob); c.bezierCurveTo(-W * 0.4, -H * 1.04 + wob, W * 0.4, -H * 1.04 + wob, W * 0.36, -H * 0.9 + wob); c.quadraticCurveTo(W * 0.4, -H * 0.86, W * 0.85, -H * 0.82); c.quadraticCurveTo(W * 1.25, -H * 0.72, W * 0.9, -H * 0.45); c.lineTo(W * 0.8, 0); c.quadraticCurveTo(0, 3, -W * 0.8, 0); }
    c.closePath(); };
  // back tendril arm
  if (stg >= 2) { c.strokeStyle = bot; c.lineWidth = W * 0.42; c.lineCap = 'round'; c.beginPath(); c.moveTo(-W * 0.85, -H * 0.7); c.quadraticCurveTo(-W * 1.6, -H * 0.45 + wob, -W * 1.3, -H * 0.18); c.stroke(); }
  const g = c.createLinearGradient(0, -H, 0, 2); g.addColorStop(0, top); g.addColorStop(1, bot);
  body(); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(15,18,55,.7)'; c.lineWidth = 0.9; c.stroke();
  c.save(); body(); c.clip(); c.strokeStyle = 'rgba(150,180,255,.35)'; c.lineWidth = 1.2; for (let k = 0; k < 4; k++) { const yy = -H + 4 + k * H / 4 + ((t * 6) % (H / 4)); c.beginPath(); c.moveTo(-W * 1.3, yy); c.quadraticCurveTo(0, yy - 3, W * 1.3, yy); c.stroke(); } c.restore();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-W * 0.4, -H * 0.72, W * 0.16, H * 0.14, -0.4, 0, 7); c.fill(); c.beginPath(); c.arc(-W * 0.12, -H * 0.88, W * 0.06, 0, 7); c.fill();
  // gold core in the chest
  const cy0 = -H * 0.45; glowDot(c, 0, cy0, W * (0.7 + pul * 0.3), '255,205,90', 0.85); c.beginPath(); c.moveTo(0, cy0 - W * 0.3); c.lineTo(W * 0.22, cy0); c.lineTo(0, cy0 + W * 0.3); c.lineTo(-W * 0.22, cy0); c.closePath(); fi(c, '#ffd86b', 0.6);
  // front tendril arm reaches toward the target
  if (stg >= 1) { c.save(); c.translate(W * 0.85, -H * 0.62); c.rotate(-0.2 - pul * 0.9 + aimOf(ang) * 0.3); c.strokeStyle = top; c.lineWidth = W * 0.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(W * 0.6, H * 0.2, W * 0.3 + pul * W * 0.8, H * 0.45); c.stroke(); c.fillStyle = bot; c.beginPath(); c.arc(W * 0.3 + pul * W * 0.8, H * 0.45, W * 0.3, 0, 7); c.fill(); c.restore(); }
  if (stg === 3 && !st.lbBase) for (let k = 0; k < 4; k++) { const aa = t * 1.3 + k * 1.57; c.fillStyle = 'rgba(90,120,230,.85)'; c.beginPath(); c.arc(Math.cos(aa) * W * 1.5, -H * 0.5 + Math.sin(aa) * H * 0.2, 2, 0, 7); c.fill(); }
  c.restore();
}

// ---------- projectiles ----------
function proj2(c, p, ang, t, k, f) {
  switch (p) {
    case 'flysword': { c.rotate(ang + k * 12); const col = (f && f.col) || '#dfe5ea'; glowDot(c, 0, 0, 9, '255,255,255', 0.35); c.beginPath(); c.moveTo(-6, -1.6); c.lineTo(9, -1.2); c.lineTo(12, 0); c.lineTo(9, 1.2); c.lineTo(-6, 1.6); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(20,12,24,.7)'; c.lineWidth = 0.7; c.stroke(); c.fillStyle = '#f2c14e'; c.fillRect(-7, -3.2, 1.8, 6.4); c.fillStyle = '#3a2a20'; c.fillRect(-11, -1, 4, 2); break; }
    case 'wave': c.rotate(ang); c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(120,230,255,' + (0.95 - i * 0.28) + ')'; c.lineWidth = 1.6; c.beginPath(); c.arc(-i * 3.4, 0, 3 + i * 1.6, -0.9, 0.9); c.stroke(); } break;
    case 'sonic': c.rotate(ang); c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.strokeStyle = i === 0 ? 'rgba(240,255,240,.95)' : 'rgba(110,230,130,' + (0.8 - i * 0.22) + ')'; c.lineWidth = 2.2 - i * 0.4; c.beginPath(); c.arc(-i * 4, 0, 4 + i * 2.4, -1, 1); c.stroke(); } break;
    case 'static': { c.rotate(ang); c.strokeStyle = 'rgba(220,240,255,.95)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-14, 0); for (let i = 1; i <= 7; i++) c.lineTo(-14 + i * 2.6, (i % 2 ? -1 : 1) * (1.5 + ((i * 7 + Math.floor(t * 30)) % 3) * 0.6)); c.stroke();
      for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.9)' : 'rgba(90,110,130,.9)'; c.fillRect(-4 + ((i * 5 + Math.floor(t * 40)) % 7) - 3, ((i * 3) % 5) - 2.5, 1.6, 1.6); } break; }
    case 'glitch': { c.rotate(ang); const j = Math.floor(t * 30) % 3; c.fillStyle = 'rgba(255,60,200,.75)'; c.fillRect(-5 + j, -3, 6, 6); c.fillStyle = 'rgba(60,230,255,.75)'; c.fillRect(-3 - j, -2, 6, 6); c.fillStyle = '#fff'; c.fillRect(-2, -1.5, 3.5, 3.5);
      c.fillStyle = 'rgba(200,140,255,.6)'; for (let i = 1; i <= 3; i++) c.fillRect(-6 - i * 4, -1 + (i % 2) * 2 - 1, 2.4, 2.4); break; }
    case 'signal': { c.rotate(ang); const g = c.createLinearGradient(-22, 0, 2, 0); g.addColorStop(0, 'rgba(120,230,255,0)'); g.addColorStop(1, 'rgba(200,250,255,1)'); c.strokeStyle = g; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-22, 0); c.lineTo(0, 0); c.stroke(); glowDot(c, 0, 0, 6, '120,230,255', 0.8); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 1.8, 0, 7); c.fill(); break; }
    case 'water': { c.rotate(ang); c.fillStyle = 'rgba(120,200,255,.45)'; c.beginPath(); c.ellipse(-6, 0, 7, 2.4, 0, 0, 7); c.fill(); c.fillStyle = '#7fd0ff'; c.beginPath(); c.moveTo(5, 0); c.quadraticCurveTo(0, -3.6, -2.6, 0); c.quadraticCurveTo(0, 3.6, 5, 0); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(1, -0.8, 0.9, 0, 7); c.fill(); break; }
    default: c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 2.5, 0, 7); c.fill();
  }
}
// ---------- extra effects ----------
function fx2(c, f, t, k) {
  switch (f.k) {
    case 'inkgrow': { c.translate(f.x, f.y); const fade = 1 - k; c.globalAlpha = fade; for (let i = 0; i < 3; i++) { const q = Math.min(1, k * 1.5 - i * 0.12); if (q <= 0) continue; c.strokeStyle = i ? 'rgba(90,120,230,.8)' : 'rgba(255,216,107,.95)'; c.lineWidth = 4 - i; c.beginPath(); c.arc(0, 0, 10 + q * 40, 0, 7); c.stroke(); }
      for (let i = 0; i < 10; i++) { const aa = i * 0.628, d = 8 + k * 34; c.fillStyle = 'rgba(70,95,200,.9)'; c.beginPath(); c.arc(Math.cos(aa) * d, Math.sin(aa) * d * 0.7 - k * 10, 3 * (1 - k), 0, 7); c.fill(); }
      c.font = '900 13px Rubik,sans-serif'; c.textAlign = 'center'; pillText(c, ['', '', 'MEDIUM!', 'LARGE!'][f.s] || 'GROW!', 0, -42 - k * 8, '#7f9bff', 12, null, true); break; }
    case 'inkspawn': { const q = Math.min(1, k * 1.6), x = f.x1 + (f.x2 - f.x1) * q, y = f.y1 + (f.y2 - f.y1) * q - Math.sin(q * Math.PI) * 30, kr = f.u === 'ink3_x'; c.globalAlpha = 1 - Math.max(0, (k - 0.7) / 0.3);
      c.strokeStyle = kr ? 'rgba(74,212,245,.82)' : 'rgba(90,120,230,.7)'; c.lineWidth = kr ? 3.5 : 3; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(f.x1, f.y1); c.quadraticCurveTo((f.x1 + f.x2) / 2, Math.min(f.y1, f.y2) - 40, x, y); c.stroke(); c.setLineDash([]);
      glowDot(c, x, y, kr ? 15 : 12, kr ? '82,218,248' : '120,150,255', 0.9); c.fillStyle = kr ? '#18264e' : '#3d55b8'; c.beginPath(); c.arc(x, y, kr ? 6.5 : 5, 0, 7); c.fill();
      if (kr) { c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(x, y - 3.6); c.lineTo(x + 2.5, y); c.lineTo(x, y + 3.6); c.lineTo(x - 2.5, y); c.closePath(); c.fill(); } break; }
    case 'swordraw': { c.translate(f.x, f.y - 20); const fade = 1 - Math.max(0, (k - 0.6) / 0.4); c.globalAlpha = fade; const rgb = [[167, 176, 184], [43, 143, 214], [162, 89, 230], [242, 183, 5]][f.tier].join(',');
      for (let i = 0; i < 12; i++) { const aa = i * 0.5236 + k * 2; c.strokeStyle = 'rgba(' + rgb + ',.85)'; c.lineWidth = 2 + f.tier * 0.6; c.beginPath(); c.moveTo(Math.cos(aa) * 8, Math.sin(aa) * 8); c.lineTo(Math.cos(aa) * (14 + k * 30 + f.tier * 6), Math.sin(aa) * (14 + k * 30 + f.tier * 6)); c.stroke(); }
      glowDot(c, 0, 0, 22 + f.tier * 6, rgb, 0.8); c.save(); c.rotate(-Math.PI / 2 + Math.sin(k * 6) * 0.1); c.translate(0, -8 * (1 - k)); c.beginPath(); c.moveTo(-2, 10); c.lineTo(-1.6, -14); c.lineTo(0, -18); c.lineTo(1.6, -14); c.lineTo(2, 10); c.closePath(); c.fillStyle = f.col; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 0.8; c.stroke(); c.fillStyle = '#f2c14e'; c.fillRect(-5, 9, 10, 2.4); c.restore(); break; }
    case 'ult_virus': { const n = f.pts.length - 1, upto = Math.min(n, Math.floor(k * 1.6 * n) + 1), fade = 1 - Math.max(0, (k - 0.6) / 0.4); c.globalAlpha = fade;
      c.lineCap = 'round'; for (let i = 0; i < upto; i++) { const [x1, y1] = f.pts[i], [x2, y2] = f.pts[i + 1]; c.strokeStyle = 'rgba(255,90,210,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x1, y1); for (let j = 1; j < 6; j++) c.lineTo(x1 + (x2 - x1) * j / 6 + ((j * 7 + i) % 3 - 1) * 4, y1 + (y2 - y1) * j / 6 + ((j * 5 + i) % 3 - 1) * 4); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = 'rgba(120,240,255,.9)'; c.lineWidth = 1; c.stroke();
        c.fillStyle = 'rgba(255,90,210,.8)'; c.fillRect(x2 - 6, y2 - 8, 5, 5); c.fillStyle = 'rgba(120,240,255,.8)'; c.fillRect(x2 + 1, y2 - 4, 5, 5); } break; }
    case 'ult_chop': { const n = f.pts.length - 1, fade = 1 - Math.max(0, (k - 0.7) / 0.3); c.globalAlpha = fade;
      for (let i = 1; i <= n; i++) { const q = Math.min(1, Math.max(0, k * 2.2 - (i - 1) * 0.12)); if (q <= 0) continue; const [x, y] = f.pts[i]; c.save(); c.translate(x, y - 4); c.rotate(-0.7 + (i % 2) * 1.4);
        c.strokeStyle = 'rgba(255,255,255,' + (1 - q * 0.5) + ')'; c.lineWidth = 3.4 * (1 - q * 0.5); c.beginPath(); c.moveTo(-16 * q, 0); c.lineTo(16 * q, 0); c.stroke(); c.strokeStyle = 'rgba(242,193,78,.85)'; c.lineWidth = 1.2; c.stroke(); c.restore();
        for (let j = 0; j < 3; j++) { const aa = i * 2 + j * 2.1; c.fillStyle = ['#e8402f', '#7cc576', '#f2b705'][j]; c.fillRect(x + Math.cos(aa) * q * 14 - 1.5, y - 6 + Math.sin(aa) * q * 8 - q * 6, 3, 3); } } break; }
    case 'sonicring': c.translate(f.x, f.y); for (let i = 0; i < 3; i++) { const q = Math.min(1, k * 1.4 - i * 0.15); if (q <= 0) continue; c.globalAlpha = (1 - q) * 0.9; c.strokeStyle = i % 2 ? '#7be38a' : '#eaffea'; c.lineWidth = 3 - i * 0.6; c.beginPath(); c.arc(0, 0, f.r * q, 0, 7); c.stroke(); } break;
    case 'ult_screen': { const q = Math.min(1, k * 3), fade = 1 - Math.max(0, (k - 0.6) / 0.4); c.globalAlpha = fade;
      c.fillStyle = 'rgba(40,90,220,' + 0.22 * q + ')'; c.beginPath(); c.arc(f.x, f.y, f.r * q, 0, 7); c.fill();
      for (const [x, y] of f.pts) { const j = (Math.floor(t * 20) + x) % 3; c.fillStyle = 'rgba(40,110,255,.75)'; c.fillRect(x - 9 + j, y - 9, 18, 16); c.fillStyle = '#fff'; c.font = '800 7px Rubik,sans-serif'; c.textAlign = 'center'; c.fillText(':(', x, y + 1); c.strokeStyle = '#bfe0ff'; c.lineWidth = 1; c.strokeRect(x - 9 + j, y - 9, 18, 16); }
      for (let i = 0; i < 14; i++) { const px = f.x + Math.cos(i * 2.4) * f.r * 0.8 * ((i * 37) % 10) / 10, py = f.y + Math.sin(i * 2.4) * f.r * 0.6 * ((i * 53) % 10) / 10; c.fillStyle = i % 2 ? 'rgba(120,180,255,.8)' : 'rgba(255,255,255,.7)'; c.fillRect(px, py - k * 20, 4, 4); } break; }
    case 'ult_orbit': { const q = Math.min(1, k * 4), fade = 1 - k, aeg = f.u === 'sat_x'; c.globalAlpha = fade; const w = (aeg ? 15 : 12) * (1 - k * 0.5);
      const g = c.createLinearGradient(f.x - w, 0, f.x + w, 0); g.addColorStop(0, aeg ? 'rgba(130,95,255,0)' : 'rgba(120,230,255,0)'); g.addColorStop(0.5, aeg ? 'rgba(190,250,255,.98)' : 'rgba(210,250,255,.95)'); g.addColorStop(1, aeg ? 'rgba(130,95,255,0)' : 'rgba(120,230,255,0)'); c.fillStyle = g; c.fillRect(f.x - w, -20, w * 2, (f.y + 20) * q);
      c.fillStyle = '#fff'; c.fillRect(f.x - w * 0.22, -20, w * 0.44, (f.y + 20) * q);
      if (q >= 1) {
        c.strokeStyle = aeg ? 'rgba(110,240,255,.95)' : 'rgba(160,240,255,.9)'; c.lineWidth = 3;
        if (aeg) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = k * 2 + i * 1.0472, rx = 14 + k * 34, ry = (14 + k * 34) * 0.42; i ? c.lineTo(f.x + Math.cos(a) * rx, f.y + Math.sin(a) * ry) : c.moveTo(f.x + Math.cos(a) * rx, f.y + Math.sin(a) * ry); } c.closePath(); c.stroke(); }
        else { c.beginPath(); c.ellipse(f.x, f.y, 10 + k * 30, 4 + k * 10, 0, 0, 7); c.stroke(); }
      } break; }
    case 'ult_flood': { const fade = 1 - Math.max(0, (k - 0.5) / 0.5); c.globalAlpha = fade;
      for (let i = 0; i < 3; i++) { const q = Math.min(1, k * 1.6 - i * 0.18); if (q <= 0) continue; c.strokeStyle = i ? 'rgba(120,210,255,.8)' : 'rgba(230,250,255,.95)'; c.lineWidth = 5 - i * 1.4; c.beginPath(); c.arc(f.x, f.y, f.r * q, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(60,160,230,.18)'; c.beginPath(); c.arc(f.x, f.y, f.r * Math.min(1, k * 1.6), 0, 7); c.fill();
      for (const [x, y] of f.pts) for (let j = 0; j < 4; j++) { const aa = j * 1.57 + 0.6, d = 4 + k * 14; c.fillStyle = 'rgba(170,230,255,.9)'; c.beginPath(); c.arc(x + Math.cos(aa) * d, y - 4 + Math.sin(aa) * d * 0.5 - Math.sin(k * Math.PI) * 8, 1.8, 0, 7); c.fill(); } break; }
    case 'ult_stomp': { c.translate(f.x, f.y + 18); const fade = 1 - k; c.globalAlpha = fade;
      c.strokeStyle = '#5a4030'; c.lineWidth = 2; for (let i = 0; i < 10; i++) { const aa = i * 0.628; c.beginPath(); c.moveTo(Math.cos(aa) * 10, Math.sin(aa) * 4); c.lineTo(Math.cos(aa) * (20 + k * 40), Math.sin(aa) * (8 + k * 16)); c.stroke(); }
      for (let i = 0; i < 3; i++) { const q = Math.min(1, k * 1.5 - i * 0.12); if (q <= 0) continue; c.strokeStyle = i ? 'rgba(255,200,120,.8)' : 'rgba(255,240,200,.95)'; c.lineWidth = 4 - i; c.beginPath(); c.ellipse(0, 0, f.r * q, f.r * q * 0.45, 0, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(200,170,130,.5)'; for (let i = 0; i < 12; i++) { const aa = i * 0.52; c.beginPath(); c.arc(Math.cos(aa) * (14 + k * 50), Math.sin(aa) * (5 + k * 18) - k * 10, 4 + k * 5, 0, 7); c.fill(); } break; }
  }
}
// ==ART2 END==

export { drawBeast2, drawInk, drawMyth2, drawTech, fx2, proj2 };
