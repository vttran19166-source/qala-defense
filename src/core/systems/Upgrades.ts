/* Upgrades: in-battle upgrades (coins/gems), tap skills, Crystal Dragon gem levels, boost.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { CFG, EXT, SWORDS, TIERS, UIDX, UNITS, cellCenter, empCost, glChance, modOf, pathPos } from '../data';
import type { GameCtx } from '../context';

export function createUpgrades(X: GameCtx) {
  const { g, inZone, rnd, withP } = X;
  // tap-to-use skills (Spawn Inkling, Draw Sword): gauge must be full and the cooldown over
  g.empCost = (c, A) => A.k === 'levelup' ? UNITS[c.u].gl!.cost : empCost(c, A);
  g.glChance = c => glChance(c);
  g.canAct = i => withP(modOf(i), () => { const c = g.cells[i]; if (!c || g.over || g.breakT) return false; const A = UNITS[c.u].act; if (!A) return false;
    if (A.k === 'empower') return (c.pw || 0) < A.max && g.gems >= empCost(c, A);
    if (A.k === 'levelup') { const gl = UNITS[c.u].gl; return (c.pw || 0) < gl!.max - 1 && g.gems >= gl!.cost; }
    if ((c.actCd || 0) > 0 || (!A.free && c.mana < 100)) return false;
    if (A.k === 'reabsorb') return g.cells.some((d, j) => d && inZone(j) && UNITS[d.u].id === 'ink3');
    return A.k !== 'spawn' || X.zoneHasEmpty(); });
  g.act = i => withP(modOf(i), () => {
    if (!g.canAct(i)) return -1;
    const c = g.cells[i], u = UNITS[c!.u], A = u.act, [cx, cy] = cellCenter(i);
    if (EXT.acts[A!.k]) { if (!A!.free) c!.mana = 0; if (A!.cd) c!.actCd = A!.cd; EXT.acts[A!.k]({ g, u, c: c!, U: A!, A, i, dmg: u.dmg * g.cellMult(c!, u), cx, cy, near: X.near, hit: X.hit, live: () => g.enemies.filter(e => e.hp > 0), pathPos, rnd }); return i; }
    if (A!.k === 'levelup') {
      const gl = u.gl, ok = rnd() < glChance(c!);
      g.gems -= gl!.cost;
      if (ok) { c!.pw = (c!.pw || 0) + 1; g.events.push('glup:' + i + ':' + (c!.pw + 1)); }
      else { const was = (c!.pw || 0) + 1; c!.pw = 0; g.events.push('glfail:' + i + ':' + was); }
      return i;
    }
    if (A!.k === 'empower') {
      g.gems -= empCost(c!, A!); c!.pw = (c!.pw || 0) + 1;
      g.fx.push({ k: 'ulttxt', n: 'Empowered Lv ' + c!.pw, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#c084ff' }); g.flash = Math.max(g.flash, 0.12);
      return i;
    }
    if (!A!.free) c!.mana = 0; c!.actCd = A!.cd;
    if (A!.k === 'haste') {   // Sunrise Call: itself and the 4 touching tiles attack faster for a while
      for (const j of [i].concat(X.neigh(i))) { const d = g.cells[j]; if (d && inZone(j)) { d.hasteT = A!.t; d.hasteV = A!.v; } }
      g.fx.push({ k: 'ulttxt', n: A!.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color }); g.flash = Math.max(g.flash, 0.15);
      return i;
    }
    if (A!.k === 'reabsorb') {   // the Inkling flows back into the nearest Ink Titan: +v damage per hit for the battle
      let best = -1, bd = 1e9;
      g.cells.forEach((d, j) => { if (d && inZone(j) && UNITS[d.u].id === 'ink3') { const [x, y] = cellCenter(j), dd = (x - cx) ** 2 + (y - cy) ** 2; if (dd < bd) { bd = dd; best = j; } } });
      const T = g.cells[best]!; T.absorb = (T.absorb || 0) + A!.v; T.absorbed = (T.absorbed || 0) + 1;
      g.cells[i] = null;
      const [x2, y2] = cellCenter(best); g.fx.push({ k: 'inkspawn', x1: cx, y1: cy, x2, y2, t: 0.8, d: 0.8 });
      g.fx.push({ k: 'ulttxt', n: '+' + A!.v + ' damage', u: 'ink3', x: x2, y: y2 - 34, t: 1.4, d: 1.4, c: '#c9a6ff' }); g.events.push('absorb:' + best);
      return best;
    }
    if (A!.free) {
      const dmg = u.dmg * g.cellMult(c!, u), live = g.enemies.filter(e => e.hp > 0);
      if (A!.k === 'dive') for (const e of live) { if (!e.boss) e.d = Math.max(0, e.d - A!.push); X.slowE(e, A!.f, A!.t); }
      if (A!.k === 'freeze') for (const e of live) e.stunT = Math.max(e.stunT || 0, e.boss ? A!.s / 2 : A!.s);
      if (A!.k === 'flare') for (const e of live) X.hit(e, dmg * A!.m, u);
      if (A!.k === 'strike' && live.length) { const t = live.reduce((a, b) => b.hp > a.hp ? b : a); const [x, y] = pathPos(t.d); X.hit(t, dmg * A!.m, u, A!.s); g.fx.push({ k: 'ult_cuts', pts: [[x - 10, y - 260], [x, y]], col: '150,215,255', bolt: 1, t: 0.8, d: 0.8 }); }
      g.fx.push({ k: 'ulttxt', n: A!.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color });
      g.shake = Math.max(g.shake || 0, A!.k === 'freeze' ? 0.5 : 0.3); g.flash = Math.max(g.flash, A!.k === 'flare' ? 0.35 : 0.2);
      return i;
    }
    if (A!.k === 'spawn') {
      const empty = g.cells.map((d, j) => d || !inZone(j) ? -1 : j).filter(j => j >= 0), nb = empty.filter(j => X.neigh(i).includes(j)), j = (nb.length ? nb : empty)[0];
      g.cells[j] = { u: UIDX('inkling'), n: 1, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 };
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'inkspawn', x1: cx, y1: cy, x2, y2, t: 1, d: 1 }); g.fx.push({ k: 'ulttxt', n: A!.n, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color }); g.shake = 0.3;
      return j;
    }
    if (A!.k === 'draw') {
      let r = rnd(), k = 0; while (k < SWORDS.length - 1 && r >= SWORDS[k].p) { r -= SWORDS[k].p; k++; }
      c!.sword = k; const S = SWORDS[k];
      g.fx.push({ k: 'swordraw', x: cx, y: cy, col: S.col, tier: k, t: 1.2, d: 1.2 }); g.fx.push({ k: 'ulttxt', n: S.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.6, d: 1.6, c: S.col });
      if (k >= 2) { g.shake = 0.35; g.flash = k === 3 ? 0.4 : 0.2; } g.events.push('sword:' + k);
      return i;
    }
    return -1;
  });
  g.upCost = (k, p) => withP(p == null ? X.cp : p, () => k === 0 ? { coins: 40 + 30 * g.up[0] } : { gems: 2 + g.up[1] });
  g.canUp = (k, p) => withP(p == null ? X.cp : p, () => { const c = g.upCost(k); return k === 0 ? g.coins >= c.coins! : g.gems >= c.gems!; });
  g.upgrade = (k, p) => withP(p == null ? X.cp : p, () => {
    if (!g.canUp(k)) return false;
    const c = g.upCost(k);
    if (k === 0) g.coins -= c.coins!; else g.gems -= c.gems!;
    g.up[k]++; return true;
  });
  g.canBoost = () => false;
   // the 2× Power button is gone; 'Battle cry' perk now gives flat damage instead
  g.boost = (p) => withP(p == null ? X.cp : p, () => { if (!g.canBoost()) return false; g.boostT = g.boostDur; g.boostCd = CFG.boostCd; return true; });
  return {  };
}
