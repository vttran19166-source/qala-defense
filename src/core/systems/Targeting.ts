/* Targeting: which raiders are alive, in reach, and which tiles neighbour each other.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts).
   These run hundreds of times per step in a late wave, so they make no temporary lists: a raider's place on the board is worked
   out once per road distance and kept on the raider (_qd, _qx, _qy). */
import { COLS, ROWS, pathPos, perchTile } from '../data';
import type { GameCtx } from '../context';
import type { Enemy } from '../types';

/** works out where the raider stands now (kept until it moves): read e._qx, e._qy afterwards */
export function locate(e: Enemy) { if (e._qd !== e.d) { const p = pathPos(e.d); e._qx = p[0]; e._qy = p[1]; e._qd = e.d; } }

export function createTargeting(X: GameCtx) {
  const { g } = X;
  const live = () => { const out: Enemy[] = []; for (const e of g.enemies) if (e.hp > 0) out.push(e); return out; };
  const near = (x: number, y: number, r: number) => {
    const out: Enemy[] = [], rr = r * r, L = g.enemies;
    for (let k = 0; k < L.length; k++) { const e = L[k]; if (!(e.hp > 0)) continue; if (e._qd !== e.d) locate(e); const dx = e._qx - x, dy = e._qy - y; if (dx * dx + dy * dy <= rr) out.push(e); }
    return out;
  };
  const NB: number[][] = []; let nbKey = 0;   // the neighbours of every tile, worked out once per board
  const neigh = (i: number) => {
    if (i === perchTile()) return [];   // the Dragon Perch touches no field
    const key = COLS * 1000 + ROWS; if (key !== nbKey) { nbKey = key; NB.length = 0; }
    if (NB[i]) return NB[i];
    const r = Math.floor(i / COLS), q = i % COLS, out: number[] = []; if (q > 0) out.push(i - 1); if (q < COLS - 1) out.push(i + 1); if (r % 3 > 0) out.push(i - COLS); if (r % 3 < 2 && r < ROWS - 1) out.push(i + COLS); return NB[i] = out;
  };
  return { live, near, neigh };
}
