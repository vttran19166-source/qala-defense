/* Simulation speed without a browser: milliseconds per step for fixed heavy boards, and a fingerprint of how the battle went, so a
   faster build can be shown to play out exactly the same. Run: npx vitest run -c tools/vitest.tools.config.ts tools/sim-perf.test.ts */
import { it } from 'vitest';
import { UIDX, UNITS, makeGame, setLayout } from '../src/core/game';
const LATE = ['blaze_x', 'colossus_x', 'sundragon_x', 'stormdrg_x', 'jewel', 'sunarch_x', 'chef', 'astro', 'clock', 'tortoise', 'sat', 'falcon_x', 'spirit', 'ink3_x', 'roc', 'keeper', 'dragon', 'tiger'];
const MORE = ['chef_x', 'breaker_x', 'wanderer_x', 'jewel_x', 'keeper_x', 'sat_x', 'caravan', 'lava', 'crystal', 'golem', 'camel', 'fox', 'lion', 'rifle', 'tv', 'pc', 'radio', 'speaker'];
const EARLY = ['sword', 'stone', 'fox', 'radio'], ALL = UNITS.filter(u => u.id !== 'inkling').map(u => u.id);
function run(np: number, units: string[], foes: number, wave: number, steps: number, seed: number) {
  setLayout(np); let s = seed; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const g: any = makeGame(4, rnd, {}, np > 1 ? { metas: Array.from({ length: np }, (_, p) => ({ name: 'P' + p, lv: {}, pk: {} })) } as any : undefined); g.cap = 1e9; let eid = 1e6, h = 0;
  g.cells.forEach((_: any, i: number) => { const id = units[i % 18]; if (id) g.cells[i] = { u: UIDX(id), n: 1, cd: (i % 18) * 0.05, atkT: 0, ang: 0, sp: 0, mana: (i * 17) % 100, hits: 0, ultT: 0, lb: UNITS[UIDX(id)].lbOf ? 1 : 0 }; });
  const step = () => { g.wave = wave; g.waveT = 1; g.spawnLeft = 0; g.breakT = 0; g.over = false; g.bossT = 60;
    while (g.enemies.length < foes) { const k = eid++, hp = k % 3 ? 3e8 : 4e5, boss = k % 97 === 0; g.enemies.push({ id: k, d: (np === 3 || np === 4 ? (k % np) * 1e6 + 5e5 : 0) + (k * 37) % 1400, hp, max: hp, spd: 60, boss, bt: boss ? ['run'] : undefined, kind: k % 4, v: k & 1, cls: 'fvr'[k % 3], slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...(k % 5 === 0 ? { sh: k & 1 ? 'p' : 's', shN: 6, shM: 6 } : {}) }); }
    g.update(0.025); if (g.t % 1 < 0.03) for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && g.canAct(i)) g.act(i); g.events.length = 0; };
  for (let k = 0; k < 200; k++) step();
  const t0 = performance.now(); for (let k = 0; k < steps; k++) step(); const ms = (performance.now() - t0) / steps;
  for (const e of g.enemies) h = (h * 31 + Math.round(e.hp) + Math.round(e.d * 100) + e.id) % 1e12; h = (h * 31 + g.kills + Math.round(g.coins)) % 1e12;
  for (const m of g.dlog) for (const [d, k] of Object.values(m) as any) h = (h * 31 + Math.round(d) + k) % 1e12;
  setLayout(1); return { ms, h };
}
it('sim perf', () => {
  const rows: [string, () => { ms: number; h: number }][] = [['early', () => run(1, EARLY, 10, 3, 4000, 1)], ['late', () => run(1, LATE, 90, 47, 2500, 2)], ['late2', () => run(1, MORE, 90, 47, 2500, 3)], ['siege', () => run(1, LATE, 250, 47, 1200, 4)], ['team3', () => run(3, LATE, 200, 47, 800, 5)], ['team3b', () => run(3, MORE, 200, 47, 800, 6)], ['team6', () => run(6, LATE, 300, 47, 400, 7)]];
  for (let k = 0; k * 18 < ALL.length; k++) rows.push(['all' + k, () => run(1, ALL.slice(k * 18, k * 18 + 18), 60, 30, 1000, 10 + k)]);
  for (const [n, f] of rows) { f(); const r = f(); console.log('ROW ' + n.padEnd(7) + r.ms.toFixed(3) + ' ms/step  fingerprint ' + r.h); }
}, 600000);
