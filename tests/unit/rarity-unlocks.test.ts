import { describe, expect, it } from 'vitest';
import { MYTH, RECIPES, STARTER, UNITS } from '../../src/core/data';
import { normalizeRarityOwnership, orderMythicIds } from '../../src/core/progression';

const commonIds = UNITS.filter(unit => unit.tier === 0).map(unit => unit.id);
const rarityIds = UNITS.filter(unit => unit.tier >= 2 && unit.tier < MYTH).map(unit => unit.id);
const starterRarityIds = STARTER.filter(id => rarityIds.includes(id));
const mythicIds = UNITS.filter(unit => unit.tier === MYTH).map(unit => unit.id);
type TestProgress = { unlocked: number; best: Record<number, number | string>; stars: number; own: string[] };

describe('rarity unlock progression', () => {
  it('preserves the limited cross-rarity starter roster without granting all higher rarities', () => {
    const progress: TestProgress = { unlocked: 1, best: {}, stars: 0, own: STARTER.slice() };

    normalizeRarityOwnership(progress);

    expect(progress.own).toEqual(expect.arrayContaining(STARTER));
    expect(progress.own).toEqual(expect.arrayContaining(commonIds));
    expect(progress.own.filter(id => rarityIds.includes(id))).toHaveLength(starterRarityIds.length);
    expect(progress.own.filter(id => rarityIds.includes(id) && !STARTER.includes(id))).toHaveLength(0);
    expect(progress.own.filter(id => mythicIds.includes(id))).toHaveLength(0);
  });

  it('restores the cross-rarity starter roster for existing pre-Oasis saves that only had Commons', () => {
    const progress: TestProgress = { unlocked: 1, best: {}, stars: 0, own: commonIds.slice() };

    expect(normalizeRarityOwnership(progress)).toBe(true);
    expect(progress.own).toEqual(expect.arrayContaining(STARTER));
    expect(progress.own.filter(id => rarityIds.includes(id))).toHaveLength(starterRarityIds.length);
  });

  it('grants every Rare, Epic and Legendary after the first clear without spending stars', () => {
    const progress: TestProgress = { unlocked: 1, best: {}, stars: 0, own: ['sword', 'roc'] };
    progress.best[0] = 'W';
    progress.unlocked = 2;

    normalizeRarityOwnership(progress);

    expect(progress.own).toEqual(expect.arrayContaining(rarityIds));
    expect(progress.own.filter(id => mythicIds.includes(id))).toEqual(['roc']);
    expect(progress.stars).toBe(0);
    expect(progress.own).toContain('roc');
  });

  it('migrates existing saves that already unlocked the next map', () => {
    const progress: TestProgress = { unlocked: 3, best: {}, stars: 725, own: ['sword', 'xbow', 'roc'] };

    normalizeRarityOwnership(progress);

    expect(progress.own).toEqual(expect.arrayContaining(rarityIds));
    expect(progress.stars).toBe(725);
  });

  it('persists the unlocks in the existing own list and leaves them intact after reload', () => {
    const progress: TestProgress = { unlocked: 2, best: { 0: 'W' }, stars: 125, own: ['sword', 'roc'] };
    normalizeRarityOwnership(progress);

    const loaded = JSON.parse(JSON.stringify(progress));
    expect(normalizeRarityOwnership(loaded)).toBe(false);
    expect(loaded.own).toEqual(expect.arrayContaining(rarityIds));
    expect(loaded.own).toContain('roc');
    expect(loaded.stars).toBe(125);
  });
});

describe('Mythic unlock ordering', () => {
  it('orders earlier progression gates first, keeps equal-cost entries stable, and puts team-only Mythics last', () => {
    const ids = Array.from(new Set(RECIPES.map(recipe => recipe.m).concat('tridragon')));
    const ordered = orderMythicIds(ids);
    const position = (id: string) => ordered.indexOf(id);

    expect(ordered.slice(0, 6)).toEqual(['roc', 'clock', 'spirit', 'tortoise', 'astro', 'chef']);
    expect(position('astro')).toBeLessThan(position('blaze'));
    expect(position('blaze')).toBeLessThan(position('ink1'));
    expect(position('ink1')).toBeLessThan(position('falcon'));
    expect(position('breaker')).toBeLessThan(position('tridragon'));
    expect(ordered[ordered.length - 1]).toBe('tridragon');
  });

  it('keeps the incoming order for Mythics with equal unlock requirements and costs', () => {
    expect(orderMythicIds(['chef', 'astro'])).toEqual(['chef', 'astro']);
  });
});
