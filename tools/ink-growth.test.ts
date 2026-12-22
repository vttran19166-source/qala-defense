/* Ink Kraken growth: damage per second by number of reabsorbed Inklings, next to the Prism Crystal Dragon; and how
   many Inklings a Kraken really reabsorbs over a battle when Ink Twins and Reabsorb are tapped as soon as possible. */
import { it } from 'vitest';
import { UIDX, UNITS, makeGame } from '../src/core/game';
import { simulateUnit } from './balance-bench-support';
it('ink growth', () => {
  const row = (id: string, cell: any) => [1, 12, 30].map(n => simulateUnit(id, 'f', n, 1, 20, { cell, sword: 0, spread: n === 30 }).dps).join(' / ');   // sword set: no taps
  console.log('Prism (single / dense 12 / spread 30):', row('jewel_x', {}));
  for (const n of [0, 2, 5, 10, 15, 20, 30]) console.log('Kraken with', n, 'Inklings:', row('ink3_x', { absorbed: n }));
  const g = makeGame(0, () => 0.5); g.cells[7] = { u: UIDX('ink3_x'), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, absorbed: 2 } as any;
  g.cap = 1e9;
  for (let t = 0; t <= 900; t += 0.05) { g.wave = 1; g.waveT = 0; g.spawnLeft = 0; g.enemies = []; g.update(0.05);
    for (let i = 0; i < g.cells.length; i++) if (g.cells[i] && /^ink/.test(UNITS[g.cells[i]!.u].id) && g.canAct(i)) g.act(i);
    if (Math.abs(t / 180 - Math.round(t / 180)) < 0.0001) console.log('after', Math.round(t / 60), 'min:', g.cells[7]!.absorbed, 'Inklings, over:', !!g.over); }
}, 300000);
