/* Is a team battle as hard as playing alone, and does working together matter? (docs/ARCHITECTURE.md, Team balance)
   Every battle is played by sensible bots, one per player, on a random raider health between LO and HI times the real one. A curve
   through won and lost gives "holds": the raider health at which half of the battles are won. Three kinds of players:
     solo   one player
     lone   a team where everybody only plays their own field (only the one who fires the cannon shoots)
     TEAM   the same team, but they gift recipe pieces, send reinforcements to the attacked field and the boss, shoot the cannon together and bond
   Balanced means: TEAM holds about as much as solo, lone clearly less.
   Env: N=24 battles per setting, SEED=1000 (other battles: the result moves by about 10% from run to run), NPS='[1,2,3,4]', COMBOS='[[1,5],[2,6],[3,7]]' (map, unit level), LO, HI, TUNE='{"boss":1.1}' (extra factors on
   TEAM_LIFE / SQUARE_LIFE in src/core/game.ts for the teams), TW='{"rfX":2}' (other TEAMWORK values, src/core/data.ts).
   Run: npx vitest run -c tools/vitest.tools.config.ts tools/team-balance-sim.test.ts (N=24 takes about ten minutes) */
import { it } from 'vitest';
import { makeGame, setLayout, UNITS, RECIPES, LEVELS, SQUARE, QB, TEAMWORK, isSwarm, siegeGate, modOf, pathPos, teamMerges, perchTile } from '../src/core/game';
const env = (k: string, d: unknown) => process.env[k] ? JSON.parse(process.env[k]!) : d;
const rng = (seed: number) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const PK_MAX: Record<string, number> = { coins: 3, bounty: 2, odds: 3, rich: 3, train: 5, boost: 3, boss: 2, stand: 3, gems: 3, luck: 3, myth: 3, melee: 5, ranged: 5 };
const perks = (lv: number) => Object.fromEntries(Object.entries(PK_MAX).map(([k, m]) => [k, Math.round(m * (lv - 1) / 9)]));
const TEAM_AURAS = new Set(['clock', 'astro', 'tortoise', 'caravan', 'roc', 'spirit']);   // help the whole team, but only once per line

function battle(li: number, lv: number, np: number, coop: boolean, hp: number, seed: number, tune: any) {
  const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = lv;
  const meta = () => ({ lv: levels, pk: perks(lv), lbu: [] });
  setLayout(np);
  const L: any = LEVELS[li], hp0 = L.hp; L.hp = hp0 * hp;
  const g: any = makeGame(li, rng(seed), meta() as any, np > 1 ? { metas: Array.from({ length: np }, meta), tune } as any : undefined), aim = rng(seed + 77);
  const M = coop ? teamMerges(np)[0] : undefined;
  const dps = (c: any) => { const u = UNITS[c.u]; return u.dmg * g.cellMult(c, u) * g.cellRate(c, u); };
  /** the piece of the team merge player p should make, or null */
  const plan = (p: number): any => { if (!M || g.wave < 8 || g.cells[perchTile()]) return null; const id = M.need[p];
    return g.cells.some((c: any, k: number) => c && modOf(k) === p && UNITS[c.u].id === id) ? null : (RECIPES as any[]).find(r => r.m === id) || null; };
  const giftFrom = (p: number) => { for (let q = 0; q < np; q++) { if (q === p) continue;
    for (const r of [plan(q), ...(RECIPES as any[])]) { if (!r) continue;
      const miss = r.need.filter((id: string) => g.count(id, q) === 0); if (miss.length !== 1 || r.need.every((id: string) => g.count(id, p) > 0)) continue;   // the teammate misses exactly this one
      const w = plan(p); if (w && w.need.includes(miss[0]) && g.count(miss[0], p) < 2) continue;
      const i = g.cells.findIndex((c: any, k: number) => c && modOf(k) === p && UNITS[c.u].id === miss[0]);
      if (i >= 0 && g.canGift(i, q)) { g.gift(i, q); return; } } } };
  const sendHelp = (boss: any, fill: number) => {
    const sg = siegeGate(g.L, g.wave, np); let q = -1;
    if (boss) { if (boss.hp < boss.max * 0.25 || g.bossT > 52) return; q = SQUARE ? Math.floor(boss.d / QB) : Math.max(0, Math.min(np - 1, Math.floor((pathPos(boss.d)[1] - 26) / 256))); }
    else if (sg >= 0 && fill > 0.12) q = sg;
    else if (fill > 0.35) { const n = Array(np).fill(0); for (const e of g.enemies) n[SQUARE ? Math.floor(e.d / QB) : 0]++; q = SQUARE ? n.indexOf(Math.max(...n)) : Math.floor(np / 2); }
    if (q < 0) return;
    for (let p = 0; p < np; p++) { if (p === q || g.rfLeft(p) <= 0 || g.cells.some((c: any) => c && c.rf && c.rf.p === p)) continue;
      let best = -1, top = 0; g.cells.forEach((c: any, k: number) => { if (c && modOf(k) === p && dps(c) > top && g.canSend(k, q)) { top = dps(c); best = k; } });
      if (best >= 0) g.send(best, q); } };
  let next = 0;
  while (!g.over && g.t < 14000) {
    g.update(0.1);
    if (g.cannon) for (let p = 0; p < np; p++) if (g.cannon && g.cannon.taps[p] == null) g.cannonTap(p, !coop && p !== g.cannon.by ? 0 : 0.6 + 0.4 * aim());
    if (g.t < next) continue; next = g.t + 0.5;
    if (g.breakT > 0 && g.picked && g.breakT < 236) for (let p = 0; p < np; p++) g.setReady?.(p);
    for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && modOf(i) < np && g.canMerge(i)) g.merge(i);
    for (let p = 0; p < np; p++) {
      if (coop && g.giftLeft(p)) giftFrom(p);
      const w = plan(p); if (w && g.canCraft(w, p)) g.craft(w, p);
      for (const r of RECIPES as any[]) {
        if (w && r !== w && r.need.some((id: string) => w.need.includes(id) && g.count(id, p) < 2)) continue;
        if (coop && TEAM_AURAS.has(r.m) && g.cells.some((c: any, k: number) => c && modOf(k) !== p && UNITS[c.u].id === r.m)) continue;
        if (g.canCraft(r, p)) g.craft(r, p); }
      if (g.canPick && g.canPick(0, p)) g.pick(0, p);
      if (g.pl[p] && g.canRL(p) && (g.pl[p].rl ?? 0) < 6) g.upRL(p);
      if (g.canUp(1, p)) g.upgrade(1, p);
      if (g.canUp(0, p) && g.pl[p].coins > g.upCost(0, p).coins + g.pl[p].cost * 2) g.upgrade(0, p);
      while (g.canRecruit(p)) g.recruit(p);
    }
    for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && g.canAct(i)) g.act(i);
    if (np < 2 || g.breakT > 0) continue;
    const boss = g.enemies.find((e: any) => e.boss && e.hp > 0), fill = g.enemies.length / g.cap;
    if (g.cbar >= g.cannonNeed && (boss ? boss.hp > boss.max * 0.1 : fill > 0.55)) for (let p = 0; p < np; p++) if (g.canCannon(p)) g.fireCannon(p);   // kept for the boss
    if (!coop) continue;
    const T = g.triCells(); if (T && T.every((i: number) => g.canBond(i))) for (const i of T) g.bond(i);
    sendHelp(boss, fill);
  }
  L.hp = hp0;
  return { won: !!g.won, siege: !g.won && isSwarm(g.L, g.wave), boss: !g.won && /boss/.test(g.reason || '') };
}
/** logistic fit of won against log(health): [health at which half are won, how steep] */
function fit(d: { x: number; won: boolean }[]) {
  let a = 0, b = -5;
  for (let it = 0; it < 80; it++) {
    let g0 = -1e-3 * a, g1 = -0.08 * (b + 5), h00 = 1e-3, h01 = 0, h11 = 0.08;
    for (const r of d) { const x = Math.log(r.x), p = 1 / (1 + Math.exp(-(a + b * x))), w = p * (1 - p); g0 += +r.won - p; g1 += (+r.won - p) * x; h00 += w; h01 += w * x; h11 += w * x * x; }
    const D = h00 * h11 - h01 * h01; let da = (h11 * g0 - h01 * g1) / D, db = (h00 * g1 - h01 * g0) / D; const m = Math.max(Math.abs(da), Math.abs(db)); if (m > 2) { da *= 2 / m; db *= 2 / m; }
    a += da; b = Math.min(-1, b + db);
  }
  return [Math.exp(-a / b), b];
}
it('team balance', async () => {
  Object.assign(TEAMWORK, env('TW', {}));
  const N = env('N', 24), NPS: number[] = env('NPS', [1, 2, 3, 4]), COMBOS: number[][] = env('COMBOS', [[1, 5], [2, 6], [3, 7]]), lo = env('LO', 0.25), hi = env('HI', 2.6), tune = env('TUNE', {}), seed0 = env('SEED', 1000), out: string[] = [];
  for (const np of NPS) for (const coop of np > 1 ? [false, true] : [false]) {
    const all: any[] = [], parts: string[] = [];
    for (const [li, lv] of COMBOS) {
      const d: { x: number; won: boolean; siege: boolean; boss: boolean }[] = [];
      for (let s = 0; s < N; s++) { const x = lo * Math.pow(hi / lo, (s + 0.5) / N); d.push({ x, ...battle(li, lv, np, coop, x, seed0 + s * 7 + li * 101 + lv, tune) }); await new Promise(r => setTimeout(r)); }   // a breath between battles, or vitest thinks the run hangs
      all.push(...d); parts.push(LEVELS[li].name + ' Lv' + lv + ' ' + fit(d)[0].toFixed(2));
    }
    out.push((np + 'p ' + (np === 1 ? 'solo' : coop ? 'TEAM' : 'lone')).padEnd(9) + 'holds ' + fit(all)[0].toFixed(2) + '   lost: boss ' + all.filter(r => r.boss).length + ', siege ' + all.filter(r => r.siege).length + ' of ' + all.length + '   (' + parts.join(', ') + ')');
  }
  setLayout(1); console.log('\nTEAM BALANCE\n' + out.join('\n'));
}, 6000000);
