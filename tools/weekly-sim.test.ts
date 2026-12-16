/* Weekly Challenges check: what one battle counts (merges, Legendary merges, tap skills, roulette wins, bosses, shields,
   Mythics forged, highest wave) when a bot plays like a sensible player, so each challenge's target (core/weekly.ts POOL)
   stays reachable: easy in about one battle, medium in a few, hard across the week (5 battles a day).
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/weekly-sim.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS } from '../src/core/game';
import { POOL, battleCounts } from '../src/core/weekly';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));

function battle(li: number, seed: number, lv: number) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const g: any = makeGame(li, rng(seed), { lv: levels, pk: perks(lv), lbu: [] } as any);
  let next = 0;
  while (!g.over && g.t < 6000) {
    g.update(0.1);
    if (g.t < next) continue; next = g.t + 0.5;
    for (let i = 0; i < g.cells.length; i++) if (g.canMerge(i)) g.merge(i);
    for (const r of RECIPES) if (g.canCraft(r)) g.craft(r);
    for (let i = 0; i < g.cells.length; i++) if (g.canAct(i)) g.act(i);
    if (g.canPick && g.canPick(0)) g.pick(0);
    if (g.rl < 6 && g.canRL()) g.upRL();
    if (g.canUp(1)) g.upgrade(1);
    if (g.canUp(0) && g.coins > g.upCost(0).coins + g.cost * 2) g.upgrade(0);
    if (g.gems > 3 && g.canRoulette(0)) g.roulette(0);   // a player spends spare gems on the roulette now and then
    while (g.canRecruit()) g.recruit();
  }
  return battleCounts(g.pl[0], !!g.won, g.wave);
}

it('weekly challenge counts per battle', () => {
  const keys = ['merge', 'mergeLeg', 'tap', 'roul', 'boss', 'shield', 'forge', 'win', 'waveMax'];
  const rows = ['map / level'.padEnd(22) + keys.map(k => k.padStart(9)).join('')];
  const all: Record<string, number[]> = {};
  for (const lv of [1, 4, 8]) for (const li of [0, 1, 2, 3, 4]) {
    const r = [0, 1, 2].map(k => battle(li, k * 17 + li * 5 + lv, lv));
    const avg = (k: string) => r.reduce((a, x) => a + (x[k] || 0), 0) / r.length;
    rows.push((LEVELS[li].name + ' Lv' + lv).padEnd(22) + keys.map(k => avg(k).toFixed(1).padStart(9)).join(''));
    for (const k of keys) (all[k] = all[k] || []).push(avg(k));
  }
  const mean = (k: string) => all[k].reduce((a, b) => a + b, 0) / all[k].length;
  rows.push('', 'battles needed at the average pace (35 battles in a week):');
  for (const c of POOL) {
    const k = c.key === 'forgeMine' ? 'forge' : c.key, per = mean(k);
    const need = k === 'waveMax' ? (Math.max(...all[k]) >= c.n ? 'reachable' : 'NOT reached in any setting') : per > 0 ? (c.n / per * (c.key === 'forgeMine' ? 3 : 1)).toFixed(1) : 'never';
    rows.push(('  ' + ['easy', 'medium', 'hard'][c.lvl] + ': ' + c.text).padEnd(48) + need);
  }
  console.log(rows.join('\n'));
}, 600000);
