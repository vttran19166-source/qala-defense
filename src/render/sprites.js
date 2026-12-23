/* Illustrated character art.
   Every character has a picture: public/assets/units/<id>/<id>.webp, transparent, feet 82% down the frame.
   Limit Break forms are <id>_lb, transformed forms <id>_tf, bosses live in assets/enemies. The list is UNIT_ART in
   src/assets/AssetManifest.ts. A character whose picture has not loaded keeps its old drawing.

   POSES. A character can also have <id>_act.webp, a strip of three more drawings of it at the same scale:
   a second idle stance, an attack wind-up and the strike (UNIT_ACT lists who has one). With the first picture that
   makes four poses, so arms, legs and weapons really move: it shifts between the two idle stances while it
   waits, and plays wind-up then strike each time it attacks. Strips load the first time a character is drawn in
   battle. A character without a strip stays on its one picture and is moved as a whole (see motion).
   SKILL POSES. A character in UNIT_SKILL also has <id>_skill.webp: three more drawings for its skill, its ultimate and
   its tap skill (poses SKILL_POSE + 0, 1 and 2, numbered past the 10 frames of a full motion). They show while the game's timers for those run (skillPose); purely a picture,
   the simulation never reads them.
   A boss's strip holds the other step of its walk, a roar and a dizzy stance instead (boss.js picks among them).

   SIZE. Frames differ in how much of them the figure fills, so ART_BOX (src/assets/ArtBox.ts) holds each
   figure's measured height and half width. All characters therefore stand the same height at the same scale,
   and a portrait is shrunk until the whole figure is inside its card. */
import ASSETS from 'virtual:asset-list';
import { pathPos } from '../core/game';
import { FOE_ART, OPTIONAL_UNIT_ART, UNIT_ACT, UNIT_MOTION, UNIT_ART, UNIT_SKILL, envGroundPaths, foeArtPaths, unitActPath, unitArtPaths, unitSkillPath } from '../assets/AssetManifest';
import { ART_BOX, DEFAULT_BOX } from '../assets/ArtBox';
import { BODY_X } from '../assets/BodyX';
import { KRAKEN, drawKraken, krakenPose } from './kraken.js';

const IMG = new Map();      // key -> picture
const ACT = new Map();      // key -> strip of three more poses, once loaded
const SKILL = new Map();    // key -> strip of three skill poses (skill, ultimate, tap skill), once loaded
const FOE_IMG = new Map();  // key -> illustrated normal raider picture
const ENV_IMG = new Map();  // level index -> illustrated ground picture
const MOTION_SET = new Set(UNIT_MOTION), ACT_SET = new Set(UNIT_ACT), SKILL_SET = new Set(UNIT_SKILL), skillAsked = new Set(), asked = new Set(), foeAsked = new Set(), envAsked = new Set();
const waiters = [], actWaiters = [], foeWaiters = [], envWaiters = [];
let left = 0, started = false;

/** only the files that exist in the build (tools/asset-list.plugin.ts): no requests for pictures that were never made */
const present = urls => urls.filter(u => ASSETS.has(u));
function loadFirst(urls, onOk, onFail) {
  urls = present(urls || []);
  if (typeof Image === 'undefined' || !urls || !urls.length) { if (onFail) onFail(); return; }
  let idx = 0;
  const next = () => {
    if (idx >= urls.length) { if (onFail) onFail(); return; }
    const im = new Image();
    im.decoding = 'async';
    im.src = urls[idx++];
    im.decode().then(() => onOk(im), () => next());
  };
  next();
}

const H_STD = 68;           // how tall a fighter stands on the board at scale 1, in board units
const FEET = 0.82;          // the feet line, as a share of the frame's height
// Characters that are meant to look small next to a fighter (1 = fighter height).
const SIZE = { inkling: 0.5, ink1: 0.66, ink2: 0.92, fox: 0.9, radio: 0.9, tv: 0.94, stone: 0.95, golem: 0.95, spirit: 0.95 };

// How each character moves. p: people who strike, r: shooters and throwers, b: beasts, t: gadgets,
// h: heavy bodies, f: floaters and flyers, j: jelly (the small ink forms).
const KIND = {
  sword: 'p', twin: 'p', master: 'p', lance: 'p', blaze: 'p', wanderer: 'p', wanderer_tf: 'p', keeper: 'p', chef: 'p',
  stone: 'r', xbow: 'r', musket: 'r', rifle: 'r', storm: 'r', sunarch: 'r', caravan: 'r', astro: 'r', falcon: 'r',
  fox: 'b', camel: 'b', lion: 'b', tiger: 'b',
  radio: 't', speaker: 't', tv: 't', pc: 't', sat: 't',
  golem: 'h', lava: 'h', crystal: 'h', colossus: 'h', breaker: 'h', tortoise: 'h', clock: 'h', ink2: 'h', ink3: 'h',
  tridragon: 'h',   // the Tri-Crown Dragon stands on the ground
  spirit: 'f', roc: 'f', dragon: 'f', sundragon: 'f', jewel: 'f', stormdrg: 'f', ink1: 'j', inkling: 'j',
};
const kindOf = key => KIND[key.replace(/_(lb|\d+)$/, '')] || 'p';   // jewel_6 moves like jewel
// idle: how often it shifts between its two stances, in shifts a second
const TEMPO = { p: 1.15, r: 1.0, b: 1.3, t: 1.6, h: 0.85, f: 1.1, j: 1.9 };
const WIND = 0.1, STRIKE = 0.34;   // an attack: wind-up for the first tenth of a second, strike until 0.34 s
// FULL MOTION (UNIT_MOTION): a 10-frame strip. Waiting it breathes through frames 1-3 and back; an attack plays
// anticipation, wind-up (held), swing, strike, impact (held), recovery in 0.36 s, the same time as a 4-pose attack.
const M_IDLE = [0, 1, 2, 3, 2, 1], M_IDLE_FPS = 6, M_ATK = [4, 5, 5, 6, 7, 8, 8, 9, 10], M_ATK_FPS = 25;
const stripFrames = key => MOTION_SET.has(key) ? 10 : 3;
const SKILL_POSE = 20;   // skill poses (skill, ultimate, tap skill) are 20, 21, 22: clear of a full motion's frames 1-10
// PERSONALITY. A Mythic shows its mood in how it holds and moves itself while it waits (brief: posture and animation
// speed, never eyes). mood() adds that to the standing movement; persona.js draws the small things around the figure.
const MOOD = { astro: 'sleepy', wanderer: 'sad', falcon: 'calm', colossus: 'grumpy', sunarch: 'nervous', sundragon: 'playful', jewel: 'vain', sat: 'busy', blaze: 'restless', chef: 'sniff', breaker: 'flex' };
// how fast a character with poses shifts between its two stances, when its mood sets the pace (shifts a second)
const PACE = { astro: 0.45, wanderer: 0.5, falcon: 0.5, colossus: 0.65, sunarch: 2.5, sat: 2.3, blaze: 2, sundragon: 1.6, jewel: 0.7,
  clock: 0.6, spirit: 0.45, tortoise: 0.4, keeper: 0.5, storm: 1.7, caravan: 1.4, wanderer_lb: 0.5, wanderer_tf: 0.9, stormdrg: 0.7, tridragon: 0.8 };   // the patient, the moody, the steady, the careful, the impatient, the coin flipper
function mood(key, t, seed, o) {
  const m = MOOD[key.replace(/_(lb|tf|\d+)$/, '')]; if (!m) return;
  const ph = (seed || 0) * 0.37;
  if (m === 'sleepy') {            // nods off slowly, wakes with a jolt, ruffles
    const u = (t / 3.2 + ph) % 1;
    if (u < 0.72) { const d = u / 0.72; o.rot += 0.11 * d * d; o.dy += 1.3 * d; }
    else if (u < 0.8) { const j = (u - 0.72) / 0.08; o.rot += 0.11 * (1 - j); o.dy += 1.3 - 4.5 * Math.sin(Math.PI * j); }
    else { const r = (u - 0.8) / 0.2; o.rot += 0.035 * Math.sin(r * 34) * (1 - r); o.sx *= 1 + 0.03 * Math.sin(r * 34) * (1 - r); }
  } else if (m === 'sad') { const s = Math.sin(Math.PI * ((t / 3.4 + ph) % 1)); o.sy *= 1 - 0.04 * s; o.rot += 0.045 * s; o.dy += s; }   // a slow sigh
  else if (m === 'calm') { o.sx = 1 + (o.sx - 1) * 0.3; o.sy = 1 + (o.sy - 1) * 0.3; o.rot *= 0.3; o.dx *= 0.3; }                        // stands still
  else if (m === 'grumpy') {       // a heavy stomp
    const u = (t / 2.6 + ph) % 1;
    if (u < 0.12) o.dy -= 3.2 * Math.sin(Math.PI * u / 0.12);
    else if (u < 0.3) { const g = 1 - (u - 0.12) / 0.18; o.sy *= 1 - 0.07 * g; o.sx *= 1 + 0.06 * g; }
    o.rot += 0.012 * Math.sin(t * 17 + ph);   // a grumbling rattle
  } else if (m === 'nervous') {    // jitters, and glances the other way
    o.dx += 0.7 * Math.sin(t * 23 + ph * 9); o.dy += 0.4 * Math.sin(t * 31 + ph * 5);
    const u = (t / 2.2 + ph) % 1; if (u > 0.82) o.turn = -1;
  } else if (m === 'playful') {    // a happy hop with a wiggle (no full roll: the upright Sun Dragon drawings would turn upside down)
    const u = (t / 3 + ph) % 1;
    if (u < 0.3) { const q = u / 0.3; o.dy -= 5 * Math.sin(Math.PI * q); o.rot += 0.14 * Math.sin(q * 12.566); }
  } else if (m === 'vain') { o.sy *= 1 + 0.028 * Math.sin(t * 1.4 + ph); o.rot -= 0.035; }                                                // slow breathing, chin up
  else if (m === 'busy') { o.rot += 0.03 * Math.sin(t * 9 + ph); o.dy += 0.8 * Math.sin(t * 13 + ph); }                                   // never quiet
  else if (m === 'restless') { o.dx += 1.6 * Math.sin(t * 4.3 + ph); o.rot += 0.05 * Math.sin(t * 5.1 + ph); }                            // never stands still
  else if (m === 'sniff') { const u = (t / 2.1 + ph) % 1; if (u < 0.22) o.dy += 1.6 * Math.abs(Math.sin(u / 0.22 * 6.2832)); }            // two quick sniffs
  else if (m === 'flex') { const u = (t / 2.4 + ph) % 1; if (u < 0.22) { const f = Math.sin(Math.PI * u / 0.22); o.sx *= 1 + 0.07 * f; o.sy *= 1 + 0.05 * f; } }   // shows off
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const settle = fn => { try { fn(); } catch (e) { console.error('[art] refresh failed', e); } };

export const Sprites = {
  on: true,
  has(key) { return this.on && IMG.has(key); },
  /** does this character have its extra poses (loaded or not yet) */
  hasAct(key) { return ACT_SET.has(key); },
  /** are its extra poses loaded and ready to draw */
  actReady(key) { return ACT.has(key); },
  /** [height above the feet line, half width] of the figure, as shares of its frame's height */
  box(key) { return ART_BOX[key] || DEFAULT_BOX; },
  /** the height in board units of the frame of `key` drawn at scale s (the figure itself stands H_STD * s tall) */
  dim(key, s) { return H_STD * s * (SIZE[key] || 1) / this.box(key)[0]; },
  /** The scale at which a fighter stands `fill` of a tile tall (tile: tw by th board units). A character that is meant to
      look small (SIZE) comes out smaller, and a wide one (a beast, a golem) is held to that share of the tile's width. */
  fitScale(key, fill, tw, th) {
    const [top, half] = this.box(key), sz = SIZE[key] || 1;
    return Math.min(fill * th / H_STD, fill * tw * top / (2 * half * H_STD * sz));
  },
  /** called once when every picture has been tried (loaded or failed), so caches can rebuild */
  onReady(fn) { if (started && left === 0) fn(); else waiters.push(fn); },
  /** called each time a character's extra poses or optional Limit Break art arrive */
  onAct(fn) { actWaiters.push(fn); },
  /** called each time an optional normal raider picture arrives */
  onFoe(fn) { foeWaiters.push(fn); },
  /** called each time an optional battlefield ground texture arrives */
  onEnv(fn) { envWaiters.push(fn); },
  load() {
    if (started || typeof Image === 'undefined') return;
    started = true; left = UNIT_ART.length;
    const done = () => { if (--left === 0) for (const fn of waiters.splice(0)) settle(fn); };
    for (const key of UNIT_ART) {
      loadFirst(unitArtPaths(key), im => { IMG.set(key, im); done(); }, () => { console.error('[art] could not load', key); done(); });
    }
    // Optional Limit Break forms (.png or .webp): loaded silently, falling back to procedural LB_FORMS when absent.
    for (const key of OPTIONAL_UNIT_ART) {
      if (IMG.has(key)) continue;
      loadFirst([...unitArtPaths(key)].reverse(), im => { IMG.set(key, im); for (const fn of actWaiters) settle(fn); });
    }
    // Optional illustrated normal raiders (.png or .webp): loaded silently, falling back to procedural drawings when absent.
    for (const key of FOE_ART) {
      foeAsked.add(key);
      loadFirst(foeArtPaths(key), im => { FOE_IMG.set(key, im); for (const fn of foeWaiters) settle(fn); });
    }
  },
  /** The picture for normal raider `e` on raider look `theme` (0..4), or '' (then it is drawn by code). Most exact first:
      foe_t<look>_<kind><a|b> (b falls back to a, except on the Oasis look where a and b are different fruits) or
      foe_t<look>_stone, then the class pictures foe_fruit / foe_veg / foe_stone (per look, or for all looks). */
  foeKey(e, theme) {
    if (!this.on || !e) return '';
    const th = Math.min(4, Math.max(0, theme | 0)), stone = e.kind === 4;
    const base = (stone || e.cls === 'r') ? 'foe_stone'
      : e.cls === 'v' ? 'foe_veg'
      : e.cls === 'f' ? 'foe_fruit'
      : (e.kind === 1 || e.kind === 2) ? 'foe_veg' : 'foe_fruit';
    const own = 'foe_t' + th + '_';
    for (const key of stone ? [own + 'stone', base + '_t' + th, base] : [own + e.kind + (e.v ? 'b' : 'a'), th > 0 && e.v ? own + e.kind + 'a' : '', base + '_t' + th, base]) {
      if (!key) continue;
      if (!foeAsked.has(key) && typeof Image !== 'undefined') {
        foeAsked.add(key);
        loadFirst(foeArtPaths(key), im => { FOE_IMG.set(key, im); for (const fn of foeWaiters) settle(fn); });
      }
      if (FOE_IMG.has(key)) return key;
    }
    return '';
  },
  /** Which way raider `e` walks, 1 right or -1 left: its picture faces right and is mirrored for the way back. x: where it stands
      on the board now. Up and down the road it keeps the side it had; a crawl or a stun does not turn it. */
  foeFace(e, x) {
    if (e.face) return e.face;
    if (e._fx == null && e.d != null) { e._fx = x; e._face = pathPos(e.d + 2)[0] < pathPos(e.d)[0] - 0.01 ? -1 : 1; return e._face; }   // first time seen: look down the road
    const dx = x - (e._fx == null ? x : e._fx); e._fx = x;
    if (dx > 0.02) e._face = 1; else if (dx < -0.02) e._face = -1;
    return e._face || 1;
  },
  /** Draw an illustrated normal raider centered horizontally with feet near +r * 1.05. */
  drawFoe(c, key, r, glow) {
    if (!this.on) return false;
    const im = FOE_IMG.get(key);
    if (!im) return false;
    const sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height;
    if (!sw || !sh) return false;
    const h = r * 2.55, w = h * sw / sh, y0 = r * 1.05 - h;
    c.save();
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(im, -w / 2, y0, w, h);
    if (glow > 0) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha *= Math.min(1, glow);
      c.drawImage(im, -w / 2, y0, w, h);
    }
    c.restore();
    return true;
  },
  /** Optional illustrated battlefield ground for map index `level` (0..7), or null if absent/still loading. */
  envGround(level) {
    const lv = Math.max(0, level | 0);
    if (!envAsked.has(lv) && typeof Image !== 'undefined') {
      envAsked.add(lv);
      loadFirst(envGroundPaths(lv), im => { ENV_IMG.set(lv, im); for (const fn of envWaiters) settle(fn); });
    }
    return ENV_IMG.get(lv) || null;
  },
  /** fetch a character's extra poses (once); until they arrive it stays on its first picture */
  need(key) {
    if (!ACT_SET.has(key) || asked.has(key) || typeof Image === 'undefined') return;
    asked.add(key);
    const im = new Image();
    im.decoding = 'async'; im.src = unitActPath(key);
    im.decode().then(() => { ACT.set(key, im); for (const fn of actWaiters) settle(fn); }, e => console.error('[art] could not load the poses of', key, e));
  },
  /** the Ink Kraken cut into his body and his tentacles (kraken.js), once loaded */
  krakenParts() {
    if (!this._kp) { this._kp = 1; loadFirst([unitActPath(KRAKEN).replace('_act', '_parts')], im => { this._kim = im; for (const fn of actWaiters) settle(fn); }, () => console.error('[art] no Kraken parts')); }
    return this._kim || null;
  },
  /** fetch a character's skill poses (once); until they arrive it keeps to its normal poses */
  needSkill(key) {
    if (!SKILL_SET.has(key) || skillAsked.has(key) || typeof Image === 'undefined') return;
    skillAsked.add(key);
    const im = new Image();
    im.decoding = 'async'; im.src = unitSkillPath(key);
    im.decode().then(() => { SKILL.set(key, im); for (const fn of actWaiters) settle(fn); }, e => console.error('[art] could not load the skill poses of', key, e));
  },
  /** A skill pose to show now, or 0. s: { sp, ult, actp }, the seconds left on the skill, ultimate and tap skill
      timers. Ultimate first (Sunfall), then the tap skill (Rain of Blades), then the skill (Thousand Edges). */
  skillPose(key, s) {
    if (!s || !SKILL_SET.has(key)) return 0;
    const p = s.ult > 0.05 ? SKILL_POSE + 1 : s.actp > 0 ? SKILL_POSE + 2 : s.sp > 0 ? SKILL_POSE : 0;
    if (p && !SKILL.has(key)) { this.needSkill(key); return 0; }
    return p;
  },
  /** Which drawing to show: 0 first idle stance, 1 second idle stance, 2 wind-up, 3 strike.
      t: seconds; seed: differs per tile so neighbours are out of step; at: seconds since its attack began, or null. */
  /** how many different pictures this character has: 11 with full motion, 4 with poses, else 1 */
  poses(key) { return !ACT_SET.has(key) || !ACT.get(key) ? 1 : MOTION_SET.has(key) ? 11 : 4; },
  poseAt(key, t, seed, at) {
    if (!ACT_SET.has(key)) return 0;
    if (MOTION_SET.has(key)) {
      if (at != null && at >= 0 && at < M_ATK.length / M_ATK_FPS) return M_ATK[Math.floor(at * M_ATK_FPS)];
      return M_IDLE[Math.floor(t * M_IDLE_FPS + (seed || 0) * 3.7) % M_IDLE.length];
    }
    if (at != null && at >= 0 && at < STRIKE) return at < WIND ? 2 : 3;
    return Math.floor(t * ((PACE[key] || PACE[key.replace(/_\d+$/, '')]) || TEMPO[kindOf(key)]) + (seed || 0) * 0.61) & 1;
  },
  /** Movement of the whole figure: offsets in px at scale 1 (dx is toward the way it faces), a lean in radians, and
      a stretch. A character with poses moves less here, because its drawings already do the moving. */
  motion(key, t, seed, at) {
    const k = kindOf(key), ph = (seed || 0) * 1.7, o = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 }, posed = ACT_SET.has(key);
    if (posed) {
      // a soft bounce in step with the change of stance: the change falls mid-bounce, where the eye expects movement
      const b = Math.sin(Math.PI * (t * ((PACE[key] || PACE[key.replace(/_\d+$/, '')]) || TEMPO[k]) + (seed || 0) * 0.61));
      o.sy = 1 + 0.022 * b; o.sx = 1 - 0.012 * b;
      if (k === 'f') o.dy = -2 + 2 * Math.sin(t * 1.9 + ph);
      if (k === 'j') { const h = Math.abs(b); o.dy = -2.6 * h; }
      if (at == null || at < 0 || at >= STRIKE) { mood(key, t, seed, o); return o; }
      if (at < WIND) { const r = at / WIND; o.dx -= 2.2 * r; o.rot -= 0.035 * r; o.sy *= 1 + 0.03 * r; }       // gather
      else { const g = 1 - (at - WIND) / (STRIKE - WIND), e = g * g; o.dx += 5 * e; o.rot += 0.05 * e; o.sx *= 1 + 0.05 * e; o.sy *= 1 - 0.035 * e; if (k === 'b') o.dy -= 5 * Math.sin(Math.PI * (1 - g)); }
      return o;
    }
    const s1 = Math.sin(t * 2.1 + ph), s2 = Math.sin(t * 1.3 + ph * 0.7);
    // standing: each kind breathes, sways, hums or hovers in its own way
    if (k === 'p') { o.sy = 1 + 0.02 * s1; o.sx = 1 - 0.009 * s1; o.rot = 0.02 * s2; o.dx = 0.8 * s2; }
    else if (k === 'r') { o.sy = 1 + 0.016 * s1; o.sx = 1 - 0.007 * s1; o.rot = 0.013 * s2; }
    else if (k === 'b') { o.sy = 1 + 0.03 * s1; o.sx = 1 - 0.015 * s1; o.rot = 0.022 * Math.sin(t * 3.4 + ph); o.dx = s2; }
    else if (k === 't') { o.dy = 0.4 * Math.sin(t * 9 + ph) + 0.7 * s2; o.rot = 0.014 * Math.sin(t * 7.1 + ph); o.sy = 1 + 0.012 * s1; }
    else if (k === 'h') { const b = Math.sin(t * 1.25 + ph); o.sy = 1 + 0.026 * b; o.sx = 1 - 0.013 * b; o.rot = 0.01 * s2; }
    else if (k === 'f') { o.dy = -2.6 + 2.6 * Math.sin(t * 1.9 + ph); o.rot = 0.035 * s2; o.sy = 1 + 0.014 * s1; }
    else { const h = Math.abs(Math.sin(t * 2.6 + ph)); o.dy = -3.4 * h; o.sy = 0.93 + 0.13 * h; o.sx = 1.06 - 0.1 * h; }
    if (at == null || at < 0) { mood(key, t, seed, o); return o; }
    // attacking
    if (k === 'p') {           // lean back, strike forward, recover
      const u = at / 0.36; if (u >= 1) return o;
      if (u < 0.22) { const b = u / 0.22; o.dx -= 4 * b; o.rot -= 0.1 * b; }
      else if (u < 0.45) { const f = (u - 0.22) / 0.23; o.dx += -4 + 14 * f; o.rot += -0.1 + 0.27 * f; o.sx *= 1 + 0.07 * f; o.sy *= 1 - 0.03 * f; }
      else { const g = 1 - (u - 0.45) / 0.55, e = g * g; o.dx += 10 * e; o.rot += 0.17 * e; o.sx *= 1 + 0.07 * e; }
    } else if (k === 'r') {    // the shot kicks back, then settles
      const u = at / 0.32; if (u >= 1) return o; const kick = Math.exp(-u * 5) * (1 - u);
      o.dx -= 5.5 * kick; o.rot -= 0.08 * kick; o.sy *= 1 - 0.035 * kick; o.sx *= 1 + 0.02 * kick;
    } else if (k === 'b') {    // a short pounce
      const u = at / 0.4; if (u >= 1) return o; const a = Math.sin(Math.PI * u);
      o.dx += 8 * a; o.dy -= 8 * a; o.rot += 0.13 * Math.sin(2 * Math.PI * u) * (1 - u * 0.4); o.sx *= 1 + 0.06 * a;
    } else if (k === 't') {    // a pulse and a shake
      const u = at / 0.32; if (u >= 1) return o; const d = Math.exp(-u * 4) * (1 - u), w = 1 + 0.1 * d * Math.cos(u * 18);
      o.sx *= w; o.sy *= w; o.dx += 1.6 * d * Math.sin(u * 40);
    } else if (k === 'h') {    // rise, slam down, squash
      const u = at / 0.46; if (u >= 1) return o;
      if (u < 0.35) { const r = u / 0.35; o.dy -= 7 * r; o.sy *= 1 + 0.06 * r; o.rot -= 0.05 * r; }
      else if (u < 0.5) { const f = (u - 0.35) / 0.15; o.dy -= 7 * (1 - f); o.rot += -0.05 + 0.13 * f; o.dx += 3 * f; }
      else { const g = 1 - (u - 0.5) / 0.5, e = g * g; o.sy *= 1 - 0.11 * e; o.sx *= 1 + 0.09 * e; o.rot += 0.08 * e; o.dx += 3 * e; }
    } else if (k === 'f') {    // dip forward and breathe out
      const u = at / 0.38; if (u >= 1) return o; const a = Math.sin(Math.PI * u);
      o.dx += 5.5 * a; o.rot += 0.1 * a; o.sx *= 1 + 0.06 * a; o.dy += 1.5 * a;
    } else {                   // squash and spring
      const u = at / 0.34; if (u >= 1) return o; const w = Math.sin(2 * Math.PI * u) * (1 - u);
      o.sy *= 1 - 0.2 * w; o.sx *= 1 + 0.16 * w; o.dx += 3 * clamp01(1 - u) * Math.sin(Math.PI * u);
    }
    return o;
  },
  /** Draw one figure with its feet at (x, y). Returns false when there is no picture, so the caller draws the old art.
      st.t, st.a: time and attack progress, used to pick the pose and the movement.
      st.pose: draw exactly this pose (the HD renderer bakes each pose once and picks per frame).
      st.still: draw it at rest (the HD renderer moves the whole view itself).
      st.glow: 0..1, a white flash over the figure (a boss being struck).
      st.nofit: allow it to reach past the canvas edge (a boss on the top road). Otherwise a figure that would be
                cut off by its own canvas is drawn smaller, so a card always shows the whole character.
      st.nocen: stand the picture's centre on x instead of the body's (2 or 3 figures sharing a tile keep their spacing). */
  draw(c, key, x, y, s, st) {
    if (!this.on) return false;
    let im = IMG.get(key); if (!im) return false;
    st = st || {};
    const seed = x * 0.37 + y * 0.11, at = st.a > 0 ? (1 - st.a) * 0.36 : null;
    let pose = st.pose != null ? st.pose : st.still ? 0 : this.skillPose(key, st) || this.poseAt(key, st.t || 0, seed, at), sxp = 0, sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height;
    if (pose >= SKILL_POSE) { const strip = SKILL.get(key); if (strip) { sw = (strip.naturalWidth || strip.width) / 3; sh = strip.naturalHeight || strip.height; sxp = (pose - SKILL_POSE) * sw; im = strip; } else { this.needSkill(key); pose = 0; } }
    else if (pose > 0) { const strip = ACT.get(key); if (strip) { sw = (strip.naturalWidth || strip.width) / stripFrames(key); sh = strip.naturalHeight || strip.height; sxp = (pose - 1) * sw; im = strip; } else { this.need(key); pose = 0; } }
    const [top0, half0, top = top0, half1 = half0] = this.box(key);   // the whole picture (a hand-set box may size on a part of it)
    // a lone figure stands with its body (not its picture) on x: shift the frame by where the body sits in it (BodyX.ts)
    const BX = BODY_X[key] || [], bx = st.nocen ? 0 : (BX[pose] ?? BX[0] ?? 0), half = half1 + Math.abs(bx) * sw / sh;
    let d = this.dim(key, s);
    if (!st.nofit && c.getTransform) {   // keep the whole figure inside its canvas
      const m = c.getTransform(), k = Math.hypot(m.a, m.b) || 1, fx = m.a * x + m.c * y + m.e, fy = m.b * x + m.d * y + m.f;
      const roomUp = fy - 2, roomSide = Math.min(fx, c.canvas.width - fx) - 2;
      const f = Math.min(1, roomUp / (top * d * k * 1.03), roomSide / (half * d * k));
      if (f > 0.2 && f < 1) d *= f;
    }
    const m = st.still ? null : this.motion(key, st.t || 0, seed, at), w = d * sw / sh;
    const fl = (!st.still && st.ang != null && Math.cos(st.ang) < -0.05 ? -1 : 1) * (m && m.turn ? m.turn : 1);   // pictures face right; turn to aim left (a nervous one glances back)
    c.save();
    if (m) {
      // (no ground shadow under characters: the owner's rule since 11 Dec)
      c.translate(x + m.dx * s * fl, y + m.dy * s); c.rotate(m.rot * fl); c.scale(m.sx * fl, m.sy);
    } else c.translate(x, y);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    const x0 = -w / 2 - bx * w;
    const parts = st.kraken && key === KRAKEN && this.krakenParts();
    if (parts) { drawKraken(c, parts, st.kraken, krakenPose(pose), x0, -d * FEET, w, d); c.restore(); return true; }
    c.drawImage(im, sxp, 0, sw, sh, x0, -d * FEET, w, d);
    if (st.glow > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= Math.min(1, st.glow); c.drawImage(im, sxp, 0, sw, sh, x0, -d * FEET, w, d); }
    c.restore();
    return true;
  },
};
Sprites.load();
