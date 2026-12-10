/* Smooth movement between simulation steps. The game advances in fixed 1/60 s steps; the screen may
   refresh at 90 or 120 Hz. Before each step the loop stores every raider's previous position (_pd),
   and drawing uses a point between the previous and current position (Shared.alpha = 0..1). */
import { Shared } from '../state/shared';

export function storePrev(enemies: { d: number; _pd?: number }[]) { for (let k = 0; k < enemies.length; k++) enemies[k]._pd = enemies[k].d; }

/** distance along the road to draw a raider at */
export function drawD(e: { d: number; _pd?: number }): number {
  const p = e._pd;
  if (p === undefined || Math.abs(e.d - p) > 40) return e.d;   // new, or knocked back: no sliding
  return p + (e.d - p) * Shared.alpha;
}
