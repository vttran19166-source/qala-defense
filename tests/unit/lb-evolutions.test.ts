/* Limit Break redesigns: Abyssal Evolution (Ink Kraken) and Prismatic Bloom (Prism Crystal Dragon). */
import { afterEach, describe, expect, it } from 'vitest';
import { cellCenter, makeGame, pathPos, setLayout } from '../../src/core/game';
import { FULL, krakenLook, krakenPose } from '../../src/render/kraken.js';
import { cell, rng } from './helpers';
afterEach(() => setLayout(1));
const foe = (id: number, d: number, x: any = {}) => ({ id, d, hp: 1e10, max: 1e10, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...x });
const game = (id: string, foes: any[], c: any = {}, seed = 5) => { const g: any = makeGame(0, rng(seed)); g.cap = 1e9; g.cells[1] = { ...cell(id, 1), lb: 1, ...c }; g.enemies = foes; g.spChance = () => 0; return g; };
const run = (g: any, s: number) => { for (let t = 0; t < s - 1e-9; t += 0.025) { g.wave = 1; g.waveT = 0; g.spawnLeft = 0; g.bossT = 1e9; g.update(0.025); } };
const fall = (g: any, n: number, d = 100, x: any = {}) => { for (let k = 0; k < n; k++) g.enemies.push(foe(7000 + k, d, { hp: 0, max: 1, ...x })); run(g, 0.05); };
const far = () => { const [cx, cy] = cellCenter(1); for (let d = 0; d < 3000; d += 10) { const [x, y] = pathPos(d); if (Math.hypot(x - cx, y - cy) > 260) return d; } return -1; };

describe('Ink Kraken: Abyssal Evolution', () => {
  it('has no tentacles until his first ultimate, then 2', () => { const g = game('ink3_x', [foe(1, 100)]), c = g.cells[1]; run(g, 1); expect(c.tn || 0).toBe(0); c.mana = 99.9; c.cd = 0; run(g, 0.05); expect(c.tn).toBe(2); });
  it('every 5 raiders that fall in the pool grow one, 8 at most; far ones and bosses do not count', () => {
    const g = game('ink3_x', [foe(1, 100)], { tn: 2 }), c = g.cells[1]; fall(g, 4); expect(c.tn).toBe(2); expect(c.mana).toBeCloseTo(80); fall(g, 5, far()); fall(g, 5, 100, { boss: true }); expect(c.tn).toBe(2); fall(g, 1); expect(c.tn).toBe(3);
    for (let k = 0; k < 9; k++) fall(g, 5); expect(c.tn).toBe(8);
  });
  it('with 8: Convergence hits the whole pool, at most once per 8s', () => {
    const g = game('ink3_x', [foe(1, 100), foe(2, 160), foe(3, far())], { tn: 8 }), c = g.cells[1]; fall(g, 5); expect(c.tz).toBe(1); fall(g, 5); fall(g, 5); expect(c.tz).toBe(1); expect(c.tn).toBe(8); expect(g.enemies.find((e: any) => e.id === 3).hp).toBe(1e10); run(g, 8); expect(c.tz).toBe(2);
  });
  it('one tentacle per raider: a lone raider takes no more from 8 than from 2, a crowd does', () => {
    const lost = (tn: number, n: number) => { const g = game('ink3_x', Array.from({ length: n }, (_, k) => foe(k + 1, 60 + k * 14)), { tn, cd: 1e9 }); run(g, 5); return g.enemies.reduce((a: number, e: any) => a + e.max - e.hp, 0); };
    expect(lost(8, 1)).toBeCloseTo(lost(2, 1), -1); expect(lost(8, 10) / lost(2, 10)).toBeCloseTo(4, 1);
  });
  it('the tentacles do not slow', () => { const g = game('ink3_x', [foe(1, 100)], { tn: 8, cd: 1e9 }); run(g, 3); expect(g.enemies[0].hp).toBeLessThan(1e10); expect(g.enemies[0].slowT).toBeLessThanOrEqual(0); });
  it('his picture follows the number: a cut-out look below 8, his whole picture with 8', () => {
    const c: any = {}; expect(krakenLook(c, 'ink3_x', 1)).toMatchObject({ n: 0, g: 1 }); c.tn = 2; expect(krakenLook(c, 'ink3_x', 2)).toMatchObject({ n: 2, from: 0 }); expect(krakenLook(c, 'ink3_x', 2)!.g).toBeLessThan(1); expect(krakenLook(c, 'ink3_x', 3)).toMatchObject({ n: 2, g: 1 });
    c.tn = FULL; krakenLook(c, 'ink3_x', 4); expect(krakenLook(c, 'ink3_x', 6)).toBeNull(); expect(krakenLook({}, 'jewel_x', 1)).toBeNull(); for (let p = 0; p <= 10; p++) expect(krakenPose(p)).toBeLessThanOrEqual(10);
  });
});

describe('Prism Crystal Dragon: Prismatic Bloom', () => {
  const start = (foes: any[] = [foe(1, 100)]) => { const g = game('jewel_x', foes, { mana: 99.9, cd: 0 }); run(g, 0.025); g.cells[1].cd = 1e9; const s = g.casts.find((q: any) => q.k === 'bloom'); return { g, s }; };
  it('five crystals, and the gauge waits until they have burst', () => { const { g, s } = start(); expect(s.list.length).toBe(5); g.cells[1].cd = 0; run(g, 2); expect(g.cells[1].mana).toBe(0); expect(g.casts.filter((q: any) => q.k === 'bloom').length).toBe(1); });
  it('a raider fills the closest crystal by a quarter; a full one passes it on; a boss or a far raider fills nothing', () => {
    const { g, s } = start(), p = s.list[2]; fall(g, 1, p.d); expect(s.list.map((q: any) => q.ch)).toEqual([0, 0, 0.25, 0, 0]); fall(g, 2, p.d, { boss: true }); fall(g, 3, far() + 400); expect(p.ch).toBe(0.25);
    fall(g, 5, p.d); expect(p.ch).toBe(1); expect(s.list.reduce((a: number, q: any) => a + q.ch, 0)).toBe(1.5);
  });
  it('bursts by itself after 5s, one after another, the empty ones too', () => { const { g, s } = start(); run(g, 4.8); expect(s.pop).toBe(0); run(g, 0.3); expect(s.pop).toBe(1); expect(s.sp).toBe(0); run(g, 1); expect(s.pop).toBe(5); run(g, 1); expect(g.casts).not.toContain(s); });
  it('Perfect Spectrum: 4 at three quarters burst together, harder', () => {
    const hurt = (fill: number[]) => { const { g, s } = start(); g.enemies.push(foe(50, s.list[2].d)); s.list.forEach((p: any, k: number) => { p.ch = fill[k]; }); run(g, 5.1); const now = s.pop; run(g, 4); return [s.sp, now, 1e10 - g.enemies.find((e: any) => e.id === 50).hp]; };
    const a = hurt([0.75, 0.75, 0.75, 0.75, 0]), b = hurt([1, 1, 1, 0.5, 0.5]); expect(a.slice(0, 2)).toEqual([1, 5]); expect(b.slice(0, 2)).toEqual([0, 1]); expect(a[2]).toBeGreaterThan(b[2]);
  });
  it('Perfect Spectrum stands still for 3s once a wave; the next one in that wave bursts while the battle goes on', () => {
    const { g, s } = start([foe(1, 100, { spd: 40 })]); g.wave = 1; s.list.forEach((p: any) => { p.ch = 1; }); s.due = 0; run(g, 0.05); expect(g.lock.pts.length).toBe(5); const d = g.enemies[0].d, near = foe(50, s.list[2].d); g.enemies.push(near); run(g, 1.8); expect(near.hp).toBe(1e10); run(g, 1); expect(near.hp).toBeLessThan(1e10); expect(g.enemies[0].d).toBe(d); run(g, 0.5); expect(g.lock).toBeNull();
    g.cells[1].mana = 99.9; g.cells[1].cd = 0; run(g, 0.025); const s2 = g.casts.find((q: any) => q.k === 'bloom'); s2.list.forEach((p: any) => { p.ch = 1; }); s2.due = 0; const hp = near.hp; run(g, 0.05); expect(g.lock).toBeNull(); expect(s2.pop).toBe(5); expect(near.hp).toBeLessThan(hp);
  });
});
