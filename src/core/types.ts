/* Data model for the game rules. Everything the UI, renderer, network code and tests
   read from the simulation is described here, so a typo in a field name is a compile error. */

export type FamilyId = 'blade' | 'shot' | 'beast' | 'elem' | 'tech' | 'myth' | string;
export type DamageType = 'p' | 's' | 'b';

/** Special attack that can trigger on a hit (chance c). */
export interface UnitSpecial { n: string; c?: number; k: string; d?: string; r?: number; m?: number; [extra: string]: any }
/** Ultimate: fills a gauge (g hits), then fires. */
export interface UnitUlt { n: string; d: string; g: number; k: string; [extra: string]: any }
/** Tap skill. free: no cost, cd: cooldown in seconds. */
export interface UnitAct { n: string; d: string; k: string; free?: number; cd?: number; cost?: number; [extra: string]: any }
/** Crystal Dragon style gem levelling: success chance per step, damage multiplier per level, looks per stage. */
export interface GemLevels { max: number; cost: number; rate: number[]; mul: number[]; stages: Partial<Unit>[] }
/** Kill stacking that ends in a transformation (Sand Wanderer -> Sand King). */
export interface KillStack { per?: number; max?: number; range?: number; splash?: number; name?: string; [extra: string]: any }

export interface Unit {
  id: string; name: string; fam: FamilyId; tier: number;
  dmg: number; rate: number; range: number;
  melee?: boolean | number; proj?: string; splash?: number; /** share of the normal splash damage (Orbital Tower: half) */ splashF?: number; chain?: number;
  stun?: number[]; slow?: number[]; burn?: number[]; brk?: number[]; bossPct?: number[];
  boss?: number; team?: number; heads?: number; soak?: number[]; coin?: number[]; drip?: number[]; raid?: number; grow?: number; cnt?: number; sup?: unknown; summon?: unknown; swords?: unknown;
  sp?: UnitSpecial; pas?: { k?: string; d?: string; [extra: string]: any }; ult?: UnitUlt; act?: UnitAct; lbAct?: UnitAct;
  orbs?: number; lvId?: string; info?: string;
  gl?: GemLevels; glU?: Unit[];
  stack?: KillStack; tfU?: Unit;
  /** its own Physical / Special penetration (Heavy Rifleman / Orbital Tower): share of that resistance its hits ignore */ penP?: number; penS?: number;
  [extra: string]: any;
}

export interface Recipe { m: string; need: string[]; easy?: number; grow?: number }

export interface Level {
  name: string; waves: number; hp: number; spd: number; cap: number;
  /** unit limit per player: defenders on the field, every unit counts as 1 */
  units?: number;
  hint?: string;
  /** Monthly Raid battle (see ./raid.ts); rt: this week's Raid Boss trait */
  raid?: number; rt?: string;
  bossX?: number; doom?: number; ft?: unknown;
  [extra: string]: any;
}

export interface Enemy {
  id: number; d: number; hp: number; max: number; spd: number;
  boss: boolean; kind: number; v: number; cls?: string;
  slowT: number; slowF: number; stunT: number; hitT: number;
  burnT?: number; /** burn time left before the next shield hit melts (BURN.melt) */ melt?: number; brkT?: number; chipT?: number; chipV?: number; split?: number; mini?: number; sw?: number;   // sw: part of a swarm wave (data.ts SWARM)
  wMark?: number; wMarks?: { c: Cell; until: number }[]; wDone?: number;
  [extra: string]: any;
}

/** A defender stack standing on one board tile. u = index into UNITS, n = how many. */
export interface Cell {
  u: number; n: number; cd: number; atkT: number; ang: number; sp: number;
  mana: number; hits: number; ultT: number;
  actCd?: number; dripT?: number; serveWave?: number; sword?: number; pw?: number; st?: number; tf?: number; /** Sand Wanderer's Crown Trial: hits landed on bosses (CROWN.hits) */ cr?: number;
  /** Ink Titan / Ink Kraken: Inklings reabsorbed (damage multiplier 1 + inkBonus(n)) */ absorbed?: number;
  /** Ink Kraken's Abyssal Evolution: tentacles (0 before his first ultimate), raiders fallen since the last one, Convergences so far, seconds until the next may come, until the next strikes */ tn?: number; tk?: number; tz?: number; tcd?: number; ttk?: number;
  /** neighbour damage auras (Stats): rally from a plain aura, famB from a family aura, techB from Target Lock */ rally?: number; famB?: number; techB?: number;
  /** Swordsmith's Sharpen: seconds left and bonus */ shpT?: number; shpV?: number; /** stands in the Beacon Tower's light */ lit?: number; /** chance to strike twice (Sword Captain beside it) */ drill?: number;
  /** seconds left on the tap-skill pose (a picture only, the simulation never reads it) */ actPoseT?: number;
  [extra: string]: any;
}

/** Per-player battle economy. */
export interface PlayerState {
  coins: number; gems: number; cost: number; up: number[];
  boostT: number; boostCd: number; boostDur: number; luck: number; rl: number;
}

/** Visual effect descriptor: the simulation says what happened, renderers decide how it looks. */
export interface Fx { k: string; t?: number; [extra: string]: any }

export interface Aura {
  fam: Record<string, number>; famSpd: Record<string, number>;
  all: number; slowAll: number; coin: number; penP: number; penS: number; crit: number; brk: number; gauge: number; allSpd: number; exec?: number; execHp?: number; /** per player: a Beacon Tower's light shines */ lamp?: boolean[];
}

export interface DamageTrace {
  time: number; unitId: string; enemyId: number; currentHp: number; maximumHp: number;
  boss: boolean; foeClass?: string; damageType: string; shieldType: string;
  attackCycle?: number;
  resistanceMultiplier: number; flatBeforeResistance: number; flatAfterResistance: number;
  samuraiPercent: number; abilityPercent: number; falconerPercent: number;
  shieldMultiplier: number; bossMultiplier: number; juggernautMultiplier: number; criticalMultiplier: number;
  finalFlat: number; finalSamuraiPercent: number; finalAbilityPercent: number; finalFalconerPercent: number;
  finalDamage: number;
}

export interface Meta { lv?: Record<string, number>; pk?: Record<string, number>; own?: string[]; name?: string; lbu?: string[] }
export interface GameOptions { metas?: Meta[]; teamHp?: number; /** balance tools: extra factors on raider, boss and siege health and on the road limit */ tune?: { hp?: number; boss?: number; siege?: number; cap?: number }; traceDamage?: (trace: DamageTrace) => void; [extra: string]: any }

export type Rnd = () => number;

export interface Game extends PlayerState {
  li: number; L: Level; NP: number; team: boolean; me: number; mirror?: boolean;
  wave: number; t: number; waveT: number; cap: number;
  enemies: Enemy[]; cells: (Cell | null)[]; fx: Fx[]; events: string[];
  spawnLeft: number; spawnT: number; bossT: number; breakT: number; breakAt: number; nBrk: number;
  giftUsed: number[]; picked: unknown[]; ready: unknown[]; marks: any[]; markT: number; names: string[];
  over: boolean; won: boolean; reason: string; kills: number; raidDmg?: number; raidDmgP?: number[]; /** battle log: per player, unit id -> [damage, defeated] */ dlog?: Record<string, [number, number]>[]; /** battle log: fullest road per wave, % */ roadPk?: number[]; leaks: number[]; spawnRow(): number; cornerN?: number; rfUsed: number[][]; rfLeft(p?: number): number; canSend(i: number, to: number): boolean; send(i: number, to: number): number; cbar: number; cannonNeed: number; cannon: { t: number; taps: (number | null)[]; by: number } | null; /** every player's shot of the last volley */ cannonLast?: (number | null)[]; /** what players can do for each other in this battle (data.ts TEAMWORK, RAID_TEAMWORK) */ tw: { rfUses: number; rfTime: number; rfX: number; cannonBoss: number; volleyAt: number; volleyX: number }; canCannon(p: number): boolean; fireCannon(p: number): number; cannonTap(p: number, acc: number): number; cannonPower(acc: number | null): number; triCells(via?: number): number[] | null; /** the team merge the unit on this tile is a piece of (data.ts TEAM_MERGES) */ mergeOf(i: number): { m: string; n: string; tile: string; need: string[] } | null; /** Armory level of the Tri-Crown Dragon on the board: the average of the three dragons bonded */ triLv?: number; canBond(i: number): boolean; bond(i: number): number;
  buffs: any[]; casts: any[]; shake: number; flash: number; tstopT: number;
  /** Battle Formation: seconds in which every sword ally strikes twice */ formT?: number; /** last group number of raiders tied together (Rope Archer) */ ropeN?: number;
  aura: Aura; pl: PlayerState[]; eidN?: number; /** siege raiders spawned (picks their gate in team play) */ swN?: number; splitSeen?: boolean | number; shieldSeen?: boolean | number; src?: Cell | null;

  update(dt: number): void;
  /** Orbital Lockdown running: number, seconds left, player, tile, boss id, already struck */ lock?: { n: number; t: number; p: number; i: number; e: number; hit: number; /** Perfect Spectrum: the crystals [place, quarters filled] and their damage */ pts?: number[][]; dmg?: number } | null; lockN?: number; /** the wave of the last Perfect Spectrum scene */ specW?: number; lockCost(p?: number): number;
  surge(x: number, y: number, r: number): void; bloomFx(p: any, k: number, big: number): void;
  setMe(p: number): void; setReady(p: number): void;
  zone(p?: number): number[];
  ulv(u: Unit, p?: number): number;
  // board actions
  canRecruit(p?: number): boolean; recruit(p?: number): unknown;
  /** defenders this player has on the field (a stack of 3 counts 3) and the map's unit limit */
  unitCount(p?: number): number; unitMax(): number;
  canMerge(i: number): boolean; merge(i: number): unknown;
  sell(i: number): unknown; swap(i: number, j: number): unknown;
  canGift(i: number, to: number): boolean; gift(i: number, to: number): unknown; giftLeft(p?: number): boolean;
  canCraft(r: Recipe, p?: number): boolean; craft(r: Recipe, p?: number): unknown;
  canAct(i: number, mode?: number): boolean; act(i: number, mode?: number): unknown;
  canUp(k: number, p?: number): boolean; upgrade(k: number, p?: number): unknown; upCost(k: number, p?: number): { coins?: number; gems?: number };
  canRL(p?: number): boolean; upRL(p?: number): unknown; rlCost(p?: number): number;
  canRoulette(k: number, p?: number): boolean; rouletteCost(k: number): number; lbReady(i: number): boolean; canLB(i: number, p?: number): boolean; limitBreak(i: number, p?: number): number; rs?: number; roulette(k: number, p?: number): unknown; rouletteP(k: number, p?: number): number;
  canPick(k: number, p?: number): boolean; pick(k: number, p?: number, uid?: number): unknown; pickOpts(): any; pickPool(t: number): any;
  canBoost(): boolean; boost(p?: number): unknown;
  // read-outs for the UI
  count(id: string, p?: number): number; mythics(p?: number): any; odds(p?: number): number[];
  cellInfo(i: number): any; cellInfo0(i: number): any;
  cellMult(c: Cell, u: Unit): number; cellRate(c: Cell, u: Unit): number; unitMult(u: Unit): number;
  spChance(u: Unit): number; spPower(u: Unit): number; glChance(c: Cell): number;
  empCost(c: Cell, A?: any): number; buffV(): number; richB(): number; standB(): number;
  inkMerge(i: number): any; inkPartner(i: number): any;
}

/** Context handed to custom ultimates / tap skills registered in EXT. */
export interface ExtContext {
  g: Game; u: Unit; c: Cell; U: UnitUlt | UnitAct; dmg: number; cx: number; cy: number; tx?: number; ty?: number;
  best?: any; near(x: number, y: number, r: number): Enemy[]; hit(e: Enemy, d: number, u: Unit, ...rest: any[]): unknown;
  area?: any; live(): Enemy[]; pathPos(d: number): number[]; rnd: Rnd; [extra: string]: any;
}
