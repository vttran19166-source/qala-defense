import { CFG, LOOP, LEVELS, MYTH, RECIPES, makeGame, NCELLS, UNITS, UIDX, cellCenter, pathPos } from '../src/core/game';
import { MYTHIC_ORB_COST } from '../src/core/progression';
import type { Cell, Enemy } from '../src/core/types';

const STEP = 0.025;
const TARGET_HP = 250000;
const SEEDS = [1, 2, 3, 4, 5];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function roadTile() {
  let nearest = { i: 0, d: 0, distance: Infinity };
  for (let i = 0; i < NCELLS(); i++) {
    const [cx, cy] = cellCenter(i);
    for (let d = 0; d < LOOP; d += 2) {
      const [x, y] = pathPos(d), distance = (x - cx) ** 2 + (y - cy) ** 2;
      if (distance < nearest.distance) nearest = { i, d, distance };
    }
  }
  return nearest;
}

function target(id: number, d: number, cls: string, boss: boolean): Enemy {
  return {
    id, d, hp: TARGET_HP, max: TARGET_HP, spd: 0, boss, kind: 0, cls,
    v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0
  };
}

export interface BenchOptions { /** gem level - 1 (Crystal Dragon) */ pw?: number;
  armoryLevel?: number;
  boss?: boolean;
  spread?: boolean;
  companions?: string[];
  /** fixed Sword Keeper sword (0 Iron, 1 Frost, 2 Storm, 3 Sun); tap skills are skipped */
  sword?: number;
  /** extra cell state for the measured unit, e.g. { st: 100, tf: 1 } for the Sand King */
  cell?: Record<string, number>;
}

export function simulateUnit(id: string, cls: 'f' | 'v' | 'r', crowd: number, copies = 1, seconds = 45, options: BenchOptions = {}) {
  const entries = [id].concat(options.companions || []).map(unitId => {
    const index = UIDX(unitId), unit = UNITS[index];
    if (!unit) throw new Error('Unknown balance-bench unit: ' + unitId);
    return { id: unitId, index, unit };
  });
  const { unit: u } = entries[0];
  if (!Number.isInteger(crowd) || crowd < 1 || !Number.isInteger(copies) || copies < 1) throw new Error('Balance bench crowd and copies must be positive integers');
  const point = roadTile();
  const targetDistances = Array.from({ length: crowd }, (_, k) => options.spread
    ? (point.d + k * LOOP / crowd) % LOOP
    : (point.d + (k - (crowd - 1) / 2) * 6 + LOOP) % LOOP);
  const taken = new Set<number>();
  const placements: Array<{ index: number; unit: number; copies: number }> = [];
  const levels: Record<string, number> = {};
  let defenders = 0;
  let occupiedTiles = 0;
  let primaryTile = -1;
  const adjacent = (a: number, b: number) => Math.abs(a % 6 - b % 6) + Math.abs(Math.floor(a / 6) - Math.floor(b / 6)) === 1;
  for (const [entryIndex, entry] of entries.entries()) {
    const count = entryIndex === 0 ? copies : 1;
    const stackable = entry.unit.tier < 5 && !entry.unit.grow && !entry.unit.summon && !entry.unit.swords;
    const slots = stackable ? 1 : count;
    const candidates = Array.from({ length: NCELLS() }, (_, i) => {
      const [x, y] = cellCenter(i);
      const distance = Math.min(...targetDistances.map(d => {
        const [tx, ty] = pathPos(d);
        return (x - tx) ** 2 + (y - ty) ** 2;
      }));
      return { i, distance };
    }).filter(tile => tile.distance <= entry.unit.range * entry.unit.range && !taken.has(tile.i));
    for (let slot = 0; slot < slots; slot++) {
      const choices = candidates.filter(tile => !taken.has(tile.i));
      const nearPrimary = entryIndex > 0 && slot === 0 ? choices.filter(tile => adjacent(primaryTile, tile.i)) : [];
      const pool = nearPrimary.length ? nearPrimary : choices;
      const selected = pool.sort((a, b) => {
        if (!taken.size) return a.distance - b.distance;
        const gap = (i: number) => {
          const [x, y] = cellCenter(i);
          return Math.min(...Array.from(taken, used => {
            const [ux, uy] = cellCenter(used);
            return (x - ux) ** 2 + (y - uy) ** 2;
          }));
        };
        return gap(b.i) - gap(a.i);
      })[0];
      if (!selected) throw new Error('Not enough in-range tiles to benchmark board containing ' + entry.id);
      taken.add(selected.i);
      placements.push({ index: selected.i, unit: entry.index, copies: stackable ? count : 1 });
      if (entryIndex === 0 && slot === 0) primaryTile = selected.i;
      occupiedTiles++;
    }
    defenders += count;
    levels[entry.unit.lvId || entry.id] = options.armoryLevel || 1;
  }
  let damage = 0, coins = 0, controlTicks = 0, totalTicks = 0;
  for (const seed of SEEDS) {
    const g = makeGame(0, rng(seed), { lv: levels });
    if (id === 'tridragon') (g as any).triLv = options.armoryLevel || 1;   // his level is the average of his three dragons
    for (const placement of placements) g.cells[placement.index] = { u: placement.unit, n: placement.copies, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: options.sword || 0, ...(options.pw != null ? { pw: options.pw } : {}), ...(placement.unit === entries[0].index ? options.cell || {} : {}) };
    g.wave = 1; g.spawnLeft = 0; g.waveT = 0;
    const foes = targetDistances.map((distance, k) => target(seed * 100 + k, distance, cls, !!options.boss));
    g.enemies = foes.slice();
    const startCoins = g.coins;
    let dealt = 0, controlled = 0, observed = 0;
    for (let elapsed = 0; elapsed < seconds; elapsed += STEP) {
      const before = new Map(foes.map(e => [e, e.hp]));
      g.enemies = foes.slice();
      g.update(STEP);
      for (const e of foes) {
        const hpBefore = before.get(e)!;
        const loss = Math.min(hpBefore, Math.max(0, hpBefore - Math.max(0, e.hp)));
        dealt += loss;
        if (e.slowT > 0 || e.stunT > 0) controlled++;
        observed++;
        if (e.hp <= 0) Object.assign(e, {
          hp: e.max, dead: false, slowT: 0, slowF: 1, stunT: 0, hitT: 0,
          burnT: 0, burnD: 0, brk: 0, brkT: 0, chipV: 0, chipT: 0,
          soak: 0, soakT: 0, sh: '', shN: 0, markT: 0, markV: 0
        });
      }
      if (options.sword === undefined) for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && g.canAct(i)) g.act(i);
      g.enemies = foes.slice();
    }
    damage += dealt / seconds;
    coins += (g.coins - startCoins) / seconds;
    controlTicks += controlled;
    totalTicks += observed;
  }
  const recipe = RECIPES.find(r => r.m === id);
  return {
    dps: Math.round(damage / SEEDS.length),
    dpsPerDefender: Math.round(damage / SEEDS.length / defenders),
    dpsPerOccupiedTile: Math.round(damage / SEEDS.length / occupiedTiles),
    coinsPerSecond: +(coins / SEEDS.length).toFixed(2),
    control: +(controlTicks / totalTicks).toFixed(3),
    defenders,
    occupiedTiles,
    board: entries.map(entry => entry.id).join('+'),
    unlockStars: u.tier === MYTH ? null : 0,
    unlockOrbs: MYTHIC_ORB_COST[id] ?? 0,
    recipe: recipe ? recipe.need.join('+') : '',
    armoryLevel: options.armoryLevel || 1,
    boss: !!options.boss,
    seedCount: SEEDS.length,
    wave1HpReference: CFG.baseHp * LEVELS[0].hp
  };
}

export function growthEndpoints(id: string) {
  const u = UNITS[UIDX(id)];
  if (!u || !u.stack) return null;
  const g = makeGame(0, rng(1)), c: Cell = { u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 };
  g.cells[0] = c;
  const start = g.cellInfo0(0).dps;
  c.st = u.stack.n;
  if (u.stack.tf > 1) c.tf = 1;
  return { start: Math.round(start), mature: Math.round(g.cellInfo0(0).dps), killsToMature: u.stack.n };
}
