/* Tier bench: every unit alone on a tile, level 1, no perks, no auras, real battle code.
   crowd = damage per second into a group of up to 30 raiders; single = one raider at a time; coins = coins per second it earns. */
import { it } from 'vitest';
import { makeGame, UNITS, UIDX, TIERS } from '../src/core/game';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function bench(id: string, single: boolean) {
  const uIdx = UIDX(id); let total = 0, coins = 0; const T = 60;
  for (const seed of [1, 2]) {
    const g = makeGame(2, rng(seed));
    g.cells[1] = { u: uIdx, n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0 };
    const seen = new Map<any, number>(); let dmg = 0; const c0 = g.coins; let spent = 0;
    for (let t = 0; t < T; t += 0.025) {
      const before = g.coins;
      g.update(0.025);
      if (single && g.enemies.length > 1) g.enemies.splice(1);
      if (g.enemies.length > 30) g.enemies.splice(30);
      for (const e of g.enemies) { if (!seen.has(e)) { e.hp = e.max = 1e12; seen.set(e, 1e12); continue; } dmg += Math.max(0, seen.get(e)! - e.hp); seen.set(e, e.hp); }
      g.over = false;
      g.cells.forEach((c, j) => { if (j !== 1) g.cells[j] = null; });
      if (g.coins < before) spent += before - g.coins;
    }
    total += dmg / T; coins += (g.coins + spent - c0) / T;
  }
  return { d: Math.round(total / 2), c: +(coins / 2).toFixed(2) };
}
it('tier bench', () => {
  const ids = UNITS.filter(u => !u.lbOf && u.id !== 'inkling' && !(u as any).grow).map(u => u.id);
  const rows = ids.map(id => { const u = UNITS[UIDX(id)], cr = bench(id, false), si = bench(id, true); return { id, name: u.name, tier: u.tier, fam: u.fam, melee: !!u.melee, crowd: cr.d, single: si.d, coins: cr.c, sup: !!(u as any).sup, pas: u.pas ? u.pas.k : '' }; });
  console.log('\nTIERBENCH ' + JSON.stringify(rows));
}, 600000);
