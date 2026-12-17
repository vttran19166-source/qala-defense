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
  it('recruits into a compatible stack when all board tiles are occupied', () => {
    const g = makeGame(0, () => 0.01);
    g.cells.forEach((_, i) => { g.cells[i] = cell('stone', 1); });

    expect(g.unitCount()).toBeLessThan(g.unitMax());
    expect(g.canRecruit()).toBe(true);
    expect(g.recruit()).toBe(0);
    expect(g.recruit()).toBe(0);
    expect(g.cells[0]!.n).toBe(3);
    expect(g.canMerge(0)).toBe(true);
  });
  it('does not enable recruitment for a different unit than any available stack can accept', () => {
    const g = makeGame(0, () => 0, { own: ['sword'] });
    g.cells.forEach((_, i) => { g.cells[i] = cell('stone', 1); });
    const coins = g.coins;

    expect(g.unitCount()).toBeLessThan(g.unitMax());
    expect(g.canRecruit()).toBe(false);
    expect(g.recruit()).toBe(-1);
    expect(g.coins).toBe(coins);
  });
  it('falls back to a placeable lower rarity rather than an unplaceable rolled rarity', () => {
    const g = makeGame(0, () => 0.9, { own: ['stone'] });
    g.cells.forEach((_, i) => { g.cells[i] = cell('stone', 1); });
    const coins = g.coins;

    expect(g.canRecruit()).toBe(true);
    expect(g.recruit()).toBe(0);
    expect(g.cells[0]!.u).toBe(UIDX('stone'));
    expect(g.cells[0]!.n).toBe(2);
    expect(g.coins).toBeLessThan(coins);
  });
  it('roulette places a matching owned rarity into a full tile board stack', () => {
    const blocked = makeGame(0, () => 0, { own: ['xbow'] });
    blocked.cells.forEach((_, i) => { blocked.cells[i] = cell('stone', 1); });
    blocked.gems = 10;
    const blockedGems = blocked.gems;

    expect(blocked.canRoulette(0)).toBe(false);
    expect(blocked.roulette(0)).toBe(-2);
    expect(blocked.gems).toBe(blockedGems);

    const g = makeGame(0, () => 0, { own: ['xbow'] });
    g.cells.forEach((_, i) => { g.cells[i] = cell('xbow', 1); });
    g.gems = 10;
    const cost = g.rouletteCost(0);

    expect(g.unitCount()).toBeLessThan(g.unitMax());
    expect(g.canRoulette(0)).toBe(true);
    expect(g.roulette(0)).toBe(0);
    expect(g.cells[0]!.u).toBe(UIDX('xbow'));
    expect(g.cells[0]!.n).toBe(2);
    expect(g.gems).toBe(10 - cost);
  });
  it('merges three Commons into an owned Rare and consumes the source stack', () => {
    const g = makeGame(0, () => 0, { own: ['sword', 'xbow'] });
    g.cells[0] = cell('sword', 3);

    expect(g.canMerge(0)).toBe(true);
    expect(g.merge(0)).toBe(0);
    expect(g.cells[0]!.u).toBe(UIDX('xbow'));
    expect(g.cells[0]!.n).toBe(1);
    expect(UNITS[g.cells[0]!.u].tier).toBe(2);
  });
  it('trains both upgrades with the starting resources and deducts their costs', () => {
    const g = makeGame(0, () => 0);
    expect(g.coins).toBe(100);
    expect(g.gems).toBe(2);
    expect(g.upCost(0)).toEqual({ coins: 60 });
    expect(g.upCost(1)).toEqual({ gems: 2 });   // gem training: 2, 3, ... gems, at most 30
    expect(g.canUp(0)).toBe(true);
    expect(g.canUp(1)).toBe(true);

    expect(g.upgrade(0)).toBe(true);
    expect(g.upgrade(1)).toBe(true);
    expect(g.up).toEqual([1, 1]);
    expect(g.coins).toBe(40);
    expect(g.gems).toBe(0);
    expect(g.upCost(1)).toEqual({ gems: 3 });
  });
  it('gem training goes up to level 30 (coin training stops at 10)', () => {
    const g = makeGame(0, () => 0);
    g.gems = 10000; g.coins = 1e9;
    let spent = 0;
    while (g.canUp(1)) { spent += g.upCost(1).gems!; g.upgrade(1); }
    while (g.canUp(0)) g.upgrade(0);
    expect(g.up).toEqual([10, 30]);
    expect(spent).toBe(494);   // 2 + 3 + ... + 30, and 30 again for the last level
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
