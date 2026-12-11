import { CH, COLS, CW, FH, H, LOOP, MYTH, P0, P1x, P1y, ROWS, TEAMN, UNITS, W, cellCenter, pathPos, roadLines } from '../../core/game';
import { Shared } from '../../state/shared';
import { CD_STAGE } from '../classic/creatures.js';
import { defShield, drawGroup, ell, fmtHp, fruit, ln, shade, splitMark, projPose, projHead } from '../classic/art.js';
import { STONE_COL, drawStone, slowOverlay, stoneShield, stunOverlay } from '../classic/status.js';
import { drawFoe } from '../classic/foes.js';
import { BOARDS, RGB, pulses, qalaGate, teamOverlay } from '../../ui/app.js';
import { hasAi } from '../classic/aiart.js';
import { $, cv, srand } from '../../ui/dom.js';
import { unitAnim } from '../../ui/effects.js';
import { MANIFEST, readyFiles } from '../../assets/AssetManifest';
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
  clear(prefix) { for (const [k, t] of this.tex) if (!prefix || k.startsWith(prefix)) { try { t.destroy(!t._atlas); } catch (e) { console.error('[HD] texture cleanup', e); } this.tex.delete(k); } }
};

// AI pictures arrived or were switched: bake the unit frames again
window.addEventListener('qala:art', () => HDA.clear('unit.'));
// ---------- stand-in textures baked from the current drawings ----------
const UB = { w: 170, h: 170, ox: 85, oy: 140 };      // unit bake box, feet at (ox, oy)
const EB = { w: 72, h: 72, ox: 36, oy: 40 };          // raider bake box, body centre at (ox, oy)
function texUnit(c, frame) {
  const u = UNITS[c.u], lv = (c.pw || 0) + 1, stg = u.gl ? CD_STAGE(lv) : 0;
  const key = 'unit.' + u.id + '|' + c.n + '|' + stg + '|' + (c.tf ? 1 : 0) + '|' + (c.sword || 0) + '|' + frame + (c.lb ? '|lb' : '');
  return HDA.get(key, () => HDA.bake(UB.w, UB.h, g => {
    const atk = frame >= 4 ? [0.9, 0.7, 0.45][frame - 4] : 0;   // attack frames: 4 charging, 5 swing / shot, 6 hit
    if (c.lb) { g.shadowColor = 'rgba(255,40,40,.95)'; g.shadowBlur = 10 * BK; }   // Limit Break: red glow along the outline
    drawGroup(g, u, c.n, UB.ox, UB.oy - 22, { lb: c.lb, t: frame < 4 ? frame * 0.42 : 0.3, ang: 0, a: atk, melee: u.melee, sp: 0, ult: 0, sword: c.sword || 0, tf: c.tf, lv: u.gl ? [1, 3, 6, 9, 10][stg] : 1 });
  }, 0, true));
}
function enemyR(e) { const stone = e.kind === 4; return (e.boss ? 18 : stone ? 11.5 : [8.5, 9.5, 11, 12][e.kind]) * (1 + Shared.FTH * 0.05) * (e.mini ? 0.66 : e.split ? 1.1 : 1); }
function texEnemy(e, frame) {
  const key = 'enemy.' + Shared.FTH + '.' + e.kind + '.' + (e.v || 0) + '|' + (e.boss ? 1 : 0) + (e.mini ? 'm' : '') + (e.split ? 's' : '') + '|' + (e.cls || '') + '|' + frame;
  const big = e.boss ? 1.9 : 1;
  return HDA.get(key, () => HDA.bake(EB.w * big, EB.h * big, g => {
    const r = enemyR(e), stone = e.kind === 4, x = EB.ox * big, y = EB.oy * big;
    g.save(); g.translate(x, y);
    const foot = stone ? shade(STONE_COL[Shared.FTH] || STONE_COL[0], 0.55) : '#4a3520';
    Shared.OUT = false; ell(g, -r * 0.4, r * 0.95, r * 0.28, r * 0.18, foot); ell(g, r * 0.4, r * 0.95, r * 0.28, r * 0.18, foot);
    Shared.OUT = true; Shared.OUTW = e.boss ? 1.6 : 1.2;
    const t = frame * 0.18;
    if (stone) drawStone(g, e.v, r, e.boss, t, Shared.FTH); else if (Shared.FTH > 0) drawFoe(g, e.kind, e.v, r, e.boss, t, Shared.FTH); else fruit(g, e.kind, e.v, r, e.boss, t);
    Shared.OUT = false;
    if (e.split) splitMark(g, r, 0.4, e);
    else if (e.mini) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(r * 0.15, -r * 0.95); g.lineTo(-r * 0.1, -r * 0.45); g.lineTo(r * 0.12, -r * 0.1); g.stroke(); }
    g.restore();
    if (e.cls === 'r') stoneShield(g, x + r * 0.85, y - r * 0.75, e.boss ? 1.6 : 1); else if (e.cls) defShield(g, x + r * 0.85, y - r * 0.75, e.cls, e.boss ? 1.6 : 1);
  }, 0, true));
}
function texSimple(key) {
  return HDA.get(key, () => {
    if (key === 'fx.shadow') return HDA.bake(64, 24, g => { const gr = g.createRadialGradient(32, 12, 2, 32, 12, 32); gr.addColorStop(0, 'rgba(30,18,8,.55)'); gr.addColorStop(0.6, 'rgba(30,18,8,.22)'); gr.addColorStop(1, 'rgba(30,18,8,0)'); g.fillStyle = gr; g.save(); g.scale(1, 0.375); g.beginPath(); g.arc(32, 32, 32, 0, 7); g.fill(); g.restore(); }, 2);
    if (key === 'fx.spark') return HDA.bake(16, 16, g => { const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 16, 16); }, 4);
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
  const B = BOARDS[Shared.THEME] || BOARDS[0], R = srand(11 + Shared.THEME), RR = (a, b) => a + R() * (b - a);
  const gr = g.createLinearGradient(0, 0, W * 0.4, H); gr.addColorStop(0, B.ground[0]); gr.addColorStop(1, B.ground[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 900; k++) { g.fillStyle = R() < 0.5 ? 'rgba(80,50,20,.10)' : 'rgba(255,255,255,.16)'; const s = RR(0.6, 1.6); g.fillRect(RR(0, W), RR(0, H), s, s); }
  // inner field: grass/sand with soft blades and an ambient-occlusion edge next to the road
  const fx0 = P0 + 21, fw = P1x - P0 - 42, fh = P1y - P0 - 42;
  const ao = (x, y, w, h, dir) => { const a = dir === 'v' ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h); a.addColorStop(0, 'rgba(20,10,0,.30)'); a.addColorStop(1, 'rgba(20,10,0,0)'); g.fillStyle = a; g.fillRect(x, y, w, h); };
  for (let f = 0; f < TEAMN; f++) {
    const fy0 = P0 + 21 + f * FH;
    const fg = g.createLinearGradient(0, fy0, 0, fy0 + fh); fg.addColorStop(0, shade(B.field[0], 1.06)); fg.addColorStop(1, B.field[1]);
    g.fillStyle = fg; g.fillRect(fx0, fy0, fw, fh);
    g.lineCap = 'round';
    for (let k = 0; k < 1400; k++) { const x = RR(fx0, fx0 + fw), y = RR(fy0, fy0 + fh), h = RR(1.5, 3.4); g.strokeStyle = R() < 0.5 ? 'rgba(40,80,20,.20)' : 'rgba(255,255,220,.22)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + RR(-0.8, 0.8), y - h); g.stroke(); }
    ao(fx0, fy0, fw, 10, 'h'); ao(fx0, fy0, 8, fh, 'v');
  }
  // road: cobbles with a lit top edge and a dark lower lip (three-quarter look), curbs with a visible front face
  g.lineJoin = 'round'; g.lineCap = TEAMN > 1 ? 'square' : 'butt';
  const road = (dy) => { g.beginPath(); for (const L of roadLines()) L.forEach(([x, y], k) => k ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy)); };
  g.strokeStyle = 'rgba(30,18,6,.35)'; g.lineWidth = 46; road(3); g.stroke();
  g.strokeStyle = B.road[0]; g.lineWidth = 42; road(0); g.stroke();
  g.strokeStyle = B.road[1]; g.lineWidth = 34; road(0); g.stroke(); g.lineCap = 'butt';
  for (let d = 0; d < LOOP; d += 7) {
    const [x, y] = pathPos(d), [x2, y2] = pathPos(d + 1), horiz = Math.abs(x2 - x) >= Math.abs(y2 - y);
    for (const off of [-10, 0, 10]) {
      const cx = x + (horiz ? RR(-1.5, 1.5) : off + RR(-1, 1)), cy = y + (horiz ? off + RR(-1, 1) : RR(-1.5, 1.5)), w = RR(5.2, 7.2), h = RR(4.2, 6);
      g.fillStyle = 'rgba(40,24,10,.35)'; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2 + 1.2, w, h, 2); g.fill();
      g.fillStyle = B.cob[Math.floor(R() * B.cob.length)]; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(cx - w / 2 + 1, cy - h / 2 + 0.6, w - 2, 1);
    }
  }
  const curb = (x, y, w, h) => { g.fillStyle = shade(B.edge[0], 1.1); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, w, 0.8); };
  const yEnd = P1y + (TEAMN - 1) * FH;
  curb(P0 - 21, P0 - 21, P1x - P0 + 42, 2.4);
  g.fillStyle = shade(B.edge[1], 0.85); g.fillRect(P0 - 21, yEnd + 21, P1x - P0 + 42, 3.2);
  for (let f = 0; f < TEAMN; f++) { const fy0 = P0 + 21 + f * FH; curb(fx0, fy0 - 2.4, fw, 2.4); g.fillStyle = shade(B.edge[1], 0.85); g.fillRect(fx0, fy0 + fh, fw, 3); }   // front faces facing the camera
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
  else { for (let k = 0; k < TEAMN; k++) gate(k % 2 ? P1x : P0, P0 + k * FH); qalaGate(g, TEAMN % 2 ? P0 : P1x, P0 + TEAMN * FH); }
  if (TEAMN > 1) teamOverlay(g);
  // ambient light: warm from the top left, cooler and darker toward the bottom right, soft vignette
  const lg = g.createLinearGradient(0, 0, W, H); lg.addColorStop(0, 'rgba(255,236,190,.20)'); lg.addColorStop(0.55, 'rgba(255,236,190,0)'); lg.addColorStop(1, 'rgba(40,30,70,.16)'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,10,0,.28)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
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
  } catch (e) { console.error('[HD] could not start, using Classic graphics', e); HD.failed = true; HD.on = false; try { HD.el && HD.el.remove(); } catch (e2) {} gfxLabels(); }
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
    BK = bk; HDA.clear('unit.'); HDA.clear('enemy.');
    if (HDA.atlas) { HDA.atlas.destroy(); HDA.atlas = new TextureAtlas(PIXI); }
  }
  HD.el.style.display = HD.on ? '' : 'none';
};
HD.setOn = function (v) { HD.want = v; try { localStorage.setItem('qala.gfx', v ? 'hd' : 'classic'); } catch (e) {} HD.on = v && HD.ready; if (HD.el) HD.el.style.display = HD.on ? '' : 'none'; Shared.boardCv = null; gfxLabels(); };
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
  free() { this.glow.destroy(); this.shadow.destroy(); this.body.destroy(); this.aura.destroy(); }
  hide() { this.glow.visible = this.shadow.visible = this.body.visible = this.aura.visible = false; }
  // read what the game just did and start the matching animation
  sense(c, u) {
    if ((c.ultT || 0) > this.prevUlt + 0.01 || (c.sp || 0) > this.prevSp + 0.01) { this.anim.play('special', { restart: true }); this.special = 1; }
    else if ((c.atkT || 0) > this.prevAtk + 0.01) {
      const window = u.melee ? 0.25 : 0.18, clip = UNIT_ANIMS.clips.attack;   // finish the swing inside the attack window
      this.anim.play('attack', { restart: true, speed: (clip.frames.length / clip.fps) / window / 1.5 });
    }
    this.prevAtk = c.atkT || 0; this.prevUlt = c.ultT || 0; this.prevSp = c.sp || 0;
    this.anim.face(Math.cos(c.ang || 0));
  }
}
// A raider. Pooled: views are reused instead of created per raider. Walk (slower when slowed), hit
// (flash), death (squash, fade, pop of sparks) before the view goes back to the pool.
class EnemyView {
  constructor() { const L = HD.L; this.shadow = mkSprite(L.ground, texSimple('fx.shadow')); this.box = new PIXI.Container(); L.ent.addChild(this.box); this.body = mkSprite(this.box, PIXI.Texture.EMPTY); this.flash = mkSprite(this.box, PIXI.Texture.EMPTY); this.flash.blendMode = 'add';
    const bt = texSimple('ui.hpbar'); this.barBg = mkSprite(L.ui, bt, 0, 0.5); this.barTrail = mkSprite(L.ui, bt, 0, 0.5); this.barFill = mkSprite(L.ui, bt, 0, 0.5); this.barBg.tint = 0x1b1016; this.barTrail.tint = 0xfff1d6; this.trail = 1; this.prevHit = 0;
    this.anim = new AnimationController(ENEMY_ANIMS); this.e = null;
    this.anim.on(ev => { if (ev === 'pop' && this.e) spawnSparks(this.box.x, this.box.y - 4, this.e.boss ? 0xffd27a : 0xfff0c8, this.e.boss ? 14 : 7); }); }
  free() { for (const s of [this.shadow, this.barBg, this.barTrail, this.barFill]) s.destroy(); this.box.destroy({ children: true }); }
  show(v) { this.shadow.visible = this.box.visible = v; if (!v) this.barBg.visible = this.barTrail.visible = this.barFill.visible = false; }
  reset(e) { this.e = e; this.anim.play('walk', { restart: true, force: true }); this.anim.time = Math.random(); this.trail = e.hp / e.max; this.prevHit = 0; this.box.alpha = 1; this.box.rotation = 0; this.show(true); }
}
const enemyPool = new ObjectPool(() => new EnemyView(), v => { v.show(false); v.e = null; });
const DYING = [];      // views playing their death animation
HD.stats = () => ({ enemyViews: enemyPool.created, enemyActive: HD.ev.size, dying: DYING.length, enemyIdle: enemyPool.idle, sparksIdle: HD.pool.p.length, atlasPages: HDA.atlas ? HDA.atlas.pageCount : 0, atlasTextures: HDA.atlas ? HDA.atlas.baked : 0, projectiles: projSprites.reduce((n, s) => n + (s.visible ? 1 : 0), 0) });
const PARTS = [];
function spawnSparks(x, y, col, n) {
  if (PARTS.length > 220) return;
  for (let k = 0; k < n; k++) {
    const p = HD.pool.p.pop() || mkSprite(HD.L.fx, texSimple('fx.spark'));
    p.visible = true; p.blendMode = 'add'; p.tint = col; p.x = x; p.y = y; const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 90;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp * 0.7 - 30; p.life = p.max = 0.28 + Math.random() * 0.22; p.sz = 0.35 + Math.random() * 0.45; PARTS.push(p);
  }
}

// ---------- per-frame sync from the game state ----------
HD.render = function (t, dt, sx, sy) {
  if (!HD.on || !Shared.G) return;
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
  // units
  Shared.G.cells.forEach((c, i) => {
    let v = HD.uv[i];
    if (!c || c._hide) { if (v) v.hide(); return; }
    if (!v) v = HD.uv[i] = new UnitView(i);
    const u = UNITS[c.u], [x0, y0] = cellCenter(i), A = unitAnim(c, x0, y0), p = pulses.find(q => q.i === i);
    v.sense(c, u); v.anim.update(dt);
    const st = v.anim.state, frame = v.anim.frame(), swing = st === 'attack' || st === 'special' ? Math.sin(v.anim.progress() * Math.PI) : 0;
    v.body.texture = texUnit(c, frame);
    v.special = Math.max(0, v.special - dt * 1.6);
    const sc = A.sc * (p ? 1 + p.t * 0.5 : 1) / (v.body.texture._r || BK), flip = v.anim.facing, br = 1 + 0.018 * Math.sin(t * 3 + i);
    v.body.visible = v.glow.visible = true; v.shadow.visible = false;   // no ground shadow under characters
    v.body.x = A.x; v.body.y = A.y + 18; v.body.zIndex = A.y + 18;
    const sw2 = hasAi(u.id) ? 0 : swing;   // AI pictures: the frames carry the motion, no extra body squash
    v.body.scale.set(sc * flip * (1 + 0.05 * sw2 + 0.06 * v.special), sc * br * (1 - 0.04 * sw2 + 0.06 * v.special));
    v.aura.visible = !!c.lb;
    if (c.lb) { const p = 0.7 + 0.3 * Math.sin(t * 4 + i); v.aura.x = A.x; v.aura.y = A.y - 6; v.aura.zIndex = v.body.zIndex - 0.5; v.aura.alpha = p; v.aura.scale.set(A.sc / (v.aura.texture._r || 2) * (1.12 + 0.1 * p)); if (Math.random() < dt * 5) spawnSparks(A.x + (Math.random() - 0.5) * 30, A.y + 6, 0xff5a3a, 1); }
    v.glow.texture = texSimple(c.lb ? 'fx.glow.lb' : 'fx.glow.' + u.tier); v.glow.x = A.x; v.glow.y = A.y + 20; v.glow.alpha = Math.min(1, 0.8 + 0.2 * Math.sin(t * 3 + i) + v.special * 0.6); v.glow.scale.set(A.sc / 3 * (1 + v.special * 0.35));
    v.shadow.x = A.x; v.shadow.y = A.y + 19; v.shadow.scale.set(A.sc * (u.tier === MYTH ? 0.75 : 0.55) / 2, A.sc * 0.5 / 2);
  });
  for (let i = Shared.G.cells.length; i < HD.uv.length; i++) if (HD.uv[i]) HD.uv[i].hide();
  // raiders
  const seen = HD.seen || (HD.seen = new Set()); seen.clear();
  for (const e of Shared.G.enemies) {
    if (e.dead || e.hp <= 0) continue;
    seen.add(e);
    let v = HD.ev.get(e);
    if (!v) { v = enemyPool.acquire(); v.reset(e); HD.ev.set(e, v); }
    const [x, y] = pathPos(drawD(e)), stone = e.kind === 4, slow = e.slowT > 0, stun = e.stunT > 0, r = enemyR(e), big = e.boss ? 1.9 : 1;
    // animation state from the game: hit when struck, run for quick split halves, walk otherwise
    if (e.hitT > v.prevHit + 0.02) { v.anim.play('hit', { restart: true }); spawnSparks(x, y - r * 0.4, 0xffe7a8, e.boss ? 6 : 4); }
    else if (v.anim.state !== 'hit') v.anim.play(e.mini ? 'run' : 'walk');
    v.prevHit = e.hitT;
    v.anim.speed = stun ? 0 : slow ? 0.45 : 1;
    v.anim.update(dt);
    const hop = stun ? 0 : Math.abs(Math.sin(t * (stone ? 4.5 : 9) * (slow ? 0.45 : 1) + e.d * 0.07)) * (e.boss ? 2 : stone ? 1.2 : 2.5) * (slow ? 0.5 : 1);
    const tex = texEnemy(e, v.anim.frame());
    v.body.texture = v.flash.texture = tex; v.body.anchor.set(0.5, EB.oy / EB.h); v.flash.anchor.set(0.5, EB.oy / EB.h);
    v.box.x = x + (stun ? Math.sin(t * 55 + (e.id || 0)) * 0.9 : 0); v.box.y = y - hop; v.box.zIndex = y + r;
    v.box.rotation = stun ? Math.sin(t * 7 + (e.id || 0)) * 0.13 : 0;
    const er = tex._r || BK; v.box.scale.set(1 / er, 1 / er);
    v.body.scale.set(1 + (hop < 0.4 && !stun ? 0.06 : 0), 1 - (hop < 0.4 && !stun ? 0.06 : 0));
    v.flash.scale.copyFrom(v.body.scale);
    v.body.tint = slow ? 0xbfe4ff : e.burnT > 0 ? 0xffd2b0 : 0xffffff;
    v.flash.alpha = v.anim.state === 'hit' ? 0.85 * (1 - v.anim.progress()) : e.hitT > 0 ? Math.min(0.85, e.hitT * 6) : 0;
    v.shadow.x = x; v.shadow.y = y + r * 0.95; v.shadow.scale.set(r * 2.2 / 64, r * 0.75 / 24);
    // polished health bar: dark frame, coloured fill, a pale trail that drains after each hit (bosses keep their big bar)
    const f = Math.max(0, e.hp / e.max);
    v.trail = Math.max(f, v.trail - dt * 0.9);
    const showBar = !e.boss && f < 1;
    v.barBg.visible = v.barTrail.visible = v.barFill.visible = showBar;
    if (showBar) {
      const w = 22, bx = x - w / 2, by = y - r - 13 - hop;
      v.barBg.x = bx - 1; v.barBg.y = by; v.barBg.width = w + 2; v.barBg.height = 6;
      v.barTrail.x = bx; v.barTrail.y = by; v.barTrail.width = w * v.trail; v.barTrail.height = 4;
      v.barFill.x = bx; v.barFill.y = by; v.barFill.width = Math.max(0.5, w * f); v.barFill.height = 4;
      v.barFill.tint = f > 0.6 ? 0x6fd36a : f > 0.3 ? 0xf2c14e : 0xe4572e;
    }
  }
  // raiders that left the field: killed ones play their death, ones that got through just go
  for (const [e, v] of HD.ev) {
    if (seen.has(e)) continue;
    HD.ev.delete(e);
    if (e.hp <= 0 || e.dead) { v.anim.play('death', { restart: true }); v.barBg.visible = v.barTrail.visible = v.barFill.visible = false; DYING.push(v); }
    else enemyPool.release(v);
  }
  for (let n = DYING.length - 1; n >= 0; n--) {
    const v = DYING[n]; v.anim.update(dt);
    const q = v.anim.progress();
    v.box.alpha = 1 - q; const er = v.body.texture._r || BK; v.box.scale.set((1 + q * 0.35) / er, (1 - q * 0.55) / er); v.flash.alpha = 0.9 * (1 - q); v.shadow.alpha = 1 - q;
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
  for (let n = PARTS.length - 1; n >= 0; n--) { const p = PARTS[n]; p.life -= dt; if (p.life <= 0) { p.visible = false; PARTS.splice(n, 1); HD.pool.p.push(p); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; const q = p.life / p.max; p.alpha = q; p.scale.set(p.sz * (0.6 + 0.4 * q)); }
  if (HDA.atlas) HDA.atlas.flush();
  HD.app.render();
};

// canvas overlay for raiders in HD: the parts that are interface or status, drawn exactly as before
function drawEnemyOverlay(c, e, t) {
  const [x, y] = pathPos(drawD(e)), stone = e.kind === 4, slow = e.slowT > 0, stun = e.stunT > 0, r = enemyR(e);
  const hop = stun ? 0 : Math.abs(Math.sin(t * (stone ? 4.5 : 9) * (slow ? 0.45 : 1) + e.d * 0.07)) * (e.boss ? 2 : stone ? 1.2 : 2.5) * (slow ? 0.5 : 1);
  if (Shared.DOOM || slow || stun || e.brkT > 0) {
    c.save(); c.translate(x, y);
    if (Shared.DOOM) { const q = 0.5 + 0.5 * Math.sin(t * 4 + e.d * 0.1); ell(c, 0, r * 0.95, r * 1.25, r * 0.45, 'rgba(255,60,30,' + (0.18 + 0.14 * q) + ')'); }
    if (slow) ell(c, 0, r * 0.98, r * 1.2, r * 0.4, 'rgba(170,225,255,.6)');
    c.translate(0, -hop);
    if (slow) slowOverlay(c, r, t, e);
    if (stun) stunOverlay(c, r, t, e);
    if (e.brkT > 0) { ln(c, -r * 0.5, -r * 0.2, r * 0.1, r * 0.3, '#3b2a1a', 1.2); ln(c, r * 0.1, r * 0.3, r * 0.4, -r * 0.1, '#3b2a1a', 1.2); }
    c.restore();
  }
  if (e.boss) {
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
