/* Recovery codes: 12 easy-to-copy characters in three groups; typing them in any case, with or without dashes, works. */
import { describe, it, expect } from 'vitest';
import { newRecoveryCode, normRecovery } from '../../src/server/recovery';

describe('recovery code', () => {
  it('looks like XXXX-XXXX-XXXX without look-alike characters', () => {
    for (let k = 0; k < 200; k++) {
      const c = newRecoveryCode();
      expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(c).not.toMatch(/[01OIL]/);
    }
  });
  it('is different every time', () => {
    expect(new Set(Array.from({ length: 500 }, newRecoveryCode)).size).toBe(500);
  });
  it('accepts the code typed loosely', () => {
    expect(normRecovery('k7qm-2hxr pv9d')).toBe('K7QM2HXRPV9D');
    expect(normRecovery(' K7QM2HXRPV9D ')).toBe('K7QM2HXRPV9D');
    expect(normRecovery(null)).toBe('');
  });
});
