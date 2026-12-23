/* The shared context every game system gets (X). Created once per battle in makeGame.
   - battle values: the game state g, the seeded random generator, level, players
   - cp / curM: the player whose turn it is inside the rules (team play runs each player's part in turn)
   - helpers: perks, ownership, unit levels, raider health per wave
   - the functions systems call across each other (targeting, combat, waves, ...) */
import type { Game, Level, Rnd, Unit, Enemy, Cell, GameOptions, Fx } from './types';

export interface MetaState { lv: Record<string, number>; pk: Record<string, number>; own: Set<string> | null; name: string; lbu: Set<string>; sig: Set<string> }

export interface GameCtx {
  /** Ronin: draws an awakened sword he does not hold yet (Upgrades.ts) */
  drawAwake: (c: Cell, u: Unit, cx: number, cy: number) => void;
  g: Game; rnd: Rnd; li: number; L: Level; NP: number; TEAM: boolean; TH: number; /** boss health against normal raiders' for this team size (game.ts TEAM_LIFE) */ TB: number;
  metas: MetaState[]; opts: GameOptions;
  cp: number; curM: number;
  /** does the current player own this Mythic line's signature item (data.ts SIGS)? */
  sig(id: string): boolean;
  /** count something for a player's Weekly Challenges (weekly.ts): g.pl[p].wk[key] += n (p: the current player) */
  tally(key: string, n?: number, p?: number): void;
  /** battle log: damage really dealt by a unit (id) and whether it defeated the raider; g.dlog[player][id] = [damage, defeated] */
  dealt(id: string, dmg: number, kill: boolean, p?: number): void;
  /** battle log: keeps the fullest the road got in every wave (g.roadPk, % of its limit) */
  roadFill(): void;
  withP<T>(p: number, f: () => T): T;
  owns(id: string): boolean;
  P(k: string): number; Pmax(k: string): number; pk: Record<string, number>;
  /** the player a tile fights for (the Dragon Perch: who closed the Triple Bond) */
  own(i: number): number;
  /** tile of this player's strongest defender (Stats), or the strongest of the tiles given; -1: none */
  strongest(p: number, among?: number[]): number;
  inZone(i: number): boolean; each(f: () => void): void; ulv(u: Unit): number; hpFor(w: number): number;

  /** Rope Archer (Combat): ties a raider and its nearest ones together, n in all */ tie(first: Enemy, n: number, t: number, r: number): number;
  // Targeting
  live(): Enemy[];
  near(x: number, y: number, r: number): Enemy[];
  neigh(i: number): number[];
  // Summoning
  placeUnit(u: number): number;
  randomOfTier(t: number): number;
  hasRoom(u: number): boolean;
  spawnD(): number;
  busy(c: Cell | null | undefined): boolean;
  zoneHasEmpty(): boolean;
  zoneHasEmpty(): boolean;
  // Stats
  refreshAuras(): void;
  // Combat
  stackKill(c: Cell, u: Unit): void;
  hit(e: Enemy, dmg: number, u: Unit | Partial<Unit>, st?: any, hpPct?: number): void;
  slowE(e: Enemy, f: number, t: number): void;
  stunE(e: Enemy, t: number): void;
  area(x: number, y: number, r: number, dmg: number, u: Unit, st?: any): void;
  chain(first: Enemy, n: number, dmg: number, f0: number, u: Unit, col?: string): void;
  shot(u: Unit, cx: number, cy: number, e: Enemy, big?: boolean): void;
  special(u: Unit, c: Cell, cx: number, cy: number, best: Enemy, dmg: number): void;
  ultimate(u: Unit, c: Cell, cx: number, cy: number, best: Enemy, dmg: number): void;
  runCasts(dt: number): void;
  /** Blue Flame Chain Reaction: a marked raider fell */
  flameDeath(e: Enemy): void;
  /** a raider fell: it feeds the Ink Kraken's pool and the Prism Crystal Dragon's crystals */
  lockHit(L: any): void; feed(e: Enemy): void; bloomFx(p: any, k: number, big: number): void; surge(x: number, y: number, r: number): void;
  /** false when the defender found nothing to shoot */
  fire(c: Cell, i: number): boolean;
  fireAll(dt: number): void;
  SWU: number; MIDU: number;
  swordUnit(u: Unit, n: number): Unit; midUnit(u: Unit): Unit;
  // Waves
  startWave(): void; markTile(p: number): void; doomTick(dt: number): void; nextWave(): void;
  moveEnemies(dt: number): void; mirrorStep(dt: number): void; bossTick(dt: number): void;
}
export type { Fx };
