/* How the Sand King (Sand Wanderer after 100 marked takedowns) compares with the other Mythics, and how long the
   transform takes in a battle. Run: npx vitest run -c tools/vitest.tools.config.ts tools/sandking-bench.test.ts */
import { it } from 'vitest';
import { makeGame, UNITS, UIDX, RECIPES, ROLE, LEVELS } from '../src/core/game';
import { simulateUnit } from './balance-bench-support';

const r = (id: string, crowd: number, lv: number, boss: boolean, cell?: Record<string, number>, pw?: number) =>
  Math.round(simulateUnit(id, 'f', crowd, 1, 30, { armoryLevel: lv, boss, cell, pw }).dps);
it('damage', () => {
  if (process.env.ONLY === 'time') return;
  const rows: string[] = [];
  const add = (name: string, id: string, cell?: Record<string, number>, pw?: number) =>
    rows.push([name, ROLE[id] || '', r(id, 1, 1, false, cell, pw), r(id, 12, 1, false, cell, pw), r(id, 1, 1, true, cell, pw), r(id, 1, 10, false, cell, pw)].join(' | '));
  for (const rec of RECIPES as any[]) if (rec.m !== 'wanderer') add(UNITS[UIDX(rec.m)].name, rec.m);
  add('Sand Wanderer (start)', 'wanderer'); add('Sand Wanderer (50 takedowns)', 'wanderer', { st: 50 }); add('SAND KING (100, transformed)', 'wanderer', { st: 100, tf: 1 });
  add('Crystal Dragon Lv 10', 'jewel', undefined, 9);
  console.log('\nDMG name | role | single | crowd12 | boss | single at Armory 10\n' + rows.join('\n'));
}, 900000);

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
it('time to transform', () => {
  if (process.env.ONLY === 'dmg') return;
  const filler = UNITS.find((u: any) => u.tier === 3 && !u.stun && !u.slow && !u.burn && !u.sup && !u.cc)!;
  const out: string[] = [];
  for (const li of [0, 1, 2, 3]) for (const LV of [3, 6, 10]) {
    const res: string[] = [];
    for (const seed of [1, 2, 3]) {
      const levels: Record<string, number> = {}; for (const u of UNITS) levels[u.id] = LV;
      const g: any = makeGame(li, rng(seed * 31 + li + LV), { lv: levels } as any);
      const cell = (id: string, n: number) => ({ u: UIDX(id), n, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
      let c = 0, wi = -1; for (let i = 0; i < g.cells.length && c < 6; i++) { if (g.cells[i]) continue; if (c === 0) { g.cells[i] = cell('wanderer', 1); wi = i; } else g.cells[i] = cell(filler.id, 3); c++; }
      let next = 0, tfWave = 0, tfT = 0;
      while (!g.over && g.t < 9000) {
        g.update(0.1);
        const w = g.cells[wi]; if (!tfWave && w && w.tf) { tfWave = g.wave; tfT = g.t; }
        if (g.t < next) continue; next = g.t + 0.5;
        if (g.canUp(1)) g.upgrade(1); if (g.canUp(0)) g.upgrade(0);
      }
      res.push(tfWave ? 'wave ' + tfWave + ' (' + Math.round(tfT / 60) + ' min)' : 'never (lost at wave ' + g.wave + ', ' + ((g.cells[wi] || {}).st || 0) + '/100)');
    }
    out.push(LEVELS[li].name + ' Lv' + LV + ': ' + res.join(', '));
  }
  console.log('\nTF (filler: 5 tiles of ' + filler.name + ' x3)\n' + out.join('\n'));
}, 1500000);
