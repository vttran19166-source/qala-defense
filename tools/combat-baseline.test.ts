import { expect, it } from 'vitest';
import { CFG, LEVELS, NCELLS, UNITS, UIDX, bossTraits, cellCenter, isBoss, makeGame, pathPos } from '../src/core/game';
import type { DamageTrace, Enemy } from '../src/core/types';

const STEP = 0.025;
const SEEDS = [1, 2, 3, 4, 5];
const SCENARIOS = [
  { id: 'oasis-w1', map: 0, wave: 1, boss: false },
  { id: 'dune-w15', map: 1, wave: 15, boss: false },
  { id: 'canyon-w15', map: 2, wave: 15, boss: false },
  { id: 'iron-w49', map: 4, wave: 49, boss: false },
  { id: 'oasis-boss-w10', map: 0, wave: 10, boss: true },
  { id: 'dune-boss-w20', map: 1, wave: 20, boss: true },
  { id: 'oasis-final-w50', map: 0, wave: 50, boss: true },
  { id: 'iron-boss-w70', map: 4, wave: 70, boss: true },
  { id: 'iron-final-w100', map: 4, wave: 100, boss: true }
] as const;
const UNITS_TO_TEST = ['lance', 'falcon'] as const;
const ARMORY_LEVELS = [1, 10] as const;

type DamageEvent = {
  time: number;
  enemyId: number;
  attack: number;
  healthLost: number;
  damageTrace?: DamageTrace;
};
type TargetTrace = {
  enemy: Enemy;
  spawnedAt: number;
  maxHp: number;
  initialShieldType: string;
  damage: number;
  killedAt: number | null;
};
type RunResult = {
  scenario: typeof SCENARIOS[number];
  unit: string;
  armoryLevel: number;
  elapsed: number;
  attacks: number;
  damage: number;
  bossDamage: number;
  primary: TargetTrace[];
  traces: TargetTrace[];
  events: DamageEvent[];
  damageTraces: DamageTrace[];
  bossTraits: string[];
  shieldedSpawns: number;
  bossShieldActivations: number;
  shieldBreaks: number;
};

function rng(seed: number) {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

function nearestSpawnTile() {
  const [x, y] = pathPos(0);
  let best = { index: -1, distance: Infinity };
  for (let i = 0; i < NCELLS(); i++) {
    const [cx, cy] = cellCenter(i);
    const distance = (x - cx) ** 2 + (y - cy) ** 2;
    if (distance < best.distance) best = { index: i, distance };
  }
  return best;
}

function measureRun(scenario: typeof SCENARIOS[number], unitId: string, armoryLevel: number, seed: number): RunResult {
  const level = LEVELS[scenario.map];
  if (isBoss(level, scenario.wave) !== scenario.boss) throw new Error('Scenario boss flag disagrees with game data: ' + scenario.id);

  const unitIndex = UIDX(unitId), unit = UNITS[unitIndex];
  const damageTraces: DamageTrace[] = [];
  const pendingDamageTraces: DamageTrace[] = [];
  const game = makeGame(scenario.map, rng(seed), { lv: { [unit.lvId || unitId]: armoryLevel } }, {
    traceDamage: (trace: DamageTrace) => { damageTraces.push(trace); pendingDamageTraces.push(trace); }
  });
  if (scenario.wave > 1) {
    game.wave = scenario.wave - 1;
    game.waveT = CFG.waveTime;
    game.breakAt = scenario.wave;
  }
  game.update(STEP);
  if (game.wave !== scenario.wave) throw new Error('Could not start requested wave: ' + scenario.id);

  const tile = nearestSpawnTile();
  if (tile.distance > unit.range * unit.range) throw new Error(unitId + ' cannot reach the actual spawn point');
  const cell = { u: unitIndex, n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 };
  game.cells[tile.index] = cell;

  const startedAt = game.t;
  const traces: TargetTrace[] = [];
  const byEnemy = new WeakMap<Enemy, TargetTrace>();
  const damageEvents: DamageEvent[] = [];
  const watchedArrays = new WeakSet<Enemy[]>();
  const observeEnemy = (enemy: Enemy) => {
    if (byEnemy.has(enemy)) return;
    let hp = enemy.hp;
    const trace: TargetTrace = {
      enemy,
      spawnedAt: game.t - startedAt,
      maxHp: enemy.max,
      initialShieldType: enemy.sh || '',
      damage: 0,
      killedAt: null
    };
    traces.push(trace);
    byEnemy.set(enemy, trace);
    Object.defineProperty(enemy, 'hp', {
      configurable: true,
      enumerable: true,
      get: () => hp,
      set: (next: number) => {
        const before = hp;
        hp = next;
        const damageTrace = pendingDamageTraces.shift();
        if (next > before) {
          if (damageTrace) damageEvents.push({ time: game.t - startedAt, enemyId: enemy.id, attack: cell.hits, healthLost: 0, damageTrace });
          return;
        }
        const healthLost = Math.max(0, Math.max(0, before) - Math.max(0, next));
        trace.damage += healthLost;
        damageEvents.push({
          time: game.t - startedAt,
          enemyId: enemy.id,
          attack: cell.hits,
          healthLost,
          damageTrace
        });
        if (before > 0 && next <= 0 && trace.killedAt == null) trace.killedAt = game.t - startedAt;
      }
    });
  };
  const observeEnemies = () => {
    const enemies = game.enemies;
    for (const enemy of enemies) observeEnemy(enemy);
    if (watchedArrays.has(enemies)) return;
    const push = enemies.push.bind(enemies);
    enemies.push = (...added: Enemy[]) => {
      added.forEach(observeEnemy);
      return push(...added);
    };
    watchedArrays.add(enemies);
  };

  observeEnemies();
  const boss = traces.find(trace => trace.enemy.boss);
  const expectedTraits = bossTraits(level, scenario.wave);
  const maxDuration = scenario.boss ? game.bossT + STEP : Math.max(0, CFG.waveTime - game.waveT);
  while (game.t - startedAt < maxDuration && !game.over) {
    if (scenario.boss && boss && boss.enemy.hp <= 0) break;
    if (!scenario.boss && game.waveT + STEP >= CFG.waveTime) break;
    observeEnemies();
    game.update(STEP);
    observeEnemies();
    if (game.wave !== scenario.wave) break;
  }

  if (pendingDamageTraces.length) throw new Error('Unmatched damage trace records in ' + scenario.id + ': ' + pendingDamageTraces.length);
  const primary = scenario.boss ? traces.filter(trace => trace.enemy.boss) : traces.filter(trace => !trace.enemy.boss && !trace.enemy.mini);
  return {
    scenario,
    unit: unitId,
    armoryLevel,
    elapsed: game.t - startedAt,
    attacks: cell.hits,
    damage: traces.reduce((sum, trace) => sum + trace.damage, 0),
    bossDamage: traces.filter(trace => trace.enemy.boss).reduce((sum, trace) => sum + trace.damage, 0),
    primary,
    traces,
    events: damageEvents,
    damageTraces,
    bossTraits: boss ? (boss.enemy.bt || []) : expectedTraits,
    shieldedSpawns: primary.filter(trace => !!trace.initialShieldType).length,
    bossShieldActivations: game.events.filter(event => event.startsWith('bossshield:')).length,
    shieldBreaks: game.events.filter(event => event === 'shbreak').length
  };
}

function median(values: number[]) {
  if (!values.length) return null;
  const ordered = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
}

function summarize(runs: RunResult[]) {
  const first = runs[0];
  const seconds = runs.reduce((sum, run) => sum + run.elapsed, 0);
  const damage = runs.reduce((sum, run) => sum + run.damage, 0);
  const bossDamage = runs.reduce((sum, run) => sum + run.bossDamage, 0);
  const attacks = runs.reduce((sum, run) => sum + run.attacks, 0);
  const primary = runs.flatMap(run => run.primary);
  const killed = primary.filter(trace => trace.killedAt != null);
  const normalTargets = primary.filter(trace => !trace.enemy.boss);
  const hitEvents = runs.flatMap(run => run.events);
  const damageTraceRows = hitEvents.map(event => event.damageTrace).filter((trace): trace is DamageTrace => !!trace);
  const actualComponent = (field: 'finalFlat' | 'finalSamuraiPercent' | 'finalAbilityPercent' | 'finalFalconerPercent') =>
    hitEvents.reduce((sum, event) => {
      const trace = event.damageTrace;
      if (!trace || trace.finalDamage <= 0) return sum;
      return sum + trace[field] * event.healthLost / trace.finalDamage;
    }, 0);
  const flatDamage = actualComponent('finalFlat');
  const samuraiPercentDamage = actualComponent('finalSamuraiPercent');
  const abilityPercentDamage = actualComponent('finalAbilityPercent');
  const falconerPercentDamage = actualComponent('finalFalconerPercent');
  const tracedComponentDamage = flatDamage + samuraiPercentDamage + abilityPercentDamage + falconerPercentDamage;
  const classes = primary.reduce((counts, trace) => {
    const cls = trace.enemy.cls || 'unknown';
    counts[cls] = (counts[cls] || 0) + 1;
    return counts;
  }, {} as Record<string, number>);
  const hp = primary.map(trace => trace.maxHp);
  const ttk = killed.map(trace => trace.killedAt! - trace.spawnedAt);
  const remainingBossHp = primary.filter(trace => trace.enemy.boss).map(trace => Math.max(0, trace.enemy.hp) / trace.maxHp);
  const resistanceByClass = damageTraceRows.reduce((counts, trace) => {
    const cls = trace.foeClass || 'unknown';
    const value = counts[cls] || { events: 0, multiplier: 0 };
    value.events++;
    value.multiplier += trace.resistanceMultiplier;
    counts[cls] = value;
    return counts;
  }, {} as Record<string, { events: number; multiplier: number }>);
  for (const value of Object.values(resistanceByClass)) value.multiplier = +(value.multiplier / value.events).toFixed(3);
  const shieldHits = damageTraceRows.filter(trace => !!trace.shieldType);
  const shieldHitsByType = shieldHits.reduce((counts, trace) => {
    const value = counts[trace.shieldType] || { events: 0, fullyBlocked: 0, meanMultiplier: 0 };
    value.events++;
    if (trace.shieldMultiplier === 0) value.fullyBlocked++;
    value.meanMultiplier += trace.shieldMultiplier;
    counts[trace.shieldType] = value;
    return counts;
  }, {} as Record<string, { events: number; fullyBlocked: number; meanMultiplier: number }>);
  for (const value of Object.values(shieldHitsByType)) value.meanMultiplier = +(value.meanMultiplier / value.events).toFixed(3);

  return {
    scenario: first.scenario.id,
    map: LEVELS[first.scenario.map].name,
    wave: first.scenario.wave,
    boss: first.scenario.boss,
    bossTraits: first.bossTraits.length ? first.bossTraits.join('+') : 'none',
    unit: first.unit,
    armoryLevel: first.armoryLevel,
    seeds: runs.length,
    generatedTargets: primary.length,
    actualHpMin: Math.round(Math.min(...hp)),
    actualHpMax: Math.round(Math.max(...hp)),
    classes,
    resistanceMultiplierByClass: resistanceByClass,
    initialShieldedTargets: runs.reduce((sum, run) => sum + run.shieldedSpawns, 0),
    shieldedHitEvents: shieldHits.length,
    shieldHitsByType,
    bossShieldActivations: runs.reduce((sum, run) => sum + run.bossShieldActivations, 0),
    shieldBreaks: runs.reduce((sum, run) => sum + run.shieldBreaks, 0),
    attackCycles: attacks,
    avgDamagePerAttack: attacks ? Math.round(damage / attacks) : 0,
    avgDamagePerCombatHit: damageTraceRows.length ? Math.round(damageTraceRows.reduce((sum, trace) => sum + trace.finalDamage, 0) / damageTraceRows.length) : 0,
    avgRealizedHealthLossPerCombatHit: damageTraceRows.length ? Math.round(hitEvents.reduce((sum, event) => sum + (event.damageTrace ? event.healthLost : 0), 0) / damageTraceRows.length) : 0,
    avgTotalDamage: Math.round(damage / runs.length),
    avgDps: Math.round(damage / seconds),
    flatDamage: Math.round(flatDamage / runs.length),
    samuraiPercentDamage: Math.round(samuraiPercentDamage / runs.length),
    abilityPercentDamage: Math.round(abilityPercentDamage / runs.length),
    falconerPercentDamage: Math.round(falconerPercentDamage / runs.length),
    untracedDamage: Math.round(Math.max(0, damage - tracedComponentDamage) / runs.length),
    percentDamageSharePct: damage ? +((samuraiPercentDamage + abilityPercentDamage + falconerPercentDamage) / damage * 100).toFixed(1) : 0,
    percentageHitEvents: {
      samurai: damageTraceRows.filter(trace => trace.samuraiPercent > 0).length,
      ability: damageTraceRows.filter(trace => trace.abilityPercent > 0).length,
      falconer: damageTraceRows.filter(trace => trace.falconerPercent > 0).length,
      nonPositiveCurrentHp: damageTraceRows.filter(trace => trace.currentHp <= 0 && (trace.samuraiPercent !== 0 || trace.abilityPercent !== 0 || trace.falconerPercent !== 0)).length,
      negativeDamage: damageTraceRows.filter(trace => trace.finalDamage < 0).length
    },
    avgBossDamage: Math.round(bossDamage / runs.length),
    bossDps: first.scenario.boss ? Math.round(bossDamage / seconds) : null,
    killRate: primary.length ? +(killed.length / primary.length).toFixed(3) : 0,
    medianTtkSeconds: median(ttk) == null ? null : +median(ttk)!.toFixed(2),
    avgBossHpRemainingPct: remainingBossHp.length ? +(remainingBossHp.reduce((sum, value) => sum + value, 0) / remainingBossHp.length * 100).toFixed(1) : null,
    unkillableNormalTargets: normalTargets.filter(trace => trace.killedAt == null).length
  };
}

it('measures Samurai and Falconer against enemies generated by real waves and bosses', () => {
  const runs: RunResult[] = [];
  for (const scenario of SCENARIOS) {
    for (const unitId of UNITS_TO_TEST) {
      for (const armoryLevel of ARMORY_LEVELS) {
        for (const seed of SEEDS) runs.push(measureRun(scenario, unitId, armoryLevel, seed));
      }
    }
  }

  for (const run of runs) {
    for (const trace of run.damageTraces) {
      const components = trace.finalFlat + trace.finalSamuraiPercent + trace.finalAbilityPercent + trace.finalFalconerPercent;
      expect(Math.abs(components - trace.finalDamage)).toBeLessThanOrEqual(Math.max(1, trace.finalDamage) * 1e-10);
      expect(Math.abs(trace.flatAfterResistance - trace.flatBeforeResistance * trace.resistanceMultiplier))
        .toBeLessThanOrEqual(Math.max(1, trace.flatAfterResistance) * 1e-10);
    }
  }

  const rows = SCENARIOS.flatMap(scenario => UNITS_TO_TEST.flatMap(unitId =>
    ARMORY_LEVELS.map(armoryLevel => summarize(runs.filter(run =>
      run.scenario.id === scenario.id && run.unit === unitId && run.armoryLevel === armoryLevel
    )))
  ));

  expect(rows).toHaveLength(SCENARIOS.length * UNITS_TO_TEST.length * ARMORY_LEVELS.length);
  for (const row of rows) {
    expect(row.generatedTargets, row.scenario + '/' + row.unit).toBeGreaterThan(0);
    expect(row.actualHpMin, row.scenario + '/' + row.unit).toBeGreaterThan(0);
    expect(row.attackCycles, row.scenario + '/' + row.unit).toBeGreaterThan(0);
    expect(Number.isFinite(row.avgDps), row.scenario + '/' + row.unit).toBe(true);
  }
  expect(rows.filter(row => row.scenario === 'dune-w15' || row.scenario === 'canyon-w15')
    .every(row => row.initialShieldedTargets > 0)).toBe(true);
  expect(rows.filter(row => row.scenario === 'oasis-final-w50' || row.scenario === 'iron-boss-w70')
    .every(row => row.bossShieldActivations > 0)).toBe(true);
  expect(rows.find(row => row.scenario === 'oasis-final-w50')?.bossTraits).toBe('jug+shield');
  expect(rows.find(row => row.scenario === 'iron-final-w100')?.bossTraits).toBe('call+jug');

  const samuraiRows = rows.filter(row => row.unit === 'lance');
  const falconerBossRows = rows.filter(row => row.unit === 'falcon' && row.boss);
  expect(samuraiRows.some(row => row.percentageHitEvents.samurai > 0)).toBe(true);
  expect(falconerBossRows.every(row => row.percentageHitEvents.falconer > 0)).toBe(true);
  console.log('\nREAL COMBAT BASELINE ' + JSON.stringify(rows, null, 2));
}, 300000);
