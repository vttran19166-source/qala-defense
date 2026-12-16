/* Stun check: how much of their time raiders and bosses spend stunned (standing still) and slowed in a battle played by
   a sensible bot (as in map-sim), and how much stuns decide battles (the same bot with every stun removed).
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/stun-sim.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS } from '../src/core/game';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));
const saved = UNITS.map((u: any) => ({ stun: u.stun, sps: u.sp ? u.sp.s : undefined }));
function noStun(on: boolean) { UNITS.forEach((u: any, i) => { u.stun = on ? undefined : saved[i].stun; if (u.sp) u.sp.s = on ? 0 : saved[i].sps; }); }

function battle(li: number, seed: number, lv: number) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const g: any = makeGame(li, rng(seed), { lv: levels, pk: perks(lv), lbu: [] } as any);
  let next = 0, rT = 0, rS = 0, rSl = 0, bT = 0, bS = 0;
  while (!g.over && g.t < 9000) {
    g.update(0.1);
    for (const e of g.enemies) { if (e.hp <= 0 || e.dead) continue; if (e.boss) { bT++; if (e.stunT > 0) bS++; } else { rT++; if (e.stunT > 0) rS++; else if (e.slowT > 0) rSl++; } }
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
  const stunners = g.cells.filter((c: any) => c && (UNITS[c.u] as any).stun).length, units = g.cells.filter(Boolean).length;
  return { won: !!g.won, wave: g.wave, raidStun: rS / Math.max(1, rT), raidSlow: rSl / Math.max(1, rT), bossStun: bS / Math.max(1, bT), stunners, units };
}
it('where stuns come from', () => {
  if (!process.env.SOURCES) return;
  const pct = (x: number) => Math.round(x * 100) + '%', rows = ['level 10: raiders / bosses stunned, all stuns vs only ultimates and tap skills'];
  for (const li of [0, 1, 2, 3]) {
    noStun(false); const a = [0, 1, 2].map(k => battle(li, k * 11 + li * 3 + 10, 10));
    noStun(true); const b = [0, 1, 2].map(k => battle(li, k * 11 + li * 3 + 10, 10)); noStun(false);
    const av = (r: any[], f: (x: any) => number) => r.reduce((t, x) => t + f(x), 0) / r.length;
    rows.push(LEVELS[li].name.padEnd(14) + (pct(av(a, x => x.raidStun)) + ' / ' + pct(av(a, x => x.bossStun))).padStart(14) + (pct(av(b, x => x.raidStun)) + ' / ' + pct(av(b, x => x.bossStun))).padStart(14));
  }
  console.log(rows.join('\n'));
}, 1200000);
it('stun check', () => {
  if (process.env.SOURCES) return;
  const rows = ['map / level'.padEnd(20) + 'raiders stunned'.padStart(17) + 'slowed'.padStart(9) + 'bosses stunned'.padStart(16) + 'stunner tiles'.padStart(15) + 'result'.padStart(16) + 'no stuns at all'.padStart(18)];
  const pct = (x: number) => Math.round(x * 100) + '%';
  for (const li of [0, 1, 2, 3]) for (const lv of [3, 6, 10]) {
    noStun(false);
    const r = [0, 1, 2].map(k => battle(li, k * 11 + li * 3 + lv, lv));
    noStun(true);
    const n = [0, 1, 2].map(k => battle(li, k * 11 + li * 3 + lv, lv));
    noStun(false);
    const avg = (f: (x: any) => number) => r.reduce((a, x) => a + f(x), 0) / r.length;
    const res = (rr: any[]) => rr.filter(x => x.won).length + '/3 w' + Math.round(rr.reduce((a, x) => a + x.wave, 0) / rr.length);
    rows.push((LEVELS[li].name + ' Lv' + lv).padEnd(20) + pct(avg(x => x.raidStun)).padStart(17) + pct(avg(x => x.raidSlow)).padStart(9) + pct(avg(x => x.bossStun)).padStart(16)
      + (Math.round(avg(x => x.stunners)) + ' of ' + Math.round(avg(x => x.units))).padStart(15) + res(r).padStart(16) + res(n).padStart(18));
  }
  console.log(rows.join('\n'));
}, 1200000);
