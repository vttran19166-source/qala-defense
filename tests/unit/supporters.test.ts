/* The four Supporters of 23 Dec 2026: Sword Captain, Swordsmith, Rope Archer, Beacon Tower. */
import { describe, expect, it } from 'vitest';
import { LB_UNIT, RECIPES, SOON_RECIPES, UIDX, UNITS, cellCenter, inkBonus, makeGame, pathPos, LOOP, weaponOf } from '../../src/core/game';
import { MYTHIC_ORB_COST } from '../../src/core/progression';
import { cell, rng } from './helpers';

const U = (id: string) => UNITS[UIDX(id)], NEW = ['captain', 'smith', 'rope', 'beacon'];
const foe = (id: number, d: number, x: any = {}) => ({ id, d, hp: 1e9, max: 1e9, spd: 0, boss: false, kind: 0, cls: 'f', v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...x });
/** road place closest to a tile */
const nearRoad = (i: number) => { const [x, y] = cellCenter(i); let d = 0, b = 1e9; for (let k = 0; k < LOOP; k += 2) { const [a, c] = pathPos(k), q = (a - x) ** 2 + (c - y) ** 2; if (q < b) { b = q; d = k; } } return d; };
function battle(put: Record<number, any>, foes: any[] = [], r: () => number = rng(3)) { const g: any = makeGame(0, r); for (const k of Object.keys(put)) g.cells[+k] = put[+k]; g.wave = 1; g.spawnLeft = 0; g.enemies = foes; g.update(0.0001); return g; }
const run = (g: any, s: number, foes: any[]) => { for (let k = 0; k < s * 40; k++) { g.waveT = 0; g.enemies = foes; g.update(0.025); } };

describe('not out yet', () => {
  it('no player can forge, buy or win them, and their recipes are ready and new', () => {
    const all = RECIPES.concat(SOON_RECIPES).map(r => r.need.slice().sort().join()); expect(new Set(all).size).toBe(all.length);
    for (const id of NEW) { expect(U(id).soon).toBe(1); expect(RECIPES.some(r => r.m === id)).toBe(false); expect(MYTHIC_ORB_COST[id]).toBeUndefined();
      expect(new Set(SOON_RECIPES.find(r => r.m === id)!.need.map(n => U(n).fam)).size).toBe(3); }
  });
});
describe('weapon tags', () => {
  it('reach Mythics and their Limit Breaks, but not the Grand Chef', () => {
    for (const id of ['sword', 'lance', 'keeper', 'keeper_x', 'blaze_x', 'wanderer_x']) expect(weaponOf(U(id)), id).toBe('sword');
    expect(weaponOf(U('chef'))).toBe(''); expect(weaponOf(U('sunarch_x'))).toBe('archer'); expect(Object.keys(LB_UNIT).length).toBeGreaterThan(0);
  });
});
describe('Sword Captain', () => {
  it('Drill reaches sword neighbours only, never himself or another Captain', () => {
    const g = battle({ 7: cell('captain', 1), 8: cell('keeper', 1), 6: cell('sunarch', 1), 1: cell('captain', 1), 11: cell('keeper', 1) });
    expect([7, 8, 6, 1, 11].map(i => g.cells[i].drill)).toEqual([0, 0.35, 0, 0, 0]);
  });
  it('Battle Formation doubles the blows of every sword ally for 8 seconds, one at a time', () => {
    const at = 1, d = nearRoad(at), dealt = (form: boolean) => { const f = [foe(1, d)], g = battle({ [at]: cell('twin', 1), 14: cell('captain', 1), 16: cell('captain', 1) }, f, () => 0.99); if (form) { expect(g.act(14)).toBe(14); expect(g.canAct(16)).toBe(false); } run(g, 6, f); return g.dlog[0].twin[0]; };
    const a = dealt(false), b = dealt(true); expect(b / a).toBeGreaterThan(1.6); expect(b / a).toBeLessThanOrEqual(2.001);   // under 2: the second strike has no crit
    const g = battle({ 14: cell('captain', 1) }, [foe(1, 0)]); g.act(14); run(g, 9, [foe(1, 0)]); expect(g.formT > 0).toBe(false); expect(g.canAct(14)).toBe(false);
  });
  it('the second strike does not count for the Crown Trial', () => {
    const d = nearRoad(1), hits = (form: boolean) => { const f = [foe(1, d, { boss: true })], g = battle({ 1: { ...cell('wanderer', 1), st: 100 }, 14: cell('captain', 1) }, f, () => 0.99); if (form) g.act(14); g.bossT = 99; run(g, 3, f); return g.cells[1].cr; };
    expect(hits(true)).toBe(hits(false));
  });
});
describe('Swordsmith', () => {
  it('the team ignores 20% of Physical resistance; a second Swordsmith adds nothing', () => {
    expect(battle({ 7: cell('smith', 1) }).aura.penP).toBeCloseTo(0.2); expect(battle({ 7: cell('smith', 1), 9: cell('smith', 1) }).aura.penP).toBeCloseTo(0.2);
  });
  it('Sharpen gives his strongest neighbour +50% for 10 seconds', () => {
    const g = battle({ 7: cell('smith', 1), 8: cell('keeper', 1), 6: cell('sword', 1) }), before = g.cellInfo(8).mult; g.act(7);
    expect(g.cellInfo(8).mult - before).toBeCloseTo(g.unitMult(U('keeper')) * 0.5, 5); expect(g.cells[6].shpT || 0).toBe(0); run(g, 11, []); expect(g.cellInfo(8).mult).toBeCloseTo(before, 5);
  });
});
describe('Rope Archer', () => {
  const d = nearRoad(1), crowd = () => [0, 1, 2, 3, 4, 5].map(k => foe(k + 1, d - k * 12));
  it('ties 4 raiders; a single-target hit on one costs the others 40% of it, once', () => {
    const f = crowd(), g = battle({ 1: { ...cell('rope', 1), cd: 0 } }, f, () => 0.99); g.update(0.02); expect(f.filter(e => e.ropeT > 0).length).toBe(4);
    const lost = f.map(e => 1e9 - e.hp); expect(lost[0]).toBeGreaterThan(0); for (const k of [1, 2, 3]) expect(lost[k] / lost[0]).toBeCloseTo(0.4, 3); expect(lost[4]).toBe(0);
  });
  it('splash attackers do not share, and a shield stops shared damage', () => {
    const tied = (id: string, x: any = {}) => { const f = [foe(1, d, { ropeId: 9, ropeT: 99, ropeF: 0.3, ropeP: 0 }), foe(2, d - 400, { ropeId: 9, ropeT: 99, ropeF: 0.3, ropeP: 0, ...x })], g = battle({ 1: cell(id, 1) }, f, () => 0.99); g.update(0.02); return 1e9 - f[1].hp; };
    expect(tied('musket')).toBeGreaterThan(0); expect(tied('blaze')).toBe(0); expect(tied('musket', { sh: 's', shN: 9, shM: 9 })).toBe(0);
  });
  it('Great Net ties up to 10', () => {
    const f = Array.from({ length: 14 }, (_, k) => foe(k + 1, d - k * 8)), g = battle({ 1: { ...cell('rope', 1), cd: 9 } }, f); expect(g.act(1)).toBe(1); expect(f.filter(e => (e as any).ropeT > 4).length).toBe(10);
  });
});
describe('Beacon Tower', () => {
  it('the button stays usable while the strongest ally has the light, and a tap without a target then does nothing', () => {
    const g = battle({ 7: cell('beacon', 1), 8: cell('keeper', 1), 2: cell('sword', 1) }); expect(g.cells[8].lit).toBe(1); expect(g.canAct(7)).toBe(true); expect(g.act(7)).toBe(-1); expect(g.cells[7].actCd || 0).toBe(0);
    const alone = battle({ 7: cell('beacon', 1), 8: cell('keeper', 1) }); expect(alone.canAct(7)).toBe(false);
  });
  it('starts on the strongest defender, moves to the tapped ally, and gives +50% speed', () => {
    const g = battle({ 7: cell('beacon', 1), 8: cell('keeper', 1), 2: cell('sword', 1) }); expect(g.cells[8].lit).toBe(1); const rate = U('sword').rate;
    expect(g.act(7, 102)).toBe(7); expect([g.cells[8].lit, g.cells[2].lit]).toEqual([0, 1]); expect(g.cellInfo(2).rate).toBeCloseTo(rate * 1.5, 5); expect(g.canAct(7)).toBe(false);
  });
  it('two Beacons share one light, and it goes out when the last one leaves', () => {
    const g = battle({ 7: cell('beacon', 1), 9: cell('beacon', 1), 8: cell('keeper', 1) }); expect(g.cells.filter((c: any) => c && c.lit).length).toBe(1);
    const lit = g.cellInfo(8).rate; g.cells[7] = null; g.update(0.0001); expect(g.cellInfo(8).rate).toBeCloseTo(lit, 5); g.cells[9] = null; g.update(0.0001); expect(g.cellInfo(8).rate).toBeCloseTo(lit / 1.5, 5);
    expect(inkBonus(0)).toBe(0);
  });
  it('never lights itself or an empty tile', () => { const g = battle({ 7: cell('beacon', 1), 8: cell('keeper', 1) }); expect(g.act(7, 107)).toBe(-1); expect(g.act(7, 103)).toBe(-1); expect(g.cells[7].actCd || 0).toBe(0); });
});
