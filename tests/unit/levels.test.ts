import { describe, expect, it } from 'vitest';
import { MAX_LEVEL, battleXp, levelInfo, rewardFor, xpNeed, xpTotalFor } from '../../src/core/levels';

describe('account levels', () => {
  it('follows the design doc curve: 400 + 100 × n per level', () => {
    expect(xpNeed(1)).toBe(500);
    expect(xpNeed(20)).toBe(2400);
    expect(xpTotalFor(15)).toBe(16100);
    expect(xpTotalFor(20)).toBe(26600);
  });
  it('turns total XP into a level', () => {
    expect(levelInfo(0)).toEqual({ lv: 1, into: 0, need: 500, max: false });
    expect(levelInfo(499).lv).toBe(1);
    expect(levelInfo(500)).toEqual({ lv: 2, into: 0, need: 600, max: false });
    expect(levelInfo(16100).lv).toBe(15);
    expect(levelInfo(1e9)).toEqual({ lv: MAX_LEVEL, into: 0, need: 0, max: true });
  });
  it('gives battle XP for waves, clears and doom maps', () => {
    expect(battleXp({ wave: 35, won: false, firstClear: false, doom: false })).toBe(350);
    expect(battleXp({ wave: 50, won: true, firstClear: true, doom: false })).toBe(900);
    expect(battleXp({ wave: 50, won: true, firstClear: false, doom: true })).toBe(900);
  });
  it('rewards 50 stars every level and 10 orbs every 5 levels', () => {
    expect(rewardFor(7)).toMatchObject({ stars: 50, orbs: 0 });
    expect(rewardFor(15)).toMatchObject({ stars: 50, orbs: 10 });
    expect(rewardFor(15).notes.join()).toMatch(/Red Sands/);
    expect(rewardFor(10).notes.join()).toMatch(/badge/);
  });
});
