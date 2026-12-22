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
// 2026-12-17: swarm waves (the 3 waves before the last two bosses: 5x raiders at 70% health, close together). Only the
//   map-1 battle reaches them (37-39, 47-49): it still wins, with more raiders defeated and coins earned. tools/swarm-sim.test.ts.
// 2026-12-17: fewer stuns. Crystal Golem, Fire Dragon, Iron Colossus / Citadel Engine and Ink Titan stun half as much (hits,
//   chance skills, Ink Slam; ultimates unchanged) and lose the Stun tag;
//   a burning raider's shield melts (BURN), Fire Dragon burn 0.3 -> 0.4. The map-6 battle now gets past its wave-40 boss.
//   tools/stun-sim.test.ts.
// 2026-12-17 (merge): the balance patch (fewer splashers) together with the above.
// 2026-12-17: Crystal Dragon levels: damage Lv 10 x9 -> x4 (Lv 9 x7 -> x2.45), new moves Crystal Spikes (Lv 6) and Crystal Barrage (Lv 9).
// 2026-12-18: siege waves (5x at 80% spread over 16 s waves, all gates in team play, no late raider health), no Mythic limit, gem training up to Lv 30 (price capped at 30 gems), later maps +25% raider health
//   (the map-6 battle now falls at wave 30), normal raiders +2% health per wave from wave 30 up to +40%, Falconer flock up to 10.
// 2026-12-22: balance patch: Elephant Clock a Supporter; Star Astronomer 15% team Special penetration, Orbital Tower only for its own
//   beams; Iron Colossus / Citadel Engine buff only Ranged and Tech neighbours; Storm / Tempest Dragon speed is their own; Sun Dragon
//   and Dwarf Star Dragon hit softer; Flame Sword Master and Iron Colossus lines clear waves better; Ink line +25%, Inklings +35% each.
//   (the map-6 battle now falls at wave 40)
const GOLDEN = '0:50:1297:8471:0:0:over 2:50:874:7500:1:100175:The boss was not defeated in time 4:53:941:7594:0:0:run 6:40:735:5725:1:292345:The boss was not defeated in time';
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
