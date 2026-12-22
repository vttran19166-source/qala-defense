/* Red Sands (design doc "Limit Break, Red Sands and account levels"): an endless survival map, played once a day,
   the only source of red orbs. Raiders start as strong as wave 15 and grow faster later; every 10 waves another
   modifier joins and they stack. The payout counts the wave reached. Pure: no DOM. Used by the game and the server. */
import type { Level } from './types';

/** the level record for Red Sands (endless: the last wave is never reached) */
export const RED_SANDS: Level = { name: 'Red Sands', waves: 1e9, hp: 10, cap: 90, spd: 1.2, endless: 1, ft: 1, units: 22, hint: 'Mixed raiders and doom tiles: keep empty tiles to move to' };
/** per-level tables (raider kinds, stone and splitter chances) borrow this normal level's row */
export const RS_BASE = 4;
export const RS_THEME = 5;                 // the red sky of Ember Wadi
export const RS_START = 14;                // wave 1 of Red Sands is as strong as wave 15 of a normal level
export const RS_FIRST_DOOM = 4;            // Iron Citadel: must be cleared before Red Sands opens

/** the modifiers in force on a wave (they stack) */
export function rsMods(wave: number) {
  return {
    fast: wave >= 10 ? 1.15 : 1,            // raiders walk 15% faster
    splitX: wave >= 20 ? 2 : 1,             // splitters twice as common, from the first wave of each set
    bossStun: wave >= 30 ? 0.5 : 1,         // bosses shrug off half of every stun
    roulette: wave >= 40 ? 1 : 0,           // roulette costs 1 more gem
    doom: wave >= 50 ? 6 : 0,               // doom tile marks during bosses (every 6 game seconds)
  };
}
export const RS_MOD_LIST: [number, string][] = [
  [10, 'Raiders walk 15% faster'], [20, 'Splitters are twice as common'], [30, 'Bosses shrug off half of every stun'],
  [40, 'Roulette costs 1 more gem'], [50, 'Doom tile marks during bosses'], [60, 'Raider health grows faster every wave']
];

/** health growth per wave in Red Sands: normal 10% up to wave 40, 12% after, 14% from wave 60 */
export const rsGrowth = (w: number) => (w <= 40 ? 1.10 : w < 60 ? 1.12 : 1.14);

/** red orbs for the wave reached */
export function redOrbsFor(wave: number): number {
  const T: [number, number][] = [[80, 18], [70, 14], [60, 10], [50, 7], [40, 4], [30, 3], [20, 1]];
  if (wave > 80) return 18 + 5 * Math.floor((wave - 80) / 10);
  for (const [w, n] of T) if (wave >= w) return n;
  return 0;
}

/** fastest possible pace: a wave is 20 game seconds, the game runs at 1.5× and 3× speed at most (plus slack) */
export const RS_MIN_MS_PER_WAVE = 20 / (1.5 * 3) * 1000 * 0.8;
