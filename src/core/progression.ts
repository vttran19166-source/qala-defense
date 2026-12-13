import { MYTH, RECIPES, UNITS } from './data';
import type { Unit } from './types';

export interface RosterProgress {
  unlocked?: number;
  best?: Record<number, number | string>;
  own?: string[];
}

const UNIT_BY_ID = new Map<string, Unit>();
UNITS.forEach(unit => UNIT_BY_ID.set(unit.id, unit));

export const MYTHIC_GATE: Record<string, readonly [number, number]> = {
  blaze: [1, 8], colossus: [1, 8], sunarch: [1, 8], sat: [1, 8], keeper: [1, 8], sundragon: [1, 8],
  falcon: [2, 15], stormdrg: [2, 15], wanderer: [2, 15], ink1: [2, 15],
  breaker: [3, 25], jewel: [3, 25]
};

export const MYTHIC_ORB_COST: Record<string, number> = {
  roc: 30, clock: 30, spirit: 30, tortoise: 30, ink1: 45, keeper: 60, astro: 60,
  colossus: 60, sundragon: 60, sat: 60, chef: 60, storm: 30, sunarch: 60,
  jewel: 60, wanderer: 60, breaker: 60
};
UNITS.forEach(unit => {
  if (unit.orbs && !MYTHIC_ORB_COST[unit.id]) MYTHIC_ORB_COST[unit.id] = unit.orbs;
});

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
      teamOnly: unit && unit.team ? 1 : 0,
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

  for (const id of progress.own || []) {
    const unit = UNIT_BY_ID.get(id);
    if (!unit) continue;
    if (unit.tier === 0 || unit.tier === MYTH || (oasisCleared && unit.tier >= 2 && unit.tier < MYTH)) own.add(id);
  }

  for (const unit of UNITS) {
    if (unit.tier === 0 || (oasisCleared && unit.tier >= 2 && unit.tier < MYTH)) own.add(unit.id);
  }

  progress.own = Array.from(own);
  return JSON.stringify(progress.own) !== before;
}
