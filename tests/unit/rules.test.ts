import { describe, it, expect } from 'vitest';
import { makeGame, UNITS, RECIPES, LEVELS, UIDX, defineUnit, EXT } from '../../src/core/game';
import { rng, idx, cell } from './helpers';

describe('data', () => {
  it('every unit id is unique and every recipe uses real units', () => {
    const ids = UNITS.map(u => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of RECIPES) { expect(ids).toContain(r.m); for (const n of r.need) expect(ids).toContain(n); }
  });
  it('has 8 levels, each with waves and a hp multiplier', () => {
    expect(LEVELS.length).toBe(8);
    for (const L of LEVELS) { expect(L.waves).toBeGreaterThan(0); expect(L.hp).toBeGreaterThan(0); }
  });
});

describe('summoning and merging', () => {
  it('recruiting costs coins, places a unit and raises the next cost', () => {
    const g = makeGame(0, rng(1));
    const before = g.coins, cost = g.cost;
    expect(g.canRecruit()).toBe(true);
    g.recruit();
    expect(g.cells.filter(Boolean).length).toBe(1);
    expect(g.coins).toBe(before - cost);
    expect(g.cost).toBeGreaterThan(cost);
  });
  it('three of a kind can merge into a higher tier', () => {
    const g = makeGame(0, rng(2));
    g.cells[0] = cell('fox', 3);
    expect(g.canMerge(0)).toBe(true);
    g.merge(0);
    const placed = g.cells.filter(Boolean);
    expect(placed.some(c => UNITS[c!.u].tier === 1 || UNITS[c!.u].tier === 2)).toBe(true);
  });
});

describe('Crystal Dragon gem levels', () => {
  it('success chance goes from 95% down to 30%', () => {
    const gl = UNITS[idx('jewel')].gl!;
    expect(gl.rate[0]).toBe(0.95); expect(gl.rate[8]).toBe(0.30); expect(gl.max).toBe(10);
  });
  it('a failed level-up sends him back to level 1', () => {
    const g = makeGame(0, () => 0.999);     // every roll fails
    g.cells[0] = { ...cell('jewel', 1), pw: 4 }; g.gems = 99;
    g.act(0);
    expect(g.cells[0]!.pw).toBe(0);
    expect(g.events.some(e => e.startsWith('glfail'))).toBe(true);
  });
});

describe('extending the game', () => {
  it('defineUnit adds a character, EXT adds its play style', () => {
    const before = UNITS.length;
    defineUnit({ id: 'test_mage', name: 'Test Mage', fam: 'elem', tier: 3, dmg: 100, rate: 1, range: 160, proj: 'ember',
      sp: { n: 'Spark', c: 0.1, k: 'area', r: 50, m: 1.5, d: 'test' },
      ult: { n: 'Test Storm', d: 'test', g: 5, k: 'teststorm' } });
    let calls = 0; EXT.ults.teststorm = () => { calls++; };
    expect(UNITS.length).toBe(before + 1);
    expect(UIDX('test_mage')).toBe(before);
    const g = makeGame(0, rng(3)); g.cells[4] = cell('test_mage', 3);
    for (let k = 0; k < 4000 && !g.over; k++) g.update(0.05);
    expect(calls).toBeGreaterThan(0);
    UNITS.pop(); delete EXT.ults.teststorm;
  });
  it('defineUnit refuses an incomplete character with a clear message', () => {
    expect(() => defineUnit({ id: 'half', name: 'Half', fam: 'elem', tier: 1, dmg: 5, rate: 1, range: 90, melee: 1 })).toThrow(/missing sp/);
  });
});
