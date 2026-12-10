/* Elephant Clock coin check: coins earned with and without the Clock, same seed, same kills. */
import { it } from 'vitest';
import { makeGame, UNITS } from '../src/core/game';
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const cell = (id: string) => ({ u: UNITS.findIndex(u => u.id === id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0 });
it('clock coins', () => {
  for (const withClock of [false, true]) {
    const g = makeGame(0, rng(7)); g.cells[0] = { ...cell('rifle'), n: 3 } as any; if (withClock) g.cells[8] = cell('clock') as any;
    let attackCoins = 0, start = g.coins, kills0 = 0;
    for (let t = 0; t < 120; t += 0.025) { const n = g.fx.filter(f => f.k === 'coins').length; g.update(0.025); }
    const coinFx = 0;
    console.log(withClock ? 'with Clock   ' : 'without Clock', 'coins', Math.round(g.coins - start), 'kills', g.kills, 'aura.coin', g.aura.coin);
  }
});
