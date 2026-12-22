/* The first Limit Break redesigns (22 Dec 2026): Royal Kitchen Rush, Blue Flame Chain Reaction, Eye of the Storm,
   Solar Ricochet, Piston Cascade, Solar Corona. */
import { afterEach, describe, expect, it } from 'vitest';
import { UNITS, cellCenter, makeGame, pathPos, setLayout } from '../../src/core/game';
import { cell, rng } from './helpers';
afterEach(() => setLayout(1));
const foe = (id: number, d: number, hp = 1e9, x: any = {}) => ({ id, d, hp, max: hp, spd: 60, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...x });
/** a battle with one unit whose ultimate is one hit away */
function ready(id: string, foes: any[]) {
  const g: any = makeGame(0, rng(5)); g.cap = 1e9; g.cells[1] = cell(id, 1); g.cells[1].mana = 99; g.enemies = foes; hold(g); return g;
}
const hold = (g: any) => { g.wave = 1; g.waveT = 0; g.spawnLeft = 0; };
const run = (g: any, s: number, each?: () => void) => { for (let t = 0; t < s; t += 0.025) { hold(g); g.update(0.025); if (each) each(); } };
const d1 = 100;   // on the road next to tile 1

describe('Feast Master: Royal Kitchen Rush', () => {
  it('leaves his tile, strikes one raider at a time and moves on after 6 strikes; allies attack faster', () => {
    const g = ready('chef_x', [foe(1, d1), foe(2, d1 + 40), foe(3, d1 + 80)]); g.cells[2] = cell('rifle', 1);
    run(g, 0.2); const s = g.casts.find((c: any) => c.k === 'rush'); expect(s).toBeTruthy(); expect(g.cells[1].rushT).toBeGreaterThan(0); expect(g.cells[2].hasteT).toBeGreaterThan(5);
    const hits0 = g.cells[1].hits, seen: number[] = []; run(g, 3, () => { if (s.tgt && seen[seen.length - 1] !== s.tgt.id) seen.push(s.tgt.id); expect(s.n).toBeLessThanOrEqual(6); });
    expect(new Set(seen).size).toBeGreaterThan(1); expect(g.cells[1].hits).toBe(hits0);   // no ordinary attacks meanwhile
    run(g, 2); expect(g.casts.some((c: any) => c.k === 'rush')).toBe(false); expect(g.cells[1].rushT > 0).toBe(false);
  });
  it('stays on the only raider there is, and every raider he defeats gives him a little longer (at most 4s)', () => {
    const one = ready('chef_x', [foe(1, d1, 1e12, { spd: 0 })]); run(one, 3); expect(one.casts.find((c: any) => c.k === 'rush').hits).toBeGreaterThan(20);
    const g = ready('chef_x', Array.from({ length: 80 }, (_, i) => foe(i + 1, d1 - 40 + i, 1, { spd: 0 }))); let ext = 0, t = 0;
    run(g, 12, () => { const s = g.casts.find((c: any) => c.k === 'rush'); if (s) { ext = Math.max(ext, s.ext || 0); t += 0.025; } });
    expect(ext).toBeGreaterThan(3.5); expect(ext).toBeLessThanOrEqual(4.21); expect(t).toBeLessThan(8.6);
  });
  it('ends when he is sold', () => { const g = ready('chef_x', [foe(1, d1)]); run(g, 0.3); g.cells[1] = null; run(g, 0.1); expect(g.casts.some((c: any) => c.k === 'rush')).toBe(false); });
});

describe('Blue Flame Sword Master: Blue Flame Chain Reaction', () => {
  it('a marked raider that falls burns the ones around it, and they pass the flames on', () => {
    const g = ready('blaze_x', [foe(1, d1, 1e9, { spd: 0 })]); run(g, 0.1); expect(g.enemies[0].bfT).toBeGreaterThan(0);
    g.cells[1] = null; g.casts = [];   // only the flames are left
    const chain = Array.from({ length: 6 }, (_, i) => foe(10 + i, d1 + 50 * (i + 1), 10, { spd: 0 }));   // each only reaches the next (radius 70)
    g.enemies.push(...chain); g.enemies[0].hp = 0; run(g, 2);
    expect(g.enemies.length).toBe(0);
  });
  it('without a mark nothing spreads, the mark runs out, and a boss takes half', () => {
    const g = ready('blaze_x', [foe(1, d1, 1e9, { spd: 0 }), foe(2, d1 + 5, 1e9, { spd: 0, boss: true }), foe(3, d1 + 5, 1e9, { spd: 0 })]); run(g, 0.1); g.cells[1] = null; g.casts = [];
    for (const e of g.enemies) { e.burnT = 0; e.hp = e.max; } g.bossT = 1e9; g.enemies[0].hp = 0; run(g, 0.3);
    const lost = (id: number) => { const e = g.enemies.find((q: any) => q.id === id); return e.max - e.hp; };
    expect(lost(3)).toBeGreaterThan(0); expect(lost(2)).toBeLessThan(lost(3)); g.enemies = g.enemies.filter((e: any) => !e.boss);
    run(g, 6); expect(g.enemies.find((e: any) => e.id === 3).bfT > 0).toBe(false);
    const n = g.casts.length; g.enemies[0].hp = 0; run(g, 0.05); expect(g.casts.length).toBe(n);
  });
});

describe('Tempest Dragon: Eye of the Storm', () => {
  it('drags raiders to the centre and holds them, slows bosses instead, and lets go at the end', () => {
    const g = ready('stormdrg_x', [foe(1, d1 + 60), foe(2, d1), foe(3, d1 - 50), foe(4, d1 + 20, 1e12, { boss: true })]); g.bossT = 1e9; g.cells[1].hits = 0;
    run(g, 0.05); const s = g.casts.find((c: any) => c.k === 'eyestorm'); expect(s).toBeTruthy(); const [x0, y0] = pathPos(s.pos), boss0 = g.enemies.find((e: any) => e.boss).d;
    run(g, 3); g.bossT = 1e9; for (const e of g.enemies) if (!e.boss) { const [x, y] = pathPos(e.d); expect(Math.hypot(x - x0, y - y0)).toBeLessThan(40); }
    const b = g.enemies.find((e: any) => e.boss); expect(b.d).toBeGreaterThan(boss0); expect(b.slowT).toBeGreaterThan(0);
    g.cells[1] = null; run(g, 6); expect(g.casts.length).toBe(0); expect(g.enemies.filter((e: any) => !e.boss).every((e: any) => e.d > s.pos + 60)).toBe(true);
  });
  it.each([1, 3, 4, 5])('never throws a raider off its road or to another loop (%i players)', np => {
    setLayout(np); const g: any = makeGame(0, rng(3), {}, np > 1 ? { metas: Array.from({ length: np }, (_, p) => ({ name: 'P' + p, lv: {}, pk: {} })) } as any : undefined); g.cap = 1e9;
    for (let k = 0; k < 160; k++) g.update(0.05); expect(g.enemies.length).toBeGreaterThan(3);
    const u = UNITS.find(q => q.id === 'stormdrg_x')!, before = new Map(g.enemies.map((e: any) => [e.id, e.d]));
    g.casts.push({ k: 'eyestorm', t: 1, d: 1, tick: 9, pos: g.enemies[0].d, r: 130, dmg: 1, u, p: 0, m: 0 });
    for (let k = 0; k < 20; k++) g.update(0.05);
    for (const e of g.enemies) if (before.has(e.id)) expect(Math.abs(e.d - (before.get(e.id) as number))).toBeLessThan(260);
  });
});

/** hits per raider while `f` runs: counts how often its health drops */
function lossTimes(g: any, s: number) { const n = new Map<number, number>(); run(g, s, () => { for (const e of g.enemies) { if (e._h != null && e.hp < e._h) n.set(e.id, (n.get(e.id) || 0) + 1); e._h = e.hp; } }); return n; }
const still = (id: number, d: number, x: any = {}) => foe(id, d, 1e12, { spd: 0, ...x });

describe('Dawn Sovereign: Solar Ricochet', () => {
  it('leaps to a raider it has not struck yet, looses small arrows, and stops after its leaps', () => {
    const g = ready('sunarch_x', Array.from({ length: 8 }, (_, i) => still(i + 1, d1 + i * 30))); run(g, 0.05); const s = g.casts.find((c: any) => c.k === 'ricochet'); expect(s).toBeTruthy(); g.cells[1] = null;
    const order: number[] = []; run(g, 1, () => { if (s.last && order[order.length - 1] !== s.last.id) order.push(s.last.id); });
    expect(new Set(order.slice(0, 5)).size).toBe(5); expect(order.length).toBeGreaterThan(7);   // never the same raider while a fresh one is within a leap expect(s.left).toBeGreaterThanOrEqual(0); expect(g.enemies.every((e: any) => e.hp < e.max)).toBe(true);
    run(g, 2); expect(g.casts.some((c: any) => c.k === 'ricochet')).toBe(false);
  });
  it('keeps striking a lone raider, and is spent when nobody is left', () => {
    const g = ready('sunarch_x', [still(1, d1)]); run(g, 0.05); const s = g.casts.find((c: any) => c.k === 'ricochet'); g.cells[1] = null; run(g, 2); expect(s.left).toBe(0);
    const h = ready('sunarch_x', [still(1, d1)]); run(h, 0.05); h.cells[1] = null; h.enemies = []; run(h, 0.3); expect(h.casts.length).toBe(0);
  });
});
describe('Citadel Engine: Piston Cascade', () => {
  it('strikes each raider once with the wave and at most 4 small waves, and stuns', () => {
    const g = ready('colossus_x', Array.from({ length: 20 }, (_, i) => still(i + 1, d1 + i * 4))); run(g, 0.05); const s = g.casts.find((c: any) => c.k === 'cascade'), u = s.u.ult; expect(s).toBeTruthy(); g.cells[1] = null;
    for (const e of g.enemies) { e.hp = e.max; e.brkT = 0; e.burnT = 0; } const h0 = new Map(s.hitN); s.hitN.clear(); s.pos = d1 + 110; s.t = 2; void h0; run(g, 2.2);
    for (const e of g.enemies) { expect(s.hitN.get(-e.id)).toBe(1); expect(s.hitN.get(e.id) || 0).toBeLessThanOrEqual(u.pmax); expect(e.max - e.hp).toBeGreaterThan(s.dmg * 3); }
    expect(g.casts.some((c: any) => c.k === 'cascade')).toBe(false);
  });
});
describe('Dwarf Star Dragon: Solar Corona', () => {
  it('rolls down the road, leaves it burning, and does not reach the rest of the board', () => {
    const g = ready('sundragon_x', [still(1, d1), still(2, d1 - 60), still(3, d1 + 500)]); run(g, 0.05); const s = g.casts.find((c: any) => c.k === 'corona'); expect(s).toBeTruthy(); g.cells[1] = null; const p0 = s.pos;
    const far = g.enemies.find((e: any) => e.id === 3); far.hp = far.max; far.burnT = 0;
    run(g, 2); expect(s.pos).toBeLessThan(p0 - 100); expect(s.fire.length).toBeGreaterThan(3); expect(far.hp).toBe(far.max);
    run(g, 3.4); g.enemies.push(still(9, s.pos + 40)); const late = lossTimes(g, 1); expect(late.get(9) || 0).toBeGreaterThan(0);   // the ring has gone by, the road still burns
    run(g, 5); expect(g.casts.length).toBe(0);
  });
  it('overlapping flames burn a raider once per beat', () => {
    const g = ready('sundragon_x', [still(1, d1)]); run(g, 0.05); const s = g.casts.find((c: any) => c.k === 'corona'); g.cells[1] = null; s.t = 1; s.tick2 = 0.2; s.fire = [{ d: d1, t: 1 }, { d: d1 + 5, t: 1 }, { d: d1 - 5, t: 1 }];
    const e = g.enemies[0]; e.hp = e.max; e.burnT = 0; e.brkT = 0; const m0 = e.max; run(g, 0.225); expect(m0 - e.hp).toBeLessThan(s.dmg * s.u.ult.tm * 1.2); expect(m0 - e.hp).toBeGreaterThan(0);
  });
});
void cellCenter;
