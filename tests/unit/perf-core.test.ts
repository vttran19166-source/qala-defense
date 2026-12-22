/* The faster searches must answer exactly what the plain ones did (22 Dec 2026 performance work). */
import { afterEach, describe, expect, it } from 'vitest';
import { NCELLS, UIDX, cellCenter, makeGame, pathPos, setLayout } from '../../src/core/game';
import { createTargeting } from '../../src/core/systems/Targeting';
import { visibleBox } from '../../src/render/hd/TextureAtlas';
import { cell, rng } from './helpers';
afterEach(() => setLayout(1));

describe('targeting', () => {
  it.each([1, 3, 4, 6])('near: the same raiders in the same order as a plain search, also after they move (%i players)', np => {
    setLayout(np); const r = rng(3), g: any = { enemies: Array.from({ length: 150 }, (_, k) => ({ id: k, d: (np === 3 || np === 4 ? (k % np) * 1e6 + 5e5 : 0) + r() * 3000, hp: r() < 0.1 ? 0 : 5 })) }, T = createTargeting({ g } as any);
    for (let q = 0; q < 60; q++) {
      const [x, y] = cellCenter(Math.floor(r() * NCELLS())), R = 40 + r() * 220;
      expect(T.near(x, y, R)).toEqual(g.enemies.filter((e: any) => { const [a, b] = pathPos(e.d); return e.hp > 0 && (a - x) ** 2 + (b - y) ** 2 <= R * R; }));
      for (const e of g.enemies) if (r() < 0.5) e.d += r() * 90 - 30;
    }
  });
  it('neigh: right after the board changes size', () => {
    const T = createTargeting({ g: { enemies: [] } } as any); expect(T.neigh(17)).toEqual([16, 11]); setLayout(2); expect(T.neigh(17)).toEqual([16, 11]); expect(T.neigh(18)).toEqual([19, 24]);
    for (let i = 0; i < NCELLS(); i++) for (const j of T.neigh(i)) { const [x, y] = cellCenter(i), [a, b] = cellCenter(j); expect(Math.abs(x - a) + Math.abs(y - b)).toBeLessThan(67); }
  });
});
describe('team auras are only worked out again when something changed', () => {
  it('placing, removing, swapping, lending and transforming a defender all count', () => {
    const g: any = makeGame(0, rng(1)), go = () => { g.update(0.01); return g.aura; };
    expect(go().all).toBe(0); g.cells[0] = cell('sundragon', 1); const a = go(); expect(a.all).toBeCloseTo(0.1); expect(go()).toBe(a);   // nothing changed: the same result
    g.cells[0].away = 5; expect(go().all).toBe(0); g.cells[0].away = 0; expect(go().all).toBeCloseTo(0.1);
    g.cells[0].u = UIDX('sundragon_x'); expect(go().all).toBeCloseTo(0.18); g.cells[1] = cell('blaze', 1); go(); expect(g.cells[0].rally).toBeCloseTo(0.2);
    [g.cells[1], g.cells[9]] = [null, g.cells[1]]; go(); expect(g.cells[0].rally).toBe(0); g.cells[2] = { ...cell('wanderer', 1), tf: 1 }; expect(go().all).toBeCloseTo(0.23); g.cells[0] = null; g.cells[2] = null; expect(go().all).toBe(0);
  });
});
describe('picture trimming', () => {
  it('finds exactly the part that is not see-through', () => {
    const w = 20, h = 12, d = new Uint8ClampedArray(w * h * 4), dot = (x: number, y: number) => { d[(y * w + x) * 4 + 3] = 1; };
    expect(visibleBox(d, w, h)).toBeNull(); dot(5, 3); expect(visibleBox(d, w, h)).toEqual({ x: 5, y: 3, w: 1, h: 1 }); dot(2, 9); dot(17, 6); expect(visibleBox(d, w, h)).toEqual({ x: 2, y: 3, w: 16, h: 7 }); dot(0, 0); dot(19, 11); expect(visibleBox(d, w, h)).toEqual({ x: 0, y: 0, w: 20, h: 12 });
  });
});
