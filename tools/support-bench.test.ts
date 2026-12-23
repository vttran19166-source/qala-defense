/* What a Supporter adds to a team: three carries around the middle tile of the top row (all touch it) with the Supporter on that
   tile, against the same three with the tile empty. Tortoise and Astronomer are the yardstick. Prints the added damage in % for one
   raider / 12 close together / 30 around the road / one boss. LV=1..10, SUP=a,b limits the list. */
import { it } from 'vitest';
import { LOOP, UIDX, UNITS, cellCenter, makeGame, pathPos } from '../src/core/game';
const TEAMS: Record<string, string[]> = { swords: ['keeper', 'blaze', 'wanderer'], 'sword LB': ['blaze_x', 'keeper_x', 'wanderer_x'], blue: ['blaze_x', 'rifle', 'rifle'], single: ['sunarch', 'falcon', 'rifle'], 'single LB': ['sunarch_x', 'keeper_x', 'chef_x'], splash: ['sundragon', 'colossus', 'jewel'], special: ['sundragon', 'stormdrg', 'sat'] };
const SUP = (process.env.SUP || 'tortoise,astro,captain,smith,rope,beacon').split(','), LV = +(process.env.LV || 1), HP = 250000 * (LV > 5 ? 8 : 1);
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const SPOT = [1, 3, 8], MID = 2;
function dps(team: string[], sup: string, n: number, spread: boolean, boss: boolean, cls: string) {
  const [x, y] = cellCenter(MID); let d0 = 0, bd = 1e9; for (let k = 0; k < LOOP; k += 2) { const [a, b] = pathPos(k), q = (a - x) ** 2 + (b - y) ** 2; if (q < bd) { bd = q; d0 = k; } }
  const lv: Record<string, number> = {}; for (const u of UNITS) lv[u.id] = LV; let tot = 0; const T = 45;
  for (const seed of [1, 2, 3]) {
    const g: any = makeGame(0, rng(seed), { lv }); const put = (i: number, id: string) => { g.cells[i] = { u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; };
    team.forEach((id, k) => put(SPOT[k], id)); if (sup) put(MID, sup);
    const foes = Array.from({ length: n }, (_, k) => ({ id: k + 1, d: spread ? (d0 + k * LOOP / n) % LOOP : (d0 + (k - (n - 1) / 2) * 6 + LOOP) % LOOP, hp: HP, max: HP, spd: 0, boss, kind: 0, cls, v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0 })) as any[]; const at = foes.map(e => e.d);
    for (let t = 0; t < T; t += 0.025) {
      g.wave = 1; g.spawnLeft = 0; g.waveT = 0; g.enemies = foes.slice(); foes.forEach((e, k) => { e.d = at[k]; e.dead = false; }); const was = foes.map(e => e.hp); g.update(0.025);
      foes.forEach((e, k) => { tot += Math.min(was[k], was[k] - Math.max(0, e.hp)); if (e.hp <= 0) Object.assign(e, { hp: HP, ropeT: 0, burnT: 0, brkT: 0, wMarks: undefined, wDone: 0, bfT: 0, bfDone: 0 }); });
      for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && g.canAct(i) && UNITS[g.cells[i].u].id !== 'beacon') g.act(i);
    }
  }
  return tot / 3 / T;
}
it('supporters', () => {
  for (const cls of ['f', 'v']) for (const [name, T] of Object.entries(TEAMS)) {
    const all = (s: string) => ([[1, false, false], [12, false, false], [30, true, false], [1, false, true]] as [number, boolean, boolean][]).map(([n, sp, b]) => dps(T, s, n, sp, b, cls)), base = all('');
    console.log('ROW ' + (cls === 'f' ? 'fruit ' : 'veg   ') + name.padEnd(10) + SUP.map(s => { const r = all(s); return s + ' ' + r.map((v, k) => '+' + Math.round(100 * (v / base[k] - 1))).join('/'); }).join('  '));
  }
}, 900000);
