/* Proves the only golden change comes from Sun Archer's new tap skill: with the old Solar Flare put back
   (in memory only), the four scripted battles must match the previous golden exactly. */
import { it, expect } from 'vitest';
import { makeGame, UNITS } from '../src/core/game';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const idx = (id: string) => UNITS.findIndex(u => u.id === id);
const OLD = '0:50:883:7251:0:0:over 2:50:871:8227:18:2776484:run 4:50:906:7986:1:1103390:run 6:30:524:4230:1:367775:The boss was not defeated in time';
const roster = ['blaze', 'storm', 'sunarch', 'xbow', 'lava', 'crystal', 'clock', 'roc', 'dragon', 'tiger', 'rifle', 'pc', 'lance', 'master', 'musket', 'tv', 'lion', 'jewel'];
it('only Sun Archer changed the golden', () => {
  UNITS[idx('sunarch')].act = { n: 'Solar Flare', d: '', free: 1, cd: 50, k: 'flare', m: 4 } as any;
  const fp = [[0, 11], [2, 23], [4, 37], [6, 51]].map(([li, seed]) => {
    const g = makeGame(li, rng(seed));
    roster.forEach((id, i) => { g.cells[i] = { u: idx(id), n: UNITS[idx(id)].tier >= 5 ? 1 : 3, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0 }; });
    let steps = 0; while (!g.over && g.t < 1500) { g.update(0.075); steps++; if (steps % 40 === 0) for (let i = 0; i < 18; i++) if (g.canAct(i)) g.act(i); }
    return [li, g.wave, g.kills, Math.round(g.coins), g.enemies.length, Math.round(g.enemies.reduce((a, e) => a + e.hp, 0)), g.over ? g.reason || 'over' : 'run'].join(':');
  }).join(' ');
  expect(fp).toBe(OLD);
});
