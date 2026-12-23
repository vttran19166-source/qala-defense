/* A bot player for testing team play (admin panel). It plays one field like a sensible beginner: the same moves as the
   balance tools (tools/team-swarm-sim.test.ts): merge, build Mythics, take break rewards, recruit luck, upgrades,
   recruit, use skills, press Ready in a strategy break, and teamwork: bond for a team merge, shoot along with the cannon, send
   the best defender to a sieged gate or a strong boss. Pure: no DOM, runs on the host like every other rule. */
import { P0, FH, QB, RECIPES, SQUARE, UNITS, pathPos, siegeGate, zoneCells } from './data';

export function botStep(g: any, p: number): void {
  if (!g || g.over || !(p >= 0 && p < g.NP)) return;
  if (g.cannon) { if (g.cannon.taps[p] == null) g.cannonTap(p, 0.7 + 0.2 * ((g.wave * 7 + p * 3) % 10) / 10); return; }   // shoots along: a decent shot, not a perfect one
  const mine = zoneCells(p);
  for (const i of mine) if (g.cells[i] && g.canMerge(i)) g.merge(i);
  for (const r of RECIPES) if (g.canCraft(r, p)) g.craft(r, p);
  if (g.breakT > 0) { if (g.canPick && g.canPick(0, p)) g.pick(0, p); if (g.ready && !g.ready[p] && g.setReady) g.setReady(p); return; }
  for (let k = 0; k < 6 && g.unitCount(p) < 6 && g.canRecruit(p); k++) g.recruit(p);   // a few defenders first, like a player would
  if (g.canRL(p) && (g.pl[p].rl ?? 0) < 6) g.upRL(p);
  if (g.canUp(1, p)) g.upgrade(1, p);
  if (g.canUp(0, p) && g.pl[p].coins > g.upCost(0, p).coins + g.pl[p].cost * 2) g.upgrade(0, p);
  for (let k = 0; k < 6 && g.canRecruit(p); k++) g.recruit(p);
  for (const i of mine) if (g.cells[i] && g.canAct(i)) g.act(i);
  // teamwork: join a team merge a teammate started, and send help
  if (g.cells.some((c: any) => c && c.bond)) for (const i of mine) if (g.cells[i] && g.canBond(i)) { g.bond(i); break; }
  const to = helpAt(g); if (to < 0 || to === p || g.rfLeft(p) <= 0 || g.cells.some((c: any) => c && c.rf && c.rf.p === p)) return;   // one helper out at a time
  let best = -1, top = 0;
  for (const i of mine) { const c = g.cells[i]; if (!c || !g.canSend(i, to)) continue; const u = UNITS[c.u], d = u.dmg * g.cellMult(c, u) * g.cellRate(c, u); if (d > top) { top = d; best = i; } }
  if (best >= 0) g.send(best, to);
}
/** whose field needs help now: the sieged gate, or where a boss walks that is still strong after a while; -1: nobody's */
function helpAt(g: any): number {
  const boss = g.enemies.find((e: any) => e.boss && e.hp > 0);
  if (boss) return boss.hp > boss.max * 0.25 && g.bossT < 50 ? SQUARE ? Math.floor(boss.d / QB) : Math.max(0, Math.min(g.NP - 1, Math.floor((pathPos(boss.d)[1] - P0) / FH))) : -1;
  return g.enemies.length > g.cap * 0.15 ? siegeGate(g.L, g.wave, g.NP) : -1;
}
