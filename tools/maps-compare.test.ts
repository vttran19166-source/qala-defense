/* Whole battles by a sensible bot on every map (as in stun-sim): wins, average wave, and the gem-training level reached.
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/maps-compare.test.ts (MAPS, LVS, SEEDS) */
import { it } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS } from '../src/core/game';
import * as D from '../src/core/data';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));
function battle(li: number, seed: number, lv: number) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const g: any = makeGame(li, rng(seed), { lv: levels, pk: perks(lv), lbu: [] } as any);
  let next = 0, fill = 0, n = 0, peak = 0;
  while (!g.over && g.t < 12000) {
    g.update(0.1);
    if (g.wave >= 30) { const f = g.enemies.filter((e: any) => !e.boss && e.hp > 0).length / g.cap; fill += f; n++; if (f > peak) peak = f; }
    if (g.t < next) continue; next = g.t + 0.5;
    for (let i = 0; i < g.cells.length; i++) if (g.canMerge(i)) g.merge(i);
    for (const r of RECIPES) if (g.canCraft(r)) g.craft(r);
    for (let i = 0; i < g.cells.length; i++) if (g.canAct(i)) g.act(i);
    if (g.canPick && g.canPick(0)) g.pick(0);
    if (g.rl < 6 && g.canRL()) g.upRL();
    if (g.canUp(1)) g.upgrade(1);
    if (g.canUp(0) && g.coins > g.upCost(0).coins + g.cost * 2) g.upgrade(0);
    while (g.canRecruit()) g.recruit();
  }
  return { won: !!g.won, wave: g.wave, up1: g.up[1], fill: fill / Math.max(1, n), peak };
}
it('maps', () => {
  if (process.env.NOLATE && (D as any).LATE) (D as any).LATE.max = 0;   // compare without the late raider health
  const MAPS = process.env.MAPS ? JSON.parse(process.env.MAPS) : [0, 1, 2, 3, 4, 5, 6, 7], LVS = process.env.LVS ? JSON.parse(process.env.LVS) : [6, 10], N = +(process.env.SEEDS || 4);
  const rows: string[] = [];
  for (const li of MAPS) for (const lv of LVS) {
    const r = Array.from({ length: N }, (_, k) => battle(li, 500 + k * 13 + li * 7 + lv, lv));
    const av = (f: (x: any) => number) => r.reduce((a, x) => a + f(x), 0) / N;
    rows.push((LEVELS[li].name + ' Lv' + lv).padEnd(22) + (r.filter(x => x.won).length + '/' + N + ' won').padStart(9) + ('  wave ' + av(x => x.wave).toFixed(0) + '/' + LEVELS[li].waves).padStart(14) + ('  gem training Lv ' + av(x => x.up1).toFixed(1)).padStart(22) + ('  road from wave 30: avg ' + Math.round(av(x => x.fill) * 100) + '%, peak ' + Math.round(av(x => x.peak) * 100) + '%'));
  }
  console.log('\nMAPS\n' + rows.join('\n'));
}, 3000000);
