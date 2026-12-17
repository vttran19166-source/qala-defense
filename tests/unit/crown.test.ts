import { describe, expect, it } from 'vitest';
import { makeGame, UIDX } from '../../src/core/game';
import { CROWN, cellCenter, pathPos } from '../../src/core/data';

const cell = (id: string, extra: any = {}) => ({ u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, ...extra });
const foe = (d: number, boss: boolean) => ({ id: 1, d, hp: 1e12, max: 1e12, spd: 0, boss, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 });
function setup(id: string, extra: any, boss: boolean) {
  const g: any = makeGame(0, () => 0.99, {}); g.update(0.001);
  let d = 0, i = 0, best = 1e9;   // the tile closest to the road, and that point of the road
  for (let dd = 0; dd < 2000; dd += 5) { const [x, y] = pathPos(dd); g.cells.forEach((_: any, j: number) => { const [cx, cy] = cellCenter(j), r = Math.hypot(x - cx, y - cy); if (r < best) { best = r; d = dd; i = j; } }); }
  const c = cell(id, extra); g.cells[i] = c; g.enemies = [foe(d, boss)]; g.spawnLeft = 0; g.waveT = 1e9;
  return { g, c };
}
describe('Sand Wanderer: Crown Trial', () => {
  it('100 marked takedowns alone do not make the Sand King; hits on normal raiders do not count', () => {
    const { g, c } = setup('wanderer', { st: 100 }, false);
    for (let k = 0; k < 400; k++) g.update(0.05);
    expect(c.tf || 0).toBe(0); expect(c.cr || 0).toBe(0);
  });
  it('after ' + CROWN.hits + ' hits on bosses he becomes the Sand King', () => {
    const { g, c } = setup('wanderer', { st: 100 }, true);
    for (let k = 0; k < 2000 && !c.tf; k++) g.update(0.05);
    expect(c.tf).toBe(1); expect(c.cr).toBeGreaterThanOrEqual(CROWN.hits);
  });
  it('before 100 marked takedowns boss hits do not count', () => {
    const { g, c } = setup('wanderer', { st: 40 }, true);
    for (let k = 0; k < 400; k++) g.update(0.05);
    expect(c.cr || 0).toBe(0); expect(c.tf || 0).toBe(0);
  });
  it('the Dune Emperor has no trial', () => {
    const { g, c } = setup('wanderer_x', { st: 600 }, true);
    for (let k = 0; k < 400; k++) g.update(0.05);
    expect(c.cr || 0).toBe(0);
  });
});
