import { describe, expect, it } from 'vitest';
import { makeGame, UIDX, UNITS } from '../../src/core/game';
import { BURN, cellCenter, pathPos } from '../../src/core/data';
const cell = (id: string) => ({ u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
const raider = (d: number) => ({ id: 1, d, hp: 1e9, max: 1e9, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, sh: 'p', shN: 20, shM: 20 });

describe('fewer stuns, more ways through shields', () => {
  it('only the stunners by role carry the Stun tag', () => {
    const stun = UNITS.filter(u => u.cc === 'stun').map(u => u.id).sort();
    expect(stun).toEqual(['clock', 'pc', 'radio', 'sat', 'sat_x', 'speaker', 'storm', 'stormdrg', 'stormdrg_x', 'tridragon', 'tv'].sort());
    expect(UNITS[UIDX('crystal')].stun![0]).toBeCloseTo(0.1); expect(UNITS[UIDX('tv')].stun![0]).toBeCloseTo(0.22);
  });
  it('heavy blows count double against a shield', () => {
    const shieldHits = (id: string) => {
      const g = makeGame(0, () => 0.99, {}); g.update(0.001);
      let d = 0, i = 0, best = 1e9;   // the tile closest to some point on the road, and that point
      for (let dd = 0; dd < 2000; dd += 5) { const [x, y] = pathPos(dd); g.cells.forEach((_, j) => { const [cx, cy] = cellCenter(j), r = Math.hypot(x - cx, y - cy); if (r < best) { best = r; d = dd; i = j; } }); }
      g.cells[i] = cell(id); g.enemies = [raider(d) as any];
      for (let k = 0; k < 200 && g.enemies[0].shN === 20; k++) g.update(0.02);
      return 20 - g.enemies[0].shN;
    };
    expect(shieldHits('tv')).toBe(2);        // a splash attack hits its target twice (splash + direct)
    expect(shieldHits('crystal')).toBe(4);   // the same, counted double
  });
  it('a burning raider\'s shield melts', () => {
    const g = makeGame(0, () => 0.99, {}); g.update(0.001);
    g.enemies = [{ ...raider(5), burnT: 2.2, burnD: 1 } as any];
    for (let k = 0; k < 30; k++) g.update(0.1);
    expect(g.enemies[0].shN).toBe(20 - Math.floor(2.2 / BURN.melt));
  });
});
