/* Monthly Raid: one giant Raid Boss shared by every player on the server. Each month (from the 21st, 00:00 Cairo
   time) a new one appears with one health bar for everyone; every raid battle by anyone chips away at it.
   A raid battle: 10 quick waves to build an army, then the Raid Boss for 90 seconds. It never dies inside a battle:
   the damage dealt to it is sent to the server and added to the shared total. 2 raid battles a day per account,
   separate from the 5 normal battles. Rewards: everyone who played a raid battle that month gets a reward at each shared
   milestone (10, 20 and 40 million damage); everyone who played at least 3 raid battles gets the Caravan Trader once the
   community defeats the boss (50 million). A boss that survives its month is simply replaced: the next month is a fresh try. Pure: no DOM. Used by the game and the server. */
import type { Level } from './types';

/** the first raid opens on Monday 21 December 2026, 00:00 Cairo time (UTC+2) */
const FIRST = { y: 2026, m: 11, d: 21 };
const CAIRO = 2 * 3600e3;
const DAY = 86400e3, WEEK = 7 * DAY;
/** start of raid month n (0 = the first raid) */
export const raidStart = (n: number) => Date.UTC(FIRST.y, FIRST.m + n, FIRST.d) - CAIRO;

export const RAID_PER_DAY = 2;            // raid battles per account per day (Cairo day), separate from the 5 battles
export const RAID_NEED = 3;               // raid battles in a month needed for the reward
export const RAID_WAVES = 11;             // 10 build-up waves, then the Raid Boss
export const RAID_BOSS_TIME = 90;         // seconds the Raid Boss stays in a battle
export const RAID_BOSS_HP = 1e13;         // inside a battle it can't die: the real health is the shared total
/** for rules that use a share of a boss's health (Samurai, Falconer's Talons, Juggernaut's small hits): a normal late boss */
export const RAID_REF_HP = 2e6;
export const RAID_MIN_MS = 55e3;          // a battle can't be reported faster than this (about 290 game seconds; at 3× speed about 65 s)
/** shared health of one month's Raid Boss (Dec 2026: 50 million so a small group of friends can defeat it in a month) */
export const RAID_HP = 5e7;   // raid-sim: about 0.1M per battle at account level 1, 0.6M at level 8, 2.2M at level 10
/** the most damage one raid battle can report (about 2× the best simulated level-10 battle; anything above is cut) */
export const RAID_MAX_DMG = 1e7;
/** shared milestones: when the community's total damage passes `at`, everyone who played a raid battle that month gets the reward
   (stars and orbs go into the player's progress, red orbs are kept on the server) */
export interface RaidMilestone { at: number; stars?: number; orbs?: number; red?: number }
export const RAID_MILESTONES: readonly RaidMilestone[] = [{ at: 1e7, stars: 200 }, { at: 2e7, orbs: 20 }, { at: 4e7, red: 10 }];
export const milestoneText = (m: RaidMilestone) => m.stars ? m.stars + ' stars' : m.orbs ? m.orbs + ' orbs' : m.red + ' red orbs';
export const RAID_REWARD = 'caravan';
export const RAID_TRAITS = ['jug', 'shield', 'call', 'run'];   // the trait changes every week of the month

/** the raid month a moment falls in: n < 0 before the first raid */
export function raidSeason(now: number) {
  let n = -1;
  if (now >= raidStart(0)) { n = 0; while (now >= raidStart(n + 1)) n++; }
  const start = raidStart(Math.max(0, n)), end = raidStart(Math.max(0, n) + 1);
  return { n, open: n >= 0, start, end, opensIn: n < 0 ? start - now : 0, endsIn: n >= 0 ? end - now : 0 };
}
/** the Raid Boss's trait this week */
export function raidTrait(now: number) {
  const s = raidSeason(now); return RAID_TRAITS[Math.floor(Math.max(0, now - s.start) / WEEK) % RAID_TRAITS.length];
}
/** the Cairo calendar day (raid battles reset at midnight Cairo time) */
export const raidDay = (now: number) => new Date(now + CAIRO).toISOString().slice(0, 10);
/** stars for one raid battle: 20 for taking part, plus 1 for every 100,000 damage (up to 60 more) */
export const raidStars = (dmg: number) => 20 + Math.min(60, Math.floor(Math.max(0, dmg) / 1e5));

/** the level record for a raid battle (raider kinds and colours borrow Oasis Gate's row) */
export const RAID_LEVEL: Level = { name: 'Monthly Raid', waves: RAID_WAVES, hp: 14, cap: 100, spd: 1, units: 25, raid: 1,
  hint: 'Build fast: after 10 waves the Raid Boss stays for 90 seconds. Every bit of damage counts for everyone' };
export const RAID_BASE = 0;
