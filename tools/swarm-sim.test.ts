/* Swarm waves check: a bot plays like a sensible player (as in map-sim), three ways: no swarms (as before), swarms with a
   normal team, and swarms with every defender's splash taken away (a team without area clearers). Swarms should cost the
   no-splash team its battles while a normal team keeps about its old results.
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/swarm-sim.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS, SWARM, isSwarm } from '../src/core/game';
import { ROLE } from '../src/core/data';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));

function battle(li: number, seed: number, lv: number) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const g: any = makeGame(li, rng(seed), { lv: levels, pk: perks(lv), lbu: [] } as any);
  let next = 0, peakSwarm = 0;
  while (!g.over && g.t < 9000) {
    g.update(0.1);
    if (isSwarm(LEVELS[li], g.wave)) peakSwarm = Math.max(peakSwarm, g.enemies.filter((e: any) => e.hp > 0).length);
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
  return { won: !!g.won, wave: g.wave, inSwarm: !g.won && (isSwarm(LEVELS[li], g.wave) || isSwarm(LEVELS[li], g.wave - 1)), peakSwarm };
}
// a team without area clearers: no splash, no skills that hit several raiders, no ultimates (most hit many at once)
const saved = UNITS.map(u => ({ splash: (u as any).splash, sp: (u as any).sp ? { ...(u as any).sp } : null, ult: (u as any).ult }));
function noSplash(on: boolean) {
  UNITS.forEach((u: any, i) => {
    if (on) { u.splash = 0; if (u.sp && !['crit', 'critc', 'execute', 'mark', 'pen', 'big'].includes(u.sp.k)) u.sp.c = 0; u.ult = undefined; }
    else { u.splash = saved[i].splash; if (saved[i].sp) u.sp = { ...saved[i].sp }; u.ult = saved[i].ult; }
  });
}
// a preview of the splash nerf: only the Area Crushers (ROLE 'area') keep their full splash, every other unit half
function halfSplash() { UNITS.forEach((u: any, i) => { if (saved[i].splash && ROLE[u.lbOf || u.id] !== 'area') u.splash = Math.round(saved[i].splash / 2); }); }
it('swarm waves', () => {
  const S0 = { ...SWARM, ...(process.env.SW ? JSON.parse(process.env.SW) : {}) }, rows: string[] = [];
  const MAPS = process.env.MAPS ? JSON.parse(process.env.MAPS) : [0, 1, 2, 3], LVS = process.env.LVS ? JSON.parse(process.env.LVS) : [3, 6, 10];
  const ONLY = process.env.ONLY ? JSON.parse(process.env.ONLY) : [0, 1, 2, 3];
  const setups: [string, () => void][] = [
    ['no swarms', () => { Object.assign(SWARM, { n: 1, hp: 1, gap: 0.5 }); noSplash(false); }],
    ['swarms', () => { Object.assign(SWARM, S0); noSplash(false); }],
    ['swarms, no splash', () => { Object.assign(SWARM, S0); noSplash(true); }],
    ['swarms, half splash', () => { Object.assign(SWARM, S0); noSplash(false); halfSplash(); }],
  ];
  rows.push('SWARM ' + JSON.stringify(S0)); rows.push('map / level'.padEnd(20) + setups.filter((_, k) => ONLY.includes(k)).map(s => s[0].padStart(24)).join(''));
  for (const li of MAPS) for (const lv of LVS) {
    let line = (LEVELS[li].name + ' Lv' + lv).padEnd(20);
    for (const [, set] of setups.filter((_, k) => ONLY.includes(k))) {
      set();
      const r = [0, 1, 2, 3].map(k => battle(li, k * 13 + li * 7 + lv, lv));
      const wins = r.filter(x => x.won).length, sw = r.filter(x => x.inSwarm).length, w = Math.round(r.reduce((a, x) => a + (x.won ? LEVELS[li].waves : x.wave), 0) / r.length);
      line += (wins + '/4 won, w' + w + (sw ? ', ' + sw + ' in swarm' : '') + (r[0].peakSwarm ? ' pk' + Math.max(...r.map(x => x.peakSwarm)) : '')).padStart(24);
    }
    rows.push(line);
  }
  Object.assign(SWARM, S0); noSplash(false);
  console.log(rows.join('\n'));
}, 1200000);
