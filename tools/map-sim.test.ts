/* Map balance check: a bot plays every map like a sensible player, within the map's unit limit.
   It recruits, merges, trains, raises recruit luck, builds Mythics, uses tap skills and Limit Breaks.
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/map-sim.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS } from '../src/core/game';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const LB_IDS = ['jewel', 'keeper', 'ink3', 'wanderer', 'chef'];
// fort tree perks and their max levels (src/ui/app.js TREE); a player of account level lv has about lv/10 of each
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5, stunx: 3, spdmg: 3, gauge: 3, crit: 3, slow: 3, bossdmg: 3 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));

const LB_FORMS = ['jewel_x', 'keeper_x', 'ink3_x', 'wanderer_x', 'chef_x'];
function battle(li: number, seed: number, lv: number, lb: boolean, units?: number, lbForm?: string) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const L: any = LEVELS[li], keep = L.units; if (units) L.units = units;   // compare other unit limits (the game reads the map's own value)
  const g: any = makeGame(li, rng(seed), { lv: levels, pk: perks(lv), lbu: lb ? LB_IDS : [] } as any);
  if (lbForm) { const u = UNITS.findIndex((x: any) => x.id === lbForm); g.cells[1] = { u, n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 3, lb: 1, absorb: 0 }; }   // one Limit Break from the start
  let next = 0, peakUnits = 0, fullT = 0;
  while (!g.over && g.t < 6000) {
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
    const n = g.unitCount(); peakUnits = Math.max(peakUnits, n); if (n >= g.unitMax()) fullT += 0.5;
  }
  L.units = keep;
  return { wave: g.wave, won: !!g.won, why: g.won ? 'won' : g.reason || 'time', peakUnits, fullShare: fullT / Math.max(1, g.t) };
}

it('map balance check', () => {
  const rows: string[] = [];
  type S = [string, (li: number, seed: number) => ReturnType<typeof battle>];
  const scen: S[] = [
    ['Lv 1 old limit', (li, s) => battle(li, s, 1, false, [45, 42, 38, 32, 28, 30, 28, 26][li])],
    ['Lv 1', (li, s) => battle(li, s, 1, false)],
    ['Lv 3', (li, s) => battle(li, s, 3, false)],
    ['Lv 5', (li, s) => battle(li, s, 5, false)],
    ['Lv 10 old limit', (li, s) => battle(li, s, 10, false, [45, 42, 38, 32, 28, 30, 28, 26][li])],
    ['Lv 10', (li, s) => battle(li, s, 10, false)],
    ['Lv 10 + 1 LB', (li, s) => battle(li, s, 10, true, undefined, LB_FORMS[s % 5])],
  ];
  rows.push('map'.padEnd(15) + scen.map(s => s[0].padStart(17)).join(''));
  LEVELS.forEach((L: any, li: number) => {
    let line = L.name.padEnd(15);
    for (const [, run] of scen) {
      const r = [0, 1, 2, 3, 4].map(k => run(li, k * 31 + li * 7 + k));   // 5 battles; with LB each uses another Limit Break
      const wins = r.filter(x => x.won).length, avg = Math.round(r.reduce((a, x) => a + (x.won ? L.waves : x.wave), 0) / r.length);
      const road = r.filter(x => !x.won && x.why.startsWith('Too')).length;
      const pk = Math.max(...r.map(x => x.peakUnits)), full = Math.round(100 * r.reduce((a, x) => a + x.fullShare, 0) / r.length);
      line += ((wins ? wins + '/5 ' : '') + 'w' + avg + (road ? ' r' + road : '') + ' u' + pk + (full ? '/' + full + '%' : '')).padStart(17);
    }
    rows.push(line + '   (' + L.waves + ' waves, ' + L.units + ' units)');
  });
  console.log('\n' + rows.join('\n'));
}, 1200000);
