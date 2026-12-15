/* Limit Break bench: each base Mythic in the state that triggers its Limit Break, against its form (level 1, no perks). */
import { it } from 'vitest';
import { makeGame, UNITS, UIDX } from '../src/core/game';
import { ROLE } from '../src/core/data';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function bench(id: string, extra: Record<string, unknown>, single: boolean) {
  const uIdx = UIDX(id), u = UNITS[uIdx]; let total = 0; const T = 150;
  for (const seed of [1, 2, 3]) {
    const g = makeGame(2, rng(seed));
    g.cells[1] = { u: uIdx, n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0, ...extra };
    const seen = new Map<any, number>(); let dmg = 0;
    for (let t = 0; t < T; t += 0.025) {
      g.update(0.025);
      if (single && g.enemies.length > 1) g.enemies.splice(1);
      if (g.enemies.length > 30) g.enemies.splice(30);
      for (const e of g.enemies) { if (!seen.has(e)) { e.hp = e.max = 1e12; seen.set(e, 1e12); continue; } dmg += Math.max(0, seen.get(e)! - e.hp); seen.set(e, e.hp); }
      g.over = false; g.gems = 99;
      for (let j = 0; j < g.cells.length; j++) if (g.cells[j] && g.cells[j]!.u !== UIDX('inkling')) { const c = g.cells[j]!; if (UNITS[c.u].act && (UNITS[c.u].act as any).free && g.canAct(j)) g.act(j); }
      g.cells.forEach((c, j) => { if (c && UNITS[c.u].id === 'inkling') g.cells[j] = null; });   // count the form itself
    }
    total += dmg / T;
  }
  return Math.round(total / 3);
}
it('limit break bench', () => {
  const rows: [string, Record<string, unknown>, string][] = [
    ['keeper', { sword: 3 }, 'keeper_x'],
    ['ink3', { absorb: 200, absorbed: 2 }, 'ink3_x'],
    ['wanderer', { tf: 1, st: 120 }, 'wanderer_x'],
    ['jewel', { pw: 9 }, 'jewel_x'],
    ['chef', {}, 'chef_x'],
    ['blaze', { tempered: 1 }, 'blaze_x'],
    ['colossus', { prs: 10 }, 'colossus_x'],
    ['sundragon', { drg: 2 }, 'sundragon_x'],
    ['stormdrg', { stormFused: 1 }, 'stormdrg_x'],
    ['breaker', { ham: ['golem', 'lava', 'crystal'] }, 'breaker_x'],
    ['falcon', { flk: 5 }, 'falcon_x'],
    ['sat', { synced: 1 }, 'sat_x'],
    ['sunarch', { sarr: 3 }, 'sunarch_x'],
  ];
  console.log('\nrole   base (trigger state)      crowd   single  |  form                         crowd   single  | x crowd  x single');
  for (const [b, ex, f] of rows) {
    const bc = bench(b, ex, false), bs = bench(b, ex, true), fx = { absorb: (ex as any).absorb || 0, sword: 3, lb: 1 }, fc = bench(f, fx, false), fs = bench(f, fx, true);
    console.log((ROLE[f] || '?').padEnd(6), UNITS[UIDX(b)].name.padEnd(24), String(bc).padStart(7), String(bs).padStart(8), ' | ', UNITS[UIDX(f)].name.padEnd(28), String(fc).padStart(7), String(fs).padStart(8), ' | ', (fc / bc).toFixed(2).padStart(6), (fs / bs).toFixed(2).padStart(8));
  }
}, 300000);
