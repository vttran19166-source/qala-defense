/* Stun check: how much of their time raiders and bosses spend stunned (standing still) and slowed in a battle played by
   a sensible bot (as in map-sim), and how much stuns decide battles (the same bot with every stun removed).
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/stun-sim.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS } from '../src/core/game';
import { UIDX } from '../src/core/data';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));
const saved = UNITS.map((u: any) => ({ stun: u.stun, sps: u.sp ? u.sp.s : undefined }));
function noStun(on: boolean) { UNITS.forEach((u: any, i) => { u.stun = on ? undefined : saved[i].stun; if (u.sp) u.sp.s = on ? 0 : saved[i].sps; }); }

function battle(li: number, seed: number, lv: number) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const g: any = makeGame(li, rng(seed), { lv: levels, pk: perks(lv), lbu: [] } as any);
  let next = 0, rT = 0, rS = 0, rSl = 0, bT = 0, bS = 0, shT = 0;
  while (!g.over && g.t < 9000) {
    g.update(0.1);
    for (const e of g.enemies) { if (e.hp <= 0 || e.dead) continue; if (e.boss) { bT++; if (e.stunT > 0) bS++; } else { rT++; if (e.sh) shT++; if (e.stunT > 0) rS++; else if (e.slowT > 0) rSl++; } }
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
  return { won: !!g.won, wave: g.wave, shield: shT / Math.max(1, rT), raidStun: rS / Math.max(1, rT), raidSlow: rSl / Math.max(1, rT), bossStun: bS / Math.max(1, bT), stunners, units };
}
it('where stuns come from', () => {
  if (!process.env.SOURCES || process.env.CMP) return;
  const pct = (x: number) => Math.round(x * 100) + '%', rows = ['level 10: raiders / bosses stunned, all stuns vs only ultimates and tap skills'];
  for (const li of [0, 1, 2, 3]) {
    noStun(false); const a = [0, 1, 2].map(k => battle(li, k * 11 + li * 3 + 10, 10));
    noStun(true); const b = [0, 1, 2].map(k => battle(li, k * 11 + li * 3 + 10, 10)); noStun(false);
    const av = (r: any[], f: (x: any) => number) => r.reduce((t, x) => t + f(x), 0) / r.length;
    rows.push(LEVELS[li].name.padEnd(14) + (pct(av(a, x => x.raidStun)) + ' / ' + pct(av(a, x => x.bossStun))).padStart(14) + (pct(av(b, x => x.raidStun)) + ' / ' + pct(av(b, x => x.bossStun))).padStart(14));
  }
  console.log(rows.join('\n'));
}, 1200000);
it('compare', () => {
  if (!process.env.CMP) return;
  const N = +(process.env.SEEDS || 6), pct = (x: number) => Math.round(x * 100) + '%', rows: string[] = [];
  let wins = 0, waves = 0, n = 0;
  for (const li of [0, 1, 2, 3]) for (const lv of [3, 6, 10]) {
    const r = Array.from({ length: N }, (_, k) => battle(li, 1000 + k * 17 + li * 3 + lv, lv));
    const av = (f: (x: any) => number) => r.reduce((t, x) => t + f(x), 0) / N;
    wins += r.filter(x => x.won).length; waves += av(x => x.wave) * N; n += N;
    rows.push((LEVELS[li].name + ' Lv' + lv).padEnd(18) + (r.filter(x => x.won).length + '/' + N).padStart(5) + ('w' + av(x => x.wave).toFixed(1)).padStart(7)
      + pct(av(x => x.raidStun)).padStart(6) + pct(av(x => x.bossStun)).padStart(6) + pct(av(x => x.shield)).padStart(6));
  }
  rows.push('TOTAL wins ' + wins + '/' + n + ', average wave ' + (waves / n).toFixed(1));
  console.log('map / level         wins   wave  stun  boss shield-up\n' + rows.join('\n'));
}, 3000000);
it('stun check', () => {
  if (process.env.SOURCES || process.env.CMP) return;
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

/* Fixed boards built around one unit (LINE=1): the same board on the old and the new rules, to check that a unit
   that lost stun is still as useful. Filler: tier-3 units with no stun, slow, burn or shield bonus. Per map: the wave
   reached, how full the road was on average (share of the enemy cap), and the share of the boss timer used. */
it('lineups', () => {
  if (!process.env.LINE) return;
  const LV = +(process.env.LV || 4), N = +(process.env.SEEDS || 5);
  const filler = UNITS.find((u: any) => u.tier === 3 && !u.stun && !u.slow && !u.burn && !u.shc && !u.sup && !u.cc)!;
  const cellOf = (id: string, n: number) => ({ u: UIDX(id), n, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
  const rows = ['filler: ' + filler.name + ', account level ' + LV, 'board'.padEnd(18) + 'Rock Canyon: wave/road/boss'.padStart(30) + 'Storm Plains: wave/road/boss'.padStart(31) + '  stunned'];
  for (const [id, tiles, n] of [['crystal', 4, 3], ['dragon', 4, 3], ['colossus', 3, 1], ['ink3', 3, 1], ['tv', 4, 3]] as [string, number, number][]) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue;
    let line = (UNITS[UIDX(id)].name + ' ×' + tiles * n).padEnd(18), st = 0, k = 0;
    for (const li of [2, 3]) {
      const r = Array.from({ length: N }, (_, s) => {
        const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = LV;
        const g: any = makeGame(li, rng(500 + s * 7 + li), { lv: levels, pk: perks(LV), lbu: [] } as any);
        let c = 0; for (let i = 0; i < g.cells.length && c < tiles + 4; i++) { if (g.cells[i]) continue; g.cells[i] = c < tiles ? cellOf(id, n) : cellOf(filler.id, 3); c++; }
        let next = 0, rT = 0, rS = 0, fill = 0, ticks = 0, bossUse = 0, bosses = 0, bt0 = 0;
        while (!g.over && g.t < 9000) {
          const hadBoss = g.enemies.some((e: any) => e.boss && !e.dead);
          g.update(0.1); ticks++; fill += g.enemies.length / g.cap;
          if (hadBoss) bt0 += 0.1; else if (bt0) { bossUse += bt0; bosses++; bt0 = 0; }
          for (const e of g.enemies) if (!e.dead && e.hp > 0 && !e.boss) { rT++; if (e.stunT > 0) rS++; }
          if (g.t < next) continue; next = g.t + 0.5;
          for (let i = 0; i < g.cells.length; i++) if (g.canAct(i)) g.act(i);
          if (g.canUp(1)) g.upgrade(1); if (g.canUp(0)) g.upgrade(0);
        }
        st += rS / Math.max(1, rT); k++;
        return { wave: g.wave, fill: fill / ticks, boss: bossUse / Math.max(1, bosses) };
      });
      const av = (f: (x: any) => number) => r.reduce((a, x) => a + f(x), 0) / N;
      line += (av(x => x.wave).toFixed(1) + ' / ' + Math.round(av(x => x.fill) * 100) + '% / ' + av(x => x.boss).toFixed(0) + 's').padStart(li === 2 ? 30 : 31);
    }
    rows.push(line + (Math.round(st / k * 100) + '%').padStart(9));
  }
  console.log(rows.join('\n'));
}, 3000000);
