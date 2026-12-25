/* Upgrades: in-battle upgrades (coins/gems), tap skills, Crystal Dragon gem levels, boost.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { AWAKE, BOSS, CFG, EXT, armySize, heldSwords, roadNear, FLOCK, LB_BEASTS, LB_HAMMER, LB_UNIT, SWORDS, TIERS, UIDX, UNITS, cellCenter, empCost, glChance, isMid, modOf, pathPos, prog, weaponOf, LOCK } from '../data';
import type { GameCtx } from '../context';

export function createUpgrades(X: GameCtx) {
  const { g, inZone, rnd, withP } = X;
  // tap-to-use skills (Spawn Inkling, Draw Sword): gauge must be full and the cooldown over
  g.empCost = (c, A) => A.k === 'levelup' ? UNITS[c.u].gl!.cost : empCost(c, A);
  const hearthNeed = () => X.sig('sundragon') ? 1 : 2;   // Hearth Coal: 1 Fire Dragon is enough
  const sigGl = (c: any) => (c.pw || 0) >= 8 && X.sig('jewel') ? 0.75 : glChance(c);   // Dragon's Pearl: Lv 9 to 10 at 75%
  g.glChance = c => sigGl(c);
  /** Ronin draws an awakened sword he does not hold yet, each of them with the same chance (his ultimate, or 1 gem) */
  X.drawAwake = (c, u, cx, cy) => {
    const free = AWAKE.map((_, k) => k).filter(k => !((c.sws || 0) >> k & 1)), k = free[Math.floor(rnd() * free.length)], S = AWAKE[k]; c.sws = (c.sws || 0) | 1 << k;
    g.fx.push({ k: 'swordraw', x: cx, y: cy, col: S.col, tier: 3, t: 1.2, d: 1.2 }); g.fx.push({ k: 'sptxt', n: S.n, u: u.id, x: cx, y: cy - 50, t: 1.6, d: 1.6, c: S.col }); g.events.push('sword:3');
  };
  g.canAct = (i, mode) => withP(modOf(i), () => { const c = g.cells[i]; if (!c || g.over || g.breakT || X.busy(c)) return false; const u = UNITS[c.u];
    if (mode === 2) return canLbAct(i, c, u, true);
    if (mode === 3) return !!u.gemAct && g.gems >= u.gemAct.gems! && heldSwords(c.sws).length < u.ult!.max;   // only its own button: never a quick tap or a bot
    if (mode !== 1 && canLbAct(i, c, u)) return true;
    const A = u.act; if (!A) return false;
    if (A.k === 'empower') return (c.pw || 0) < A.max && g.gems >= empCost(c, A);
    if (A.k === 'levelup') { const gl = u.gl; return (c.pw || 0) < gl!.max - 1 && g.gems >= gl!.cost; }
    if ((c.actCd || 0) > 0 || (!A.free && c.mana < 100)) return false;
    if (A.k === 'serve' && c.serveWave === g.wave) return false;
    if (A.k === 'reabsorb') return g.cells.some((d, j) => d && inZone(j) && (UNITS[d.u].id === 'ink3' || UNITS[d.u].id === 'ink3_x'));
    if (A.k === 'pot') return X.metas[X.cp].lbu.has('chef') && !c.lb && potPick(i) >= 0;
    if (A.k === 'temper') return X.metas[X.cp].lbu.has('blaze') && !c.lb && !c.tempered && g.gems >= (A.gems || 1) && temperPick(i) >= 0;
    if (A.k === 'furnace') return X.metas[X.cp].lbu.has('colossus') && !c.lb && (c.prs || 0) < 10 && furnacePick(i) >= 0;
    if (A.k === 'hearth') return X.metas[X.cp].lbu.has('sundragon') && !c.lb && (c.drg || 0) < hearthNeed() && hearthPick(i) >= 0;
    if (A.k === 'fuseStorm') return X.metas[X.cp].lbu.has('stormdrg') && !c.lb && !c.stormFused && stormPick(i) >= 0;
    if (A.k === 'uplink') return X.metas[X.cp].lbu.has('sat') && !c.lb && !c.synced && uplinkReady(i);
    if (A.k === 'serve') return g.gems >= A.gems;
    if (A.k === 'formation') return !(g.formT! > 0);                            // two Captains take turns
    if (A.k === 'sharpen') return X.strongest(X.cp, X.neigh(i)) >= 0;
    if (A.k === 'net') return !!netTarget(i, u);
    if (A.k === 'lamp') return mode != null && mode >= 100 ? lampAt(i, mode) >= 0 : g.zone(X.cp).some(j => lampAt(i, 100 + j) >= 0);   // the button works while there is another ally to light
    if (A.k === 'fracture') return !!bossIn(i, u);
    if (A.k === 'lockdown') return !g.lock && g.gems >= g.lockCost(modOf(i)) && !!bossIn(i, u);
    return A.k !== 'spawn' || X.zoneHasEmpty(); });
  /** Rope Archer: the raider furthest along in his reach, with somebody near it to tie to */
  const netTarget = (i: number, u: any) => { const [x, y] = cellCenter(i), L = X.near(x, y, u.range).sort((a, b) => prog(b.d) - prog(a.d)); return L.length > 1 ? L[0] : null; };
  /** Beacon Tower: the ally the light moves to. mode 100 + tile: the one the player tapped; otherwise the strongest. -1: already there, or nobody */
  const lampAt = (i: number, mode?: number) => { const j = mode != null && mode >= 100 ? mode - 100 : X.strongest(X.cp), d = g.cells[j]; return d && j !== i && inZone(j) && !X.busy(d) && UNITS[d.u].id !== 'beacon' && !d.lit ? j : -1; };
  /** Worldbreaker: the boss in his reach that the ground can still swallow */
  const bossIn = (i: number, u: any) => { const [x, y] = cellCenter(i); return X.near(x, y, u.range * (isMid(i) ? 1.3 : 1)).find(e => e.boss); };
  /** Orbital Lockdown: 5 gems, 2 more after every one this player fired in this battle */
  g.lockCost = p => { const A = UNITS[UIDX('sat_x')].act as any; return A.gems + A.more * ((g.pl[p ?? g.me] as any).orb || 0); };
  g.act = (i, mode) => withP(modOf(i), () => {
    if (!g.canAct(i, mode)) return -1;
    const c = g.cells[i], u = UNITS[c!.u], useLb = mode === 2 || (mode !== 1 && canLbAct(i, c!, u)), A = mode === 3 ? u.gemAct : useLb ? u.lbAct : u.act, [cx, cy] = cellCenter(i);
    const lampTo = A!.k === 'lamp' ? lampAt(i, mode) : 0; if (lampTo < 0) return -1;   // no ally tapped and the strongest already has the light: nothing to do
    X.tally('tap');   // Weekly Challenges: a tap skill used
    if (A!.k === 'serve') c!.serveWave = g.wave;
    if (EXT.acts[A!.k]) { if (!A!.free) c!.mana = 0; if (A!.cd) c!.actCd = A!.cd; EXT.acts[A!.k]({ g, u, c: c!, U: A!, A, i, dmg: u.dmg * g.cellMult(c!, u), cx, cy, near: X.near, hit: X.hit, live: () => g.enemies.filter(e => e.hp > 0), pathPos, rnd }); return i; }
    if (A!.k === 'levelup') {
      const gl = u.gl, ok = rnd() < sigGl(c!);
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
    if (A!.k === 'lockdown') {   // the battle stands still from the next step on (game.ts)
      const e = bossIn(i, u)!, p = modOf(i), S = g.pl[p] as any; g.gems -= g.lockCost(p); S.orb = (S.orb || 0) + 1; c!.actCd = A!.cd!;
      g.lock = { n: g.lockN = (g.lockN || 0) + 1, t: LOCK.t, p, i, e: e.id, hit: 0 }; g.events.push('lock:' + i); return i;
    }
    if (!A!.free) c!.mana = 0; if (A!.cd) c!.actCd = A!.cd * (A!.k === 'spawn' && X.sig('ink1') ? 0.75 : 1);   // Ink Well: Inklings 25% sooner
    if (A!.k === 'formation' || A!.k === 'sharpen' || A!.k === 'net' || A!.k === 'lamp') {   // the four Supporters of 23 Dec
      let at = i, n = A!.n + '!';
      if (A!.k === 'formation') { g.formT = A!.t; g.flash = Math.max(g.flash, 0.2); g.cells.forEach((d, j) => { if (d && d !== c && weaponOf(UNITS[d.u]) === 'sword') { const [x, y] = cellCenter(j); g.fx.push({ k: 'burst', x, y, r: 26, c: '#ffe9b0', t: 0.5, d: 0.5 }); } }); }
      if (A!.k === 'sharpen') { at = X.strongest(X.cp, X.neigh(i)); const d = g.cells[at]!; d.shpT = A!.t; d.shpV = A!.v; n = 'Sharpened!'; }
      if (A!.k === 'net') X.tie(netTarget(i, u)!, A!.cnt, A!.t, u.range * 2);
      if (A!.k === 'lamp') { for (const j of g.zone(X.cp)) if (g.cells[j]) g.cells[j]!.lit = 0; at = lampTo; g.cells[at]!.lit = 1; n = 'In the light!'; }
      const [x, y] = cellCenter(at); g.fx.push({ k: 'ulttxt', n, u: u.id, x, y: y - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color });
      return i;
    }
    if (A!.k === 'haste') {   // Sunrise Call: itself and the 4 touching tiles attack faster for a while
      for (const j of [i].concat(X.neigh(i))) { const d = g.cells[j]; if (d && inZone(j)) { d.hasteT = A!.t; d.hasteV = A!.v; } }
      g.fx.push({ k: 'ulttxt', n: A!.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color }); g.flash = Math.max(g.flash, 0.15);
      return i;
    }
    if (A!.k === 'dawncall') {   // Dawn Sovereign: +65% to self/neighbours, +20% to all other allies
      const nbList = [i].concat(X.neigh(i)), nb = new Set(nbList), nbPts: number[][] = [];
      g.cells.forEach((d, j) => { if (!d || !inZone(j)) return; const v = nb.has(j) ? A!.v : A!.teamV; d.hasteT = Math.max(d.hasteT || 0, A!.t); d.hasteV = Math.max(d.hasteV || 0, v); if (nb.has(j)) nbPts.push(cellCenter(j)); });
      c!.actPoseT = 0.8;
      g.fx.push({ k: 'dawn_call', x: cx, y: cy, pts: nbPts, t: 0.95, d: 0.95 });
      g.fx.push({ k: 'ulttxt', n: A!.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color }); g.flash = Math.max(g.flash, 0.2);
      return i;
    }
    if (A!.k === 'reabsorb') {   // the Inkling flows back into the nearest Ink Titan: +v (35%) damage for the battle, multiplied (Stats cellMult)
      let best = -1, bd = 1e9;
      g.cells.forEach((d, j) => { if (d && inZone(j) && (UNITS[d.u].id === 'ink3' || UNITS[d.u].id === 'ink3_x')) { const [x, y] = cellCenter(j), dd = (x - cx) ** 2 + (y - cy) ** 2; if (dd < bd) { bd = dd; best = j; } } });
      const T = g.cells[best]!; T.absorbed = (T.absorbed || 0) + 1; X.refreshAuras();
      g.cells[i] = null;
      const [x2, y2] = cellCenter(best); g.fx.push({ k: 'inkspawn', x1: cx, y1: cy, x2, y2, t: 0.8, d: 0.8 });
      g.fx.push({ k: 'ulttxt', n: '+' + Math.round(A!.v * 100) + '% damage', u: 'ink3', x: x2, y: y2 - 34, t: 1.4, d: 1.4, c: '#c9a6ff' }); g.events.push('absorb:' + best);
      return best;
    }
    if (A!.k === 'pot') {   // Into the Pot: a neighbouring Beast family defender goes into the Grand Chef's pot
      const j = potPick(i), d = g.cells[j]!, id = UNITS[d.u].id;
      if (--d.n <= 0) g.cells[j] = null;
      c!.pot = (c!.pot || []).concat(id);
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1: x2, y1: y2, x2: cx, y2: cy, u: id, t: 1, d: 1 });
      g.fx.push({ k: 'ulttxt', n: 'Into the Pot ' + c!.pot.length + '/' + LB_BEASTS.length, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#ffb070' });
      g.events.push('pot:' + i);
      return i;
    }
    if (A!.k === 'temper') {   // Flame Sword Master: sacrifice a neighbouring Blade defender + 1 gem to temper
      const j = temperPick(i), d = g.cells[j]!, id = UNITS[d.u].id;
      g.gems -= (A!.gems || 1);
      if (--d.n <= 0) g.cells[j] = null;
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1: x2, y1: y2, x2: cx, y2: cy, u: id, t: 0.9, d: 0.9 });
      const rates: Record<string, number> = { sword: 0.15, twin: 0.35, master: 0.65, lance: 1 };
      if (rnd() < (rates[id] ?? 0.15) + (X.sig('blaze') ? 0.15 : 0)) {   // Ember Whetstone: +15% with every Blade
        c!.tempered = 1;
        g.fx.push({ k: 'ulttxt', n: 'Blade Tempered!', u: u.id, x: cx, y: cy - 34, t: 1.6, d: 1.6, c: '#ffb84d' });
        g.events.push('temper:ok:' + i);
      } else {
        c!.tmp = (c!.tmp || 0) + 1;
        g.fx.push({ k: 'ulttxt', n: 'Temper +10% (' + c!.tmp + ')', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#ff8a5a' });
        g.events.push('temper:fail:' + i);
      }
      return i;
    }
    if (A!.k === 'furnace') {   // Iron Colossus: sacrifice neighbouring Tech or Creature defender for Steam Pressure
      const j = furnacePick(i), d = g.cells[j]!, du = UNITS[d.u];
      if (--d.n <= 0) g.cells[j] = null;
      const gain = (({ 0: 1, 2: 2, 3: 3, 4: 5 } as Record<number, number>)[du.tier] || 1) + (X.sig('colossus') ? 1 : 0);   // Spare Furnace: +1 Steam
      c!.prs = (c!.prs || 0) + gain;
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1: x2, y1: y2, x2: cx, y2: cy, u: du.id, t: 0.9, d: 0.9 });
      g.fx.push({ k: 'ulttxt', n: 'Steam ' + c!.prs + '/10', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#ffd98a' });
      g.events.push('furnace:' + i + ':' + c!.prs);
      return i;
    }
    if (A!.k === 'hearth') {   // Sun Dragon: absorb neighbouring Fire Dragon
      const j = hearthPick(i), d = g.cells[j]!;
      if (--d.n <= 0) g.cells[j] = null;
      c!.drg = (c!.drg || 0) + 1;
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1: x2, y1: y2, x2: cx, y2: cy, u: 'dragon', t: 1, d: 1 });
      g.fx.push({ k: 'ulttxt', n: 'Sun Hearth ' + c!.drg + '/' + hearthNeed(), u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#ffb84d' });
      g.events.push('hearth:' + i + ':' + c!.drg);
      return i;
    }
    if (A!.k === 'fuseStorm') {   // Storm Dragon: absorb neighbouring Storm Archer
      const j = stormPick(i), d = g.cells[j]!;
      if (--d.n <= 0) g.cells[j] = null;
      c!.stormFused = 1;
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1: x2, y1: y2, x2: cx, y2: cy, u: 'storm', t: 1, d: 1 });
      g.fx.push({ k: 'ulttxt', n: 'Storm Fused!', u: u.id, x: cx, y: cy - 34, t: 1.6, d: 1.6, c: '#8fe3ff' });
      g.events.push('fusestorm:' + i);
      return i;
    }
    if (A!.k === 'hammer') {   // Mountain Breaker: absorb a neighbouring Golem, Lava Walker or Crystal Golem
      const j = hammerPick(i), d = g.cells[j]!, id = UNITS[d.u].id;
      if (--d.n <= 0) g.cells[j] = null;
      c!.ham = (c!.ham || []).concat(id);
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1: x2, y1: y2, x2: cx, y2: cy, u: id, t: 1, d: 1 });
      g.fx.push({ k: 'ulttxt', n: 'Hammer ' + c!.ham.length + '/' + LB_HAMMER.length, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#f2b705' });
      g.events.push('hammer:' + i + ':' + c!.ham.length);
      return i;
    }
    if (A!.k === 'flock') {   // Falconer: spend 5 battle gems to add a falcon (+1 Falcon Dive count)
      g.gems -= (A!.gems || 5);
      c!.flk = (c!.flk || 0) + 1;
      g.fx.push({ k: 'ulttxt', n: 'Flock ' + c!.flk + '/' + (c!.lb ? FLOCK.apexMax : FLOCK.max), u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#ffcf6a' });
      g.events.push('flock:' + i + ':' + c!.flk);
      return i;
    }
    if (A!.k === 'uplink') {   // Orbital Tower: absorb all 4 orthogonal Tech neighbours
      for (const j of X.neigh(i)) {
        const d = g.cells[j]!, id = UNITS[d.u].id;
        if (--d.n <= 0) g.cells[j] = null;
        const [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1: x2, y1: y2, x2: cx, y2: cy, u: id, t: 1, d: 1 });
      }
      c!.synced = 1;
      g.fx.push({ k: 'ulttxt', n: 'Orbital Synced!', u: u.id, x: cx, y: cy - 34, t: 1.6, d: 1.6, c: '#8fe3ff' });
      g.events.push('uplink:' + i);
      return i;
    }
    if (A!.k === 'drawArrow') {   // Sun Archer: spend 120 coins for 30% chance to gain Solar Arrow (+5% crit); on miss fires piercing sun volley
      g.coins -= (A!.coins || 120);
      if (rnd() < 0.3) {
        c!.sarr = (c!.sarr || 0) + 1;
        g.fx.push({ k: 'ulttxt', n: 'Solar Arrow ' + c!.sarr + '/3', u: u.id, x: cx, y: cy - 34, t: 1.6, d: 1.6, c: '#ffd966' });
        g.events.push('drawarrow:ok:' + i + ':' + c!.sarr);
      } else {
        const dmg = u.dmg * g.cellMult(c!, u), live = g.enemies.filter(e => e.hp > 0).sort((a, b) => prog(b.d) - prog(a.d)).slice(0, 4);
        for (const e of live) { X.hit(e, dmg * 2, u); const [x, y] = pathPos(e.d); g.fx.push({ k: 'proj', p: 'sunarrow', x1: cx, y1: cy - 8, x2: x, y2: y, e, t: 0.3, d: 0.3, big: true }); }
        g.fx.push({ k: 'ulttxt', n: 'Sun Volley!', u: u.id, x: cx, y: cy - 34, t: 1.2, d: 1.2, c: '#ffb84d' });
        g.events.push('drawarrow:miss:' + i);
      }
      return i;
    }
    if (A!.k === 'swgem') { c!.actPoseT = 0.8; g.gems -= A!.gems!; X.drawAwake(c!, u, cx, cy); return i; }
    if (A!.k === 'swreset') {   // Ronin: all swords back in their sheaths
      c!.sws = 0; g.fx.push({ k: 'ulttxt', n: 'Swords sheathed', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#dfe6ee' }); g.events.push('sheathe');
      return i;
    }
    if (A!.free && A!.k !== 'spawn') {
      if (u.lbOf) c!.actPoseT = 0.8;
      if (A!.k === 'rally') { g.buffs.push({ v: A!.v, t: A!.t }); const pts: number[][] = []; g.cells.forEach((d, j) => { if (d && inZone(j)) pts.push(cellCenter(j)); }); g.fx.push({ k: 'diamond_hide', x: cx, y: cy, pts, t: 0.95, d: 0.95 }); }
      if (A!.k === 'mark') { const live = g.enemies.filter(e => e.hp > 0); if (live.length) { const t = live.reduce((a, b) => prog(b.d) > prog(a.d) ? b : a); t.markT = A!.t; t.markV = A!.v; const [x, y] = pathPos(t.d); if (u.id === 'falcon_x') g.fx.push({ k: 'apex_mark', x, y, e: t, t: 0.9, d: 0.9 }); else g.fx.push({ k: 'crit', x, y, t: 0.8, d: 0.8, c: '#ff8a3a' }); } }
      if (A!.k === 'serve') { g.gems -= A!.gems; const pts: number[][] = []; g.cells.forEach((d, j) => { if (d && inZone(j)) { d.mana = Math.min(100, d.mana + A!.v); pts.push(cellCenter(j)); } }); g.fx.push({ k: 'feast_serve', x: cx, y: cy, pts, t: 0.95, d: 0.95 }); }
      const dmg = u.dmg * g.cellMult(c!, u), live = g.enemies.filter(e => e.hp > 0);
      if (A!.k === 'dive') { const st = X.sig('roc'); for (const e of live) { if (!e.boss) e.d = Math.max(0, e.d - A!.push); X.slowE(e, A!.f, A!.t); if (st) X.stunE(e, 1); } }   // Storm Feather: Dive also stuns 1s
      if (A!.k === 'freeze') for (const e of live) e.stunT = Math.max(e.stunT || 0, e.boss ? A!.s / 2 : A!.s);
      if (A!.k === 'flare') {
        for (const e of live) X.hit(e, dmg * A!.m, u);
        if (u.id === 'keeper_x') { c!.actPoseT = 0.85; g.fx.push({ k: 'rain_blades', pts: live.slice(0, 28).map(e => pathPos(e.d)), t: 0.85, d: 0.85 }); }   // Rain of Blades: a sword falls on each raider (28 at most, for phones)
      }
      if (A!.k === 'detonate') { const bPts: number[][] = []; for (const e of live) { const burning = (e.burnT || 0) > 0; X.hit(e, dmg * (burning ? A!.m : A!.m0), u); if (burning && bPts.length < 24) bPts.push(pathPos(e.d)); } if (bPts.length) g.fx.push({ k: 'cinder_detonate', pts: bPts, t: 0.85, d: 0.85 }); }
      if (A!.k === 'steamvent') { for (const e of live) { X.hit(e, dmg * A!.m, u); X.stunE(e, e.boss ? A!.s * 0.5 : A!.s); } if (live.length) g.fx.push({ k: 'steam_vent', x: cx, y: cy, pts: live.slice(0, 22).map(e => pathPos(e.d)), t: 0.9, d: 0.9 }); }
      if (A!.k === 'eclipse') { for (const e of live) X.hit(e, dmg * A!.m, u); g.buffs.push({ v: A!.v, t: A!.t }); g.fx.push({ k: 'solar_eclipse', x: cx, y: cy, pts: live.slice(0, 20).map(e => pathPos(e.d)), t: 1.1, d: 1.1 }); }
      if (A!.k === 'chainsurge') { const targets = live.slice().sort((a, b) => prog(b.d) - prog(a.d)).slice(0, A!.cnt); const pts = [[cx, cy - 14]]; for (const e of targets) { X.hit(e, dmg * A!.m, u, A!.s); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_cuts', pts, col: '150,215,255', bolt: 1, t: 0.9, d: 0.9 }); }
      if (A!.k === 'fracture') {   // World Fracture: every shield breaks, and the boss is held where it stands (a Runner tears free sooner)
        for (const e of live) if (e.sh) { const sh = e.sh; e.sh = ''; e.shN = 0; const [x, y] = pathPos(e.d); g.fx.push({ k: 'shbreak', x, y, t: 0.5, d: 0.5, c: sh }); g.events.push('shbreak'); }
        const b = bossIn(i, u)!, t = A!.t! * (b.bt && b.bt.includes('run') ? BOSS.runCC : 1); b.trapT = t;
        g.fx.push({ k: 'fault_line', x: cx, y: cy, pts: [pathPos(b.d)], t: 0.95, d: 0.95, rift: 1 });
        g.casts.push({ k: 'fracture', t, d: t, tick: 0, e: b, pos: b.d, cell: c, left: A!.cnt, n: 0, u, p: X.cp, m: X.curM });
      }
      if (A!.k === 'dominion') {   // King's Dominion: warriors come in from outside the map onto the road beside him, one behind the other
        const n = armySize(A as any, c!.pk), d0 = roadNear(cx, cy);
        g.casts.push({ k: 'army', t: A!.t, d: A!.t, tick: 0.9, dmg: dmg * A!.m!, u, p: X.cp, m: X.curM, list: Array.from({ length: n }, (_, k) => ({ d: d0 + 60 - k * 22, cd: 0.9 + k * 0.13, a: 0 })) });
      }
      if (A!.k === 'ionbarrage') { const sorted = live.slice().sort((a, b) => b.hp - a.hp); for (let k = 0; k < A!.cnt && sorted.length; k++) { const e = sorted[k % sorted.length], [x, y] = pathPos(e.d); X.area(x, y, A!.r, dmg * A!.m, u, A!.s); g.fx.push({ k: 'ult_orbit', u: u.id, x, y, t: 0.6, d: 0.6 }); g.fx.push({ k: 'burst', x, y, r: A!.r, c: '#8fe3ff', u: 'sat', t: 0.5, d: 0.5 }); } }
      if (A!.k === 'strike' && live.length) { for (const t of live.slice().sort((a, b) => b.hp - a.hp).slice(0, X.sig('storm') ? 2 : 1)) { const [x, y] = pathPos(t.d); X.hit(t, dmg * A!.m, u, A!.s); g.fx.push({ k: 'ult_cuts', pts: [[x - 10, y - 260], [x, y]], col: '150,215,255', bolt: 1, t: 0.8, d: 0.8 }); } }   // Copper Rod: 2 raiders
      g.fx.push({ k: 'ulttxt', n: A!.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color });
      g.shake = Math.max(g.shake || 0, A!.k === 'freeze' || A!.k === 'fracture' || A!.k === 'steamvent' ? 0.5 : 0.3); g.flash = Math.max(g.flash, A!.k === 'flare' || A!.k === 'eclipse' || A!.k === 'detonate' ? 0.35 : 0.2);
      return i;
    }
    if (A!.k === 'spawn') {
      if (u.lbOf) c!.actPoseT = 0.8;
      let j = -1;
      for (let k = 0; k < (A!.cnt || 1) + (X.sig('ink1') ? 1 : 0); k++) {   // Ink Well: +1 Inkling
        const empty = g.cells.map((d, q) => d || !inZone(q) ? -1 : q).filter(q => q >= 0), nb = empty.filter(q => X.neigh(i).includes(q)); if (!empty.length) break;
        j = (nb.length ? nb : empty)[0];
        g.cells[j] = { u: UIDX('inkling'), n: 1, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 };
        const [x2, y2] = cellCenter(j); g.fx.push({ k: 'inkspawn', u: u.id, x1: cx, y1: cy, x2, y2, t: 1, d: 1 });
      }
      g.fx.push({ k: 'ulttxt', n: A!.n, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color }); g.shake = 0.3;
      return j;
    }
    if (A!.k === 'draw') {
      const pw = X.sig('keeper') ? [0.4, 0.3, 0.15, 0.15] : SWORDS.map(s => s.p);   // Sunforged Scabbard: Sun Sword 15%
      let r = rnd(), k = 0; while (k < SWORDS.length - 1 && r >= pw[k]) { r -= pw[k]; k++; }
      c!.sword = k; const S = SWORDS[k];
      g.fx.push({ k: 'swordraw', x: cx, y: cy, col: S.col, tier: k, t: 1.2, d: 1.2 }); g.fx.push({ k: 'ulttxt', n: S.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.6, d: 1.6, c: S.col });
      if (k >= 2) { g.shake = 0.35; g.flash = k === 3 ? 0.4 : 0.2; } g.events.push('sword:' + k);
      return i;
    }
    return -1;
  });
  // ---- Limit Break ----
  // a neighbouring Beast family defender the Chef's pot still needs (-1 if none)
  function potPick(i: number) { const have = new Set(g.cells[i]!.pot || []); return X.neigh(i).find(j => { const d = g.cells[j]; return !!d && inZone(j) && LB_BEASTS.includes(UNITS[d.u].id) && !have.has(UNITS[d.u].id); }) ?? -1; }
  function temperPick(i: number) { const list = X.neigh(i).filter(j => { const d = g.cells[j]; return !!d && inZone(j) && UNITS[d.u].fam === 'blade'; }); list.sort((a, b) => UNITS[g.cells[b]!.u].tier - UNITS[g.cells[a]!.u].tier); return list.length ? list[0] : -1; }
  function furnacePick(i: number) { const list = X.neigh(i).filter(j => { const d = g.cells[j]; return !!d && inZone(j) && (UNITS[d.u].fam === 'tech' || UNITS[d.u].fam === 'elem'); }); list.sort((a, b) => UNITS[g.cells[b]!.u].tier - UNITS[g.cells[a]!.u].tier); return list.length ? list[0] : -1; }
  function hearthPick(i: number) { return X.neigh(i).find(j => { const d = g.cells[j]; return !!d && inZone(j) && UNITS[d.u].id === 'dragon'; }) ?? -1; }
  function stormPick(i: number) { return X.neigh(i).find(j => { const d = g.cells[j]; return !!d && inZone(j) && UNITS[d.u].id === 'storm'; }) ?? -1; }
  /** what Forge Hammer still has to absorb: LB_HAMMER minus what this Mountain Breaker already took (counted, so 2 of a kind work) */
  function hammerLeft(c: any) { const left = [...LB_HAMMER]; for (const h of c.ham || []) { const k = left.indexOf(h); if (k >= 0) left.splice(k, 1); } return left; }
  function hammerPick(i: number) { const left = hammerLeft(g.cells[i]!); return X.neigh(i).find(j => { const d = g.cells[j]; return !!d && inZone(j) && left.includes(UNITS[d.u].id); }) ?? -1; }
  function uplinkReady(i: number) { const nb = X.neigh(i).filter(j => inZone(j)); return nb.length === 4 && nb.every(j => { const d = g.cells[j]; return !!d && UNITS[d.u].fam === 'tech'; }); }
  function canLbAct(i: number, c: any, u: any, asked = false) {
    const LA = u.lbAct; if (!LA) return false;
    // every Falconer can grow his flock to 5 (also without the Limit Break); the Apex Hunter keeps his and grows it to 10
    if (LA.k === 'flock') return (c.flk || 0) < (c.lb ? FLOCK.apexMax : FLOCK.max) && g.gems >= (LA.gems || 5);
    if (LA.k === 'swreset') return asked && (c.sws || 0) > 0;   // only when that very button is pressed, never as a quick action or by a bot
    if (c.lb) return false;
    if (!X.metas[X.cp].lbu.has(u.id) || g.lbReady(i)) return false;
    if (LA.k === 'hammer') return hammerPick(i) >= 0;
    if (LA.k === 'drawArrow') return (c.sarr || 0) < 3 && g.coins >= (LA.coins || 120);
    return false;
  }
  /** is this Mythic's battle condition met? */
  g.lbReady = i => { const c = g.cells[i]; if (!c || c.lb) return false; const id = UNITS[c.u].id;
    if (id === 'keeper') return c.sword === 3;                                   // holds the Sun Sword
    if (id === 'ink3') return (c.absorbed || 0) >= 2;                             // reabsorbed 2 Inklings
    if (id === 'wanderer') return !!c.tf && (c.tfk || 0) >= 150;                  // Sand King + 150 more marked takedowns
    if (id === 'jewel') return (c.pw || 0) >= 9;                                  // reached Level 10
    if (id === 'chef') return LB_BEASTS.every(b => (c.pot || []).includes(b));   // all four Beasts in the pot
    if (id === 'blaze') return !!c.tempered;                                      // tempered with a Blade ally
    if (id === 'colossus') return (c.prs || 0) >= 10;                             // 10 Steam Pressure
    if (id === 'sundragon') return (c.drg || 0) >= hearthNeed();                             // 2 Fire Dragons absorbed
    if (id === 'stormdrg') return !!c.stormFused;                                 // Storm Archer absorbed
    if (id === 'breaker') return hammerLeft(c).length === 0;                     // Golem, Lava Walker & Crystal Golem absorbed
    if (id === 'falcon') return (c.flk || 0) >= FLOCK.apex;                                // 5 falcons in the flock
    if (id === 'sat') return !!c.synced;                                          // 4 orthogonal Tech defenders absorbed
    if (id === 'sunarch') return (c.sarr || 0) >= 3;                              // 3 Solar Arrows drawn
    return false; };
  g.canLB = (i, p) => withP(p == null ? modOf(i) : p, () => { const c = g.cells[i]; if (!c || g.over || !inZone(i) || X.busy(c)) return false; const id = UNITS[c.u].id; return !!LB_UNIT[id] && X.metas[X.cp].lbu.has(id) && g.lbReady(i); });
  g.limitBreak = (i, p) => withP(p == null ? modOf(i) : p, () => {
    if (!g.canLB(i)) return -1;
    const c = g.cells[i]!, base = UNITS[c.u].id, [cx, cy] = cellCenter(i);
    c.u = UIDX(LB_UNIT[base]); c.lb = 1; c.mana = 0; c.actCd = 0; c.cd = Math.min(c.cd, 0.2);
    if (base === 'jewel') c.pw = 0;                       // its power is now built in
    if (base === 'wanderer') { c.tf = 0; c.st = 0; }      // Endless Hunt starts counting again
    if (base === 'blaze') c.tmp = 0;                      // its power is now built in
    if (base === 'falcon') c.flk = Math.max(c.flk || 0, FLOCK.apex);   // the Apex Hunter keeps his falcons (Apex Dive: 1 + falcons)
    if (base === 'sunarch') c.sarr = 0;                   // Solar Precision already has 35% crit
    g.fx.push({ k: 'ulttxt', n: 'LIMIT BREAK!', u: UNITS[c.u].id, x: cx, y: cy - 40, t: 2.4, d: 2.4, c: '#ff4a3a' });
    g.fx.push({ k: 'burst', x: cx, y: cy, r: 160, t: 0.9, d: 0.9, c: '#ff4a3a' });
    g.shake = 0.8; g.flash = 0.6; g.events.push('limitbreak:' + i + ':' + base); X.refreshAuras();
    return i;
  });
  // training: coins train Common, Rare and Epic; gems train Legendary, Mythic and Limit Break. Both stop at level 10.
  g.upCost = (k, p) => withP(p == null ? X.cp : p, () => k === 0 ? { coins: 60 + 40 * g.up[0] } : { gems: Math.min(30, 2 + g.up[1]) });   // gem training: 2, 3, ... gems, never more than 30
  g.canUp = (k, p) => withP(p == null ? X.cp : p, () => { const c = g.upCost(k); if (g.up[k] >= (k === 0 ? CFG.upMax : CFG.upMaxGem)) return false; return k === 0 ? g.coins >= c.coins! : g.gems >= c.gems!; });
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
