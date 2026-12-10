import { it } from 'vitest';
import { makeGame, UNITS, UIDX } from '../src/core/game';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function bench(id: string, single: boolean) {
  const uIdx = UIDX(id), u = UNITS[uIdx]; let total = 0; const T = 150;
  for (const seed of [1, 2, 3]) {
    const g = makeGame(2, rng(seed));
    g.cells[1] = { u: uIdx, n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0 };
    const seen = new Map<any, number>(); let dmg = 0;
    for (let t = 0; t < T; t += 0.025) {
      g.update(0.025);
      if (single && g.enemies.length > 1) g.enemies.splice(1);
      if (g.enemies.length > 30) g.enemies.splice(30);
      for (const e of g.enemies) { if (!seen.has(e)) { e.hp = e.max = 1e12; seen.set(e, 1e12); continue; } dmg += Math.max(0, seen.get(e)! - e.hp); seen.set(e, e.hp); }
      g.over = false;
      if (u.act && (u.act as any).free && g.canAct(1)) g.act(1);
    }
    total += dmg / T;
  }
  return Math.round(total / 3);
}
it('falcon vs grand mythics', () => {
  for (const id of ['falcon', 'sunarch', 'blaze', 'astro', 'chef', 'breaker', 'sundragon']) console.log(UNITS[UIDX(id)].name.padEnd(20), String(bench(id, false)).padStart(8), String(bench(id, true)).padStart(8));
}, 300000);
