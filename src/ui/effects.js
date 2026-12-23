import { CH, CW, H, UIDX, UNITS, W, cellCenter, isBoss, modOf, pathPos } from '../core/game';
import { Shared } from '../state/shared';
import { roulPrev } from './app.js';
import { $, ctx, cv, rr, toast } from './dom.js';
import { drawUnit, pillText } from '../render/classic/art.js';

/* ==ANIM== feedback animations: recruit trails, pop-ins, NEW tags, merges, Mythic forging, roulette flights,
   sliding moves, selling into coins, juice bursts, wave and boss banners, and optional sound effects (no music).
   Everything here is cosmetic: it never changes the game state, so it is safe in team play too. */
const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
const ACOL = ['#ffffff', '#4fc3f7', '#c084ff', '#f2c14e', '#ff7a1a', '#ff7a1a'];   // trail colour by rarity: white Common, blue Rare, purple Epic, gold Legendary, orange Mythic
const VFX = [];
/* moved to S (src/state/shared.ts): uiShake */
const nowS = () => performance.now() / 1000;
const easeOut = k => 1 - Math.pow(1 - k, 3);
const easeBack = k => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

// ---------- positions ----------
function toPage(x, y) { const r = cv.getBoundingClientRect(); return { x: r.left + x * cv._s, y: r.top + y * cv._s }; }
function tilePage(i) { const [x, y] = cellCenter(i); return toPage(x, y + 6); }
function elMid(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

// ---------- a page-wide layer for flights between buttons and the board ----------
const FXL = document.createElement('div'); FXL.id = 'fxl'; FXL.setAttribute('aria-hidden', 'true'); document.body.appendChild(FXL);
function spark(from, to, col, dur, done) {
  if (RM || Shared.fxOff || !FXL.animate) { done && done(); return; }   // Effects off: straight to the end
  const dx = to.x - from.x, dy = to.y - from.y, lift = Math.min(140, 40 + Math.hypot(dx, dy) * 0.28);
  const mid = { x: from.x + dx * 0.5, y: from.y + dy * 0.5 - lift };
  const frames = s => [
    { transform: `translate(${from.x}px,${from.y}px) scale(${0.5 * s})`, opacity: 0.2 },
    { transform: `translate(${from.x + (mid.x - from.x) * 0.55}px,${from.y + (mid.y - from.y) * 0.85}px) scale(${1.05 * s})`, opacity: 1, offset: 0.3 },
    { transform: `translate(${mid.x + (to.x - mid.x) * 0.45}px,${mid.y + (to.y - mid.y) * 0.25}px) scale(${1.15 * s})`, opacity: 1, offset: 0.6 },
    { transform: `translate(${to.x}px,${to.y}px) scale(${0.8 * s})`, opacity: 1 }];
  // a bright head and two fading ghosts behind it make the trail
  [[1, 0, 1], [0.72, 45, 0.55], [0.5, 90, 0.3]].forEach(([s, delay, op], k) => {
    const d = document.createElement('i'); d.className = 'spk'; d.style.setProperty('--c', col); d.style.opacity = 0; if (k) d.style.filter = 'blur(1px)';
    FXL.appendChild(d);
    const a = d.animate(frames(s).map(f => ({ ...f, opacity: f.opacity * op })), { duration: dur, delay, easing: 'cubic-bezier(.35,.05,.45,1)', fill: 'forwards' });
    a.onfinish = () => { d.remove(); if (!k && done) done(); };
  });
}
function floatAt(p, txt, col, big) {
  if (!FXL.animate) return;
  const d = document.createElement('b'); d.className = 'flt' + (big ? ' big' : ''); d.textContent = txt; d.style.setProperty('--c', col); FXL.appendChild(d);
  const a = d.animate([{ transform: `translate(${p.x}px,${p.y}px) translate(-50%,-50%) scale(.8)`, opacity: 0 }, { transform: `translate(${p.x}px,${p.y - 10}px) translate(-50%,-50%) scale(1.1)`, opacity: 1, offset: 0.2 }, { transform: `translate(${p.x}px,${p.y - 34}px) translate(-50%,-50%) scale(1)`, opacity: 0 }], { duration: RM ? 500 : 800, easing: 'ease-out' });
  a.onfinish = () => d.remove();
}
function squish(el) { if (!el || RM) return; el.classList.remove('squish'); void el.offsetWidth; el.classList.add('squish'); }

// ---------- landing: flash, pop-in, NEW tag ----------
function land(i, opts = {}) {
  const c = Shared.G && Shared.G.cells[i]; if (!c) return;
  const u = UNITS[c.u], tier = u.tier, [x, y] = cellCenter(i), col = ACOL[tier];
  c._hide = 0; c._pop = nowS(); c._new = nowS();
  VFX.push({ k: 'flash', x, y: y + 6, col, t: 0, d: tier >= 3 ? 0.75 : 0.5, big: tier >= 3 });
  if (opts.stack) VFX.push({ k: 'txt', x, y: y - 30, s: '+1', col: '#fff', t: 0, d: 0.8 });
  if (tier === 3 && !opts.quiet) { banner('LEGENDARY!', '#f2b705'); Shared.uiShake = Math.max(Shared.uiShake, 0.35); SFX.play('burst'); }
  else SFX.play('pop');
}
// a unit that will appear on tile i: hide it until the flight lands
function flyIn(from, i, opts = {}) {
  const c = Shared.G && Shared.G.cells[i]; if (!c) return;
  const tier = UNITS[c.u].tier;
  if (!opts.stack) c._hide = 1;
  SFX.play('whoosh');
  spark(from, tilePage(i), ACOL[tier], opts.dur || 430, () => { if (Shared.G && Shared.G.cells[i] === c) land(i, opts); else if (c) c._hide = 0; });
  setTimeout(() => { if (c._hide) c._hide = 0; }, (opts.dur || 430) + 600);   // never leave a unit invisible
}

// ---------- the actions ----------
function animRecruit(i, prev, cost) {
  squish($('bRec')); floatAt(elMid($('hCoin')), '−' + cost, '#ffd36b');
  if (i < 0 || !Shared.G.cells[i]) return;
  const stack = !!(prev && prev.u === Shared.G.cells[i].u && Shared.G.cells[i].n > prev.n);
  flyIn(elMid($('bRec')), i, { stack });
}
function animMerge(i, uOld, j, prev) {
  const [x, y] = cellCenter(i);
  VFX.push({ k: 'fuse', x, y, u: uOld, t: 0, d: 0.32 });
  SFX.play('fuse');
  if (j < 0 || !Shared.G.cells[j]) return;
  const c = Shared.G.cells[j], stack = !!(prev && prev[j] && prev[j].u === c.u && j !== i);   // joined a pair that was already there
  if (!stack) c._hide = 1;
  setTimeout(() => {
    if (!Shared.G || Shared.G.cells[j] !== c) { c._hide = 0; return; }
    if (j === i) land(j); else { const [x2, y2] = cellCenter(j); VFX.push({ k: 'trail', x1: x, y1: y, x2, y2, col: ACOL[UNITS[c.u].tier], t: 0, d: 0.3, done: () => land(j, { stack }) }); }
  }, RM ? 0 : 320);
  setTimeout(() => { if (c._hide) c._hide = 0; }, 1400);
}
// ingredients fly from their tiles into the new Mythic, then a golden burst and its name
function forgeFrom(rec) { return rec.need.map(id => { const k = Shared.G.cells.findIndex((c, j) => c && c.u === UIDX(id) && (!Shared.G.team || modOf(j) === Shared.G.me)); return k < 0 ? null : { i: k, tier: UNITS[UIDX(id)].tier }; }).filter(Boolean); }
function animForge(src, j) {
  const c = Shared.G.cells[j]; if (!c) return;
  const u = UNITS[c.u], [x2, y2] = cellCenter(j);
  c._hide = 1; let left = src.length || 1;
  const done = () => { if (--left > 0) return; if (Shared.G.cells[j] !== c) { c._hide = 0; return; } land(j, { quiet: 1 }); VFX.push({ k: 'burst', x: x2, y: y2, t: 0, d: 0.9 }); banner(u.name.toUpperCase() + '!', '#ff9a3c'); Shared.uiShake = Math.max(Shared.uiShake, 0.45); SFX.play('burst'); };
  if (!src.length) done();
  src.forEach((s, k) => { const [x1, y1] = cellCenter(s.i); VFX.push({ k: 'trail', x1, y1, x2, y2, col: ACOL[s.tier], t: -k * 0.08, d: 0.5, done }); });
  setTimeout(() => { if (c._hide) c._hide = 0; }, 1800);
}
function animRoulette(i) { const c = Shared.G.cells[i]; if (!c) return; const st = !!(roulPrev && roulPrev[i] && roulPrev[i].u === c.u); c._hide = 0; const w = $('wheel'), from = w && w.getBoundingClientRect().width ? elMid(w) : elMid($('bRoul')); flyIn(from, i, { dur: 520, stack: st }); }
function animMove(a, b, from, to) {
  // a was on tile `from`, b (if any) on tile `to`; after the move each slides from its old spot
  const [x1, y1] = cellCenter(from), [x2, y2] = cellCenter(to);
  const ia = Shared.G.cells.indexOf(a), ib = b ? Shared.G.cells.indexOf(b) : -1;
  if (a && ia >= 0) { const [xa, ya] = cellCenter(ia); a._sl = { dx: x1 - xa, dy: y1 - ya, t0: nowS() }; }
  if (b && ib >= 0) { const [xb, yb] = cellCenter(ib); b._sl = { dx: x2 - xb, dy: y2 - yb, t0: nowS() }; }
  SFX.play('slide');
}
function animSell(i, u, gain) {
  const [x, y] = cellCenter(i);
  VFX.push({ k: 'ghost', x, y, u, t: 0, d: 0.35 });
  const from = tilePage(i), to = elMid($('hCoin'));
  for (let k = 0; k < 5; k++) setTimeout(() => spark({ x: from.x + (k - 2) * 7, y: from.y - 8 }, to, '#f2c14e', 420 + k * 30, k === 4 ? () => { if (gain > 0) floatAt(to, '+' + gain, '#ffd36b'); } : null), k * 55);
  SFX.play('clink');
}

// ---------- team play: a guest sees its units appear when the host's snapshot arrives ----------
/* moved to S (src/state/shared.ts): pendRec */
function animDiff(prev) {
  if (!Shared.G || !Shared.G.team) return;
  Shared.G.cells.forEach((c, i) => {
    if (!c || modOf(i) !== Shared.G.me) return;
    const p = prev[i];
    const isNew = !p || p.u !== c.u, stack = p && p.u === c.u && c.n > p.n;
    if (p && p.u === c.u && UNITS[c.u].gl && (c.pw || 0) !== p.pw) glAnim(i, (c.pw || 0) > p.pw ? c.pw + 1 : p.pw + 1, (c.pw || 0) > p.pw);
    if (!isNew && !stack) return;
    if (Shared.pendRec > 0 && performance.now() - Shared.pendRec < 3000) { Shared.pendRec = 0; flyIn(elMid($('bRec')), i, { stack }); }
    else if (isNew) { c._pop = nowS(); c._new = nowS(); }
  });
}

// ---------- Crystal Dragon level-ups: a blue flash on success, bigger bursts when it grows, a shatter when it fails ----------
const GL_GROW = { 3: 'IT GROWS!', 6: 'BIGGER AND STRONGER!', 9: 'FULL SIZE!', 10: 'BLUE INFERNO!' };
function glAnim(i, lv, ok) {
  const c = Shared.G && Shared.G.cells[i]; if (!c) return;
  const [x, y] = cellCenter(i);
  if (ok) {
    c._pop = nowS();
    VFX.push({ k: 'flash', x, y: y + 4, col: lv >= 10 ? '#4fa8ff' : '#8fe0ff', t: 0, d: lv >= 9 ? 0.9 : 0.6, big: lv >= 3 });
    VFX.push({ k: 'txt', x, y: y - 40, s: 'Lv ' + lv + '!', col: '#bfe9ff', t: 0, d: 0.9 });
    if (GL_GROW[lv]) { banner(GL_GROW[lv], lv >= 10 ? '#4fa8ff' : '#8fe0ff', 'Crystal Dragon reached Lv ' + lv); VFX.push({ k: 'burst', x, y, t: 0, d: 0.9 }); Shared.uiShake = Math.max(Shared.uiShake, lv >= 10 ? 0.7 : 0.35); SFX.play('burst'); }
    else SFX.play('pop');
  } else {
    VFX.push({ k: 'shatter', x, y: y - 10, t: 0, d: 0.7, seed: Math.random() * 6 });
    VFX.push({ k: 'txt', x, y: y - 40, s: 'Failed · back to Lv 1', col: '#ffb199', t: 0, d: 1.1 });
    if (lv >= 4) toast('Failed at Lv ' + lv + ': back to Lv 1');
    Shared.uiShake = Math.max(Shared.uiShake, 0.25); SFX.play('thud');
  }
}

// ---------- raiders: juice when beaten, a crack for splitters ----------
// fruits burst pink-red, vegetables green: the burst itself tells which kind of raider fell
const JUICE = { f: ['#ff4d6d', '#ff6f8a', '#e8344f', '#ff8fa3'], v: ['#5cc85a', '#7bd389', '#3f9e4a', '#b5e48c'], r: ['#b0a89a', '#8a8174', '#cfc6b8', '#9e9486'] };
let seenE = new Set(), seenG = null, jLast = 0;
function trackDeaths() {
  if (!Shared.G) return;
  if (seenG !== Shared.G) { seenG = Shared.G; seenE = new Set(Shared.G.enemies); return; }
  const cur = new Set(Shared.G.enemies);
  for (const e of seenE) {
    if (cur.has(e) || (e.hp > 0 && !Shared.G.mirror)) continue;
    const [x, y] = pathPos(e.d), pal = JUICE[e.cls] || JUICE.f, col = pal[(e.kind + (e.v || 0)) % pal.length];
    if (!Shared.fxOff && VFX.length < 160) VFX.push({ k: 'juice', x, y, col, big: e.boss ? 2.2 : e.mini ? 0.7 : 1, t: 0, d: e.boss ? 0.9 : 0.55, seed: Math.random() * 6 });
    if (e.split && !e.mini && !Shared.fxOff && VFX.length < 170) VFX.push({ k: 'crack', x, y, col, t: 0, d: 0.45 });
    if (performance.now() - jLast > 90) { jLast = performance.now(); SFX.play(e.boss ? 'thud' : 'splat'); }
  }
  seenE = cur;
}

// ---------- banners for waves and bosses ----------
function banner(txt, col, sub) { for (let n = VFX.length - 1; n >= 0; n--) if (VFX[n].k === 'banner') VFX.splice(n, 1); VFX.push({ k: 'banner', s: txt, sub, col, t: 0, d: 1.5 }); }   // one banner at a time
let bwG = null, bwWave = 0;
function trackWave() {
  if (!Shared.G) return;
  if (bwG !== Shared.G) { bwG = Shared.G; bwWave = Shared.G.wave; return; }
  if (Shared.G.wave === bwWave || Shared.G.over) return;
  bwWave = Shared.G.wave;
  if (Shared.G.wave <= 0) return;
  if (isBoss(Shared.G.L, Shared.G.wave)) { VFX.push({ k: 'shadow', t: 0, d: 0.9 }); Shared.uiShake = Math.max(Shared.uiShake, 0.5); SFX.play('thud'); }
  else banner('WAVE ' + Shared.G.wave, '#f0d39b');
}

// ---------- drawing ----------
function drawVFX(dt) {
  for (let n = VFX.length - 1; n >= 0; n--) {
    const f = VFX[n]; f.t += dt;
    if (f.t >= f.d) { VFX.splice(n, 1); if (f.done) f.done(); continue; }
    if (f.t < 0) continue;
    if (Shared.fxOff && f.k !== 'banner' && f.k !== 'txt') continue;   // Effects off: only wave banners and the small texts (timers and done() above still run)
    const k = f.t / f.d;
    ctx.save();
    switch (f.k) {
      case 'flash': {
        const r = (f.big ? 46 : 32) * easeOut(k);
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r + 6); g.addColorStop(0, 'rgba(255,255,255,' + (1 - k) + ')'); g.addColorStop(0.55, hexA(f.col, 0.55 * (1 - k))); g.addColorStop(1, hexA(f.col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, r + 6, 0, 7); ctx.fill();
        ctx.strokeStyle = hexA(f.col, 1 - k); ctx.lineWidth = 3 * (1 - k) + 0.5; ctx.beginPath(); ctx.ellipse(f.x, f.y + 12, r * 1.2, r * 0.45, 0, 0, 7); ctx.stroke();
        if (f.big) for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4 + k; ctx.strokeStyle = hexA(f.col, 0.9 * (1 - k)); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r * 0.6, f.y + Math.sin(a) * r * 0.6); ctx.lineTo(f.x + Math.cos(a) * r * 1.25, f.y + Math.sin(a) * r * 1.25); ctx.stroke(); }
        break; }
      case 'txt': pillText(ctx, f.s, f.x, f.y - 18 * easeOut(k), f.col, 11, null, true); break;
      case 'trail': {
        const pt = q => { const e = easeOut(Math.max(0, Math.min(1, q))), mx = (f.x1 + f.x2) / 2, my = Math.min(f.y1, f.y2) - 40; return [(1 - e) * (1 - e) * f.x1 + 2 * (1 - e) * e * mx + e * e * f.x2, (1 - e) * (1 - e) * f.y1 + 2 * (1 - e) * e * my + e * e * f.y2]; };
        for (let q = 5; q >= 0; q--) { const [px, py] = pt(k - q * 0.05); ctx.fillStyle = q ? hexA(f.col, 0.5 - q * 0.08) : '#fff'; ctx.beginPath(); ctx.arc(px, py, q ? 6 - q * 0.8 : 6, 0, 7); ctx.fill(); }
        const [hx, hy] = pt(k); const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 14); g.addColorStop(0, hexA(f.col, 0.9)); g.addColorStop(1, hexA(f.col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, 14, 0, 7); ctx.fill();
        break; }
      case 'fuse': {
        const off = [[0, -8], [-17, 5], [17, 5]], e = easeOut(k);
        ctx.globalAlpha = 1 - k * 0.6;
        for (const [ox, oy] of off) drawUnit(ctx, f.u, f.x + ox * (1 - e), f.y + 16 + oy * (1 - e), 0.9 - 0.3 * e, { t: 0, ang: 0, a: 0, melee: f.u.melee });
        ctx.globalAlpha = 1;
        const r = 10 + 24 * e; const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r); g.addColorStop(0, 'rgba(255,255,255,' + (0.3 + 0.7 * e) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 7); ctx.fill();
        break; }
      case 'ghost': { ctx.globalAlpha = 1 - k; drawUnit(ctx, f.u, f.x, f.y + 18 - 10 * k, 1 - 0.5 * k, { t: 0, ang: 0, a: 0, melee: f.u.melee }); ctx.globalAlpha = 1;
        for (let q = 0; q < 6; q++) { const a = q * 1.05 + f.x, rr0 = 8 + 30 * easeOut(k); ctx.fillStyle = 'rgba(242,193,78,' + (1 - k) + ')'; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * rr0, f.y + Math.sin(a) * rr0 * 0.6 - 10 * k, 3.4, 0, 7); ctx.fill(); }
        break; }
      case 'burst': {
        const r = 70 * easeOut(k);
        for (let q = 0; q < 14; q++) { const a = q * Math.PI / 7 + 0.3; ctx.strokeStyle = 'rgba(255,200,90,' + (1 - k) + ')'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r * 0.35, f.y + Math.sin(a) * r * 0.35); ctx.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,240,180,' + (1 - k) + ')'; ctx.lineWidth = 4 * (1 - k); ctx.beginPath(); ctx.arc(f.x, f.y, r * 0.8, 0, 7); ctx.stroke();
        break; }
      case 'juice': {
        const s = f.big, R = 4 + 14 * s * easeOut(k);
        ctx.fillStyle = hexA(f.col, 0.55 * (1 - k)); ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, R * 1.2, R * 0.5, 0, 0, 7); ctx.fill();
        for (let q = 0; q < 7; q++) { const a = f.seed + q * 0.9, sp = (18 + (q % 3) * 9) * s, px = f.x + Math.cos(a) * sp * k, py = f.y - 6 * s + Math.sin(a) * sp * k * 0.7 + 40 * k * k; ctx.fillStyle = hexA(f.col, 1 - k); ctx.beginPath(); ctx.arc(px, py, (2.6 - 1.6 * k) * Math.max(0.8, s * 0.8), 0, 7); ctx.fill(); }
        break; }
      case 'crack': {
        const e = easeOut(k); ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; ctx.strokeStyle = 'rgba(40,20,30,.8)'; ctx.lineWidth = 1.2;
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(f.x + sd * (3 + 16 * e), f.y - 4 - 6 * e, 8, sd < 0 ? Math.PI / 2 : -Math.PI / 2, sd < 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        ctx.globalAlpha = 1; break; }
      case 'banner': {
        const inK = Math.min(1, f.t / 0.25), outK = Math.max(0, (f.t - (f.d - 0.3)) / 0.3), x = W / 2 + (1 - easeOut(inK)) * -W * 0.6 + easeOut(outK) * W * 0.6, y = H * 0.16;
        ctx.globalAlpha = 1 - outK; const bw = Math.min(W - 30, 60 + f.s.length * 15);
        ctx.fillStyle = 'rgba(10,30,36,.82)'; rr(x - bw / 2, y - 22, bw, 44, 12); ctx.fill(); ctx.strokeStyle = f.col; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = f.col; ctx.font = '26px Lalezar,serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.s, x, y + 1);
        if (f.sub) { ctx.font = '700 11px Rubik,sans-serif'; ctx.fillStyle = '#fff8ea'; ctx.fillText(f.sub, x, y + 32); }
        ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1; break; }
      case 'shatter': {
        for (let q = 0; q < 10; q++) { const ang = f.seed + q * 0.63, sp = 14 + (q % 4) * 7, px = f.x + Math.cos(ang) * sp * k, py = f.y + Math.sin(ang) * sp * k * 0.8 + 30 * k * k; ctx.fillStyle = q % 2 ? 'rgba(160,220,255,' + (1 - k) + ')' : 'rgba(255,255,255,' + (1 - k) + ')'; ctx.beginPath(); ctx.moveTo(px, py - 3.4); ctx.lineTo(px + 2.2, py); ctx.lineTo(px, py + 3.4); ctx.lineTo(px - 2.2, py); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = 'rgba(255,150,120,' + (1 - k) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, 10 + 26 * easeOut(k), 0, 7); ctx.stroke(); break; }
      case 'shadow': { const x = -W * 0.4 + k * W * 1.8; const g = ctx.createLinearGradient(x - 120, 0, x + 120, 0); g.addColorStop(0, 'rgba(30,0,10,0)'); g.addColorStop(0.5, 'rgba(30,0,10,.45)'); g.addColorStop(1, 'rgba(30,0,10,0)'); ctx.fillStyle = g; ctx.fillRect(x - 120, -10, 240, H + 20); break; }
    }
    ctx.restore();
  }
}
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }
// per-unit transform for pop-in and sliding (called by the board renderer)
function unitAnim(c, x, y) {
  let dx = 0, dy = 0, sc = 1;
  if (c._sl) { const k = (nowS() - c._sl.t0) / 0.22; if (k >= 1 || RM) c._sl = null; else { const e = 1 - easeOut(k); dx = c._sl.dx * e; dy = c._sl.dy * e; } }
  if (c._pop) { const k = (nowS() - c._pop) / 0.42; if (k >= 1 || RM) c._pop = 0; else sc = Math.max(0.05, easeBack(k)); }
  if (c._drag) { dx += c._drag.dx; dy += c._drag.dy; sc *= 1.12; }   // held by a finger (drag to move, app.js)
  return { x: x + dx, y: y + dy, sc };
}
function drawNewTag(c, x, y, t, tier) {
  if (!c._new) return;
  const k = (nowS() - c._new) / 1.6; if (k >= 1) { c._new = 0; return; }
  const q = 0.5 + 0.5 * Math.sin(t * 9);
  ctx.save(); ctx.strokeStyle = hexA(ACOL[tier], (0.5 + 0.5 * q) * (1 - k)); ctx.lineWidth = 2.5; rr(x - CW / 2 + 3, y - CH / 2 + 3, CW - 6, CH - 6, 9); ctx.stroke(); ctx.restore();
  pillText(ctx, 'NEW', x - CW / 2 + 17, y - CH / 2 + 11, tier ? ACOL[tier] : '#ffffff', 7.5, null, true);
}

// ---------- sound effects: synthesised blips and whooshes, never music. Off unless switched on ----------
const SFX = {
  on: (() => { try { return localStorage.getItem('qala.sfx') === '1'; } catch (e) { return false; } })(), ac: null, last: {},
  ctx() { if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.on = false; } } if (this.ac && this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return this.ac; },
  set(v) { this.on = v; try { localStorage.setItem('qala.sfx', v ? '1' : '0'); } catch (e) { console.warn('[storage] could not save on this device', e); } if (v) { this.ctx(); this.play('pop'); } sfxLabels(); },
  noise(a, dur, f0, f1, vol, type) { const n = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(); s.buffer = n; const fl = a.createBiquadFilter(); fl.type = type || 'bandpass'; fl.Q.value = 1.2; const t0 = a.currentTime; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur); const g = a.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); s.connect(fl).connect(g).connect(a.destination); s.start(); s.stop(t0 + dur); },
  tone(a, f0, f1, dur, vol, type, delay) { const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + (delay || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02); },
  play(k) {
    if (!this.on) return; const now = performance.now(); if (now - (this.last[k] || 0) < 45) return; this.last[k] = now;
    const a = this.ctx(); if (!a) return;
    try {
      if (k === 'whoosh') this.noise(a, 0.28, 700, 2600, 0.12);
      else if (k === 'pop') this.tone(a, 420, 900, 0.09, 0.18);
      else if (k === 'fuse') { this.noise(a, 0.2, 2000, 500, 0.08); this.tone(a, 300, 700, 0.18, 0.12, 'triangle'); }
      else if (k === 'burst') { this.noise(a, 0.35, 3000, 400, 0.14); this.tone(a, 180, 90, 0.3, 0.18, 'triangle'); }
      else if (k === 'clink') { this.tone(a, 1800, 1700, 0.12, 0.08); this.tone(a, 2400, 2300, 0.1, 0.06, 'sine', 0.05); }
      else if (k === 'thud') this.tone(a, 130, 55, 0.3, 0.3);
      else if (k === 'splat') this.noise(a, 0.07, 900, 300, 0.05, 'lowpass');
      else if (k === 'slide') this.noise(a, 0.12, 400, 1200, 0.05);
      else if (k === 'crystal') { this.noise(a, 0.22, 7000, 2600, 0.1); for (const [f, d] of [[2600, 0], [3400, 0.05], [2100, 0.09], [3900, 0.13]]) this.tone(a, f, f * 0.92, 0.12, 0.035, 'triangle', d); this.tone(a, 170, 60, 0.18, 0.16); }   // breaking glass
      else if (k === 'prism') { this.noise(a, 0.7, 300, 1400, 0.08); for (let i = 0; i < 5; i++) this.tone(a, 900 + i * 260, 1000 + i * 280, 0.14, 0.05, 'triangle', 0.5 + i * 0.11); this.tone(a, 220, 1700, 0.6, 0.09, 'sawtooth', 1.24); setTimeout(() => { try { this.noise(a, 0.9, 8500, 500, 0.3); this.tone(a, 130, 34, 0.9, 0.42); for (let i = 0; i < 16; i++) this.tone(a, 1700 + (i * 733) % 2600, 1500 + (i * 733) % 2600, 0.18, 0.035, 'triangle', i * 0.05); } catch (e) { /* the sound was switched off meanwhile */ } }, 1860); }   // Perfect Spectrum: wings, five crystals ringing, the beam, breaking glass
      else if (k === 'spectrum') { this.tone(a, 300, 1500, 0.2, 0.1, 'sawtooth'); setTimeout(() => { try { this.noise(a, 0.6, 8000, 700, 0.24); this.tone(a, 130, 38, 0.7, 0.35); for (let i = 0; i < 9; i++) this.tone(a, 1900 + (i * 733) % 2200, 1700 + (i * 733) % 2200, 0.16, 0.035, 'triangle', i * 0.045); } catch (e) { /* the sound was switched off meanwhile */ } }, 200); }
      else if (k === 'lock') {   // Orbital Lockdown: a rising charge, three lock-on clicks, the shot
        this.noise(a, 1.8, 200, 4200, 0.08); this.tone(a, 70, 900, 1.8, 0.1, 'sawtooth'); for (const d of [0.3, 0.65, 1.0]) this.tone(a, 1500, 1500, 0.05, 0.08, 'square', d);
        setTimeout(() => { try { this.noise(a, 0.7, 6000, 120, 0.32); this.tone(a, 150, 34, 0.9, 0.45); this.tone(a, 1400, 160, 0.55, 0.12, 'sawtooth'); } catch (e) { /* the sound was switched off meanwhile */ } }, 1860); }
      else if (k === 'tick') this.tone(a, 1400, 1300, 0.05, 0.12, 'square');   // boss timer countdown: a short click, not music
    } catch (e) { /* this device can't play the sound right now: stay quiet */ }
  }
};
function sfxLabels() { for (const id of ['sfxM', 'sfxP']) { const b = $(id); if (b) b.textContent = 'Sound effects: ' + (SFX.on ? 'On' : 'Off'); } }
document.addEventListener('pointerdown', () => { if (SFX.on) SFX.ctx(); }, { passive: true });
/* ==ANIM END== */

export { RM, SFX, animDiff, animForge, animMerge, animMove, animRecruit, animRoulette, animSell, drawNewTag, drawVFX, elMid, floatAt, forgeFrom, glAnim, nowS, sfxLabels, squish, trackDeaths, trackWave, unitAnim };
