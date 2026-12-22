import { describe, it, expect } from 'vitest';
import { makeGame, UNITS, RECIPES, SIGS, SIG_NEED, sigKey, sigNeed } from '../../src/core/game';
import { rng, idx, cell } from './helpers';

// Signature items (data.ts SIGS): forge a Mythic 40 times and its item is on whenever you field it.
const withSig = (sig: string[], seed = 1, lbu: string[] = []) => makeGame(0, rng(seed), { sig, lbu } as any);

describe('Signature items', () => {
  it('every regular Mythic line has one, unlocked at 40 forges', () => {
    expect(SIG_NEED).toBe(40);
    for (const r of RECIPES) expect(SIGS[sigKey(UNITS[idx(r.m)])], r.m).toBeTruthy();
    expect(sigKey(UNITS[idx('ink3')])).toBe('ink1');
    expect(sigKey(UNITS[idx('jewel_x')])).toBe('jewel');
    expect(sigNeed('tridragon')).toBe(10); expect(SIGS.tridragon.n).toBe('Crown Jewel');
  });
  it("Dragon's Pearl: Crystal Dragon Lv 9 to 10 at 75%, other levels unchanged", () => {
    const a = withSig([]), b = withSig(['jewel']);
    const c9 = { ...cell('jewel', 1), pw: 8 }, c3 = { ...cell('jewel', 1), pw: 2 };
    expect(a.glChance(c9)).toBeCloseTo(0.3); expect(b.glChance(c9)).toBeCloseTo(0.75);
    expect(b.glChance(c3)).toBeCloseTo(a.glChance(c3));
  });
  it('Sunforged Scabbard: the Sun Sword comes about 15% of the time instead of 5%', () => {
    const count = (sig: string[]) => {
      let sun = 0; const g: any = withSig(sig, 7); g.cells[8] = cell('keeper', 1);
      for (let s = 0; s < 400; s++) { g.cells[8].mana = 100; g.cells[8].actCd = 0; g.act(8); if (g.cells[8].sword === 3) sun++; }
      return sun / 400;
    };
    const off = count([]), on = count(['keeper']);
    expect(off).toBeLessThan(0.1); expect(on).toBeGreaterThan(0.1); expect(on).toBeLessThan(0.21);
  });
  it("Merchant's Ledger: the Caravan Trader drops 30 coins instead of 20", () => {
    const pay = (sig: string[]) => { const g: any = withSig(sig); g.cells[8] = cell('caravan', 1); g.cells[8].dripT = 19.95; const c0 = g.coins; g.update(0.1); return g.coins - c0; };
    expect(pay(['caravan']) - pay([])).toBe(10);
  });
  it('team auras: Shell Wall +20%, Tailwind 16%; Signal Booster: Target Lock +35%, Aegis Network +40%', () => {
    const aura = (id: string, sig: string[]) => { const g: any = withSig(sig); g.cells[8] = cell(id, 1); g.update(0.05); return g.aura; };
    expect(aura('tortoise', ['tortoise']).brk).toBeCloseTo(0.2); expect(aura('tortoise', []).brk).toBeCloseTo(0.15);
    expect(aura('roc', ['roc']).slowAll).toBeCloseTo(0.16);
    expect(aura('sat', ['sat']).penS).toBe(0);   // Orbital Tower gives the team no penetration any more
    const tech = (id: string, sig: string[]) => { const g: any = withSig(sig); g.cells[8] = cell(id, 1); g.cells[9] = cell('pc', 1); g.update(0.05); return g; };
    expect(tech('sat', ['sat']).cells[9].techB).toBeCloseTo(0.35); expect(tech('sat', []).cells[9].techB).toBeCloseTo(0.25);
    expect(tech('sat_x', ['sat']).aura.fam.tech).toBeCloseTo(0.4); expect(tech('sat_x', []).aura.fam.tech).toBeCloseTo(0.35);
  });
  it("Hunter's Hood: a forged Falconer starts with 2 falcons in his flock", () => {
    const forge = (sig: string[]) => { const g: any = withSig(sig); const r = RECIPES.find(x => x.m === 'falcon')!; r.need.forEach((id, k) => { g.cells[k] = cell(id, 1); }); const j = g.craft(r); return j >= 0 ? g.cells[j].flk || 0 : -1; };
    expect(forge(['falcon'])).toBe(2); expect(forge([])).toBe(0);
  });
  it('forging counts per player for the account', () => {
    const g: any = withSig([]); const r = RECIPES.find(x => x.m === 'clock')!;
    r.need.forEach((id, k) => { g.cells[k] = cell(id, 1); });
    (g as any).own = null; const j = g.craft(r);
    expect(j).toBeGreaterThanOrEqual(0); expect(g.pl[0].fg.clock).toBe(1);
  });
  it('Brass Mainspring: Time Stop rains 40 coins; Ink Well: 1 more Inkling; Storm Feather: Dive stuns', () => {
    const ts = (sig: string[]) => { const g: any = withSig(sig, 3); g.cells[8] = { ...cell('clock', 1), mana: 100 }; g.update(0.05); const c0 = g.coins; g.cells[8].mana = 100; g.cells[8].cd = 0; for (let k = 0; k < 40 && !g.tstopT; k++) g.update(0.05); return g.coins - c0; };
    expect(ts(['clock']) - ts([])).toBeGreaterThanOrEqual(14);
    const inks = (sig: string[]) => { const g: any = withSig(sig, 4); g.cells[8] = { ...cell('ink3', 1), mana: 100, actCd: 0 }; g.act(8); return g.cells.filter((c: any) => c && UNITS[c.u].id === 'inkling').length; };
    expect(inks(['ink1']) - inks([])).toBe(1);
    const dive = (sig: string[]) => { const g: any = withSig(sig, 5); g.cells[8] = { ...cell('roc', 1), mana: 100, actCd: 0 }; for (let k = 0; k < 200 && !g.enemies.length; k++) g.update(0.05); g.act(8); return g.enemies.some((e: any) => e.stunT > 0); };
    expect(dive(['roc'])).toBe(true); expect(dive([])).toBe(false);
  });
});
