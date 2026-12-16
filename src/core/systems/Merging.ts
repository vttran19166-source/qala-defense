/* Merging: three of a kind into a higher tier, Mythic crafting from recipes, ink merges, selling, moving, gifting in teams.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { MAX_MYTHIC, MYTH, NEXT_TIER, TIERS, TRI_DRAGONS, UIDX, UNITS, cellCenter, modOf } from '../data';
import type { GameCtx } from '../context';

export function createMerging(X: GameCtx) {
  const { NP, TEAM, g, inZone, owns, withP } = X;
  g.canMerge = i => withP(modOf(i), () => { const c = g.cells[i]; return !!c && !X.busy(c) && c.n === 3 && UNITS[c.u].tier < 4 && UNITS.some(u => u.tier === NEXT_TIER(UNITS[c.u].tier) && owns(u.id)); });
  g.merge = i => withP(modOf(i), () => {
    if (!g.canMerge(i)) return -1;
    const t = UNITS[g.cells[i]!.u].tier;
    g.cells[i] = null;
    X.tally('merge'); if (NEXT_TIER(t) === 4) X.tally('mergeLeg');   // Weekly Challenges: merges, and merges up to Legendary
    return X.placeUnit(X.randomOfTier(NEXT_TIER(t)));
  });
  g.count = (id, p) => withP(p == null ? X.cp : p, () => g.cells.reduce((a, c, j) => a + (inZone(j) && c && !X.busy(c) && c.u === UIDX(id) ? c.n : 0), 0));
  g.mythics = (p) => withP(p == null ? X.cp : p, () => g.cells.reduce((a, c, j) => a + (inZone(j) && c && UNITS[c.u].tier === MYTH && !UNITS[c.u].summon ? c.n : 0), 0));
  // growing Mythic: merge two ink pieces when their sizes add up to 3 or less
  g.inkPartner = i => { const c = g.cells[i]; if (!c || X.busy(c) || !UNITS[c.u].grow) return -1; const s = UNITS[c.u].grow; return g.cells.findIndex((d, j) => j !== i && modOf(j) === modOf(i) && d && !X.busy(d) && UNITS[d.u].grow && UNITS[d.u].grow! + s! <= 3); };
  g.inkMerge = i => { const j = g.inkPartner(i); if (j < 0 || g.over) return -1; const s = UNITS[g.cells[i]!.u].grow! + UNITS[g.cells[j]!.u].grow!; g.cells[j] = null; const c = g.cells[i]; c!.u = UIDX('ink' + s); c!.mana = 0; c!.actCd = 0; g.fx.push({ k: 'inkgrow', x: cellCenter(i)[0], y: cellCenter(i)[1], s, t: 1, d: 1 }); g.events.push('grow:' + s); return i; };
  // a Mythic needs a tile of its own: an empty tile, or one an ingredient leaves empty
  const craftRoom = (r: { need: string[] }) => g.cells.some((c, j) => inZone(j) && !c) || r.need.some(id => { const c = g.cells.find((d, j) => inZone(j) && d && !X.busy(d) && d.u === UIDX(id)); return !!c && c.n === 1; });
  g.canCraft = (r, p) => withP(p == null ? X.cp : p, () => owns(r.m) && !g.over && g.mythics() < MAX_MYTHIC && r.need.every(id => g.count(id) > 0) && craftRoom(r));
  g.craft = (r, p) => withP(p == null ? X.cp : p, () => {
    if (!g.canCraft(r)) return -1;
    for (const id of r.need) {
      const i = g.cells.findIndex((c, j) => inZone(j) && c && !X.busy(c) && c.u === UIDX(id));
      if (--g.cells[i]!.n <= 0) g.cells[i] = null;
    }
    const j = X.placeUnit(UIDX(r.m));
    if (j >= 0) { const S: any = g.pl[X.cp]; if (S) (S.fg = S.fg || {})[r.m] = (S.fg[r.m] || 0) + 1; }   // forges this battle, for signature items
    return j;
  });
  g.sell = i => withP(modOf(i), () => {
    const c = g.cells[i]; if (!c || c.lb || X.busy(c)) return;   // a Limit Break form can't be sold
    const s = TIERS[UNITS[c.u].tier].sell;
    if (!s) return;
    g.coins += s.coins || 0; g.gems += s.gems || 0;
    if (--c.n <= 0) g.cells[i] = null;
  });
  g.swap = (i, j) => { if (modOf(i) !== modOf(j)) return; const a = g.cells[i]; g.cells[i] = g.cells[j]; g.cells[j] = a; };
  // gift break (team): every 3 waves the battle pauses 20s and each player may send one Common, Rare or Epic to a teammate
  // team gift: one defender (not Mythic) to a teammate in every stretch of 20 waves, at any time
  g.giftLeft = p => TEAM && !g.over && g.giftUsed[p == null ? X.cp : p] !== g.nBrk;
  g.canGift = (i, to) => { const c = g.cells[i]; if (!TEAM || !c || g.over || X.busy(c)) return false; const p = modOf(i), u = UNITS[c.u]; if (!g.giftLeft(p) || to === p || to < 0 || to >= NP || u.tier >= MYTH || u.summon || u.grow) return false; return withP(to, () => X.hasRoom(c.u)); };
  g.gift = (i, to) => { if (!g.canGift(i, to)) return -1; const p = modOf(i), c = g.cells[i], u = c!.u; if (--c!.n <= 0) g.cells[i] = null; g.giftUsed[p] = g.nBrk; const j = withP(to, () => X.placeUnit(u)); const [x1, y1] = cellCenter(i), [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1, y1, x2, y2, u: UNITS[u].id, t: 1.2, d: 1.2 }); g.events.push('gift:' + p + ':' + to + ':' + UNITS[u].id); return j; };
  // reinforcements (team): twice in every stretch of 20 waves a player may lend one tile's defenders to a teammate for
  // 20 seconds. They fight on an empty tile in the teammate's field with their owner's levels; at home the tile waits (away).
  const RF_USES = 2, RF_TIME = 20;
  g.rfLeft = p => { const q = p == null ? X.cp : p; if (!TEAM || g.over) return 0; const u = g.rfUsed[q]; return RF_USES - (u && u[0] === g.nBrk ? u[1] : 0); };
  g.canSend = (i, to) => { const c = g.cells[i]; if (!TEAM || !c || g.over || X.busy(c)) return false; const p = modOf(i), u = UNITS[c.u];
    if (g.rfLeft(p) <= 0 || to === p || to < 0 || to >= NP || u.summon || u.grow) return false; return withP(to, () => X.zoneHasEmpty()); };
  g.send = (i, to) => {
    if (!g.canSend(i, to)) return -1;
    const p = modOf(i), c = g.cells[i]!, j = g.cells.findIndex((d, k) => !d && modOf(k) === to);
    const u = g.rfUsed[p]; g.rfUsed[p] = [g.nBrk, (u && u[0] === g.nBrk ? u[1] : 0) + 1];
    g.cells[j] = { ...c, mana: 0, cd: 0.3, atkT: 0, ultT: 0, actCd: 0, away: 0, rf: { p, t: RF_TIME, from: i } };
    c.away = RF_TIME;
    const [x1, y1] = cellCenter(i), [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1, y1, x2, y2, u: UNITS[c.u].id, t: 1.2, d: 1.2 });
    g.events.push('rf:' + p + ':' + to + ':' + UNITS[c.u].id); return j;
  };
  // Triple Bond (3 players): when each player has a different one of the Sun, Crystal and Storm Dragon, each taps Bond on
  // their dragon. Once all three are bonded they fuse into one Tri-Crown Dragon on the tile of the last dragon bonded.
  const triKind = (c: any) => { if (!c) return -1; const u = UNITS[c.u]; return TRI_DRAGONS.indexOf(u.lbOf || u.id); };
  g.triCells = () => {   // [tile of each player's dragon] when the three players hold the three different dragons, else null
    if (NP !== 3) return null;
    const pick: number[] = [];
    for (let p = 0; p < 3; p++) { const j = g.cells.findIndex((c, k) => modOf(k) === p && triKind(c) >= 0 && !X.busy(c)); if (j < 0) return null; pick.push(j); }
    const kinds = pick.map(j => triKind(g.cells[j])); return new Set(kinds).size === 3 ? pick : null;
  };
  g.canBond = i => { const c = g.cells[i]; if (!TEAM || NP !== 3 || g.over || !c || c.bond || triKind(c) < 0) return false; const T = g.triCells(); return !!T && T.includes(i); };
  g.bond = i => {
    if (!g.canBond(i)) return -1;
    g.cells[i]!.bond = 1; g.events.push('bond:' + modOf(i));
    const T = g.triCells()!;
    if (!T.every(j => g.cells[j]!.bond)) return i;
    for (const j of T) { const [x, y] = cellCenter(j); g.fx.push({ k: 'gift', x1: x, y1: y, x2: cellCenter(i)[0], y2: cellCenter(i)[1], u: UNITS[g.cells[j]!.u].id, t: 1.2, d: 1.2 }); if (j !== i) g.cells[j] = null; }
    g.cells[i] = { u: UIDX('tridragon'), n: 1, cd: 0.5, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 };
    for (const S of g.pl as any[]) (S.fg = S.fg || {}).tridragon = (S.fg.tridragon || 0) + 1;   // every bonded player forged it (signature items)
    g.flash = Math.max(g.flash, 0.6); g.shake = Math.max(g.shake, 0.6); g.events.push('tribond:' + modOf(i)); X.refreshAuras();
    return i;
  };
  return {  };
}
