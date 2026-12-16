/* Weekly Challenges: weeks run Saturday to Saturday (Cairo), everyone gets the same three challenges (easy, medium,
   hard, three different kinds), the battle counts what they need, and the week's totals add up correctly. */
import { describe, expect, it } from 'vitest';
import { makeGame, UIDX, UNITS, RECIPES } from '../../src/core/game';
import { POOL, WEEK0, addCounts, battleCounts, counterKey, mineFor, weekChallenges, weekEnd, weekOf } from '../../src/core/weekly';

const cell = (id: string, n = 1) => ({ u: UIDX(id), n, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0 });
const cairo = (y: number, m: number, d: number, h = 0, mi = 0) => Date.UTC(y, m, d, h, mi) - 2 * 3600e3;

describe('weekly challenge weeks', () => {
  it('start on Saturday 00:00 Cairo time', () => {
    expect(new Date(WEEK0 + 2 * 3600e3).getUTCDay()).toBe(6);   // a Saturday in Cairo
    expect(weekOf(cairo(2026, 11, 12))).toBe(0);
    expect(weekOf(cairo(2026, 11, 18, 23, 59))).toBe(0);
    expect(weekOf(cairo(2026, 11, 19))).toBe(1);
    expect(weekEnd(0)).toBe(cairo(2026, 11, 19));
  });
  it('give everyone the same easy, medium and hard challenge, each of a different kind', () => {
    for (let n = 0; n < 300; n++) {
      const w = weekChallenges(n);
      expect(w.map(c => c.lvl)).toEqual([0, 1, 2]);
      expect(new Set(w.map(c => c.kind)).size).toBe(3);
      expect(w.filter(c => c.key === 'forgeMine').length).toBeLessThanOrEqual(1);
      expect(weekChallenges(n)).toEqual(w);   // the same on every device and on the server
    }
    // over a year every challenge in the pool comes up
    const seen = new Set<string>(); for (let n = 0; n < 52; n++) for (const c of weekChallenges(n)) seen.add(c.text);
    expect(seen.size).toBeGreaterThan(POOL.length * 0.7);
  });
  it('turn "forge one of your Mythics" into a Mythic the player owns, the same all week', () => {
    const own = ['falcon', 'breaker', 'sat'];
    const m = mineFor(5, own, 'Vuong');
    expect(own).toContain(m);
    expect(mineFor(5, [...own].reverse(), 'Vuong')).toBe(m);
    expect(mineFor(5, [], 'Vuong')).toBeNull();
    const c = POOL.find(c => c.key === 'forgeMine')!;
    expect(counterKey(c, 'falcon')).toBe('forge:falcon');
    expect(counterKey(c, null)).toBe('forge');
  });
});

describe('weekly challenge counting', () => {
  it('counts merges, merges up to Legendary, tap skills and roulette wins for the player who did them', () => {
    const g: any = makeGame(0, () => 0.0, {}, { allOwned: true } as any);
    const common = UNITS.find(u => u.tier === 0 && !u.team)!.id, epic = UNITS.find(u => u.tier === 3 && !u.team && !u.summon)!.id;
    g.cells[0] = cell(common, 3); g.merge(0);
    g.cells[1] = cell(epic, 3); g.merge(1);
    expect(g.pl[0].wk.merge).toBe(2);
    expect(g.pl[0].wk.mergeLeg).toBe(1);
    g.gems = 50; expect(g.roulette(0)).toBeGreaterThanOrEqual(0);   // the random number 0 always wins
    expect(g.pl[0].wk.roul).toBe(1);
    const i = g.cells.findIndex((c: any, j: number) => !c && j < 18);
    g.cells[i] = cell('breaker'); g.enemies = [];
    expect(g.canAct(i)).toBe(true); g.act(i);
    expect(g.pl[0].wk.tap).toBe(1);
  });
  it('counts a defeated boss and a broken shield', () => {
    const g: any = makeGame(0, () => 0.5, {}, { allOwned: true } as any);
    const r = (extra: any) => ({ id: 1, d: 300, hp: 0, max: 1000, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...extra });
    g.enemies = [r({ boss: true })]; g.update(0.05);
    expect(g.pl[0].wk.boss).toBe(1);
    g.enemies = [r({ hp: 1e9, max: 1e9, sh: 'p', shN: 1 })]; g.cells[0] = cell('breaker'); g.cells[0].cd = 0;
    for (let k = 0; k < 400 && !(g.pl[0].wk.shield > 0); k++) g.update(0.05);
    expect(g.pl[0].wk.shield).toBe(1);
  });
  it('adds a battle to the week: forges each and in all, a win, the highest wave', () => {
    const S = { wk: { merge: 12, boss: 2 }, fg: { falcon: 2, sat: 1 } };
    const b = battleCounts(S, true, 33);
    expect(b).toMatchObject({ merge: 12, boss: 2, 'forge:falcon': 2, 'forge:sat': 1, forge: 3, win: 1, waveMax: 33 });
    const week = addCounts({ merge: 20, waveMax: 40, forge: 1 }, b);
    expect(week.merge).toBe(32); expect(week.forge).toBe(4); expect(week.waveMax).toBe(40);   // the highest wave is kept, not added
    expect(battleCounts(null, false, 0)).toEqual({});
  });
  it('the forge challenge reads the same Mythic ids as forging records', () => {
    for (const c of POOL) if (c.key === 'forgeMine') for (const r of RECIPES) expect(counterKey(c, r.m)).toBe('forge:' + r.m);
  });
});
