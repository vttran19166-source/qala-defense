/* Monthly Raid schedule: open one week from the 21st (00:00 Cairo), closed until the next month's 21st. */
import { describe, it, expect } from 'vitest';
import { raidSeason, raidStart, raidTrait, RAID_HP, RAID_MILESTONES, RAID_MAX_DMG } from '../../src/core/raid';

const H = 3600e3, D = 24 * H;
describe('Monthly Raid schedule', () => {
  const s0 = raidStart(0);
  it('the first raid opens on 21 December 2026 at 00:00 Cairo (22:00 UTC the day before)', () => {
    expect(new Date(s0).toISOString()).toBe('2026-12-20T22:00:00.000Z');
  });
  it('before the first raid: closed, counting down', () => {
    const s = raidSeason(s0 - 5 * D);
    expect(s.open).toBe(false); expect(s.n).toBe(-1); expect(s.opensIn).toBe(5 * D);
  });
  it('open for exactly one week', () => {
    expect(raidSeason(s0).open).toBe(true);
    const mid = raidSeason(s0 + 3 * D); expect(mid.open).toBe(true); expect(mid.n).toBe(0); expect(mid.endsIn).toBe(4 * D);
    expect(raidSeason(s0 + 7 * D - 1).open).toBe(true);
    const after = raidSeason(s0 + 7 * D);
    expect(after.open).toBe(false); expect(after.n).toBe(0); expect(after.opensIn).toBe(raidStart(1) - (s0 + 7 * D));
  });
  it('the next month opens on 21 January', () => {
    const s = raidSeason(raidStart(1) + H);
    expect(s.open).toBe(true); expect(s.n).toBe(1); expect(new Date(raidStart(1)).toISOString()).toBe('2027-01-20T22:00:00.000Z');
  });
  it('one trait for the whole raid week, a different one next month', () => {
    expect(raidTrait(s0 + H)).toBe(raidTrait(s0 + 6 * D));
    expect(raidTrait(raidStart(1) + H)).not.toBe(raidTrait(s0 + H));
  });
  it('milestones lie below the boss health and rise; one battle cannot take the boss alone', () => {
    const at = RAID_MILESTONES.map(m => m.at);
    expect(at.every((x, k) => x < RAID_HP && (k === 0 || x > at[k - 1]))).toBe(true);
    expect(RAID_MAX_DMG).toBeLessThan(RAID_HP / 2);
  });
});
