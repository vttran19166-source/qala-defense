/* Clear bench: one Mythic alone against N raiders walking in (every 0.2 s, like a siege wave). Seconds until the last one falls,
   and raiders left after 40 s. HP env: health per raider; UNITS env: unit ids; TN env: tentacles the Ink Kraken already has. Shows chains and kill effects the damage benches miss. */
import { it } from 'vitest';
import { UIDX, makeGame, pathPos, cellCenter } from '../src/core/game';
const IDS = (process.env.UNITS || 'chef_x,blaze_x,stormdrg_x,colossus_x,sundragon_x,jewel_x').split(','), HP = (process.env.HP || '40000,100000,250000').split(',').map(Number), N = 80;
it('clear bench', () => {
  for (const id of IDS) for (const hp of HP) {
    let T = 0, L = 0; const seeds = 6;
    for (let s0 = 1; s0 <= seeds; s0++) {
      let s = s0 * 7919; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const g: any = makeGame(0, rnd); g.cap = 1e9; g.wave = 1; g.spawnLeft = 0;
      const tile = 1; void cellCenter; void pathPos;
      g.cells[tile] = { u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, tn: +(process.env.TN || 0) };
      let t = 0, made = 0;
      for (; t < 40; t += 0.05) {
        while (made < N && made * 0.2 <= t) { g.enemies.push({ id: 1000 + made++, d: 0, hp, max: hp, spd: 60, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }); }
        g.wave = 1; g.waveT = 0; g.spawnLeft = 0; g.update(0.05); if (g.canAct(tile)) g.act(tile);
        if (made >= N && !g.enemies.length) break;
      }
      T += t; L += g.enemies.length;
    }
    console.log('ROW ' + id.padEnd(12) + String(hp).padStart(8) + '  time ' + (T / seeds).toFixed(1).padStart(5) + '  left ' + (L / seeds).toFixed(1));
  }
}, 600000);
