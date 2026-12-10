/* Targeting: which raiders are alive, in reach, and which tiles neighbour each other.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { COLS, ROWS, pathPos } from '../data';
import type { GameCtx } from '../context';

export function createTargeting(X: GameCtx) {
  const { g } = X;
  const live = () => g.enemies.filter(e => e.hp > 0);
  const near = (x: number, y: number, r: number) => live().filter(e => { const [a, b] = pathPos(e.d); return (a - x) ** 2 + (b - y) ** 2 <= r * r; });
  const neigh = (i: number) => { const k = i, r = Math.floor(k / COLS), q = k % COLS, out: number[] = []; if (q > 0) out.push(i - 1); if (q < COLS - 1) out.push(i + 1); if (r % 3 > 0) out.push(i - COLS); if (r % 3 < 2 && r < ROWS - 1) out.push(i + COLS); return out; };
  return { live, near, neigh };
}
