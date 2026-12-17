/* Crown Trial study (no game change): at every boss, what share of the boss's health does the Sand Wanderer (100 marks,
   not transformed) deal himself? Four ways of playing: standing still or dragged along with the boss, with or without
   boosters (Fortress Tortoise + Star Astronomer). Run: npx vitest run -c tools/vitest.tools.config.ts tools/crown-trial-sim.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, UIDX, LEVELS } from '../src/core/game';
import { cellCenter, pathPos } from '../src/core/data';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const W = UNITS[UIDX('wanderer')] as any;
const cell = (id: string, n: number, extra: any = {}) => ({ u: UIDX(id), n, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, ...extra });

function battle(li: number, LV: number, seed: number, drag: boolean, boosters: boolean) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = LV;
  const g: any = makeGame(li, rng(seed), { lv: levels } as any);
  const free = g.cells.map((c: any, i: number) => c ? -1 : i).filter((i: number) => i >= 0);
  const wc: any = cell('wanderer', 1, { st: 100 });
  g.cells[free[0]] = wc;
  for (let k = 1; k <= 4; k++) g.cells[free[k]] = cell('musket', 3);
  if (boosters) { g.cells[free[5]] = cell('tortoise', 1); g.cells[free[6]] = cell('astro', 1); }
  const shares: number[] = [], hitsL: number[] = [], reach: Record<number, number> = {}; let total = 0; let cur: any = null, dealt = 0, hits = 0, next = 0, dragT = 0;
  while (!g.over && g.t < 9000) {
    g.update(0.1);
    const b = g.enemies.find((e: any) => e.boss && e.hp > 0);
    if (b && b !== cur) {
      if (cur) { shares.push(dealt / cur.max); hitsL.push(hits); }
      cur = b; dealt = 0; hits = 0; let hp = b.hp;
      Object.defineProperty(b, 'hp', { get: () => hp, set: (v: number) => { if (v < hp && g.src === wc) { dealt += Math.min(hp, hp - v); hits++; total++; for (const T of [10, 20, 30, 40, 60]) if (total >= T && !reach[T]) reach[T] = g.wave; } hp = v; }, configurable: true });
    }
    if (!b && cur) { shares.push(dealt / cur.max); hitsL.push(hits); cur = null; }
    if (drag && b && g.t >= dragT) {   // drag him to the tile closest to the boss
      dragT = g.t + 0.5;
      const [bx, by] = pathPos(b.d); const at = g.cells.indexOf(wc);
      let best = at, bd = 1e9;
      for (let i = 0; i < g.cells.length; i++) { const [x, y] = cellCenter(i); const dd = Math.hypot(x - bx, y - by); if (dd < bd) { bd = dd; best = i; } }
      if (best !== at) g.swap(at, best);
    }
    if (g.t < next) continue; next = g.t + 0.5;
    if (g.canUp(1)) g.upgrade(1); if (g.canUp(0)) g.upgrade(0);
  }
  return { shares, hitsL, reach, total, wave: g.wave, won: !!g.won };
}

it('crown trial: total boss hits', () => {
  if (!process.env.TOTAL) return;
  const n0 = W.stack.n; W.stack.n = 1e9;
  const ways: [string, boolean, boolean][] = [['still', false, false], ['dragged', true, false], ['still + boosters', false, true], ['dragged + boosters', true, true]];
  const lines: string[] = [];
  for (const LV of [6, 10]) for (const [name, drag, boo] of ways) {
    const rs: any[] = [];
    for (const li of [0, 1, 2, 3]) for (const seed of [1, 2, 3]) rs.push(battle(li, LV, seed * 17 + li, drag, boo));
    const med = (xs: number[]) => { const a = xs.slice().sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : NaN; };
    const cols = [10, 20, 30, 40, 60].map(T => { const got = rs.filter(r => r.reach[T]); return `${T}: ${got.length}/${rs.length}` + (got.length ? ' w' + med(got.map(r => r.reach[T])) : ''); });
    lines.push(`Lv${LV} ${name.padEnd(20)} total boss hits ${String(med(rs.map(r => r.total))).padStart(3)} | reached (battles, median wave) ` + cols.join('  '));
  }
  W.stack.n = n0;
  console.log('\nTOTAL\n' + lines.join('\n'));
}, 2400000);

it('crown trial: hits', () => {
  if (!process.env.HITS || process.env.TOTAL) return;
  const n0 = W.stack.n; W.stack.n = 1e9;
  const ways: [string, boolean, boolean][] = [['still', false, false], ['dragged', true, false], ['still + boosters', false, true], ['dragged + boosters', true, true]];
  const lines: string[] = [];
  for (const LV of [6, 10]) for (const [name, drag, boo] of ways) {
    const all: number[] = [];
    for (const li of [0, 1, 2, 3]) for (const seed of [1, 2, 3]) all.push(...battle(li, LV, seed * 17 + li, drag, boo).hitsL);
    all.sort((a, b) => a - b);
    const q = (p: number) => String(all[Math.floor(p * (all.length - 1))]);
    const atLeast = (x: number) => Math.round(all.filter(h => h >= x).length / all.length * 100) + '%';
    lines.push(`Lv${LV} ${name.padEnd(20)} bosses ${String(all.length).padStart(3)}  median ${q(0.5).padStart(3)} hits (25%-75%: ${q(0.25)}-${q(0.75)})  >=20: ${atLeast(20).padStart(4)}  >=30: ${atLeast(30).padStart(4)}  >=40: ${atLeast(40).padStart(4)}  >=50: ${atLeast(50).padStart(4)}  >=60: ${atLeast(60).padStart(4)}`);
  }
  W.stack.n = n0;
  console.log('\nHITS\n' + lines.join('\n'));
}, 2400000);

it('crown trial', () => {
  if (process.env.HITS || process.env.TOTAL) return;
  const n0 = W.stack.n; W.stack.n = 1e9;   // he must not transform in this study
  const ways: [string, boolean, boolean][] = [['still', false, false], ['dragged', true, false], ['still + boosters', false, true], ['dragged + boosters', true, true]];
  const lines: string[] = [];
  for (const LV of [6, 10]) for (const [name, drag, boo] of ways) {
    const all: number[] = []; let waves = 0, runs = 0;
    for (const li of [0, 1, 2, 3]) for (const seed of [1, 2, 3]) { const r = battle(li, LV, seed * 17 + li, drag, boo); all.push(...r.shares); waves += r.wave; runs++; }
    all.sort((a, b) => a - b);
    const q = (p: number) => Math.round(all[Math.floor(p * (all.length - 1))] * 100) + '%';
    const atLeast = (x: number) => Math.round(all.filter(s => s >= x).length / all.length * 100) + '%';
    lines.push(`Lv${LV} ${name.padEnd(20)} bosses ${String(all.length).padStart(3)}  median ${q(0.5).padStart(4)}  (25%-75%: ${q(0.25)}-${q(0.75)})  >=15%: ${atLeast(0.15).padStart(4)}  >=20%: ${atLeast(0.2).padStart(4)}  >=25%: ${atLeast(0.25).padStart(4)}  >=30%: ${atLeast(0.3).padStart(4)}  avg wave ${(waves / runs).toFixed(0)}`);
  }
  W.stack.n = n0;
  console.log('\nCROWN\n' + lines.join('\n'));
}, 2400000);
