import { describe, expect, it } from 'vitest';
import { makeGame, UIDX, UNITS } from '../../src/core/game';
import { BURN } from '../../src/core/data';
const cell = (id: string) => ({ u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
const raider = (d: number) => ({ id: 1, d, hp: 1e9, max: 1e9, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, sh: 'p', shN: 20, shM: 20 });

describe('fewer stuns, burning melts shields', () => {
  it('only the stunners by role carry the Stun tag', () => {
    const stun = UNITS.filter(u => u.cc === 'stun').map(u => u.id).sort();
    expect(stun).toEqual(['clock', 'pc', 'radio', 'sat', 'sat_x', 'speaker', 'storm', 'stormdrg', 'stormdrg_x', 'tridragon', 'tv'].sort());
    expect(UNITS[UIDX('crystal')].stun![0]).toBeCloseTo(0.1); expect(UNITS[UIDX('tv')].stun![0]).toBeCloseTo(0.22);
  });
  it('a burning raider\'s shield melts', () => {
    const g = makeGame(0, () => 0.99, {}); g.update(0.001);
    g.enemies = [{ ...raider(5), burnT: 2.2, burnD: 1 } as any];
    for (let k = 0; k < 30; k++) g.update(0.1);
    expect(g.enemies[0].shN).toBe(20 - Math.floor(2.2 / BURN.melt));
  });
});
