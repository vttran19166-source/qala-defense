/* Waves: starting waves, raider movement along the road, doom-map tile marks, team mirror step.
   Part of makeGame: created once per battle with the shared context X (see ../context.ts). */
import { RAID_BOSS_HP, RAID_BOSS_TIME } from '../raid';
import { QB, SQUARE, cornerD, BOSS, BURN, CFG, FOE_CLASS, SWARM, lateHp, bossTraits, LOOP, STONE, UNITS, cellCenter, fieldPassAt, isBoss, isStoneWave, isSwarm, siegeGate, modOf, pathPos, zoneCells } from '../data';
import type { GameCtx } from '../context';
import { rsMods } from '../redsands';

export function createWaves(X: GameCtx) {
  const { L, NP, TB, Pmax, each, g, hpFor, li, rnd } = X;
  function startWave() {
    g.wave++;
    g.waveT = 0;
    each(() => { g.coins += CFG.waveCoins + g.wave; if (g.wave % 5 === 0) g.gems += 1; });
    // Caravan Trader's Dividends Profits: at the end of every wave (so before this one starts) 5% of the coins its owner holds
    if (g.wave > 1) g.cells.forEach((c, i) => { const pas = c && UNITS[c.u].pas; if (!pas || pas.k !== 'dividend') return;
      let pay = 0; X.withP(modOf(i), () => { pay = Math.floor(Math.max(0, g.coins) * (pas.v || 0)); g.coins += pay; }); if (pay <= 0) return; const [x, y] = cellCenter(i); g.fx.push({ k: 'ulttxt', n: '+' + pay + ' coins', u: 'caravan', x, y: y - 30, t: 1.2, d: 1.2, c: '#f2c14e' }); });
    if (isBoss(L, g.wave)) {
      const hp = hpFor(g.wave) * (CFG.bossMult + g.wave * 0.08) * (L.bossX || 1) * TB;
      { const rock = g.wave % 30 === 0 && g.wave < L.waves, kind = rock ? STONE.kind : Math.floor((g.wave - 1) / 10) % 4; const bt = bossTraits(L, g.wave), run = bt.includes('run'), bhp = hp * bt.reduce((a, k) => a * BOSS.hpX[k], 1) * (bt.length > 1 ? BOSS.duoHp : 1);
        const rhp = L.raid ? RAID_BOSS_HP : bhp;   // the Raid Boss can't die inside a battle: its real health is the shared total
        g.enemies.push({ id: g.eidN = (g.eidN || 0) + 1, d: X.spawnD(), hp: rhp, max: rhp, boss: true, raid: L.raid ? 1 : 0, spd: 38 * L.spd * (rock ? 0.75 : 1) * (run ? BOSS.runSpd : 1), slowT: 0, slowF: 1, stunT: 0, kind, v: 0, cls: rock ? 'r' : FOE_CLASS[li][kind][0], hitT: 0, bt, callT: BOSS.callEvery, shCd: BOSS.shFirst }); }
      g.bossT = L.raid ? RAID_BOSS_TIME : (g.wave === L.waves ? CFG.finalTime : CFG.bossTime) + Pmax('boss');
      g.spawnLeft = 0;
      g.events.push('boss');
    } else {
      const sw = isSwarm(L, g.wave);
      g.spawnLeft = sw ? Math.round(CFG.perWave * SWARM.n) : CFG.perWave;
      g.spawnT = 0;
      if (sw && NP > 1) g.events.push('siege:' + siegeGate(L, g.wave, NP));   // team play: whose gate it attacks
      if (sw && !isSwarm(L, g.wave - 1)) g.events.push('swarm');   // the first of the three: warn the players
      else if (isStoneWave(g.wave)) g.events.push('stones');
    }
  }
  // doom bosses: every few seconds each player's zone gets one red-marked tile (stronger defenders are marked more often).
  // After 3 seconds whatever stands on a marked tile is destroyed. Move it to an empty tile or sell it in time.
  function markTile(p: number) {
    const opts = zoneCells(p).filter(i => g.cells[i] && !g.marks.some(m => m.i === i));
    if (!opts.length) return;
    let tot = 0; const w = opts.map(i => { const v = 1 + UNITS[g.cells[i]!.u].tier; tot += v; return v; });
    let r = rnd() * tot, k = 0; while (k < w.length - 1 && r > w[k]) { r -= w[k]; k++; }
    g.marks.push({ i: opts[k], t: 4.5, d: 4.5 }); g.events.push('mark:' + p);   // 4.5 game seconds = 3 real seconds at the 1.5× base speed
  }
  function doomTick(dt: number) {
    if (g.enemies.some(e => e.boss && e.hp > 0)) { g.markT -= dt; if (g.markT <= 0) { g.markT = L.doom || 6; for (let p = 0; p < NP; p++) markTile(p); } } else g.markT = 2.5;
    for (const m of g.marks) {
      m.t -= dt; if (m.t > 0) continue;
      const c = g.cells[m.i], [x, y] = cellCenter(m.i);
      if (c) { g.events.push('doom:' + modOf(m.i) + ':' + UNITS[c.u].id); g.cells[m.i] = c.rf && c.rf.hold || null; g.fx.push({ k: 'doomblast', x, y, t: 0.8, d: 0.8 }); g.shake = Math.max(g.shake, 0.35); }
      else { g.fx.push({ k: 'doommiss', x, y, t: 0.5, d: 0.5 }); g.events.push('dodge:' + modOf(m.i)); }
    }
    g.marks = g.marks.filter(m => m.t > 0);
  }
  // boss types: the Caller brings raiders to its side, the Shield Bearer raises a shield (see BOSS in data.ts)
  function bossTick(dt: number) {
    const add: any[] = [];
    for (const e of g.enemies) {
      if (!e.boss || e.hp <= 0 || !e.bt) continue;
      if (e.bt.includes('call') && (e.callT -= dt) <= 0) {
        e.callT = BOSS.callEvery;
        for (let k = 0; k < BOSS.callN; k++) {
          const hp = hpFor(g.wave) * (g.rs ? 1 : lateHp(g.wave)), kind = e.kind === STONE.kind ? 0 : e.kind, v = k & 1;
          add.push({ id: g.eidN = (g.eidN || 0) + 1, d: Math.max(0, e.d - 14 - 12 * k), hp, max: hp, boss: false, spd: (52 + Math.min(g.wave, 30) * 0.6) * L.spd, slowT: 0, slowF: 1, stunT: 0, kind, v, cls: FOE_CLASS[li][kind][v], hitT: 0 });
        }
        const [x, y] = pathPos(e.d); g.fx.push({ k: 'burst', x, y, r: 44, c: '#f2c14e', t: 0.5, d: 0.5 }); g.events.push('bosscall');
      }
      if (e.bt.includes('shield') && !e.sh && (e.shCd -= dt) <= 0) {
        e.shCd = BOSS.shEvery; e.shP = e.shP === 'p' ? 's' : 'p'; e.sh = e.shP; e.shN = e.shM = BOSS.shHits(g.wave); g.events.push('bossshield:' + e.sh);
      }
    }
    for (const a of add) g.enemies.push(a);
  }
  // between waves: every 20th wave is followed by a 4-minute strategy break
  function nextWave() {
    if (g.wave % CFG.breakEvery === 0 && g.breakAt !== g.wave && g.wave < L.waves) { g.breakAt = g.wave; g.nBrk++; g.breakT = CFG.breakTime; g.picked = Array(NP).fill(false); g.ready = Array(NP).fill(false); g.events.push('break'); return; }
    startWave();
  }
  function moveEnemies(dt: number) {
    const drag = 1 - g.aura.slowAll, slow = 1 - Pmax('slow'), fast = g.rs ? rsMods(g.wave).fast : 1;   // the same for every raider this step
    for (const e of g.enemies) {
      if (e.dead) continue;
      if (e.hitT > 0) e.hitT -= dt;
      if (e.brkT! > 0) e.brkT! -= dt;
      if (e.chipT! > 0) e.chipT! -= dt;
      if (e.soakT > 0) e.soakT -= dt;
      if (e.markT > 0) e.markT -= dt;   // Mark Prey
      if (e.ropeT > 0) e.ropeT -= dt;   // Rope Archer
      if (e.bfT > 0 && e.hp > 0) e.bfT -= dt;   // blue flames
      if (e.burnT! > 0) {
        { const had = e.hp, b = e.burnD * dt; e.burnT! -= dt; e.hp -= b; if (had > 0 && b > 0 && e.burnU) X.dealt(e.burnU, Math.min(b, e.raid ? b : had), e.hp <= 0, e.burnP); }
        // fire melts shields: one shield hit for every BURN.melt seconds of burn
        if (e.sh && (e.melt = (e.melt ?? BURN.melt) - dt) <= 0) {
          e.melt! += BURN.melt;
          if (--e.shN <= 0) { const sh = e.sh; e.sh = ''; const [x, y] = pathPos(e.d); g.fx.push({ k: 'shbreak', x, y, t: 0.5, d: 0.5, c: sh }); g.events.push('shbreak'); X.tally('shield'); }
        }
      }
      if (e.slowT > 0) e.slowT -= dt;
      if (e.trapT > 0) { e.trapT -= dt; if (e.stunT > 0) e.stunT -= dt; continue; }   // World Fracture holds the boss
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      let s = e.spd * drag * slow * fast;
      if (e.slowT > 0) s *= e.slowF; else e.slowF = 1;
      const d0 = e.d;
      e.d += s * dt;
      if (X.TEAM && !g.mirror) countPass(d0, e.d);
    }
  }
  // team: count every raider that gets completely past a player's field (shown after the battle, no penalty)
  function countPass(a: number, b: number) {
    if (SQUARE) { const q = Math.floor(a / QB), o = cornerD(q); if (Math.floor((b - o) / LOOP) > Math.floor((a - o) / LOOP)) g.leaks[q] = (g.leaks[q] || 0) + 1; return; }   // round its own field once more
    const base = Math.floor(a / LOOP) * LOOP;
    for (let f = 0; f < NP; f++) for (const lap of [base, base + LOOP]) { const at = lap + fieldPassAt(f); if (a < at && at <= b) g.leaks[f] = (g.leaks[f] || 0) + 1; }
  }
  // a guest's copy: moves and shoots for smooth pictures, the host's snapshots decide everything else
  function mirrorStep(dt: number) {
    moveEnemies(dt); X.runCasts(dt); X.fireAll(dt);
    for (const m of g.marks) { m.t -= dt; if (m.t <= 0 && !m.fired) { m.fired = true; const [x, y] = cellCenter(m.i); g.fx.push({ k: g.cells[m.i] ? 'doomblast' : 'doommiss', x, y, t: 0.8, d: 0.8 }); if (!g.cells[m.i]) g.events.push('dodge:' + modOf(m.i)); } }
    for (const e of g.enemies) if (e.hp <= 0 && !e.dead) { e.dead = true; X.flameDeath(e); if (e.boss) { g.events.push('bossdown'); if (e.kind === STONE.kind) g.events.push('stoneboss'); } const [x, y] = pathPos(e.d); g.fx.push({ k: 'pop', x, y, t: 0.35, d: 0.35, boss: e.boss, kind: e.kind, cls: e.cls }); }
    X.roadFill();
    for (const f of g.fx) f.t! -= dt;
    g.fx = g.fx.filter(f => f.t! > 0);
  }
  return { startWave, markTile, doomTick, nextWave, moveEnemies, mirrorStep, bossTick };
}
