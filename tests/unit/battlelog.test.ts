import { afterEach, describe, expect, it } from 'vitest';
import { UIDX, makeGame, setLayout } from '../../src/core/game';
import { LOG_BYTES, LOG_MAX, cleanRecord, makeRecord, mergeLogs, packDmg, ranking, recordText } from '../../src/core/battlelog';
import { cell, rng } from './helpers';
afterEach(() => setLayout(1));
const foe = (id: number, hp: number) => ({ id, d: 100, hp, max: hp, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 });
function solo() { const g: any = makeGame(0, rng(2)); g.cells[1] = cell('blaze', 1); g.cells[2] = cell('rifle', 2); for (let k = 0; k < 1500; k++) g.update(0.05); return g; }

describe('battle log', () => {
  it('counts the damage really dealt (burn included), never more than the raiders had', () => {
    const g: any = makeGame(0, rng(2)); g.cells[1] = cell('blaze', 1); g.enemies = [foe(1, 500), foe(2, 50000)]; let lost = 0;
    for (let k = 0; k < 400; k++) { g.wave = 1; g.waveT = 0; g.spawnLeft = 0; const b = new Map(g.enemies.map((e: any) => [e, e.hp])); g.update(0.05); for (const [e, hp] of b as any) lost += hp - Math.max(0, e.hp); }
    const [d, k] = g.dlog[0].blaze; expect(d).toBeCloseTo(lost, 0); expect(k).toBe(2);
  });
  it('makes a record the server accepts, small enough, and readable as text', () => {
    const g = solo(); g.over = true; g.reason = 'Too many enemies on the road'; const r = makeRecord(g, 1766400000000);
    expect(cleanRecord(JSON.parse(JSON.stringify(r)))).toEqual(r); expect(JSON.stringify(r).length).toBeLessThan(LOG_BYTES);
    expect(r.mode).toBe('solo'); expect(r.road).toHaveLength(g.wave); expect(Math.max(...r.road)).toBeGreaterThan(0); expect(r.field.map(f => f[1])).toEqual(['blaze', 'rifle']);
    const top = ranking(r, 0); expect(top[0].dmg).toBeGreaterThanOrEqual(top[top.length - 1].dmg); expect(top.reduce((t, x) => t + x.share, 0)).toBeCloseTo(1);
    const t = recordText(r); expect(t).toContain('Flame Sword Master'); expect(t).toContain('Too many enemies on the road'); expect(recordText({ ...r, siege: [37, 38] })).toContain('siege waves reached: 37, 38');
  });
  it('team: every player his own damage; a guest uses the host\'s count', () => {
    setLayout(3); const g: any = makeGame(0, rng(4), {}, { metas: [0, 1, 2].map(p => ({ name: 'P' + p, lv: {}, pk: {} })) } as any);
    g.cells[1] = cell('blaze', 1); g.cells[19] = cell('sunarch', 1); g.cells[37] = cell('rifle', 1); for (let k = 0; k < 600; k++) g.update(0.05);
    const d = packDmg(g); expect(d).toHaveLength(3); expect(Object.keys(d[0])).toEqual(['blaze']); expect(Object.keys(d[1])).toEqual(['sunarch']); expect(Object.keys(d[2])).toEqual(['rifle']);
    g.setMe(1); g.mirror = true; expect(makeRecord(g, 1766400000000).est).toBe(1);
    g.dlogHost = [{}, { sunarch: [5, 1] }, {}]; const r = makeRecord(g, 1766400000000); expect(r.est).toBeUndefined(); expect(r.dmg[1].sunarch).toEqual([5, 1]); expect(r.me).toBe(1); expect(cleanRecord(r)).toEqual(r);
  });
  it('the Tri-Crown Dragon keeps the damage of all its heads', () => {
    const g: any = makeGame(0, rng(4)); g.cells[1] = { ...cell('blaze', 1), u: UIDX('tridragon') }; g.enemies = [foe(1, 1e9), foe(2, 1e9), foe(3, 1e9)];
    for (let k = 0; k < 60; k++) { g.wave = 1; g.waveT = 0; g.spawnLeft = 0; g.update(0.05); } expect(Object.keys(g.dlog[0])).toEqual(['tridragon']);
  });
  it('refuses anything else, and strips unknown fields', () => {
    const r: any = makeRecord(solo(), 1766400000000);
    for (const bad of [null, {}, { ...r, id: '../x' }, { ...r, name: 'x'.repeat(99) }, { ...r, dmg: [{ '<b>': [1, 1] }] }, { ...r, dmg: [{ blaze: ['1', 1] }] }, { ...r, road: Array(500).fill(1) }, { ...r, mode: 'admin' }]) expect(cleanRecord(bad)).toBeNull();
    expect(cleanRecord({ ...r, evil: 1 })).toEqual(r);
  });
  it('keeps the newest battles once each', () => {
    const r = makeRecord(solo(), 1766400000000), many = Array.from({ length: 130 }, (_, k) => ({ ...r, id: 'aaaaaa-' + String(k).padStart(3, '0'), at: k }));
    const m = mergeLogs(many.slice(0, 80), many.slice(40)); expect(m).toHaveLength(LOG_MAX); expect(m[0].at).toBe(129); expect(new Set(m.map(x => x.id)).size).toBe(LOG_MAX);
  });
});
