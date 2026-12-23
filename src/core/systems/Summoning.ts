/* Summoning: recruiting at random by rarity odds, luck upgrades, roulette, rarity picks after waves 20/40/60.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { CFG, MYTH, UNITS } from '../data';
import type { GameCtx } from '../context';
import { rsMods } from '../redsands';

export function createSummoning(X: GameCtx) {
  const { P, g, inZone, owns, rnd, withP } = X;
  /** Mythics (tier 5 and up) and growing/summoning units never stack: each takes a whole tile on its own */
  const isSolo = (u: number) => !!UNITS[u] && (UNITS[u].tier >= 5 || !!UNITS[u].grow || !!UNITS[u].summon || !!UNITS[u].swords);
  /** put one unit (index into UNITS) on the board: onto a matching stack, else an empty tile; returns the tile or -1 */
  function placeUnit(u: number) {
    const solo = isSolo(u);
    let i = solo ? -1 : g.cells.findIndex((c, j) => inZone(j) && c && !X.busy(c) && c.u === u && c.n < 3);
    if (i < 0) i = g.cells.findIndex((c, j) => inZone(j) && !c);
    if (i < 0) return -1;
    if (g.cells[i]) g.cells[i]!.n++;
    else { g.cells[i] = { u, n: 1, cd: rnd() * 0.5, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; if (UNITS[u].id === 'falcon' && X.sig('falcon')) g.cells[i]!.flk = 2; }   // Hunter's Hood: a Falconer comes with 2 falcons in his flock
    return i;
  }
  function randomOfTier(t: number) {
    let list = UNITS.filter(u => u.tier === t && !u.team && owns(u.id));
    while (!list.length && t > 0) { t--; list = UNITS.filter(u => u.tier === t && !u.team && owns(u.id)); }
    return UNITS.indexOf(list[Math.floor(rnd() * list.length)]);
  }
  // unit limit: every defender counts as 1 (a stack of 3 is 3), Mythics too. Merging and selling free spots.
  const unitMax = () => X.L.units || 54;
  const unitCount = () => g.cells.reduce((n, c, j) => n + (c && inZone(j) ? c.n + (c.rf && c.rf.hold ? c.rf.hold.n : 0) : 0), 0);   // the defender that stepped aside for a helper still counts
  g.unitCount = (p) => withP(p == null ? X.cp : p, unitCount);
  g.unitMax = () => unitMax();
  const full = () => unitCount() >= unitMax();
  const hasRoom = (u: number) => g.cells.some((c, j) => inZone(j) && (!c || (!isSolo(u) && !X.busy(c) && c.u === u && c.n < 3)));
  const hasRecruitRoom = () => UNITS.some((u, i) => u.tier < MYTH && !u.team && owns(u.id) && hasRoom(i));
  const placeableOfTier = (t: number) => UNITS.map((u, i) => i)
    .filter(i => UNITS[i].tier === t && !UNITS[i].team && owns(UNITS[i].id) && hasRoom(i));
  const randomPlaceableOfTier = (t: number) => {
    const list = placeableOfTier(t);
    return list.length ? list[Math.floor(rnd() * list.length)] : -1;
  };
  const randomRecruitUnit = (tier: number) => {
    if (zoneHasEmpty()) return randomOfTier(tier);
    // On a tile-full board, choose a unit that can join a stack instead of wasting a recruit roll.
    let list: number[] = [];
    for (let t = tier; t >= 0 && !list.length; t--) list = placeableOfTier(t);
    return list.length ? list[Math.floor(rnd() * list.length)] : -1;
  };
  const zoneHasEmpty = () => g.cells.some((c, j) => inZone(j) && !c);
  g.odds = (p) => withP(p == null ? X.cp : p, () => { const o = CFG.luckOdds[g.rl].slice(), s = Math.min(P('odds'), o[0] - 0.3); o[0] -= s; o[2] += s * 0.75; o[3] += s * 0.2; o[4] += s * 0.05; return o; });
  g.rlCost = (p) => withP(p == null ? X.cp : p, () => CFG.luckCost[g.rl]);
  g.canRL = (p) => withP(p == null ? X.cp : p, () => !g.over && g.rl < CFG.luckCost.length && g.coins >= g.rlCost());
  g.upRL = (p) => withP(p == null ? X.cp : p, () => { if (!g.canRL()) return false; g.coins -= g.rlCost(); g.rl++; return true; });
  g.canRecruit = (p) => withP(p == null ? X.cp : p, () => g.coins >= g.cost && !full() && hasRecruitRoom() && !g.over);
  g.recruit = (p) => withP(p == null ? X.cp : p, () => {
    if (!g.canRecruit()) return -1;
    const o = g.odds(), r = rnd(); let t = 0, acc = 0;
    for (; t < 4; t++) { acc += o[t]; if (r < acc) break; }
    const u = randomRecruitUnit(t);
    if (u < 0) return -1;
    const i = placeUnit(u);
    if (i < 0) return -1;
    g.coins -= g.cost; g.cost += CFG.recruitStep;
    return i;
  });
  // roulette: k 0 = Rare, 1 = Epic, 2 = Legendary. returns cell index, -1 lost, -2 cannot
  // Red Sands, wave 40+: the roulette costs 1 more gem
  g.rouletteCost = k => CFG.roulette[k].cost + (g.rs ? rsMods(g.wave).roulette : 0);
  g.rouletteP = (k, p) => withP(p == null ? X.cp : p, () => Math.min(0.95, CFG.roulette[k].p + g.luck));
  g.canRoulette = (k, p) => withP(p == null ? X.cp : p, () => !g.over && !full() && g.gems >= g.rouletteCost(k) && placeableOfTier(CFG.roulette[k].t).length > 0);
  g.roulette = (k, p) => withP(p == null ? X.cp : p, () => {
    if (!g.canRoulette(k)) return -2;
    g.gems -= g.rouletteCost(k);
    if (rnd() >= g.rouletteP(k)) return -1;
    X.tally('roul');   // Weekly Challenges: a roulette win
    return placeUnit(randomPlaceableOfTier(CFG.roulette[k].t));
  });
  // strategy break every 20 waves: 4 minutes, enemies frozen. After waves 20, 40 and 60 each player picks a rarity once.
  g.pickOpts = () => g.breakT > 0 ? CFG.picks[g.breakAt] || null : null;
  g.pickPool = t => UNITS.map((u, i) => i).filter(i => UNITS[i].tier === t && !UNITS[i].summon && !UNITS[i].team && !UNITS[i].lbOf && owns(UNITS[i].id));
  g.canPick = (k, p) => withP(p == null ? X.cp : p, () => { const o = g.pickOpts(); return !!(o && o[k] && !g.picked[X.cp] && !g.over && !full() && zoneHasEmpty() && g.pickPool(o[k][0]).length); });
  g.pick = (k, p, uid) => withP(p == null ? X.cp : p, () => {
    if (!g.canPick(k)) return -1;
    const [t, ch] = g.pickOpts()[k], pool = g.pickPool(t);
    let u: number | null = null;
    if (ch >= 1 && Number.isInteger(uid)) { if (!pool.includes(uid)) return -1; u = uid!; }
    g.picked[X.cp] = true;
    if (rnd() >= ch) { g.events.push('pick:' + X.cp + ':-'); return -2; }
    if (u == null) u = pool[Math.floor(rnd() * pool.length)];
    const j = placeUnit(u!); g.events.push('pick:' + X.cp + ':' + UNITS[u!].id); return j;
  });
  g.setReady = p => { if (g.breakT > 0) g.ready[p == null ? X.cp : p] = true; return 1; };
  return { placeUnit, randomOfTier, hasRoom, zoneHasEmpty };
}
