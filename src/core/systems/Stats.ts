/* Stats: damage and speed multipliers (levels, perks, auras, buffs), special chance/power, unit info read-outs.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { AWAKE, CFG, MYTH, ROLE, SWORDS, UNITS, inkBonus, isMid, modOf, sigKey, unitLvMult, weaponOf } from '../data';
import type { GameCtx } from '../context';

export function createStats(X: GameCtx) {
  const { P, g, ulv, withP } = X;
  g.richB = () => Math.floor(Math.max(0, g.coins) / 100) * P('rich');   // Treasury Might: no cap (owner's rule)
  g.standB = () => g.enemies.length >= g.cap * 0.5 ? P('stand') : 0;
  g.unitMult = u => (1 + CFG.upPct * g.up[u.tier < 4 ? 0 : 1]) * (1 + 0.02 * P('boost')) * unitLvMult(u, ulv(u)) * (1 + P('train')) * (u.tier === MYTH ? 1 + P('myth') : 1)
    * (1 + (u.melee ? P('melee') : P('ranged')) + g.richB() + g.standB()) * (u.melee ? 1 + CFG.melee : 1);
  g.spChance = u => u.sp ? u.sp.c! * (ulv(u) >= 5 ? 1.5 : 1) : 0;   // the Caravan Trader has no special
  g.spPower = u => ulv(u) >= 10 ? 2 : 1;
  // signature items that raise a team aura (data.ts SIGS): Sky Roc, Fortress Tortoise, Star Astronomer, Orbital Tower, Storm Dragon
  const SIG_AURA: Record<string, Record<string, number>> = { roc: { slowall: 0.04 }, tortoise: { allbrk: 0.05 }, astro: { crit: 0.03 }, sat: { fams: 0.05 } };
  const LAMP = UNITS.find(u => u.id === 'beacon')!.pas!.v!;   // Guiding Light
  const SIG_TECH = 0.1, SIG_SELFSPD = 0.1;   // Signal Booster (Target Lock), Thunder Scale (Charged Air)
  /* The auras only change when a tile gets another defender, one is lent away or comes back, or one takes its second form.
     Everything else they read is fixed for the battle, so a step without such a change keeps the last result. */
  const was: { c: any; u: number; away: boolean; tf: number }[] = [];
  function changed() {
    let ch = was.length !== g.cells.length; was.length = g.cells.length;
    for (let i = 0; i < g.cells.length; i++) {
      const c = g.cells[i], w = was[i] || (was[i] = { c: undefined, u: -1, away: false, tf: 0 }), u = c ? c.u : -1, away = !!c && c.away! > 0, tf = c && c.tf ? 1 : 0;
      if (w.c !== c || w.u !== u || w.away !== away || w.tf !== tf) { w.c = c; w.u = u; w.away = away; w.tf = tf; ch = true; }
    }
    return ch;
  }
  function refreshAuras() {
    if (!changed()) return;
    const A = { fam: {} as Record<string, number>, famSpd: {} as Record<string, number>, all: 0, allSpd: 0, slowAll: 0, coin: 0, gauge: 0, brk: 0, penP: 0, penS: 0, crit: 0, exec: 0, execHp: 0 };
    // Team boosts of the same kind stack: the strongest counts fully, every other one adds half its value.
    // Copies of the same Mythic line (base or Limit Break, any player) count once, with their best value.
    const src: Record<string, Record<string, number>> = {};
    const put = (key: string, from: string, v: number) => { const m = src[key] || (src[key] = {}); m[from] = Math.max(m[from] || 0, v); };
    const total = (key: string) => { const v = Object.values(src[key] || {}).sort((a, b) => b - a); return v.reduce((t, x, k) => t + (k ? x / 2 : x), 0); };
    g.cells.forEach((c, ci) => { if (!c || c.away! > 0) return; const p0 = UNITS[c.u].pas; if (!p0) return;
      const sk = sigKey(UNITS[c.u]), mine = X.metas[X.own(ci)].sig.has(sk), SB = mine ? SIG_AURA[sk] || {} : {};   // signature items raise the owner's team aura
      for (const p0b of [p0].concat(p0.x || [])) { const pk = p0b.k || '', p = pk in SB ? { ...p0b, v: (p0b.v || 0) + SB[pk], hp: pk === 'execute' ? (p0b.hp || 0.2) + (SB.executeHp || 0) : p0b.hp } : p0b;
      if (p.k === 'pen') put('penS', sk, p.v);   // Star Astronomer: Special penetration for the team
      if (p.k === 'penp') put('penP', sk, p.v);  // (for future Physical penetration supports)
      if (p.k === 'crit') put('crit', sk, p.v);
      if (p.k === 'fam') put('fam:' + p.fam, sk, p.v);
      if (p.k === 'famspd') put('famSpd:' + p.fam, sk, p.v);
      if (p.k === 'all') put('all', sk, p.v);
      if (p.k === 'allspd') put('allSpd', sk, p.v);
      if (p.k === 'slowall') put('slowAll', sk, p.v);
      if (p.k === 'fams') for (const f of p.fams) put('fam:' + f, sk, p.v);
      if (p.k === 'allbrk') put('brk', sk, p.v);
      if (p.k === 'execute') { put('exec', sk, p.v); A.execHp = Math.max(A.execHp, p.hp || 0.2); }   // Falconer / Apex Hunter: wounded raiders take more
      if (p.k === 'allgauge') put('gauge', sk, p.v);
      if (p.k === 'coin') A.coin = 1; } });
    for (const key of Object.keys(src)) {
      const v = total(key);
      if (key.startsWith('fam:')) A.fam[key.slice(4)] = v;
      else if (key.startsWith('famSpd:')) A.famSpd[key.slice(7)] = v;
      else (A as any)[key] = v;
    }
    A.slowAll = Math.min(0.6, A.slowAll);
    if (g.cells.some(c => c && c.tf)) A.all += 0.05;
    g.cells.forEach((c, i) => { if (c) c.mid = isMid(i); });
    g.cells.forEach((c, i) => { if (!c) return; c.ward = X.neigh(i).some(j => g.cells[j] && UNITS[g.cells[j].u].pas && UNITS[g.cells[j].u].pas!.k === 'auraspd') ? 0.1 : 0; });
    // Orbital Tower signal boost: Tech defenders on the 4 tiles touching it
    const hasX = (q: any, k: string) => !!q && !!q.x && q.x.some((p: any) => p.k === k);
    // (the boost is the passive itself, k 'ntech', or an extra effect of it; Signal Booster adds +10%)
    const ntech = (q: any) => !q ? 0 : q.k === 'ntech' ? q.v : hasX(q, 'ntech') ? q.x.find((p: any) => p.k === 'ntech').v : 0;
    g.cells.forEach((c, i) => { if (!c) return; c.techB = UNITS[c.u].fam === 'tech' ? X.neigh(i).reduce((m, j) => { const d = g.cells[j], v = d ? ntech(UNITS[d.u].pas) : 0;
      return v ? Math.max(m, v + (X.metas[modOf(j)] && X.metas[modOf(j)].sig.has(sigKey(UNITS[d!.u])) ? SIG_TECH : 0)) : m; }, 0) : 0; });
    // neighbour damage auras: a plain aura (Flame Sword Master, Ronin) reaches every neighbour; an aura with families
    // (Iron Colossus, Citadel Engine: Ranged and Tech) only neighbours of those families. Each kind: the strongest neighbour counts
    g.cells.forEach((c, i) => { if (!c) return; const f = UNITS[c.u].fam; c.rally = 0; c.famB = 0;
      for (const j of X.neigh(i)) { const q = g.cells[j] && UNITS[g.cells[j]!.u].pas; if (!q || q.k !== 'aura') continue;
        if (!q.fams) c.rally = Math.max(c.rally, q.v); else if (q.fams.includes(f)) c.famB = Math.max(c.famB, q.v); } });
    // Sword Captain's Drill: sword allies beside him (never himself or another Captain)
    g.cells.forEach((c, i) => { if (!c) return; c.drill = 0; const u = UNITS[c.u]; if (weaponOf(u) !== 'sword' || u.id === 'captain') return;
      for (const j of X.neigh(i)) { const d = g.cells[j], q = d && !(d.away! > 0) ? UNITS[d.u].pas : null; if (q && q.k === 'drill') c.drill = Math.max(c.drill, q.v!); } });
    g.aura = A;
    // Beacon Tower: one light per player; without a chosen ally it shines on the strongest defender
    for (let p = 0; p < X.NP; p++) {
      const own = g.zone(p), on = own.some(i => { const c = g.cells[i]; return !!c && !(c.away! > 0) && !!UNITS[c.u].pas && UNITS[c.u].pas!.k === 'lamp'; });
      (g.aura.lamp || (g.aura.lamp = []))[p] = on;
      if (on && !g.mirror && !own.some(i => g.cells[i] && g.cells[i]!.lit)) { const j = X.strongest(p); if (j >= 0) g.cells[j]!.lit = 1; }
    }
  }
  /** the defender in this player's field with the most damage per second that the light or the whetstone can help */
  X.strongest = (p, among) => { let best = -1, bd = -1; for (const i of among || g.zone(p)) { const c = g.cells[i]; if (!c || X.busy(c) || ROLE[UNITS[c.u].id] === 'sup') continue; const d = g.cellInfo(i).dps; if (d > bd) { bd = d; best = i; } } return best; };
  // Ronin's awakened swords: damage of Iron and Jade, speed of Frost
  const swSum = (c: any, k: 'dmg' | 'spd') => { let v = 0; if (c.sws) for (let i = 0; i < AWAKE.length; i++) if (c.sws >> i & 1) v += AWAKE[i][k] || 0; return v; };
  const lampSpd = (c: any) => c.lit && g.aura.lamp && g.aura.lamp[X.cp] ? LAMP : 0;
  g.buffV = () => g.buffs.reduce((a, b) => a + b.v, 0);
  g.cellMult = (c, u) => g.unitMult(u) * (c.rf ? g.tw.rfX : 1) * (u.stack ? (1 + u.stack.per! * (sigKey(u) === 'wanderer' && X.sig('wanderer') ? 1.5 : 1) * Math.min(c.st || 0, u.stack.n)) * (c.tf ? u.stack.tf : 1) : 1) * (u.gl ? u.gl.mul[Math.min(u.gl.max - 1, c.pw || 0)] : 1 + 0.3 * (c.pw || 0)) * (1 + (c.mid ? 0.1 : 0) + (c.rally || 0) + (c.famB || 0) + (c.techB || 0) + (g.aura.fam[u.fam] || 0) + g.aura.all + g.buffV() + (c.shpT! > 0 ? c.shpV! : 0) + (u.swords ? SWORDS[c.sword || 0].dmg : 0) + 0.1 * (c.tmp || 0))
    * (1 + swSum(c, 'dmg')) * (c.absorbed && /^ink3/.test(u.id) ? 1 + inkBonus(c.absorbed) : 1);   // Ink Titan / Ink Kraken: reabsorbed Inklings (+35% each, less after the 5th), multiplied
  g.cellRate = (c, u) => u.rate * c.n * (1 + (g.aura.famSpd[u.fam] || 0) + (c.ward || 0) + (g.aura.allSpd || 0) + (u.quick && c.qsT > 0 ? u.quick.v : 0) + (c.hasteT > 0 ? c.hasteV : 0) + lampSpd(c) + swSum(c, 'spd') + (u.frenzy ? (c.fz || 0) * u.frenzy.per : 0)
    + (u.pas && u.pas.k === 'selfspd' ? u.pas.v! + (X.sig(sigKey(u)) ? SIG_SELFSPD : 0) : 0));   // Storm / Tempest Dragon: its own attacks only
  g.cellInfo = i => withP(X.own(i), () => g.cellInfo0(i));
  g.cellInfo0 = i => { const c = g.cells[i]; if (!c) return null; const u = UNITS[c.u], m = g.cellMult(c, u), dmg = u.dmg * m, rate = g.cellRate(c, u);
    const targets = u.chain ? u.chain * 0.6 : u.splash ? 2 : 1;
    return { dmg, rate, dps: dmg * rate, area: targets > 1, mult: m, rally: c.rally || 0, fam: g.aura.fam[u.fam] || 0, all: g.aura.all, buff: g.buffV(), spd: (g.aura.famSpd[u.fam] || 0) + (c.ward || 0) + (g.aura.allSpd || 0) + lampSpd(c), mana: c.mana }; };
  return { refreshAuras };
}
