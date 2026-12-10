import { describe, expect, it } from 'vitest';
import { makeGame, UIDX, RECIPES, UNITS } from '../../src/core/game';
const cell = (id: string, n = 1) => ({ u: UIDX(id), n, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });

describe('Mythics take a whole tile', () => {
  it('two of the same Mythic stand on two tiles, never stacked', () => {
    const g = makeGame(0, () => 0.5, {}, { allOwned: true } as any);
    const r = RECIPES.find(r => r.m === 'falcon')!;
    for (let k = 0; k < 2; k++) r.need.forEach((id, j) => { g.cells[k * 3 + j] = cell(id); });
    g.coins = 1e6;
    const a = g.craft(r), b = g.craft(r);
    expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeGreaterThanOrEqual(0); expect(a).not.toBe(b);
    const myths = g.cells.filter(c => c && UNITS[c.u].tier >= 5);
    expect(myths.every(c => c!.n === 1)).toBe(true);
  });
  it('crafting is refused when the Mythic would have no tile', () => {
    const g = makeGame(0, () => 0.5, {}, { allOwned: true } as any);
    const r = RECIPES.find(r => r.m === 'falcon')!;
    g.cells = g.cells.map((_, j) => cell(r.need[j % 3], 2));
    expect(g.canCraft(r)).toBe(false);
  });
});
