/* Golden test: four scripted battles must end with exactly the same numbers as the original
   JavaScript game. If balance or combat changes by accident, this fails. If a change is on purpose,
   update GOLDEN and say why in the commit. */
import { describe, it, expect } from 'vitest';
import { makeGame, UNITS } from '../../src/core/game';
import { rng, idx, cell } from './helpers';

// 2026-12-10: Sun Archer's tap skill changed from Solar Flare (4x to every raider) to Sunrise Call (+50% attack
// speed for it and its 4 neighbours). tools/golden-check.test.ts proves this is the only change.
// Updated 2026-12: shields + split penetration; then the Samurai boss nerf (1%/3% of current HP on bosses),
// Falconer Talons, Elite Forge (Epic/Legendary instead of Mythic) and uncapped Treasury Might.
const GOLDEN = '0:50:875:7196:0:0:over 2:40:707:6082:1:1875:The boss was not defeated in time 4:50:910:7900:1:1103973:run 6:30:538:4616:1:141434:The boss was not defeated in time';
const roster = ['blaze', 'storm', 'sunarch', 'xbow', 'lava', 'crystal', 'clock', 'roc', 'dragon', 'tiger', 'rifle', 'pc', 'lance', 'master', 'musket', 'tv', 'lion', 'jewel'];

function battle(li: number, seed: number) {
  const g = makeGame(li, rng(seed));
  roster.forEach((id, i) => { g.cells[i] = cell(id, UNITS[idx(id)].tier >= 5 ? 1 : 3); });
  let steps = 0;
  while (!g.over && g.t < 1500) { g.update(0.075); steps++; if (steps % 40 === 0) for (let i = 0; i < 18; i++) if (g.canAct(i)) g.act(i); }
  return [li, g.wave, g.kills, Math.round(g.coins), g.enemies.length, Math.round(g.enemies.reduce((a, e) => a + e.hp, 0)), g.over ? g.reason || 'over' : 'run'].join(':');
}

describe('battle simulation', () => {
  it('matches the original game exactly (balance unchanged)', () => {
    const fp = [[0, 11], [2, 23], [4, 37], [6, 51]].map(([li, s]) => battle(li, s)).join(' ');
    expect(fp).toBe(GOLDEN);
  }, 30000);
});
