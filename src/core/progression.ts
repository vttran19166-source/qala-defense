import { MYTH, RECIPES, STARTER, UNITS } from './data';
import type { Unit } from './types';

export interface RosterProgress {
  unlocked?: number;
  best?: Record<number, number | string>;
  own?: string[];
  gems?: number;
  stars?: number;
  paid?: Record<string, number>;
}

const UNIT_BY_ID = new Map<string, Unit>();
UNITS.forEach(unit => UNIT_BY_ID.set(unit.id, unit));

export const MYTHIC_GATE: Record<string, readonly [number, number]> = {
  blaze: [1, 8], colossus: [1, 8], sunarch: [1, 8], sat: [1, 8], keeper: [1, 8], sundragon: [1, 8],
  falcon: [2, 15], stormdrg: [2, 15], wanderer: [2, 15], ink1: [2, 15],
  breaker: [3, 25], jewel: [3, 25]
};

export const REGULAR_MYTHIC_IDS = [
  'roc', 'clock', 'spirit', 'tortoise', 'blaze', 'astro', 'colossus', 'sundragon',
  'sat', 'ink1', 'keeper', 'chef', 'storm', 'sunarch', 'jewel', 'wanderer',
  'breaker', 'falcon', 'stormdrg'
] as const;   // caravan: the Monthly Raid reward, never sold for orbs

export const MYTHIC_ORB_COST: Record<string, number> = Object.fromEntries(
  REGULAR_MYTHIC_IDS.map(id => [id, 100])
);

export const LEGACY_MYTHIC_STAR_REFUND: Record<string, number> = { stormdrg: 500 };

export type MythicEconomyProgress = RosterProgress;
export interface MythicRefund { amount: number; currency: 'orbs' | 'stars'; }

export function purchaseMythic(progress: MythicEconomyProgress, id: string): boolean {
  const unit = UNIT_BY_ID.get(id), cost = MYTHIC_ORB_COST[id];
  if (!unit || unit.tier !== MYTH || unit.team || cost == null || progress.own?.includes(id) || (progress.gems || 0) < cost) return false;
  progress.gems = (progress.gems || 0) - cost;
  progress.own = [...(progress.own || []), id];
  progress.paid = progress.paid || {};
  progress.paid[id] = cost;
  return true;
}

export function mythicRefundInfo(progress: MythicEconomyProgress, id: string): MythicRefund | null {
  const unit = UNIT_BY_ID.get(id);
  if (!unit || unit.tier !== MYTH || unit.team || MYTHIC_ORB_COST[id] == null || !progress.own?.includes(id)) return null;
  const paid = progress.paid?.[id];
  if (typeof paid === 'number' && Number.isFinite(paid) && paid > 0) return { amount: paid, currency: 'orbs' };
  const legacyStars = LEGACY_MYTHIC_STAR_REFUND[id];
  return legacyStars ? { amount: legacyStars, currency: 'stars' } : null;
}

export function refundMythic(progress: MythicEconomyProgress, id: string): MythicRefund | null {
  const refund = mythicRefundInfo(progress, id);
  if (!refund) return null;
  if (refund.currency === 'orbs') progress.gems = (progress.gems || 0) + refund.amount;
  else progress.stars = (progress.stars || 0) + refund.amount;
  progress.own = (progress.own || []).filter(ownedId => ownedId !== id);
  if (progress.paid) delete progress.paid[id];
  return refund;
}

const EARLY_MYTHICS = new Set(['astro', 'chef']);

export function mythicGateMap(id: string): number {
  const gate = MYTHIC_GATE[id];
  if (gate) return gate[0];
  const recipe = RECIPES.find(item => item.m === id);
  const earlyRecipe = recipe && (recipe.easy || recipe.grow);
  return earlyRecipe || EARLY_MYTHICS.has(id) ? 0 : 1;
}

export function orderMythicIds(ids: readonly string[]): string[] {
  return ids.map((id, index) => {
    const unit = UNIT_BY_ID.get(id);
    const gate = MYTHIC_GATE[id];
    return {
      id,
      index,
      teamOnly: unit && unit.team ? 2 : unit && unit.raid ? 1 : 0,   // raid rewards near the end, team-only Mythics last
      map: mythicGateMap(id),
      accountLevel: gate ? gate[1] : Number.MAX_SAFE_INTEGER,
      orbs: MYTHIC_ORB_COST[id] ?? unit?.orbs ?? 0
    };
  }).sort((a, b) =>
    a.teamOnly - b.teamOnly ||
    a.map - b.map ||
    a.accountLevel - b.accountLevel ||
    a.orbs - b.orbs ||
    a.index - b.index
  ).map(entry => entry.id);
}

export function normalizeRarityOwnership(progress: RosterProgress): boolean {
  const before = JSON.stringify(progress.own || []);
  const oasisCleared = progress.best?.[0] === 'W' || (progress.unlocked || 1) > 1;
  const own = new Set<string>();

  for (const id of STARTER) {
    if (UNIT_BY_ID.has(id)) own.add(id);
  }

  for (const id of progress.own || []) {
    const unit = UNIT_BY_ID.get(id);
    if (!unit) continue;
    // Keep the limited cross-rarity starter roster and any units already earned.
    // Progression adds the rest of the regular rarities after the Oasis clear.
    own.add(id);
  }

  for (const unit of UNITS) {
    if (unit.tier === 0 || (oasisCleared && unit.tier >= 2 && unit.tier < MYTH)) own.add(unit.id);
  }

  progress.own = Array.from(own);
  return JSON.stringify(progress.own) !== before;
}
