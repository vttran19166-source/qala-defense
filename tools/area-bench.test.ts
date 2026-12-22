/* Area / wave-clear bench: a unit's own damage per second against one raider, a dense group (12 raiders close
   together, like a wave walking in a line) and a spread board (30 raiders around the whole road).
   UNITS env: comma list of unit ids (default: the area units and their peers). Prints one row per unit. */
import { it } from 'vitest';
import { simulateUnit } from './balance-bench-support';

const IDS = (process.env.UNITS || 'blaze,blaze_x,colossus,colossus_x,sundragon,sundragon_x,tridragon,jewel,jewel_x,ink3,ink3_x,stormdrg,stormdrg_x,storm,roc,clock,spirit,sat,sat_x,astro,keeper,chef,sunarch,falcon').split(',');

it('area bench', () => {
  const rows = IDS.map(id => {
    const one = simulateUnit(id, 'f', 1, 1, 30).dps;
    const dense = simulateUnit(id, 'f', 12, 1, 30).dps;
    const spread = simulateUnit(id, 'f', 30, 1, 30, { spread: true }).dps;
    return { id, one, dense, spread, control: simulateUnit(id, 'f', 12, 1, 30).control };
  });
  console.log('\n' + ['id'.padEnd(12), 'single'.padStart(8), 'dense12'.padStart(9), 'spread30'.padStart(9), 'ctrl'.padStart(6)].join(' '));
  for (const r of rows) console.log([r.id.padEnd(12), String(r.one).padStart(8), String(r.dense).padStart(9), String(r.spread).padStart(9), r.control.toFixed(2).padStart(6)].join(' '));
}, 600000);
