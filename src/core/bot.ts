/* A bot player for testing team play (admin panel). It plays one field like a sensible beginner: the same moves as the
   balance tools (tools/team-swarm-sim.test.ts): merge, build Mythics, take break rewards, recruit luck, upgrades,
   recruit, use skills, and press Ready in a strategy break. Pure: no DOM, runs on the host like every other rule. */
import { RECIPES, zoneCells } from './data';

export function botStep(g: any, p: number): void {
  if (!g || g.over || !(p >= 0 && p < g.NP)) return;
  const mine = zoneCells(p);
  for (const i of mine) if (g.cells[i] && g.canMerge(i)) g.merge(i);
  for (const r of RECIPES) if (g.canCraft(r, p)) g.craft(r, p);
  if (g.breakT > 0) { if (g.canPick && g.canPick(0, p)) g.pick(0, p); if (g.ready && !g.ready[p] && g.setReady) g.setReady(p); return; }
  for (let k = 0; k < 6 && g.unitCount(p) < 6 && g.canRecruit(p); k++) g.recruit(p);   // a few defenders first, like a player would
  if (g.canRL(p) && (g.pl[p].rl ?? 0) < 6) g.upRL(p);
  if (g.canUp(1, p)) g.upgrade(1, p);
  if (g.canUp(0, p) && g.pl[p].coins > g.upCost(0, p).coins + g.pl[p].cost * 2) g.upgrade(0, p);
  for (let k = 0; k < 6 && g.canRecruit(p); k++) g.recruit(p);
  if (g.cells.some((c: any) => c && c.bond)) for (const i of mine) if (g.cells[i] && g.canBond(i)) { g.bond(i); break; }   // a teammate started a Triple Bond: join in
  for (const i of mine) if (g.cells[i] && g.canAct(i)) g.act(i);
}
