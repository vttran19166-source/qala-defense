import { TIERS, UIDX, UNITS } from '../../core/game';
import { shade } from './art.js';

// ==ICONS== one unique skill icon per defender: special (rarity badge), passive (green), ultimate (purple-gold)
const ICON_CACHE = {};
function icPath(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
function icFill(c, col, line) { c.fillStyle = col; c.fill(); c.lineWidth = line || 2; c.strokeStyle = 'rgba(20,12,24,.75)'; c.lineJoin = 'round'; c.stroke(); }
function icCirc(c, x, y, r, col, line) { c.beginPath(); c.arc(x, y, r, 0, 7); icFill(c, col, line); }
function icStar(c, x, y, r, n, col, inner) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * (inner || 0.45) : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); icFill(c, col, 1.6); }
const MOTIF = {
  sword(c) { c.rotate(-0.8); icPath(c, [[-3, 4], [-2, -18], [0, -22], [2, -18], [3, 4]]); icFill(c, '#e9eef2'); c.beginPath(); c.rect(-7, 4, 14, 3); icFill(c, '#c9a040'); c.beginPath(); c.rect(-2, 7, 4, 10); icFill(c, '#6b4423'); },
  stone(c) { icCirc(c, -6, 4, 8, '#9a958e'); icCirc(c, 7, 7, 6, '#857f78'); icCirc(c, 3, -9, 6.5, '#b3ada5'); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(-8, 2, 3, 3.5, 4.8); c.stroke(); },
  caravan(c) { c.beginPath(); c.ellipse(-2, 4, 13, 12, 0, 0, 7); icFill(c, '#8a5a2b'); c.beginPath(); c.ellipse(-2, -8, 7, 2.6, 0, 0, 7); icFill(c, '#6b4423', 1.4); c.strokeStyle = '#f2c14e'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-9, -6); c.lineTo(5, -6); c.stroke(); icCirc(c, 12, -10, 6, '#f2c14e', 1.6); icCirc(c, 6, -15, 5, '#ffd75e', 1.6); icCirc(c, 13, 6, 5, '#f2c14e', 1.6); },
  fox(c) { icPath(c, [[-16, -2], [-12, -20], [-4, -9], [4, -9], [12, -20], [16, -2], [0, 14]]); icFill(c, '#f08a24'); icPath(c, [[-8, 2], [0, 14], [8, 2], [0, 5]]); icFill(c, '#fff2dc', 1.4); icCirc(c, 0, 12, 2.6, '#2a1d16', 1); },
  radio(c) { c.save(); c.translate(7, -6); c.rotate(0.5); c.beginPath(); c.rect(-1.5, -18, 3, 18); icFill(c, '#cfd6dc', 1.4); c.restore(); c.beginPath(); c.roundRect(-16, -8, 32, 22, 5); icFill(c, '#9a6a3c'); icCirc(c, -6, 3, 6.5, '#3a2c22', 1.6); c.beginPath(); c.rect(3, -3, 9, 5); icFill(c, '#ffe9a6', 1.4); icCirc(c, 8, 8, 2.4, '#5a4232', 1.2); },
  golem(c) { icPath(c, [[-14, 10], [-16, -4], [-9, -14], [4, -16], [14, -8], [15, 6], [6, 14], [-6, 15]]); icFill(c, '#9aa0a8'); c.strokeStyle = 'rgba(40,40,50,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -8); c.lineTo(-1, 0); c.lineTo(-5, 8); c.moveTo(5, -10); c.lineTo(8, 2); c.stroke(); icCirc(c, -6, -13, 3, '#6fae4f', 1.2); icCirc(c, 1, -15, 2.6, '#6fae4f', 1.2); },
  twin(c) { for (const s of [-1, 1]) { c.save(); c.rotate(s * 0.75); icPath(c, [[-2.4, 10], [-1.6, -18], [0, -21], [1.6, -18], [2.4, 10]]); icFill(c, '#e9eef2', 1.6); c.beginPath(); c.rect(-5, 9, 10, 2.6); icFill(c, '#2fb5a5', 1.2); c.restore(); } },
  xbow(c) { c.beginPath(); c.rect(-3, -6, 6, 24); icFill(c, '#6b4423'); c.beginPath(); c.moveTo(-18, 2); c.quadraticCurveTo(0, -14, 18, 2); c.lineWidth = 5; c.strokeStyle = 'rgba(20,12,24,.75)'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#4a4f5a'; c.stroke(); icPath(c, [[0, -22], [-4, -14], [-1.2, -14], [-1.2, 8], [1.2, 8], [1.2, -14], [4, -14]]); icFill(c, '#e9eef2', 1.4); },
  camel(c) { icPath(c, [[-17, 12], [-16, 0], [-10, -6], [-5, -12], [0, -6], [4, -6], [8, -16], [13, -18], [17, -14], [14, -10], [11, -9], [9, 0], [8, 12]]); icFill(c, '#d2a468'); c.beginPath(); c.rect(-9, -3, 12, 6); icFill(c, '#1f5f9e', 1.4); icPath(c, [[10, -17], [16, -15], [13, -12]]); icFill(c, '#2b8fd6', 1); },
  speaker(c) { c.beginPath(); c.roundRect(-13, -18, 20, 36, 4); icFill(c, '#34303c'); icCirc(c, -3, 5, 7.5, '#5a5662', 1.6); icCirc(c, -3, 5, 2.8, '#9a96a2', 1); icCirc(c, -3, -10, 3.2, '#5a5662', 1.2); c.strokeStyle = '#7be38a'; c.lineCap = 'round'; c.lineWidth = 3; for (const r of [13, 19]) { c.beginPath(); c.arc(-3, 5, r, -0.6, 0.6); c.stroke(); } },
  lava(c) { icPath(c, [[-18, 14], [-6, -10], [-2, -4], [3, -14], [18, 14]]); icFill(c, '#4a3a36'); icPath(c, [[-3, -6], [3, -14], [6, -4], [2, 4], [-2, 2]]); icFill(c, '#ff8a1f', 1.4); icCirc(c, 6, -18, 3, '#ffb347', 1.2); icCirc(c, -1, -20, 2.2, '#ffd166', 1); },
  master(c) { c.rotate(-0.85); c.beginPath(); c.moveTo(-2.2, 6); c.quadraticCurveTo(-3.2, -10, 0.6, -24); c.quadraticCurveTo(2.6, -10, 2.2, 6); c.closePath(); icFill(c, '#e9eef2', 1.6); c.beginPath(); c.ellipse(0, 7, 6, 2.2, 0, 0, 7); icFill(c, '#c9a040', 1.2); c.beginPath(); c.rect(-1.8, 8, 3.6, 12); icFill(c, '#c0392b', 1.4); },
  musket(c) { icPath(c, [[-5, 14], [-5, -8], [-3, -16], [0, -19], [3, -16], [5, -8], [5, 14]]); icFill(c, '#d9a63a'); c.beginPath(); c.rect(-5, 6, 10, 3); icFill(c, '#9a7428', 1.2); c.strokeStyle = '#fff3c4'; c.lineWidth = 2.4; c.lineCap = 'round'; for (const a of [-2.4, -1.6, -0.8]) { c.beginPath(); c.moveTo(Math.cos(a) * 9, -18 + Math.sin(a) * 9); c.lineTo(Math.cos(a) * 15, -18 + Math.sin(a) * 15); c.stroke(); } },
  lion(c) { icCirc(c, 0, 6, 9, '#e0a84a'); for (const [x, y] of [[-11, -6], [-4, -13], [4, -13], [11, -6]]) icCirc(c, x, y, 4.2, '#e0a84a', 1.6); c.fillStyle = '#fff'; for (const [x, y] of [[-11, -11], [-4, -18], [4, -18], [11, -11]]) { c.beginPath(); c.moveTo(x - 1.4, y + 1); c.lineTo(x, y - 4); c.lineTo(x + 1.4, y + 1); c.fill(); } },
  tv(c) { c.save(); c.translate(2, -14); c.rotate(0.55); c.beginPath(); c.rect(-1.2, -10, 2.4, 10); icFill(c, '#cfd6dc', 1.2); c.restore(); c.beginPath(); c.roundRect(-17, -13, 34, 26, 6); icFill(c, '#a8743f'); c.beginPath(); c.roundRect(-14, -10, 21, 20, 5); icFill(c, '#5a6470', 1.4); c.fillStyle = '#fff'; for (let i = 0; i < 18; i++) c.fillRect(-13 + (i * 7) % 19, -9 + (i * 11) % 18, 2, 1.6); icCirc(c, 11, -4, 2.2, '#5a4232', 1); icCirc(c, 11, 4, 2.2, '#5a4232', 1); },
  crystal(c) { icPath(c, [[-4, 16], [-10, -2], [-4, -18], [3, -4]]); icFill(c, '#9fe6ff'); icPath(c, [[0, 16], [3, -4], [10, -20], [15, 0], [8, 16]]); icFill(c, '#c8f4ff'); icPath(c, [[-14, 16], [-16, 4], [-10, -2], [-4, 16]]); icFill(c, '#6fcfee'); },
  lance(c) { c.beginPath(); c.arc(-4, 0, 15, 0.9, 5.4); c.arc(2, -1, 11, 5.2, 1.1, true); c.closePath(); icFill(c, '#f2c14e'); c.rotate(-0.8); c.beginPath(); c.rect(-1.6, -6, 3.2, 26); icFill(c, '#f2e6c0', 1.4); icPath(c, [[0, -22], [-4, -8], [4, -8]]); icFill(c, '#fff3c4', 1.4); },
  rifle(c) { c.lineWidth = 3.4; c.strokeStyle = 'rgba(20,12,24,.75)'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.stroke(); c.lineWidth = 2.2; c.strokeStyle = '#ff7a5a'; c.stroke(); for (const [a, b, d, e] of [[0, -20, 0, -7], [0, 7, 0, 20], [-20, 0, -7, 0], [7, 0, 20, 0]]) { c.lineWidth = 4; c.strokeStyle = 'rgba(20,12,24,.75)'; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); c.lineWidth = 2.2; c.strokeStyle = '#ffd0c4'; c.stroke(); } icCirc(c, 0, 0, 2.6, '#ff4a2a', 1); },
  dragon(c) { icPath(c, [[-16, 12], [-6, -2], [-14, -16], [0, -8], [6, -20], [8, -4], [18, -6], [8, 6], [10, 14]]); icFill(c, '#d6452a'); icPath(c, [[-6, -2], [0, -8], [8, -4], [8, 6], [-2, 6]]); icFill(c, '#ffb347', 1.4); },
  tiger(c) { c.lineCap = 'round'; for (const dx of [-9, 0, 9]) { c.lineWidth = 7; c.strokeStyle = 'rgba(20,12,24,.75)'; c.beginPath(); c.moveTo(dx - 6, -16); c.quadraticCurveTo(dx + 4, -2, dx + 2, 16); c.stroke(); c.lineWidth = 4.4; c.strokeStyle = '#f4f3f7'; c.stroke(); c.lineWidth = 1.4; c.strokeStyle = '#c33'; c.stroke(); } },
  pc(c) { c.beginPath(); c.roundRect(-18, -16, 36, 24, 3); icFill(c, '#3c3052'); c.beginPath(); c.rect(-15, -13, 30, 18); icFill(c, '#0d1220', 1); c.strokeStyle = '#4ff0c0'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 28; i++) { const y = -4 + Math.sin(i * 0.7) * 5 * Math.sin(i * 0.12 + 0.3); i ? c.lineTo(-14 + i, y) : c.moveTo(-14, y); } c.stroke(); c.beginPath(); c.rect(-6, 8, 12, 6); icFill(c, '#2e2440', 1.2); c.beginPath(); c.rect(-12, 14, 24, 4); icFill(c, '#a259e6', 1.2); },
  roc(c) { c.rotate(-0.5); c.beginPath(); c.moveTo(0, 20); c.quadraticCurveTo(-12, 0, -2, -22); c.quadraticCurveTo(12, -4, 0, 20); icFill(c, '#2fb5a5'); c.strokeStyle = '#b9fff0'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(-3, 0, -2, -18); c.stroke(); for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(-2, k * 7); c.lineTo(5, k * 7 - 5); c.stroke(); } },
  clock(c) { icCirc(c, 0, 0, 17, '#f2c14e'); icCirc(c, 0, 0, 13, '#fff8e6', 1.4); c.strokeStyle = '#3a2a20'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -9); c.moveTo(0, 0); c.lineTo(6, 3); c.stroke(); c.fillStyle = '#3a2a20'; for (let i = 0; i < 12; i++) { const a = i * 0.5236; c.fillRect(Math.cos(a) * 10.5 - 0.8, Math.sin(a) * 10.5 - 0.8, 1.6, 1.6); } },
  spirit(c) { c.beginPath(); c.moveTo(0, -20); c.bezierCurveTo(12, -6, 14, 6, 0, 16); c.bezierCurveTo(-14, 6, -12, -6, 0, -20); icFill(c, '#5ab4ee'); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-4, -2, 2.6, 6, -0.3, 0, 7); c.fill(); for (const r of [-0.8, 0, 0.8]) { c.save(); c.translate(0, -16); c.rotate(r); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-4, -6, 0, -11); c.quadraticCurveTo(4, -6, 0, 0); icFill(c, '#f7a8c8', 1.2); c.restore(); } },
  tortoise(c) { c.beginPath(); c.moveTo(-18, 12); c.quadraticCurveTo(-17, -6, 0, -7); c.quadraticCurveTo(17, -6, 18, 12); c.closePath(); icFill(c, '#8a6d3b'); c.beginPath(); c.rect(-6, -21, 12, 15); icFill(c, '#e0c08a', 1.6); for (let k = 0; k < 3; k++) { c.beginPath(); c.rect(-6 + k * 4.6, -25, 3, 4); icFill(c, '#e0c08a', 1.2); } c.beginPath(); c.arc(0, -10, 2.6, Math.PI, 0); c.lineTo(2.6, -6); c.lineTo(-2.6, -6); icFill(c, '#4a3220', 1); },
  blaze(c) { c.rotate(-0.8); c.beginPath(); c.moveTo(-3.4, 6); c.lineTo(-2.6, -16); c.lineTo(0, -22); c.lineTo(2.6, -16); c.lineTo(3.4, 6); c.closePath(); icFill(c, '#ffb347'); c.fillStyle = '#fff3c4'; c.fillRect(-0.8, -16, 1.6, 20); c.beginPath(); c.rect(-7, 5, 14, 3); icFill(c, '#2e1a1e', 1.2); c.beginPath(); c.rect(-2, 8, 4, 10); icFill(c, '#5a1e14', 1.2); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 4, -4); c.quadraticCurveTo(s * 11, -12, s * 6, -20); c.quadraticCurveTo(s * 7, -10, s * 3, -10); c.fillStyle = 'rgba(255,120,40,.85)'; c.fill(); } },
  astro(c) { icStar(c, 0, 0, 19, 4, '#ffe58a', 0.35); icStar(c, 12, -12, 6, 4, '#fff', 0.4); icStar(c, -12, 12, 4.5, 4, '#bfe3ff', 0.4); },
  colossus(c) { c.beginPath(); c.roundRect(-13, -12, 26, 22, 6); icFill(c, '#5d6675'); c.beginPath(); c.roundRect(-13, -12, 26, 6, 3); icFill(c, '#c9a040', 1.4); for (let k = -1; k <= 1; k++) icCirc(c, k * 7, 3, 2, '#c9a040', 1); c.beginPath(); c.rect(-4, 10, 8, 9); icFill(c, '#b8693a', 1.4); c.strokeStyle = '#ffd0a0'; c.lineWidth = 2.4; c.lineCap = 'round'; for (const a of [-2.6, -1.57, -0.5]) { c.beginPath(); c.moveTo(Math.cos(a) * 16, -2 + Math.sin(a) * 16); c.lineTo(Math.cos(a) * 21, -2 + Math.sin(a) * 21); c.stroke(); } },
  sundragon(c) { icStar(c, 0, 0, 20, 12, '#ffb347', 0.7); icCirc(c, 0, 0, 10, '#ffe08a', 1.6); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(-3, -3, 3, 0, 7); c.fill(); },
  sat(c) { c.save(); c.rotate(-0.5); c.beginPath(); c.ellipse(0, -2, 16, 7, 0, Math.PI, 0); c.quadraticCurveTo(0, 8, -16, -2); icFill(c, '#e9eef2'); c.strokeStyle = '#8a96a3'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-8, -3); c.lineTo(0, -15); c.lineTo(8, -3); c.stroke(); icCirc(c, 0, -16, 3, '#8fe3ff', 1.2); c.restore(); c.beginPath(); c.rect(-2, 4, 4, 14); icFill(c, '#9aa6b3', 1.4); c.beginPath(); c.rect(-9, 16, 18, 4); icFill(c, '#3a3f4a', 1.2); },
  ink1(c) { c.beginPath(); c.moveTo(0, -16); c.bezierCurveTo(12, -4, 14, 8, 0, 14); c.bezierCurveTo(-14, 8, -12, -4, 0, -16); icFill(c, '#3d55b8'); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-4, -4, 2.4, 4.6, -0.3, 0, 7); c.fill(); icStar(c, 0, 4, 4, 4, '#ffd86b', 0.45); },
  ink2(c) { MOTIF.ink1(c); c.strokeStyle = '#7f9bff'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 19, 0.3, 2.8); c.stroke(); },
  ink3(c) { c.scale(1.15, 1.15); MOTIF.ink1(c); c.strokeStyle = '#ffd86b'; c.lineWidth = 2; c.beginPath(); c.arc(0, -1, 18, 0, 7); c.stroke(); },
  inkling(c) { c.scale(0.75, 0.75); MOTIF.ink1(c); },
  keeper(c) { const cols = ['#a7b0b8', '#2b8fd6', '#a259e6', '#f2b705']; cols.forEach((col, k) => { c.save(); c.rotate(-0.9 + k * 0.6); c.beginPath(); c.moveTo(-1.8, 2); c.lineTo(-1.4, -18); c.lineTo(0, -21); c.lineTo(1.4, -18); c.lineTo(1.8, 2); c.closePath(); icFill(c, col, 1.4); c.restore(); }); icCirc(c, 0, 4, 4, '#c0392b', 1.4); },
  storm(c) { c.beginPath(); c.arc(-6, 0, 18, -1.15, 1.15); c.lineWidth = 6; c.strokeStyle = 'rgba(20,12,24,.75)'; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#c7d2f0'; c.stroke(); icPath(c, [[4, -20], [-6, -2], [1, -2], [-5, 20], [10, -5], [3, -5], [9, -20]]); icFill(c, '#7fd8ff', 1.6); },
  stormdrg(c) {   // a lightning bolt out of a dark cloud
    for (const [x, y, r] of [[-8, -6, 7], [1, -9, 8.5], [9, -5, 6.5]]) icCirc(c, x, y, r, '#5c6575', 1.4);
    c.beginPath(); c.moveTo(2, -3); c.lineTo(-5, 8); c.lineTo(0, 8); c.lineTo(-4, 18); c.lineTo(8, 3); c.lineTo(2, 3); c.lineTo(6, -3); c.closePath(); icFill(c, '#ffe14d', 1.4);
  },
  tridragon(c) {   // three heads' colours in one crown: gold, ice and lightning
    icCirc(c, -10, 4, 7, '#ffb347', 1.4); icCirc(c, 10, 4, 7, '#ffe14d', 1.4); icCirc(c, 0, -8, 8, '#8fe0ff', 1.4);
    c.beginPath(); c.moveTo(-15, 16); c.lineTo(-15, 10); c.lineTo(-8, 13); c.lineTo(0, 8); c.lineTo(8, 13); c.lineTo(15, 10); c.lineTo(15, 16); c.closePath(); icFill(c, '#c9a040', 1.4);
  },
  falcon(c) {   // a falcon in flight, wings spread
    c.beginPath(); c.moveTo(-22, -6); c.quadraticCurveTo(-10, -16, -2, -4); c.quadraticCurveTo(10, -16, 22, -6); c.quadraticCurveTo(10, -6, 4, 4); c.lineTo(6, 14); c.lineTo(0, 10); c.lineTo(-6, 14); c.lineTo(-4, 4); c.quadraticCurveTo(-10, -6, -22, -6); c.closePath();
    c.fillStyle = '#8a5a32'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,24,.8)'; c.stroke();
    c.beginPath(); c.arc(0, -6, 5, 0, 7); c.fillStyle = '#3a2416'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(3, -4); c.lineTo(8, -2); c.lineTo(3, 0); c.closePath(); c.fillStyle = '#f2c14e'; c.fill(); },
  sunarch(c) { icStar(c, 4, -2, 13, 8, '#ffd86b', 0.55); c.beginPath(); c.arc(-8, 0, 18, -1.15, 1.15); c.lineWidth = 6; c.strokeStyle = 'rgba(20,12,24,.75)'; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#f2b705'; c.stroke(); c.beginPath(); c.rect(-10, -1.2, 26, 2.4); icFill(c, '#fff3c4', 1.2); icPath(c, [[21, 0], [14, -5], [14, 5]]); icFill(c, '#fff3c4', 1.2); },
  jewel(c) { icPath(c, [[-20, 6], [-6, -16], [2, -6], [10, -20], [8, -2], [20, 2], [6, 10], [-8, 14]]); icFill(c, '#7fd0f5', 1.6); icPath(c, [[-6, -16], [0, 4], [10, -20]]); icFill(c, '#e6fbff', 1); icPath(c, [[0, 4], [20, 2]]); icFill(c, '#3f8fdb', 1); },
  wanderer(c) { icPath(c, [[-16, 14], [-2, -18], [2, -18], [-10, 16]]); icFill(c, '#d9c39a', 1.4); icPath(c, [[16, 14], [2, -18], [-2, -18], [10, 16]]); icFill(c, '#b89a6e', 1.4); c.beginPath(); c.arc(0, 8, 5, 0, 7); icFill(c, '#f2b705', 1.2); },
  breaker(c) { c.beginPath(); c.rect(-2.4, -6, 4.8, 26); icFill(c, '#8a5a34', 1.4); c.beginPath(); c.rect(-15, -20, 30, 16); icFill(c, '#9aa4b0', 1.6); c.beginPath(); c.rect(-15, -14, 30, 4); icFill(c, '#c9a66b', 1); },
  chef(c) { c.rotate(-0.4); c.beginPath(); c.moveTo(-10, -12); c.lineTo(14, -12); c.quadraticCurveTo(16, 2, 13, 6); c.lineTo(-10, 6); c.closePath(); icFill(c, '#dfe5ea'); c.beginPath(); c.rect(-10, -14, 24, 3.4); icFill(c, '#f2c14e', 1.2); icCirc(c, -5, -6, 2, '#5a3a24', 1); c.beginPath(); c.rect(-22, -2, 13, 5); icFill(c, '#5a3a24', 1.4); }
};
// small corner glyphs that say what kind of skill it is
function glyph(c, kind) {
  c.save(); c.translate(19, 19); icCirc(c, 0, 0, 10, '#1d2a30', 1.6); c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 2.2; c.lineCap = 'round'; c.lineJoin = 'round';
  switch (kind) {
    case 'multi': for (const [x, y] of [[-4, 3], [0, -3], [4, 3]]) { c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); } break;
    case 'big': icStar(c, 0, 0, 7, 5, '#ffd84d', 0.45); break;
    case 'area': c.beginPath(); c.arc(0, 0, 6, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 2, 0, 7); c.fill(); break;
    case 'flurry': for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-6, i * 4); c.lineTo(5, i * 4 - 2); c.stroke(); } break;
    case 'freeze': for (const [x, y] of [[-3, -3], [3, -1], [-1, 4]]) icStar(c, x, y, 3.4, 4, '#ffe066', 0.35); break;
    case 'shower': for (const x of [-4, 0, 4]) { c.beginPath(); c.moveTo(x + 2, -6); c.lineTo(x - 1, 5); c.stroke(); } break;
    case 'coins': case 'coin': icCirc(c, 0, 0, 5.4, '#f2b705', 1.2); break;
    case 'pct': c.font = '900 11px Rubik,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('%', 0, 1); break;
    case 'aura': case 'fams': case 'ntech': c.beginPath(); c.moveTo(0, -6); c.lineTo(5, 0); c.lineTo(2, 0); c.lineTo(2, 6); c.lineTo(-2, 6); c.lineTo(-2, 0); c.lineTo(-5, 0); c.closePath(); c.fillStyle = '#7cff9b'; c.fill(); break;
    case 'auraspd': case 'allspd': case 'selfspd': c.strokeStyle = '#8fe3ff'; for (const x of [-3, 2]) { c.beginPath(); c.moveTo(x - 2, -5); c.lineTo(x + 2, 0); c.lineTo(x - 2, 5); c.stroke(); } break;
    case 'burn': c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(6, -1, 3, 5); c.quadraticCurveTo(0, 7, -3, 5); c.quadraticCurveTo(-6, -1, 0, -7); c.fillStyle = '#ff8a1f'; c.fill(); break;
    case 'crit': case 'critc': icStar(c, 0, 0, 7, 4, '#ff6a5a', 0.3); break;
    case 'all': icStar(c, 0, 0, 7, 8, '#ffd84d', 0.6); break;
    case 'slowall': c.strokeStyle = '#bfe9ff'; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * 1.047); c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 6); c.stroke(); c.restore(); } break;
    case 'allgauge': c.beginPath(); c.moveTo(1, -7); c.lineTo(-4, 1); c.lineTo(0, 1); c.lineTo(-1, 7); c.lineTo(4, -1); c.lineTo(0, -1); c.closePath(); c.fillStyle = '#d6a8ff'; c.fill(); break;
    case 'allbrk': c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, -5); c.lineTo(5, 1); c.quadraticCurveTo(0, 7, -5, 1); c.closePath(); c.fillStyle = '#cfd6dc'; c.fill(); c.strokeStyle = '#c0392b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -5); c.lineTo(-1.6, -1); c.lineTo(1.4, 1.4); c.lineTo(-0.4, 4); c.stroke(); break;
    case 'ult': icStar(c, 0, 0, 7.5, 5, '#ffd84d', 0.45); break;
    case 'act': c.beginPath(); c.moveTo(-3, -6); c.lineTo(5, 0); c.lineTo(-3, 6); c.closePath(); c.fillStyle = '#ffd84d'; c.fill(); break;
    case 'swords': for (const x of [-4, 0, 4]) { c.beginPath(); c.moveTo(x - 1, 5); c.lineTo(x + 2, -6); c.stroke(); } break;
    default: c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, -5); c.lineTo(5, 1); c.quadraticCurveTo(0, 7, -5, 1); c.closePath(); c.fillStyle = '#cfd6dc'; c.fill();
  }
  c.restore();
}
function iconCanvas(id, slot) {
  const key = id + ':' + slot; if (ICON_CACHE[key]) return ICON_CACHE[key];
  const u = UNITS[UIDX(id)], S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  const base = slot === 'pas' ? ['#3fb46a', '#1f6a3c'] : slot === 'act' ? ['#ff9a3a', '#a83a10'] : slot === 'ult' ? ['#a259e6', '#4a1f7a'] : [TIERS[u.tier].color, shade(TIERS[u.tier].color, 0.45)];
  const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
  c.beginPath(); c.roundRect(2, 2, S - 4, S - 4, 14); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = slot === 'ult' ? '#f2c14e' : 'rgba(20,12,24,.8)'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.roundRect(6, 5, S - 12, S * 0.38, 10); c.fill();
  c.save(); c.translate(S / 2 - 2, S / 2 - 2); c.scale(slot === 'pas' ? 0.92 : 1, slot === 'pas' ? 0.92 : 1); (MOTIF[id] || (u.lbOf && MOTIF[u.lbOf]) || MOTIF.stone)(c); c.restore();
  c.save(); c.translate(S / 2, S / 2); glyph(c, slot === 'sp' ? (u.sp && u.sp.k) || '' : slot === 'pas' ? (u.pas && u.pas.k) || '' : slot === 'act' ? 'act' : 'ult'); c.restore();
  ICON_CACHE[key] = cv; return cv;
}
function iconURL(id, slot) { const cv = iconCanvas(id, slot); return cv.__url || (cv.__url = cv.toDataURL()); }
// ==ICONS END==

export { iconCanvas, iconURL };
