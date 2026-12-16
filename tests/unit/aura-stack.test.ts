/* Team boosts of the same kind stack: the strongest counts fully, every other Mythic line adds half its value.
   Copies of the same Mythic (or its Limit Break) count once. */
import { describe, it, expect } from 'vitest';
import { makeGame } from '../../src/core/game';
import { rng, cell } from './helpers';

function auraWith(ids: string[]) {
  const g = makeGame(0, rng(1));
  ids.forEach((id, i) => { g.cells[i] = cell(id, 1); });
  g.update(0.01);
  return g.aura;
}

describe('team boost stacking', () => {
  it('one source gives its full value', () => {
    expect(auraWith(['astro']).allSpd).toBeCloseTo(0.12);
  });
  it('a second, weaker source of the same kind adds half', () => {
    expect(auraWith(['astro', 'stormdrg']).allSpd).toBeCloseTo(0.12 + 0.04);
    expect(auraWith(['stormdrg', 'astro']).allSpd).toBeCloseTo(0.16);
  });
  it('two copies of the same Mythic do not stack', () => {
    expect(auraWith(['astro', 'astro']).allSpd).toBeCloseTo(0.12);
  });
});
