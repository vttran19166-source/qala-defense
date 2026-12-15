/* Bosses.
   One illustrated boss per raider theme (public/assets/enemies/boss<theme>.webp) and the Boulder King for the
   stone boss waves (boss_stone.webp). They are fruit, vegetables and a boulder with arms, legs and a mouth, and
   like every raider they have no eyes and no horns.
   A boss stands about one and a half defenders tall, so it is drawn with its feet on the road and its head above
   it; on the top road the head rises over the wall (see headroom.js). It lumbers instead of hopping, turns to face
   the way it walks, stands on a glowing ring, and is announced by name when it arrives.
   POSES. A boss can have boss<theme>_act.webp, a strip of three more drawings at the same scale (list it in UNIT_ACT):
   the other step of its walk, a roar, and a dizzy stance. Then it really walks, one foot after the other in time with
   its hops, roars when it arrives and now and then on the way, and sways dizzy while it is stunned and as it falls.
   Without a strip it keeps its one picture and only lumbers.
   Only drawing lives here. Health, speed and timing are the game's and are not touched. */
import { Shared } from '../state/shared';
import { BOSS_TRAITS, H, W, bossTraits, dmgThrough, pathPos } from '../core/game';
import { Sprites } from './sprites.js';
import { Head } from './headroom.js';

export const BOSS_K = 1.35;                 // size next to the old boss (a circle of radius 18)
const NAMES = { boss0: 'Melon Warlord', boss1: 'Citrus Bandit King', boss2: 'Carrot Chieftain', boss3: 'Pepper General', boss4: 'Eggplant Overlord', boss_stone: 'Boulder King' };
export const BOSS_COL = { boss0: '#ff6a3d', boss1: '#ffa23d', boss2: '#ff8a3d', boss3: '#ff4d3d', boss4: '#c07bff', boss_stone: '#cfd6dc' };
const FOE_COL = { f: '#ff6f8a', v: '#5cc85a', r: '#b8b0a2' };
const REST = { rot: 0, sx: 1, sy: 1, face: 1, pose: 0 };
export const BOSS_WALK_B = 1, BOSS_ROAR = 2, BOSS_DIZZY = 3;   // the drawings in a boss's strip (0 is its first picture)
const ROAR = 1.25;              // seconds it roars when it arrives
const TAUNT = [9, 0.8];         // and again every 9 seconds, for 0.8 seconds

/** the picture for this boss, or '' when it has none (then the old drawing is used) */
export function bossKey(e) {
  if (!e || !e.boss) return '';
  const k = e.kind === 4 ? 'boss_stone' : 'boss' + Math.min(4, Shared.FTH | 0);
  return Sprites.has(k) ? k : '';
}
/** sizes in board units for a boss whose old radius is r */
export function bossGeo(key, r) {
  const k = r / 18 * BOSS_K, d = Sprites.dim(key, k), [top, half] = Sprites.box(key);
  return { k, d, h: d * top, hw: d * half, feet: r * 0.95 };
}
/** where to draw it: the road position, kept inside the board at the sides, and lowered only when there is no room above */
export function bossAt(key, x, y, r) {
  const g = bossGeo(key, r);
  const bx = Math.max(g.hw + 2, Math.min(W - g.hw - 2, x));
  const top = y + g.feet - g.h - 26;                      // 26: the health bar over its head
  const by = Math.min(H - g.feet - 1, y + Math.max(0, 2 - Head.units - top));
  return [bx, by];
}
// which way each boss is facing, and where its last step fell (by raider id; cleared when a new battle starts)
let stateOf = new Map(), stateG = null;
function st(e) {
  if (Shared.G !== stateG) { stateG = Shared.G; stateOf = new Map(); }
  let s = stateOf.get(e.id); if (!s) { s = { face: 1, turn: 1, step: -1, t: 0, seen: false, born: -1 }; stateOf.set(e.id, s); }
  return s;
}
/** Which drawing to show. Stays on the first picture until the strip has loaded (and asks for it). */
function poseOf(e, s, t, step, stun) {
  const key = bossKey(e);
  if (!key || !Sprites.hasAct(key)) return 0;
  if (!Sprites.actReady(key)) { Sprites.need(key); return 0; }
  if (stun) return BOSS_DIZZY;
  const age = t - s.born;
  if (age < ROAR || age % TAUNT[0] > TAUNT[0] - TAUNT[1]) return BOSS_ROAR;
  return step & 1;
}
/** the pose a boss falls in: dizzy when it has that drawing */
export function bossFallPose(key) { return Sprites.actReady(key) ? BOSS_DIZZY : 0; }
/** The lumbering walk. Returns the lift off the ground, the lean, the squash on landing, the facing (-1..1 while
    turning), landed: true on the frame a foot comes down, and pose: which drawing to show. d: its distance along the road. */
export function bossWalk(e, t, d, slow, stun) {
  const s = st(e), dt = Math.min(0.1, Math.max(0, t - s.t)); s.t = t; if (s.born < 0) s.born = t;
  const dx = pathPos(d + 2)[0] - pathPos(d)[0];
  if (dx > 0.01) s.face = 1; else if (dx < -0.01) s.face = -1;
  s.turn += Math.max(-dt * 7, Math.min(dt * 7, s.face - s.turn));
  if (stun) return { hop: 0, rot: 0, sx: 1, sy: 1, face: s.turn || 1, landed: false, pose: poseOf(e, s, t, 0, true) };
  const ph = t * 5.2 * (slow ? 0.45 : 1) + (e.id || 0), sw = Math.sin(ph), up = Math.abs(sw);
  const step = Math.floor(ph / Math.PI), landed = s.step >= 0 && step !== s.step; s.step = step;
  const land = up < 0.3 ? 1 - up / 0.3 : 0, pose = poseOf(e, s, t, step, false), big = pose === BOSS_ROAR ? 1.04 : 1;   // a roar swells a little
  return { hop: up * (slow ? 2 : 3.4), rot: sw * 0.05, sx: (1 + 0.05 * land) * big, sy: (1 - 0.055 * land) * big, face: Math.abs(s.turn) < 0.12 ? (s.turn < 0 ? -0.12 : 0.12) : s.turn, landed, pose };
}
/** The figure itself. The current origin is its road position (after the lift); it pivots on its feet.
    w: what bossWalk returned (w.pose picks the drawing); glow: 0..1 white flash when struck. */
export function drawBoss(c, key, r, w, glow) {
  w = w || REST;
  c.save(); c.translate(0, r * 0.95); c.rotate(w.rot); c.scale(w.sx * (w.face || 1), w.sy);
  Sprites.draw(c, key, 0, 0, r / 18 * BOSS_K, { still: true, nofit: true, glow: glow || 0, pose: w.pose | 0 });
  c.restore();
}
/** the ring it stands on (Classic graphics; the HD renderer has its own glowing sprite) */
export function bossRing(c, key, r, t) {
  const g = bossGeo(key, r), q = 0.5 + 0.5 * Math.sin(t * 5);
  c.save(); c.translate(0, g.feet); c.strokeStyle = BOSS_COL[key] || '#ff6a3d'; c.lineCap = 'round';
  c.globalAlpha = 0.55 + 0.3 * q; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, 0, g.hw * (0.92 + 0.05 * q), g.hw * 0.3 * (0.92 + 0.05 * q), 0, 0, 7); c.stroke();
  c.globalAlpha = 0.3; c.lineWidth = 1.4; c.beginPath(); c.ellipse(0, 0, g.hw * 1.12, g.hw * 0.37, 0, t * 1.5, t * 1.5 + 4.6); c.stroke();
  c.restore();
}
function barAt(c, x, y, e, key, txt) {
  if (e.raid) { const d = (Shared.G && Shared.G.raidDmg) || 0; txt = 'Raid damage ' + (d >= 1e6 ? (d / 1e6).toFixed(2) + 'M' : d >= 1e3 ? (d / 1e3).toFixed(1) + 'K' : Math.round(d)); }   // the Raid Boss never runs out of health in a battle
  const w = 78, f = e.raid ? 1 : Math.max(0, Math.min(1, e.hp / e.max)), col = FOE_COL[e.cls] || BOSS_COL[key] || '#e4572e';
  c.save();
  c.fillStyle = '#2b1d12'; c.beginPath(); if (c.roundRect) c.roundRect(x - w / 2 - 2.5, y - 2.5, w + 5, 12, 5); else c.rect(x - w / 2 - 2.5, y - 2.5, w + 5, 12); c.fill();
  c.fillStyle = '#4a2a1c'; c.fillRect(x - w / 2, y, w, 7);
  c.fillStyle = col; c.fillRect(x - w / 2, y, w * f, 7);
  c.fillStyle = 'rgba(255,255,255,.38)'; c.fillRect(x - w / 2, y, w * f, 2.4);
  c.fillStyle = 'rgba(0,0,0,.22)'; for (let k = 1; k < 4; k++) c.fillRect(x - w / 2 + w * k / 4 - 0.5, y, 1, 7);     // quarter marks
  c.font = '800 10px Rubik,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.2; c.strokeStyle = '#2b1d12'; c.strokeText(txt, x, y - 5.5); c.fillStyle = '#fff8ea'; c.fillText(txt, x, y - 5.5);
  // armour under the bar, in the shared palette: orange = Physical, blue = Special
  const ap = Math.round((1 - dmgThrough('p', e.cls, true, 0)) * 100), as = Math.round((1 - dmgThrough('s', e.cls, true, 0)) * 100);
  const t1 = 'Phys ' + ap + '%', t2 = 'Spec ' + as + '%';
  c.font = '800 8.5px Rubik,sans-serif'; c.lineWidth = 2.6; c.textAlign = 'right'; c.strokeText(t1, x - 3, y + 18); c.fillStyle = '#ffb070'; c.fillText(t1, x - 3, y + 18);
  c.textAlign = 'left'; c.strokeText(t2, x + 3, y + 18); c.fillStyle = '#8fc3ff'; c.fillText(t2, x + 3, y + 18);
  if (e.bt && e.bt.length) { const t3 = e.bt.map(k => BOSS_TRAITS[k].i + ' ' + BOSS_TRAITS[k].n).join(' + '); c.textAlign = 'center'; c.strokeText(t3, x, y + 29); c.fillStyle = '#ffe2a8'; c.fillText(t3, x, y + 29); }   // boss type
  c.restore();
}
/** Health bar over its head. (x, y): its road position after the lift. Drawn above the board when the head is up there. */
export function bossBar(c, e, key, x, y, r, txt) {
  const g = bossGeo(key, r), bx = Math.max(44, Math.min(W - 44, x));
  let top = y + g.feet - g.h - 13;
  if (top - 12 >= 2) return barAt(c, bx, top, e, key, txt);          // all of it fits on the board
  if (Head.units > 0) { top = Math.max(16 - Head.units, Math.min(-12, top)); Head.draw(c2 => barAt(c2, bx, top, e, key, txt)); }
  else barAt(c, bx, 14, e, key, txt);
}
/** the part of the boss that rises above the board's top edge */
export function bossAbove(key, x, y, r, w, glow, rot) {
  const g = bossGeo(key, r);
  if (Head.units <= 0 || y + g.feet - g.h > 3) return;
  Head.draw(c => { c.translate(x, y); if (rot) c.rotate(rot); drawBoss(c, key, r, w, glow); });
}
/** Call for every boss on every frame. Announces it by name the first time it is seen near the start of the road. */
let lastSay = 0;
/** the boss type line for the arrival banner: icon + name of each trait, then the first trait's tip */
export function traitLine(bt) {
  if (!bt || !bt.length) return '';
  return bt.map(k => BOSS_TRAITS[k].i + ' ' + BOSS_TRAITS[k].n).join(' + ') + '<small>' + BOSS_TRAITS[bt[0]].tip + '</small>';
}
export function bossSeen(e, key) {
  const s = st(e); if (s.seen) return; s.seen = true;
  if ((e.d || 0) > 140 || typeof document === 'undefined') return;
  const now = Date.now(); if (now - lastSay < 4000) return; lastSay = now;
  const stage = document.getElementById('stage'); if (!stage) return;
  let el = document.getElementById('bossIn');
  if (!el) { el = document.createElement('div'); el.id = 'bossIn'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i>Boss</i><b></b>'; stage.appendChild(el); }
  const small = el.querySelector('i'), big = el.querySelector('b'); if (!small || !big) return;
  // The page's own banner (app.js) opens on a boss wave with the wave on top and "BOSS" below. Say the same in the small
  // line and put this boss's name in the big one. A plain boss gets its own colour; doom and final bosses keep the page's.
  const G = Shared.G, L = G && G.L, doom = !!(L && L.doom), fin = !!(L && G.wave === L.waves);
  small.textContent = L && L.raid ? 'Raid boss · 90 seconds' : (doom ? 'Doom boss' : fin ? 'Final boss' : 'Boss') + (G && G.wave ? ' · Wave ' + G.wave : '');
  big.textContent = NAMES[key] || 'Boss';
  let tl = el.querySelector('em'); if (!tl) { tl = document.createElement('em'); el.appendChild(tl); }
  tl.innerHTML = traitLine(e.bt || (G && L ? bossTraits(L, G.wave) : []));
  el.style.setProperty('--bc', doom ? '#d8402c' : fin ? '#8a5ad8' : BOSS_COL[key] || '#ff6a3d');
  const run = el.getAnimations ? el.getAnimations()[0] : null, fresh = run && run.currentTime != null && run.currentTime < 900;
  if (!fresh) { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }   // already opening: do not restart it
  Shared.uiShake = Math.max(Shared.uiShake || 0, 0.4);
}
