/* The normal Mythics' ultimates show their own effect, not another character's (render/classic/mythfx.js). */
import { describe, expect, it } from 'vitest';
import { makeGame } from '../../src/core/game';
import { cell, rng } from './helpers';
function ultFx(id: string, foes = 40) {
  const g: any = makeGame(0, rng(5)); g.cells[2] = { ...cell(id, 1), mana: 99.9 }; const kinds = new Map<string, any>();
  const L = Array.from({ length: foes }, (_, k) => ({ id: k + 1, d: 60 + k * 30, hp: 1e12, max: 1e12, spd: 0, boss: false, kind: 0, cls: 'f', v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0 }));
  for (let t = 0; t < 1200 && !g.events.some((e: string) => e.startsWith('ult:')); t++) { g.wave = 1; g.spawnLeft = 0; g.waveT = 0; g.enemies = L; g.update(0.025); }
  for (const f of g.fx) kinds.set(f.k, f); return kinds;
}
describe('ultimate effects', () => {
  it.each([['breaker', 'myth_landslide'], ['jewel', 'crystal_breath'], ['wanderer', 'sand_vortex'], ['ink2', 'ink_geyser'], ['spirit', 'mirage_flood'], ['colossus', 'titan_stomp'], ['storm', 'leaping_bolt'], ['sunarch', 'sun_volley'], ['falcon', 'sky_hunt'], ['chef', 'ult_chop'], ['blaze', 'ult_inferno']])('%s shows %s', (id, k) => {
    const all = ultFx(id); expect([...all.keys()]).toContain(k); if (id !== 'chef') expect(all.has('ult_chop')).toBe(false); if (id !== 'blaze') expect(all.has('ult_inferno')).toBe(false);
  });
  it('a full road never gets more than 14 boulders', () => { expect(ultFx('breaker', 90).get('myth_landslide').ds.length).toBeLessThanOrEqual(14); });
});
describe('area specials', () => {
  it.each([['sundragon', 'solar_flare'], ['stormdrg', 'thunderclap'], ['tridragon', 'three_roars'], ['blaze', 'flame_cut'], ['colossus', 'piston_punch'], ['ink3', 'ink_flood']])('%s shows %s with a place on the road', (id, k) => {
    const g: any = makeGame(0, rng(5)); g.cells[2] = cell(id, 1); let hit: any;
    const L = Array.from({ length: 40 }, (_, n) => ({ id: n + 1, d: 60 + n * 30, hp: 1e12, max: 1e12, spd: 0, boss: false, kind: 0, cls: 'f', v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0 }));
    for (let t = 0; t < 1600 && !hit; t++) { g.wave = 1; g.spawnLeft = 0; g.waveT = 0; g.enemies = L; g.update(0.025); hit = g.fx.find((f: any) => f.k === k); }
    expect(hit).toBeTruthy(); for (const v of [hit.x, hit.y, hit.d0, hit.ang, hit.r]) expect(Number.isFinite(v)).toBe(true);
  });
});
describe('specials drawn as their own weapon', () => {
  it.each([['sat', 'uplink', 3], ['astro', 'starfall', 2], ['storm', 'thunder_arrows', 3], ['sunarch', 'sun_lance', 1], ['jewel', 'shard_spray', 3], ['tortoise', 'shell_shot', 2]])('%s shows %s at %i raiders', (id, k, n) => {
    const g: any = makeGame(0, rng(5)); g.cells[2] = cell(id as string, 1); let hit: any;
    const L = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, d: 60 + i * 30, hp: 1e12, max: 1e12, spd: 0, boss: false, kind: 0, cls: 'f', v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0 }));
    for (let t = 0; t < 2400 && !hit; t++) { g.wave = 1; g.spawnLeft = 0; g.waveT = 0; g.enemies = L; g.update(0.025); hit = g.fx.find((f: any) => f.k === k); }
    expect(hit).toBeTruthy(); expect(hit.pts.length).toBe(n); expect(hit.es.length).toBe(n); expect(hit.pts.flat().every(Number.isFinite)).toBe(true);
  });
});
