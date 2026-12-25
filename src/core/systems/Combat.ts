/* Combat: hits and damage types, stun/slow/burn/armour break, chains, specials, ultimates, casts, firing.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { RAID_REF_HP, RAID_TEAM_BONUS } from '../raid';
import { sigKey , prog } from '../data';
import { AWAKE, BOSS, CROWN, EXT, LOCK, MYTH, PSTAGE, ROLE, SWORDS, TIERS, TRI_HEADS, UNITS, cellCenter, dmgThrough, glStage, heldSwords, isMid, modOf, pathPos, weaponOf, UIDX } from '../data';
import { locate } from './Targeting';
import type { GameCtx } from '../context';
import type { Cell, DamageTrace, Enemy, Unit } from '../types';
import { rsMods } from '../redsands';

export function createCombat(X: GameCtx) {
  const { P, g, rnd, ulv } = X;
  function stackKill(c: Cell, u: Unit) {
    if (c.tf) { c.tfk = (c.tfk || 0) + 1; return; }   // Sand King: marked takedowns after the change (Limit Break needs 150)
    c.st = (c.st || 0) + 1;
    // 100 marked takedowns: the Crown Trial starts (CROWN.hits hits on bosses, counted in hit); the Dune Emperor has no trial
    if (c.st === u.stack!.n && !u.lbOf) { const i = g.cells.indexOf(c), [x, y] = i >= 0 ? cellCenter(i) : [0, 0]; g.fx.push({ k: 'ulttxt', n: 'CROWN TRIAL: HIT BOSSES', u: u.id, x, y: y - 34, t: 2.2, d: 2.2, c: '#e9d3a6' }); g.events.push('crowntrial'); }
  }
  /** the Crown Trial is won: the Sand Wanderer becomes the Sand King for the rest of the battle */
  function crown(c: Cell, u: Unit) {
    c.tf = 1; const i = g.cells.indexOf(c), [x, y] = i >= 0 ? cellCenter(i) : [0, 0]; g.fx.push({ k: 'ulttxt', n: 'SAND KING!', u: u.id, x, y: y - 34, t: 2.2, d: 2.2, c: '#f2b705' }); g.shake = 0.6; g.flash = 0.45; g.events.push('transform'); X.refreshAuras();
  }
  function creditWandererMarks(e: Enemy) {
    if (e.wDone || !e.wMarks) return;
    e.wDone = 1;
    for (const m of e.wMarks) {
      if (m.until >= g.t && g.cells.includes(m.c) && UNITS[m.c.u].stack) stackKill(m.c, UNITS[m.c.u]);
    }
  }
  // Grand Chef's Tip: every N raiders he defeats, a chance of a gem
  function chefTip(c: Cell, e: Enemy) {
    const T = UNITS[c.u].tip; if (!T) return;
    c.kc = (c.kc || 0) + 1;
    if (c.kc % T.every === 0 && rnd() < T.c + (X.sig('chef') ? 0.1 : 0)) { g.gems += T.gems; const [x, y] = pathPos(e.d); g.fx.push({ k: 'ulttxt', n: '+' + T.gems + ' gem', u: 'chef', x, y: y - 16, t: 1.2, d: 1.2, c: '#7fd8ff' }); g.events.push('tip'); }
  }
  let echo = false;   // a second strike (Sword Captain): a plain hit that counts for nothing but its damage
  /* Rope Archer: raiders tied together share the damage of defenders who strike one raider at a time (splash and chain attacks
     already reach the others). Shared damage is what the first raider really lost, is not shared again, and stops at a shield. */
  function shareRope(e: Enemy, lost: number, su: Unit) {
    if ((su.splash && su.splashF == null) || su.chain || su.heads) return;
    for (const o of g.enemies) {
      if (o === e || o.ropeId !== e.ropeId || !(o.ropeT > 0) || o.hp <= 0 || o.sh) continue;
      const v = lost * e.ropeF, had = o.hp; o.hp -= v; o.hitT = 0.12; X.dealt('rope', Math.min(v, o.raid ? v : had), o.hp <= 0, e.ropeP);
      if (o.raid) { const r = v * (g.team ? RAID_TEAM_BONUS : 1); g.raidDmg = (g.raidDmg || 0) + r; if (g.raidDmgP) g.raidDmgP[e.ropeP] = (g.raidDmgP[e.ropeP] || 0) + r; }
      if (o.hp <= 0) creditWandererMarks(o);
    }
  }
  /** ties the raider and the ones nearest to it together (n in all) */
  function tie(first: Enemy, n: number, t: number, r: number) {
    const [x, y] = pathPos(first.d), f = UNITS.find(q => q.id === 'rope')!.rope!.f, id = g.ropeN = (g.ropeN || 0) + 1;
    const list = X.near(x, y, r).filter(e => e !== first).map(e => { const [a, b] = pathPos(e.d); return { e, q: (a - x) ** 2 + (b - y) ** 2 }; }).sort((a, b) => a.q - b.q).slice(0, n - 1).map(k => k.e);
    if (!list.length) return 0;
    let [px, py] = [x, y];
    for (const e of [first].concat(list)) { e.ropeId = id; e.ropeT = t; e.ropeF = f; e.ropeP = X.cp; const [a, b] = pathPos(e.d); if (e !== first && g.fx.length < 160) g.fx.push({ k: 'arc', x1: px, y1: py, x2: a, y2: b, c: '#d9b06a', t: 0.5, d: 0.5 }); px = a; py = b; }
    return list.length + 1;
  }
  X.tie = tie;
  function hit(e: Enemy, dmg: number, u: Unit | Partial<Unit>, st?: any, hpPct = 0) {
    const hpBefore = e.hp;
    const raw = (u as any).raw;   // Orbital Lockdown: a fixed share of the boss's health, no boosts, no critical hits
    if (!raw) {
      if (e.brkT! > 0) dmg *= 1 + e.brk;
      if (e.chipT! > 0) dmg *= 1 + e.chipV!;                               // Stone Thrower's Chip Shot: adds on top of armour break
      if (g.aura.brk) dmg *= 1 + g.aura.brk;
      if (g.aura.exec && e.hp < e.max * (g.aura.execHp || 0.2)) dmg *= 1 + g.aura.exec;   // Hunting Instinct / Apex Instinct
      if (e.markT > 0) dmg *= 1 + e.markV;                                  // Mark Prey
      if (e.boss && u.boss) dmg *= 1 + u.boss;
    }
    // shield: every hit counts toward breaking it, and while it is up penetration does nothing
    let shield = '';
    if (e.sh) { shield = e.sh; if (--e.shN <= 0) { e.sh = ''; const [x, y] = pathPos(e.d); g.fx.push({ k: 'shbreak', x, y, t: 0.5, d: 0.5, c: shield }); g.events.push('shbreak'); X.tally('shield'); } }
    const soak = e.soakT > 0 ? e.soak : 0;
    const flatBeforeResistance = dmg;
    const resistanceMultiplier = shield ? dmgThrough(u.dt, e.cls, e.boss, 0) : dmgThrough(u.dt, e.cls, e.boss, g.aura.penP + soak + ((u as Unit).penP || 0), g.aura.penS + soak + ((u as Unit).penS || 0));   // penS on a unit: its own Special penetration (Orbital Tower)
    dmg *= resistanceMultiplier;
    const flatAfterResistance = dmg;
    if (u.soak) { e.soak = Math.max(e.soakT > 0 ? e.soak : 0, u.soak[0]); e.soakT = u.soak[1] + (X.sig('spirit') && sigKey(u as Unit) === 'spirit' ? 2 : 0); }
    // the Raid Boss's battle health is a placeholder (it can't die in a battle): rules based on a share of its health use a normal boss's health
    const eh = e.raid ? RAID_REF_HP : e.hp, em = e.raid ? RAID_REF_HP : e.max;
    const samuraiPercent = u.pct ? eh * u.pct * (e.boss ? 1 / 3 : 1) : 0;
    if (u.pct) dmg += eh * u.pct * (e.boss ? 1 / 3 : 1);   // Samurai: 3% of current health, 1% on bosses
    // Ability percentage damage bypasses resistance but still follows shield and boss modifiers below.
    const abilityPercent = hpPct ? eh * hpPct : 0;
    if (hpPct) dmg += eh * hpPct;
    const BP = (u as Unit).bossPct;                              // Falconer's Talons: share of a boss's current health, grows with Armory level
    const falconerPercent = BP && e.boss && dmg > 0 ? eh * (BP[0] + BP[1] * (ulv(u as Unit) - 1)) : 0;
    if (BP && e.boss && dmg > 0) dmg += eh * (BP[0] + BP[1] * (ulv(u as Unit) - 1));
    const shieldMultiplier = shield ? u.dt === shield ? 0 : u.dt === 'b' ? 0.5 : 1 : 1;
    if (shield) dmg *= u.dt === shield ? 0 : u.dt === 'b' ? 0.5 : 1;   // the blocked type does nothing; both types: half
    const bossMultiplier = e.boss && !raw ? 1 + P('bossdmg') : 1;
    if (e.boss) dmg *= bossMultiplier;
    const juggernautMultiplier = !raw && e.bt && e.bt.includes('jug') && dmg < em * BOSS.jugCut ? BOSS.jugX : 1;
    if (!raw && e.bt && e.bt.includes('jug') && dmg < em * BOSS.jugCut) dmg *= BOSS.jugX;   // Juggernaut: small hits do half
    const crc = P('crit') + g.aura.crit;
    let criticalMultiplier = 1;
    if (dmg > 0 && crc && !raw && rnd() < crc) { dmg *= 2; criticalMultiplier = 2; if (rnd() < 0.3) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'crit', x, y, t: 0.5, d: 0.5 }); } }
    const traceDamage = X.opts.traceDamage;
    if (traceDamage) {
      const downstream = shieldMultiplier * bossMultiplier * juggernautMultiplier * criticalMultiplier;
      const trace: DamageTrace = {
        time: g.t, unitId: u.id || '', enemyId: e.id, currentHp: hpBefore, maximumHp: e.max,
        boss: e.boss, foeClass: e.cls, damageType: u.dt || '', shieldType: shield, attackCycle: g.src ? g.src.hits : undefined,
        resistanceMultiplier, flatBeforeResistance, flatAfterResistance, samuraiPercent, abilityPercent, falconerPercent,
        shieldMultiplier, bossMultiplier, juggernautMultiplier, criticalMultiplier,
        finalFlat: flatAfterResistance * downstream,
        finalSamuraiPercent: samuraiPercent * downstream,
        finalAbilityPercent: abilityPercent * downstream,
        finalFalconerPercent: falconerPercent * downstream,
        finalDamage: dmg
      };
      traceDamage(trace);
    }
    if (e.raid && dmg > 0) {   // Monthly Raid: every bit of damage on the Raid Boss counts; in a team raid each player's own share (+20% together)
      const v = dmg * (g.team ? RAID_TEAM_BONUS : 1);
      g.raidDmg = (g.raidDmg || 0) + v;
      if (g.raidDmgP) g.raidDmgP[X.cp] = (g.raidDmgP[X.cp] || 0) + v;
    }
    e.hp -= dmg; e.hitT = 0.12;
    const who = g.src ? UNITS[g.src.u].id : u.id || '';
    if (e.ropeT > 0 && hpBefore > 0 && dmg > 0 && g.src) shareRope(e, Math.min(dmg, hpBefore), UNITS[g.src.u]);
    if (hpBefore > 0 && dmg > 0) X.dealt(who, Math.min(dmg, e.raid ? dmg : hpBefore), e.hp <= 0);
    if (u.stack && g.src && dmg > 0) {
      e.wMark = g.t + 3;
      const marks = e.wMarks || (e.wMarks = []);
      const ex = marks.find(m => m.c === g.src);
      if (ex) ex.until = g.t + 3; else marks.push({ c: g.src, until: g.t + 3 });
    }
    // Crown Trial: every hit the Sand Wanderer lands on a boss after his 100 marked takedowns
    if (e.boss && g.src && dmg > 0 && !g.src.tf && !echo) { const su = UNITS[g.src.u]; if (su.stack && !su.lbOf && (g.src.st || 0) >= su.stack.n && (g.src.cr = (g.src.cr || 0) + 1) >= CROWN.hits) crown(g.src, su); }
    if (e.hp <= 0 && e.hp + dmg > 0) creditWandererMarks(e);
    if (g.src && e.hp <= 0 && e.hp + dmg > 0) { chefTip(g.src, e); if (UNITS[g.src.u].stack) g.src.pk = (g.src.pk || 0) + 1; }   // pk: raiders the Sand Wanderer line defeated itself (King's Dominion); never reset in a battle
    const B = u.burn || (u.pas && u.pas.k === 'burn' ? [u.pas.v, u.pas.t] : null);
    if (B && dmg > 0) { if (!(e.burnT! > 0) || dmg * B[0] >= (e.burnD || 0)) { e.burnU = who; e.burnP = X.cp; } e.burnD = Math.max(e.burnT! > 0 ? e.burnD : 0, dmg * B[0]); e.burnT = B[1]; }
    // Blue Flame Chain Reaction: while his sword stands in the road, every raider the Blue Flame Sword Master hits is marked
    if (dmg > 0 && u.ult && u.ult.k === 'bluechain' && g.casts.some((s: any) => s.k === 'flamesword' && s.p === X.cp)) markFlame(e, u as Unit, g.casts.find((s: any) => s.k === 'flamesword' && s.p === X.cp).pop);
    if (u.brk) { e.brk = Math.max(e.brk || 0, u.brk[0]); e.brkT = u.brk[1]; }
    if (u.slow) slowE(e, u.slow[0], u.slow[1]);
    const sx = 1 + P('stunx');
    if (u.stun && !e.boss && rnd() < u.stun[0]) stunE(e, u.stun[1] * sx);
    if (st) stunE(e, (e.boss ? st * 0.3 : st) * sx);
  }
  /** blue flames on a raider: when it falls within the mark's time they leap to the raiders around it (flameDeath) */
  function markFlame(e: Enemy, u: Unit, dmg: number) { e.bfT = u.ult!.mark; e.bfD = Math.max(dmg, e.bfT > 0 ? e.bfD || 0 : 0); e.bfP = X.cp; e.bfU = u.id; }
  /** a marked raider fell: a moment later its flames burst there (a cast, so the chain runs visibly through the crowd) */
  function flameDeath(e: Enemy) {
    if (!(e.bfT > 0) || e.bfDone) return; e.bfDone = 1;
    const u = UNITS.find(q => q.id === e.bfU)!; if (!u) return;
    g.casts.push({ k: 'bfpop', t: 0.2, tick: 0.12, d0: e.d, r: u.ult!.pr, dmg: e.bfD, u, p: e.bfP, m: e.bfP });
  }
  // slow: f = speed multiplier (bosses feel half of it). stun: raider stops. A fresh status shows a frost or lightning hit.
  function slowE(e: Enemy, f: number, t: number) {
    if (e.boss) f = 1 - (1 - f) * 0.5;
    if (e.bt && e.bt.includes('run')) t *= BOSS.runCC;   // Runner: slows last half as long
    const fresh = e.slowT <= 0.05;
    e.slowF = Math.min(fresh ? 1 : e.slowF, f); e.slowT = Math.max(e.slowT, t);
    if (fresh && g.fx.length < 160) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'frosthit', x, y, t: 0.4, d: 0.4 }); }
  }
  function stunE(e: Enemy, t: number) {
    if (!(t > 0)) return;
    if (e.bt && e.bt.includes('run')) t *= BOSS.runCC;   // Runner: stuns last half as long
    if (e.boss && g.rs) t *= rsMods(g.wave).bossStun;   // Red Sands, wave 30+: bosses shrug off half of every stun
    const fresh = e.stunT <= 0.05;
    e.stunT = Math.max(e.stunT, t);
    if (fresh && g.fx.length < 160) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'stunhit', x, y, t: 0.35, d: 0.35 }); }
  }
  function area(x: number, y: number, r: number, dmg: number, u: Unit, st?: any) { for (const e of X.near(x, y, r)) hit(e, dmg, u, st); }
  /** Weak splash (Boss Breakers, splashF): the target takes the full blow, every other raider around it only splashF of it */
  function weakArea(main: Enemy, x: number, y: number, r: number, dmg: number, f: number, u: Unit, st?: any) {
    for (const e of X.near(x, y, r)) if (e !== main) hit(e, dmg * f, u, st);
    hit(main, dmg, u, st);
  }
  function chain(first: Enemy, n: number, dmg: number, f0: number, u: Unit, col?: string) {
    let px, py; [px, py] = pathPos(first.d);
    const done = new Set([first]); let f = 1;
    for (let k = 1; k < n; k++) {
      let nx: Enemy | null = null, nd = 90 * 90;
      for (const e of g.enemies) {
        if (!(e.hp > 0) || done.has(e)) continue;
        locate(e); const dx = e._qx - px, dy = e._qy - py, dd = dx * dx + dy * dy;
        if (dd < nd) { nd = dd; nx = e; }
      }
      if (!nx) break;
      f *= f0; done.add(nx); hit(nx, dmg * f, u);
      const [x, y] = pathPos(nx.d);
      g.fx.push({ k: 'arc', x1: px, y1: py, x2: x, y2: y, c: col, t: 0.18, d: 0.18 });
      px = x; py = y;
    }
  }
  const LB_PROJ: Record<string, string> = { jewel_x: 'prismfire', sundragon_x: 'dwarfstar', stormdrg_x: 'stormjav', falcon_x: 'apexbolt', sat_x: 'aegisbeam', sunarch_x: 'dawnarrow' };
  const LB_AREA_FX: Record<string, string> = { ink3_x: 'kraken_tide', blaze_x: 'blaze_cleave', colossus_x: 'citadel_piston', sundragon_x: 'coronal_burst', stormdrg_x: 'tempest_clap', breaker_x: 'tectonic_rift' };
  /** normal Mythics with their own area special */
  const MYTH_AREA_FX: Record<string, string> = { sundragon: 'solar_flare', stormdrg: 'thunderclap', tridragon: 'three_roars', blaze: 'flame_cut', colossus: 'piston_punch', ink3: 'ink_flood' };
  /** normal Mythics whose special is drawn as their own weapon (mythfx.js), in place of the plain shots */
  const MYTH_SHOT_FX: Record<string, string> = { sat: 'uplink', astro: 'starfall', storm: 'thunder_arrows', sunarch: 'sun_lance', jewel: 'shard_spray', tortoise: 'shell_shot' };
  const mythShot = (u: Unit, cx: number, cy: number, es: Enemy[], r?: number) => { if (es.length) g.fx.push({ k: MYTH_SHOT_FX[u.id], x0: cx, y0: cy - 12, pts: es.map(e => pathPos(e.d)), es, r, t: 0.75, d: 0.75 }); };
  function shot(u: Unit, cx: number, cy: number, e: Enemy, big?: boolean) {
    const [x, y] = pathPos(e.d);
    if (u.melee) g.fx.push({ k: 'slash', u: u.id, tier: u.tier, x, y, x0: cx, y0: cy, ang: Math.atan2(y - cy, x - cx), t: u.tier >= 3 ? 0.3 : 0.22, d: u.tier >= 3 ? 0.3 : 0.22, big });
    else { const gun = u.proj === 'bullet' || u.proj === 'heavy', dur = gun ? 0.12 : big ? 0.4 : 0.26; g.fx.push({ k: 'proj', p: LB_PROJ[u.id] || u.proj, u: u.id, x1: cx, y1: cy - 8, x2: x, y2: y, e, t: dur, d: dur, big }); if (gun) g.fx.push({ k: 'muzzle', x: cx + Math.cos(Math.atan2(y - cy, x - cx)) * 14, y: cy - 10, ang: Math.atan2(y - cy, x - cx), big: u.proj === 'heavy', t: 0.14, d: 0.14 }); }
  }
  function special(u: Unit, c: Cell, cx: number, cy: number, best: Enemy, dmg: number) {
    const s = u.sp!, m = (s.m || 1) * g.spPower(u) * (1 + P('spdmg'));
    const [tx, ty] = pathPos(best.d);
    c.sp = 0.6;
    g.fx.push({ k: 'sptxt', n: s.n, u: u.id, x: cx, y: cy - 30, t: 0.9, d: 0.9, c: TIERS[u.tier].color });
    switch (s.k) {
      case 'weakest': {   // Falcon Dive / Apex Dive: falcons go for the raiders with the least health left
        const list = X.near(cx, cy, u.range + 60).sort((a, b) => a.hp - b.hp).slice(0, s.cnt + (c.flk || 0));
        for (const e of list) { hit(e, dmg * m, u); if (u.id !== 'falcon_x') { const [x, y] = pathPos(e.d); g.fx.push({ k: 'ult_cuts', pts: [[cx, cy - 20], [x, y]], col: '201,150,90', t: 0.5, d: 0.5 }); } }
        if (u.id === 'falcon_x' && list.length) g.fx.push({ k: 'apex_dive', x0: cx, y0: cy - 22, pts: list.map(e => pathPos(e.d)), es: list, t: 0.65, d: 0.65 });
        break;
      }
      case 'multi': {
        const list = X.near(cx, cy, u.range).sort((a, b) => prog(b.d) - prog(a.d)).slice(0, s.cnt);
        const custom = u.id === 'wanderer_x' || u.id === 'jewel_x' || u.id === 'sunarch_x' || !!MYTH_SHOT_FX[u.id];
        for (const e of list) { hit(e, dmg * m, u); if (!custom) shot(u, cx, cy, e, true); }
        if (list.length) {
          if (MYTH_SHOT_FX[u.id]) mythShot(u, cx, cy, list);
          else if (u.id === 'wanderer_x') g.fx.push({ k: 'emperor_blades', x0: cx, y0: cy, pts: list.map(e => pathPos(e.d)), es: list, t: 0.65, d: 0.65 });
          else if (u.id === 'jewel_x') g.fx.push({ k: 'prism_beams', x0: cx, y0: cy - 16, pts: list.map(e => pathPos(e.d)), es: list, t: 0.6, d: 0.6 });
          else if (u.id === 'sunarch_x') g.fx.push({ k: 'dawn_volley', x0: cx, y0: cy - 12, pts: list.map(e => pathPos(e.d)), es: list, t: 0.58, d: 0.58 });
        }
        break;
      }
      case 'swords': {
        const list = X.near(cx, cy, u.range + 70).sort((a, b) => prog(b.d) - prog(a.d)).slice(0, s.cnt), col = SWORDS[c.sword || 0].col;
        const SW = SWORDS[c.sword || 0], SC = SW.crit || (u.swCrit as number[] | undefined);
        for (const e of list) { const cr = SC && rnd() < SC[0]; hit(e, dmg * m * (cr ? SC![1] : 1), u); const [x, y] = pathPos(e.d); if (cr) g.fx.push({ k: 'crit', x, y, t: 0.5, d: 0.5, c: SW.col }); g.fx.push({ k: 'proj', p: 'flysword', col, x1: cx, y1: cy - 14, x2: x, y2: y, e, t: 0.42, d: 0.42, big: true }); }
        break;
      }
      case 'swordfall': {   // Sword Keeper / Ronin: every sword plunges into the same spot; the target takes them all, neighbours a small share
        const SW = SWORDS[c.sword || 0], SC = SW.crit || (u.swCrit as number[] | undefined), col = SW.col;
        for (let k = 0; k < s.cnt; k++) {
          const cr = SC && rnd() < SC[0], d1 = dmg * m * (cr ? SC![1] : 1);
          weakArea(best, tx, ty, s.r!, d1, s.f, u);
          if (cr) g.fx.push({ k: 'crit', x: tx, y: ty, t: 0.5, d: 0.5, c: SW.col });
          if (u.id !== 'keeper_x') g.fx.push({ k: 'proj', p: 'flysword', col, x1: cx + (k - s.cnt / 2) * 6, y1: cy - 14, x2: tx + (k % 3 - 1) * 8, y2: ty, e: best, t: 0.42, d: 0.42, big: true });
        }
        if (u.id === 'keeper_x') g.fx.push({ k: 'ronin_edges', n: s.cnt, x0: cx, y0: cy, x: tx, y: ty, e: best, t: 0.8, d: 0.8 });   // Thousand Edges: the swords rise, then plunge one after another
        break;
      }
      case 'big': hit(best, dmg * m, u, s.s); if (MYTH_SHOT_FX[u.id]) mythShot(u, cx, cy, [best]); else shot(u, cx, cy, best, true);
        if (u.id === 'storm') g.fx.push({ k: 'sky', x: tx, y: ty, t: 0.35, d: 0.35 });
        break;
      case 'area': if (u.splashF != null) weakArea(best, tx, ty, s.r!, dmg * m, u.splashF, u, s.s); else area(tx, ty, s.r!, dmg * m, u, s.s);
        if (LB_AREA_FX[u.id]) g.fx.push({ k: LB_AREA_FX[u.id], u: u.id, x0: cx, y0: cy, x: tx, y: ty, ang: Math.atan2(ty - cy, tx - cx), r: s.r!, t: 0.65, d: 0.65 });
        else if (MYTH_AREA_FX[u.id]) g.fx.push({ k: MYTH_AREA_FX[u.id], x: tx, y: ty, d0: best.d, ang: Math.atan2(ty - cy, tx - cx), r: s.r!, t: 0.7, d: 0.7 });   // render/classic/mythfx.js
        else g.fx.push({ k: 'burst', x: tx, y: ty, r: s.r!, c: TIERS[u.tier].color, u: u.id, t: 0.45, d: 0.45 });
        break;
      case 'flurry': for (let k = 0; k < s.cnt; k++) hit(best, dmg * m, u);
        if (u.id === 'chef_x') g.fx.push({ k: 'feast_dice', x0: cx, y0: cy, x: tx, y: ty, e: best, t: 0.55, d: 0.55 });
        else g.fx.push({ k: 'flurry', x: tx, y: ty, t: 0.4, d: 0.4 });
        break;
      case 'chain': hit(best, dmg * m, u); chain(best, s.cnt, dmg * m, 0.95, u, '#bfe9ff'); break;
      case 'coins': g.coins += s.v * g.spPower(u); g.fx.push({ k: 'coins', x: cx, y: cy, t: 0.8, d: 0.8, n: 6 }); break;
      case 'slowzone': for (const e of X.near(tx, ty, s.r!)) { if (s.m) hit(e, dmg * m, u); slowE(e, s.f, s.t * g.spPower(u)); } g.fx.push({ k: u.id === 'lion' ? 'roar' : u.id === 'camel' ? 'sandstorm' : 'slowwave', x: tx, y: ty, r: s.r!, t: 0.6, d: 0.6 }); if (u.id === 'lion' || u.id === 'camel') g.fx.push({ k: 'slowwave', x: tx, y: ty, r: s.r!, t: 0.6, d: 0.6 }); break;
      case 'freeze': for (const e of X.near(tx, ty, s.r!)) hit(e, 0, u, s.s * g.spPower(u)); g.fx.push({ k: u.id === 'lion' ? 'roar' : u.id === 'clock' ? 'chime' : u.id === 'speaker' ? 'sonicring' : 'sandstorm', x: tx, y: ty, r: s.r!, t: 0.6, d: 0.6 }); break;
      case 'shower': {
        const list = X.near(cx, cy, u.range), pts: number[][] = [], es: Enemy[] = [];
        for (let k = 0; k < s.cnt && list.length; k++) {
          const e = list[Math.floor(rnd() * list.length)], [x, y] = pathPos(e.d);
          if (u.splashF != null) weakArea(e, x, y, s.r!, dmg * m, u.splashF, u, s.s); else area(x, y, s.r!, dmg * m, u, s.s);
          if (u.id === 'sat_x') pts.push([x, y]); else if (MYTH_SHOT_FX[u.id]) es.push(e); else shot(u, cx, cy, e, true);
        }
        mythShot(u, cx, cy, es, s.r);
        if (u.id === 'sat_x' && pts.length) g.fx.push({ k: 'aegis_uplink', x0: cx, y0: cy - 18, pts, r: s.r!, t: 0.7, d: 0.7 });
        break;
      }
      case 'pct': hit(best, 0, { id: u.id, dt: u.dt }, undefined, s.p * (best.boss ? 0.3 : 1) * g.spPower(u)); g.fx.push({ k: 'charge', x1: cx, y1: cy, x2: tx, y2: ty, t: 0.35, d: 0.35 }); break;
    }
  }
  function ultimate(u: Unit, c: Cell, cx: number, cy: number, best: Enemy, dmg: number) {
    const U = u.ult!, [tx, ty] = pathPos(best.d), myth = u.tier === MYTH;
    c.ultT = myth ? 1.2 : 0.8;
    g.fx.push({ k: 'ulttxt', n: U.n, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color });
    g.events.push('ult:' + U.n);
    if (myth) { g.shake = 0.45; g.flash = 0.35; } else if (u.tier === 4) g.shake = Math.max(g.shake, 0.22);
    switch (U.k) {
      case 'cuts': { const list = X.near(cx, cy, u.range + 30).sort((a, b) => prog(b.d) - prog(a.d)).slice(0, U.cnt); const pts = [[cx, cy]]; for (const e of list) { hit(e, dmg * U.m, u); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_cuts', pts, t: 0.8, d: 0.8 }); break; }
      case 'thunder': g.casts.push({ k: 'thunder', t: 2.2, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); g.fx.push({ k: 'ult_cloud', x: cx, y: cy, t: 2.4, d: 2.4 }); break;
      case 'roar': for (const e of X.near(cx, cy, u.range + 20)) slowE(e, 0.4, U.s); g.buffs.push({ v: U.buff, t: U.dur, d: U.dur }); g.fx.push({ k: 'ult_roar', x: cx, y: cy, r: u.range + 20, t: 1, d: 1 }); break;
      case 'barrage': g.casts.push({ k: 'barrage', t: 1.4, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); break;
      case 'flame': g.casts.push({ k: 'flame', t: U.dur, d: U.dur, tick: 0, cx, cy: cy - 10, ang: Math.atan2(ty - cy, tx - cx), r: u.range, dmg: dmg * U.m, u, cell: c }); break;
      case 'crescent': for (const e of X.near(tx, ty, U.r)) { hit(e, dmg * U.m, u); hit(e, 0, { id: u.id, dt: u.dt }, undefined, e.boss ? U.p * 0.5 : U.p); } g.fx.push({ k: 'ult_crescent', x: tx, y: ty, x0: cx, y0: cy, r: U.r, t: 1.1, d: 1.1 }); break;
      case 'stars': { const list = X.near(cx, cy, u.range + 40); const tg: Enemy[] = []; for (let k = 0; k < U.cnt && list.length; k++) tg.push(list[Math.floor(rnd() * list.length)]); g.casts.push({ k: 'stars', t: 1.8, tick: 0.5, list: tg, dmg: dmg * U.m, u }); g.fx.push(u.id === 'sunarch' ? { k: 'sun_volley', x: cx, y: cy, n: tg.length, t: 1, d: 1 } : { k: 'ult_map', x: cx, y: cy, pts: tg.map(e => pathPos(e.d)), t: 1.8, d: 1.8 }); break; }
      case 'tornado': g.casts.push({ k: 'tornado', t: U.dur, d: U.dur, tick: 0, pos: best.d, dmg: dmg * U.m, u }); break;
      case 'timestop': { const S = U.s + (X.sig('clock') ? 1 : 0); for (const e of X.live()) stunE(e, e.boss ? S * 0.5 : S); g.tstopT = S; }   /* Brass Mainspring: 4s and 40 coins */ g.coins += X.sig('clock') ? 40 : 25; g.fx.push({ k: 'coins', x: cx, y: cy, t: 1.2, d: 1.2, n: 10 }); break;
      case 'volley': g.casts.push({ k: 'volley', t: 1.3, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); break;
      case 'deadeye': { const L = X.near(cx, cy, u.range + 60); if (L.length) { const e = L.sort((p, q) => q.hp - p.hp)[0], [x, y] = pathPos(e.d); hit(e, dmg * U.m, u); g.fx.push({ k: 'ult_beam', x: cx, y: cy - 10, ang: Math.atan2(y - cy + 10, x - cx), len: Math.hypot(x - cx, y - cy + 10), col: '255,120,90', t: 0.6, d: 0.6 }); g.fx.push({ k: 'burst', x, y, r: 40, c: '#ff8a5a', u: 'rifle', t: 0.5, d: 0.5 }); g.shake = Math.max(g.shake, 0.3); } break; }
      case 'beam': { const ang = Math.atan2(ty - cy, tx - cx), ex = cx + Math.cos(ang) * 600, ey = cy + Math.sin(ang) * 600; for (const e of X.live()) { const [x, y] = pathPos(e.d), L2 = (ex - cx) ** 2 + (ey - cy) ** 2, q = Math.max(0, Math.min(1, ((x - cx) * (ex - cx) + (y - cy) * (ey - cy)) / L2)), px = cx + q * (ex - cx), py = cy + q * (ey - cy); if ((x - px) ** 2 + (y - py) ** 2 < 24 * 24) hit(e, dmg * U.m, u); } g.fx.push({ k: 'ult_beam', x: cx, y: cy - 10, ang, t: 0.8, d: 0.8 }); break; }
      case 'pounce': { const list = X.near(cx, cy, u.range + 40).sort((a, b) => prog(b.d) - prog(a.d)).slice(0, U.cnt); const pts = [[cx, cy]]; for (const e of list) { hit(e, dmg * U.m, u); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_cuts', pts, col: '255,190,120', claw: 1, t: 0.8, d: 0.8 }); break; }
      case 'bluescreen': { const L = X.near(cx, cy, u.range + 30); for (const e of L) hit(e, dmg * U.m, u, U.s); const kraken = u.id === 'ink3_x'; g.fx.push({ k: kraken ? 'ult_abyssal' : 'ult_screen', x: cx, y: cy, r: u.range + 30, pts: L.map(e => pathPos(e.d)), t: kraken ? 1.25 : 1.1, d: kraken ? 1.25 : 1.1 }); break; }
      case 'flood': { const L = X.near(cx, cy, u.range + 40); for (const e of L) { hit(e, dmg * U.m, u); slowE(e, 0.5, 3); if (!e.boss) e.d = Math.max(0, e.d - U.push); } 
        const cl: number[][] = []; for (const d of L.map(e => e.d).sort((a, b) => a - b)) { const p = cl[cl.length - 1]; if (p && d - p[1] < 70) p[1] = d; else cl.push([d, d]); }   // one wave for every group on the road
        if (cl.length) g.fx.push({ k: 'mirage_flood', cl: cl.slice(-4), t: 1.3, d: 1.3 }); break; }
      case 'stomp': { const L = X.near(cx, cy, u.range + 30); for (const e of L) hit(e, dmg * U.m, u, U.s); const st = Math.max(1, Math.ceil(L.length / 14));   // the road is thrown up in 14 places at most
        g.fx.push(u.id === 'colossus' ? { k: 'titan_stomp', x: cx, y: cy, r: u.range + 30, pts: L.filter((_, i) => i % st === 0).map(e => pathPos(e.d)), t: 1.25, d: 1.25 } : { k: 'ult_stomp', x: cx, y: cy, r: u.range + 30, t: 1, d: 1 }); g.shake = 0.7; break; }
      case 'virus': { const list = X.near(cx, cy, u.range + 50).sort((p, q) => prog(q.d) - prog(p.d)).slice(0, U.cnt); const pts = [[cx, cy - 10]]; for (const e of list) { hit(e, dmg * U.m, u, U.s); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_virus', pts, t: 1, d: 1 }); break; }
      case 'skyhunt': { const list = X.live().sort((a, b) => a.hp - b.hp).slice(0, U.cnt); for (const e of list) { hit(e, dmg * U.m, u); } if (list.length) g.fx.push(u.id !== 'falcon_x' ? { k: 'sky_hunt', pts: list.map(e => pathPos(e.d)), t: 1.25, d: 1.25 } : { k: 'apex_skyhunt', x0: cx, y0: cy - 22, pts: list.map(e => pathPos(e.d)), t: 0.95, d: 0.95 }); g.flash = Math.max(g.flash, 0.2); break; }
      case 'kitchenrush': {   // Royal Kitchen Rush: he leaves his tile and races from raider to raider with his cleaver
        g.casts.push({ k: 'rush', t: U.dur, d: U.dur, tick: 0.15, cell: c, cx, cy, x: cx, y: cy, r: u.range + 70, dmg: dmg * U.m, n: 0, tgt: null, idle: 0, u });
        c.rushT = U.dur;
        g.cells.forEach((d, j) => { if (d && X.inZone(j)) { d.hasteT = U.t; d.hasteV = U.v; } }); g.flash = Math.max(g.flash, 0.25); break; }
      case 'eyestorm':   // Eye of the Storm: a turning storm that drags every raider in it to its centre and keeps them there
        g.casts.push({ k: 'eyestorm', t: U.dur, d: U.dur, tick: 0.5, pos: best.d, r: U.r, dmg: dmg * U.m, u }); g.fx.push({ k: 'ult_cloud', x: tx, y: ty, t: 1.6, d: 1.6, eye: 1 }); break;
      case 'allhit': { const livePts: number[][] = [];
        if (u.id === 'breaker') { const L = X.live(), st = Math.max(1, Math.ceil(L.length / 14)); g.fx.push({ k: 'myth_landslide', ds: L.filter((_, i) => i % st === 0).map(e => e.d), t: 1.25, d: 1.25 }); }   // 14 boulders at most, spread over the whole road
        for (const e of g.enemies) if (e.hp > 0) { if (U.sh && e.boss && e.sh && !g.mirror) e.shN -= Math.round(U.sh * e.shM);   /* World Landslide: 60% of a boss's shield at once (hit shatters it when nothing is left) */ hit(e, dmg * U.m, u); if (u.id === 'breaker_x' && livePts.length < 24) livePts.push(pathPos(e.d)); } if (u.id === 'breaker_x' && livePts.length) g.fx.push({ k: 'ult_landslide', x: cx, y: cy, pts: livePts, t: 1.2, d: 1.2 }); g.shake = 0.6; g.flash = Math.max(g.flash, 0.3); break; }
      case 'bolts': { const list = X.near(cx, cy, u.range + 50).sort((p, q) => prog(q.d) - prog(p.d)).slice(0, U.cnt); const pts = [[cx, cy - 14]]; for (const e of list) { hit(e, dmg * U.m, u, U.s); pts.push(pathPos(e.d)); }
        const n = pts.length - 1, far: number[][] = [pts[0]]; for (let a = 0; a < 3; a++) for (let i = 1 + a; i <= n; i += 3) far.push(pts[i]);   // drawn in wide leaps, not from one to the next
        g.fx.push({ k: 'leaping_bolt', pts: far, t: 1.1, d: 1.1 }); g.flash = Math.max(g.flash, 0.2); break; }
      case 'chop': { const list = X.near(cx, cy, u.range + 50).sort((p, q) => prog(q.d) - prog(p.d)).slice(0, U.cnt); const pts = [[cx, cy]]; for (const e of list) { hit(e, dmg * U.m, u); pts.push(pathPos(e.d)); }
        // Grand Chef chops; the Crystal Dragon breathes ice over them and the Sand Wanderer sends a sand whirl through them (render/classic/mythfx.js)
        if (u.id === 'jewel') g.fx.push({ k: 'crystal_breath', x: cx, y: cy - 18, pts: pts.slice(1), t: 1.15, d: 1.15 }); else if (u.id === 'wanderer') g.fx.push({ k: 'sand_vortex', pts, t: 1.2, d: 1.2 }); else g.fx.push({ k: 'ult_chop', pts, t: 1, d: 1 }); break; }
      case 'orbital': g.casts.push({ k: 'orbital', t: 1.4, tick: 0.1, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, s: U.s, u }); break;
      case 'salvo': g.casts.push({ k: 'salvo', t: 1.3, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); break;
      case 'spikes': { const L = X.near(cx, cy, u.range + 40); for (const e of L) hit(e, dmg * U.m, u, U.s); g.fx.push({ k: 'ult_spikes', pts: L.map(e => pathPos(e.d)), x: cx, y: cy, t: 0.9, d: 0.9 }); break; }
      case 'inkgeyser': { for (const e of X.near(tx, ty, U.r)) { hit(e, dmg * U.m, u); slowE(e, 0.5, 3); } g.fx.push({ k: 'ink_geyser', x: tx, y: ty, r: U.r, t: 1.2, d: 1.2 }); g.shake = 0.4; break; }
      case 'bazaar': { g.cells.forEach((d, j) => { if (d && X.inZone(j)) { d.hasteT = U.t; d.hasteV = U.v; } }); g.coins += 30; g.fx.push({ k: 'coins', x: cx, y: cy, t: 1.2, d: 1.2, n: 10 }); g.flash = Math.max(g.flash, 0.2); break; }
      case 'bluechain': {   // Blue Flame Chain Reaction: the blue sword is driven into the road; while it stands, every raider he hits is marked
        const L = X.near(tx, ty, U.r); for (const e of L) hit(e, dmg * U.m, u);
        for (const e of L) markFlame(e, u, dmg * U.pm);
        g.casts.push({ k: 'flamesword', t: U.dur, d: U.dur, tick: 0.3, pos: best.d, r: U.zr, dmg: dmg * U.tm, pop: dmg * U.pm, f: U.f, u, p: X.cp, m: X.curM });
        g.fx.push({ k: 'burst', x: tx, y: ty, r: U.r, c: '#4fb6ff', u: u.id, t: 0.6, d: 0.6 }); g.shake = Math.max(g.shake, 0.5);
        break;
      }
      case 'swdraw': {   // Awakened Sword Draw: a sword he does not hold yet; with U.max swords he strikes with all of them instead
        const held = heldSwords(c.sws);
        if (g.mirror) break;   // a guest gets his swords from the host
        if (held.length < U.max) {
          X.drawAwake(c, u, cx, cy); break;
        }
        held.forEach((k, q) => { weakArea(best, tx, ty, U.r, dmg * U.m, U.f, roninUnit(u, 1 << k)); g.fx.push({ k: 'proj', p: 'flysword', col: AWAKE[k].col, x1: cx + (q - 1) * 16, y1: cy - 22, x2: tx + (q - 1) * 9, y2: ty, e: best, t: 0.42, d: 0.42, big: true }); });
        g.fx.push({ k: 'burst', x: tx, y: ty, r: U.r, c: '#ffe9b0', u: u.id, t: 0.5, d: 0.5 });
        break;
      }
      case 'predator':   // Predator's Execution: the five hunt together; the gauge waits until they are back
        g.casts.push({ k: 'predator', t: U.dur, d: U.dur, tick: 0.5, n: 0, e: null, cell: c, cx, cy, r: u.range, dmg: dmg * U.m, u: { ...u, bossPct: undefined }, free: Math.max(0, (c.flk || 0) - U.cnt) }); break;
      case 'abyss':   // Abyssal Evolution: the pool opens and stays; from then on kills in it fill the gauge (abyssFeed, abyssStep)
        if (g.mirror || c.tn) break;   // a guest gets the tentacles from the host
        for (const e of X.near(cx, cy, u.range)) hit(e, dmg * U.m, u);
        c.tn = U.cnt; c.tk = 0; c.tcd = 0; c.ttk = 0.4; surge(cx, cy, u.range); break;
      case 'bloom': {   // Prismatic Bloom: three crystals ahead of the target, where the crowd is walking, one beside it and one behind
        if (g.mirror) break;   // a guest gets the crystals from the host
        const d0 = Math.max(20 + U.gapD, best.d);
        g.casts.push({ k: 'bloom', t: U.dur + 3, d: U.dur + 3, tick: 0, age: 0, due: U.dur, pop: 0, sp: 0, cell: c, dmg, u, list: Array.from({ length: U.cnt }, (_, k) => ({ d: d0 + (3 - k) * U.gapD, ch: 0 })) }); break; }
      case 'ricochet':   // Solar Ricochet: the arrow leaps on (ricochet)
        g.casts.push({ k: 'ricochet', t: 0.12 * U.cnt + 0.6, tick: 0.05, left: U.cnt, x: cx, y: cy - 10, at: best, seen: new Set(), dmg, u }); break;
      case 'cascade':    // Piston Cascade: rolls from the raider furthest along back through the ones that follow
        g.casts.push({ k: 'cascade', t: U.len / U.v, d: U.len / U.v, tick: 0, pos: best.d + 30, hitN: new Map(), dmg, u }); g.fx.push({ k: 'ult_stomp', x: cx, y: cy, r: 70, t: 0.7, d: 0.7 }); g.shake = Math.max(g.shake, 0.6); break;
      case 'corona':     // Solar Corona: a rolling ring of fire that leaves the road burning
        g.casts.push({ k: 'corona', t: U.dur + U.trail, d: U.dur + U.trail, tick: 0.1, tick2: 0.4, drop: 0, pos: best.d + 20, fire: [], dmg, u, x0: cx, y0: cy }); g.flash = Math.max(g.flash, 0.3); break;
      case 'inferno': { for (const e of X.near(tx, ty, U.r)) hit(e, dmg * U.m, u); g.fx.push({ k: u.id === 'keeper_x' ? 'ult_sunfall' : 'ult_inferno', u: u.id, x: tx, y: ty, x0: cx, y0: cy, r: U.r, t: 1.2, d: 1.2 }); break; }   // keeper_x: Sunfall, the Sun Greatsword drops from the sky
      case 'tribreath': for (const e of X.live()) { hit(e, dmg * U.m, u, 1); slowE(e, 0.5, 3); e.burnD = Math.max(e.burnT! > 0 ? e.burnD : 0, dmg * 0.5); e.burnT = 3; }
        if (X.metas.some(m => m.sig.has('tridragon'))) { X.each(() => { g.gems += 1; }); g.fx.push({ k: 'ulttxt', n: '+1 gem each', u: 'tridragon', x: cx, y: cy - 40, t: 1.4, d: 1.4, c: '#7fd8ff' }); }   // Crown Jewel
        g.fx.push({ k: 'ult_nova', x: cx, y: cy - 20, t: 1.4, d: 1.4 }); g.shake = 0.8; g.flash = 0.6; break;
      case 'nova': { const live = X.live(); for (const e of live) hit(e, dmg * U.m, u);
        if (u.id === 'jewel_x') g.fx.push({ k: 'ult_blue_inferno', x: cx, y: cy - 20, pts: live.slice(0, 20).map(e => pathPos(e.d)), t: 1.4, d: 1.4 });
        else if (u.id === 'wanderer_x') g.fx.push({ k: 'ult_sandstorm', x: cx, y: cy - 10, t: 1.4, d: 1.4 });
        else g.fx.push({ k: 'ult_nova', x: cx, y: cy - 20, t: 1.4, d: 1.4 });
        g.shake = 0.7; g.flash = 0.6; break; }
      default: if (EXT.ults[U.k]) EXT.ults[U.k]({ g, u, c, U, dmg, cx, cy, tx, ty, best, near: X.near, hit, area, live: X.live, pathPos, rnd });
    }
  }
  /** Predator's Execution: one of the five falcons dives every U.gap / U.cnt seconds, at the boss wherever it is; without one at the toughest raider in reach */
  function predator(s: any) {
    if (!g.cells.includes(s.cell)) { s.t = 0; return; }
    if (!s.e || !(s.e.hp > 0) || !s.e.boss) {   // the target fell, or a boss arrived meanwhile
      const L = X.live(), b = L.find(e => e.boss); if (b) s.e = b; else if (!s.e || !(s.e.hp > 0)) s.e = X.near(s.cx, s.cy, s.r).sort((p, q) => q.hp - p.hp)[0] || null;
    }
    const U = s.u.ult!; if (s.tick > 0) return; s.tick += U.gap / U.cnt; if (s.tick < 0) s.tick = 0;
    if (!s.e) return;
    s.n++; hit(s.e, s.dmg, s.u);
    if (g.fx.length < 170 && s.n % 2) { const [x, y] = pathPos(s.e.d); g.fx.push({ k: 'slash', u: 'falcon', tier: 5, x, y: y - 8, ang: s.n * 2.4, t: 0.2, d: 0.2 }); }
  }
  // ---- Abyssal Evolution (Ink Kraken). On his cell: tn tentacles, tk raiders fallen since the last one, tz Convergences so far, tcd wait before the next
  const surge = (x: number, y: number, r: number) => { g.fx.push({ k: 'ult_abyssal', x, y, r, pts: X.near(x, y, r).slice(0, 12).map(e => pathPos(e.d)), t: 1.25, d: 1.25 }); g.shake = Math.max(g.shake, 0.45); };
  /** a raider fell: it feeds every pool it lay in and the crystal beside it (bosses feed nothing) */
  function feed(e: Enemy) {
    if (e.boss || g.mirror) return;
    let x = 0, y = 0, at = false; const here = () => { if (!at) { [x, y] = pathPos(e.d); at = true; } };
    for (let i = 0; i < g.cells.length; i++) {
      const c = g.cells[i]; if (!c || !c.tn || c.away! > 0) continue; here();
      const u = UNITS[c.u], [cx, cy] = cellCenter(i); if ((x - cx) ** 2 + (y - cy) ** 2 <= u.range * u.range) c.tk = Math.min(u.ult!.per, (c.tk || 0) + 1);
    }
    for (const s of g.casts) if (s.k === 'bloom' && !s.pop) {
      const U = s.u.ult!; here(); let b: any = null, bd = 1e9, by = false;   // beside any crystal: the light goes to the closest one that is not full yet
      for (const p of s.list) { const [px, py] = pathPos(p.d), dd = (px - x) ** 2 + (py - y) ** 2; if (dd <= U.cr * U.cr) by = true; if (p.ch < 1 && dd < bd) { bd = dd; b = p; } }
      if (by && b) { b.ch = Math.min(1, b.ch + U.q); if (b.ch >= 1) s.due = Math.min(s.due, s.age + U.wait); }
    }
  }
  const TENT: Record<string, Unit> = {}, tentUnit = (u: Unit) => TENT[u.id] || (TENT[u.id] = Object.assign({}, u, { slow: undefined, splash: undefined }));   // his tentacles do not slow
  function abyssStep(c: Cell, i: number, dt: number) {
    const u = UNITS[c.u], U = u.ult!, [cx, cy] = cellCenter(i);
    if (c.tcd! > 0) c.tcd! -= dt;
    if (!g.mirror) {
      if ((c.tk || 0) >= U.per && c.tn! < U.max) { c.tk = 0; c.tn!++; g.fx.push({ k: 'sptxt', n: 'Tentacle ' + c.tn + '/' + U.max, u: u.id, x: cx, y: cy - 34, t: 1, d: 1, c: '#7fe6ff' }); }
      else if ((c.tk || 0) >= U.per && !(c.tcd! > 0)) {   // Abyssal Convergence
        c.tk = 0; c.tcd = U.cd; c.tz = (c.tz || 0) + 1; const m = u.dmg * g.cellMult(c, u) * U.cm;
        g.fx.push({ k: 'ulttxt', n: 'Abyssal Convergence', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#7fe6ff' }); surge(cx, cy, u.range); c.ultT = 1.2;
        for (const e of X.near(cx, cy, u.range)) hit(e, m, tentUnit(u));
      }
      c.mana = Math.min(100, (c.tk || 0) / U.per * 100);
    }
    c.ttk = (c.ttk || 0) - dt; if (c.ttk > 0) return; c.ttk += U.gap;
    // each tentacle takes its own raider, the ones furthest along first
    const L = X.near(cx, cy, u.range); if (!L.length) { c.ttk = 0.15; return; }
    L.sort((a, b) => prog(b.d) - prog(a.d)); const m = u.dmg * g.cellMult(c, u) * U.tm, n = Math.min(c.tn!, L.length);
    for (let k = 0; k < n; k++) { const e = L[k]; hit(e, m, tentUnit(u)); if (g.fx.length < 130) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'tentacle', x, y, s: (k + i) % 2 ? 1 : -1, t: 0.5, d: 0.5 }); } }
  }
  /** Prismatic Bloom: wait for the raiders to fill the crystals, then burst (s.pop: how many have burst, s.sp: Perfect Spectrum) */
  function bloom(s: any, dt: number) {
    const U = s.u.ult!; s.age += dt; if (g.mirror || s.age < s.due || s.pop >= U.cnt) return;
    if (!s.pop) { s.sp = s.list.filter((p: any) => p.ch >= 0.7).length >= U.cnt - 1 ? 1 : 0; 
      if (s.sp && !g.lock && g.specW !== g.wave) {   // the scene, once a wave: the battle stands still and all five burst in the middle of it (lockHit)
        g.specW = g.wave; g.lock = { n: g.lockN = (g.lockN || 0) + 1, t: LOCK.t, p: X.cp, i: g.cells.indexOf(s.cell), e: 0, hit: 0, dmg: s.dmg * U.sm, pts: s.list.map((p: any) => [Math.round(p.d), Math.round(p.ch * 4)]) };
        for (const p of s.list) p.gone = p.quiet = 1; s.pop = U.cnt; s.t = Math.min(s.t, 0.3); return;
      }
      if (s.sp) { const [x, y] = pathPos(s.list[2].d); g.fx.push({ k: 'ulttxt', n: 'Perfect Spectrum', u: s.u.id, x, y: y - 30, t: 1.4, d: 1.4, c: '#d8f6ff' }); g.flash = Math.max(g.flash, 0.35); g.shake = Math.max(g.shake, 0.5); } }
    do {
      const p = s.list[s.pop++], m = s.sp ? U.sm : U.m + (U.mf - U.m) * p.ch; bloomFx(p, s.pop - 1, s.sp); p.gone = 1;
      const [x, y] = pathPos(p.d); for (const e of X.near(x, y, U.r)) hit(e, s.dmg * m, s.u);
    } while (s.sp && s.pop < U.cnt);
    s.due = s.age + 0.22; if (s.pop >= U.cnt) s.t = Math.min(s.t, 0.8);
  }
  const bloomFx = (p: any, k: number, big: number) => { const [x, y] = pathPos(p.d); g.fx.push({ k: 'prismburst', x, y, r: 100 * (big ? 1 : 0.7 + 0.3 * p.ch), n: k, big, t: 0.6, d: 0.6 }); };
  /** Orbital Lockdown: everything waits while g.lock runs (game.ts); the beam strikes once */
  function lockHit(L: any) {
    L.hit = 1; if (L.pts) {   // Perfect Spectrum: the five crystals
      const u = UNITS[UIDX('jewel_x')], op = X.cp, om = X.curM; X.cp = X.curM = L.p; for (const [d] of L.pts) { const [x, y] = pathPos(d); for (const e of X.near(x, y, u.ult!.r)) hit(e, L.dmg, u); } X.cp = op; X.curM = om; return;
    }
    const e = g.enemies.find(q => q.id === L.e), c = g.cells[L.i]; if (!e || !(e.hp > 0)) return;
    const u = UNITS[UIDX('sat_x')], A = u.act as any, op = X.cp, om = X.curM; X.cp = X.curM = L.p; g.src = c && c.u === UIDX('sat_x') ? c : null;
    hit(e, (e.raid ? RAID_REF_HP : e.max) * A.p, { id: u.id, dt: u.dt, penS: A.penS, raw: 1 } as any); g.src = null; X.cp = op; X.curM = om; g.events.push('lockhit');
  }
  /** World Fracture: the crack stays under the boss; his blows break the pieces (fracturePiece, called from fire) */
  function fracture(s: any) { if (!(s.e.hp > 0) || !(s.e.trapT > 0) && !g.mirror) s.t = Math.min(s.t, 0.3); }
  function fracturePiece(c: Cell, u: Unit, dmg: number) {
    const s = g.casts.find((q: any) => q.k === 'fracture' && q.cell === c && q.left > 0 && q.e.hp > 0 && q.t > 0.3); if (!s) return;
    s.left--; s.n++; hit(s.e, dmg * u.act!.m!, u); const [x, y] = pathPos(s.e.d);
    g.fx.push({ k: 'burst', x, y, r: 60, c: '#4fe08a', u: 'breaker', t: 0.5, d: 0.5, rift: 1 }); g.fx.push({ k: 'sptxt', n: 'Fracture ' + s.n + '/' + u.act!.cnt, u: u.id, x, y: y - 40, t: 1, d: 1, c: '#a8ffc4' }); g.shake = Math.max(g.shake, 0.4);
  }
  /** King's Dominion: the warriors walk against the raiders, stop for the one in front of them and strike it. Their kills are nobody's own (no g.src) */
  function army(s: any, dt: number) {
    const A = s.u.act!, foot = { id: s.u.id, dt: 'p' };
    for (const w of s.list) {
      w.cd -= dt; if (w.a > 0) w.a -= dt; if (s.d - s.t < 0.9) continue;   // still marching in
      const [x, y] = pathPos(w.d), L = X.near(x, y, A.r!); let e: Enemy | null = null, bd = 1e9;
      for (const q of L) { locate(q); const dd = (q._qx - x) ** 2 + (q._qy - y) ** 2; if (dd < bd) { bd = dd; e = q; } }
      if (!e) { w.d = Math.max(w.lo ?? 0, w.d - A.v! * dt); continue; }
      if (w.cd <= 0) { w.cd = A.gap!; w.a = 0.3; hit(e, s.dmg, foot); if (g.fx.length < 150) { const [ex, ey] = pathPos(e.d); w.dir = ex >= x ? 1 : -1; g.fx.push({ k: 'slash', u: 'lance', tier: 2, x: ex, y: ey, ang: Math.atan2(ey - y, ex - x), t: 0.2, d: 0.2 }); } }
    }
  }
  /** Royal Kitchen Rush: one cleaver strike per tick; U.per strikes on a raider, or its fall, sends him to the nearest other one */
  function kitchenRush(s: any) {
    if (!g.cells.includes(s.cell)) { s.t = 0; return; }   // sold or lent away: over
    if (s.tick > 0) return;
    const U = s.u.ult!; s.tick += U.gap;
    if (!s.tgt || s.tgt.hp <= 0 || s.n >= U.per || !g.enemies.includes(s.tgt)) {
      const L = X.near(s.cx, s.cy, s.r), far = (e: Enemy) => { const [x, y] = pathPos(e.d); return (x - s.x) ** 2 + (y - s.y) ** 2; };
      const next = L.filter(e => e !== s.tgt).sort((a, b) => far(a) - far(b))[0] || L[0];
      if (!next) { s.tgt = null; s.idle += U.gap; if (s.idle > 0.8) { s.t = 0; s.cell.rushT = 0; } return; }   // nobody left near him: back to his tile
      if (next !== s.tgt) { const [x, y] = pathPos(next.d); if (g.fx.length < 170) g.fx.push({ k: 'ult_cuts', pts: [[s.x, s.y], [x, y]], col: '255,214,120', t: 0.25, d: 0.25 }); }
      s.tgt = next; s.n = 0; s.idle = 0;
    }
    const [x, y] = pathPos(s.tgt.d); s.x = x; s.y = y; s.n++; s.hits = (s.hits || 0) + 1;
    g.src = s.cell; hit(s.tgt, s.dmg, s.u); g.src = null;   // his own hits: Master's Tip still counts the raiders he defeats
    if (s.tgt.hp <= 0 && (s.ext || 0) < U.max) { s.ext = (s.ext || 0) + U.more; s.t += U.more; s.cell.rushT += U.more; }
  }
  /** Solar Ricochet: every leap goes to a raider the arrow has not struck yet, a good jump away when there is one (all struck: it starts over) */
  function ricochet(s: any) {
    if (s.tick > 0 || s.left <= 0) return;
    const U = s.u.ult!; s.tick += 0.12;
    const from = [s.x, s.y], fly = (e: Enemy, x0: number, y0: number, big?: number) => { const [x, y] = pathPos(e.d); if (g.fx.length < 170) g.fx.push({ k: 'proj', p: 'sunarrow', x1: x0, y1: y0, x2: x, y2: y, e, t: 0.12, d: 0.12, ...(big ? { big } : {}) }); };
    const far = (e: Enemy) => { const [x, y] = pathPos(e.d); return (x - s.x) ** 2 + (y - s.y) ** 2; };
    let to: Enemy | undefined = s.at && s.at.hp > 0 ? s.at : undefined; s.at = null;
    if (!to) {
      const L = X.near(s.x, s.y, U.r).sort((a, b) => far(a) - far(b)); const fresh = L.filter(e => !s.seen.has(e.id) && e !== s.last); to = fresh.find(e => far(e) > 50 * 50) || fresh[0];
      if (!to) { s.seen.clear(); to = L.find(e => e !== s.last) || L[0]; }
    }
    if (!to) { s.left = 0; s.t = 0; return; }   // nobody within a leap: it is spent
    fly(to, from[0], from[1], 1); [s.x, s.y] = pathPos(to.d);
    { const mx = (from[0] + s.x) / 2, my = (from[1] + s.y) / 2 - 16; g.fx.push({ k: 'ult_cuts', pts: [from, [mx, my], [s.x, s.y]], col: '255,200,70', t: 0.6, d: 0.6 }); g.fx.push({ k: 'burst', x: s.x, y: s.y, r: 22, c: '#ffd65a', u: 'sunarch', t: 0.3, d: 0.3 }); } s.seen.add(to.id); s.last = to; s.left--;
    hit(to, s.dmg * U.m, s.u);
    for (const e of X.near(s.x, s.y, U.r * 0.8).filter(e => e !== to).sort((a, b) => far(a) - far(b)).slice(0, U.sub)) { fly(e, s.x, s.y); hit(e, s.dmg * U.sm, s.u); }
  }
  /** Piston Cascade: the wave strikes a raider once; each one struck sends a smaller wave to its neighbours (they send none) */
  function cascade(s: any, dt: number) {
    const U = s.u.ult!; s.pos -= U.v * dt; const [x, y] = pathPos(s.pos);
    for (const e of X.near(x, y, U.w)) {
      if (s.hitN.get(-e.id)) continue; s.hitN.set(-e.id, 1);   // -id: struck by the wave; id: small waves felt
      hit(e, s.dmg * U.m, s.u, U.s); const [ex, ey] = pathPos(e.d);
      if (g.fx.length < 150) g.fx.push({ k: 'burst', x: ex, y: ey, r: U.pr, c: '#ffb45e', u: 'colossus', t: 0.35, d: 0.35 });
      for (const o of X.near(ex, ey, U.pr)) { const n = s.hitN.get(o.id) || 0; if (o === e || n >= U.pmax) continue; s.hitN.set(o.id, n + 1); hit(o, s.dmg * U.pm, s.u); }
    }
    g.shake = Math.max(g.shake, 0.15);
  }
  /** Solar Corona: the ring rolls for U.dur, the fire it leaves burns U.trail seconds at every spot */
  function corona(s: any, dt: number) {
    const U = s.u.ult!, rolling = s.t > U.trail; s.tick2 -= dt;
    if (rolling) {
      s.pos -= U.v * dt; s.drop -= dt; if (s.drop <= 0) { s.drop += 0.3; s.fire.push({ d: s.pos, t: U.trail }); }
      if (s.tick <= 0) { s.tick += 0.25; const [x, y] = pathPos(s.pos); area(x, y, U.r, s.dmg * U.m, s.u); }
    }
    for (const f of s.fire) f.t -= dt; s.fire = s.fire.filter((f: any) => f.t > 0);
    if (s.tick2 <= 0) { s.tick2 += 0.4; const on = new Set<Enemy>(); for (const f of s.fire) { const [x, y] = pathPos(f.d); for (const e of X.near(x, y, U.tr)) on.add(e); } for (const e of on) hit(e, s.dmg * U.tm, s.u); }   // overlapping flames burn once
  }
  /** Eye of the Storm: raiders are carried along their road towards the point nearest to the centre, faster than they can walk
      away; bosses are too heavy (only slowed). Two lightning strikes a second hit the crowd in the middle */
  function eyeStorm(s: any, dt: number) {
    const [x0, y0] = pathPos(s.pos), away = (d: number) => { const [x, y] = pathPos(d); return Math.hypot(x - x0, y - y0); };
    for (const e of X.near(x0, y0, s.r)) {
      if (e.boss) { slowE(e, 0.5, 0.2); continue; }
      const keep = 8 + (e.id % 4) * 7, now = away(e.d); if (now <= keep) continue;
      const step = Math.min(now - keep, (e.spd * 1.3 + 90) * dt), up = away(e.d + step), down = away(e.d - step);
      if (Math.min(up, down) < now) e.d = up < down ? e.d + step : Math.max(0, e.d - step);
    }
    if (s.tick <= 0) { s.tick += 0.5; area(x0, y0, 55, s.dmg, s.u, 0.3); g.fx.push({ k: 'sky', x: x0, y: y0, t: 0.4, d: 0.4, big: 1, eye: 1 }); g.shake = Math.max(g.shake, 0.12); }
  }
  function runCasts(dt: number) {
    for (const e of g.enemies) if (e.hp <= 0 && !e.wDone && e.wMarks) creditWandererMarks(e);
    const op = X.cp, om = X.curM;
    for (let i = 0; i < g.cells.length; i++) { const c = g.cells[i]; if (c && c.tn && !(c.away! > 0)) { X.cp = X.curM = c.rf ? c.rf.p : X.own(i); abyssStep(c, i, dt); } }
    X.cp = op; X.curM = om;
    for (const s of g.casts) {
      if (s.p != null) { X.cp = s.p; X.curM = s.m; }
      s.t -= dt; s.tick -= dt;
      if (s.k === 'thunder' && s.tick <= 0 && s.left > 0) { s.tick = 0.33; const L = X.near(s.cx, s.cy, s.r + 40); if (L.length) { const e = L[Math.floor(rnd() * L.length)], [x, y] = pathPos(e.d); area(x, y, 30, s.dmg, s.u, 0.3); s.left--; g.fx.push({ k: 'sky', x, y, t: 0.4, d: 0.4, big: 1 }); g.fx.push({ k: 'burst', x, y, r: 34, c: '#bfe9ff', u: 'storm', t: 0.4, d: 0.4 }); g.shake = Math.max(g.shake, 0.15); } }
      if (s.k === 'barrage' && s.tick <= 0 && s.left > 0) { s.tick = 0.22; const L = X.near(s.cx, s.cy, s.r); if (L.length) { const e = L[Math.floor(rnd() * L.length)], [x, y] = pathPos(e.d); area(x, y, 50, s.dmg, <Unit><unknown>{ id: 'catapult', pas: { k: 'burn', v: 0.3, t: 2 } }); s.left--; g.fx.push({ k: 'proj', p: 'meteor', x1: s.cx, y1: s.cy - 10, x2: x, y2: y, e, t: 0.45, d: 0.45, big: 1, fire: 1 }); g.fx.push({ k: 'burst', x, y, r: 50, c: '#ff8a1f', u: 'fire', t: 0.5, d: 0.5 }); } }
      if (s.k === 'flame') { const L = X.near(s.cx, s.cy, s.r + 20); if (L.length) { const e = L.sort((a, b) => prog(b.d) - prog(a.d))[0], [x, y] = pathPos(e.d); const want = Math.atan2(y - s.cy, x - s.cx); s.ang += Math.atan2(Math.sin(want - s.ang), Math.cos(want - s.ang)) * Math.min(1, dt * 4); }
        if (s.cell) s.cell.ang = s.ang, s.cell.atkT = 0.3;
        if (s.tick <= 0) { s.tick = 0.2; for (const e of X.near(s.cx, s.cy, s.r + 30)) { const [x, y] = pathPos(e.d), a = Math.atan2(y - s.cy, x - s.cx), da = Math.abs(Math.atan2(Math.sin(a - s.ang), Math.cos(a - s.ang))); if (da < 0.5) hit(e, s.dmg * 0.2, { id: 'dragon', pas: { k: 'burn', v: 0.4, t: 2 } }); } } }
      if (s.k === 'volley' && s.tick <= 0 && s.left > 0) { s.tick = 0.13; const L = X.near(s.cx, s.cy, s.r); if (L.length) { const e = L[Math.floor(rnd() * L.length)], [x, y] = pathPos(e.d); hit(e, s.dmg, s.u); s.left--; g.fx.push({ k: 'proj', p: 'bullet', x1: s.cx + 6, y1: s.cy - 12, x2: x, y2: y, e, t: 0.12, d: 0.12, big: 1 }); g.fx.push({ k: 'muzzle', x: s.cx + 10, y: s.cy - 12, ang: Math.atan2(y - s.cy, x - s.cx), t: 0.12, d: 0.12 }); } }
      if (s.k === 'salvo' && s.tick <= 0 && s.left > 0) { s.tick = 0.26; const L = X.near(s.cx, s.cy, s.r); if (L.length) { const e = L.sort((a, b) => b.hp - a.hp)[0], [x, y] = pathPos(e.d); area(x, y, 55, s.dmg, s.u); s.left--; g.fx.push({ k: 'proj', p: 'ball', x1: s.cx, y1: s.cy - 10, x2: x, y2: y, e, t: 0.45, d: 0.45, big: 1 }); g.fx.push({ k: 'burst', x, y, r: 55, c: '#ffd98a', u: 'cannon', t: 0.5, d: 0.5 }); g.shake = Math.max(g.shake, 0.2); } }
      if (s.k === 'orbital' && s.tick <= 0 && s.left > 0) { s.tick = 0.28; const L = X.near(s.cx, s.cy, s.r + 20); if (L.length) { const e = L.sort((a, b) => b.hp - a.hp)[s.left % Math.min(2, L.length)], [x, y] = pathPos(e.d); const f = s.u.splashF ?? 1; area(x, y, 55, s.dmg * f, s.u, s.s); if (f < 1) hit(e, s.dmg * (1 - f), s.u, s.s); s.left--; /* Orbital Tower: full on the target, half splash */ g.fx.push({ k: 'ult_orbit', u: s.u.id, x, y, t: 0.6, d: 0.6 }); g.fx.push({ k: 'burst', x, y, r: 55, c: '#8fe3ff', u: 'sat', t: 0.5, d: 0.5 }); g.shake = Math.max(g.shake, 0.2); } }
      if (s.k === 'stars' && s.tick <= 0 && s.list.length) { s.tick = 0.14; const e = s.list.shift(), [x, y] = pathPos(e.d); area(x, y, 35, s.dmg, s.u); g.fx.push(s.u.id === 'sunarch' ? { k: 'sun_fall', x, y, t: 0.8, d: 0.8 } : { k: 'fallstar', x, y, t: 0.45, d: 0.45 }); }
      if (s.k === 'flamesword' && s.tick <= 0) { s.tick = 0.3; const [x, y] = pathPos(s.pos);
        for (const e of X.near(x, y, s.r)) { hit(e, e.boss ? s.dmg * 0.5 : s.dmg, s.u); slowE(e, s.f, 0.4); } }
      if (s.k === 'bfpop' && s.tick <= 0 && !s.done) { s.done = 1; const [x, y] = pathPos(s.d0);   // blue flames leap from a fallen marked raider to the ones around it
        for (const e of X.near(x, y, s.r)) { hit(e, e.boss ? s.dmg * 0.5 : s.dmg, s.u); markFlame(e, s.u, s.dmg); }
        if (g.fx.length < 170) g.fx.push({ k: 'burst', x, y, r: s.r, c: '#4fb6ff', u: 'blaze_x', t: 0.4, d: 0.4 }); }
      if (s.k === 'rush') kitchenRush(s);
      if (s.k === 'predator') predator(s);
      if (s.k === 'fracture') fracture(s);
      if (s.k === 'army') army(s, dt);
      if (s.k === 'bloom') bloom(s, dt);
      if (s.k === 'ricochet') ricochet(s);
      if (s.k === 'cascade') cascade(s, dt);
      if (s.k === 'corona') corona(s, dt);
      if (s.k === 'eyestorm') eyeStorm(s, dt);
      if (s.k === 'tornado') { s.pos -= 70 * dt; if (s.tick <= 0) { s.tick = 0.25; const [x, y] = pathPos(s.pos); for (const e of X.near(x, y, 46)) { hit(e, s.dmg * 0.25, s.u); slowE(e, 0.4, 1.5); } } }
    }
    X.cp = op; X.curM = om;
    g.casts = g.casts.filter(s => s.t > 0);
  }
  const SWU: Record<number, Unit> = {};
  const swordUnit = (u: Unit, k: number) => SWU[k] || (SWU[k] = Object.assign({}, u, SWORDS[k].splash ? { splash: SWORDS[k].splash } : {}, SWORDS[k].slow ? { slow: SWORDS[k].slow } : {}, SWORDS[k].burn ? { burn: SWORDS[k].burn } : {}));
  /** the Ronin with the powers of the swords he holds (bits of `sws`) in his blows */
  const RONU: Record<number, Unit> = {};
  function roninUnit(u: Unit, sws: number): Unit {
    const key = sws * 2 + (u.range > UNITS.find(q => q.id === u.id)!.range ? 1 : 0); if (RONU[key]) return RONU[key];
    const o: any = {}; for (const k of heldSwords(sws)) { const S = AWAKE[k]; if (S.boss) o.boss = (u.boss || 0) + S.boss; if (S.slow) o.slow = S.slow; if (S.splash) o.splash = S.splash; if (S.burn) o.burn = S.burn; }
    return RONU[key] = Object.assign({}, u, o);
  }
  const MIDU: Record<string, Unit> = {};
  const midUnit = (u: Unit) => MIDU[u.id + (u.slow ? 's' : '') + (u.splash || '')] || (MIDU[u.id + (u.slow ? 's' : '') + (u.splash || '')] = Object.assign({}, u, { range: Math.round(u.range * 1.3) }));
  const HEAD_ICE = { id: 'jewel', tier: 5, proj: 'icebreath', dt: 'b', dmg: 0, rate: 1, range: 0 } as unknown as Unit;
  const HEAD_STORM = { id: 'stormdrg', tier: 5, proj: 'zap', dt: 's', stun: [0.15, 0.6], dmg: 0, rate: 1, range: 0 } as unknown as Unit;
  function fire(c: Cell, i: number) {
    const u0 = UNITS[c.u], u1 = u0.swords ? swordUnit(u0, c.sword || 0) : u0.stack && c.tf ? u0.tfU! : u0.gl ? u0.glU![glStage(c.pw)] : u0, u2 = isMid(i) ? midUnit(u1) : u1, u = c.sws ? roninUnit(u2, c.sws) : u2;
    const [cx, cy] = cellCenter(i);
    let best: Enemy | null = null, bd = -1; const reach = u.range * u.range;
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      locate(e); const dx = e._qx - cx, dy = e._qy - cy;
      if (dx * dx + dy * dy <= reach) { const pd = prog(e.d); if (pd > bd) { bd = pd; best = e; } }
    }
    if (!best) return false;
    let dmg = u.dmg * g.cellMult(c, u);   // (reabsorbed Inklings: a multiplier inside cellMult)
    const [tx, ty] = pathPos(best.d);
    c.atkT = u.melee ? 0.25 : 0.18; c.ang = Math.atan2(ty - cy, tx - cx);
    // Boss Breakers swing slowly: 40% of their blows miss an ordinary raider that walks freely (never a boss, a slowed or a stunned one)
    const missRate = BOSS.miss * (u0.missX ?? 1) * (sigKey(u0) === 'breaker' && X.sig('breaker') ? 25 / 40 : 1);   // Steady Stance: 25%
    if (ROLE[u0.lbOf || u0.id] === 'boss' && !best.boss && !(best.slowT > 0) && !(best.stunT > 0) && rnd() < missRate) {
      shot(u, cx, cy, best, false);
      if (g.fx.length < 160) g.fx.push({ k: 'sptxt', n: 'miss', u: u.id, x: tx, y: ty - 16, t: 0.6, d: 0.6, c: '#d9d2c3' });
      return true;
    }
    c.hits++;
    if (u.frenzy) { c.fz = Math.min(u.frenzy.max, (c.fz || 0) + 1); c.fzT = u.frenzy.idle; }
    const P2 = u.pas;
    const SW = u0.swords ? SWORDS[c.sword || 0] : null;
    if (SW && SW.crit && rnd() < SW.crit[0]) { dmg *= SW.crit[1]; g.fx.push({ k: 'crit', x: tx, y: ty, t: 0.5, d: 0.5, c: SW.col }); }
    if (P2 && ((P2.k === 'crit' && c.hits % P2.every === 0) || (P2.k === 'critc' && rnd() < P2.c + 0.05 * (c.sarr || 0) + (sigKey(u0) === 'sunarch' && X.sig('sunarch') ? 0.1 : 0)))) { dmg *= P2.m; g.fx.push({ k: 'crit', x: tx, y: ty, t: 0.5, d: 0.5, c: TIERS[u.tier].color }); }
    if (u.spikes && c.hits % u.spikes.every === 0) {   // Crystal Dragon Lv 6+: Crystal Spikes burst from the road around the target
      const S = u.spikes;
      for (const e of X.near(tx, ty, S.r)) { hit(e, dmg * S.m, u); stunE(e, e.boss ? S.frz * 0.5 : S.frz); }
      g.fx.push({ k: 'burst', x: tx, y: ty, r: S.r, t: 0.5, d: 0.5, c: '#8fe3ff' }); g.fx.push({ k: 'sptxt', n: 'Crystal Spikes', u: u.id, x: cx, y: cy - 30, t: 1, d: 1, c: '#bdf0ff' });
    }
    if (u.prism && g.t >= (c.prT || 0)) {   // Crystal Dragon Lv 9+: Crystal Barrage, ice-crystal shards at different raiders every few seconds
      const P = u.prism; c.prT = g.t + P.cd;
      const list = g.enemies.filter(e => e.hp > 0 && (() => { const [x, y] = pathPos(e.d); return (x - cx) ** 2 + (y - cy) ** 2 <= u.range * u.range; })()).sort((a, b) => prog(b.d) - prog(a.d)).slice(0, P.cnt);
      const cols = ['#bdf0ff', '#8fe3ff', '#d8f6ff', '#7fd0ff', '#aee9ff'];
      list.forEach((e, k) => { hit(e, dmg * P.m, u); const [x, y] = pathPos(e.d); g.fx.push({ k: 'proj', p: 'zap', col: cols[k % 5], x1: cx, y1: cy - 10, x2: x, y2: y, e, t: 0.3, d: 0.3 }); });
      if (list.length) g.fx.push({ k: 'sptxt', n: 'Crystal Barrage', u: u.id, x: cx, y: cy - 42, t: 1, d: 1, c: '#d8f6ff' });
    }
    if (u.slam && c.hits % u.slam.every === 0) { area(tx, ty, u.slam.r, dmg * u.slam.m, u, u.slam.s); g.fx.push({ k: 'burst', x: tx, y: ty, r: u.slam.r, t: 0.5, d: 0.5, c: '#5b3f8c' }); g.fx.push({ k: 'sptxt', n: 'Ink Slam', u: u.id, x: cx, y: cy - 30, t: 1, d: 1, c: '#c9a6ff' }); g.shake = Math.max(g.shake || 0, 0.25); }
    const coin = u.coin as number[] | undefined;   // [chance, coins]
    if (coin && rnd() < coin[0]) { g.coins += coin[1]; c.earned = (c.earned || 0) + coin[1]; g.fx.push({ k: 'coins', x: cx, y: cy, t: 0.6, d: 0.6, n: 1 }); if (coin[1] >= 3) g.fx.push({ k: 'sptxt', n: '+' + coin[1], u: u.id, x: cx + 10, y: cy - 26, t: 0.8, d: 0.8, c: '#f2c14e' }); }
    // Common-unit economy/utility passives: Armory level (not gl level) decides the stage, same lv 3/6/9 milestones as Mythic forms
    if (P2 && P2.k === 'coinhit') { const st = PSTAGE(ulv(u0) - 1); if (c.hits % P2.every[st] === 0) { const v = P2.v[st]; g.coins += v; c.earned = (c.earned || 0) + v; g.fx.push({ k: 'coins', x: cx, y: cy, t: 0.6, d: 0.6, n: 1 }); g.fx.push({ k: 'sptxt', n: '+' + v, u: u.id, x: cx + 10, y: cy - 26, t: 0.8, d: 0.8, c: '#f2c14e' }); } }
    if (P2 && P2.k === 'crackhit') { const st = PSTAGE(ulv(u0) - 1); if (c.hits % P2.every[st] === 0) { best.chipV = Math.max(best.chipT! > 0 ? best.chipV || 0 : 0, P2.v[st]); best.chipT = P2.t; g.fx.push({ k: 'burst', x: tx, y: ty, r: 30, c: '#ffb070', t: 0.4, d: 0.4 }); g.fx.push({ k: 'sptxt', n: 'Cracked!', u: u.id, x: tx, y: ty - 26, t: 0.6, d: 0.6, c: '#ffb070' }); } }
    shot(u, cx, cy, best, false);
    const strike = (dmg: number) => {
      if (u.splash && u.splashF != null) {
        weakArea(best!, tx, ty, u.splash, dmg, u.splashF, u);   // Boss Breakers: 100% on the target, splashF (30%) to the others
      } else if (u.splash) {
        area(tx, ty, u.splash, dmg * 0.6, u); hit(best!, dmg * 0.4, u);
      } else if (u.chain) {
        hit(best!, dmg, u); chain(best!, u.chain, dmg, 0.85, u, u.id === 'clock' || u.id === 'astro' ? '#f2b705' : '#bfe9ff');
      } else hit(best!, dmg, u);
    };
    if (u.rope && !(best.ropeT > 0)) tie(best, u.rope.n, u.rope.t, u.rope.r);
    strike(dmg);
    // Sword Captain: Drill (35% beside him) or Battle Formation (always): a second, plain strike without crits, gauge or counted hits
    if ((g.formT! > 0 && weaponOf(u0) === 'sword' && u0.id !== 'captain') || (c.drill! > 0 && rnd() < c.drill!)) {
      echo = true; strike(u.dmg * g.cellMult(c, u)); echo = false;
      if (g.fx.length < 160) g.fx.push({ k: 'slash', u: u.id, tier: 0, x: tx, y: ty, x0: cx, y0: cy, ang: Math.atan2(ty - cy, tx - cx) + 0.9, t: 0.34, d: 0.34 });
    }
    if (u.heads) {   // Tri-Crown Dragon, one job per head: the sun head swept the crowd above, the crystal head controls, the storm head kills the toughest
      const I = TRI_HEADS.ice, S = TRI_HEADS.storm, frz = c.hits % I.every === 0, list = X.near(cx, cy, u.range);
      let e2 = best, d2 = -1, e3 = best;
      for (const e of list) {
        if (e !== best && prog(e.d) > d2) { d2 = prog(e.d); e2 = e; }          // the crystal head: the next raider furthest along
        if (!!e.boss === !!e3.boss ? e.hp > e3.hp : e.boss) e3 = e;          // the storm head: a boss first, else the most health
      }
      shot(HEAD_ICE, cx, cy, e2, false); const [ix, iy] = pathPos(e2.d);
      for (const e of X.near(ix, iy, I.r)) { hit(e, dmg * I.m, HEAD_ICE); slowE(e, I.slow, I.slowT); if (frz) stunE(e, e.boss ? I.frzBoss : I.frz); }
      if (frz) g.fx.push({ k: 'burst', x: ix, y: iy, r: I.r, t: 0.5, d: 0.5, c: '#8fe3ff' });
      shot(HEAD_STORM, cx, cy, e3, false); hit(e3, dmg * (e3.boss ? S.boss : S.m), HEAD_STORM); chain(e3, S.jumps, dmg * S.jm, 0.85, HEAD_STORM, '#ffe14d');
    }
    if (c.sws) {   // awakened swords: the Tempest combo and the coins of the Jade Sword
      const T = AWAKE[2], J = AWAKE[4];
      if (c.sws & 4 && c.hits % T.every! === 0) { for (let k = 0; k < T.cuts!; k++) hit(best, dmg * T.m!, u); g.fx.push({ k: 'flurry', x: tx, y: ty, t: 0.4, d: 0.4 }); }
      if (c.sws & 16 && c.hits % J.cEvery! === 0) { g.coins += J.coins!; c.earned = (c.earned || 0) + J.coins!; g.fx.push({ k: 'sptxt', n: '+' + J.coins, u: u.id, x: cx + 10, y: cy - 26, t: 0.8, d: 0.8, c: '#f2c14e' }); }
    }
    if (u0.act && u0.act.k === 'fracture') fracturePiece(c, u, dmg);
    if (rnd() < g.spChance(u)) special(u, c, cx, cy, best, dmg);
    if (u.act && !u.act.free && u.act.g) c.mana = Math.min(100, c.mana + u.act.g * (1 + P('gauge') + (g.aura.gauge || 0)));
    if (u.ult && !(u.ult.k === 'abyss' && c.tn) && !((u.ult.k === 'predator' || u.ult.k === 'bloom') && g.casts.some((s: any) => s.k === u.ult!.k && s.cell === c))) { c.mana += u.ult.g * (ulv(u) >= 10 ? 1.25 : 1) * (1 + P('gauge') + (g.aura.gauge || 0)); if (c.mana >= 100) { c.mana = 0; const nc = g.casts.length; ultimate(u, c, cx, cy, best, u.dmg * g.cellMult(c, u)); for (let k = nc; k < g.casts.length; k++) { g.casts[k].p = X.cp; g.casts[k].m = X.curM; } } }
    return true;
  }
  function fireAll(dt: number) {
    g.cells.forEach((c, i) => {
      if (!c || c.away! > 0) return;
      if (c.rushT > 0) { c.rushT -= dt; return; }
      if (c.ultT > 0) c.ultT -= dt;
      if (c.actCd! > 0) c.actCd! -= dt;
      if (c.atkT > 0) c.atkT -= dt;
      if (c.sp > 0) c.sp -= dt;
      if (c.actPoseT! > 0) c.actPoseT! -= dt;   // tap-skill pose (picture only)
      c.cd -= dt;
      const u = UNITS[c.u], op = X.cp, om = X.curM; X.cp = X.curM = c.rf ? c.rf.p : X.own(i);
      g.src = c; while (c.cd <= 0) { if (!fire(c, i)) { c.cd = 0; break; } c.cd += 1 / g.cellRate(c, u); } g.src = null;
      X.cp = op; X.curM = om;
    });
  }
  return { lockHit, feed, bloomFx, surge, flameDeath, stackKill, hit, slowE, stunE, area, chain, shot, special, ultimate, runCasts, SWU, swordUnit, MIDU, midUnit, fire, fireAll };
}
