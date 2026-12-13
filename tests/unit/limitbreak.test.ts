import { describe, expect, it } from 'vitest';
import { makeGame, UIDX, UNITS, NCELLS, cellCenter, CW, CH, LB_UNIT, EXT } from '../../src/core/game';

const cell = (id: string, extra: Record<string, unknown> = {}) => ({ u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, ...extra });
const lv10 = { keeper: 10, ink1: 10, wanderer: 10, jewel: 10, chef: 10 };
const neighbours = (i: number) => { const [x, y] = cellCenter(i); const out: number[] = []; for (let j = 0; j < NCELLS(); j++) { const [a, b] = cellCenter(j); if ((Math.abs(a - x - CW) < 1 || Math.abs(x - a - CW) < 1) && Math.abs(b - y) < 1) out.push(j); if ((Math.abs(b - y - CH) < 1 || Math.abs(y - b - CH) < 1) && Math.abs(a - x) < 1) out.push(j); } return out; };

describe('Limit Break', () => {
  it('has a form for each of the five Mythics, levelling with its base', () => {
    for (const [b, f] of Object.entries(LB_UNIT)) { const u = UNITS[UIDX(f)]; expect(u.lbOf).toBe(b); expect(u.tier).toBe(5); expect(u.sp && u.pas && u.ult && u.act).toBeTruthy(); }
    expect(UNITS[UIDX('ink3_x')].lvId).toBe('ink1');
  });
  it('needs the unlock and the battle condition, then transforms for good', () => {
    const locked = makeGame(0, () => 0.5, { lv: lv10 });
    locked.cells[4] = cell('keeper', { sword: 3 });
    expect(locked.lbReady(4)).toBe(true); expect(locked.canLB(4)).toBe(false);
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['keeper', 'ink3', 'wanderer', 'jewel', 'chef'] });
    g.cells[4] = cell('keeper', { sword: 2 }); expect(g.canLB(4)).toBe(false);
    g.cells[4]!.sword = 3; expect(g.canLB(4)).toBe(true);
    expect(g.limitBreak(4)).toBe(4);
    expect(UNITS[g.cells[4]!.u].id).toBe('keeper_x'); expect(g.cells[4]!.lb).toBe(1);
    expect(g.canLB(4)).toBe(false);
    g.sell(4); expect(g.cells[4]).not.toBeNull();   // can't be sold
    // the other conditions
    g.cells[5] = cell('ink3', { absorbed: 1 }); expect(g.canLB(5)).toBe(false); g.cells[5]!.absorbed = 2; expect(g.canLB(5)).toBe(true);
    g.cells[6] = cell('wanderer', { tf: 1, tfk: 199 }); expect(g.canLB(6)).toBe(false); g.cells[6]!.tfk = 200; expect(g.canLB(6)).toBe(true);
    g.cells[7] = cell('jewel', { pw: 8 }); expect(g.canLB(7)).toBe(false); g.cells[7]!.pw = 9; expect(g.canLB(7)).toBe(true);
    g.limitBreak(7); expect(g.cells[7]!.pw).toBe(0);
    g.limitBreak(6); expect(g.cells[6]!.tf).toBe(0); expect(g.cells[6]!.st).toBe(0);
  });
  it('fills the Grand Chef pot with the four Beasts from neighbouring tiles', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['chef'] });
    const ci = 7, nb = neighbours(ci); expect(nb.length).toBeGreaterThanOrEqual(3);
    g.cells[ci] = cell('chef'); expect(g.canAct(ci)).toBe(false);
    const beasts = ['fox', 'camel', 'lion', 'tiger'];
    for (const b of beasts) { g.cells[nb[0]] = cell(b); expect(g.canAct(ci)).toBe(true); g.act(ci); expect(g.cells[nb[0]]).toBeNull(); }
    expect(g.cells[ci]!.pot).toEqual(beasts);
    g.cells[nb[0]] = cell('fox'); expect(g.canAct(ci)).toBe(false);   // each Beast only once
    expect(g.canLB(ci)).toBe(true); g.limitBreak(ci); expect(UNITS[g.cells[ci]!.u].id).toBe('chef_x');
  });
  it('lets Feast Master Serve the Team once per wave, then resets on the next wave', () => {
    const g = makeGame(0, () => 0.5);
    g.cells[0] = cell('chef_x', { lb: 1 }); g.gems = 10; g.wave = 1;
    expect(g.canAct(0)).toBe(true);
    g.act(0);
    expect(g.gems).toBe(8); expect(g.canAct(0)).toBe(false);
    g.wave = 2;
    expect(g.canAct(0)).toBe(true);
  });
  it('records Serve the Team before an extension handler can return early', () => {
    const previous = EXT.acts.serve;
    EXT.acts.serve = () => {};
    try {
      const g = makeGame(0, () => 0.5);
      g.cells[0] = cell('chef_x', { lb: 1 }); g.gems = 10; g.wave = 1;
      expect(g.act(0)).toBe(0);
      expect(g.cells[0]!.serveWave).toBe(1);
      expect(g.canAct(0)).toBe(false);
    } finally {
      if (previous) EXT.acts.serve = previous;
      else delete EXT.acts.serve;
    }
  });
  it('runs a battle with all five forms using their skills without errors', () => {
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const g = makeGame(0, rnd, { lv: lv10, lbu: [] });
    ['keeper_x', 'ink3_x', 'wanderer_x', 'jewel_x', 'chef_x'].forEach((id, k) => { g.cells[k] = cell(id, { lb: 1, mana: 90 }); });
    g.gems = 50;
    for (let t = 0; t < 60 * 40; t++) {
      g.update(1 / 40);
      if (t % 200 === 0) for (let k = 0; k < 5; k++) if (g.canAct(k)) g.act(k);
    }
    expect(g.wave).toBeGreaterThanOrEqual(3);
    expect(g.cells.slice(0, 5).filter(c => c && (c.actCd || 0) > 0).length).toBeGreaterThanOrEqual(3);   // tap skills went on cooldown
    expect(g.over).toBe(false);
    expect(g.cells.filter(c => c && UNITS[c.u].id === 'inkling').length).toBeGreaterThan(0);   // Ink Twins
  });
});
