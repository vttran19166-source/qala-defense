/* Every ability shows its limits, and they follow the real numbers (src/core/limits.ts). */
import { describe, expect, it } from 'vitest';
import { UNITS } from '../../src/core/game';
import { COMMON_LIMITS, abilityLimits, hitLimits } from '../../src/core/limits';
const U = (id: string) => UNITS.find(u => u.id === id)!;
const forms = UNITS.flatMap(u => [u, ...(u.glU || []), ...(u.tfU ? [u.tfU] : [])]);
describe('ability limits', () => {
  it('every ability of every defender and form has limits, without holes in the text', () => {
    const missing: string[] = [];
    for (const u of forms) {
      const all: [string, any][] = [['sp', u.sp], ['pas', u.pas], ['ult', u.ult], ['act', u.act], ['act', u.lbAct], ['quick', u.quick]];
      for (const [slot, a] of all) { if (!a) continue; const L = abilityLimits(u, slot as any, a); if (!L.length && (slot !== 'pas' || a.k)) missing.push(u.id + ' ' + slot + ' ' + a.k); for (const t of L) expect(t, u.id + ' ' + a.n).not.toMatch(/undefined|NaN|null|Infinity|\[object/); }
      const h = hitLimits(u); expect(h.length).toBeGreaterThan(0); for (const t of h) expect(t).not.toMatch(/undefined|NaN/);
    }
    expect(missing).toEqual([]); expect(COMMON_LIMITS.length).toBeGreaterThan(5);
  });
  it('follows the numbers of the game', () => {
    const c = U('colossus_x'); expect(abilityLimits(c, 'ult', c.ult).join('|')).toContain('4 small waves at most per raider'); expect(abilityLimits(c, 'ult', { ...c.ult!, pmax: 7 }).join('|')).toContain('7 small waves at most per raider');
    expect(abilityLimits(U('falcon'), 'sp', U('falcon').sp).join('|')).toContain('Most: 8 raiders'); expect(abilityLimits(U('falcon_x'), 'sp', U('falcon_x').sp).join('|')).toContain('Most: 11 raiders');
    expect(abilityLimits(U('inkling'), 'act', U('inkling').act).join('|')).toContain('3.57× at most'); expect(abilityLimits(U('stormdrg'), 'sp', U('stormdrg').sp)).toContain('Stun 0.8s, bosses 0.24s');
    expect(abilityLimits(U('ink2'), 'pas', U('ink2').pas).join('|')).toContain('40% at most');
  });
});
