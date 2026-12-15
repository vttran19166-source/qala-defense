/* Monthly Raid check: the map-sim bot plays raid battles (10 waves + the Raid Boss for 90 s)
   and we read how much damage it deals, to set RAID_HP and RAID_MAX_DMG in src/core/raid.ts.
   Original bot: a bot plays every map like a sensible player, within the map's unit limit.
   It recruits, merges, trains, raises recruit luck, builds Mythics, uses tap skills and Limit Breaks.
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/map-sim.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS } from '../src/core/game';
import { RAID_TRAITS, RAID_BASE } from '../src/core/raid';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const LB_IDS = ['jewel', 'keeper', 'ink3', 'wanderer', 'chef'];
// fort tree perks and their max levels (src/ui/app.js TREE); a player of account level lv has about lv/10 of each
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5, stunx: 3, spdmg: 3, gauge: 3, crit: 3, slow: 3, bossdmg: 3 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));


function raid(seed: number, lv: number, trait: string, lb: boolean) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const g: any = makeGame(RAID_BASE, rng(seed), { lv: levels, pk: perks(lv), lbu: lb ? LB_IDS : [] } as any, { raid: { trait } });
  let next = 0;
  while (!g.over && g.t < 2000) {
    g.update(0.1);
    if (g.t < next) continue; next = g.t + 0.5;
    for (let i = 0; i < g.cells.length; i++) if (g.canMerge(i)) g.merge(i);
    for (const r of RECIPES) if (g.canCraft(r)) g.craft(r);
    for (let i = 0; i < g.cells.length; i++) { if (lb && g.canLB(i)) g.limitBreak(i); if (g.canAct(i)) g.act(i); }
    if (g.canPick && g.canPick(0)) g.pick(0);
    if (g.rl < 6 && g.canRL()) g.upRL();
    if (g.canUp(1)) g.upgrade(1);
    if (g.canUp(0) && g.coins > g.upCost(0).coins + g.cost * 2) g.upgrade(0);
    while (g.canRecruit()) g.recruit();
  }
  return { dmg: g.raidDmg || 0, wave: g.wave, won: g.won, why: g.reason, t: g.t };
}
it('raid damage per battle', () => {
  const rows: string[] = [];
  for (const lv of [1, 3, 5, 8, 10]) for (const lb of lv === 10 ? [false, true] : [false]) {
    const per = RAID_TRAITS.map((tr, k) => { const r = [0, 1, 2].map(s => raid(s * 17 + k * 5 + lv, lv, tr, lb)); return r; });
    const all = per.flat(), avg = all.reduce((a, x) => a + x.dmg, 0) / all.length, mx = Math.max(...all.map(x => x.dmg));
    const lost = all.filter(x => !x.won).length;
    rows.push(`Lv ${lv}${lb ? ' +LB' : ''}: avg ${(avg / 1e6).toFixed(2)}M  max ${(mx / 1e6).toFixed(2)}M  by trait ${per.map((r, k) => RAID_TRAITS[k] + ' ' + (r.reduce((a, x) => a + x.dmg, 0) / r.length / 1e6).toFixed(2) + 'M').join(', ')}  lost before boss ${lost}/${all.length}  time ${Math.round(all[0].t)}s`);
  }
  console.log('\n' + rows.join('\n'));
}, 1800000);
