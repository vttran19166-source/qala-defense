/* Damage of one Limit Break unit over 2 minutes, tap skill used whenever it is ready: against a boss that walks its road (share of its health
   as well as plain damage counts), a dense group of 12, and 30 raiders around the whole road.
   env UNITS (ids), KILLS (Dune Emperor: raiders he already defeated), FLK (falcons), TN (tentacles the Ink Kraken already has). Prints thousands of damage per second. */
import { it } from 'vitest';
import { UIDX, makeGame } from '../src/core/game';
import { rng } from '../tests/unit/helpers';
const IDS = (process.env.UNITS || 'breaker_x,falcon_x,keeper_x,wanderer_x').split(','), K = +(process.env.KILLS || 300), FLK = +(process.env.FLK || 5), TN = +(process.env.TN || 0);
function run(id: string, n: number, gap: number, boss: boolean, hp: number, seed: number) {
  const g: any = makeGame(0, rng(seed)); g.cap = 1e9; g.gems = 1e9; const T = 120;
  g.cells[1] = { u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, lb: 1, st: K, pk: K, flk: FLK, tn: TN };
  g.enemies = Array.from({ length: n }, (_, k) => ({ id: k + 1, d: 100 + k * gap, hp, max: hp, spd: boss ? 40 : 60, boss, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }));
  let dead = 0; g.bossT = 1e9; let done = 0;
  for (let t = 0; t < T; t += 0.05) { g.wave = 1; g.waveT = 0; g.spawnLeft = 0; g.bossT = 1e9; if (g.canAct(1, 1)) g.act(1, 1); g.update(0.05); g.fx.length = 0; g.events.length = 0;
    if (boss && !g.enemies.length) { done = t; break; } if (!boss) for (const e of g.enemies) { dead += e.max - e.hp; e.hp = e.max; } }
  if (boss) { const e = g.enemies[0]; return done ? hp / done : (e.max - e.hp) / T; } return dead / T;
}
it('bench', () => { const avg = (f: (s: number) => number) => [1, 2, 3].map(f).reduce((a, b) => a + b, 0) / 3 / 1000;
  console.log('id'.padEnd(12) + ['boss5M', 'boss50M', 'single', 'dense12', 'spread30'].map(s => s.padStart(10)).join(''));
  for (const id of IDS) console.log(id.padEnd(12) + [avg(s => run(id, 1, 0, true, 5e6, s)), avg(s => run(id, 1, 0, true, 5e7, s)), avg(s => run(id, 1, 0, false, 1e9, s)), avg(s => run(id, 12, 8, false, 1e9, s)), avg(s => run(id, 30, 48, false, 1e9, s))].map(v => v.toFixed(1).padStart(10)).join('')); }, 600000);
