// Limit Break gallery: each base Mythic (left) next to its Limit Break form (right), animated time frozen at T.
import { UNITS, UIDX } from '../../src/core/game';
import { drawGroup } from '../../src/render/classic/art.js';
import { drawLBForm, LB_FORMS } from '../../src/render/classic/limitbreak.js';
const T = +(new URLSearchParams(location.search).get('t') || 1.3);
const ids = ['jewel', 'keeper', 'ink3', 'wanderer', 'chef'], baseName = { jewel: 'Crystal Dragon Lv 10', keeper: 'Sword Keeper (Sun Sword)', ink3: 'Ink Titan', wanderer: 'Sand King', chef: 'Grand Chef' };
const cv = document.getElementById('c'), S = 2, colW = 300, rowH = 250, W = colW * 2 + 40, H = rowH * ids.length + 20;
cv.width = W * S; cv.height = H * S; cv.style.width = W + 'px'; const c = cv.getContext('2d'); c.scale(S, S);
c.fillStyle = '#e9d6a8'; c.fillRect(0, 0, W, H);
ids.forEach((id, r) => {
  const u = UNITS[UIDX(id)], F = LB_FORMS[id], y0 = 10 + r * rowH;
  for (const k of [0, 1]) { c.fillStyle = k ? 'rgba(60,20,20,.10)' : 'rgba(0,0,0,.05)'; c.beginPath(); c.roundRect(20 + k * (colW + 0), y0, colW - 10, rowH - 12, 14); c.fill(); }
  const st = { t: T, ang: 0, a: 0, melee: u.melee, sp: 0, ult: 0, ...F.base };
  c.save(); drawGroup(c, u, 1, 20 + colW / 2 - 5, y0 + 150, st); c.restore();
  // Limit Break: red ring + aura like on the board, then the form
  const x = 20 + colW + colW / 2 - 5, y = y0 + 150;
  const g = c.createRadialGradient(x, y - 10, 10, x, y - 10, 95); g.addColorStop(0, 'rgba(255,46,46,.45)'); g.addColorStop(1, 'rgba(255,46,46,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y - 10, 80, 98, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,46,46,.95)'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + 42, 52, 16, 0, 0, 7); c.stroke();
  c.save(); c.shadowColor = 'rgba(255,40,40,.9)'; c.shadowBlur = 16 * S; drawLBForm(c, u, x, y, st); c.restore();
  c.fillStyle = '#2a1d16'; c.font = '600 15px sans-serif'; c.textAlign = 'center';
  c.fillText(baseName[id], 20 + colW / 2 - 5, y0 + 26); c.fillStyle = '#9a1a1a'; c.fillText(F.name + ' (Limit Break)', x, y0 + 26);
});
document.title = 'ready';
