import { gatePts, SQUARE, fieldAt, roadSpans, CH, COLS, CW, FH, H, LOOP, MYTH, P0, P1x, P1y, ROWS, TEAMN, UNITS, W, cellCenter, perchTile, pathPos, roadLines } from '../../core/game';
import { Shared } from '../../state/shared';
import { CD_STAGE } from '../classic/creatures.js';
import { defShield, inkPool, drawEnvImage, drawGroup, groupScale, ell, fmtHp, fruit, ln, shade, splitMark, projPose, projHead } from '../classic/art.js';
import { STONE_COL, drawStone, slowOverlay, slowQuick, stoneShield, stunOverlay, stunQuick } from '../classic/status.js';
import { drawFoe } from '../classic/foes.js';
import { BOARDS, RGB, pulses, qalaGate, teamOverlay } from '../../ui/app.js';
import { hasAi } from '../classic/aiart.js';
import { $, cv, srand } from '../../ui/dom.js';
import { unitAnim } from '../../ui/effects.js';
import { MANIFEST, readyFiles } from '../../assets/AssetManifest';
import { Sprites } from '../sprites.js';
import { krakenLook, krakenPose } from '../kraken.js';
import { Head } from '../headroom.js';
import { Rift } from '../fracturefx.js';
import { BOSS_COL, bossAbove, bossAt, bossBar, bossFallPose, bossGeo, bossKey, bossSeen, bossWalk, drawBoss } from '../boss.js';
import { loadImages } from '../../assets/AssetLoader';
import { TextureAtlas } from './TextureAtlas';
import { AnimationController } from '../../animations/AnimationController';
import { UNIT_ANIMS, ENEMY_ANIMS } from '../../animations/AnimationDefinitions';
import { ObjectPool } from '../../utils/ObjectPool';
import { drawD } from '../interp';

/* ==HD== PixiJS 8 battlefield renderer (prototype).
   The game logic (core) is untouched: this file only READS the game state G every frame and draws it.
   Layers: environment -> ground (platform glow, shadows) -> entities (units + raiders, sorted by feet y) -> projectiles -> particles -> light.
   The 2D canvas stays on top for interface overlays (pills, bars of abilities, boss bars, ultimates, banners), so every existing effect keeps working.
   Art: every visual has a key in HD_MANIFEST. When a finished asset file (e.g. from Scenario) is marked ready, it is loaded;
   until then a stand-in texture is baked once from the current drawings. */
const HD = {
  on: false, ready: false, failed: false, app: null, el: null, L: {}, uv: [], ev: new Map(), pool: { e: [], b: [], p: [] },
  want: (() => { try { return localStorage.getItem('qala.gfx') !== 'classic'; } catch (e) { return true; } })()
};
// bake resolution (texture pixels per board unit) for stand-ins made from the current drawings: matches the
// screen (board scale x device pixels), so phones don't hold 3x-size frames they can't show. Set in HD.fit.
let BK = 2;

// ---------- asset manifest: typed, in src/assets/AssetManifest.ts ----------
const HD_MANIFEST = MANIFEST;

// ---------- asset manager: preload real files when they exist, otherwise bake once; reuse; free per level ----------
const RETIRED = [];
const HDA = {
  tex: new Map(),
  files: new Map(),   // url -> Texture for real art files
  atlas: null,         // TextureAtlas, created when PixiJS is ready
  async preload(onProgress) {
    const imgs = await loadImages(readyFiles(), onProgress);
    for (const [url, im] of imgs) this.files.set(url, PIXI.Texture.from(im));
  },
  get(key, make) { let t = this.tex.get(key); if (!t) { t = make(); this.tex.set(key, t); } return t; },
  // useAtlas: unit and raider frames (rebaked on resize / level) go on atlas pages; the rest stays separate
  bake(w, h, draw, res, useAtlas) { if (useAtlas && this.atlas) return this.atlas.bake(w, h, res || BK, draw); const r = res || BK, cnv = document.createElement('canvas'); cnv.width = Math.ceil(w * r); cnv.height = Math.ceil(h * r); const c = cnv.getContext('2d'); c.scale(r, r); draw(c); const t = PIXI.Texture.from(cnv); t._r = r; return t; },
  /** take textures out of the cache without destroying them (see HD.retire) */
  take(prefix) { const out = []; for (const [k, t] of this.tex) if (k.startsWith(prefix)) { out.push(t); this.tex.delete(k); } return out; },
  clear(prefix) { for (const [k, t] of this.tex) if (!prefix || k.startsWith(prefix)) { try { t.destroy(!t._atlas); } catch (e) { console.error('[HD] texture cleanup', e); } this.tex.delete(k); } }
};

// AI pictures arrived or were switched: bake the unit frames again
/* the old pictures stay on screen until each figure's new one is drawn (a few per frame), then go (retire) */
const renew = (...pre) => retire(pre.flatMap(p => HDA.take(p)), null);
window.addEventListener('qala:art', () => renew('unit.'));
Sprites.onReady(() => { try { renew('unit.', 'enemy.'); } catch (e) { console.error('[HD] art refresh', e); } });   // rebake once the bundled pictures are in
Sprites.onAct(() => { try { renew('unit.'); } catch (e) { console.error('[HD] pose refresh', e); } });   // a character's extra poses or optional LB art arrived: bake them
Sprites.onFoe(() => { try { renew('enemy.'); } catch (e) { console.error('[HD] foe refresh', e); } });   // an optional normal raider picture arrived: bake it
Sprites.onEnv(() => { try { HDA.clear('env.'); HD.envKey = ''; } catch (e) { console.error('[HD] env refresh', e); } });   // an optional illustrated ground arrived: repaint
// ---------- stand-in textures baked from the current drawings ----------
const UB = { w: 170, h: 170, ox: 85, oy: 140 };      // unit bake box, feet at (ox, oy)
const EB = { w: 72, h: 72, ox: 36, oy: 40 };          // raider bake box, body centre at (ox, oy)
const BAKE_MAX = 2;
let bakes = 0;   // drawn in this frame
function texUnit(c, frame, pose, keep) {
  const u = UNITS[c.u], lv = (c.pw || 0) + 1, stg = u.gl ? CD_STAGE(lv) : 0;
  const art = Sprites.has(u.lbOf || u.id); if (art) frame = pose | 0;   // a picture has up to four poses, or 11 with full motion (sprites.js): each is baked once, the view picks one per frame
  const kr = c._kl; if (kr) pose = frame = kr.g < 1 ? 0 : krakenPose(frame);   // the Ink Kraken before he has all his tentacles
  const key = 'unit.' + u.id + '|' + (kr ? 'k' + kr.n + (kr.g < 1 ? '.' + kr.from + '.' + kr.g : '') + '|' : '') + c.n + '|' + stg + '|' + (c.tf ? 1 : 0) + '|' + (c.sword || 0) + '|' + frame + (c.lb ? '|lb' : '');
  // A pose nobody has seen yet has to be drawn first, and that takes a few milliseconds: at most BAKE_MAX a frame. A defender
  // that is already on screen keeps its last picture for that moment (a frame or two), so a fight never freezes the game.
  if (keep && !HDA.tex.has(key) && bakes >= BAKE_MAX) return null;
  return HDA.get(key, () => (bakes++, HDA.bake(UB.w, UB.h, g => {
    const atk = !art && frame >= 4 ? [0.9, 0.7, 0.45][frame - 4] : 0;   // attack frames: 4 charging, 5 swing / shot, 6 hit (drawn characters; pictures use their poses)
    if (c.lb) { g.shadowColor = 'rgba(255,40,40,.95)'; g.shadowBlur = 10 * BK; }   // Limit Break: red glow along the outline
    drawGroup(g, u, c.n, UB.ox, UB.oy - 22, { lb: c.lb, t: frame < 4 ? frame * 0.42 : 0.3, ang: 0, a: atk, melee: u.melee, sp: 0, ult: 0, sword: c.sword || 0, tf: c.tf, still: art, pose: art ? frame : undefined, kraken: kr, lv: u.gl ? [1, 3, 6, 9, 10][stg] : 1 });
  }, 0, true)));
}
function enemyR(e) { const stone = e.kind === 4; return (e.boss ? 18 : stone ? 11.5 : [8.5, 9.5, 11, 12][e.kind]) * (1 + Shared.FTH * 0.05) * (e.mini ? 0.66 : e.split ? 1.1 : 1); }
const BOSS_BOX = 3;   // an illustrated boss needs a box three raiders wide and tall
function texEnemy(e, frame, pose) {
  const bk = bossKey(e); if (bk) frame = pose | 0;   // one baked picture per pose; its walk is done on the view (and above the board, see headroom.js)
  const fk = !bk && !e.boss ? Sprites.foeKey(e, Shared.FTH) : '';
  if (fk) frame = 0;
  const key = 'enemy.' + Shared.FTH + '.' + e.kind + '.' + (e.v || 0) + '|' + (e.boss ? 1 : 0) + (e.mini ? 'm' : '') + (e.split ? 's' : '') + '|' + (e.cls || '') + (fk ? '|sp:' + fk : '') + '|' + frame;
  const big = bk ? BOSS_BOX : e.boss ? 1.9 : 1;
  return HDA.get(key, () => HDA.bake(EB.w * big, EB.h * big, g => {
    const r = enemyR(e), stone = e.kind === 4, x = EB.ox * big, y = EB.oy * big;
    if (bk) { g.save(); g.translate(x, y); drawBoss(g, bk, r, frame ? { rot: 0, sx: 1, sy: 1, face: 1, pose: frame } : null); g.restore(); return; }
    g.save(); g.translate(x, y);
    if (fk) {
      Sprites.drawFoe(g, fk, r, 0);
    } else {
      const foot = stone ? shade(STONE_COL[Shared.FTH] || STONE_COL[0], 0.55) : '#4a3520';
      Shared.OUT = false; ell(g, -r * 0.4, r * 0.95, r * 0.28, r * 0.18, foot); ell(g, r * 0.4, r * 0.95, r * 0.28, r * 0.18, foot);
      Shared.OUT = true; Shared.OUTW = e.boss ? 1.6 : 1.2;
      const t = frame * 0.18;
      if (stone) drawStone(g, e.v, r, e.boss, t, Shared.FTH); else if (Shared.FTH > 0) drawFoe(g, e.kind, e.v, r, e.boss, t, Shared.FTH); else fruit(g, e.kind, e.v, r, e.boss, t);
      Shared.OUT = false;
    }
    if (e.split) splitMark(g, r, 0.4, e);
    else if (e.mini) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(r * 0.15, -r * 0.95); g.lineTo(-r * 0.1, -r * 0.45); g.lineTo(r * 0.12, -r * 0.1); g.stroke(); }
    g.restore();
    if (e.cls === 'r') stoneShield(g, x + r * 0.85, y - r * 0.75, e.boss ? 1.6 : 1); else if (e.cls) defShield(g, x + r * 0.85, y - r * 0.75, e.cls, e.boss ? 1.6 : 1);
  }, 0, true));
}
function texSimple(key) {
  return HDA.get(key, () => {
    if (key === 'fx.shadow') return HDA.bake(64, 24, g => { const gr = g.createRadialGradient(32, 12, 2, 32, 12, 32); gr.addColorStop(0, 'rgba(30,18,8,.55)'); gr.addColorStop(0.6, 'rgba(30,18,8,.22)'); gr.addColorStop(1, 'rgba(30,18,8,0)'); g.fillStyle = gr; g.save(); g.scale(1, 0.375); g.beginPath(); g.arc(32, 32, 32, 0, 7); g.fill(); g.restore(); }, 2);
    if (key === 'fx.inkpool') return HDA.bake(500, 500, g => { g.translate(250, 250); inkPool(g, 249); }, 1);
    if (key === 'fx.ring') return HDA.bake(64, 64, g => { g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.shadowColor = '#fff'; g.shadowBlur = 4; g.beginPath(); g.arc(32, 32, 24, 0, 7); g.stroke(); }, 2);   // the soft ring a boss stands on
    // Attack and hit effects in the cel style of the characters: flat colour, a dark outline, no blur. Names are cel.<shape>.<colour>.
    if (key.startsWith('cel.')) {
      const [, shape, cn] = key.split('.'), [pale, col] = FXCOL[cn] || FXCOL.cream, OL = '#2b1d12';
      const star = (g, n, r1, r0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r0 : r1 * (1 - ((i * 7) % 5) * 0.04); g[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); };
      return HDA.bake(64, 64, g => {
        g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = OL;
        if (shape === 'star') { star(g, 8, 29, 14); g.lineWidth = 3.4; g.stroke(); g.fillStyle = col; g.fill(); star(g, 8, 18, 8.5); g.fillStyle = pale; g.fill(); }
        else if (shape === 'flash') { star(g, 4, 29, 8); g.lineWidth = 3; g.stroke(); g.fillStyle = col; g.fill(); star(g, 4, 17, 5); g.fillStyle = pale; g.fill(); }
        else if (shape === 'slash') {
          g.beginPath(); g.arc(30, 32, 28, -1.15, 1.15); g.arc(17, 32, 27, 1.0, -1.0, true); g.closePath(); g.lineWidth = 3; g.stroke(); g.fillStyle = col; g.fill();
          g.beginPath(); g.arc(30, 32, 25, -0.85, 0.85); g.arc(22, 32, 24.5, 0.78, -0.78, true); g.closePath(); g.fillStyle = pale; g.fill();
        } else if (shape === 'claw') {
          for (const dy of [-15, 0, 15]) { g.beginPath(); g.moveTo(8, 26 + dy); g.quadraticCurveTo(36, 24 + dy, 58, 40 + dy); g.quadraticCurveTo(34, 33 + dy, 8, 26 + dy); g.closePath(); g.lineWidth = 3; g.stroke(); g.fillStyle = dy ? col : pale; g.fill(); }
        } else if (shape === 'ring') { g.beginPath(); g.arc(32, 32, 26, 0, 7); g.lineWidth = 6.4; g.stroke(); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); }
        else { for (const [x, y, r] of [[24, 36, 13], [40, 38, 12], [32, 26, 12]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 3; g.stroke(); } g.fillStyle = col; for (const [x, y, r] of [[24, 36, 13], [40, 38, 12], [32, 26, 12]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = pale; g.beginPath(); g.arc(29, 27, 6, 0, 7); g.fill(); }   // puff
      }, 3);
    }
    if (key === 'fx.chip') return HDA.bake(16, 16, g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(8, 0.5); g.lineTo(12.5, 8); g.lineTo(8, 15.5); g.lineTo(3.5, 8); g.closePath(); g.fill(); }, 4);
    // raider type icons at the left of the health bar: fruit = a pink drop, vegetable = a green leaf, stone = a grey pebble
    if (key === 'ui.cls.f') return HDA.bake(10, 10, g => { g.fillStyle = '#5aa8ff'; g.strokeStyle = '#0e2a4a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(5, 0.8); g.bezierCurveTo(8.6, 4.6, 9, 9.2, 5, 9.2); g.bezierCurveTo(1, 9.2, 1.4, 4.6, 5, 0.8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(3.3, 5, 1.2, 2); }, 4);
    if (key === 'ui.cls.v') return HDA.bake(10, 10, g => { g.fillStyle = '#ff9a3a'; g.strokeStyle = '#4a2408'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(1, 9); g.bezierCurveTo(1, 3, 5, 0.8, 9.2, 0.8); g.bezierCurveTo(9.2, 5, 7, 9, 1, 9); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(1.5, 8.5); g.lineTo(7, 3); g.stroke(); }, 4);
    if (key === 'ui.cls.r') return HDA.bake(10, 10, g => { g.fillStyle = '#b8b0a2'; g.strokeStyle = '#2a2622'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(5, 5.6, 4, 3.4, 0, 0, 7); g.fill(); g.stroke(); }, 4);
    // speed marks at the right of the bar: ">>" for a fast raider, an anvil for a slow bulky one
    if (key === 'ui.fast') return HDA.bake(12, 8, g => { g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.lineCap = g.lineJoin = 'round'; for (const ox of [1.5, 6]) { g.beginPath(); g.moveTo(ox, 1.5); g.lineTo(ox + 3.5, 4); g.lineTo(ox, 6.5); g.stroke(); } }, 4);
    if (key === 'ui.bulk') return HDA.bake(12, 9, g => { g.fillStyle = '#4b4f57'; g.strokeStyle = '#111'; g.lineWidth = 1; g.beginPath(); g.moveTo(0.8, 1.5); g.lineTo(11.2, 1.5); g.lineTo(9, 4.2); g.lineTo(7.4, 4.2); g.lineTo(8.6, 8); g.lineTo(3.4, 8); g.lineTo(4.6, 4.2); g.lineTo(2.4, 4.2); g.closePath(); g.fill(); g.stroke(); }, 4);
    // a shield bubble, white so it can be tinted by the type it blocks
    if (key === 'fx.bubble') return HDA.bake(48, 48, g => { const r = g.createRadialGradient(24, 24, 8, 24, 24, 23); r.addColorStop(0, 'rgba(255,255,255,0.05)'); r.addColorStop(0.75, 'rgba(255,255,255,0.22)'); r.addColorStop(1, 'rgba(255,255,255,0.65)'); g.fillStyle = r; g.beginPath(); g.arc(24, 24, 22, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(17, 15, 6, 3, -0.6, 0, 7); g.fill(); }, 2);
    if (key === 'ui.hpbar') return HDA.bake(20, 6, g => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, 20, 6, 3); g.fill(); }, 4);
    if (key === 'proj.bolt') return HDA.bake(30, 10, g => {
      g.lineCap = 'round'; g.strokeStyle = '#5a3a1e'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(3, 5); g.lineTo(24, 5); g.stroke();
      g.strokeStyle = '#a7774a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(4, 4.4); g.lineTo(23, 4.4); g.stroke();
      g.fillStyle = '#dfe6ee'; g.beginPath(); g.moveTo(29.5, 5); g.lineTo(23, 1.6); g.lineTo(24.6, 5); g.lineTo(23, 8.4); g.closePath(); g.fill(); g.strokeStyle = '#59636e'; g.lineWidth = 0.7; g.stroke();
      g.fillStyle = '#e4572e'; g.beginPath(); g.moveTo(2, 5); g.lineTo(7.5, 1.2); g.lineTo(9, 5); g.lineTo(7.5, 8.8); g.closePath(); g.fill();
    }, 4);
    if (key === 'fx.glow.lb') return HDA.bake(84, 34, g => {   // Limit Break: red ring on the tile
      const rx = CW * 0.52, ry = rx * 0.34, gr = g.createRadialGradient(42, 17, 2, 42, 17, rx * 1.5); gr.addColorStop(0, 'rgba(255,46,46,.65)'); gr.addColorStop(1, 'rgba(255,46,46,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(42, 17, rx * 1.5, ry * 1.7, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,46,46,.95)'; g.lineWidth = 2.8; g.beginPath(); g.ellipse(42, 17, rx, ry, 0, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(255,190,170,.55)'; g.lineWidth = 1; g.beginPath(); g.ellipse(42, 17, rx * 0.72, ry * 0.72, 0, 0, 7); g.stroke(); }, 3);
    if (key === 'fx.aura.lb') return HDA.bake(96, 110, g => {   // Limit Break: red aura behind the body
      const gr = g.createRadialGradient(48, 55, 6, 48, 55, 52); gr.addColorStop(0, 'rgba(255,46,46,.72)'); gr.addColorStop(0.55, 'rgba(255,46,46,.38)'); gr.addColorStop(1, 'rgba(255,46,46,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(48, 55, 44, 54, 0, 0, 7); g.fill(); }, 2);
    if (key.startsWith('fx.glow.')) { const tier = +key.slice(8), rgb = RGB[tier], myth = tier === MYTH; return HDA.bake(84, 34, g => {
      const rx = CW * (myth ? 0.5 : 0.4), ry = rx * 0.34, gr = g.createRadialGradient(42, 17, 2, 42, 17, rx * 1.4); gr.addColorStop(0, 'rgba(' + rgb + ',.6)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(42, 17, rx * 1.4, ry * 1.6, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(' + rgb + ',.3)'; g.beginPath(); g.ellipse(42, 17, rx, ry, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(' + rgb + ',.95)'; g.lineWidth = tier >= 3 ? 2.6 : 2; g.stroke(); }, 3); }
    return PIXI.Texture.WHITE;
  });
}

// ---------- projectiles ----------
// static shapes (turned towards the target) and spinning ones; coin, sand, zap and the wave family change
// shape every frame, so they stay on the canvas overlay
const PROJ_SPIN = { pebble: (t, k) => k * 12, star: t => t * 10, gust: t => t * 18, gear: t => t * 12, wind: t => t * 20, sunfire: t => t * 6 };
const HD_PROJ = new Set(['arrow', 'bolt', 'bullet', 'heavy', 'stone', 'ice', 'oil', 'spit', 'ember', 'icebreath', 'bluefire', 'breath', 'sunarrow', 'ball', 'feather', 'fire', 'spear', 'meteor', ...Object.keys(PROJ_SPIN)]);
// bake box per type, as [half length, half height] in board units around the head (tracers and breath trail behind)
const PROJ_BOX = { bullet: [30, 6], heavy: [44, 8], icebreath: [26, 9], breath: [26, 9], bluefire: [40, 14], meteor: [28, 12], fire: [18, 8], spear: [16, 6], sunarrow: [20, 6], star: [9, 9], gust: [11, 11], wind: [10, 10], gear: [8, 8], sunfire: [10, 10] };
function texProj(p) {
  const [hl, hh] = PROJ_BOX[p] || [14, 8];
  return HDA.get('proj.' + p, () => HDA.bake(hl * 2, hh * 2, g => { g.translate(hl, hh); projHead(g, { p }, 0, 0, 0.5); }, Math.min(4, BK * 1.25)));
}
const projSprites = [];

// ---------- the battlefield: painted once per level and size, in three-quarter style (raised platforms, curbs, soft light) ----------
function paintGround(g) {
  const th = Shared.THEME | 0, B = BOARDS[th] || BOARDS[0], R = srand(11 + th), RR = (a, b) => a + R() * (b - a);
  const envImg = Sprites.envGround(th);
  if (envImg) {
    drawEnvImage(g, envImg, W, H);
    // Subtle dark wash so the road and raised stone platforms stay super readable over detailed art
    g.fillStyle = 'rgba(18,12,8,.16)'; g.fillRect(0, 0, W, H);
  } else {
    const gr = g.createLinearGradient(0, 0, W * 0.4, H); gr.addColorStop(0, B.ground[0]); gr.addColorStop(1, B.ground[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 900; k++) { g.fillStyle = R() < 0.5 ? 'rgba(80,50,20,.10)' : 'rgba(255,255,255,.16)'; const s = RR(0.6, 1.6); g.fillRect(RR(0, W), RR(0, H), s, s); }
  }
  // inner field: grass/sand with soft blades and an ambient-occlusion edge next to the road
  const fx0 = P0 + 21, fw = P1x - P0 - 42, fh = P1y - P0 - 42;
  const ao = (x, y, w, h, dir) => { const a = dir === 'v' ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h); a.addColorStop(0, 'rgba(20,10,0,.30)'); a.addColorStop(1, 'rgba(20,10,0,0)'); g.fillStyle = a; g.fillRect(x, y, w, h); };
  for (let f = 0; f < TEAMN; f++) {
    const [ox, oy] = fieldAt(f), fy0 = P0 + 21 + oy; g.save(); g.translate(ox, 0);
    if (envImg) {
      // Let the illustrated ground shine through behind the raised stone platforms while tinting the inner court subtly
      g.save(); g.globalAlpha = 0.28;
      const fg = g.createLinearGradient(0, fy0, 0, fy0 + fh); fg.addColorStop(0, shade(B.field[0], 1.06)); fg.addColorStop(1, B.field[1]);
      g.fillStyle = fg; g.fillRect(fx0, fy0, fw, fh);
      g.restore();
    } else {
      const fg = g.createLinearGradient(0, fy0, 0, fy0 + fh); fg.addColorStop(0, shade(B.field[0], 1.06)); fg.addColorStop(1, B.field[1]);
      g.fillStyle = fg; g.fillRect(fx0, fy0, fw, fh);
      g.lineCap = 'round';
      for (let k = 0; k < 1400; k++) { const x = RR(fx0, fx0 + fw), y = RR(fy0, fy0 + fh), h = RR(1.5, 3.4); g.strokeStyle = R() < 0.5 ? 'rgba(40,80,20,.20)' : 'rgba(255,255,220,.22)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + RR(-0.8, 0.8), y - h); g.stroke(); }
      // Map-specific baked field accents when using procedural ground
      if (th === 1) {
        g.strokeStyle = 'rgba(175,125,52,.22)'; g.lineWidth = 1.2;
        for (let k = 0; k < 22; k++) { const y0 = RR(fy0, fy0 + fh), x0 = RR(fx0 - 20, fx0 + fw); g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + 20, y0 - 4, x0 + 44, y0 + 4, x0 + 68, y0); g.stroke(); }
      } else if (th === 2) {
        g.strokeStyle = 'rgba(95,38,18,.30)'; g.lineWidth = 0.9;
        for (let k = 0; k < 16; k++) { let x = RR(fx0, fx0 + fw), y = RR(fy0, fy0 + fh); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += RR(-10, 10); y += RR(-8, 8); g.lineTo(x, y); } g.stroke(); }
      } else if (th === 3) {
        for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(145,178,205,.26)'; g.beginPath(); g.ellipse(RR(fx0 + 16, fx0 + fw - 16), RR(fy0 + 12, fy0 + fh - 12), RR(10, 20), RR(4, 7), 0, 0, 7); g.fill(); }
      } else if (th === 4) {
        g.strokeStyle = 'rgba(217,166,58,.18)'; g.lineWidth = 1;
        for (let x = fx0 + 20; x < fx0 + fw; x += 33) { g.beginPath(); g.moveTo(x, fy0); g.lineTo(x, fy0 + fh); g.stroke(); }
      } else if (th >= 5) {
        g.strokeStyle = 'rgba(255,90,30,.28)'; g.lineWidth = 1.1;
        for (let k = 0; k < 14; k++) { let x = RR(fx0, fx0 + fw), y = RR(fy0, fy0 + fh); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += RR(-12, 12); y += RR(-9, 9); g.lineTo(x, y); } g.stroke(); }
      }
    }
    ao(fx0, fy0, fw, 10, 'h'); ao(fx0, fy0, 8, fh, 'v');
    g.restore();
  }
  // road: cobbles with a lit top edge and a dark lower lip (three-quarter look), curbs with a visible front face
  g.lineJoin = 'round'; g.lineCap = TEAMN > 1 ? 'square' : 'butt';
  const road = (dy) => { g.beginPath(); for (const L of roadLines()) L.forEach(([x, y], k) => k ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy)); };
  g.strokeStyle = 'rgba(30,18,6,.35)'; g.lineWidth = 46; road(3); g.stroke();
  g.strokeStyle = B.road[0]; g.lineWidth = 42; road(0); g.stroke();
  g.strokeStyle = B.road[1]; g.lineWidth = 34; road(0); g.stroke(); g.lineCap = 'butt';
  for (const [d0, d1] of roadSpans()) for (let d = d0; d < d1; d += 7) {
    const [x, y] = pathPos(d), [x2, y2] = pathPos(d + 1), horiz = Math.abs(x2 - x) >= Math.abs(y2 - y);
    for (const off of [-10, 0, 10]) {
      const cx = x + (horiz ? RR(-1.5, 1.5) : off + RR(-1, 1)), cy = y + (horiz ? off + RR(-1, 1) : RR(-1.5, 1.5)), w = RR(5.2, 7.2), h = RR(4.2, 6);
      g.fillStyle = 'rgba(40,24,10,.35)'; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2 + 1.2, w, h, 2); g.fill();
      g.fillStyle = B.cob[Math.floor(R() * B.cob.length)]; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(cx - w / 2 + 1, cy - h / 2 + 0.6, w - 2, 1);
    }
  }
  const curb = (x, y, w, h) => { g.fillStyle = shade(B.edge[0], 1.1); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, w, 0.8); };
  const yEnd = H - P0, xEnd = W - P0;
  curb(P0 - 21, P0 - 21, xEnd - P0 + 42, 2.4);
  g.fillStyle = shade(B.edge[1], 0.85); { const tri = SQUARE && TEAMN === 3, x0 = tri ? P0 + 230 : P0; g.fillRect(x0 - 21, yEnd + 21, (tri ? 460 : xEnd - P0) + 42, 3.2); if (tri) { g.fillRect(P0 - 21, P0 + FH + 21, 230, 3.2); g.fillRect(x0 + 460 + 21, P0 + FH + 21, 230, 3.2); } }
  for (let f = 0; f < TEAMN; f++) { const [ox, oy] = fieldAt(f), fy0 = P0 + 21 + oy; curb(fx0 + ox, fy0 - 2.4, fw, 2.4); g.fillStyle = shade(B.edge[1], 0.85); g.fillRect(fx0 + ox, fy0 + fh, fw, 3); }   // front faces facing the camera
  // raised stone platforms for every tile: lit top, darker front face, soft shadow on the ground
  const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), ch = sh => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k); return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')'; };
  const top0 = mix(B.edge[0], '#efe4cc', 0.62), top1 = mix(B.edge[0], '#cdbb98', 0.55), face = mix(B.edge[1], '#7c6a55', 0.45), rim = mix(B.edge[1], '#5a4a3a', 0.5);
  for (let i = 0; i < COLS * ROWS; i++) {
    const [cx, cy] = cellCenter(i), x = cx - CW / 2 + 6, y = cy - CH / 2 + 7, w = CW - 12, h = CH - 18;
    const sg = g.createRadialGradient(cx, y + h + 7, 2, cx, y + h + 7, w * 0.62); sg.addColorStop(0, 'rgba(20,12,4,.38)'); sg.addColorStop(1, 'rgba(20,12,4,0)'); g.fillStyle = sg; g.fillRect(x - 12, y + h - 6, w + 24, 24);
    g.fillStyle = rim; g.beginPath(); g.roundRect(x - 0.8, y - 0.8, w + 1.6, h + 7.6, 10); g.fill();                 // dark outline
    g.fillStyle = face; g.beginPath(); g.roundRect(x, y + 3, w, h + 4, 9); g.fill();                                   // front face toward the camera
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 1; k < 4; k++) g.fillRect(x + (w / 4) * k, y + h + 1, 0.8, 5);      // block seams on the face
    const tg = g.createLinearGradient(x, y, x + w * 0.4, y + h); tg.addColorStop(0, top0); tg.addColorStop(1, top1);
    g.fillStyle = tg; g.beginPath(); g.roundRect(x, y, w, h, 9); g.fill();
    g.strokeStyle = 'rgba(90,70,45,.35)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 6); g.stroke();   // carved inner border
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 8, y + 1.3); g.lineTo(x + w - 8, y + 1.3); g.stroke();
    for (let k = 0; k < 26; k++) { g.fillStyle = R() < 0.5 ? 'rgba(90,70,45,.16)' : 'rgba(255,255,255,.28)'; g.fillRect(x + 3 + R() * (w - 6), y + 3 + R() * (h - 6), 1, 1); }
    g.strokeStyle = 'rgba(80,60,40,.28)'; g.lineWidth = 0.7; g.beginPath(); const cx0 = x + w * (0.2 + R() * 0.5), cy0 = y + h * 0.25; g.moveTo(cx0, cy0); g.lineTo(cx0 + 4, cy0 + 6); g.lineTo(cx0 + 1, cy0 + 11); g.stroke();
  }
  // the raiders' gate where the road starts (team: at every row they can enter by, and the Qal'a gate at the end)
  const gate = (x, y) => {
    g.fillStyle = 'rgba(20,10,4,.35)'; g.beginPath(); g.ellipse(x, y + 10, 16, 6, 0, 0, 7); g.fill();
    g.fillStyle = shade(B.wallD, 1.0); g.beginPath(); g.roundRect(x - 13, y - 20, 26, 26, [12, 12, 2, 2]); g.fill();
    g.fillStyle = '#20140c'; g.beginPath(); g.roundRect(x - 8, y - 13, 16, 19, [8, 8, 1, 1]); g.fill();
    g.strokeStyle = shade(B.wall, 1.2); g.lineWidth = 1.4; g.beginPath(); g.roundRect(x - 13, y - 20, 26, 26, [12, 12, 2, 2]); g.stroke();
  };
  if (TEAMN === 1) gate(P0, P0);
  else if (SQUARE) for (const [x, y] of gatePts()) gate(x, y);   // every player's own gate
  else { for (let k = 0; k < TEAMN; k++) gate(k % 2 ? P1x : P0, P0 + k * FH); qalaGate(g, TEAMN % 2 ? P0 : P1x, P0 + TEAMN * FH); }
  if (TEAMN > 1) teamOverlay(g);
  // ambient light & vignette tuned per map theme so every map has its own mood while keeping tiles crisp
  const lightTop = th === 3 ? 'rgba(180,210,245,.16)' : th === 4 ? 'rgba(255,190,130,.14)' : th >= 5 ? 'rgba(255,110,60,.18)' : th === 2 ? 'rgba(255,205,155,.20)' : 'rgba(255,236,190,.20)';
  const lightBot = th === 3 ? 'rgba(18,28,58,.24)' : th === 4 ? 'rgba(18,22,38,.26)' : th >= 5 ? 'rgba(55,8,12,.30)' : th === 2 ? 'rgba(72,26,12,.22)' : 'rgba(40,30,70,.16)';
  const lg = g.createLinearGradient(0, 0, W, H); lg.addColorStop(0, lightTop); lg.addColorStop(0.55, 'rgba(255,236,190,0)'); lg.addColorStop(1, lightBot); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, th >= 5 ? 'rgba(32,6,6,.36)' : 'rgba(20,10,0,.28)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

// ---------- start-up ----------
HD.boot = async function () {
  if (HD.ready || HD.failed || HD.booting) return; HD.booting = true;
  // PixiJS is bundled and loaded on demand (its own file), so the classic view starts without waiting for it
  if (!window.PIXI) try { window.PIXI = await import('../pixi'); } catch (e) { console.error('[HD] PixiJS failed to load', e); }
  if (!window.PIXI) { HD.failed = true; gfxLabels(); return; }
  try {
    const el = document.createElement('canvas'); el.id = 'hdcv'; el.setAttribute('aria-hidden', 'true');
    $('stage').insertBefore(el, cv);
    const app = new PIXI.Application();
    await app.init({ canvas: el, width: 300, height: 200, backgroundAlpha: 0, antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio || 1, 2), preference: 'webgl', autoStart: false, sharedTicker: false });
    HD.app = app; HD.el = el;
    const L = HD.L, mk = (sort) => { const c = new PIXI.Container(); if (sort) c.sortableChildren = true; app.stage.addChild(c); return c; };
    HD.root = app.stage;
    L.env = mk(); L.ground = mk(); L.ent = mk(true); L.proj = mk(); L.fx = mk(); L.ui = mk();
    L.envSprite = new PIXI.Sprite(); L.env.addChild(L.envSprite);
    HDA.atlas = new TextureAtlas(PIXI);
    await HDA.preload();
    HD.ready = true; HD.on = HD.want; HD.fit(); gfxLabels();
  } catch (e) { console.error('[HD] could not start, using Classic graphics', e); HD.failed = true; HD.on = false; try { HD.el && HD.el.remove(); } catch (e2) { /* already gone */ } gfxLabels(); }
};
HD.fit = function () {
  if (!HD.ready) return;
  const s = cv._s, w = W * s, h = H * s;
  HD.el.style.width = w + 'px'; HD.el.style.height = h + 'px'; HD.el.style.left = cv.offsetLeft + 'px'; HD.el.style.top = cv.offsetTop + 'px';
  HD.app.renderer.resize(w, h);
  HD.app.stage.scale.set(s);
  HD.envKey = '';
  const bk = Math.max(1.25, Math.min(3, Math.round(s * Math.min(window.devicePixelRatio || 1, 2) * 1.15 * 4) / 4));
  if (bk !== BK) {   // screen size changed: rebake stand-ins at the new size
    // the old pictures are still on screen until the next frame gives every view a new one: destroying them now made the
    // renderer draw a destroyed texture (TypeError ... addressModeU) whenever the board changed size. Destroy them a little later.
    BK = bk; retire(HDA.take('unit.').concat(HDA.take('enemy.')), HDA.atlas);
    if (HDA.atlas) HDA.atlas = new TextureAtlas(PIXI);
  }
  HD.el.style.display = HD.on ? '' : 'none';
};
/** textures and an atlas that left the cache: destroyed once nothing can still be showing them */
function retire(tex, atlas) { RETIRED.push({ at: performance.now(), tex, atlas }); }
function sweepRetired() {
  while (RETIRED.length && performance.now() - RETIRED[0].at > 3000) {
    const r = RETIRED.shift();
    for (const t of r.tex) { try { t.destroy(!t._atlas); } catch (e) { console.error('[HD] texture cleanup', e); } }
    if (r.atlas) { try { r.atlas.destroy(); } catch (e) { console.error('[HD] atlas cleanup', e); } }
  }
}
HD.setOn = function (v) { HD.want = v; try { localStorage.setItem('qala.gfx', v ? 'hd' : 'classic'); } catch (e) { console.warn('[storage] could not save on this device', e); } HD.on = v && HD.ready; if (HD.el) HD.el.style.display = HD.on ? '' : 'none'; Shared.boardCv = null; gfxLabels(); };
HD.level = function () {
  HDA.clear('env.'); HD.envKey = '';
  for (const v of HD.uv) if (v) v.free(); HD.uv = [];
  HD.ev.forEach(v => enemyPool.release(v)); HD.ev.clear();
  for (const v of DYING) enemyPool.release(v); DYING.length = 0;
  // the atlas keeps frames between levels; start a fresh one if it has grown large
  if (HDA.atlas && HDA.atlas.pageCount > 4) { HDA.clear('unit.'); HDA.clear('enemy.'); HDA.atlas.destroy(); HDA.atlas = new TextureAtlas(PIXI); }
};

// ---------- entities ----------
function mkSprite(layer, tex, ax, ay) { const s = new PIXI.Sprite(tex); s.anchor.set(ax == null ? 0.5 : ax, ay == null ? 0.5 : ay); layer.addChild(s); return s; }
// A defender on a tile. Its AnimationController decides the frame: idle loop, attack when it fires
// (timed to the attack), special on abilities/ultimates. 'impact' events throw a few sparks at the target.
class UnitView {
  constructor(i) {
    const L = HD.L; this.glow = mkSprite(L.ground, texSimple('fx.glow.0')); this.shadow = mkSprite(L.ground, texSimple('fx.shadow')); this.body = mkSprite(L.ent, PIXI.Texture.EMPTY, UB.ox / UB.w, UB.oy / UB.h);
    this.aura = mkSprite(L.ent, texSimple('fx.aura.lb')); this.aura.visible = false;   // Limit Break aura, behind the body
    this.anim = new AnimationController(UNIT_ANIMS, i * 0.217);   // offset so neighbours don't bob in sync
    this.prevAtk = 0; this.prevUlt = 0; this.prevSp = 0; this.special = 0;
  }
  free() { if (this.pool) this.pool.destroy(); this.glow.destroy(); this.shadow.destroy(); this.body.destroy(); this.aura.destroy(); }
  /** the Ink Kraken's pool: on the ground, under every character and raider */
  poolFor(c, u, x, y, t) {
    if (!c.tn) { if (this.pool) this.pool.visible = false; return; }
    if (!this.pool) { this.pool = mkSprite(HD.L.ground, texSimple('fx.inkpool')); HD.L.ground.addChildAt(this.pool, 0); }
    const q = Math.min(1, (c._po = (c._po || 0) + 0.03)); this.pool.visible = true; this.pool.x = x; this.pool.y = y; this.pool.alpha = 0.62 * q; this.pool.scale.set(u.range / 250 * (0.3 + 0.7 * q) * (1 + 0.012 * Math.sin(t * 1.7))); this.pool.rotation = t * 0.05;
  }
  hide() { if (this.pool) this.pool.visible = false; this.glow.visible = this.shadow.visible = this.body.visible = this.aura.visible = false; }
  // read what the game just did and start the matching animation
  sense(c, u) {
    if ((c.ultT || 0) > this.prevUlt + 0.01 || (c.sp || 0) > this.prevSp + 0.01 || (c.actPoseT || 0) > (this.prevActP || 0) + 0.01) { this.anim.play('special', { restart: true }); this.special = 1; }
    else if ((c.atkT || 0) > this.prevAtk + 0.01) {
      const window = u.melee ? 0.25 : 0.18, clip = UNIT_ANIMS.clips.attack;   // finish the swing inside the attack window
      this.anim.play('attack', { restart: true, speed: (clip.frames.length / clip.fps) / window / 1.5 });
    }
    this.prevAtk = c.atkT || 0; this.prevUlt = c.ultT || 0; this.prevSp = c.sp || 0; this.prevActP = c.actPoseT || 0;
    this.anim.face(Math.cos(c.ang || 0));
  }
}
// A raider. Pooled: views are reused instead of created per raider. Walk (slower when slowed), hit
// (flash), death (squash, fade, pop of sparks) before the view goes back to the pool.
class EnemyView {
  constructor() { const L = HD.L; this.shadow = mkSprite(L.ground, texSimple('fx.shadow')); this.aura = mkSprite(L.ground, texSimple('fx.ring')); this.aura.blendMode = 'add'; this.aura.visible = false; this.bk = ''; this.box = new PIXI.Container(); L.ent.addChild(this.box); this.body = mkSprite(this.box, PIXI.Texture.EMPTY); this.flash = mkSprite(this.box, PIXI.Texture.EMPTY); this.flash.blendMode = 'add';
    const bt = texSimple('ui.hpbar'); this.barBg = mkSprite(L.ui, bt, 0, 0.5); this.barTrail = mkSprite(L.ui, bt, 0, 0.5); this.barFill = mkSprite(L.ui, bt, 0, 0.5); this.barIc = mkSprite(L.ui, texSimple('ui.cls.f'), 1, 0.5); this.barMk = mkSprite(L.ui, texSimple('ui.fast'), 0, 0.5); this.barSh = mkSprite(L.ui, bt, 0, 0.5); this.shB = mkSprite(this.box, texSimple('fx.bubble')); this.shB.visible = false; this.stepT = 0; this.barBg.tint = 0x1b1016; this.barTrail.tint = 0xfff1d6; this.trail = 1; this.prevHit = 0;
    this.anim = new AnimationController(ENEMY_ANIMS); this.e = null;
    this.anim.on(ev => { if (ev === 'pop' && this.e) { spawnSparks(this.box.x, this.box.y - 4, this.e.boss ? 0xffd27a : 0xfff0c8, this.e.boss ? 14 : 6); if (!this.e.boss) spawnFx('cel.puff.dust', this.box.x, this.box.y - 2, 8, 19, 0.3, { vy: -12, hold: 0.35 }); } }); }
  free() { for (const s of [this.shadow, this.aura, this.barBg, this.barTrail, this.barFill, this.barIc, this.barMk, this.barSh]) s.destroy(); this.box.destroy({ children: true }); }
  show(v) { this.shadow.visible = this.box.visible = v; if (!v) this.aura.visible = this.barBg.visible = this.barTrail.visible = this.barFill.visible = this.barIc.visible = this.barMk.visible = this.barSh.visible = false; }
  reset(e) { this.e = e; this.bk = ''; this.aura.visible = false; this.body.y = this.flash.y = 0; this.body.rotation = this.flash.rotation = 0; this.anim.play('walk', { restart: true, force: true }); this.anim.time = Math.random(); this.trail = e.hp / e.max; this.prevHit = 0; this.box.alpha = 1; this.box.rotation = 0; this.show(true); }
}
const enemyPool = new ObjectPool(() => new EnemyView(), v => { v.show(false); v.e = null; });
// one palette everywhere: Physical orange, Special blue. A raider's colour is the type it resists:
// fruits resist Special (blue), vegetables resist Physical (orange), stones both (grey)
const CLS_COL = { f: 0xff6f8a, v: 0x5cc85a, r: 0xb8b0a2 };
const SH_COL = { p: 0xff9a3a, s: 0x5aa8ff };   // a shield's colour is the type it blocks
// fast or bulky, measured against the raiders on the road right now (so it follows the map's own speed)
let SPD_MED = 0;
function speedKind(e) { if (!SPD_MED) return ''; const q = e.spd / SPD_MED; return e.cls === 'r' || q < 0.85 ? 'bulk' : q > 1.12 ? 'fast' : ''; }
// a fruit bursts into pink juice and dark seeds, a vegetable into green leaves, a stone into grey grit
function burst(e, v) {
  const x = v.box.x, y = v.box.y - 4, n = e.boss ? 10 : 5;
  if (e.cls === 'v') { spawnSparks(x, y, 0x5cc85a, n + 2); spawnSparks(x, y, 0x2f8a3a, n); }
  else if (e.cls === 'r') spawnSparks(x, y, 0xb8b0a2, n + 2);
  else { spawnSparks(x, y, 0xff6f8a, n + 2); spawnSparks(x, y, 0x3a2418, Math.max(2, n - 2)); }
}
const DYING = [];      // views playing their death animation
HD.stats = () => ({ enemyViews: enemyPool.created, enemyActive: HD.ev.size, dying: DYING.length, enemyIdle: enemyPool.idle, sparksIdle: HD.pool.p.length, atlasPages: HDA.atlas ? HDA.atlas.pageCount : 0, atlasTextures: HDA.atlas ? HDA.atlas.baked : 0, projectiles: projSprites.reduce((n, s) => n + (s.visible ? 1 : 0), 0) });
const PARTS = [];
// ---------- attack and hit effects ----------
// Shapes with an outline, like the characters: a star where a hit lands, a crescent for a blade, claw marks for a beast,
// a small flash where a shot leaves, a ring for a pulse or a special, a dust puff. Sizes are in board units.
const FXCOL = { blue: ['#e6f6ff', '#2f8cff'], ink: ['#dff9ff', '#38b6ff'], jade: ['#dcffe8', '#35d47e'], violet: ['#efe6ff', '#8b6bff'], cream: ['#fffbe9', '#ffd76a'], gold: ['#fff6c2', '#ffb31f'], cyan: ['#f0fdff', '#5fd2f5'], fire: ['#ffeeb0', '#ff7b2e'], white: ['#ffffff', '#f1e2c0'], dust: ['#f6ead0', '#dcc497'] };
const FAMFX = { blade: 'white', ranged: 'gold', beast: 'cream', tech: 'cyan', elem: 'fire', myth: 'gold' };
const LBFX = { keeper_x: 'fire', ink3_x: 'ink', wanderer_x: 'gold', jewel_x: 'cyan', chef_x: 'white', blaze_x: 'blue', colossus_x: 'fire', sundragon_x: 'violet', stormdrg_x: 'cyan', breaker_x: 'jade', falcon_x: 'gold', sat_x: 'cyan', sunarch_x: 'gold' };
const CHIP = { blue: 0x4fb0ff, ink: 0x4ad4f5, jade: 0x6dffb0, violet: 0xa28bff, cream: 0xffd76a, gold: 0xffc23a, cyan: 0x7fdcff, fire: 0xff8a3d, white: 0xfff3d2, dust: 0xe3cfa2 };
const FXS = [];
/** one effect sprite: grows from d0 to d1 (diameters) over `life` seconds, then is reused.
    o.pop: overshoot and settle · o.rot, o.spin · o.flip: mirrored · o.vx, o.vy: drift · o.hold: share of its life at full strength */
function spawnFx(tex, x, y, d0, d1, life, o) {
  if (FXS.length > 120 || Shared.fxOff) return;   // Effects off (Settings)
  o = o || {};
  const pool = HD.pool[tex] || (HD.pool[tex] = []);
  const sp = pool.pop() || mkSprite(HD.L.fx, texSimple(tex));
  const k = 1 / (64 * (sp.texture._r || 3));
  sp.visible = true; sp.alpha = 1; sp.x = x; sp.y = y; sp.rotation = o.rot || 0; sp.spin = o.spin || 0; sp.vx = o.vx || 0; sp.vy = o.vy || 0;
  sp.k0 = d0 * k; sp.k1 = d1 * k; sp.life = sp.max = life; sp.key = tex; sp.pop = !!o.pop; sp.fl = o.flip ? -1 : 1; sp.hold = o.hold == null ? 0.55 : o.hold;
  sp.scale.set(sp.k0 * sp.fl, sp.k0); FXS.push(sp);
}
function updateFx(dt) {
  for (let n = FXS.length - 1; n >= 0; n--) {
    const sp = FXS[n]; sp.life -= dt;
    if (sp.life <= 0) { sp.visible = false; FXS.splice(n, 1); HD.pool[sp.key].push(sp); continue; }
    const q = 1 - sp.life / sp.max;
    const e = sp.pop ? (q < 0.28 ? q / 0.28 * 1.2 : 1.2 - 0.2 * Math.min(1, (q - 0.28) / 0.22)) : 1 - (1 - q) * (1 - q);
    const k = sp.k0 + (sp.k1 - sp.k0) * e;
    sp.scale.set(k * sp.fl, k); sp.alpha = q < sp.hold ? 1 : 1 - (q - sp.hold) / (1 - sp.hold);
    sp.rotation += sp.spin * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt;
  }
}
// when a defender strikes: each kind of fighter has its own mark
function attackFx(u, x, y, flip, sc, special) {
  const c = LBFX[u.id] || FAMFX[u.fam] || 'cream', fx = x + 19 * flip * sc, fy = y - 7 * sc, left = flip < 0;
  if (u.melee && u.fam === 'beast') spawnFx('cel.claw.' + c, fx, fy, 15 * sc, 27 * sc, 0.22, { flip: left, rot: flip * 0.25, vx: flip * 26, hold: 0.5 });
  else if (u.melee) spawnFx('cel.slash.' + c, fx - 4 * flip * sc, fy, 20 * sc, 36 * sc, 0.19, { flip: left, rot: -flip * 0.7, spin: flip * 8, hold: 0.5 });
  else if (u.fam === 'tech') { spawnFx('cel.ring.' + c, x, y - 6 * sc, 9 * sc, 38 * sc, 0.3, { hold: 0.35 }); spawnFx('cel.flash.' + c, fx, fy, 6 * sc, 14 * sc, 0.13, { pop: true, rot: Math.random() * 1.6 }); }
  else spawnFx('cel.flash.' + c, fx, fy, 7 * sc, 18 * sc, 0.14, { pop: true, rot: Math.random() * 1.6 });
  if (special) {   // a special move: a shockwave on the ground and a burst
    spawnFx('cel.ring.' + c, x, y + 10 * sc, 18 * sc, 78 * sc, 0.46, { hold: 0.3 });
    spawnFx('cel.star.' + c, x, y - 12 * sc, 16 * sc, 38 * sc, 0.3, { pop: true, rot: Math.random() * 6.28, spin: 2 });
    spawnSparks(x, y - 8 * sc, CHIP[c], 9);
  }
}
// where a hit lands: a star that pops and fades, and a few chips. c: 'fire' on a burning raider, 'cyan' on a slowed one.
function impactFx(x, y, r, boss, c) {
  c = c || 'cream';
  const d = boss ? 27 : 14 + r * 0.6;
  spawnFx('cel.star.' + c, x, y, d * 0.45, d, 0.21, { pop: true, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 4 });
  spawnSparks(x, y, CHIP[c], boss ? 5 : 3);
}
// small flat chips that fly out and fall
function spawnSparks(x, y, col, n) {
  if (PARTS.length > 220 || Shared.fxOff) return;
  for (let k = 0; k < n; k++) {
    const p = HD.pool.p.pop() || mkSprite(HD.L.fx, texSimple('fx.chip'));
    p.visible = true; p.tint = col; p.x = x; p.y = y; const a = Math.random() * Math.PI * 2, sp = 45 + Math.random() * 95;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp * 0.7 - 34; p.life = p.max = 0.3 + Math.random() * 0.22; p.sz = (2.4 + Math.random() * 2.6) / 64; p.rotation = a; p.spin = (Math.random() - 0.5) * 16; PARTS.push(p);
  }
}

/** in a frame that had nothing new to draw: draw one pose of a defender on the board ahead of its first use */
let preAt = 0, prePose = 1;
function prebake() {
  const C = Shared.G.cells; if (!C.length) return;
  for (let tries = 0; tries < 6; tries++) {
    if (preAt >= C.length) { preAt = 0; prePose = prePose >= 10 ? 1 : prePose + 1; }
    const c = C[preAt++]; if (!c || c._hide) continue;
    const u = UNITS[c.u], base = u.lbOf || u.id, key = (c.lb || u.lbOf) && Sprites.has(base + '_lb') ? base + '_lb' : c.tf && Sprites.has(base + '_tf') ? base + '_tf' : base, n = Sprites.has(base) ? Sprites.poses(key) : 7;
    if (prePose < n) { texUnit(c, prePose, prePose); if (bakes) return; }
  }
}

// ---------- per-frame sync from the game state ----------
let spdAt = -1;   // the wave's normal speed is looked up five times a second
HD.render = function (t, dt, sx, sy) {
  if (!HD.on || !Shared.G) return;
  sweepRetired(); bakes = 0;
  const L = HD.L;
  // environment
  const ek = Shared.THEME + '|' + W + '|' + H + '|' + TEAMN + '|' + cv._s;
  if (HD.envKey !== ek) {
    HD.envKey = ek; HDA.clear('env.');
    const r = Math.min(3, cv._s * Math.min(window.devicePixelRatio || 1, 2));
    L.envSprite.texture = HDA.get('env.ground|' + ek, () => HDA.bake(W, H, paintGround, r));
    L.envSprite.scale.set(1 / r);
  }
  HD.root.x = sx || 0; HD.root.y = sy || 0;
  Rift.pit(PIXI, L.ground);   // World Fracture: the open ground under the boss
  // units
  Shared.G.cells.forEach((c, i) => {
    let v = HD.uv[i];
    if (!c || c._hide) { if (v) v.hide(); return; }
    if (!v) v = HD.uv[i] = new UnitView(i);
    const u = UNITS[c.u], [x0, y0] = cellCenter(i), A = unitAnim(c, x0, y0), p = pulses.find(q => q.i === i);
    v.sense(c, u); v.anim.update(dt);
    const st = v.anim.state, frame = v.anim.frame(), swing = st === 'attack' || st === 'special' ? Math.sin(v.anim.progress() * Math.PI) : 0;
    // which picture this defender shows: its own, its Limit Break form or its transformed form; and which of its poses
    const base = u.lbOf || u.id, artKey = (c.lb || u.lbOf) && Sprites.has(base + '_lb') ? base + '_lb' : c.tf && Sprites.has(base + '_tf') ? base + '_tf' : base;
    const starts = (st === 'attack' || st === 'special') && (!v.wasAtk || v.anim.progress() < v.lastPr - 0.2);
    const skp = Sprites.skillPose(artKey, { sp: c.sp, ult: c.ultT, actp: c.actPoseT });   // skill, ultimate or tap-skill pose while its timer runs
    c._kl = krakenLook(c, u.id, t);
    v.poolFor(c, u, x0, y0, t);
    const look = (c._kl ? 'k' + c._kl.n : '') + c.u + '|' + c.n + '|' + (c.lb ? 1 : 0) + (c.tf ? 1 : 0) + '|' + (c.sword || 0) + '|' + (c.pw || 0);   // the same figure as last frame? (then its old picture may stay a moment)
    const tx = texUnit(c, frame, skp || Sprites.poseAt(artKey, t, i, starts ? 0 : v.at == null ? 9 : v.at), v.look === look && v.body.texture !== PIXI.Texture.EMPTY && !v.body.texture.destroyed);
    if (tx) { v.body.texture = tx; v.look = look; }
    v.special = Math.max(0, v.special - dt * 1.6);
    const sc = A.sc * (p ? 1 + p.t * 0.5 : 1) / (v.body.texture._r || BK), flip = v.anim.facing, br = 1 + 0.018 * Math.sin(t * 3 + i);
    v.body.visible = v.glow.visible = true; v.shadow.visible = false;   // no ground shadow under characters
    // attack start: effects for every defender; pictures also get their own kind of movement (src/render/sprites.js)
    const atkNow = st === 'attack' || st === 'special', pr = v.anim.progress();
    if (atkNow && (!v.wasAtk || pr < v.lastPr - 0.2)) { v.at = 0; attackFx(u, A.x, A.y, flip, A.sc * 0.85, st === 'special'); }
    v.wasAtk = atkNow; v.lastPr = pr; v.at = (v.at == null ? 9 : v.at) + dt;
    const lab = hasAi(u.id);   // the owner's Art Lab picture: its own frames carry the motion, no extra body squash
    const M = !lab && Sprites.has(base) ? Sprites.motion(artKey, t, i, v.at) : null;
    // the scale its picture stands at on the tile (art.js): its movements follow that size
    const fs = M ? groupScale(u, c.n, { lb: c.lb, tf: c.tf, lv: u.gl ? [1, 3, 6, 9, 10][CD_STAGE((c.pw || 0) + 1)] : 1 }) || 1 : 1;
    v.body.x = A.x + (M ? M.dx * flip * A.sc * fs : 0); v.body.y = A.y + 18 + (M ? M.dy * A.sc * fs : 0); v.body.zIndex = A.y + 18 + (c._drag ? 5000 : i === perchTile() ? 40 : 0);   /* the Dragon Perch: raiders pass behind him */ v.body.rotation = M ? M.rot * flip : 0;
    const sw2 = lab ? 0 : swing;
    if (M) v.body.scale.set(sc * flip * (M.turn || 1) * M.sx * (1 + 0.06 * v.special), sc * M.sy * (1 + 0.06 * v.special));
    else v.body.scale.set(sc * flip * (1 + 0.05 * sw2 + 0.06 * v.special), sc * br * (1 - 0.04 * sw2 + 0.06 * v.special));
    v.body.alpha = c.rushT > 0 ? 0.28 : 1;   // the Feast Master is out on the road
    v.aura.visible = !!c.lb && !(c.rushT > 0);
    if (c.lb) { const p = 0.7 + 0.3 * Math.sin(t * 4 + i); v.aura.x = A.x; v.aura.y = A.y - 6; v.aura.zIndex = v.body.zIndex - 0.5; v.aura.alpha = p; v.aura.scale.set(A.sc / (v.aura.texture._r || 2) * (1.12 + 0.1 * p)); if (Math.random() < dt * 5) spawnSparks(A.x + (Math.random() - 0.5) * 30, A.y + 6, 0xff5a3a, 1); }
    v.glow.texture = texSimple(c.lb ? 'fx.glow.lb' : 'fx.glow.' + u.tier); v.glow.x = A.x; v.glow.y = A.y + 20; v.glow.alpha = Math.min(1, 0.8 + 0.2 * Math.sin(t * 3 + i) + v.special * 0.6); v.glow.scale.set(A.sc / 3 * (1 + v.special * 0.35));
    v.shadow.x = A.x; v.shadow.y = A.y + 19; v.shadow.scale.set(A.sc * (u.tier === MYTH ? 0.75 : 0.55) / 2, A.sc * 0.5 / 2);
  });
  for (let i = Shared.G.cells.length; i < HD.uv.length; i++) if (HD.uv[i]) HD.uv[i].hide();
  // raiders
  if (t - spdAt > 0.2 || t < spdAt) { spdAt = t; const sp = Shared.G.enemies.filter(e => !e.boss && e.cls !== 'r').map(e => e.spd).sort((p, q) => p - q); SPD_MED = sp.length >= 4 ? sp[sp.length >> 1] : 0; }   // the normal speed of this wave
  const seen = HD.seen || (HD.seen = new Set()); seen.clear();
  for (const e of Shared.G.enemies) {
    if (e.dead || e.hp <= 0) continue;
    seen.add(e);
    let v = HD.ev.get(e);
    if (!v) { v = enemyPool.acquire(); v.reset(e); HD.ev.set(e, v); }
    let x = e._sx, y = e._sy; const stone = e.kind === 4, slow = e.slowT > 0, stun = e.stunT > 0, r = enemyR(e);   // _sx, _sy: worked out once per frame (app.js loop)
    const bk = bossKey(e), bw = bk ? bossWalk(e, t, drawD(e), slow, stun) : null, bg = bk ? bossGeo(bk, r) : null;
    if (bk) { [x, y] = bossAt(bk, x, y, r); bossSeen(e, bk); }
    // animation state from the game: hit when struck, run for quick split halves, walk otherwise
    if (e.hitT > v.prevHit + 0.02) { v.anim.play('hit', { restart: true }); if (t - (v.fxT || 0) > 0.09) { v.fxT = t; const fc = e.burnT > 0 ? 'fire' : slow ? 'cyan' : 'cream'; if (bk) impactFx(x + (Math.random() - 0.5) * bg.hw, y + bg.feet - bg.h * (0.22 + Math.random() * 0.4), r, true, fc); else impactFx(x + (Math.random() - 0.5) * r * 0.8, y - r * (0.15 + Math.random() * 0.5), r, e.boss, fc); } }
    else if (v.anim.state !== 'hit') v.anim.play(e.mini ? 'run' : 'walk');
    v.prevHit = e.hitT;
    v.anim.speed = stun ? 0 : slow ? 0.45 : 1;
    v.anim.update(dt);
    const hop = bw ? bw.hop : stun ? 0 : Math.abs(Math.sin(t * (stone ? 4.5 : 9) * (slow ? 0.45 : 1) + e.d * 0.07)) * (e.boss ? 2 : stone ? 1.2 : 2.5) * (slow ? 0.5 : 1);
    const tex = texEnemy(e, v.anim.frame(), bw ? bw.pose : 0);
    const ay = bk ? (EB.oy * BOSS_BOX + bg.feet) / (EB.h * BOSS_BOX) : EB.oy / EB.h;   // a boss pivots on its feet
    v.body.texture = v.flash.texture = tex; v.body.anchor.set(0.5, ay); v.flash.anchor.set(0.5, ay);
    const jx = stun ? Math.sin(t * 55 + (e.id || 0)) * 0.9 : 0, jr = stun ? Math.sin(t * 7 + (e.id || 0)) * (bk ? 0.05 : 0.13) : 0;
    v.box.x = x + jx; v.box.y = y - hop; v.box.zIndex = y + r;
    v.box.rotation = jr;
    const er = tex._r || BK; v.box.scale.set(1 / er, 1 / er);
    if (bk) { v.body.y = v.flash.y = bg.feet * er; v.body.rotation = v.flash.rotation = bw.rot; v.body.scale.set(bw.sx * bw.face, bw.sy); }
    else {   // a raider with its own picture turns the way it walks and waddles; the ones drawn by code face the front
      const pic = !e.boss && !!Sprites.foeKey(e, Shared.FTH), land = hop < 0.4 && !stun ? 0.06 : 0;
      v.body.y = v.flash.y = 0; v.body.rotation = v.flash.rotation = pic && !stun ? Math.sin(t * (stone ? 4.5 : 9) * (slow ? 0.45 : 1) + e.d * 0.07) * 0.07 : 0;
      v.body.scale.set((1 + land) * (pic ? Sprites.foeFace(e, e._sx) : 1), 1 - land);
    }
    v.flash.scale.copyFrom(v.body.scale);
    v.shB.visible = !!e.sh;   // the shield bubble round the whole raider, in the colour of the type it blocks
    if (e.sh) { const q = 0.5 + 0.5 * Math.sin(t * 5 + e.id); v.shB.tint = SH_COL[e.sh]; v.shB.alpha = 0.75 + 0.2 * q; v.shB.y = -r * 0.55; v.shB.scale.set(r * 2.5 / 48 * (0.97 + 0.03 * q)); }
    v.body.tint = slow ? 0xbfe4ff : e.burnT > 0 ? 0xffd2b0 : 0xffffff;
    v.flash.alpha = v.anim.state === 'hit' ? 0.85 * (1 - v.anim.progress()) : e.hitT > 0 ? Math.min(0.85, e.hitT * 6) : 0;
    v.shadow.x = x; v.shadow.y = y + r * 0.95; v.shadow.scale.set((bg ? bg.hw * 1.75 : r * 2.2) / 64, (bg ? bg.hw * 0.5 : r * 0.75) / 24);
    v.bk = bk; v.aura.visible = !!bk;
    if (bk) {   // the ring it stands on, dust where a foot lands, and the part of it that rises above the board
      const q = 0.5 + 0.5 * Math.sin(t * 5), aw = bg.hw * 2.5 * (0.94 + 0.06 * q);
      v.aura.x = x; v.aura.y = y + bg.feet; v.aura.width = aw; v.aura.height = aw * 0.33; v.aura.tint = parseInt((BOSS_COL[bk] || '#ff6a3d').slice(1), 16); v.aura.alpha = 0.5 + 0.35 * q;
      if (bw.landed) for (const sd of [-1, 1]) spawnFx('cel.puff.dust', x + sd * bg.hw * 0.45, y + bg.feet - 1, 5, 12, 0.42, { vx: sd * 14, vy: -7, hold: 0.3 });
      v.bw = bw; v.br = r;
      bossAbove(bk, x + jx, y - hop, r, bw, v.flash.alpha * 0.8, jr);
    }
    // polished health bar: dark frame, coloured fill, a pale trail that drains after each hit (bosses keep their big bar)
    const f = Math.max(0, e.hp / e.max);
    v.trail = Math.max(f, v.trail - dt * 0.9);
    // always shown: its colour and icon say fruit or vegetable, its length the health left, its mark fast or bulky
    const showBar = !e.boss, sk = speedKind(e);
    v.barBg.visible = v.barTrail.visible = v.barFill.visible = v.barIc.visible = showBar;
    v.barMk.visible = showBar && !!sk;
    if (showBar) {
      const w = 22, th = sk === 'bulk' ? 5 : sk === 'fast' ? 3 : 4, bx = x - w / 2, by = y - r - 13 - hop;
      v.barBg.x = bx - 1; v.barBg.y = by; v.barBg.width = w + 2; v.barBg.height = th + 2;
      v.barTrail.x = bx; v.barTrail.y = by; v.barTrail.width = w * v.trail; v.barTrail.height = th;
      v.barFill.x = bx; v.barFill.y = by; v.barFill.width = Math.max(0.5, w * f); v.barFill.height = th;
      v.barFill.tint = CLS_COL[e.cls] || CLS_COL.f;
      v.barIc.texture = texSimple('ui.cls.' + (CLS_COL[e.cls] ? e.cls : 'f')); v.barIc.x = bx - 1.5; v.barIc.y = by; v.barIc.scale.set(0.27);
      v.barSh.visible = !!e.sh;   // shield: a bar in its colour above the health bar, shrinking with every hit
      if (e.sh) { v.barSh.x = bx; v.barSh.y = by - th / 2 - 2.2; v.barSh.width = Math.max(0.5, w * e.shN / e.shM); v.barSh.height = 2.4; v.barSh.tint = SH_COL[e.sh]; }
      if (sk) { v.barMk.texture = texSimple(sk === 'fast' ? 'ui.fast' : 'ui.bulk'); v.barMk.x = bx + w + 2.5; v.barMk.y = by; v.barMk.scale.set(0.27); }
      // fast raiders kick up dust streaks; bulky ones thump the ground with heavy steps
      if (sk && !(e.stunT > 0)) { v.stepT -= dt; if (v.stepT <= 0) { v.stepT = sk === 'fast' ? 0.16 : 0.42; spawnFx('cel.puff.dust', x + (Math.random() - 0.5) * 6, y + 4, sk === 'fast' ? 4 : 7, sk === 'fast' ? 10 : 17, sk === 'fast' ? 0.25 : 0.38, { vy: -6, hold: 0.25 }); } }
    }
  }
  if (!bakes) prebake();
  // raiders that left the field: killed ones play their death, ones that got through just go
  for (const [e, v] of HD.ev) {
    if (seen.has(e)) continue;
    HD.ev.delete(e);
    v.aura.visible = false;
    if (e.hp <= 0 || e.dead) { v.anim.play('death', { restart: true, force: true }); v.anim.speed = 1; v.dieT = 0;   // a raider stunned or frozen as it died kept speed 0, so its death never finished
      v.barBg.visible = v.barTrail.visible = v.barFill.visible = v.barIc.visible = v.barMk.visible = v.barSh.visible = false; v.shB.visible = false; burst(e, v); DYING.push(v);
      if (v.bk) { const fp = bossFallPose(v.bk); if (fp) { v.bw = Object.assign({}, v.bw, { pose: fp }); v.body.texture = v.flash.texture = texEnemy(e, 0, fp); } }   // it falls dizzy
      if (e.boss) {   // a boss goes down with a burst
        const by = v.box.y - (v.bk ? bossGeo(v.bk, v.br).h * 0.4 : 0);
        spawnFx('cel.ring.gold', v.box.x, by, 24, 130, 0.55, { hold: 0.3 }); spawnFx('cel.star.gold', v.box.x, by, 24, 70, 0.42, { pop: true, rot: Math.random() * 6.28, spin: 1.5 });
        for (let k = 0; k < 5; k++) spawnFx('cel.puff.dust', v.box.x + (k - 2) * 12, v.box.y + 14, 8, 20, 0.6, { vx: (k - 2) * 16, vy: -10, hold: 0.3 });
        spawnSparks(v.box.x, by, 0xffc23a, 22);
        Shared.uiShake = Math.max(Shared.uiShake || 0, 0.35);
      } }
    else enemyPool.release(v);
  }
  for (let n = DYING.length - 1; n >= 0; n--) {
    const v = DYING[n]; v.anim.speed = 1; v.anim.update(dt); v.dieT = (v.dieT || 0) + dt;
    if (!v.anim.finished && v.dieT > 1.2) { console.warn('[hd] death animation stuck, removed', v.anim.state); v.anim.finished = true; }   // safety net: nothing stays on the road
    const q = v.anim.progress();
    v.box.alpha = 1 - q; const er = v.body.texture._r || BK; v.box.scale.set((1 + q * 0.35) / er, (1 - q * 0.55) / er); v.flash.alpha = 0.9 * (1 - q); v.shadow.alpha = 1 - q;
    if (v.bk) Head.draw(c => { c.globalAlpha = 1 - q; c.translate(v.box.x, v.box.y); c.scale(1 + q * 0.35, 1 - q * 0.55); drawBoss(c, v.bk, v.br, v.bw, 0.8 * (1 - q)); });
    if (v.anim.finished) { v.shadow.alpha = 1; DYING.splice(n, 1); enemyPool.release(v); }
  }
  // projectiles: baked once per type from the Classic drawing (same size and look), then moved, turned and spun
  let np = 0;
  for (const f of Shared.G.fx) {
    if (f.k !== 'proj' || !HD_PROJ.has(f.p)) continue;
    const k = 1 - f.t / f.d, P = projPose(f, k), tex = texProj(f.p);
    const sp = projSprites[np] || (projSprites[np] = mkSprite(L.proj, tex));
    sp.texture = tex; sp.visible = true; sp.x = P.x; sp.y = P.y;
    const spin = PROJ_SPIN[f.p];
    sp.rotation = spin ? spin(t, k) : P.ang;
    sp.scale.set(P.sc / (tex._r || 4));
    np++;
  }
  for (let n = np; n < projSprites.length; n++) projSprites[n].visible = false;
  // particles
  for (let n = PARTS.length - 1; n >= 0; n--) { const p = PARTS[n]; p.life -= dt; if (p.life <= 0) { p.visible = false; PARTS.splice(n, 1); HD.pool.p.push(p); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; const q = p.life / p.max; p.alpha = Math.min(1, q * 2.5); p.scale.set(p.sz * (0.55 + 0.45 * q)); p.rotation += (p.spin || 0) * dt; }
  updateFx(dt);
  if (HDA.atlas) HDA.atlas.flush(HD.app.renderer);
  HD.app.render();
};

// canvas overlay for raiders in HD: the parts that are interface or status, drawn exactly as before
function drawEnemyOverlay(c, e, t) {
  let x = e._sx, y = e._sy; const stone = e.kind === 4, slow = e.slowT > 0, stun = e.stunT > 0, r = enemyR(e);
  const bk = bossKey(e), bw = bk ? bossWalk(e, t, drawD(e), slow, stun) : null, bg = bk ? bossGeo(bk, r) : null;
  if (bk) [x, y] = bossAt(bk, x, y, r);
  const hop = bw ? bw.hop : stun ? 0 : Math.abs(Math.sin(t * (stone ? 4.5 : 9) * (slow ? 0.45 : 1) + e.d * 0.07)) * (e.boss ? 2 : stone ? 1.2 : 2.5) * (slow ? 0.5 : 1);
  if (Shared.DOOM || slow || stun || e.brkT > 0) {
    c.save(); c.translate(x, y);
    if (Shared.DOOM) { const q = 0.5 + 0.5 * Math.sin(t * 4 + e.d * 0.1); ell(c, 0, r * 0.95, r * 1.25, r * 0.45, 'rgba(255,60,30,' + (0.18 + 0.14 * q) + ')'); }
    if (slow) ell(c, 0, r * 0.98, bg ? bg.hw * 1.05 : r * 1.2, bg ? bg.hw * 0.34 : r * 0.4, 'rgba(170,225,255,.6)');
    c.translate(0, -hop);
    if (bk) { c.translate(0, bg.feet - bg.h * 0.5); c.scale(bg.h * 0.4 / r, bg.h * 0.4 / r); }   // status marks sit on its body, at its size
    if (slow) (bk || e.boss ? slowOverlay : slowQuick)(c, r, t, e);
    if (stun) (bk || e.boss ? stunOverlay : stunQuick)(c, r, t, e);
    if (e.brkT > 0) { ln(c, -r * 0.5, -r * 0.2, r * 0.1, r * 0.3, '#3b2a1a', 1.2); ln(c, r * 0.1, r * 0.3, r * 0.4, -r * 0.1, '#3b2a1a', 1.2); }
    c.restore();
  }
  if (bk) {
    bossBar(c, e, bk, x, y - hop, r, fmtHp(e.hp) + ' / ' + fmtHp(e.max));
    const sx = x + bg.hw * 0.8, sy = Math.max(14, y + bg.feet - bg.h * 0.7);
    if (e.cls === 'r') stoneShield(c, sx, sy, 2); else if (e.cls) defShield(c, sx, sy, e.cls, 2);
  } else if (e.boss) {
    c.strokeStyle = '#e4572e'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y - 2, r + 8 + Math.sin(t * 6) * 1.5, 0, 7); c.stroke();
    const w = 58, top = y - r - 34; c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.roundRect(x - w / 2 - 2, top - 2, w + 4, 9, 4); c.fill();
    c.fillStyle = '#e4572e'; c.fillRect(x - w / 2, top, w * Math.max(0, e.hp / e.max), 5);
    const txt = fmtHp(e.hp) + ' / ' + fmtHp(e.max); c.font = '800 9.5px Rubik,sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#1d1216'; c.strokeText(txt, x, top - 4); c.fillStyle = '#fff'; c.fillText(txt, x, top - 4);
  }
  if (e.burnT > 0) for (let k = 0; k < 2; k++) { const q = (t * 2 + k * 0.5) % 1; c.fillStyle = 'rgba(255,' + (120 + q * 80) + ',40,' + (1 - q) + ')'; c.beginPath(); c.arc(x + (k ? 3 : -3), y - r * 0.6 - q * 8, 2 * (1 - q) + 0.6, 0, 7); c.fill(); }
}
function gfxLabels() { for (const id of ['gfxM', 'gfxP']) { const b = $(id); if (b) b.textContent = 'Graphics: ' + (HD.failed ? 'Classic (HD not supported here)' : HD.want ? (HD.ready ? 'HD' : 'HD (loading…)') : 'Classic'); } }
/* ==HD END== */

export { HD, HD_PROJ, drawEnemyOverlay, gfxLabels };
