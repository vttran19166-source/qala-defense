import { SWORDS } from '../../core/game';
import { Shared } from '../../state/shared';
import { aimOf, mythAura, pose, rrp, shade, shadeGrad } from './art.js';

// ==HEROES== fantasy chibi heroes (no eyes: bangs, hoods and brims cover the eye line).
// Each hero body is drawn once into a high-resolution sprite; the weapon arm is drawn live.
const INK = 'rgba(48,30,44,.78)';
function ink(c, w) { c.lineWidth = (w || 1.3) * 0.62; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fi(c, col, w) { c.fillStyle = col; c.fill(); if (Shared.SHG) { c.fillStyle = Shared.SHG; c.fill(); c.fillStyle = col; } ink(c, w); }
/* moved to S (src/state/shared.ts): SHG */
function cel(c, path, base, dark, box, extra, noLight) {
  path(); c.fillStyle = base; c.fill();
  c.save(); path(); c.clip();
  const [x, y, w, h] = box;
  c.fillStyle = dark; c.beginPath(); c.ellipse(x + w * 1.02, y + h * 0.62, w * 0.46, h * 0.9, 0, 0, 7); c.fill();
  const sg = c.createLinearGradient(0, y, 0, y + h); sg.addColorStop(0, 'rgba(255,255,255,.16)'); sg.addColorStop(0.45, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(20,8,20,.28)'); c.fillStyle = sg; c.fillRect(x - 2, y - 2, w + 4, h + 4);
  if (extra) extra();
  if (!noLight) { c.fillStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.ellipse(x + w * 0.24, y + h * 0.22, w * 0.11, h * 0.17, -0.4, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x + w * 0.5, y + h * 0.5, w * 0.48, h * 0.48, 0, Math.PI * 0.75, Math.PI * 1.25); c.stroke();
  c.restore(); path(); ink(c);
}
const SKINS = ['#f6cfa6', '#e8b48a', '#c98d62', '#94603e'];
function star4(c, x, y, r, col) { c.save(); c.translate(x, y); c.fillStyle = col; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.3, -r * 0.3); c.lineTo(r, 0); c.lineTo(r * 0.3, r * 0.3); c.lineTo(0, r); c.lineTo(-r * 0.3, r * 0.3); c.lineTo(-r, 0); c.lineTo(-r * 0.3, -r * 0.3); c.closePath(); c.fill(); c.restore(); }
function star8(c, x, y, r, col) { c.save(); c.translate(x, y); c.fillStyle = col; for (const a of [0, Math.PI / 4]) { c.save(); c.rotate(a); c.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); c.restore(); } c.restore(); }

// ---------- body parts (feet at 0,0; head centre 0,-30 r 11) ----------
function legs(c, P) {
  for (const s of [-1, 1]) {
    const x = s * 3.3;
    c.beginPath(); rrp(c, x - 2.4, -9.5, 4.8, 7.5, 1.6); fi(c, P.pants);
    if (P.greaves) { c.beginPath(); rrp(c, x - 2.6, -7.5, 5.2, 4.4, 1.2); fi(c, P.greaves); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 1.6, -7, 1, 3.4); }
    c.beginPath(); c.moveTo(x - 3, -3.8); c.lineTo(x + 2.4, -3.8); c.quadraticCurveTo(x + 4.6, -3.4, x + 4.4, -0.2); c.lineTo(x - 3, -0.2); c.closePath(); fi(c, P.boots);
    c.fillStyle = shade(P.boots, 1.3); c.fillRect(x - 2.8, -3.6, 5.2, 1);
  }
}
function torso(c, P, hemY) {
  hemY = hemY || -7;
  const path = () => { c.beginPath(); c.moveTo(-7, -21.5); c.lineTo(7, -21.5); c.quadraticCurveTo(8.6, -14, 9.8, hemY); c.lineTo(-9.8, hemY); c.quadraticCurveTo(-8.6, -14, -7, -21.5); c.closePath(); };
  cel(c, path, P.body, P.bodyD, [-9.8, -21.5, 19.6, 21.5 + hemY], () => {
    if (P.trim) { c.strokeStyle = P.trim; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-10, hemY - 1); c.lineTo(10, hemY - 1); c.stroke(); }
    if (P.pattern) P.pattern(c);
  });
  if (P.collar) { c.beginPath(); c.moveTo(-4.5, -21.6); c.lineTo(0, -17.5); c.lineTo(4.5, -21.6); c.closePath(); fi(c, P.collar, 1); }
}
function coatFlaps(c, P) { // long coat tails below the tunic
  const path = () => { c.beginPath(); c.moveTo(-9.6, -8); c.lineTo(-1, -8); c.lineTo(-1.6, -2.6); c.lineTo(-10.6, -3.4); c.closePath(); c.moveTo(1, -8); c.lineTo(9.6, -8); c.lineTo(10.6, -3.4); c.lineTo(1.6, -2.6); c.closePath(); };
  path(); c.fillStyle = P.bodyD; c.fill(); ink(c);
  if (P.trim) { c.strokeStyle = P.trim; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-10.4, -4.2); c.lineTo(-1.6, -3.5); c.moveTo(1.6, -3.5); c.lineTo(10.4, -4.2); c.stroke(); }
}
function plate(c, col, dark, trim, emblem) {
  const path = () => { c.beginPath(); c.moveTo(-6.2, -21.2); c.lineTo(6.2, -21.2); c.lineTo(6.8, -14.6); c.quadraticCurveTo(0, -11.4, -6.8, -14.6); c.closePath(); };
  cel(c, path, col, dark, [-6.8, -21.2, 13.6, 9.8], () => { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-4.4, -20.3, 1.4, 5.6); });
  if (trim) { c.strokeStyle = trim; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-6.4, -15); c.quadraticCurveTo(0, -12.2, 6.4, -15); c.stroke(); }
  if (emblem) emblem(c);
}
function belt(c, col, buckle, pouch) {
  c.beginPath(); rrp(c, -9.2, -12.6, 18.4, 2.6, 0.8); fi(c, col, 1.1);
  c.beginPath(); rrp(c, -1.6, -13.1, 3.2, 3.6, 0.6); fi(c, buckle, 1);
  if (pouch) { c.beginPath(); rrp(c, 4, -11.6, 4, 4, 1.2); fi(c, pouch, 1); c.fillStyle = shade(pouch, 0.75); c.fillRect(4.2, -11.4, 3.6, 1.2); }
}
function pauldron(c, s, col, r, trim) {
  c.beginPath(); c.ellipse(s * 8.4, -19.4, r, r * 0.78, s * 0.3, 0, 7); fi(c, col);
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(s * 8.4 - 1.4, -20.6, r * 0.35, r * 0.2, s * 0.3, 0, 7); c.fill();
  if (trim) { c.strokeStyle = trim; c.lineWidth = 1.2; c.beginPath(); c.ellipse(s * 8.4, -19.4, r * 0.8, r * 0.6, s * 0.3, 0.15, Math.PI - 0.15); c.stroke(); }
}
function pauldronSharp(c, s, col, trim) {
  for (const k of [0, 1]) { const y = -k * 2.6, w = k ? 0.85 : 1;
    c.beginPath(); c.moveTo(s * 4.5, -21.8 + y); c.lineTo(s * (13.8 * w + 1), -25.6 + y * 1.4); c.lineTo(s * 12.2 * w, -20 + y); c.lineTo(s * 13.4 * w, -16 + y); c.lineTo(s * 5.2, -16.8 + y); c.closePath(); fi(c, k ? shade(col, 1.12) : col, 1.1);
    if (trim) { c.strokeStyle = trim; c.lineWidth = 1; c.beginPath(); c.moveTo(s * 5.4, -17.6 + y); c.lineTo(s * 12.8 * w, -16.8 + y); c.stroke(); } }
  c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(s * 6, -25.2); c.lineTo(s * 11, -27.8); c.lineTo(s * 8, -25); c.closePath(); c.fill();
}
function capeSharp(c, col, dark, trim) {
  const path = () => { c.beginPath(); c.moveTo(-7, -21.5); c.quadraticCurveTo(-15, -12, -17.5, 1); c.lineTo(-13, -2.4); c.lineTo(-10, 2); c.lineTo(-6.5, -1.6); c.lineTo(-3, 2.4); c.lineTo(0, -1.2); c.lineTo(3, 2.4); c.lineTo(6.5, -1.6); c.lineTo(10, 2); c.lineTo(13, -2.4); c.lineTo(17.5, 1); c.quadraticCurveTo(15, -12, 7, -21.5); c.closePath(); };
  cel(c, path, col, dark, [-17.5, -21.5, 35, 24], trim ? () => { c.strokeStyle = trim; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-16.8, -0.4); c.lineTo(-13, -3.4); c.lineTo(-10, 0.8); c.lineTo(-6.5, -2.8); c.lineTo(-3, 1.2); c.lineTo(0, -2.4); c.lineTo(3, 1.2); c.lineTo(6.5, -2.8); c.lineTo(10, 0.8); c.lineTo(13, -3.4); c.lineTo(16.8, -0.4); c.stroke(); } : null, true);
}
function cape(c, col, dark, trim, low) {
  low = low || -1;
  const path = () => { c.beginPath(); c.moveTo(-7, -21.5); c.quadraticCurveTo(-14, -12, -15.5, low); c.quadraticCurveTo(-11, low + 1.8, -7, low); c.quadraticCurveTo(-3.5, low + 1.8, 0, low); c.quadraticCurveTo(3.5, low + 1.8, 7, low); c.quadraticCurveTo(11, low + 1.8, 15.5, low); c.quadraticCurveTo(14, -12, 7, -21.5); c.closePath(); };
  cel(c, path, col, dark, [-15.5, -21.5, 31, 21.5 + low], trim ? () => { c.strokeStyle = trim; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-15.5, low - 0.6); c.quadraticCurveTo(0, low + 1.2, 15.5, low - 0.6); c.stroke(); } : null, true);
}
function scarfTail(c, col, dark) {
  c.beginPath(); c.moveTo(-3, -21.6); c.quadraticCurveTo(-12, -21, -17.5, -14.5); c.lineTo(-16, -12.2); c.lineTo(-19.2, -12.4); c.quadraticCurveTo(-14, -18, -3, -18.6); c.closePath(); fi(c, col);
  c.strokeStyle = dark; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6, -20.2); c.quadraticCurveTo(-12, -19.5, -16.5, -14.4); c.stroke();
}
function scarfWrap(c, col, dark) { c.beginPath(); c.ellipse(0, -21.2, 8.2, 2.9, 0, 0, 7); fi(c, col); c.strokeStyle = dark; c.lineWidth = 0.8; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 3 - 1, -22.8); c.lineTo(k * 3 + 1, -19.6); c.stroke(); } }
function quiver(c, col, fletch) {
  c.save(); c.translate(-7.5, -17.5); c.rotate(-0.42);
  for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(k * 1.7, -9); c.lineTo(k * 1.7, -14); ink(c, 1.1); c.beginPath(); c.moveTo(k * 1.7, -15.4); c.lineTo(k * 1.7 - 1.3, -12.6); c.lineTo(k * 1.7, -13.2); c.lineTo(k * 1.7 + 1.3, -12.6); c.closePath(); fi(c, fletch, 0.8); }
  c.beginPath(); rrp(c, -2.9, -10, 5.8, 15.5, 1.6); fi(c, col); c.fillStyle = '#c9a227'; c.fillRect(-2.9, -8.2, 5.8, 1.2); c.fillRect(-2.9, 2.6, 5.8, 1.2);
  c.restore();
}
function backArm(c, P) { c.beginPath(); c.ellipse(-8.9, -15.6, 2.9, 4.6, 0.25, 0, 7); fi(c, P.sleeve); c.beginPath(); c.arc(-10, -11, 2.5, 0, 7); fi(c, P.glove); }
function kiteShield(c, col, trim) {
  const path = () => { c.beginPath(); c.moveTo(-11, -22); c.quadraticCurveTo(-4.6, -21, -4.4, -15.5); c.quadraticCurveTo(-5, -7.5, -11, -3.6); c.quadraticCurveTo(-17, -7.5, -17.6, -15.5); c.quadraticCurveTo(-17.4, -21, -11, -22); c.closePath(); };
  cel(c, path, col, shade(col, 0.72), [-17.6, -22, 13.2, 18.4]);
  c.strokeStyle = trim; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-11, -20.6); c.quadraticCurveTo(-6, -19.8, -5.8, -15.5); c.quadraticCurveTo(-6.4, -8.6, -11, -5.4); c.quadraticCurveTo(-15.6, -8.6, -16.2, -15.5); c.quadraticCurveTo(-16, -19.8, -11, -20.6); c.stroke();
  c.fillStyle = trim; c.beginPath(); c.arc(-11, -14, 2.4, 0, 7); c.fill(); for (let k = 0; k < 8; k++) { c.save(); c.translate(-11, -14); c.rotate(k * 0.785); c.fillRect(-0.5, -4.4, 1, 1.6); c.restore(); }
}
// ---------- head ----------
function head(c, P) {
  const sk = SKINS[P.skin];
  if (P.elf) { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 9.8, -31); c.lineTo(s * 16, -34.5); c.lineTo(s * 10.2, -25.6); c.closePath(); fi(c, sk); } }
  else for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 10.7, -28.6, 2.3, 2.9, 0, 0, 7); fi(c, sk); }
  const path = () => { c.beginPath(); c.arc(0, -30, 11, 0, 7); };
  path(); c.fillStyle = sk; c.fill();
  c.save(); path(); c.clip(); c.fillStyle = shade(sk, 0.88); c.beginPath(); c.ellipse(9, -27, 5, 10, 0, 0, 7); c.fill(); c.restore();
  path(); ink(c);
  if (P.blush) { c.fillStyle = 'rgba(255,110,120,.32)'; c.beginPath(); c.ellipse(-6.3, -25.6, 2.1, 1.1, 0, 0, 7); c.ellipse(6.3, -25.6, 2.1, 1.1, 0, 0, 7); c.fill(); }
  c.fillStyle = shade(sk, 0.75); c.beginPath(); c.ellipse(0.6, -27.2, 0.95, 0.7, 0, 0, 7); c.fill();
  c.strokeStyle = '#6b2a22'; c.lineWidth = 0.95; c.lineCap = 'round'; c.beginPath();
  if (P.mouth === 'firm') { c.moveTo(-1.8, -23.9); c.quadraticCurveTo(0.6, -25, 3, -23.9); }
  else if (P.mouth === 'smirk') { c.moveTo(-1.4, -24.3); c.quadraticCurveTo(1, -24, 3.1, -25); }
  else { c.moveTo(-1.5, -24.4); c.lineTo(2.6, -24.5); }
  c.stroke();
}
// hair: bangs always fall across the eye line (y -31 .. -28)
function bangs(c, col, dark, pts) {
  const path = () => { c.beginPath(); c.moveTo(-11.8, -28.4); c.arc(0, -30.5, 12.1, Math.PI + 0.17, -0.17); for (const [x, y] of pts) c.lineTo(x, y); c.closePath(); };
  cel(c, path, col, dark, [-12.1, -42.6, 24.2, 14.2], () => { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(-1, -31, 9, 3.6, 4.4); c.stroke(); });
}
const BANGS_MESSY = [[11.8, -28.4], [9.4, -26.6], [7.6, -29.6], [4.8, -26.8], [2.4, -29.8], [-0.6, -26.9], [-3.4, -29.8], [-6, -26.8], [-8.6, -29.6], [-10.4, -27.2]];
const BANGS_SWEPT = [[11.8, -28.4], [10.4, -25.6], [8.2, -28.8], [5, -26.4], [1.4, -28.6], [-2.6, -26.4], [-6.4, -28.4], [-9.6, -26], [-11.2, -27]];
function hairMessy(c, col, dark) { c.beginPath(); c.moveTo(-2, -41.5); c.quadraticCurveTo(-1, -46.5, 3, -47); c.quadraticCurveTo(1.6, -44, 3.4, -41.6); c.closePath(); fi(c, col); bangs(c, col, dark, BANGS_MESSY); }
function hairSpiky(c, col, dark) {
  const spikes = [[-12, -31], [-15.5, -37], [-10.5, -38], [-12, -45], [-5.5, -42], [-3.5, -50], [1, -42.5], [6, -49], [6.8, -41], [13, -45], [11, -37], [16, -34], [11.8, -29]];
  c.beginPath(); c.moveTo(-11.8, -28.4); for (const [x, y] of spikes) c.lineTo(x, y); c.closePath(); fi(c, col);
  c.fillStyle = 'rgba(255,220,120,.55)'; c.beginPath(); c.moveTo(-3.5, -48); c.lineTo(-1, -42); c.lineTo(-4.5, -42); c.closePath(); c.fill();
  bangs(c, col, dark, BANGS_MESSY);
}
function hairLongBack(c, col, dark) {
  const path = () => { c.beginPath(); c.moveTo(-11, -33); c.quadraticCurveTo(-17, -20, -15, -8); c.quadraticCurveTo(-13, -5, -10, -7); c.quadraticCurveTo(-9, -4, -5, -6); c.lineTo(5, -6); c.quadraticCurveTo(9, -4, 10, -7); c.quadraticCurveTo(13, -5, 15, -8); c.quadraticCurveTo(17, -20, 11, -33); c.closePath(); };
  cel(c, path, col, dark, [-17, -33, 34, 27]);
}
function sideLocks(c, col, dark) {
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 10.6, -31); c.quadraticCurveTo(s * 13, -24, s * 11.2, -17.6); c.quadraticCurveTo(s * 9.6, -20, s * 9.2, -27); c.closePath(); fi(c, col); }
}
function topknot(c, col, ribbon) {
  c.beginPath(); c.ellipse(0.6, -44.2, 4.2, 3.6, 0, 0, 7); fi(c, col);
  c.beginPath(); c.moveTo(-3, -42.4); c.quadraticCurveTo(-8, -43, -10.5, -38.5); c.lineTo(-8.4, -37.6); c.quadraticCurveTo(-6.6, -40.6, -2.8, -40.8); c.closePath(); fi(c, ribbon, 1);
  c.beginPath(); rrp(c, -2.2, -42, 5.6, 2.2, 0.8); fi(c, ribbon, 1);
}
function braid(c, col) { for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(-11.4 - k * 0.3, -24 + k * 3.1, 2.2, 1.9, 0.3, 0, 7); fi(c, col, 1); } c.beginPath(); c.arc(-12.8, -9.5, 1.3, 0, 7); fi(c, '#c0392b', 0.9); }
function headband(c, col, gem) { c.beginPath(); c.moveTo(-11.6, -33); c.quadraticCurveTo(0, -37.6, 11.6, -33); c.lineTo(11.4, -31); c.quadraticCurveTo(0, -35.4, -11.4, -31); c.closePath(); fi(c, col, 1); if (gem) { c.beginPath(); c.moveTo(0.4, -37.8); c.lineTo(2.4, -35.2); c.lineTo(0.4, -32.6); c.lineTo(-1.6, -35.2); c.closePath(); fi(c, gem, 0.9); } }
// hood with a face opening (evenodd). shade darkens the upper face under the hood edge
/** wrapped desert turban: a dome over the head, three cloth folds, a gem pin at the front */
function turban(c, col, dark, gem) {
  c.beginPath(); c.moveTo(-12.6, -31.5); c.bezierCurveTo(-14.5, -45, -6, -50.5, 0, -50.5); c.bezierCurveTo(6, -50.5, 14.5, -45, 12.6, -31.5); c.quadraticCurveTo(0, -35.5, -12.6, -31.5); c.closePath(); fi(c, col);
  c.strokeStyle = dark; c.lineWidth = 0.9;
  for (const [a, b] of [[-36, -38.5], [-40.5, -43], [-44.8, -47]]) { c.beginPath(); c.moveTo(-12.2, a); c.quadraticCurveTo(0, b - 3.5, 12.2, a - 1.5); c.stroke(); }
  c.beginPath(); c.moveTo(-12.6, -31.5); c.quadraticCurveTo(0, -36.2, 12.6, -31.5); c.lineWidth = 1.6; c.stroke();
  if (gem) { c.beginPath(); c.ellipse(0, -38.2, 2.2, 2.6, 0, 0, 7); fi(c, gem, 0.9); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(-0.6, -39, 0.7, 0, 7); c.fill(); }
}
function hoodPath(c, tipX, tipY) { c.beginPath(); c.moveTo(-13.6, -21.5); c.bezierCurveTo(-17.5, -33, -12, -45, tipX, tipY); c.bezierCurveTo(9, -45.5, 17.5, -34, 13.6, -21.5); c.quadraticCurveTo(0, -18.5, -13.6, -21.5); c.closePath(); }
function hood(c, col, dark, trim, tipX, tipY, deep) {
  c.save(); c.beginPath(); c.ellipse(0, -27.2, 9.6, 9.2, 0, 0, 7); c.clip();
  const g = c.createLinearGradient(0, -37, 0, -24); g.addColorStop(0, 'rgba(25,15,30,' + (deep ? 0.95 : 0.8) + ')'); g.addColorStop(deep ? 0.75 : 0.45, 'rgba(25,15,30,' + (deep ? 0.6 : 0.25) + ')'); g.addColorStop(1, 'rgba(25,15,30,0)');
  c.fillStyle = g; c.fillRect(-12, -38, 24, 16); c.restore();
  const path = () => { hoodPath(c, tipX, tipY); c.ellipse(0, -27.2, 9.6, 9.2, 0, 0, 7, true); };
  path(); c.fillStyle = col; c.fill('evenodd');
  c.save(); hoodPath(c, tipX, tipY); c.clip(); c.fillStyle = dark; c.beginPath(); c.ellipse(13, -28, 6, 14, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.ellipse(-8, -39, 2.4, 4.5, -0.5, 0, 7); c.fill(); c.restore();
  hoodPath(c, tipX, tipY); ink(c);
  c.beginPath(); c.ellipse(0, -27.2, 9.6, 9.2, 0, 0, 7); c.lineWidth = 2.4; c.strokeStyle = trim || shade(col, 1.2); c.stroke(); ink(c, 1);
}
function knightHelm(c, steel, plume) {
  const path = () => { c.beginPath(); c.moveTo(-12.4, -28.6); c.arc(0, -31, 12.6, Math.PI + 0.2, -0.2); c.lineTo(12.4, -28.6); c.closePath(); };
  cel(c, path, steel, shade(steel, 0.72), [-12.6, -43.6, 25.2, 15]);
  c.beginPath(); rrp(c, -13, -30.4, 26, 2.6, 1); fi(c, shade(steel, 0.85), 1);
  c.fillStyle = 'rgba(20,15,25,.55)'; c.fillRect(-10, -27.9, 20, 1.6);
  c.beginPath(); rrp(c, -0.9, -30, 1.8, 5.4, 0.8); fi(c, shade(steel, 0.9), 1);
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 12, -28); c.lineTo(s * 11.8, -22.4); c.quadraticCurveTo(s * 9.6, -21, s * 8.6, -23); c.lineTo(s * 9.2, -28); c.closePath(); fi(c, steel, 1); }
  for (const x of [-9, -4.5, 4.5, 9]) { c.fillStyle = '#e8edf2'; c.beginPath(); c.arc(x, -29.1, 0.55, 0, 7); c.fill(); }
  if (plume) { c.beginPath(); c.moveTo(-1, -43.4); c.quadraticCurveTo(-9, -50, -15, -43); c.quadraticCurveTo(-9, -46, -2.6, -41.6); c.closePath(); fi(c, plume); }
}
function wideHat(c, col, band, feather) {
  c.beginPath(); c.ellipse(0, -32.6, 16.5, 4.2, -0.06, 0, 7); fi(c, col);
  c.fillStyle = 'rgba(20,15,25,.35)'; c.beginPath(); c.ellipse(0, -29.6, 11, 2.4, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(-8.4, -33); c.quadraticCurveTo(-8, -43, 0, -43.6); c.quadraticCurveTo(8, -43, 8.4, -33); c.closePath(); fi(c, col);
  c.beginPath(); c.moveTo(-8.4, -35.6); c.quadraticCurveTo(0, -37.6, 8.4, -35.6); c.lineTo(8.4, -33.4); c.quadraticCurveTo(0, -35.2, -8.4, -33.4); c.closePath(); fi(c, band, 1);
  if (feather) { c.beginPath(); c.moveTo(6, -35); c.quadraticCurveTo(14, -42, 19, -50); c.quadraticCurveTo(15, -40, 8, -33.6); c.closePath(); fi(c, feather); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(7, -34.4); c.quadraticCurveTo(14, -41, 18.5, -49); c.stroke(); }
}
function beard(c, col) { c.beginPath(); c.moveTo(-8.6, -27); c.quadraticCurveTo(-9.6, -17, -3, -12.6); c.quadraticCurveTo(0, -10, 3, -12.6); c.quadraticCurveTo(9.6, -17, 8.6, -27); c.quadraticCurveTo(0, -22.4, -8.6, -27); c.closePath(); fi(c, col); c.strokeStyle = shade(col, 0.82); c.lineWidth = 0.7; for (const x of [-4, 0, 4]) { c.beginPath(); c.moveTo(x, -22); c.quadraticCurveTo(x * 0.9, -17, x * 0.5, -13.8); c.stroke(); } c.beginPath(); c.ellipse(0.6, -25.6, 3.4, 1.3, 0, 0, 7); fi(c, col, 0.9); }

function bandanaHead(c, col) {
  c.beginPath(); c.moveTo(-12.2, -31.5); c.arc(0, -31, 12.3, Math.PI + 0.05, -0.05); c.lineTo(12.2, -31.5); c.quadraticCurveTo(0, -35.2, -12.2, -31.5); c.closePath(); fi(c, col);
  c.fillStyle = 'rgba(255,255,255,.75)'; for (const [x, y] of [[-6, -38], [0, -40.5], [6, -38], [-3, -35], [4, -35]]) { c.beginPath(); c.arc(x, y, 0.8, 0, 7); c.fill(); }
  c.beginPath(); c.ellipse(-12, -32, 2.4, 2, 0, 0, 7); fi(c, col, 1);
  c.beginPath(); c.moveTo(-13, -32.5); c.quadraticCurveTo(-18, -32, -20.5, -27.5); c.lineTo(-18.2, -27.6); c.quadraticCurveTo(-16.6, -30.4, -12.6, -31); c.closePath(); fi(c, col, 1);
  c.beginPath(); c.moveTo(-13, -31.4); c.quadraticCurveTo(-16, -28, -16.4, -24); c.lineTo(-14.6, -24.6); c.quadraticCurveTo(-14.4, -28, -12.4, -30.6); c.closePath(); fi(c, shade(col, 0.85), 1);
}
function kabuto(c, iron, gold) {
  for (const k of [2, 1, 0]) { c.beginPath(); c.moveTo(-12.6 - k * 1.6, -30 + k * 2.6); c.quadraticCurveTo(0, -26.6 + k * 2.2, 12.6 + k * 1.6, -30 + k * 2.6); c.lineTo(11.6 + k * 1.4, -31.6 + k * 2.6); c.quadraticCurveTo(0, -28.6 + k * 2.2, -11.6 - k * 1.4, -31.6 + k * 2.6); c.closePath(); fi(c, k % 2 ? shade(iron, 1.15) : iron, 1); c.strokeStyle = '#c0392b'; c.lineWidth = 0.6; for (let x = -9; x <= 9; x += 4.5) { c.beginPath(); c.moveTo(x, -30.8 + k * 2.6 + Math.abs(x) * 0.05); c.lineTo(x, -29 + k * 2.6 + Math.abs(x) * 0.05); c.stroke(); } }
  const path = () => { c.beginPath(); c.moveTo(-12, -30.5); c.arc(0, -31.2, 12.2, Math.PI + 0.06, -0.06); c.lineTo(12, -30.5); c.closePath(); };
  cel(c, path, iron, shade(iron, 0.7), [-12.2, -43.4, 24.4, 13]);
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 0.7; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 4, -42.6 + Math.abs(k) * 0.8); c.lineTo(k * 5.4, -31); c.stroke(); }
  c.beginPath(); c.moveTo(-14, -31.2); c.quadraticCurveTo(0, -34, 14, -31.2); c.lineTo(13, -29.4); c.quadraticCurveTo(0, -32, -13, -29.4); c.closePath(); fi(c, shade(iron, 0.85), 1);
  c.fillStyle = 'rgba(20,15,25,.6)'; c.fillRect(-10, -29.2, 20, 1.8);
  c.beginPath(); c.arc(0, -36.6, 3.4, 0, 7); fi(c, gold, 1); c.beginPath(); c.arc(0, -36.6, 1.8, 0, 7); fi(c, '#c0392b', 0.8);
}
function sode(c, s, col, lace) { for (let k = 0; k < 3; k++) { c.beginPath(); rrp(c, s > 0 ? 7 : -14.4, -21.5 + k * 2.9, 7.4, 3.2, 0.8); fi(c, k % 2 ? shade(col, 1.15) : col, 1); c.fillStyle = lace; for (let x = 0; x < 3; x++) { c.beginPath(); c.arc((s > 0 ? 8.6 : -12.8) + x * 2.3, -20 + k * 2.9, 0.45, 0, 7); c.fill(); } } }
function sashimono(c, col, emblem) { c.beginPath(); rrp(c, -9.6, -50, 1.4, 34, 0.6); fi(c, '#4a3420', 1); c.beginPath(); c.moveTo(-8.4, -49); c.lineTo(-0.5, -49); c.lineTo(-1.4, -33); c.lineTo(-8.4, -33); c.closePath(); fi(c, col); c.beginPath(); c.arc(-4.6, -41, 2.6, 0, 7); fi(c, emblem, 0.8); }
function hakama(c, col, dark) { const path = () => { c.beginPath(); c.moveTo(-8, -11); c.lineTo(8, -11); c.lineTo(11, -1.5); c.lineTo(1, -1.5); c.lineTo(0, -6); c.lineTo(-1, -1.5); c.lineTo(-11, -1.5); c.closePath(); }; cel(c, path, col, dark, [-11, -11, 22, 9.5], () => { c.strokeStyle = dark; c.lineWidth = 0.7; for (const x of [-7, -4, 4, 7]) { c.beginPath(); c.moveTo(x * 0.8, -10); c.lineTo(x * 1.25, -2); c.stroke(); } }, true); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 5.6, -1, 3.2, 1.6, 0, 0, 7); fi(c, '#e8e1cf', 1); } }

function kettleHelm(c, steel) {
  c.beginPath(); c.ellipse(0, -32.2, 15.5, 3.8, 0, 0, 7); fi(c, shade(steel, 0.9));
  c.fillStyle = 'rgba(20,15,25,.45)'; c.beginPath(); c.ellipse(0, -29.4, 10.5, 2.2, 0, 0, 7); c.fill();
  const path = () => { c.beginPath(); c.moveTo(-9, -32.6); c.quadraticCurveTo(-9, -43.5, 0, -44); c.quadraticCurveTo(9, -43.5, 9, -32.6); c.closePath(); };
  cel(c, path, steel, shade(steel, 0.7), [-9, -44, 18, 11.4]); c.beginPath(); rrp(c, -0.8, -44, 1.6, 11, 0.6); fi(c, shade(steel, 1.1), 0.8);
}
function tricorn(c, col, trim, feather) {
  if (feather) { c.beginPath(); c.moveTo(-6, -38); c.quadraticCurveTo(-14, -46, -19, -42); c.quadraticCurveTo(-13, -42, -7.5, -36); c.closePath(); fi(c, feather); }
  c.beginPath(); c.moveTo(-15.5, -33); c.quadraticCurveTo(-9, -37, 0, -36.4); c.quadraticCurveTo(9, -37, 15.5, -33); c.quadraticCurveTo(9, -29.8, 0, -30.6); c.quadraticCurveTo(-9, -29.8, -15.5, -33); c.closePath(); fi(c, col);
  c.fillStyle = 'rgba(20,15,25,.45)'; c.beginPath(); c.ellipse(0, -29.2, 10, 2, 0, 0, 7); c.fill();
  const path = () => { c.beginPath(); c.moveTo(-8.5, -34.5); c.quadraticCurveTo(-8, -43, 0, -43.2); c.quadraticCurveTo(8, -43, 8.5, -34.5); c.closePath(); }; cel(c, path, col, shade(col, 0.72), [-8.5, -43.2, 17, 8.7]);
  c.strokeStyle = trim; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-15, -33); c.quadraticCurveTo(-9, -36.6, 0, -36); c.quadraticCurveTo(9, -36.6, 15, -33); c.stroke();
  c.beginPath(); c.arc(5.5, -35.4, 1.6, 0, 7); fi(c, trim, 0.8);
}
function clothCap(c, col) { c.beginPath(); c.moveTo(-11.6, -33); c.quadraticCurveTo(-10, -44, 1, -43.6); c.quadraticCurveTo(10.5, -43, 11.6, -33); c.quadraticCurveTo(0, -36, -11.6, -33); c.closePath(); fi(c, col); c.beginPath(); c.moveTo(4, -34.6); c.quadraticCurveTo(12, -35.4, 16, -32.6); c.quadraticCurveTo(10, -32, 4, -32.8); c.closePath(); fi(c, shade(col, 0.85), 1); c.beginPath(); c.arc(1, -43.4, 1.4, 0, 7); fi(c, shade(col, 0.8), 0.8); }
function epaulette(c, s, col) { c.beginPath(); c.ellipse(s * 8.4, -20, 4.4, 2.6, s * 0.2, 0, 7); fi(c, col); c.strokeStyle = col; c.lineWidth = 0.9; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(s * 8.4 + k * 1.1, -18.4); c.lineTo(s * 8.4 + k * 1.25, -15.6); c.stroke(); } }
function faceMask(c, col) { c.beginPath(); c.moveTo(-10.6, -28); c.quadraticCurveTo(0, -30.4, 10.6, -28); c.quadraticCurveTo(10, -20, 0, -18.4); c.quadraticCurveTo(-10, -20, -10.6, -28); c.closePath(); fi(c, col); c.strokeStyle = shade(col, 0.75); c.lineWidth = 0.7; for (const y of [-25, -22]) { c.beginPath(); c.moveTo(-8, y); c.quadraticCurveTo(0, y + 1.6, 8, y); c.stroke(); } }

const BANGS_CURL = [[11.8, -28.4], [10.8, -26], [8.6, -27.8], [6.4, -25.8], [3.8, -27.6], [1.2, -25.6], [-1.4, -27.6], [-4, -25.8], [-6.6, -27.8], [-9, -26], [-11.4, -27.6]];
const BANGS_LONG = [[11.8, -28.4], [11, -24.5], [8.8, -26.5], [6, -23.8], [3, -26], [0, -23.6], [-3, -26], [-6, -23.8], [-8.8, -26.5], [-11.2, -24.5]];
const BANGS_SIDE = [[11.8, -28.4], [11.4, -25.6], [9, -27.4], [5, -26.4], [1, -25.2], [-3, -24.2], [-6.6, -22.8], [-9.4, -21.4], [-11.6, -22.4]];
const BANGS_STRAIGHT = [[11.8, -28.4], [11.6, -26.6], [6, -26.9], [0, -26.6], [-6, -26.9], [-11.6, -26.6]];
const BANGS_SPIKE = [[11.8, -28.4], [10, -24.4], [8, -28.4], [5.4, -23.6], [2.8, -28.2], [0, -23.2], [-2.8, -28.2], [-5.4, -23.6], [-8, -28.2], [-10.4, -24.2], [-11.8, -28]];
// bald head with a cloth bandit mask over the eye line, tied at the back
function baldMask(c) {
  c.save(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(-4.2, -37.4, 4.4, 2.1, -0.35, 0, 7); c.fill(); c.restore();
  c.beginPath(); c.moveTo(-11.4, -32.8); c.quadraticCurveTo(0, -34.8, 11.4, -32.8); c.lineTo(11.2, -27.2); c.quadraticCurveTo(0, -29, -11.2, -27.2); c.closePath(); fi(c, '#2b2f3a');
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-9.5, -32.2); c.quadraticCurveTo(0, -33.9, 9.5, -32.2); c.stroke();
  for (const [tx, ty] of [[17, -34.5], [17.4, -26.8]]) { c.beginPath(); c.moveTo(11.6, -31.2); c.quadraticCurveTo(14.6, -31, tx, ty); c.lineTo(tx - 1.4, ty + 1.8); c.quadraticCurveTo(13.8, -29.4, 11.6, -28.8); c.closePath(); fi(c, '#1f222b'); }
  c.beginPath(); c.arc(11.8, -30, 1.9, 0, 7); fi(c, '#2b2f3a');
}
function hairShaggy(c, col, dark) {
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 10.8, -34); c.quadraticCurveTo(s * 14.6, -27, s * 12.8, -19.2); c.lineTo(s * 11.2, -22.4); c.lineTo(s * 10.4, -19.6); c.quadraticCurveTo(s * 9.2, -25, s * 9.6, -30); c.closePath(); fi(c, s < 0 ? dark : col); }
  for (const [x, y, tx, ty] of [[-10, -37.5, -16, -43.5], [-4, -41, -6.5, -48.5], [2, -41.5, 4.5, -49], [7.5, -39, 13, -44.5]]) { c.beginPath(); c.moveTo(x - 3.2, y + 1.6); c.quadraticCurveTo(tx - 1, ty + 3, tx, ty); c.quadraticCurveTo(x + 1, y - 1, x + 3.6, y + 1.6); c.closePath(); fi(c, col); }
  bangs(c, col, dark, BANGS_LONG);
}
function hairCurly(c, col, dark) {
  for (const [x, y, r] of [[-11.6, -31, 4], [-12.2, -37, 4.4], [-8.8, -42.2, 4.6], [-3, -45.2, 4.8], [3, -45.4, 4.8], [8.8, -42.4, 4.6], [12.2, -37, 4.4], [11.8, -31, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); fi(c, y > -34 ? dark : col); }
  c.beginPath(); c.arc(0, -39, 9.5, 0, 7); c.fillStyle = col; c.fill();
  bangs(c, col, dark, BANGS_CURL);
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 0.9; for (const [x, y] of [[-7, -42], [0, -44], [6, -42], [-2.5, -37.5], [4, -37.8]]) { c.beginPath(); c.arc(x, y, 2, 3.4, 5.4); c.stroke(); }
}
function hairSwept(c, col, dark) {
  c.beginPath(); c.moveTo(-8, -40); c.quadraticCurveTo(-17, -43, -22, -37); c.quadraticCurveTo(-15.5, -37.6, -11.5, -34.5); c.quadraticCurveTo(-18.5, -33.4, -21, -27); c.quadraticCurveTo(-14, -30, -10, -29); c.closePath(); fi(c, dark);
  bangs(c, col, dark, BANGS_SIDE);
  c.beginPath(); c.moveTo(3, -41.8); c.quadraticCurveTo(10, -47, 15.5, -41.5); c.quadraticCurveTo(10, -42.4, 6.5, -39.5); c.closePath(); fi(c, col);
}
function hairSlick(c, col, dark) {
  for (const s of [-1, 1]) { c.beginPath(); rrp(c, s * 10.2 - 1.2, -31, 2.4, 6.4, 1); fi(c, dark, 0.8); }
  bangs(c, col, dark, BANGS_STRAIGHT);
  c.strokeStyle = dark; c.lineWidth = 0.9; c.beginPath(); c.moveTo(3, -42.2); c.quadraticCurveTo(4.6, -36, 8.4, -31.6); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = 1.2; c.beginPath(); c.arc(-3, -34, 7, 3.7, 4.7); c.stroke();
}
function queue(c, col, ribbon) { c.beginPath(); c.moveTo(-8.6, -27); c.quadraticCurveTo(-13.4, -20, -11, -12.4); c.quadraticCurveTo(-9.4, -14.6, -7.8, -13.2); c.quadraticCurveTo(-9, -20, -5.6, -25.6); c.closePath(); fi(c, col); c.beginPath(); c.ellipse(-10, -21.6, 2.4, 1.3, 0.5, 0, 7); fi(c, ribbon, 0.8); c.beginPath(); c.ellipse(-11.6, -20.4, 1.4, 2.2, 0.3, 0, 7); fi(c, ribbon, 0.7); }
function hairWild(c, col, dark, tip) {
  const sp = [[-12, -30], [-21.5, -33], [-13.6, -36.4], [-22.5, -42.5], [-11, -41.4], [-16.5, -50.5], [-5, -44.4], [-4, -54.5], [2, -44.6], [7.4, -52.5], [7.6, -42.2], [15.4, -46.6], [11.6, -37.2], [16.4, -33], [11.8, -29]];
  c.beginPath(); c.moveTo(-11.8, -28.4); for (const [x, y] of sp) c.lineTo(x, y); c.closePath();
  const g = c.createLinearGradient(0, -55, 0, -31); g.addColorStop(0, tip); g.addColorStop(0.38, col); g.addColorStop(1, col); c.fillStyle = g; c.fill(); if (Shared.SHG) { c.fillStyle = Shared.SHG; c.fill(); } ink(c);
  bangs(c, col, dark, BANGS_SPIKE);
}
function toque(c, trim) {
  for (const [x, y, r] of [[-7.4, -45.5, 5.4], [-2, -49.6, 6.2], [4.6, -48.6, 6], [8.8, -44.4, 4.6], [0.4, -44, 6.4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); fi(c, '#ffffff'); }
  c.fillStyle = 'rgba(200,205,220,.55)'; c.beginPath(); c.ellipse(5, -44.5, 4, 3, 0, 0, 7); c.fill();
  c.beginPath(); rrp(c, -10, -41, 20, 5.6, 1.6); fi(c, '#ffffff'); c.fillStyle = trim; c.fillRect(-10, -38.6, 20, 1.3);
}
function mustache(c, col) { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.6, -26.6); c.quadraticCurveTo(0.6 + s * 3.6, -27.8, 0.6 + s * 5.4, -25.4); c.quadraticCurveTo(0.6 + s * 6.4, -24, 0.6 + s * 5.6, -23.4); c.quadraticCurveTo(0.6 + s * 4.6, -25.6, 0.6, -25.6); c.closePath(); fi(c, col, 0.8); } }

// ---------- the people ----------
const HEROES = {
  sword: { skin: 2, body: '#e8e1cf', bodyD: '#c7bc9f', pants: '#4f5a6b', boots: '#5b3a1a', sleeve: '#c98d62', glove: '#c98d62', w: 'dagger', mouth: 'smirk',
    pattern(c) { c.fillStyle = '#c7bc9f'; c.beginPath(); c.moveTo(-9.5, -8); c.lineTo(-7, -9.4); c.lineTo(-5, -7.6); c.lineTo(-2, -9.2); c.lineTo(0, -7.4); c.lineTo(3, -9.2); c.lineTo(6, -7.6); c.lineTo(9.5, -8.6); c.lineTo(9.8, -7); c.lineTo(-9.8, -7); c.closePath(); c.fill(); c.fillStyle = '#b8695a'; c.fillRect(3.4, -17.6, 3.2, 3); c.strokeStyle = '#7a4a3a'; c.lineWidth = 0.4; c.strokeRect(3.4, -17.6, 3.2, 3); },
    draw(c, P) { legs(c, P); c.beginPath(); c.ellipse(-9.4, -13.6, 2.2, 3.8, 0.25, 0, 7); fi(c, '#c98d62'); c.beginPath(); c.arc(-10.2, -10.4, 2.3, 0, 7); fi(c, '#c98d62'); c.beginPath(); c.ellipse(-8.4, -18.6, 3, 2.6, 0.3, 0, 7); fi(c, P.body);
      torso(c, P); c.beginPath(); c.ellipse(8.4, -18.6, 3, 2.6, -0.3, 0, 7); fi(c, P.body); c.strokeStyle = '#8a6a3b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-9.4, -11.6); c.quadraticCurveTo(0, -10.4, 9.4, -11.6); c.stroke(); c.beginPath(); c.moveTo(-1, -11); c.lineTo(-2.4, -7.6); c.moveTo(0, -11); c.lineTo(0.6, -7.8); ink(c, 0.9);
      head(c, P); baldMask(c); } },
  stone: { skin: 3, body: '#c9a26a', bodyD: '#a8844e', trim: '#8a6a3b', pants: '#6b5a44', boots: '#8a6a3b', sleeve: '#94603e', glove: '#94603e', w: 'rock', mouth: 'flat', blush: 1,
    draw(c, P) { legs(c, P); c.beginPath(); c.ellipse(-9.4, -13.6, 2.2, 3.8, 0.25, 0, 7); fi(c, '#94603e'); c.beginPath(); c.arc(-10.2, -10.4, 2.3, 0, 7); fi(c, '#94603e'); torso(c, P);
      c.strokeStyle = '#7a5a2a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-9.2, -11.8); c.quadraticCurveTo(0, -10.8, 9.2, -11.8); c.stroke();
      c.beginPath(); c.ellipse(-6, -9.2, 3.4, 2.8, 0, 0, 7); fi(c, '#8a6a3b'); for (const [x, y] of [[-7, -10.4], [-5, -10.8], [-6, -9.6]]) { c.beginPath(); c.arc(x, y, 1, 0, 7); fi(c, '#9a9a9a', 0.5); }
      head(c, P); hairCurly(c, '#2a1d16', '#1a120d'); } },
  xbow: { skin: 1, body: '#3d6aa8', bodyD: '#2d5084', trim: '#e6d3b0', collar: '#e6d3b0', pants: '#4a3a2a', boots: '#5b3a1a', sleeve: '#3d6aa8', glove: '#6b4423', w: 'crossbow',
    pattern(c) { c.strokeStyle = 'rgba(20,30,60,.35)'; c.lineWidth = 0.6; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(k * 3 - 4, -21); c.lineTo(k * 3 + 4, -7); c.stroke(); c.beginPath(); c.moveTo(k * 3 + 4, -21); c.lineTo(k * 3 - 4, -7); c.stroke(); } },
    draw(c, P) { legs(c, P); backArm(c, P); torso(c, P); belt(c, '#5b3a1a', '#cfd6dc', '#6b4423'); c.save(); c.translate(-8.4, -10); c.rotate(0.3); c.beginPath(); rrp(c, -1.6, 0, 3.2, 7.5, 1); fi(c, '#5b3a1a', 1); for (const k of [-0.8, 0.8]) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, -3); ink(c, 0.9); } c.restore();
      pauldron(c, 1, '#8a6a4b', 3.8, '#cfd6dc'); head(c, P); bangs(c, '#6b4423', '#4a2f18', BANGS_MESSY); kettleHelm(c, '#aab4bd'); } },
  twin: { skin: 2, body: '#3b3445', bodyD: '#2a2433', pants: '#2f2a38', boots: '#3a2a33', sleeve: '#3b3445', glove: '#2a2433', w: 'twin', mouth: 'firm',
    pattern(c) { c.strokeStyle = '#8a5a2b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-7, -21); c.lineTo(8, -9); c.moveTo(7, -21); c.lineTo(-8, -9); c.stroke(); c.fillStyle = '#c9a227'; c.beginPath(); c.arc(0, -15.2, 1.1, 0, 7); c.fill(); },
    draw(c, P) { scarfTail(c, '#2fb5a5', '#1f8a7e'); legs(c, P); for (const s of [-1, 1]) { c.strokeStyle = '#d9cbb0'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(s * 3.3 - 2.3, -7); c.lineTo(s * 3.3 + 2.3, -6); c.moveTo(s * 3.3 - 2.3, -5.2); c.lineTo(s * 3.3 + 2.3, -4.4); c.stroke(); }
      backArm(c, P); torso(c, P); belt(c, '#5b3a1a', '#c9a227', '#5b3a1a'); c.save(); c.translate(-8.6, -9); c.rotate(0.5); c.beginPath(); rrp(c, -1.2, 0, 2.4, 7, 0.8); fi(c, '#5b3a1a', 1); c.restore(); scarfWrap(c, '#2fb5a5', '#1f8a7e'); head(c, P); hairSwept(c, '#2f3d4f', '#1f2834'); } },
  master: { skin: 1, body: '#2b3a67', bodyD: '#1f2a4d', trim: '#c0392b', pants: '#2a2a3a', boots: '#3a2a20', sleeve: '#2b3a67', glove: '#3a2a20', w: 'katana', mouth: 'firm',
    pattern(c) { c.strokeStyle = '#18213d'; c.lineWidth = 0.6; for (let y = -19; y < -11; y += 2.2) { c.beginPath(); c.moveTo(-9, y); c.lineTo(9, y); c.stroke(); } c.fillStyle = '#c0392b'; for (let y = -18; y < -11; y += 2.2) for (let x = -6; x <= 6; x += 4) { c.beginPath(); c.arc(x, y, 0.45, 0, 7); c.fill(); } },
    draw(c, P) { sashimono(c, '#c0392b', '#f2c14e'); hakama(c, '#2a2a3a', '#1c1c28'); backArm(c, P); torso(c, P, -10); belt(c, '#c0392b', '#f2c14e');
      c.beginPath(); rrp(c, -11, -12.6, 13, 1.8, 0.8); fi(c, '#1d1612', 0.9);
      sode(c, -1, '#2b3a67', '#c0392b'); sode(c, 1, '#2b3a67', '#c0392b');
      head(c, P); c.fillStyle = '#2e231c'; c.beginPath(); c.moveTo(-2.6, -26.2); c.quadraticCurveTo(0.6, -27.4, 3.8, -26.2); c.quadraticCurveTo(0.6, -26.6, -2.6, -26.2); c.fill(); kabuto(c, '#3a3f52', '#f2c14e'); } },
  blaze: { skin: 1, body: '#3a1e24', bodyD: '#24121a', trim: '#f2a33a', pants: '#24121a', boots: '#2a1a14', greaves: '#4a2a2a', sleeve: '#3a1e24', glove: '#2a1a14', w: 'flamesword', mythic: 1, mouth: 'flat',
    pattern(c) { c.strokeStyle = '#ff8a1f'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-6, -8); c.lineTo(-3, -11); c.lineTo(-5, -13); c.moveTo(6, -8); c.lineTo(3, -11); c.lineTo(5, -13); c.stroke(); },
    draw(c, P) { capeSharp(c, '#a3201c', '#7a1612', '#f2a33a'); legs(c, P); backArm(c, P); torso(c, P, -5); coatFlaps(c, P);
      plate(c, '#4a2a2e', '#2e1a1e', '#f2a33a', cc => { cc.fillStyle = '#ff8a1f'; cc.beginPath(); cc.moveTo(0, -20); cc.quadraticCurveTo(3, -17, 0, -13.4); cc.quadraticCurveTo(-3, -17, 0, -20); cc.fill(); cc.fillStyle = '#ffd166'; cc.beginPath(); cc.moveTo(0, -18); cc.quadraticCurveTo(1.4, -16, 0, -14.4); cc.quadraticCurveTo(-1.4, -16, 0, -18); cc.fill(); });
      belt(c, '#2a1a14', '#f2a33a'); pauldronSharp(c, -1, '#2e1a1e', '#f2a33a'); pauldronSharp(c, 1, '#2e1a1e', '#f2a33a');
      head(c, P); hairWild(c, '#f4f1ea', '#c9c2b4', '#ff7a1a'); } },
  musket: { skin: 1, body: '#22305e', bodyD: '#172146', trim: '#f2c14e', collar: '#f4f1ea', pants: '#e8e1cf', boots: '#1d1612', sleeve: '#22305e', glove: '#f4f1ea', w: 'musket',
    pattern(c) { c.strokeStyle = '#c0392b'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-7, -21); c.lineTo(8, -8.6); c.stroke(); c.fillStyle = '#f2c14e'; for (const y of [-18, -15, -12]) { c.beginPath(); c.arc(-2.6, y, 0.7, 0, 7); c.fill(); c.beginPath(); c.arc(2.6, y, 0.7, 0, 7); c.fill(); } },
    draw(c, P) { legs(c, P); backArm(c, P); torso(c, P, -4.5); coatFlaps(c, P); belt(c, '#1d1612', '#f2c14e'); epaulette(c, -1, '#f2c14e'); epaulette(c, 1, '#f2c14e');
      queue(c, '#5a3a24', '#c0392b'); head(c, P); mustache(c, '#5a3a24'); bangs(c, '#6b4428', '#4a2d18', BANGS_SIDE); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.1; c.beginPath(); c.arc(2, -34, 7, 3.9, 5); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); rrp(c, s * 10.2 - 1.2, -31, 2.4, 6.4, 1); fi(c, '#4a2d18', 0.8); } } },
  rifle: { skin: 0, body: '#5a1a22', bodyD: '#3e1118', trim: '#f2c14e', pants: '#2a1a1e', boots: '#1d1216', greaves: '#3a2a2a', sleeve: '#5a1a22', glove: '#2a1a14', w: 'rifle',
    pattern(c) { c.fillStyle = '#f2c14e'; c.fillRect(-0.8, -21, 1.6, 15); for (const y of [-18, -14, -10]) { c.beginPath(); c.arc(0, y, 1.1, 0, 7); c.fill(); } },
    draw(c, P) { capeSharp(c, '#2a1a1e', '#1a1014', '#f2c14e'); hairLongBack(c, '#e8e4dc', '#c4bfb4'); legs(c, P); backArm(c, P); torso(c, P, -4); coatFlaps(c, P);
      c.strokeStyle = '#3a2a20'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-8, -20); c.lineTo(8, -10); c.stroke(); for (let k = 0; k < 4; k++) { c.beginPath(); rrp(c, -6 + k * 3.6, -19 + k * 2.3, 1.6, 3, 0.4); fi(c, '#d9a63a', 0.6); }
      belt(c, '#2a1a14', '#f2c14e'); pauldronSharp(c, -1, '#3a2a2e', '#f2c14e'); pauldronSharp(c, 1, '#3a2a2e', '#f2c14e');
      head(c, P); faceMask(c, '#2a1a1e'); bangs(c, '#e8e4dc', '#c4bfb4', BANGS_SWEPT); wideHat(c, '#1d1216', '#f2c14e', '#c0392b'); } },
  lance: { skin: 1, body: '#f4f1e8', bodyD: '#d9d2c0', trim: '#f2c14e', pants: '#d9d2c0', boots: '#c9a227', greaves: '#e8edf2', sleeve: '#e8edf2', glove: '#f2c14e', w: 'lance', mythic: 1, mouth: 'firm',
    draw(c, P) { capeSharp(c, '#0f8a7a', '#0a6a5e', '#f2c14e'); legs(c, P); backArm(c, P); torso(c, P, -5); coatFlaps(c, P);
      plate(c, '#eef2f6', '#c3ccd5', '#f2c14e', cc => { cc.fillStyle = '#f2c14e'; cc.beginPath(); cc.arc(0, -17, 2.8, 0, 7); cc.fill(); cc.fillStyle = '#eef2f6'; cc.beginPath(); cc.arc(1.1, -17.6, 2.3, 0, 7); cc.fill(); });
      belt(c, '#0f8a7a', '#f2c14e'); pauldronSharp(c, -1, '#f2c14e', '#0f8a7a'); pauldronSharp(c, 1, '#f2c14e', '#0f8a7a');
      c.beginPath(); c.arc(-11, -12, 7.4, 0, 7); fi(c, '#0f8a7a'); c.beginPath(); c.arc(-11, -12, 5.6, 0, 7); fi(c, '#f4f1e8', 1); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(-11, -12, 3.6, 0, 7); c.fill(); c.fillStyle = '#f4f1e8'; c.beginPath(); c.arc(-9.8, -12.7, 3, 0, 7); c.fill();
      head(c, P); knightHelm(c, '#eef2f6');
      c.save(); c.translate(0, -48); c.rotate(-0.25); c.beginPath(); c.arc(0, 0, 5.4, 0.55, Math.PI * 2 - 0.55); c.arc(2.8, -0.6, 4.3, Math.PI * 2 - 0.9, 0.9, true); c.closePath(); fi(c, '#f2c14e'); c.restore();
      c.beginPath(); rrp(c, -0.9, -45, 1.8, 3, 0.6); fi(c, '#f2c14e', 1);
      c.beginPath(); c.moveTo(-12.5, -33); c.quadraticCurveTo(-20, -30, -22, -20); c.quadraticCurveTo(-17, -26, -12, -29); c.closePath(); fi(c, '#0f8a7a'); } },
  caravan: { skin: 3, body: '#2f6f6a', bodyD: '#22524e', trim: '#f2c14e', pants: '#e8dcc0', boots: '#6b4a2a', sleeve: '#2f6f6a', glove: '#c98d62', w: 'purse', mythic: 1, mouth: 'smirk',
    pattern(c) { c.strokeStyle = '#f2c14e'; c.lineWidth = 0.9; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-7, -19 + k * 4.2); c.lineTo(7, -19 + k * 4.2); c.stroke(); } c.fillStyle = '#f2c14e'; for (const x of [-4, 0, 4]) { c.beginPath(); c.arc(x, -10.5, 1, 0, 7); c.fill(); } },
    draw(c, P) { capeSharp(c, '#c9772e', '#9a5520', '#f2c14e'); legs(c, P); backArm(c, P); torso(c, P, -4); coatFlaps(c, P);
      belt(c, '#6b4a2a', '#f2c14e'); scarfWrap(c, '#e8dcc0', '#b8a67e');
      head(c, P); beard(c, '#3a2a20'); turban(c, '#f4ecd8', '#cdbf9c', '#2bb3a0'); } },
  // Falconer: a desert hunter in leather and a teal hood, a hooded falcon perched on his shoulder
  falcon: { skin: 2, body: '#7a5534', bodyD: '#5a3d24', trim: '#c9a46b', pants: '#4a3a2a', boots: '#5b3a1a', sleeve: '#7a5534', glove: '#3a2a1a', w: 'longbow', mythic: 1, mouth: 'flat',
    pattern(c) { c.strokeStyle = '#c9a46b'; c.lineWidth = 0.7; for (let y = -19; y < -9; y += 2.4) { c.beginPath(); c.moveTo(-1.4, y); c.lineTo(1.4, y + 1.2); c.moveTo(1.4, y); c.lineTo(-1.4, y + 1.2); c.stroke(); }
      c.fillStyle = '#5a3d24'; c.beginPath(); rrp(c, -8, -12.6, 5, 4, 1); c.fill(); },
    draw(c, P) { capeSharp(c, '#2f6f6a', '#22524e', '#c9a46b'); legs(c, P); backArm(c, P); torso(c, P, -3); coatFlaps(c, P);
      belt(c, '#3a2a1a', '#c9a46b');
      c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-8, -21); c.lineTo(8, -10); c.stroke(); c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.8; c.stroke();
      head(c, P); beard(c, '#2a1d16'); hood(c, '#2f6f6a', '#22524e', '#c9a46b', 1, -46, false);
      falconBird(c, -13.5, -24); } },
  // Limit Break Sword Keeper: a battle-worn wanderer who has roamed for years: wild hair, torn cloak, patched coat
  keeper_lb: { skin: 0, body: '#3b3640', bodyD: '#27232b', trim: '#9a2a22', pants: '#2a2430', boots: '#3a2a22', greaves: '#6b6f78', sleeve: '#3b3640', glove: '#5a4636', w: 'keepsword', mythic: 1, mouth: 'firm', overhead: 1,
    pattern(c) { c.fillStyle = '#5a4e58'; c.fillRect(-7.4, -18.6, 4.2, 3.6); c.fillStyle = '#4a3a30'; c.fillRect(3.2, -12.4, 3.8, 3);
      c.strokeStyle = '#c9b89a'; c.lineWidth = 0.5; for (const [x, y] of [[-7.4, -18.6], [3.2, -12.4]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.8, y - 0.8); c.moveTo(x + 2, y); c.lineTo(x + 2.8, y - 0.8); c.stroke(); }
      c.strokeStyle = 'rgba(20,15,20,.6)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(5, -20); c.lineTo(3.4, -17.4); c.lineTo(5.6, -16.2); c.stroke(); },
    draw(c, P) { raggedCloak(c, '#3a2e30', '#241c1e'); scarfTail(c, '#b8281e', '#8a1a14'); legs(c, P); torso(c, P, -4); coatFlaps(c, P);
      c.strokeStyle = INK; c.lineWidth = 3.2; c.beginPath(); c.moveTo(-8.4, -21); c.lineTo(8.4, -9); c.stroke(); c.strokeStyle = '#5a3a24'; c.lineWidth = 2; c.stroke();
      for (const k of [0.3, 0.62]) { c.beginPath(); rrp(c, -8.4 + 16.8 * k - 1.6, -21 + 12 * k - 1.4, 3.2, 3, 0.8); fi(c, '#6b4a2f', 0.8); }
      belt(c, '#3a2a22', '#8a8f99'); pauldronSharp(c, -1, '#7a808a', '#5a3a2a');
      c.strokeStyle = 'rgba(30,25,30,.7)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-13, -20); c.lineTo(-10.6, -18.4); c.moveTo(-12, -17); c.lineTo(-10.2, -16.4); c.stroke();
      scarfWrap(c, '#b8281e', '#8a1a14'); head(c, P); hairWild(c, '#ece6dc', '#c0392b', '#d63a2a'); } },
  // Limit Break Sand King: a desert emperor in a deep-blue imperial robe and gold mantle, big beard and a royal shemagh
  wanderer_lb: { skin: 2, body: '#1f3f7a', bodyD: '#16305c', trim: '#f2c14e', pants: '#16305c', boots: '#5a3a1a', sleeve: '#1f3f7a', glove: '#f2c14e', w: 'bigblade', mythic: 1, mouth: 'firm',
    pattern(c) { c.fillStyle = '#f2c14e'; for (const [x, y] of [[-5, -18], [0, -15], [5, -18], [-5, -12], [5, -12], [0, -9]]) { c.beginPath(); c.moveTo(x, y - 1.6); c.lineTo(x + 1.3, y); c.lineTo(x, y + 1.6); c.lineTo(x - 1.3, y); c.closePath(); c.fill(); } },
    draw(c, P) { royalMantle(c, '#d9a441', '#a8771f', '#fff1b8'); legs(c, P); backArm(c, P);
      c.beginPath(); c.moveTo(-10, -9); c.lineTo(-13, 2.4); c.quadraticCurveTo(0, 4.6, 13, 2.4); c.lineTo(10, -9); c.closePath(); fi(c, P.bodyD);
      c.strokeStyle = '#f2c14e'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-12.6, 1.4); c.quadraticCurveTo(0, 3.6, 12.6, 1.4); c.stroke(); c.beginPath(); c.moveTo(0, -9); c.lineTo(0, 3.4); c.stroke();
      torso(c, P, -1.5); belt(c, '#f2c14e', '#c0392b');
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 8.6, -19.4, 5.6, 4, s * 0.35, 0, 7); fi(c, '#d9a441'); c.strokeStyle = '#a8771f'; c.lineWidth = 0.7; for (const d of [-1.4, 0.8]) { c.beginPath(); c.ellipse(s * 8.6, -19.4 + d, 4.4, 1.6, s * 0.35, 0.2, Math.PI - 0.2); c.stroke(); } }
      head(c, P); bigBeard(c, '#1e1712', '#3a2c22'); shemagh(c, '#f7f3ea', '#c0392b', '#f2c14e'); } },
  chef_lb: { skin: 1, body: '#7a1520', bodyD: '#5a0f17', trim: '#f2c14e', pants: '#2a1a1e', boots: '#1d1612', sleeve: '#7a1520', glove: '#f7f5ef', w: 'cleaver', mythic: 1, mouth: 'smirk',
    draw(c, P) { legs(c, P); backArm(c, P);
      // long royal coat down to the boots, gold edging
      c.beginPath(); c.moveTo(-9.8, -9); c.lineTo(-12.4, 1.6); c.lineTo(-1.4, 1.2); c.lineTo(-1, -9); c.closePath(); c.moveTo(1, -9); c.lineTo(1.4, 1.2); c.lineTo(12.4, 1.6); c.lineTo(9.8, -9); c.closePath(); c.fillStyle = P.bodyD; c.fill(); ink(c);
      c.strokeStyle = '#f2c14e'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-12.2, 0.8); c.lineTo(-1.5, 0.4); c.moveTo(1.5, 0.4); c.lineTo(12.2, 0.8); c.stroke();
      torso(c, P, -5);
      c.fillStyle = '#f2c14e'; for (const y of [-19.2, -15.8, -12.4, -9]) for (const x of [-2.7, 2.7]) { c.beginPath(); c.arc(x, y, 0.95, 0, 7); c.fill(); }
      c.beginPath(); c.moveTo(-8.6, -20); c.lineTo(-6, -20.8); c.lineTo(8.8, -7.6); c.lineTo(6.6, -6.4); c.closePath(); fi(c, '#f2c14e', 0.8);   // gold sash
      c.beginPath(); c.moveTo(-3.4, -21.6); c.quadraticCurveTo(0, -16.4, 3.4, -21.6); c.quadraticCurveTo(0, -19.6, -3.4, -21.6); fi(c, '#ffffff', 0.8);   // white cravat
      pauldronSharp(c, -1, '#f2c14e', '#fff3c4'); pauldronSharp(c, 1, '#f2c14e', '#fff3c4');
      head(c, P); mustache(c, '#3a2a20'); bangs(c, '#3a2a20', '#2a1d16', BANGS_SWEPT); toqueTall(c); } },
  chef: { skin: 1, body: '#f7f5ef', bodyD: '#d8d3c4', trim: '#f2c14e', pants: '#2a2a33', boots: '#1d1612', sleeve: '#f7f5ef', glove: '#f7f5ef', w: 'cleaver', mythic: 1, mouth: 'smirk',
    draw(c, P) { capeSharp(c, '#8a1c22', '#5e1218', '#f2c14e'); legs(c, P); backArm(c, P); torso(c, P, -4);
      c.beginPath(); rrp(c, -7.6, -15, 15.2, 13.4, 2.2); fi(c, '#ffffff'); c.strokeStyle = '#f2c14e'; c.lineWidth = 0.9; c.beginPath(); rrp(c, -6.6, -14, 13.2, 11.4, 1.6); c.stroke();
      c.beginPath(); rrp(c, -3.2, -10.5, 6.4, 3.6, 1); fi(c, '#e9e4d6', 0.7);
      c.fillStyle = '#f2c14e'; for (const y of [-20, -17.2]) for (const x of [-2.8, 2.8]) { c.beginPath(); c.arc(x, y, 0.9, 0, 7); c.fill(); }
      c.beginPath(); c.moveTo(-4.6, -21.6); c.lineTo(4.6, -21.6); c.lineTo(0, -16.6); c.closePath(); fi(c, '#c0392b', 0.9);
      pauldronSharp(c, -1, '#f2c14e', '#ffffff'); pauldronSharp(c, 1, '#f2c14e', '#ffffff');
      head(c, P); mustache(c, '#3a2a20'); bangs(c, '#3a2a20', '#2a1d16', BANGS_SWEPT); toque(c, '#f2c14e'); } },
  keeper: { skin: 0, body: '#e9ecf1', bodyD: '#c4cad3', trim: '#c0392b', pants: '#2a2230', boots: '#3a2a22', sleeve: '#c0392b', glove: '#3a2a22', w: 'keepsword', mythic: 1, mouth: 'firm',
    pattern(c) { c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(-2.2, -21); c.lineTo(2.2, -21); c.lineTo(0.8, -8); c.lineTo(-0.8, -8); c.closePath(); c.fill(); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(0, -16, 1.4, 0, 7); c.fill(); },
    draw(c, P) { capeSharp(c, '#b02a2a', '#7a1a1e', '#f2c14e'); legs(c, P); backArm(c, P); torso(c, P, -4);
      c.save(); c.translate(-9, -9); c.rotate(0.25); for (let k = 0; k < 3; k++) { c.beginPath(); rrp(c, -1.2 + k * 2.6, -10, 2, 11, 0.8); fi(c, ['#2b8fd6', '#a259e6', '#f2b705'][k], 0.7); } c.beginPath(); rrp(c, -2.4, 0, 9, 4, 1.4); fi(c, '#5a3a24', 0.8); c.restore();
      belt(c, '#3a2a22', '#f2c14e'); pauldronSharp(c, -1, '#cfd6dc', '#c0392b'); pauldronSharp(c, 1, '#cfd6dc', '#c0392b');
      head(c, P); hairWild(c, '#d63a2a', '#a12218', '#ff8a4a'); } },
  storm: { skin: 2, body: '#3a5066', bodyD: '#2a3a4c', trim: '#7fd8ff', pants: '#2a3440', boots: '#2a2228', sleeve: '#3a5066', glove: '#2a2228', w: 'stormbow', mythic: 1, mouth: 'firm',
    pattern(c) { c.strokeStyle = '#7fd8ff'; c.lineWidth = 1.3; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(2.4, -20.4); c.lineTo(-2.2, -14.6); c.lineTo(1.6, -14.2); c.lineTo(-2.6, -8.2); c.stroke(); c.lineJoin = 'round'; c.fillStyle = 'rgba(127,216,255,.25)'; c.fillRect(-9.6, -10.4, 19.2, 1.4); },
    draw(c, P) { capeSharp(c, '#24364a', '#18263a', '#7fd8ff'); quiver(c, '#3a2e26', '#7fd8ff'); legs(c, P); backArm(c, P); torso(c, P, -3);
      belt(c, '#2a2228', '#7fd8ff'); pauldronSharp(c, -1, '#5a6f86', '#7fd8ff'); pauldronSharp(c, 1, '#5a6f86', '#7fd8ff');
      head(c, P); bangs(c, '#1d2430', '#12171f', BANGS_SWEPT); hood(c, '#2e4258', '#1f2e40', '#4f7396', 2, -47, false);
      c.strokeStyle = '#bfe9ff'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(4, -44.5); c.lineTo(6.4, -41); c.lineTo(4.6, -40.6); c.lineTo(7, -37); c.stroke(); } },
  sunarch: { skin: 2, body: '#f4ead2', bodyD: '#d9c9a4', trim: '#f2b705', pants: '#c9a86a', boots: '#7a5a2a', sleeve: '#f4ead2', glove: '#c98d62', w: 'sunbow', mythic: 1, mouth: 'flat',
    pattern(c) { c.fillStyle = '#f2b705'; c.beginPath(); c.arc(0, -15.4, 2.6, 0, 7); c.fill(); c.strokeStyle = '#f2b705'; c.lineWidth = 0.8; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * 3.6, -15.4 + Math.sin(a) * 3.6); c.lineTo(Math.cos(a) * 5.2, -15.4 + Math.sin(a) * 5.2); c.stroke(); } c.fillStyle = '#c9a227'; c.fillRect(-0.7, -21, 1.4, 2.4); },
    draw(c, P) { capeSharp(c, '#e0a21a', '#b07a10', '#fff3c4'); quiver(c, '#8a5a2b', '#f2c14e'); legs(c, P); backArm(c, P); torso(c, P, -5); coatFlaps(c, P);
      belt(c, '#8a5a2b', '#f2c14e'); scarfWrap(c, '#f2c14e', '#c9a227'); pauldronSharp(c, -1, '#f2c14e', '#fff3c4'); pauldronSharp(c, 1, '#f2c14e', '#fff3c4');
      head(c, P); mustache(c, '#3a2a20'); bangs(c, '#3a2a20', '#2a1d16', BANGS_SWEPT); headband(c, '#f2c14e', '#e4572e'); } },
  wanderer: { skin: 2, body: '#b89a6e', bodyD: '#8f7550', trim: '#6b5434', pants: '#7a6448', boots: '#4a3626', sleeve: '#b89a6e', glove: '#6b5434', w: 'twin', mythic: 1, mouth: 'flat',
    pattern(c) { c.strokeStyle = 'rgba(80,60,40,.5)'; c.lineWidth = 0.8; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-8, -19 + k * 4); c.lineTo(8, -17 + k * 4); c.stroke(); } },
    draw(c, P) { capeSharp(c, '#9c825c', '#7a6244', '#5a4630'); legs(c, P); backArm(c, P); torso(c, P, -2);
      belt(c, '#4a3626', '#8f7550'); scarfWrap(c, '#d9c39a', '#a88f66');
      head(c, P); bangs(c, '#2a1d16', '#1a120d', BANGS_SWEPT); hood(c, '#a88f66', '#7a6244', '#5a4630', 1, -46, false); } },
  wanderer_tf: { skin: 2, body: '#fff3d6', bodyD: '#e0c98f', trim: '#f2b705', pants: '#c9a227', boots: '#7a5a2a', sleeve: '#fff3d6', glove: '#f2b705', w: 'flamesword', mythic: 1, mouth: 'firm',
    pattern(c) { c.fillStyle = '#f2b705'; c.beginPath(); c.moveTo(0, -20); c.lineTo(3.6, -14); c.lineTo(0, -8.4); c.lineTo(-3.6, -14); c.closePath(); c.fill(); c.strokeStyle = '#fff3c4'; c.lineWidth = 0.8; c.stroke(); },
    draw(c, P) { capeSharp(c, '#e0a21a', '#a8730f', '#fff3c4'); legs(c, P); backArm(c, P); torso(c, P, -5); coatFlaps(c, P);
      belt(c, '#7a5a2a', '#f2c14e'); pauldronSharp(c, -1, '#f2c14e', '#fff3c4'); pauldronSharp(c, 1, '#f2c14e', '#fff3c4');
      head(c, P); bangs(c, '#2a1d16', '#1a120d', BANGS_SWEPT); headband(c, '#f2c14e', '#e4572e');
      c.fillStyle = '#f2c14e'; for (const x of [-6, -2, 2, 6]) { c.beginPath(); c.moveTo(x - 1.8, -42); c.lineTo(x, -47.5); c.lineTo(x + 1.8, -42); c.closePath(); c.fill(); } } },
  breaker: { skin: 3, body: '#6b5a4a', bodyD: '#4f4236', trim: '#c9a66b', pants: '#4a3e34', boots: '#2e2620', sleeve: '#6b5a4a', glove: '#3a2e26', w: 'hammer', mythic: 1, mouth: 'firm',
    pattern(c) { c.fillStyle = 'rgba(40,30,22,.45)'; c.fillRect(-9.6, -20, 19.2, 2.2); c.fillRect(-9.6, -13, 19.2, 2.2); c.fillStyle = '#c9a66b'; c.beginPath(); c.arc(0, -15.4, 2.4, 0, 7); c.fill(); },
    draw(c, P) { capeSharp(c, '#5a4a3c', '#3e3228', '#c9a66b'); legs(c, P); backArm(c, P); torso(c, P, -1);
      belt(c, '#2e2620', '#c9a66b'); pauldronSharp(c, -1, '#8a7a6a', '#c9a66b'); pauldronSharp(c, 1, '#8a7a6a', '#c9a66b');
      head(c, P); beard(c, '#3a2a20'); bangs(c, '#3a2a20', '#2a1d16', BANGS_SWEPT); headband(c, '#8a7a6a', '#c9a66b'); } },
  astro: { skin: 2, body: '#1d2f6b', bodyD: '#14214d', trim: '#f2c14e', pants: '#14214d', boots: '#c9a227', sleeve: '#1d2f6b', glove: '#f2e6c0', w: 'lightbow', mythic: 1, mouth: 'flat',
    pattern(c) { c.strokeStyle = 'rgba(242,193,78,.6)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-7, -18); c.lineTo(-3, -14); c.lineTo(2, -16); c.lineTo(6, -11); c.stroke(); for (const [x, y] of [[-7, -18], [-3, -14], [2, -16], [6, -11], [-5, -8], [4, -5]]) star4(c, x, y, 1.4, '#ffe58a'); c.fillStyle = '#f2c14e'; c.fillRect(-0.8, -21, 1.6, 20); },
    draw(c, P) { capeSharp(c, '#121c45', '#0c1433', '#f2c14e'); legs(c, P); backArm(c, P); torso(c, P, -1.5);
      belt(c, '#f2c14e', '#ffe58a'); scarfWrap(c, '#f2e6c0', '#d9c48f'); head(c, P); beard(c, '#f4f1ea');
      hood(c, '#1d2f6b', '#14214d', '#f2c14e', -2, -47, true); star4(c, 0, -38.2, 2.4, '#ffe58a'); } }
};
/** a falcon perched on the shoulder, wearing a leather falconry hood (so no eyes show) */
function falconBird(c, x, y) {
  c.save(); c.translate(x, y);
  c.beginPath(); c.moveTo(-1, 3); c.lineTo(-4.4, 12); c.lineTo(-1, 11); c.lineTo(1.4, 12.6); c.lineTo(1.6, 4); c.closePath(); fi(c, '#6b4a2f', 0.9);   // tail
  c.beginPath(); c.ellipse(0, 0, 4.6, 6.6, -0.15, 0, 7); fi(c, '#8a5a32');                                                                       // body
  c.beginPath(); c.ellipse(1.1, 1.2, 2.6, 4.6, -0.15, 0, 7); fi(c, '#f0dcb4', 0.7);                                                              // pale breast
  c.strokeStyle = '#9a6a3a'; c.lineWidth = 0.6; for (const yy of [-1, 1.4, 3.6]) { c.beginPath(); c.moveTo(0, yy); c.quadraticCurveTo(1.2, yy + 0.8, 2.4, yy); c.stroke(); }
  c.beginPath(); c.moveTo(-4.2, -3); c.quadraticCurveTo(-6.6, 3, -3, 8); c.quadraticCurveTo(-1.8, 2, -1.6, -3); c.closePath(); fi(c, '#5a3d24', 0.8);  // folded wing
  c.beginPath(); c.arc(0.4, -7.2, 3.4, 0, 7); fi(c, '#8a5a32');                                                                                // head
  c.beginPath(); c.moveTo(-2.9, -7.6); c.quadraticCurveTo(-2.6, -11.4, 0.6, -11.2); c.quadraticCurveTo(3.8, -11, 3.6, -7.2); c.quadraticCurveTo(0.4, -6.2, -2.9, -7.6); c.closePath(); fi(c, '#3a2416', 0.8);   // leather hood
  c.fillStyle = '#c9a46b'; c.fillRect(-2.6, -7.9, 6, 0.9);
  c.beginPath(); c.moveTo(3.4, -7); c.quadraticCurveTo(6, -6.4, 5.2, -4.4); c.lineTo(3.4, -5.4); c.closePath(); fi(c, '#f2c14e', 0.7);              // hooked beak
  c.strokeStyle = '#f2c14e'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-0.6, 6.2); c.lineTo(-0.8, 7.8); c.moveTo(1.4, 6.2); c.lineTo(1.4, 7.8); c.stroke();   // talons on the shoulder
  c.restore();
}
/** a long travelling cloak behind the body with a torn, ragged hem */
function raggedCloak(c, col, dark) {
  c.save(); c.beginPath(); c.moveTo(-11, -22); c.quadraticCurveTo(-21, -10, -20.5, 2);
  for (const [x, y] of [[-17, -1.4], [-15, 4.4], [-11.4, 0.4], [-8, 5.4], [-4, 1], [-0.6, 5], [3.4, 0.4], [6.8, 5.6], [10.6, 0.8], [13.6, 4.6], [17, -1], [20.6, 3]]) c.lineTo(x, y);
  c.quadraticCurveTo(22, -10, 11, -22); c.closePath(); fi(c, col);
  c.clip(); c.fillStyle = dark; c.beginPath(); c.ellipse(15, -6, 8, 17, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.8; for (const x of [-12, -3, 8]) { c.beginPath(); c.moveTo(x, -18); c.lineTo(x - 1, 2); c.stroke(); }
  c.restore();
}
/** a full beard from the cheeks down over the chest, with a moustache */
function bigBeard(c, col, light) {
  c.beginPath(); c.moveTo(-10.4, -29); c.quadraticCurveTo(-11.6, -18, -5, -11.6); c.quadraticCurveTo(0, -8.4, 5, -11.6); c.quadraticCurveTo(11.6, -18, 10.4, -29); c.quadraticCurveTo(7, -23, 0, -23.6); c.quadraticCurveTo(-7, -23, -10.4, -29); c.closePath(); fi(c, col);
  c.strokeStyle = light; c.lineWidth = 0.7; for (const x of [-5, -1.8, 1.4, 4.4]) { c.beginPath(); c.moveTo(x, -21); c.quadraticCurveTo(x + 0.5, -16, x * 0.6, -11.4); c.stroke(); }
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -25.6); c.quadraticCurveTo(s * 4, -27.4, s * 7.4, -24.2); c.quadraticCurveTo(s * 4, -24.8, 0, -24.2); c.closePath(); fi(c, col, 0.8); }
}
/** a red-and-white checked shemagh over the head, falling to the shoulders, held by a double agal cord */
function shemagh(c, cloth, check, cord) {
  const checks = path => { c.save(); path(); c.clip(); c.strokeStyle = check; c.lineWidth = 0.85; for (let k = -40; k <= 40; k += 2.8) { c.beginPath(); c.moveTo(k, -56); c.lineTo(k + 34, -10); c.moveTo(k, -56); c.lineTo(k - 34, -10); c.stroke(); } c.restore(); };
  for (const s of [-1, 1]) {
    const drape = () => { c.beginPath(); c.moveTo(s * 12.8, -33); c.quadraticCurveTo(s * 16.6, -23, s * (s < 0 ? 14.4 : 15.4), s < 0 ? -15 : -12.6); c.lineTo(s * 8.6, -16.6); c.quadraticCurveTo(s * 10.4, -24, s * 9.8, -30.4); c.closePath(); };
    drape(); fi(c, cloth); checks(drape); drape(); ink(c, 1);
  }
  const dome = () => { c.beginPath(); c.moveTo(-12.9, -30.8); c.bezierCurveTo(-14.8, -45, -6, -50.8, 0, -50.8); c.bezierCurveTo(6, -50.8, 14.8, -45, 12.9, -30.8); c.quadraticCurveTo(0, -34.8, -12.9, -30.8); c.closePath(); };
  dome(); fi(c, cloth); checks(dome); dome(); ink(c);
  c.fillStyle = 'rgba(25,15,30,.55)'; c.beginPath(); c.moveTo(-12.4, -30.9); c.quadraticCurveTo(0, -34.4, 12.4, -30.9); c.quadraticCurveTo(0, -31.6, -12.4, -30.9); c.fill();
  for (const y of [-42, -39.2]) { c.beginPath(); c.ellipse(0, y, 12.6, 2.4, 0, Math.PI * 0.98, Math.PI * 2.02); c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2; c.strokeStyle = cord; c.stroke(); }
}
/** a wide royal mantle that falls to the ground behind the body, with a gold hem (Limit Break kings) */
function royalMantle(c, col, dark, trim) {
  c.save(); c.beginPath(); c.moveTo(-11, -22); c.quadraticCurveTo(-23, -8, -21, 4.5); c.quadraticCurveTo(-10, 7.5, 0, 5.4); c.quadraticCurveTo(10, 7.5, 21, 4.5); c.quadraticCurveTo(23, -8, 11, -22); c.closePath(); fi(c, col);
  c.clip(); c.fillStyle = dark; c.beginPath(); c.ellipse(15, -6, 8, 17, 0, 0, 7); c.fill(); c.restore();
  c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-21, 4.5); c.quadraticCurveTo(-10, 7.5, 0, 5.4); c.quadraticCurveTo(10, 7.5, 21, 4.5); c.stroke();
  c.strokeStyle = trim; c.lineWidth = 1.8; c.stroke();
}
/** soft fur collar over the shoulders with a gem clasp */
function furCollar(c, col, gem) {
  c.beginPath(); c.ellipse(0, -21.4, 11, 3.8, 0, 0, 7); fi(c, col);
  c.strokeStyle = 'rgba(160,150,130,.6)'; c.lineWidth = 0.6; for (let x = -8; x <= 8; x += 2.6) { c.beginPath(); c.moveTo(x, -23.6); c.lineTo(x + 0.6, -19.6); c.stroke(); }
  c.beginPath(); c.moveTo(0, -22.6); c.lineTo(1.8, -20.6); c.lineTo(0, -18.6); c.lineTo(-1.8, -20.6); c.closePath(); fi(c, gem, 0.8);
}
/** a gold crown: a band with five points and a diamond-cut gem (tall: a raised centre spike) */
function crown(c, y, gold, gem, tall) {
  c.beginPath(); c.moveTo(-9.5, y + 5); c.lineTo(-10, y - 3); c.lineTo(-6.6, y + 0.6); c.lineTo(-4.4, y - 5); c.lineTo(-2, y + 0.4); c.lineTo(0, y - (tall ? 10 : 6.5)); c.lineTo(2, y + 0.4); c.lineTo(4.4, y - 5); c.lineTo(6.6, y + 0.6); c.lineTo(10, y - 3); c.lineTo(9.5, y + 5); c.closePath(); fi(c, gold);
  c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(-8.4, y + 3.6); c.lineTo(-8.6, y - 0.6); c.lineTo(-6.8, y + 1.6); c.closePath(); c.fill();
  c.beginPath(); rrp(c, -9.6, y + 2.6, 19.2, 2.8, 1); fi(c, shade(gold, 0.85), 0.9);
  c.beginPath(); c.moveTo(0, y - 1.6); c.lineTo(2, y + 1.2); c.lineTo(0, y + 3.8); c.lineTo(-2, y + 1.2); c.closePath(); fi(c, gem, 0.8);
  for (const x of [-4.4, 4.4]) { c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 1, y - 3.6); c.lineTo(x, y - 2.2); c.lineTo(x - 1, y - 3.6); c.closePath(); fi(c, gem, 0.6); }
}
/** tall pleated chef's hat with a wide gold band (Feast Master) */
function toqueTall(c) {
  c.beginPath(); c.moveTo(-9.6, -40); c.lineTo(-11.6, -58); c.quadraticCurveTo(-12, -66, -4, -66); c.quadraticCurveTo(0, -70, 4, -66); c.quadraticCurveTo(12, -66, 11.6, -58); c.lineTo(9.6, -40); c.closePath(); fi(c, '#ffffff');
  c.strokeStyle = 'rgba(180,185,200,.8)'; c.lineWidth = 0.8; for (const x of [-5, 0, 5]) { c.beginPath(); c.moveTo(x * 0.9, -42); c.lineTo(x * 1.15, -62); c.stroke(); }
  c.beginPath(); rrp(c, -10.4, -42.5, 20.8, 6.4, 1.6); fi(c, '#f2c14e'); c.fillStyle = '#c9a227'; c.fillRect(-10.4, -39.2, 20.8, 1.2);
  c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(0, -42.2); c.lineTo(2.2, -39.4); c.lineTo(0, -36.6); c.lineTo(-2.2, -39.4); c.closePath(); c.fill();
}
/** a healed battle scar diagonally across the cheek, with stitch marks (drawn on top of the cached sprite) */
function heroScar(c) {
  c.save(); c.lineCap = 'round';
  c.strokeStyle = 'rgba(120,40,30,.9)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-8.2, -31); c.quadraticCurveTo(-6.2, -28.4, -3.6, -25.2); c.stroke();
  c.strokeStyle = 'rgba(255,210,190,.6)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-7.8, -31.2); c.quadraticCurveTo(-5.9, -28.7, -3.4, -25.6); c.stroke();
  c.strokeStyle = 'rgba(110,35,25,.85)'; c.lineWidth = 0.7;
  for (const [x, y] of [[-7.4, -29.9], [-6.1, -28.2], [-4.8, -26.6]]) { c.beginPath(); c.moveTo(x - 1.3, y + 0.8); c.lineTo(x + 1.3, y - 0.8); c.stroke(); }
  c.restore();
}
const HSPR = {};
function heroSprite(u) {
  if (HSPR[u.id]) return HSPR[u.id];
  const S = 6, cv = document.createElement('canvas'); cv.width = 72 * S; cv.height = 70 * S;
  const c = cv.getContext('2d'); c.scale(S, S); c.translate(36, 62);
  const P = HEROES[u.id]; Shared.SHG = shadeGrad(c); P.draw(c, P); Shared.SHG = null;
  HSPR[u.id] = cv; return cv;
}
// live weapons with outlines
function heroWeapon(c, w, t, st) {
  switch (w) {
    case 'sword': c.beginPath(); c.moveTo(1, -1.6); c.lineTo(17, -1.2); c.lineTo(20, 0); c.lineTo(17, 1.2); c.lineTo(1, 1.6); c.closePath(); fi(c, '#e9eef2', 1.1); c.strokeStyle = '#b9c3cb'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(2, 0); c.lineTo(17, 0); c.stroke();
      c.beginPath(); rrp(c, -0.6, -4.8, 2.2, 9.6, 0.8); fi(c, '#d9a63a', 1); c.beginPath(); rrp(c, -5, -1.2, 4.8, 2.4, 0.8); fi(c, '#6b4423', 1); c.beginPath(); c.arc(-5.6, 0, 1.5, 0, 7); fi(c, '#d9a63a', 0.9); break;
    case 'keepsword': { const sw = (st && st.sword) || 0, col = SWORDS[sw].col; const glow = sw >= 1;
      c.beginPath(); rrp(c, -6, -1.3, 7, 2.6, 1); fi(c, '#3a2a20', 0.9); c.beginPath(); c.ellipse(1.6, 0, 1.6, 4.6, 0, 0, 7); fi(c, '#f2c14e', 0.9);
      if (glow) { const gg = c.createLinearGradient(2, 0, 30, 0); gg.addColorStop(0, col + 'aa'); gg.addColorStop(1, col + '00'); c.fillStyle = gg; c.beginPath(); c.ellipse(16, 0, 16, 5 + sw, 0, 0, 7); c.fill(); }
      c.beginPath(); c.moveTo(3, -2.2); c.lineTo(26, -1.6); c.lineTo(30.5, 0); c.lineTo(26, 1.6); c.lineTo(3, 2.2); c.closePath(); fi(c, sw ? shade(col, 1.15) : '#dfe5ea', 1.1);
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(4, -0.5, 21, 0.9); c.fillStyle = shade(col, 0.6); c.beginPath(); c.arc(1.6, 0, 1.1, 0, 7); c.fill();
      if (sw >= 2) { c.fillStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < sw; k++) { const q = (t * 1.5 + k / sw) % 1; c.beginPath(); c.arc(6 + q * 22, Math.sin(t * 9 + k) * 3, 0.9, 0, 7); c.fill(); } }
      break; }
    case 'hammer': { c.beginPath(); rrp(c, -6, -1.6, 30, 3.2, 1.4); fi(c, '#5a3a24', 1); c.fillStyle = '#c9a66b'; c.fillRect(-2, -1.8, 1.6, 3.6);
      c.save(); c.translate(24, 0); c.beginPath(); rrp(c, -7, -9, 14, 18, 2.4); fi(c, '#7d8794', 1.2); const hg = c.createLinearGradient(-7, 0, 7, 0); hg.addColorStop(0, 'rgba(255,255,255,.45)'); hg.addColorStop(1, 'rgba(40,50,60,.25)'); c.fillStyle = hg; c.beginPath(); rrp(c, -6, -8, 12, 16, 2); c.fill();
      c.fillStyle = '#c9a66b'; c.fillRect(-7.4, -2, 14.8, 4); c.restore(); break; }
    case 'purse': { c.beginPath(); c.ellipse(5.5, 2.4, 5, 5.4, 0, 0, 7); fi(c, '#8a5a2b', 1); c.beginPath(); c.ellipse(5.5, -2.8, 3, 1.3, 0, 0, 7); fi(c, '#6b4423', 0.8);
      c.strokeStyle = '#f2c14e'; c.lineWidth = 1; c.beginPath(); c.moveTo(2.6, -2.2); c.lineTo(8.4, -2.2); c.stroke();
      c.beginPath(); c.arc(9.4, -5, 2.3, 0, 7); fi(c, '#f2c14e', 0.8); c.beginPath(); c.arc(6.4, -6.4, 2, 0, 7); fi(c, '#ffd75e', 0.8); break; }
    case 'cleaver': { c.beginPath(); rrp(c, -5, -1.4, 12, 2.8, 1.2); fi(c, '#5a3a24', 1); c.fillStyle = '#f2c14e'; c.fillRect(-1, -1.6, 1.2, 3.2); c.fillRect(3, -1.6, 1.2, 3.2);
      c.save(); c.rotate(-0.1); const pulse = 0.5 + 0.5 * Math.sin(t * 5); c.fillStyle = 'rgba(255,240,190,' + (0.18 + pulse * 0.2) + ')'; c.beginPath(); rrp(c, 3, -14, 26, 18, 4); c.fill();
      c.beginPath(); c.moveTo(6, -12); c.lineTo(28, -12); c.quadraticCurveTo(30, -2, 27, 2.4); c.lineTo(6, 2.4); c.closePath(); fi(c, '#dfe5ea', 1.1);
      const bg = c.createLinearGradient(0, -12, 0, 2.4); bg.addColorStop(0, 'rgba(255,255,255,.65)'); bg.addColorStop(1, 'rgba(120,130,145,.25)'); c.fillStyle = bg; c.beginPath(); c.moveTo(6.6, -11.4); c.lineTo(27.4, -11.4); c.quadraticCurveTo(29, -3, 26.6, 1.8); c.lineTo(6.6, 1.8); c.closePath(); c.fill();
      c.beginPath(); rrp(c, 6, -13, 22, 2.8, 1); fi(c, '#f2c14e', 0.9); c.beginPath(); c.arc(10, -7, 1.8, 0, 7); fi(c, '#5a3a24', 0.7);
      c.strokeStyle = '#ffffff'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(8, 1.4); c.lineTo(26.6, 1.4); c.stroke(); c.restore(); break; }
    case 'rock': c.beginPath(); c.ellipse(1.6, -0.4, 3, 2.6, 0.3, 0, 7); fi(c, '#9a9a9a', 1); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(0.8, -1.4, 0.9, 0, 7); c.fill(); break;
    case 'crossbow': c.beginPath(); rrp(c, -5, -1.4, 18, 2.8, 0.8); fi(c, '#6b4423', 1); c.beginPath(); c.moveTo(13, -9); c.quadraticCurveTo(8.6, 0, 13, 9); ink(c, 3.2); c.strokeStyle = '#4a4f5a'; c.lineWidth = 1.8; c.stroke(); c.strokeStyle = '#eee'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(13, -8.6); c.lineTo(5, 0); c.lineTo(13, 8.6); c.stroke();
      c.beginPath(); c.moveTo(5, -0.6); c.lineTo(17, -0.6); c.lineTo(19.5, 0); c.lineTo(17, 0.6); c.lineTo(5, 0.6); c.closePath(); fi(c, '#cfd6dc', 0.7); c.beginPath(); rrp(c, -2, 1.2, 2.2, 3.6, 0.6); fi(c, '#4a3a2a', 0.8); break;
    case 'musket': c.beginPath(); c.moveTo(-7, 1.8); c.lineTo(-1, -0.6); c.lineTo(10, -1.1); c.lineTo(10, 1.4); c.lineTo(-1, 1.8); c.lineTo(-6, 4.2); c.closePath(); fi(c, '#7a4a2a', 1); c.beginPath(); rrp(c, 6, -1.6, 20, 2.2, 0.8); fi(c, '#4a4f5a', 1); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(7, -1.4, 18, 0.6);
      c.beginPath(); c.moveTo(25.5, -1.2); c.lineTo(32, -0.6); c.lineTo(25.5, 0.2); c.closePath(); fi(c, '#e9eef2', 0.8); c.fillStyle = '#d9a63a'; c.fillRect(9, -2, 1.2, 3); c.fillRect(17, -2, 1.2, 3); c.beginPath(); c.arc(2, 1.8, 1.6, 0, Math.PI); ink(c, 1); break;
    case 'rifle': c.beginPath(); c.moveTo(-8, 2.4); c.lineTo(-1, -1); c.lineTo(12, -1.6); c.lineTo(12, 2); c.lineTo(-1, 2.4); c.lineTo(-7, 5); c.closePath(); fi(c, '#4a2a1a', 1); c.beginPath(); rrp(c, 8, -2.4, 26, 3.4, 1); fi(c, '#2e2a30', 1.1); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(9, -2.2, 24, 0.8);
      for (const x of [12, 20, 28]) { c.beginPath(); rrp(c, x, -2.9, 1.8, 4.4, 0.5); fi(c, '#d9a63a', 0.6); } c.beginPath(); rrp(c, 31, -3, 4, 4.6, 1); fi(c, '#d9a63a', 0.9);
      c.beginPath(); rrp(c, 6, -6.2, 11, 2.8, 1.2); fi(c, '#3a3036', 0.9); c.beginPath(); c.arc(17.2, -4.8, 1.5, 0, 7); fi(c, '#9fd8ff', 0.7); c.beginPath(); rrp(c, 8, -3.6, 1.2, 1.4, 0.3); fi(c, '#3a3036', 0.6); break;
    case 'dagger': c.beginPath(); c.moveTo(1, -1.3); c.quadraticCurveTo(7, -2.2, 11.5, 0); c.quadraticCurveTo(7, 1.4, 1, 1.3); c.closePath(); fi(c, '#e9eef2', 1); c.beginPath(); rrp(c, -0.4, -2.8, 1.8, 5.6, 0.6); fi(c, '#8a6a3b', 0.9); c.beginPath(); rrp(c, -4.4, -1, 4, 2, 0.6); fi(c, '#5b3a1a', 0.9); break;
    case 'katana': c.beginPath(); c.moveTo(1.5, -1); c.quadraticCurveTo(14, -2, 25, -6.5); c.lineTo(25.6, -5.2); c.quadraticCurveTo(14, -0.4, 1.5, 1); c.closePath(); fi(c, '#eef2f6', 1); c.strokeStyle = '#b9c3cb'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(3, 0.2); c.quadraticCurveTo(14, -0.6, 24.6, -5); c.stroke();
      c.beginPath(); c.ellipse(1, 0, 1.2, 2.8, 0, 0, 7); fi(c, '#f2c14e', 0.9); c.beginPath(); rrp(c, -6.6, -1.2, 6.6, 2.4, 0.8); fi(c, '#1d1612', 0.9); c.strokeStyle = '#c0392b'; c.lineWidth = 0.6; for (let x = -6; x < 0; x += 1.6) { c.beginPath(); c.moveTo(x, -1.1); c.lineTo(x + 0.8, 1.1); c.stroke(); } break;
    case 'flamesword': { const f = k => Math.sin(t * 16 + k) * 1.2;
      c.fillStyle = 'rgba(255,140,40,.45)'; c.beginPath(); c.moveTo(1, -5); c.quadraticCurveTo(16, -9 + f(0), 32, -2 + f(1)); c.quadraticCurveTo(16, 7 + f(2), 1, 5); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(2, -2.8); c.lineTo(27, -2); c.lineTo(32, 0); c.lineTo(27, 2); c.lineTo(2, 2.8); c.closePath(); fi(c, '#3a3036', 1.1);
      c.strokeStyle = '#ff8a1f'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(3, -2.4); c.lineTo(27, -1.7); c.lineTo(31.4, 0); c.lineTo(27, 1.7); c.lineTo(3, 2.4); c.stroke(); c.strokeStyle = '#ffd166'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(4, 0); c.lineTo(28, 0); c.stroke();
      for (let k = 0; k < 5; k++) { const p = (t * 1.6 + k / 5) % 1, x = 6 + k * 5; c.fillStyle = 'rgba(255,' + Math.round(200 - p * 120) + ',60,' + (1 - p) + ')'; c.beginPath(); c.arc(x, -3 - p * 7, 1.6 * (1 - p) + 0.5, 0, 7); c.fill(); }
      c.beginPath(); c.moveTo(0, -6); c.lineTo(3, -3); c.lineTo(3, 3); c.lineTo(0, 6); c.lineTo(-1.2, 0); c.closePath(); fi(c, '#f2a33a', 1); c.beginPath(); rrp(c, -6.4, -1.4, 6.2, 2.8, 0.8); fi(c, '#2a1a14', 0.9); c.beginPath(); c.arc(-7.2, 0, 1.8, 0, 7); fi(c, '#c0392b', 0.9); break; }
    case 'twin': for (const s of [-1, 1]) { c.save(); c.rotate(s * 0.32); c.beginPath(); c.moveTo(1, -1.3); c.quadraticCurveTo(10, -2.4, 15, 0); c.quadraticCurveTo(10, 1.2, 1, 1.3); c.closePath(); fi(c, '#e9eef2', 1); c.beginPath(); rrp(c, -0.4, -3.2, 1.8, 6.4, 0.6); fi(c, '#2fb5a5', 0.9); c.restore(); } break;
    case 'bigblade': c.beginPath(); c.moveTo(1, -2); c.quadraticCurveTo(14, -3.4, 24, -11); c.quadraticCurveTo(20, -1, 1, 2.2); c.closePath(); fi(c, '#eef2f6', 1.2); c.strokeStyle = '#f2c14e'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(3, 0); c.quadraticCurveTo(13, -1.4, 21, -8); c.stroke();
      c.beginPath(); c.moveTo(-0.6, -5); c.quadraticCurveTo(2.6, 0, -0.6, 5); c.lineTo(1.6, 5); c.quadraticCurveTo(4, 0, 1.6, -5); c.closePath(); fi(c, '#f2c14e', 1); c.beginPath(); rrp(c, -5.4, -1.3, 5, 2.6, 0.8); fi(c, '#9b2335', 1); c.beginPath(); c.moveTo(-5.8, 0); c.quadraticCurveTo(-8, 3, -7, 6.5); ink(c, 1.4); c.strokeStyle = '#c0392b'; c.lineWidth = 0.8; c.stroke(); break;
    case 'bow': case 'longbow': case 'firebow': case 'stormbow': case 'lightbow': case 'sunbow': {
      const R = w === 'longbow' || w === 'sunbow' ? 15 : 12, col = { bow: '#8a5a2b', longbow: '#6b4423', firebow: '#5b2a1a', stormbow: '#c7d2f0', lightbow: '#bfe9ff', sunbow: '#f2c14e' }[w];
      if (w === 'sunbow') { c.strokeStyle = 'rgba(255,220,120,.45)'; c.lineWidth = 5; c.beginPath(); c.arc(-4, 0, R, -1.2, 1.2); c.stroke(); for (const s of [-1, 1]) { c.save(); c.translate(-4 + Math.cos(1.2) * R, s * Math.sin(1.2) * R); c.fillStyle = '#ffd86b'; c.beginPath(); c.moveTo(0, 0); c.lineTo(3, s * 3); c.lineTo(-1, s * 1); c.closePath(); c.fill(); c.restore(); } }
      if (w === 'lightbow') { c.strokeStyle = 'rgba(150,220,255,.45)'; c.lineWidth = 5; c.beginPath(); c.arc(-4, 0, R, -1.2, 1.2); c.stroke(); }
      c.beginPath(); c.arc(-4, 0, R, -1.2, 1.2); c.lineWidth = 3.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = col; c.stroke();
      const ex = -4 + Math.cos(1.2) * R, ey = Math.sin(1.2) * R;
      c.strokeStyle = '#f4f1ea'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(ex, -ey); c.lineTo(ex, ey); c.stroke();
      c.beginPath(); rrp(c, R - 6, -2.2, 2.6, 4.4, 0.8); fi(c, w === 'stormbow' ? '#5fe0d0' : '#c0392b', 0.8);
      const tip = w === 'firebow' ? '#ff8a1f' : w === 'stormbow' ? '#5fe0d0' : w === 'lightbow' || w === 'sunbow' ? '#ffe58a' : '#cfd6dc';
      c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(ex - 1, 0); c.lineTo(R + 3, 0); c.stroke(); c.strokeStyle = '#c9a37a'; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.moveTo(R + 6, 0); c.lineTo(R + 2, -2.4); c.lineTo(R + 2, 2.4); c.closePath(); fi(c, tip, 0.8);
      if (w === 'firebow') { const f = Math.sin(t * 18) * 0.8; c.fillStyle = '#ff8a1f'; c.beginPath(); c.arc(R + 6, 0, 2.6 + f * 0.4, 0, 7); c.fill(); c.fillStyle = '#ffd166'; c.beginPath(); c.arc(R + 6, 0, 1.3, 0, 7); c.fill(); }
      if (w === 'stormbow' && Math.sin(t * 15) > 0) { c.strokeStyle = '#bfe9ff'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(ex, -ey); c.lineTo(ex + 3, -ey - 3); c.lineTo(ex + 1, -ey - 4); c.lineTo(ex + 4, -ey - 7); c.stroke(); }
      break;
    }
  }
}
/** a raised arm from the shoulder to the hands (overhead stance) */
function ohArm(c, sx, sy, hx, hy, col) {
  c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 6.2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(hx, hy); c.stroke();
  c.strokeStyle = col; c.lineWidth = 4.2; c.stroke(); c.lineCap = 'butt';
}
function drawHero(c, u, x, y, s, st) {
  const P = HEROES[u.id], t = st.t || 0, a = st.a || 0;
  c.save();
  const ang = pose(c, x, y, s * 0.92, st, 12);
  c.translate(0, -Math.abs(Math.sin(t * 3.2 + x)) * 1.2);
  if (u.tier >= 4) { Shared.OUT = false; mythAura(c, u, t); if (u.id === 'astro') { c.save(); c.translate(0, -24); c.rotate(t * 0.8); c.strokeStyle = '#f2c14e'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, 22, 8, 0.4, 0, 7); c.stroke(); c.rotate(-t * 1.6); c.beginPath(); c.ellipse(0, 0, 20, 7, -0.6, 0, 7); c.stroke(); for (let k = 0; k < 4; k++) { const aa = t * 2 + k * 1.57; c.fillStyle = '#ffe58a'; c.beginPath(); c.arc(Math.cos(aa) * 21, Math.sin(aa) * 7.5, 1.7, 0, 7); c.fill(); } c.restore(); } }
  if (st.ult > 0) { const q = st.ult; c.fillStyle = 'rgba(' + (u.tier >= 4 ? '255,215,110' : '200,150,255') + ',' + Math.min(0.7, q) + ')'; c.beginPath(); c.ellipse(0, -24, 20 + (1 - q) * 10, 30 + (1 - q) * 10, 0, 0, 7); c.fill(); }
  // two-handed overhead stance (Ronin): the far arm goes behind the body, the sword swings down from above the head
  let oh = null;
  if (P.overhead) {
    const sw = a > 0 ? -1.2 + (1 - a) * 2 : -1.2 + Math.sin(t * 2.4) * 0.05, R = 19, hx = 6.5 + Math.cos(sw) * R, hy = -19 + Math.sin(sw) * R;
    oh = { sw, hx, hy, tilt: a > 0 ? -0.95 * a : -0.95 };
    ohArm(c, -6.8, -17, hx, hy, P.sleeve);
  }
  c.drawImage(heroSprite(u), -36, -62, 72, 70);
  if (oh) {
    ohArm(c, 7.4, -17, oh.hx, oh.hy, P.sleeve);
    c.save(); c.translate(oh.hx, oh.hy); c.rotate(oh.sw + oh.tilt); heroWeapon(c, P.w, t, st); c.beginPath(); c.arc(0, 0, 2.6, 0, 7); fi(c, P.glove, 1.1); c.beginPath(); c.arc(-2.6, 0.4, 2.4, 0, 7); fi(c, P.glove, 1.1); c.restore();
    if (st.scar) heroScar(c);
    c.restore(); return;
  }
  if (st.scar) heroScar(c);   // Limit Break Sword Keeper: a battle scar across the cheek
  if (a > 0.25 && u.id !== 'astro') { c.fillStyle = '#5a1e14'; c.beginPath(); c.ellipse(0.6, -24.6, 1.7, 1.4, 0, 0, 7); c.fill(); c.fillStyle = '#ff7b8a'; c.beginPath(); c.ellipse(0.6, -24.1, 1, 0.6, 0, 0, 7); c.fill(); }
  // front arm + weapon
  c.save(); c.translate(7.6, -16.5);
  let wa;
  if (u.melee) wa = a > 0 ? -1.3 + (1 - a) * 2.4 : -0.45;
  else wa = a > 0 || st.aim ? aimOf(ang) : 0;
  c.rotate(wa * 0.5);
  c.beginPath(); c.ellipse(1, 2.4, 2.7, 4.2, -0.5, 0, 7); fi(c, P.sleeve);
  c.translate(2.8, 5.2); c.rotate(wa * 0.5);
  if (u.id === 'lance') {
    const glow = 0.5 + 0.5 * Math.sin(t * 5);
    c.fillStyle = 'rgba(255,233,160,' + (0.35 + glow * 0.3) + ')'; c.beginPath(); c.ellipse(30, 0, 9, 3.5, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-6, -1.2); c.lineTo(27, -1); c.lineTo(27, 1); c.lineTo(-6, 1.2); c.closePath(); fi(c, '#f2e6c0', 1);
    c.beginPath(); c.moveTo(36, 0); c.lineTo(27, -3.6); c.lineTo(27, 3.6); c.closePath(); fi(c, '#fff3c4', 1);
    c.beginPath(); c.moveTo(5, -1); c.lineTo(15, -1); c.lineTo(11, -8); c.closePath(); fi(c, '#0f8a7a', 1);
  } else heroWeapon(c, P.w, t, st);
  c.beginPath(); c.arc(0, 0, 2.5, 0, 7); fi(c, P.glove, 1.1);
  c.restore();
  c.restore();
}
// ==HEROES END==

export { HEROES, INK, cel, drawHero, fi, ink };
