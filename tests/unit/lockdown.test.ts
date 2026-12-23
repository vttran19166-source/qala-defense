/* Aegis Orbital Array: Orbital Lockdown. */
import { afterEach, describe, expect, it } from 'vitest';
import { makeGame, setLayout } from '../../src/core/game';
import { LOCK } from '../../src/core/data';
import { cell, rng } from './helpers';
afterEach(() => setLayout(1));
const foe = (id: number, d: number, x: any = {}) => ({ id, d, hp: 1e9, max: 1e9, spd: 40, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...x });
const game = (foes: any[], c: any = {}) => { const g: any = makeGame(0, rng(5)); g.cap = 1e9; g.wave = 1; g.cells[1] = { ...cell('sat_x', 1), lb: 1, cd: 1e9, ...c }; g.enemies = foes; g.gems = 30; g.bossT = 50; return g; };
const run = (g: any, s: number) => { for (let t = 0; t < s - 1e-9; t += 0.02) { g.spawnLeft = 0; g.update(0.02); } };
describe('Orbital Lockdown', () => {
  it('needs a boss in reach and the gems; a refused tap costs nothing', () => {
    expect(game([foe(1, 100)]).canAct(1)).toBe(false); const g = game([foe(1, 100, { boss: true })]); g.gems = 4; expect(g.canAct(1)).toBe(false); expect(g.act(1)).toBe(-1); expect(g.gems).toBe(4); g.gems = 5; expect(g.act(1)).toBe(1); expect(g.gems).toBe(0);
  });
  it('everything stands still for 3s, then goes on exactly where it was', () => {
    const g = game([foe(1, 100, { boss: true, burnT: 3, burnD: 500, burnU: 'blaze' }), foe(2, 200)]); g.fx.push({ k: 'proj', t: 1, d: 1 }); g.buffs.push({ v: 1, t: 5, d: 5 }); g.act(1); const t0 = g.t, wt = g.waveT;
    run(g, 1); expect(g.enemies.map((e: any) => e.d)).toEqual([100, 200]); expect(g.enemies[0].hp).toBe(1e9); expect(g.enemies[0].burnT).toBe(3); expect(g.fx.find((f: any) => f.k === 'proj').t).toBe(1); expect(g.buffs[0].t).toBe(5); expect([g.t, g.waveT]).toEqual([t0, wt]); expect(g.cells[1].actCd).toBe(60);
    run(g, 1.96); expect(g.enemies[1].d).toBe(200); run(g, 0.5); expect(g.lock).toBeNull(); expect(g.enemies[1].d).toBeGreaterThan(205);
  });
  it('strikes once: 10% of full health less resistance, whatever its health and boosts', () => {
    const lost = (x: any, boost = false) => { const g = game([foe(1, 100, { boss: true, ...x })]); if (boost) { g.buffs.push({ v: 5, t: 9, d: 9 }); g.enemies[0].markT = 9; g.enemies[0].markV = 1; } const h = g.enemies[0].hp; g.act(1); run(g, LOCK.t - 0.1); return h - g.enemies[0].hp; };
    const a = lost({}); expect(a).toBeGreaterThan(0.08e9); expect(a).toBeLessThanOrEqual(0.1e9); expect(lost({ hp: 5e8 })).toBeCloseTo(a, -2); expect(lost({}, true)).toBeCloseTo(a, -2); expect(lost({ sh: 's', shN: 9, shM: 9 })).toBe(0); expect(lost({ sh: 'p', shN: 9, shM: 9 })).toBeGreaterThan(0);
  });
  it('5 gems, then 7, 9..., shared by all Arrays, one at a time', () => { const g = game([foe(1, 100, { boss: true, spd: 0 })]); g.cells[2] = { ...cell('sat_x', 1), lb: 1, cd: 1e9 }; g.act(1); expect(g.canAct(2)).toBe(false); run(g, 3.1); expect(g.lockCost(0)).toBe(7); expect(g.act(2)).toBe(2); expect(g.gems).toBe(18); expect(g.lockCost(0)).toBe(9); });
  it('a battle saved in the middle goes on without a second strike', () => { const g = game([foe(1, 100, { boss: true, spd: 0 })]); g.act(1); run(g, 2.5); const hp = g.enemies[0].hp; g.lock = JSON.parse(JSON.stringify(g.lock)); run(g, 0.7); expect(g.lock).toBeNull(); expect(g.enemies[0].hp).toBe(hp); });
});
