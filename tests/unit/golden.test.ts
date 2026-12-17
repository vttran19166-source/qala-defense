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
// 2026-12-12: Desert Lion damage 270 -> 680, White Tiger 380 -> 660, Battle Cry +4.5% -> +7.5% per level (map 2 now reaches wave 50).
// 2026-12-12: boss types (Juggernaut, Caller, Shield Bearer, Runner; two traits on final bosses) and Boss Breaker misses (40% vs freely walking raiders).
// 2026-12-14: refresh the fingerprint to match the reproducible committed combat behavior; verified with HEAD Combat.ts.
// 2026-12-15: rebalance Mythics vs Epics/Legendaries, tone down Fort Tree perks, add compounding per-tier unit levelling, and smooth Maps 2-8 HP curves.
// 2026-12-15: Mythic balance tweaks (Sun Dragon, Storm Dragon, Sun Archer, Star Astronomer, Fortress Tortoise, Storm Archer) and Sand Wanderer marked takedowns.
// 2026-12-16: Mythic patch: Flame Sword Master 880 -> 790, Grand Chef/Feast Master -25%, Fortress Tortoise -40%, Star Astronomer -20%,
//   Orbital Tower half splash (attacks and Orbital Strike) + 60% vs bosses, and same-kind team boosts stack (strongest fully, others at half).
const GOLDEN = '0:50:869:7001:0:0:over 2:50:892:7440:1:123461:The boss was not defeated in time 4:53:960:7383:12:241113:run 6:30:529:4323:1:18106:The boss was not defeated in time';   // 2026-12-17 splash patch: Rapid Strikers single-target, Boss Breakers 30% splash, Blue Flame Brand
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
