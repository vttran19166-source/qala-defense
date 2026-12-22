import { describe, it, expect } from 'vitest';
import { makeGame, UNITS } from '../../src/core/game';
import { rng, idx, cell } from './helpers';

const run = (g: any, s: number) => { for (let t = 0; t < s; t += 0.025) g.update(0.025); };

describe('Mythic batch (Dec 2026)', () => {
  it('Grand Chef earns gems from his kills', () => {
    const g = makeGame(1, rng(4)); g.cells[1] = cell('chef', 1); g.cells[0] = cell('rifle', 3);
    const gems0 = g.gems; let tips = 0; for (let t = 0; t < 400; t += 0.025) { g.update(0.025); tips += g.events.filter(e => e === 'tip').length; g.events.length = 0; }
    expect(g.cells[1]!.kc).toBeGreaterThan(10);
    expect(tips).toBeGreaterThan(0);
    expect(g.gems).toBeGreaterThan(gems0);
  });
  it('Caravan Trader: 5% of held coins at the end of every wave, 20 coins every 20 s, no ultimate', () => {
    const u = UNITS[idx('caravan')];
    expect(u.ult).toBeUndefined(); expect(u.coin).toEqual([0.65, 2]); expect(u.drip).toEqual([20, 20]); expect(u.pas!.k).toBe('dividend');
    // Dividends Profits: hold 1,000 coins when a wave ends -> +50
    const g = makeGame(0, rng(5)); g.cells[8] = cell('caravan', 1); run(g, 1);
    const w0 = g.wave; g.coins = 1000; while (g.wave === w0) g.update(0.05);
    expect(g.coins).toBeGreaterThanOrEqual(1050);
    // the drop: 20 coins every 20 seconds
    const h = makeGame(0, rng(6)); h.cells[8] = cell('caravan', 1); h.cells[8]!.dripT = 19.9; const c0 = h.coins; h.update(0.2);
    expect(h.coins - c0).toBeGreaterThanOrEqual(20);
  });
  it('Rain Cloud speeds up only the 4 touching tiles', () => {
    const g = makeGame(0, rng(6)); g.cells[7] = cell('spirit', 1); g.cells[8] = cell('xbow', 1); g.cells[1] = cell('xbow', 1); g.cells[9] = cell('xbow', 1);
    run(g, 2);
    expect(g.cells[8]!.ward).toBe(0.1); expect(g.cells[1]!.ward).toBe(0.1); expect(g.cells[9]!.ward).toBe(0);
  });
  it('Orbital Tower boosts Tech neighbours only', () => {
    const g = makeGame(0, rng(7)); g.cells[7] = cell('sat', 1); g.cells[8] = cell('pc', 1); g.cells[6] = cell('xbow', 1);
    run(g, 2);
    expect(UNITS[g.cells[8]!.u].fam).toBe('tech');
    expect(g.cells[8]!.techB).toBe(0.25); expect(g.cells[6]!.techB || 0).toBe(0);
  });
  it('Sun Archer tap: itself and neighbours attack 50% faster for 8s', () => {
    const g = makeGame(0, rng(8)); g.cells[7] = cell('sunarch', 1); g.cells[8] = cell('xbow', 1); g.cells[10] = cell('xbow', 1);
    const u = UNITS[idx('xbow')], before = g.cellRate(g.cells[8]!, u);
    expect(g.canAct(7)).toBe(true); g.act(7);
    expect(g.cellRate(g.cells[8]!, u)).toBeCloseTo(before * 1.5, 5);
    expect(g.cells[10]!.hasteT || 0).toBe(0);
    run(g, 9); expect(g.cellRate(g.cells[8]!, u)).toBeCloseTo(before, 5);
  });
  it('Ink Brute gets faster while it keeps attacking, up to +40%', () => {
    const g = makeGame(0, rng(9)); g.cells[1] = cell('ink2', 1); g.cells[0] = cell('rifle', 1); g.wave = 8;   // raiders that take 10 hits
    let top = 0, calmed = false;
    for (let t = 0; t < 120; t += 0.025) { g.update(0.025); const fz = g.cells[1]!.fz || 0; if (fz > top) top = fz; if (top > 0 && fz === 0) calmed = true; }
    expect(top).toBe(10);            // reaches the +40% cap
    expect(calmed).toBe(true);       // and calms down between waves
  });
  it('Inkling reabsorb: +35% damage for the Titan per Inkling (multiplied, stacking, less after the 5th), Inkling gone', () => {
    const g = makeGame(0, rng(10)); g.cells[1] = cell('ink3', 1); g.cells[2] = cell('inkling', 1);
    const T = g.cells[1]!, u = UNITS[idx('ink3')], m0 = g.cellMult(T, u);
    expect(g.canAct(2)).toBe(true); g.act(2);
    expect(g.cells[2]).toBeNull(); expect(T.absorbed).toBe(1); expect(T.absorb).toBeUndefined();   // no flat bonus any more
    expect(g.cellMult(T, u) / m0).toBeCloseTo(1.35);
    for (const [n, x] of [[2, 1.7], [3, 2.05], [4, 2.4], [5, 2.75], [6, 2.995], [10, 3.43]]) { T.absorbed = n; expect(g.cellMult(T, u) / m0).toBeCloseTo(x); }
    // the Ink Kraken keeps the count through its Limit Break, and gets the same multiplier
    T.absorbed = 3; T.u = idx('ink3_x'); expect(g.cellMult(T, UNITS[idx('ink3_x')]) / g.cellMult({ ...T, absorbed: 0 }, UNITS[idx('ink3_x')])).toBeCloseTo(2.05);
    // other units never get it, even with the field set
    const F = cell('blaze', 1); F.absorbed = 3; g.cells[4] = F; expect(g.cellMult(F, UNITS[idx('blaze')]) / g.cellMult({ ...F, absorbed: 0 }, UNITS[idx('blaze')])).toBeCloseTo(1);
    const solo = makeGame(0, rng(10)); solo.cells[3] = cell('inkling', 1);
    expect(solo.canAct(3)).toBe(false);   // no Titan, nothing to flow back into
  });
  it('Mountain Breaker: Landslide 3x, long shockwave reach, +100% vs bosses', () => { const u = UNITS[idx('breaker')]; expect(u.ult!.m).toBe(3); expect(u.range).toBe(210); /* 233 in the data, x0.9 for close fighters */ expect(u.boss).toBe(1); });
  it('Elephant Clock counts the coins it earns (attack coins + per-kill bonus)', () => {
    const g = makeGame(0, rng(7)); g.cells[8] = cell('clock', 1);
    run(g, 60);
    expect(g.kills).toBeGreaterThan(20);
    expect(g.cells[8]!.earned).toBeGreaterThan(g.kills + 20);   // +1 per kill, plus about 1.5 coins per attack
  });
  it('Sun Dragon passive is not called a blessing', () => { expect(JSON.stringify(UNITS[idx('sundragon')].pas)).not.toMatch(/bless/i); });
  it('Sand Wanderer marks raiders for 3s and counts takedowns from any defender, transforming at 100', () => {
    const g = makeGame(0, rng(11));
    g.cells[0] = cell('wanderer', 1);
    g.cells[1] = cell('rifle', 3);   // Heavy Rifleman finishes marked raiders
    run(g, 90);
    expect(g.cells[0]!.st).toBeGreaterThan(20);
    expect(UNITS[idx('wanderer')].stack!.n).toBe(100);
  });
});
