/* Boss bench: one unit tile (n copies stacked) alone against one real-sized boss walking the road.
   Reports the share of the boss's health removed in the 60 s boss timer, at Armory level 1 and 10. */
import { it } from 'vitest';
import { makeGame, UNITS, UIDX, LEVELS, CFG } from '../src/core/game';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function bossHp(li: number, w: number) {
  const L = LEVELS[li];
  return CFG.baseHp * Math.pow(CFG.growth, Math.min(w, 30) - 1) * Math.pow(CFG.growth2, Math.max(0, w - 30)) * L.hp * (CFG.bossMult + w * 0.08) * (L.bossX || 1);
}
function fight(id: string, n: number, lv: number, li: number, w: number) {
  let share = 0;
  for (const seed of [1, 2, 3]) {
    const g = makeGame(li, rng(seed), { lv: { [id]: lv } });
    g.cells[1] = { u: UIDX(id), n, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0 } as any;
    const H = bossHp(li, w); let boss: any = null;
    for (let t = 0; t < 60; t += 0.025) {
      g.update(0.025); g.over = false;
      if (!boss && g.enemies.length) { boss = g.enemies[0]; boss.boss = true; boss.hp = boss.max = H; }
      g.enemies = g.enemies.filter((e: any) => e === boss);
      g.cells.forEach((c, j) => { if (j !== 1) g.cells[j] = null; });
      if (boss && boss.hp <= 0) break;
    }
    share += boss ? Math.min(1, 1 - Math.max(0, boss.hp) / H) : 0;
  }
  return Math.round(share / 3 * 100);
}
it('boss bench', () => {
  const ids = (process.env.BB_IDS || 'lance,rifle,tiger,breaker,falcon,sat,sunarch,chef,astro,stormdrg,sundragon,keeper').split(',');
  const out: string[] = [];
  for (const li of (process.env.BB_MAPS || '1,4').split(',').map(Number)) for (const w of [20, 40, 50]) {
    if (w > LEVELS[li].waves) continue;
    for (const id of ids) for (const n of id === 'lance' || id === 'rifle' ? [1, 3] : [1]) {
      out.push([LEVELS[li].name, w, UNITS[UIDX(id)].name + (n > 1 ? ' x' + n : ''), fight(id, n, 1, li, w), fight(id, n, 10, li, w)].join('|'));
    }
  }
  console.log('\nBOSSBENCH ' + JSON.stringify(out));
}, 900000);
