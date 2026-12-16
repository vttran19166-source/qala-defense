/* Weekly Challenges: every week (Saturday 00:00 Cairo time to the next Saturday) everyone gets the same three
   challenges, one easy, one medium and one hard, built on the game's own mechanics: merging, forging Mythics, tap
   skills, the roulette, bosses and shields. Each pays once (the server keeps the claims); all three earn a bonus.
   Progress is counted during battles (g.pl[p].wk, see X.tally) and added to the player's progress when a battle ends.
   Pure: no DOM. Used by the game, the UI and the server. */

const CAIRO = 2 * 3600e3;   // the same fixed Cairo offset as the Monthly Raid (raid.ts)
const DAY = 86400e3, WEEK = 7 * DAY;
/** week 0 starts on Saturday 12 December 2026, 00:00 Cairo time */
export const WEEK0 = Date.UTC(2026, 11, 12) - CAIRO;
/** the challenge week a moment falls in */
export const weekOf = (now: number) => Math.floor((now - WEEK0) / WEEK);
/** when week n ends (the next Saturday, 00:00 Cairo) */
export const weekEnd = (n: number) => WEEK0 + (n + 1) * WEEK;

export type ChallengeLevel = 0 | 1 | 2;   // easy, medium, hard
/** a counter the game keeps during a battle. 'forge:<id>' counts one Mythic; 'waveMax' keeps the highest wave, the rest add up */
export interface Challenge { lvl: ChallengeLevel; kind: string; key: string; n: number; text: string }

/** 'forgeMine' is turned into one of the player's own Mythics (mineFor), so nobody gets a challenge they can't do */
export const POOL: readonly Challenge[] = [
  // easy: about one battle (targets checked with tools/weekly-sim.test.ts: a bot playing every map at levels 1, 4 and 8)
  { lvl: 0, kind: 'merge', key: 'merge', n: 30, text: 'Merge 30 times' },
  { lvl: 0, kind: 'skill', key: 'tap', n: 25, text: 'Use tap skills 25 times' },
  { lvl: 0, kind: 'luck', key: 'roul', n: 3, text: 'Win 3 roulette spins' },
  { lvl: 0, kind: 'boss', key: 'boss', n: 4, text: 'Defeat 4 bosses' },
  { lvl: 0, kind: 'forge', key: 'forge', n: 3, text: 'Forge 3 Mythics' },
  { lvl: 0, kind: 'win', key: 'waveMax', n: 20, text: 'Reach wave 20 in one battle' },
  // medium: a few battles with a plan
  { lvl: 1, kind: 'forge', key: 'forgeMine', n: 3, text: 'Forge {m} 3 times' },
  { lvl: 1, kind: 'merge', key: 'mergeLeg', n: 4, text: 'Merge up to Legendary 4 times' },
  { lvl: 1, kind: 'shield', key: 'shield', n: 60, text: 'Break 60 raider shields' },
  { lvl: 1, kind: 'skill', key: 'tap', n: 80, text: 'Use tap skills 80 times' },
  { lvl: 1, kind: 'boss', key: 'boss', n: 10, text: 'Defeat 10 bosses' },
  { lvl: 1, kind: 'luck', key: 'roul', n: 8, text: 'Win 8 roulette spins' },
  { lvl: 1, kind: 'win', key: 'win', n: 3, text: 'Win 3 battles' },
  // hard: a real effort across the week (35 battles)
  { lvl: 2, kind: 'forge', key: 'forge', n: 15, text: 'Forge 15 Mythics' },
  { lvl: 2, kind: 'forge', key: 'forgeMine', n: 6, text: 'Forge {m} 6 times' },
  { lvl: 2, kind: 'merge', key: 'mergeLeg', n: 10, text: 'Merge up to Legendary 10 times' },
  { lvl: 2, kind: 'boss', key: 'boss', n: 20, text: 'Defeat 20 bosses' },
  { lvl: 2, kind: 'win', key: 'waveMax', n: 35, text: 'Reach wave 35 in one battle' },
  { lvl: 2, kind: 'shield', key: 'shield', n: 180, text: 'Break 180 raider shields' },
];

export interface Reward { stars?: number; orbs?: number; red?: number }
/** easy, medium, hard, then the bonus for all three (index 3) */
export const WEEKLY_REWARDS: readonly Reward[] = [{ stars: 150 }, { orbs: 10 }, { red: 3 }, { stars: 200, orbs: 5 }];
export const BONUS = 3;
export const rewardText = (r: Reward) => [r.stars && r.stars + ' stars', r.orbs && r.orbs + ' orbs', r.red && r.red + ' red orbs'].filter(Boolean).join(' + ');

/** a small seeded random generator, so every device and the server agree on a week's challenges */
function rng(seed: number) {
  let a = (seed * 2654435761 + 0x9e3779b9) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** week n's three challenges (easy, medium, hard): three different kinds, at most one 'forge one of your Mythics' */
export function weekChallenges(n: number): Challenge[] {
  const r = rng(n + 1), out: Challenge[] = [];
  for (const lvl of [0, 1, 2] as const) {
    const list = POOL.filter(c => c.lvl === lvl && !out.some(o => o.kind === c.kind));
    out.push(list[Math.floor(r() * list.length)]);
  }
  return out;
}
/** the Mythic a player's 'forge one of your Mythics' challenge uses this week: picked from the Mythics they own,
    the same all week (null: owns none, so it becomes 'forge any Mythic') */
export function mineFor(n: number, ownedMythics: readonly string[], name = ''): string | null {
  if (!ownedMythics.length) return null;
  const list = [...ownedMythics].sort();
  let h = n * 31; for (const ch of name) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
/** the counter a challenge reads, once 'forgeMine' is resolved */
export const counterKey = (c: Challenge, mine: string | null) => c.key === 'forgeMine' ? (mine ? 'forge:' + mine : 'forge') : c.key;
/** add one battle's counters to the week's: the highest wave is kept, everything else adds up */
export function addCounts(into: Record<string, number>, add: Record<string, number>) {
  for (const [k, v] of Object.entries(add)) {
    const x = Number(v) || 0; if (x <= 0) continue;
    into[k] = k === 'waveMax' ? Math.max(into[k] || 0, x) : (into[k] || 0) + x;
  }
  return into;
}
/** what one battle adds for a player: the counters kept in the battle (S.wk), the Mythics forged (S.fg: each one and
    all together), a win, and the highest wave reached */
export function battleCounts(S: { wk?: Record<string, number>; fg?: Record<string, number> } | null | undefined, won: boolean, wave: number) {
  const out: Record<string, number> = { ...(S && S.wk || {}) };
  let all = 0;
  for (const [id, v] of Object.entries(S && S.fg || {})) { const x = Number(v) || 0; if (x > 0) { out['forge:' + id] = (out['forge:' + id] || 0) + x; all += x; } }
  if (all) out.forge = (out.forge || 0) + all;
  if (won) out.win = (out.win || 0) + 1;
  if (wave > 0) out.waveMax = Math.max(out.waveMax || 0, wave);
  return out;
}
