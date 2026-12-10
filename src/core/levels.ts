/* Account levels (design doc "Limit Break, Red Sands and account levels").
   Earned only by playing: XP per wave reached, a bonus for clearing a level, a bigger one the first time,
   doom maps ×1.5. Level n to n+1 needs 400 + 100 × n XP; the level runs from 1 to 60. Pure: no DOM. */

export const MAX_LEVEL = 60;
export const RED_SANDS_LEVEL = 15;   // Red Sands opens here (also needs the first doom map cleared)

export const XP = { perWave: 10, clear: 100, firstClear: 300, doomMult: 1.5 } as const;

/** XP needed to go from level n to n + 1 */
export const xpNeed = (n: number) => 400 + 100 * n;

/** total XP needed to reach level L from level 1 */
export const xpTotalFor = (L: number) => { let t = 0; for (let n = 1; n < L; n++) t += xpNeed(n); return t; };

/** level, XP into that level, and XP needed for the next one */
export function levelInfo(totalXp: number): { lv: number; into: number; need: number; max: boolean } {
  let lv = 1, left = Math.max(0, Math.floor(totalXp || 0));
  while (lv < MAX_LEVEL && left >= xpNeed(lv)) { left -= xpNeed(lv); lv++; }
  const max = lv >= MAX_LEVEL;
  return { lv, into: max ? 0 : left, need: max ? 0 : xpNeed(lv), max };
}

/** XP for one battle */
export function battleXp(b: { wave: number; won: boolean; firstClear: boolean; doom: boolean }): number {
  let x = Math.max(0, b.wave) * XP.perWave + (b.won ? XP.clear : 0) + (b.won && b.firstClear ? XP.firstClear : 0);
  if (b.doom) x *= XP.doomMult;
  return Math.round(x);
}

export interface LevelReward { stars: number; orbs: number; notes: string[] }
/** what reaching `lv` gives */
export function rewardFor(lv: number): LevelReward {
  const r: LevelReward = { stars: 50, orbs: lv % 5 === 0 ? 10 : 0, notes: [] };
  if (lv === 10) r.notes.push('a level badge on your team-lobby name');
  if (lv === RED_SANDS_LEVEL) r.notes.push('Red Sands opens once the first doom map is cleared (coming soon)');
  if (lv === 30 || lv === 40 || lv === 50) r.notes.push('a new desert board look (coming soon)');
  if (lv === MAX_LEVEL) r.notes.push('a gold name in team lobbies');
  return r;
}
