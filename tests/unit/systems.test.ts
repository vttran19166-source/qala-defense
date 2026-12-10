import { describe, it, expect } from 'vitest';
import { makeGame, UNITS, RECIPES, CFG } from '../../src/core/game';
import { rng, idx, cell } from './helpers';

describe('Summoning', () => {
  it('rarity odds add up to 100% at every luck level', () => {
    const g = makeGame(0, rng(1));
    for (let l = 0; l < CFG.luckOdds.length; l++) { g.luck = l; expect(g.odds().reduce((a: number, b: number) => a + b, 0)).toBeCloseTo(1, 6); }
  });
  it('recruits go onto a matching stack before a new tile', () => {
    const g = makeGame(0, () => 0.01);   // always the first Common
    g.coins = 1000; g.recruit(); g.recruit();
    const placed = g.cells.filter(Boolean);
    expect(placed.length).toBe(1); expect(placed[0]!.n).toBe(2);
  });
});

describe('Merging', () => {
  it('crafts a Mythic when the recipe parts are on the board', () => {
    const r = RECIPES.find(r => r.easy)!;
    const g = makeGame(0, rng(2));
    r.need.forEach((id, i) => { g.cells[i] = cell(id, 1); });
    expect(g.canCraft(r)).toBe(true);
    g.craft(r);
    expect(g.cells.some(c => c && UNITS[c.u].id === r.m)).toBe(true);
    expect(r.need.every(id => !g.cells.some(c => c && UNITS[c.u].id === id))).toBe(true);
  });
  it('selling frees the tile and pays coins', () => {
    const g = makeGame(0, rng(3)); g.cells[0] = cell('fox', 2); const before = g.coins;
    g.sell(0);
    expect(g.coins).toBeGreaterThan(before);
  });
});

describe('Stats', () => {
  it('higher unit level means more damage', () => {
    const low = makeGame(0, rng(4)), high = makeGame(0, rng(4), { lv: { xbow: 8 } });
    low.cells[0] = cell('xbow', 3); high.cells[0] = cell('xbow', 3);
    const u = UNITS[idx('xbow')];
    expect(high.cellMult(high.cells[0]!, u)).toBeGreaterThan(low.cellMult(low.cells[0]!, u));
  });
});

describe('Waves and Combat', () => {
  it('waves start, raiders walk the road and get hit', () => {
    const g = makeGame(0, rng(5)); g.cells[0] = cell('xbow', 3);
    for (let k = 0; k < 400; k++) g.update(1 / 40);
    expect(g.wave).toBeGreaterThanOrEqual(1);
    expect(g.enemies.length + g.kills).toBeGreaterThan(0);
    expect(g.enemies.some(e => e.d > 0) || g.kills > 0).toBe(true);
    expect(g.kills).toBeGreaterThan(0);
  });
  it('the same seed gives the same battle', () => {
    const run = () => { const g = makeGame(1, rng(9)); g.cells[2] = cell('rifle', 3); for (let k = 0; k < 2000; k++) g.update(1 / 40); return [g.wave, g.kills, Math.round(g.coins)].join(':'); };
    expect(run()).toBe(run());
  });
});
