import { describe, expect, it } from 'vitest';
import { MYTH, PRICE, RECIPES, STARTER, TRI_DRAGONS, UIDX, UNITS } from '../../src/core/data';
import {
  LEGACY_MYTHIC_STAR_REFUND,
  MYTHIC_GATE,
  MYTHIC_ORB_COST,
  REGULAR_MYTHIC_IDS,
  mythicRefundInfo,
  normalizeRarityOwnership,
  purchaseMythic,
  refundMythic
} from '../../src/core/progression';

describe('Mythic economy', () => {
  it('sets exactly 100 orbs for all 19 directly purchasable regular Mythics (Caravan Trader is the Monthly Raid reward)', () => {
    expect(REGULAR_MYTHIC_IDS).toHaveLength(19);
    expect(MYTHIC_ORB_COST.caravan).toBeUndefined();
    expect(Object.keys(MYTHIC_ORB_COST).sort()).toEqual([...REGULAR_MYTHIC_IDS].sort());
    for (const id of REGULAR_MYTHIC_IDS) {
      expect(UNITS[UIDX(id)].tier).toBe(MYTH);
      expect(UNITS[UIDX(id)].team).toBeFalsy();
      expect(MYTHIC_ORB_COST[id]).toBe(100);
      expect(PRICE[id]).toBeUndefined();
    }
    expect(Object.keys(PRICE)).toHaveLength(0);
    expect(MYTHIC_ORB_COST.tridragon).toBeUndefined();
    expect(LEGACY_MYTHIC_STAR_REFUND).toEqual({ stormdrg: 500 });
  });

  it('keeps new accounts Mythic-free and preserves Mythics already owned by existing saves', () => {
    const newPlayer = { unlocked: 1, best: {}, stars: 0, gems: 0, own: STARTER.slice() };
    normalizeRarityOwnership(newPlayer);
    expect(newPlayer.own.some(id => UNITS[UIDX(id)].tier === MYTH)).toBe(false);

    const alreadyOwned = [...REGULAR_MYTHIC_IDS];
    const existing = { unlocked: 1, best: {}, stars: 73, gems: 18, own: alreadyOwned, paid: { roc: 30 }, giftM: 'blaze' };
    normalizeRarityOwnership(existing);
    expect(existing.own).toEqual(expect.arrayContaining(alreadyOwned));
    expect(existing.stars).toBe(73);
    expect(existing.gems).toBe(18);
    expect(existing.paid.roc).toBe(30);
    expect(existing.giftM).toBe('blaze');
  });

  it('purchases Mythics with orbs only and records the amount paid', () => {
    const progress = { own: [] as string[], gems: 100, stars: 900, paid: {} as Record<string, number> };
    expect(purchaseMythic(progress, 'stormdrg')).toBe(true);
    expect(progress.own).toContain('stormdrg');
    expect(progress.gems).toBe(0);
    expect(progress.stars).toBe(900);
    expect(progress.paid.stormdrg).toBe(100);

    const insufficient = { own: [] as string[], gems: 99, stars: 900 };
    expect(purchaseMythic(insufficient, 'blaze')).toBe(false);
    expect(insufficient).toEqual({ own: [], gems: 99, stars: 900 });
  });

  it('refunds the original currency and amount for new and historical purchases', () => {
    const current = { own: [] as string[], gems: 100, stars: 5, paid: {} as Record<string, number> };
    expect(purchaseMythic(current, 'blaze')).toBe(true);
    expect(refundMythic(current, 'blaze')).toEqual({ amount: 100, currency: 'orbs' });
    expect(current).toEqual({ own: [], gems: 100, stars: 5, paid: {} });

    const historical = { own: ['roc', 'stormdrg'], gems: 2, stars: 7, paid: { roc: 30 } };
    expect(mythicRefundInfo(historical, 'roc')).toEqual({ amount: 30, currency: 'orbs' });
    expect(refundMythic(historical, 'roc')).toEqual({ amount: 30, currency: 'orbs' });
    expect(historical.gems).toBe(32);
    expect(historical.stars).toBe(7);
    expect(refundMythic(historical, 'stormdrg')).toEqual({ amount: 500, currency: 'stars' });
    expect(historical.stars).toBe(507);
    expect(mythicRefundInfo({ own: ['roc'] }, 'roc')).toBeNull();
  });

  it('keeps Tri-Crown Dragon team-only and unavailable for direct purchase or refund', () => {
    const progress = { own: [] as string[], gems: 500, stars: 500, paid: {} as Record<string, number> };
    expect(UNITS[UIDX('tridragon')].team).toBe(1);
    expect(RECIPES.some(recipe => recipe.m === 'tridragon')).toBe(false);
    expect(TRI_DRAGONS).toEqual(['sundragon', 'jewel', 'stormdrg']);
    expect(purchaseMythic(progress, 'tridragon')).toBe(false);
    expect(mythicRefundInfo({ ...progress, own: ['tridragon'] }, 'tridragon')).toBeNull();
    expect(progress).toEqual({ own: [], gems: 500, stars: 500, paid: {} });
  });

  it('preserves the existing Mythic progression gates', () => {
    expect(MYTHIC_GATE.blaze).toEqual([1, 8]);
    expect(MYTHIC_GATE.falcon).toEqual([2, 15]);
    expect(MYTHIC_GATE.breaker).toEqual([3, 25]);
  });
});
