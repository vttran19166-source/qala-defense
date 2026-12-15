/* Roster benchmark: source-combat DPS across rarity, target class, boss status, Armory and board investment.
   Unlock prices, Mythic orbs, recipes and board slots are reported beside damage; they are not interchangeable costs. */
import { expect, it } from 'vitest';
import { ROLE, UNITS } from '../src/core/game';
import { growthEndpoints, simulateUnit } from './balance-bench-support';

const seconds = 30;
const run = (id: string, cls: 'f' | 'v', crowd: number, copies: number, armoryLevel: number, boss = false, spread = false) =>
  simulateUnit(id, cls, crowd, copies, seconds, { armoryLevel, boss, spread });

it('benchmarks every roster unit across resistances, bosses, Armory levels and board investment', () => {
  const rows = UNITS.filter(u => !u.lbOf).map(u => {
    const id = u.id;
    const fruit = run(id, 'f', 1, 1, 1);
    const vegetable = run(id, 'v', 1, 1, 1);
    const fruitBoss = run(id, 'f', 1, 1, 1, true);
    const vegetableBoss = run(id, 'v', 1, 1, 1, true);
    const fruitCrowd = run(id, 'f', 12, 1, 1);
    const vegetableCrowd = run(id, 'v', 12, 1, 1);
    const armory10Fruit = run(id, 'f', 1, 1, 10);
    const armory10Vegetable = run(id, 'v', 1, 1, 10);
    const threeFruit = run(id, 'f', 30, 3, 1, false, true);
    const threeVegetable = run(id, 'v', 30, 3, 1, false, true);
    return {
      id,
      name: u.name,
      tier: u.tier,
      role: ROLE[id] || '',
      seedCount: fruit.seedCount,
      teamOnly: !!u.team,
      summoned: !!u.summon,
      fruit: fruit.dps,
      vegetable: vegetable.dps,
      fruitBoss: fruitBoss.dps,
      vegetableBoss: vegetableBoss.dps,
      fruitCrowd: fruitCrowd.dps,
      vegetableCrowd: vegetableCrowd.dps,
      armory10Fruit: armory10Fruit.dps,
      armory10Vegetable: armory10Vegetable.dps,
      threeFruit,
      threeVegetable,
      unlockStars: fruit.unlockStars,
      orbs: u.orbs || 0,
      recipe: fruit.recipe,
      growth: growthEndpoints(id)
    };
  });
  expect(rows).toHaveLength(UNITS.filter(u => !u.lbOf).length);
  for (const row of rows) {
    expect(row.seedCount).toBeGreaterThanOrEqual(5);
    expect([
      row.fruit, row.vegetable, row.fruitBoss, row.vegetableBoss, row.fruitCrowd, row.vegetableCrowd,
      row.armory10Fruit, row.armory10Vegetable, row.threeFruit.dps, row.threeVegetable.dps
    ].every(Number.isFinite), row.id).toBe(true);
  }
  console.log('\nROSTERBENCH ' + JSON.stringify(rows));
}, 600000);
