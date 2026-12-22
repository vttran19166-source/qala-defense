/* Balance patch 22 Dec 2026: Supporters, global buffs vs neighbour auras, Storm Dragon, Ink line.
   Each test checks one rule of the patch so a later change cannot quietly undo it. */
import { describe, it, expect } from 'vitest';
import { CH, CW, INK_ABSORB, INK_FULL, inkBonus, NCELLS, ROLE, UNITS, cellCenter, makeGame } from '../../src/core/game';
import { rng, cell } from './helpers';

const U = (id: string) => UNITS.find(u => u.id === id)!;
const idx = (id: string) => UNITS.findIndex(u => u.id === id);
const neighbours = (i: number) => { const [x, y] = cellCenter(i); const out: number[] = []; for (let j = 0; j < NCELLS(); j++) { const [a, b] = cellCenter(j); if ((Math.abs(a - x - CW) < 1 || Math.abs(x - a - CW) < 1) && Math.abs(b - y) < 1) out.push(j); if ((Math.abs(b - y - CH) < 1 || Math.abs(y - b - CH) < 1) && Math.abs(a - x) < 1) out.push(j); } return out; };
const far = (i: number) => { const nb = new Set(neighbours(i).concat(i)); for (let j = NCELLS() - 1; j >= 0; j--) if (!nb.has(j)) return j; return -1; };
/** one game, units placed at tiles; returns it after the auras are refreshed */
function board(place: Record<number, string>) {
  const g = makeGame(0, rng(3));
  for (const [i, id] of Object.entries(place)) g.cells[+i] = cell(id, 1);
  g.update(0.01);
  return g;
}

describe('Supporters', () => {
  it('Elephant Clock is a Supporter and keeps coins, +15% gauge and Time Stop', () => {
    expect(ROLE.clock).toBe('sup');
    const g = board({ 0: 'clock' });
    expect(g.aura.coin).toBe(1); expect(g.aura.gauge).toBeCloseTo(0.15);
    expect(U('clock').ult!.k).toBe('timestop');
  });
  it('Star Astronomer: +12% speed, +5% double damage and 15% Special penetration for the team', () => {
    const g = board({ 0: 'astro' });
    expect(g.aura.allSpd).toBeCloseTo(0.12); expect(g.aura.crit).toBeCloseTo(0.05); expect(g.aura.penS).toBeCloseTo(0.15);
  });
  it('Orbital Tower: no team penetration, its own beams keep 30% (Aegis 50%), Tech neighbours +25% once', () => {
    const t = 7, nb = neighbours(t), g = board({ [t]: 'sat', [nb[0]]: 'pc', [nb[1]]: 'rifle', [far(t)]: 'pc' });
    expect(g.aura.penS).toBe(0); expect(U('sat').penS).toBe(0.3); expect(U('sat_x').penS).toBe(0.5);
    expect(g.cells[nb[0]]!.techB).toBeCloseTo(0.25);   // Tech neighbour: +25%, not +50%
    expect(g.cells[nb[1]]!.techB || 0).toBe(0);         // Ranged neighbour: nothing
    expect(g.cells[far(t)]!.techB || 0).toBe(0);        // Tech far away: nothing
    const x = board({ 0: 'sat_x' }); expect(x.aura.fam.tech).toBeCloseTo(0.35); expect(x.aura.penS).toBe(0);
  });
});

describe('global buffs and neighbour auras', () => {
  it('Sun Dragon +10% and Dwarf Star Dragon +18% for the whole team stay', () => {
    expect(board({ 0: 'sundragon' }).aura.all).toBeCloseTo(0.1);
    expect(board({ 0: 'sundragon_x' }).aura.all).toBeCloseTo(0.18);
  });
  it('Sun Dragon and Dwarf Star Dragon hit softer; the Limit Break stays the stronger one', () => {
    expect(U('sundragon').dmg).toBe(700); expect(U('sundragon').splash).toBe(60); expect(U('sundragon').sp!.r).toBe(110);
    expect(U('sundragon_x').dmg).toBe(1350); expect(U('sundragon_x').splash).toBe(80); expect(U('sundragon_x').sp!.r).toBe(120);
    expect(U('sundragon_x').dmg).toBeGreaterThan(U('sundragon').dmg);
  });
  it('Iron Colossus +15% / Citadel Engine +25% only to Ranged and Tech neighbours, nothing global', () => {
    for (const [id, v] of [['colossus', 0.15], ['colossus_x', 0.25]] as const) {
      const t = 7, nb = neighbours(t), g = board({ [t]: id, [nb[0]]: 'rifle', [nb[1]]: 'pc', [nb[2]]: 'lance', [far(t)]: 'rifle' });
      expect(g.cells[nb[0]]!.famB).toBeCloseTo(v); expect(g.cells[nb[1]]!.famB).toBeCloseTo(v);
      expect(g.cells[nb[2]]!.famB).toBe(0); expect(g.cells[nb[2]]!.rally).toBe(0);   // a Blade neighbour gets nothing
      expect(g.cells[far(t)]!.famB).toBe(0);                                          // a Ranged defender far away gets nothing
      expect(g.aura.fam.shot || 0).toBe(0); expect(g.aura.fam.tech || 0).toBe(0);
    }
  });
  it('Flame Sword Master +20% / Blue Flame +30% still reach every neighbour, and stack with a family aura', () => {
    for (const [id, v] of [['blaze', 0.2], ['blaze_x', 0.3]] as const) {
      const t = 7, nb = neighbours(t), g = board({ [t]: id, [nb[0]]: 'lance' });
      expect(g.cells[nb[0]]!.rally).toBeCloseTo(v);
    }
    // a Ranged defender between a Flame Sword Master and an Iron Colossus gets both (+20% and +15%), once each
    const t = 7, nb = neighbours(t), j = nb[0], nj = neighbours(j).filter(k => k !== t)[0];
    const g = board({ [j]: 'rifle', [t]: 'blaze', [nj]: 'colossus' });
    expect(g.cells[j]!.rally).toBeCloseTo(0.2); expect(g.cells[j]!.famB).toBeCloseTo(0.15);
  });
  it('Flame Sword Master and Iron Colossus lines clear wider and faster', () => {
    expect(U('blaze').splash).toBe(90); expect(U('blaze').rate).toBe(1.35); expect(U('blaze').sp!.r).toBe(110);
    expect(U('blaze_x').splash).toBe(110); expect(U('blaze_x').rate).toBe(1.6); expect(U('blaze_x').sp!.r).toBe(130);
    expect(U('colossus').splash).toBe(95); expect(U('colossus').rate).toBe(1.1); expect(U('colossus').sp!.r).toBe(110);
    expect(U('colossus_x').splash).toBe(120); expect(U('colossus_x').rate).toBe(1.3); expect(U('colossus_x').sp!.r).toBe(130);
  });
});

describe('Storm Dragon', () => {
  it('no team speed any more; its own attacks are faster instead (Tempest more)', () => {
    for (const [id, v] of [['stormdrg', 0.25], ['stormdrg_x', 0.3]] as const) {
      const g = board({ 0: id, 20: 'rifle' });
      expect(g.aura.allSpd).toBe(0);
      const c = g.cells[0]!, u = U(id); expect(g.cellRate(c, u) / (u.rate * c.n)).toBeCloseTo(1 + v);
      const r = g.cells[20]!, ru = U('rifle'); expect(g.cellRate(r, ru)).toBeCloseTo(ru.rate * r.n);   // others: unchanged
    }
  });
});

describe('Ink line', () => {
  it('+25% damage on every form', () => {
    expect([U('ink1').dmg, U('ink2').dmg, U('ink3').dmg, U('ink3_x').dmg]).toEqual([300, 800, 1875, 2875]);
    expect(U('inkling').dmg).toBeCloseTo(U('ink3').dmg * 0.3, -1);   // still 30% of the Titan's attack
  });
  it('+35% per reabsorbed Inkling, multiplied with the other boosts, applied once; less for each one after the 5th', () => {
    expect(INK_ABSORB).toBe(0.35); expect(INK_FULL).toBe(5);
    // always grows, each step smaller than the last, and never past 3.57×
    for (let n = 6; n <= 20; n++) { const a = inkBonus(n) - inkBonus(n - 1), b = inkBonus(n - 1) - inkBonus(n - 2); expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(b); }
    expect(1 + inkBonus(1000)).toBeCloseTo(3.567, 2);
    const g = board({ 7: 'ink3', [neighbours(7)[0]]: 'blaze' }), T = g.cells[7]!, u = U('ink3');
    const m0 = g.cellMult(T, u);
    expect(T.rally).toBeCloseTo(0.2);   // with the Flame Sword Master's aura on it
    const want = [1.35, 1.7, 2.05, 2.4, 2.75];
    for (let n = 1; n <= 5; n++) {
      const j = far(7); g.cells[j] = cell('inkling', 1); expect(g.canAct(j)).toBe(true); g.act(j);
      expect(T.absorbed).toBe(n); expect(g.cellMult(T, u) / m0).toBeCloseTo(want[n - 1]);
    }
    // the 6th adds 70% of a full one: 2.995×
    const j = far(7); g.cells[j] = cell('inkling', 1); g.act(j); expect(T.absorbed).toBe(6); expect(g.cellMult(T, u) / m0).toBeCloseTo(2.995);
    // the bonus stays through later updates (the rest of the battle)
    for (let k = 0; k < 40; k++) g.update(0.025);
    expect(g.cellMult(T, u) / m0).toBeCloseTo(2.995);
  });
  it('the Ink Kraken keeps the count through its Limit Break', () => {
    const g = makeGame(0, rng(4), { lbu: ['ink3'] }); g.cells[7] = cell('ink3', 1);
    for (let n = 0; n < 2; n++) { const j = far(7); g.cells[j] = cell('inkling', 1); g.act(j); }
    expect(g.canLB(7)).toBe(true); g.limitBreak(7);
    const T = g.cells[7]!; expect(UNITS[T.u].id).toBe('ink3_x'); expect(T.absorbed).toBe(2);
    expect(g.cellMult(T, UNITS[T.u]) / g.cellMult({ ...T, absorbed: 0 }, UNITS[T.u])).toBeCloseTo(1.7);
    expect(idx('ink3_x')).toBe(T.u);
  });
});
