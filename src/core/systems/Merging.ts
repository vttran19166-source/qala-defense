/* Merging: three of a kind into a higher tier, Mythic crafting from recipes, ink merges, selling, moving, gifting in teams.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { MAX_MYTHIC, MYTH, NEXT_TIER, TIERS, UIDX, UNITS, cellCenter, modOf } from '../data';
import type { GameCtx } from '../context';

export function createMerging(X: GameCtx) {
  const { NP, TEAM, g, inZone, owns, withP } = X;
  g.canMerge = i => withP(modOf(i), () => { const c = g.cells[i]; return !!c && c.n === 3 && UNITS[c.u].tier < 4 && UNITS.some(u => u.tier === NEXT_TIER(UNITS[c.u].tier) && owns(u.id)); });
  g.merge = i => withP(modOf(i), () => {
    if (!g.canMerge(i)) return -1;
    const t = UNITS[g.cells[i]!.u].tier;
    g.cells[i] = null;
    return X.placeUnit(X.randomOfTier(NEXT_TIER(t)));
  });
  g.count = (id, p) => withP(p == null ? X.cp : p, () => g.cells.reduce((a, c, j) => a + (inZone(j) && c && c.u === UIDX(id) ? c.n : 0), 0));
  g.mythics = (p) => withP(p == null ? X.cp : p, () => g.cells.reduce((a, c, j) => a + (inZone(j) && c && UNITS[c.u].tier === MYTH && !UNITS[c.u].summon ? c.n : 0), 0));
  // growing Mythic: merge two ink pieces when their sizes add up to 3 or less
  g.inkPartner = i => { const c = g.cells[i]; if (!c || !UNITS[c.u].grow) return -1; const s = UNITS[c.u].grow; return g.cells.findIndex((d, j) => j !== i && modOf(j) === modOf(i) && d && UNITS[d.u].grow && UNITS[d.u].grow! + s! <= 3); };
  g.inkMerge = i => { const j = g.inkPartner(i); if (j < 0 || g.over) return -1; const s = UNITS[g.cells[i]!.u].grow! + UNITS[g.cells[j]!.u].grow!; g.cells[j] = null; const c = g.cells[i]; c!.u = UIDX('ink' + s); c!.mana = 0; c!.actCd = 0; g.fx.push({ k: 'inkgrow', x: cellCenter(i)[0], y: cellCenter(i)[1], s, t: 1, d: 1 }); g.events.push('grow:' + s); return i; };
  // a Mythic needs a tile of its own: an empty tile, or one an ingredient leaves empty
  const craftRoom = (r: { need: string[] }) => g.cells.some((c, j) => inZone(j) && !c) || r.need.some(id => { const c = g.cells.find((d, j) => inZone(j) && d && d.u === UIDX(id)); return !!c && c.n === 1; });
  g.canCraft = (r, p) => withP(p == null ? X.cp : p, () => owns(r.m) && !g.over && g.mythics() < MAX_MYTHIC && r.need.every(id => g.count(id) > 0) && craftRoom(r));
  g.craft = (r, p) => withP(p == null ? X.cp : p, () => {
    if (!g.canCraft(r)) return -1;
    for (const id of r.need) {
      const i = g.cells.findIndex((c, j) => inZone(j) && c && c.u === UIDX(id));
      if (--g.cells[i]!.n <= 0) g.cells[i] = null;
    }
    return X.placeUnit(UIDX(r.m));
  });
  g.sell = i => withP(modOf(i), () => {
    const c = g.cells[i]; if (!c || c.lb) return;   // a Limit Break form can't be sold
    const s = TIERS[UNITS[c.u].tier].sell;
    if (!s) return;
    g.coins += s.coins || 0; g.gems += s.gems || 0;
    if (--c.n <= 0) g.cells[i] = null;
  });
  g.swap = (i, j) => { if (modOf(i) !== modOf(j)) return; const a = g.cells[i]; g.cells[i] = g.cells[j]; g.cells[j] = a; };
  // gift break (team): every 3 waves the battle pauses 20s and each player may send one Common, Rare or Epic to a teammate
  // team gift: one defender (not Mythic) to a teammate in every stretch of 20 waves, at any time
  g.giftLeft = p => TEAM && !g.over && g.giftUsed[p == null ? X.cp : p] !== g.nBrk;
  g.canGift = (i, to) => { const c = g.cells[i]; if (!TEAM || !c || g.over) return false; const p = modOf(i), u = UNITS[c.u]; if (!g.giftLeft(p) || to === p || to < 0 || to >= NP || u.tier >= MYTH || u.summon || u.grow) return false; return withP(to, () => X.hasRoom(c.u)); };
  g.gift = (i, to) => { if (!g.canGift(i, to)) return -1; const p = modOf(i), c = g.cells[i], u = c!.u; if (--c!.n <= 0) g.cells[i] = null; g.giftUsed[p] = g.nBrk; const j = withP(to, () => X.placeUnit(u)); const [x1, y1] = cellCenter(i), [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1, y1, x2, y2, u: UNITS[u].id, t: 1.2, d: 1.2 }); g.events.push('gift:' + p + ':' + to + ':' + UNITS[u].id); return j; };
  return {  };
}
