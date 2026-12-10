/* Balance bench (run on demand: npx vitest run -c tools/vitest.tools.config.ts mythic).
   Each Mythic alone on a tile next to the road, unit level 1, no perks, 3 seeds x 150 s against raiders that
   can't die, so it always has targets. Two numbers per Mythic:
   - crowd DPS: up to 30 raiders on the road (area hits, ultimates on everyone count fully)
   - single DPS: only one raider at a time (boss-like fight)
   Specials, ultimates and free tap skills (tapped when ready) are included. */
import { it } from 'vitest';
import { makeGame, UNITS, MYTH } from '../src/core/game';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export function bench(uIdx: number, single: boolean) {
  const u = UNITS[uIdx]; let total = 0; const T = 150;
  for (const seed of [1, 2, 3]) {
    const g = makeGame(2, rng(seed));
    g.cells[1] = { u: uIdx, n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0 };
    const seen = new Map<any, number>(); let dmg = 0;
    for (let t = 0; t < T; t += 0.025) {
      g.update(0.025);
      if (single && g.enemies.length > 1) g.enemies.splice(1);
      if (g.enemies.length > 30) g.enemies.splice(30);
      for (const e of g.enemies) { if (!seen.has(e)) { e.hp = e.max = 1e12; seen.set(e, 1e12); continue; } dmg += Math.max(0, seen.get(e)! - e.hp); seen.set(e, e.hp); }
      g.over = false;
      if (u.act && (u.act as any).free && g.canAct(1)) g.act(1);
    }
    total += dmg / T;
  }
  return Math.round(total / 3);
}
it('mythic damage bench', () => {
  const rows: [string, number, number][] = [];
  UNITS.forEach((u, k) => { if (u.tier === MYTH && !u.summon && u.id !== 'ink1') rows.push([u.name, bench(k, false), bench(k, true)]); });
  rows.sort((a, b) => b[1] - a[1]);
  console.log('\nMythic                 crowd DPS   single DPS');
  for (const r of rows) console.log(r[0].padEnd(22), String(r[1]).padStart(9), String(r[2]).padStart(11));
}, 300000);
