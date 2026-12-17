import { describe, expect, it } from 'vitest';
import { makeGame, LEVELS } from '../../src/core/game';
import { RS_BASE, RED_SANDS, redOrbsFor, rsMods } from '../../src/core/redsands';

describe('Red Sands', () => {
  it('pays red orbs by wave reached', () => {
    expect([0, 19, 20, 29, 30, 40, 50, 59, 60, 70, 80, 89, 90, 100].map(redOrbsFor)).toEqual([0, 0, 1, 1, 3, 4, 7, 7, 10, 14, 18, 18, 23, 28]);
  });
  it('stacks a new modifier every 10 waves', () => {
    expect(rsMods(9)).toEqual({ fast: 1, splitX: 1, bossStun: 1, roulette: 0, doom: 0 });
    expect(rsMods(55)).toEqual({ fast: 1.15, splitX: 2, bossStun: 0.5, roulette: 1, doom: 6 });
  });
  it('is endless, starts at wave-15 strength and grows faster late', () => {
    const rs = makeGame(RS_BASE, () => 0.5, {}, { redSands: 1 });
    expect(rs.L.name).toBe('Red Sands'); expect(rs.rs).toBe(1);
    const n = makeGame(RS_BASE, () => 0.5, {});
    expect(n.L).toBe(LEVELS[RS_BASE]); expect(n.rs).toBe(0);
    // run a Red Sands game a little and check the first raider's health against a normal wave-1 raider
    rs.update(0.05); n.update(0.05);
    const h1 = rs.enemies[0].max / n.enemies[0].max;
    // Red Sands keeps its own raider health (RED_SANDS.hp), the map it starts from may differ (Iron Citadel +25% on 18 Dec)
    expect(h1).toBeCloseTo(Math.pow(1.1, 14) * RED_SANDS.hp / LEVELS[RS_BASE].hp!, 5);
  });
  it('makes the roulette dearer from wave 40', () => {
    const g = makeGame(RS_BASE, () => 0.5, {}, { redSands: 1 });
    g.wave = 39; const a = g.rouletteCost(0); g.wave = 40;
    expect(g.rouletteCost(0)).toBe(a + 1);
    const n = makeGame(RS_BASE, () => 0.5, {}); n.wave = 40; expect(n.rouletteCost(0)).toBe(a);
  });
});
