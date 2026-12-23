/* Team battles with 1 to 6 players: every player is a sensible bot on his own field (as in swarm-sim), all on one road.
   Env: SW='{"n":3,"hp":0.85}' swarm setting, MAPS, LVS, SEEDS, NPS, THP=4.1 (raider health for the team size tried, see TEAM_LIFE in game.ts; is the team balance right: team-balance-sim.test.ts). Run: npx vitest run -c tools/vitest.tools.config.ts tools/team-swarm-sim.test.ts */
import { it } from 'vitest';
import { makeGame, setLayout, UNITS, RECIPES, LEVELS, SWARM, isSwarm } from '../src/core/game';
import { modOf } from '../src/core/data';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));
function battle(li: number, seed: number, lv: number, np: number) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const meta = () => ({ lv: levels, pk: perks(lv), lbu: [] });
  setLayout(np);   // the team board for this many players (without it every team played on the 1-player board)
  const g: any = makeGame(li, rng(seed), meta() as any, np > 1 ? { metas: Array.from({ length: np }, meta), ...(process.env.THP ? { teamHp: +process.env.THP } : {}) } as any : undefined);
  let next = 0, peak = 0, swarmLoss = false;
  while (!g.over && g.t < 12000) {
    g.update(0.1);
    const f = g.enemies.length / g.cap; if (isSwarm(g.L, g.wave) && f > peak) peak = f;
    if (g.over && !g.won && isSwarm(g.L, g.wave)) swarmLoss = true;
    if (g.t < next) continue; next = g.t + 0.5;
    for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && g.canMerge(i)) g.merge(i);
    for (let p = 0; p < np; p++) {
      for (const r of RECIPES) if (g.canCraft(r, p)) g.craft(r, p);
      if (g.canPick && g.canPick(0, p)) g.pick(0, p);
      if (g.pl[p] && g.canRL(p) && (g.pl[p].rl ?? 0) < 6) g.upRL(p);
      if (g.canUp(1, p)) g.upgrade(1, p);
      if (g.canUp(0, p) && g.pl[p].coins > g.upCost(0, p).coins + g.pl[p].cost * 2) g.upgrade(0, p);
      while (g.canRecruit(p)) g.recruit(p);
    }
    for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && g.canAct(i)) g.act(i);
  }
  return { won: !!g.won, wave: g.wave, peak, swarmLoss };
}
// NOSPLASH=1: no splash and no area skills (ultimates kept); NOSPLASH=2: ultimates off too
function noSplash(level: number) {
  if (!level) return;
  UNITS.forEach((u: any) => { u.splash = 0; if (u.sp && !['crit', 'critc', 'execute', 'mark', 'pen', 'big', 'weakest', 'boss'].includes(u.sp.k)) u.sp.c = 0; if (level >= 2) u.ult = undefined; });
}
it('team swarms', () => {
  noSplash(+(process.env.NOSPLASH || 0));
  const S0 = { ...SWARM, ...(process.env.SW ? JSON.parse(process.env.SW) : {}) }; Object.assign(SWARM, S0);
  const MAPS = process.env.MAPS ? JSON.parse(process.env.MAPS) : [0, 1, 2], LVS = process.env.LVS ? JSON.parse(process.env.LVS) : [6, 10], NPS = process.env.NPS ? JSON.parse(process.env.NPS) : [1, 2, 3], N = +(process.env.SEEDS || 3);
  const rows: string[] = ['SWARM ' + JSON.stringify(S0) + (process.env.NOSPLASH ? '  NO SPLASH ' + process.env.NOSPLASH : '')];
  for (const li of MAPS) for (const lv of LVS) {
    let line = (LEVELS[li].name + ' Lv' + lv).padEnd(18);
    for (const np of NPS) {
      const r = Array.from({ length: N }, (_, k) => battle(li, 900 + k * 11 + li * 5 + lv, lv, np));
      line += ('  ' + np + 'p: ' + r.filter(x => x.won).length + '/' + N + ' won, ' + r.filter(x => x.swarmLoss).length + ' lost in swarm, wave ' + Math.round(r.reduce((a, x) => a + x.wave, 0) / N) + ', peak ' + Math.round(r.reduce((a, x) => a + x.peak, 0) / N * 100) + '%').padEnd(46);
    }
    rows.push(line);
  }
  console.log('\nTEAM\n' + rows.join('\n'));
}, 3000000);
