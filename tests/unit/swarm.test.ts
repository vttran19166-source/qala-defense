/* Swarm waves: the three waves before the last two bosses send six times as many raiders, weaker each and close
   together, with no rocks, shields or splitters; never in the raid or in endless Red Sands. */
import { describe, expect, it } from 'vitest';
import { CFG, LEVELS, SWARM, isSwarm, makeGame } from '../../src/core/game';
import { RED_SANDS } from '../../src/core/redsands';
import { RAID_LEVEL } from '../../src/core/raid';
import { rng } from './helpers';

describe('swarm waves', () => {
  it('come in the three waves before the last two bosses, on every map', () => {
    const on = (L: any) => Array.from({ length: L.waves }, (_, k) => k + 1).filter(w => isSwarm(L, w));
    expect(on(LEVELS[0])).toEqual([37, 38, 39, 47, 48, 49]);
    expect(on(LEVELS[1])).toEqual([47, 48, 49, 57, 58, 59]);
    for (const L of LEVELS) expect(on(L)).toEqual([L.waves - 13, L.waves - 12, L.waves - 11, L.waves - 3, L.waves - 2, L.waves - 1]);
    expect(isSwarm(RED_SANDS, 37)).toBe(false); expect(isSwarm(RAID_LEVEL, 8)).toBe(false);
  });
  it('send many raiders steadily over the wave (not one block), nothing special among them, and the next wave comes sooner', () => {
    const g: any = makeGame(0, rng(5));
    g.wave = 36; g.cap = 1e9;   // no defenders here: the road may hold every raider
    const hpN = g.hpFor ? g.hpFor(37) : 0;
    // run wave 37 from its start until its raiders are out
    for (let k = 0; g.wave < 37 && k < 1e5; k++) g.update(0.05);
    const start = g.t; for (let k = 0; g.spawnLeft > 0 && k < 1e5; k++) g.update(0.02);
    expect(g.over).toBeFalsy();
    const mine = g.enemies.filter((e: any) => e.sw);
    expect(mine.length).toBe(Math.round(CFG.perWave * SWARM.n));
    const took = g.t - start;   // spread over most of the (shorter) siege wave
    expect(took).toBeGreaterThan(SWARM.spread * SWARM.wave * 0.8); expect(took).toBeLessThan(SWARM.spread * SWARM.wave + 0.5);
    for (let k = 0; g.wave < 38 && k < 1e5; k++) g.update(0.05);
    expect(g.t - start).toBeLessThan(SWARM.wave + 0.5);   // wave 38 starts after SWARM.wave seconds, not CFG.waveTime
    expect(mine.every((e: any) => !e.sh && !e.split && e.cls !== 'r')).toBe(true);
    if (hpN) expect(mine[0].max).toBeCloseTo(hpN * SWARM.hp, 0);
  });
});
