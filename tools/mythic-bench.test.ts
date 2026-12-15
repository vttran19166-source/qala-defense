/* Mythic benchmark: actual combat DPS, boss resistance, Armory scaling and one-vs-three tile investment.
   Results keep damage, board slots, unlock stars, orbs and recipe inputs separate for meaningful comparisons. */
import { expect, it } from 'vitest';
import { MYTH, RECIPES, ROLE, UNITS } from '../src/core/game';
import { MYTHIC_ORB_COST } from '../src/core/progression';
import type { Unit } from '../src/core/types';
import { growthEndpoints, simulateUnit } from './balance-bench-support';

const seconds = 45;
const run = (id: string, cls: 'f' | 'v', crowd: number, copies: number, armoryLevel: number, boss = false, spread = false) =>
  simulateUnit(id, cls, crowd, copies, seconds, { armoryLevel, boss, spread });

type Tuning = {
  dmg?: number;
  burn?: number[];
  sp?: Partial<NonNullable<Unit['sp']>>;
  ult?: Partial<NonNullable<Unit['ult']>>;
};

const previousTuning: Record<string, Tuning> = {
  astro: { sp: { cnt: 5, m: 2 }, ult: { cnt: 8, m: 5 } },
  sunarch: { dmg: 560, burn: [0.3, 2], sp: { c: 0.13 }, ult: { cnt: 10, m: 5 } }
};

function withTuning<T>(id: string, tuning: Tuning, run: () => T): T {
  const unit = UNITS.find(candidate => candidate.id === id);
  if (!unit) throw new Error('Unknown Mythic tuning: ' + id);
  const previous = {
    dmg: unit.dmg,
    burn: unit.burn && unit.burn.slice(),
    sp: unit.sp && { ...unit.sp },
    ult: unit.ult && { ...unit.ult }
  };
  if (tuning.dmg !== undefined) unit.dmg = tuning.dmg;
  if (tuning.burn !== undefined) unit.burn = tuning.burn;
  if (tuning.sp && unit.sp) Object.assign(unit.sp, tuning.sp);
  if (tuning.ult && unit.ult) Object.assign(unit.ult, tuning.ult);
  try {
    return run();
  } finally {
    unit.dmg = previous.dmg;
    unit.burn = previous.burn;
    unit.sp = previous.sp;
    unit.ult = previous.ult;
  }
}

it('benchmarks Mythic damage, team roles, growth, and acquisition investment', () => {
  const supportFamilies = new Set(['colossus', 'sundragon', 'stormdrg', 'tridragon']);
  const rows = UNITS.filter(u => u.tier === MYTH && !u.lbOf).map(u => {
    const fruit = run(u.id, 'f', 1, 1, 1);
    const vegetable = run(u.id, 'v', 1, 1, 1);
    const fruitBoss = run(u.id, 'f', 1, 1, 1, true);
    const vegetableBoss = run(u.id, 'v', 1, 1, 1, true);
    const fruitCrowd = run(u.id, 'f', 12, 1, 1);
    const vegetableCrowd = run(u.id, 'v', 12, 1, 1);
    const armory10Fruit = run(u.id, 'f', 1, 1, 10);
    const armory10Vegetable = run(u.id, 'v', 1, 1, 10);
    const threeFruit = run(u.id, 'f', 30, 3, 1, false, true);
    const threeVegetable = run(u.id, 'v', 30, 3, 1, false, true);
    return {
      id: u.id,
      name: u.name,
      role: ROLE[u.id] || '',
      seedCount: fruit.seedCount,
      teamOnly: !!u.team,
      summoned: !!u.summon,
      singleFruit: fruit.dps,
      singleVegetable: vegetable.dps,
      bossFruit: fruitBoss.dps,
      bossVegetable: vegetableBoss.dps,
      crowdFruit: fruitCrowd.dps,
      crowdVegetable: vegetableCrowd.dps,
      level10Fruit: armory10Fruit.dps,
      level10Vegetable: armory10Vegetable.dps,
      threeFruit: threeFruit.dps,
      threeFruitPerDefender: threeFruit.dpsPerDefender,
      threeFruitPerTile: threeFruit.dpsPerOccupiedTile,
      threeFruitTiles: threeFruit.occupiedTiles,
      threeVegetable: threeVegetable.dps,
      threeVegetablePerDefender: threeVegetable.dpsPerDefender,
      threeVegetablePerTile: threeVegetable.dpsPerOccupiedTile,
      threeVegetableTiles: threeVegetable.occupiedTiles,
      coinsPerSecond: fruit.coinsPerSecond,
      controlUptime: fruit.control,
      unlockStars: fruit.unlockStars,
      orbs: u.orbs || 0,
      recipe: fruit.recipe,
      growth: growthEndpoints(u.id)
    };
  });
  const teamBase = simulateUnit('sunarch', 'f', 30, 1, seconds, { armoryLevel: 1, spread: true });
  const teamRows = UNITS.filter(u => u.tier === MYTH && !u.lbOf && (u.sup || supportFamilies.has(u.id))).map(u => {
    const team = simulateUnit('sunarch', 'f', 30, 1, seconds, { armoryLevel: 1, spread: true, companions: [u.id] });
    const recipe = RECIPES.find(r => r.m === u.id);
    return {
      support: u.id,
      passive: u.pas && u.pas.k,
      seedCount: team.seedCount,
      soloDps: teamBase.dps,
      teamDps: team.dps,
      addedDps: team.dps - teamBase.dps,
      teamDpsPerDefender: team.dpsPerDefender,
      teamDpsPerTile: team.dpsPerOccupiedTile,
      defenders: team.defenders,
      occupiedTiles: team.occupiedTiles,
      unlockStars: null,
      unlockOrbs: MYTHIC_ORB_COST[u.id] ?? 0,
      orbs: u.orbs || 0,
      recipe: recipe ? recipe.need.join('+') : ''
    };
  });
  const nerfReview = Object.entries(previousTuning).map(([id, tuning]) => {
    const current = rows.find(row => row.id === id);
    if (!current) throw new Error('Missing Mythic benchmark row: ' + id);
    const previous = withTuning(id, tuning, () => ({
      singleFruit: run(id, 'f', 1, 1, 1).dps,
      singleVegetable: run(id, 'v', 1, 1, 1).dps,
      bossFruit: run(id, 'f', 1, 1, 1, true).dps,
      bossVegetable: run(id, 'v', 1, 1, 1, true).dps,
      crowdFruit: run(id, 'f', 12, 1, 1).dps,
      crowdVegetable: run(id, 'v', 12, 1, 1).dps,
      level10Fruit: run(id, 'f', 1, 1, 10).dps,
      level10Vegetable: run(id, 'v', 1, 1, 10).dps,
      threeFruit: run(id, 'f', 30, 3, 1, false, true),
      threeVegetable: run(id, 'v', 30, 3, 1, false, true),
      teamPair: simulateUnit('sunarch', 'f', 30, 1, seconds, { armoryLevel: 1, spread: true, companions: ['astro'] }).dps
    }));
    const currentTeamPair = simulateUnit('sunarch', 'f', 30, 1, seconds, { armoryLevel: 1, spread: true, companions: ['astro'] });
    const currentValues = {
      singleFruit: current.singleFruit,
      singleVegetable: current.singleVegetable,
      bossFruit: current.bossFruit,
      bossVegetable: current.bossVegetable,
      crowdFruit: current.crowdFruit,
      crowdVegetable: current.crowdVegetable,
      level10Fruit: current.level10Fruit,
      level10Vegetable: current.level10Vegetable,
      threeFruit: {
        dps: current.threeFruit,
        dpsPerDefender: current.threeFruitPerDefender,
        dpsPerOccupiedTile: current.threeFruitPerTile,
        occupiedTiles: current.threeFruitTiles
      },
      threeVegetable: {
        dps: current.threeVegetable,
        dpsPerDefender: current.threeVegetablePerDefender,
        dpsPerOccupiedTile: current.threeVegetablePerTile,
        occupiedTiles: current.threeVegetableTiles
      },
      teamPair: currentTeamPair.dps
    };
    const changePct = (before: number, after: number) => Math.round((after / before - 1) * 1000) / 10;
    return {
      id,
      seedCount: currentTeamPair.seedCount,
      previous,
      current: currentValues,
      changePct: {
        singleFruit: changePct(previous.singleFruit, currentValues.singleFruit),
        singleVegetable: changePct(previous.singleVegetable, currentValues.singleVegetable),
        bossFruit: changePct(previous.bossFruit, currentValues.bossFruit),
        bossVegetable: changePct(previous.bossVegetable, currentValues.bossVegetable),
        crowdFruit: changePct(previous.crowdFruit, currentValues.crowdFruit),
        crowdVegetable: changePct(previous.crowdVegetable, currentValues.crowdVegetable),
        level10Fruit: changePct(previous.level10Fruit, currentValues.level10Fruit),
        level10Vegetable: changePct(previous.level10Vegetable, currentValues.level10Vegetable),
        threeFruit: changePct(previous.threeFruit.dps, currentValues.threeFruit.dps),
        threeVegetable: changePct(previous.threeVegetable.dps, currentValues.threeVegetable.dps),
        teamPair: changePct(previous.teamPair, currentValues.teamPair)
      }
    };
  });
  expect(rows).toHaveLength(UNITS.filter(u => u.tier === MYTH && !u.lbOf).length);
  for (const row of rows) {
    expect(row.seedCount).toBeGreaterThanOrEqual(5);
    expect([
      row.singleFruit, row.singleVegetable, row.bossFruit, row.bossVegetable, row.crowdFruit,
      row.crowdVegetable, row.level10Fruit, row.level10Vegetable, row.threeFruit, row.threeFruitPerDefender,
      row.threeFruitPerTile, row.threeVegetable, row.threeVegetablePerDefender, row.threeVegetablePerTile
    ].every(Number.isFinite), row.id).toBe(true);
  }
  expect(teamRows.length).toBeGreaterThan(0);
  for (const row of teamRows) {
    expect(row.seedCount).toBeGreaterThanOrEqual(5);
    expect([row.soloDps, row.teamDps, row.addedDps, row.teamDpsPerDefender, row.teamDpsPerTile].every(Number.isFinite), row.support).toBe(true);
  }
  console.log('\nMYTHICBENCH ' + JSON.stringify(rows));
  console.log('\nTEAMSUPPORTBENCH ' + JSON.stringify(teamRows));
  console.log('\nMYTHICNERFREVIEW ' + JSON.stringify(nerfReview));
}, 600000);
