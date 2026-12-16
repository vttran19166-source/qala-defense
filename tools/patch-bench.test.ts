/* Focused benchmark for a balance patch: chosen Mythics and their Limit Breaks, plus Sword Keeper per sword. */
import { it } from 'vitest';
import { simulateUnit } from './balance-bench-support';

const IDS = (process.env.IDS || 'blaze,blaze_x,colossus,sunarch,keeper,keeper_x,chef,chef_x,tortoise,astro,sat,sat_x,breaker,falcon,stormdrg').split(',');
const r = (id: string, crowd: number, lv: number, boss = false, sword?: number) => simulateUnit(id, 'f', crowd, 1, 30, { armoryLevel: lv, boss, sword }).dps;
it('patch bench', () => {
  const rows: any[] = [];
  for (const id of IDS) { try { rows.push({ id, single: r(id, 1, 1), crowd: r(id, 12, 1), boss: r(id, 1, 1, true), lv10: r(id, 1, 10) }); } catch (e) { rows.push({ id, err: String(e) }); } }
  if (!process.env.IDS || process.env.SWORDS) for (const k of [0, 1, 2, 3]) for (const id of ['keeper', 'keeper_x']) rows.push({ id: id + ':sword' + k, single: r(id, 1, 1, false, k), crowd: r(id, 12, 1, false, k), boss: r(id, 1, 1, true, k), lv10: r(id, 1, 10, false, k) });
  console.log('\nPATCHBENCH ' + JSON.stringify(rows));
}, 600000);
