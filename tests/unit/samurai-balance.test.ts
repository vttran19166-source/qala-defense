import { describe, expect, it } from 'vitest';
import { makeGame, NCELLS, LOOP, UNITS, UIDX, cellCenter, pathPos } from '../../src/core/game';
import type { Enemy, Meta } from '../../src/core/types';
import { cell } from './helpers';

function attackSamurai(cls: string, boss: boolean, random: () => number, mana = 0, shield = '', meta: Meta = {}) {
  const g = makeGame(0, random, meta);
  const range = UNITS[UIDX('lance')].range;
  let nearest = { i: 0, d: 0, distance: Infinity };
  for (let i = 0; i < NCELLS(); i++) {
    const [cx, cy] = cellCenter(i);
    for (let d = 0; d < LOOP; d += 1) {
      const [x, y] = pathPos(d), distance = (x - cx) ** 2 + (y - cy) ** 2;
      if (distance < nearest.distance) nearest = { i, d, distance };
    }
  }
  if (nearest.distance > range * range) throw new Error('No board tile is in Samurai range of the road');
  const defender = cell('lance', 1);
  defender.mana = mana;
  g.cells[nearest.i] = defender;
  const e: Enemy = {
    id: 1, d: nearest.d, hp: 10000, max: 10000, spd: 0, boss, kind: 0, cls,
    v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0,
    ...(shield ? { sh: shield, shN: 10 } : {})
  };
  g.enemies = [e];
  g.wave = 1;
  g.spawnLeft = 0;
  g.update(0.025);
  return {
    hp: e.hp,
    shieldHits: e.shN,
    specialFired: g.cells[nearest.i]!.sp > 0,
    events: g.events
  };
}

describe('Samurai percentage damage', () => {
  it('applies resistance to flat damage, then adds the 3% passive', () => {
    const fruit = attackSamurai('f', false, () => 0.99);
    const vegetable = attackSamurai('v', false, () => 0.99);
    expect(fruit.specialFired).toBe(false);
    expect(vegetable.specialFired).toBe(false);
    expect(fruit.hp).toBeCloseTo(9289.6, 6);
    expect(vegetable.hp).toBeCloseTo(9449.2, 6);
  });

  it('deals the documented full 10% Iaijutsu share to normal fruit and vegetable raiders', () => {
    const fruit = attackSamurai('f', false, () => 0);
    const vegetable = attackSamurai('v', false, () => 0);
    expect(fruit.specialFired).toBe(true);
    expect(vegetable.specialFired).toBe(true);
    expect(fruit.hp).toBeCloseTo(8360.64, 6);
    expect(vegetable.hp).toBeCloseTo(8504.28, 6);
  });

  it('applies the 1% boss passive after resistance and the full 3% boss Iaijutsu share', () => {
    const fruitNoProc = attackSamurai('f', true, () => 0.99);
    const vegetableNoProc = attackSamurai('v', true, () => 0.99);
    const fruitProc = attackSamurai('f', true, () => 0);
    const vegetableProc = attackSamurai('v', true, () => 0);
    expect(fruitNoProc.specialFired).toBe(false);
    expect(vegetableNoProc.specialFired).toBe(false);
    expect(fruitProc.specialFired).toBe(true);
    expect(vegetableProc.specialFired).toBe(true);
    expect(fruitNoProc.hp).toBeCloseTo(9284.4, 6);
    expect(vegetableNoProc.hp).toBeCloseTo(9592.2, 6);
    expect(fruitProc.hp).toBeCloseTo(9005.868, 6);
    expect(vegetableProc.hp).toBeCloseTo(9304.434, 6);
  });

  it('applies the global boss-damage modifier to percentage damage after its calculation', () => {
    const result = attackSamurai('f', true, () => 0, 0, '', { pk: { bossdmg: 1 } });
    expect(result.hp).toBeCloseTo(8947.5854448, 5);
  });

  it('keeps Thousand Cuts percentage damage independent and applies it after its flat hit', () => {
    const fruit = attackSamurai('f', false, () => 0.99, 90);
    const vegetable = attackSamurai('v', false, () => 0.99, 90);
    const fruitBoss = attackSamurai('f', true, () => 0.99, 90);
    const vegetableBoss = attackSamurai('v', true, () => 0.99, 90);
    for (const result of [fruit, vegetable, fruitBoss, vegetableBoss]) {
      expect(result.specialFired).toBe(false);
      expect(result.events).toContain('ult:Thousand Cuts');
    }
    expect(fruit.hp).toBeCloseTo(5040.38656, 5);
    expect(vegetable.hp).toBeCloseTo(6300.20512, 5);
    expect(fruitBoss.hp).toBeCloseTo(4010.75064, 5);
    expect(vegetableBoss.hp).toBeCloseTo(6611.84532, 5);
  });

  it('lets a matching Physical shield block the flat, passive, special and ultimate damage', () => {
    const result = attackSamurai('f', true, () => 0, 90, 'p');
    expect(result.specialFired).toBe(true);
    expect(result.events).toContain('ult:Thousand Cuts');
    expect(result.hp).toBe(10000);
    expect(result.shieldHits).toBe(6);
  });
});
