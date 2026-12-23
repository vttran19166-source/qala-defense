/* makeGame: builds one battle. The rules live in systems (./systems), each created once per battle with a
   shared context X (./context.ts). Data tables and helpers are in ./data.ts and re-exported from here. */
import { LOCK } from './data';
import { cornerD, SQUARE, CFG, FOE_CLASS, LEVELS, NCELLS, PERKS, SHIELD, SPLIT, STONE, SWARM, UNITS, lateHp, swarmGap, cellCenter, isBoss, isStoneWave, isSwarm, modOf, perchTile, pathPos, rowStart, zoneCells } from './data';
import type { Enemy, Game, GameOptions, Meta, PlayerState, Rnd, Unit } from './types';
import type { GameCtx } from './context';
import { createTargeting } from './systems/Targeting';
import { createStats } from './systems/Stats';
import { createSummoning } from './systems/Summoning';
import { createMerging } from './systems/Merging';
import { createUpgrades } from './systems/Upgrades';
import { createCombat } from './systems/Combat';
import { createWaves } from './systems/Waves';
import { RED_SANDS, RS_START, rsGrowth, rsMods } from './redsands';
import { RAID_LEVEL } from './raid';
export * from './data';

/** raider health by team size (index = players): one road for everybody, so more fields shoot at the same raiders.
    5 and 6 players: set with tools/team-swarm-sim.test.ts on their own boards, so bots win about as often as three do (maps 1 and 3,
    Lv 6 and 10, 16 battles a setting). Index 4 is not used: four players play on the square (SQUARE_HP). */
export const TEAM_HP = [1, 1, 1.9, 3.2, 3.5, 4.5, 5];
/** the 4-player square (its own setting: every corner's raiders mostly meet one field and the two neighbours) */
export const SQUARE_HP = 3.5;
/** the 3-player triangle (own gates, as on the square): set with team-swarm-sim so bots do as well as on the old stacked board (3.2 there) */
export const TRIANGLE_HP = 2.8;

function makeGame(li: number, rnd0?: Rnd, meta?: Meta, opts?: GameOptions): Game {

  const rnd: Rnd = rnd0 || Math.random;
  opts = opts || {};
  // one meta per player (levels, perks, owned units); solo has one
  const metas = (opts.metas || [meta || {}]).map(m => ({ lv: m.lv || {}, pk: m.pk || {}, own: m.own ? new Set(m.own) : null, name: m.name || '', lbu: new Set<string>(m.lbu || []), sig: new Set<string>((m as any).sig || []) }));
  const NP = metas.length, TEAM = NP > 1;
  let cp = 0, curM = 0;                       // player whose turn it is inside the rules, and the ring being worked on
  const withP = <T>(p: number, f: () => T): T => { const o = cp, om = curM; cp = p; curM = p; try { return f(); } finally { cp = o; curM = om; } };
  const owns = (id: string) => !metas[cp].own || metas[cp].own!.has(id);
  const P = (k: string) => (metas[cp].pk[k] || 0) * PERKS[k];
  const Pmax = (k: string) => Math.max(...metas.map(m => (m.pk[k] || 0) * PERKS[k]));
  const pk = new Proxy({} as Record<string, number>, { get: (_, k) => metas[cp].pk[k as string] });
  const RS = !!opts.redSands;                 // Red Sands: endless survival map (./redsands.ts)
  const RAID = opts.raid as { trait?: string } | undefined;   // Monthly Raid battle (./raid.ts)
  const L = RAID ? { ...RAID_LEVEL, rt: RAID.trait } : RS ? RED_SANDS : LEVELS[li];
  const CANNON_NEED = 150, CANNON_TIME = 9, CANNON_HIT = 0.22, CANNON_BOSS = 0.25;   // 9 game seconds = 6 real seconds
  const TH = TEAM ? (opts.teamHp || (SQUARE ? (NP === 3 ? TRIANGLE_HP : SQUARE_HP) : TEAM_HP[NP])) : 1;   // tuned for the stacked team map (each player has a full 6x3 field)
  const g = ({
    li, L, NP, team: TEAM, me: 0, wave: 0, t: 0, waveT: 0, enemies: [], cells: Array.from({ length: NCELLS() + (NP === 3 && perchTile() >= 0 ? 1 : 0) }, () => null),   // + the Dragon Perch
   
    fx: [], spawnLeft: 0, spawnT: 0, bossT: 0, breakT: 0, breakAt: 0, nBrk: 0, giftUsed: [], picked: [], ready: [], marks: [], markT: 2.5, names: metas.map(m => m.name), cap: L.cap,
    over: false, won: false, rs: RS ? 1 : 0, reason: '', kills: 0, ...(RAID ? { raidDmg: 0, raidDmgP: metas.map(() => 0) } : {}), leaks: metas.map(() => 0), rfUsed: [], cbar: 0, cannon: null, events: [], buffs: [], casts: [], shake: 0, flash: 0, tstopT: 0,
    aura: { fam: {}, famSpd: {}, all: 0, slowAll: 0, coin: 0, penP: 0, penS: 0, crit: 0, brk: 0, gauge: 0, allSpd: 0, exec: 0 },
  } as Partial<Game>) as Game;
  // each player keeps their own coins, gems, recruit cost, luck and training
  g.pl = metas.map((m, p) => withP(p, () => ({ coins: CFG.startCoins + P('coins'), gems: CFG.startGems + P('gems'), cost: CFG.recruitBase, up: [0, 0], boostT: 0, boostCd: 0, boostDur: CFG.boostDur + P('boost'), luck: P('luck'), rl: 0 })));
  for (const k of ['coins', 'gems', 'cost', 'up', 'boostT', 'boostCd', 'boostDur', 'luck', 'rl'] as (keyof PlayerState)[]) Object.defineProperty(g, k, { get: () => g.pl[cp][k], set: v => { (g.pl[cp] as unknown as Record<string, unknown>)[k] = v; }, enumerable: true });
  g.setMe = p => { g.me = p; cp = p; curM = p; };
  g.zone = p => zoneCells(p == null ? cp : p);
  const inZone = (i: number) => modOf(i) === cp;
  const each = (f: () => void) => { for (let p = 0; p < NP; p++) withP(p, f); };
  /** the player a tile fights for: its field's player, or on the Dragon Perch the player who closed the Triple Bond */
  const own = (i: number) => i === perchTile() ? (g.cells[i] && g.cells[i]!.by) || 0 : modOf(i);
  const ulv = (u: Unit) => u.id === 'tridragon' ? g.triLv || 1 : metas[cp].lv[u.lvId || u.id] || 1;   // he has the average level of the three dragons he was made of
  g.ulv = (u, p) => withP(p == null ? cp : p, () => ulv(u));
  const hpFor = (w: number) => {
    if (!RS) return CFG.baseHp * Math.pow(CFG.growth, Math.min(w, 30) - 1) * Math.pow(CFG.growth2, Math.max(0, w - 30)) * L.hp * TH;
    // Red Sands: wave 1 is as strong as wave 15; after wave 40 health grows faster every wave
    const e = Math.min(w, 40) + RS_START;
    let h = CFG.baseHp * Math.pow(CFG.growth, Math.min(e, 30) - 1) * Math.pow(CFG.growth2, Math.max(0, e - 30));
    for (let k = 41; k <= w; k++) h *= rsGrowth(k);
    return h * L.hp * TH;
  };

  // Elephant Clock's Clockwork: the coins it adds per raider are counted on the Clock, so its tile can show them
  function creditClock(n: number) { const c = g.cells.find(c => c && UNITS[c.u].pas && UNITS[c.u].pas!.k === 'coin'); if (c) c.earned = (c.earned || 0) + n; }

  // shared context for the systems; cp/curM stay live through accessors
  const X = {
    g, rnd, li, L, NP, TEAM, TH, metas, opts, withP, owns, P, Pmax, pk, inZone, own, each, ulv, hpFor,
    get cp() { return cp; }, set cp(v: number) { cp = v; },
    sig: (id: string) => metas[cp].sig.has(id),   // signature item of this Mythic line for the current player
    tally: (key: string, n = 1, p?: number) => { const S: any = g.pl[p == null ? cp : p]; if (S) { const w = S.wk || (S.wk = {}); w[key] = (w[key] || 0) + n; } },   // Weekly Challenges
    get curM() { return curM; }, set curM(v: number) { curM = v; },
    // Battle log: damage really dealt (never more than the raider had left) and raiders defeated, per player and unit
    dealt: (id: string, dmg: number, kill: boolean, p?: number) => { const all: any[] = g.dlog || (g.dlog = []), k = p == null ? cp : p, m = all[k] || (all[k] = {}), r = m[id] || (m[id] = [0, 0]); r[0] += dmg; if (kill) r[1]++; },
    // Battle log: the fullest the road got in every wave, in % of its limit
    roadFill: () => { const a: number[] = g.roadPk || (g.roadPk = []), v = Math.round(100 * g.enemies.length / g.cap); if (g.wave > 0 && !(a[g.wave - 1] >= v)) a[g.wave - 1] = v; },
  } as GameCtx;
  // team: raiders enter at a different road row after every strategy break, so no field is always the front line
  X.busy = c => !!c && ((c.away || 0) > 0 || !!c.rf);   // lent to a teammate (away) or a lent copy (rf): no merging, selling or skills
  g.spawnRow = () => TEAM && !SQUARE ? g.nBrk % NP : -1;
  const corner = () => cornerD((g.cornerN = ((g.cornerN || 0) + 1) % NP));   // square: the corners take turns, so every player meets the same raiders
  X.spawnD = () => SQUARE ? corner() : TEAM ? rowStart(g.spawnRow()) : 0;
  // a siege raider in team play: every gate, most at the middle one (SWARM.gates: weights per field, top to bottom)
  const siegeD = () => { if (SQUARE) return corner(); if (!TEAM) return 0; const w = SWARM.gates[NP - 1] || [1], tot = w.reduce((a, b) => a + b, 0); let k = (g.swN = (g.swN || 0) + 1) % tot, f = 0; while (k >= w[f]) { k -= w[f]; f++; } return rowStart(f); };
  Object.assign(X, createTargeting(X), createStats(X), createSummoning(X), createMerging(X), createUpgrades(X), createCombat(X), createWaves(X));
  g.surge = X.surge; g.bloomFx = X.bloomFx;   // a guest plays these when the host says so (net/team.js)

  // Qal'a Cannon (team): every defeated raider fills a shared bar. When it is full anyone can fire it: the battle freezes,
  // every player stops a moving marker on a target, and each player's shot hits every raider on the road.
  // The closer to the centre, the harder it hits; the shots add up
  // (from four players on each shot is smaller, so a full team still does not wipe the road with one volley).
  g.cannonNeed = CANNON_NEED;
  g.canCannon = p => TEAM && !g.over && !g.cannon && g.breakT <= 0 && g.cbar >= CANNON_NEED && p != null && p >= 0 && p < NP;
  g.fireCannon = p => { if (!g.canCannon(p)) return -1; g.cbar = 0; g.cannon = { t: CANNON_TIME, taps: metas.map(() => null), by: p }; g.events.push('cannon:' + p); return 1; };
  g.cannonTap = (p, acc) => { const C = g.cannon; if (!C || !(p >= 0 && p < NP) || C.taps[p] != null || !Number.isFinite(acc)) return -1; C.taps[p] = Math.max(0, Math.min(1, acc)); g.events.push('ctap:' + p); return 1; };
  g.cannonPower = acc => acc == null ? 0 : acc >= 0.95 ? 1 : acc * acc;
  function resolveCannon() {
    const C = g.cannon!; g.cannon = null;
    const pw = C.taps.map(g.cannonPower), tot = pw.reduce((a: number, b: number) => a + b, 0);
    for (const e of g.enemies) if (e.hp > 0) e.hp -= e.max * CANNON_HIT * tot * Math.min(1, 3 / NP) * (e.boss ? CANNON_BOSS : 1);
    g.flash = Math.max(g.flash, 0.6); g.shake = Math.max(g.shake, 0.8);
    for (const e of g.enemies) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'burst', x, y, r: 30, c: '#ffcf6a', u: 'cannon', t: 0.6, d: 0.6 }); if (g.fx.length > 150) break; }
    g.events.push('cannonfire:' + C.taps.map((a: number | null) => a == null ? -1 : Math.round(a * 100)).join(','));
  }
  g.update = dt => {
    if (g.over) return;
    if (g.cannon) {   // everything waits while the team aims
      if (!g.mirror) { g.cannon.t -= dt; if (g.cannon.t <= 0 || g.cannon.taps.every((a: number | null) => a != null)) resolveCannon(); }
      for (const f of g.fx) f.t! -= dt; g.fx = g.fx.filter(f => f.t! > 0);
      return;
    }
    if (g.lock) {   // Orbital Lockdown: nothing moves, shoots, burns or counts down, except the beam itself (one step is real time here, see app.js loop)
      const L = g.lock; L.t -= dt; if (!g.mirror && !L.hit && LOCK.t - L.t >= LOCK.hit) X.lockHit(L);
      if (L.t <= 0) g.lock = null; return;
    }
    g.t += dt;
    if (g.breakT > 0) { g.breakT -= dt; if (g.mirror) g.breakT = Math.max(0.01, g.breakT); else if (g.breakT <= 0 || (g.ready.length && g.ready.every(Boolean))) { g.breakT = 0; X.startWave(); } for (const f of g.fx) f.t! -= dt; g.fx = g.fx.filter(f => f.t! > 0); return; }
    for (const S of g.pl) { if (S.boostT > 0) S.boostT -= dt; if (S.boostCd > 0) S.boostCd -= dt; }
    if (g.shake > 0) g.shake -= dt; if (g.flash > 0) g.flash -= dt; if (g.tstopT > 0) g.tstopT -= dt; if (g.formT! > 0) g.formT! -= dt;
    for (const b of g.buffs) b.t -= dt; g.buffs = g.buffs.filter(b => b.t > 0);
    X.refreshAuras();
    if (g.mirror) { X.mirrorStep(dt); return; }
    if (g.wave === 0) X.startWave();
    const boss = g.enemies.find(e => e.boss);
    if (isBoss(L, g.wave)) {
      if (boss) {
        g.bossT -= dt;
        if (g.bossT <= 0) { g.over = true; if (L.raid) { g.won = true; g.reason = 'The Raid Boss withdrew'; } else g.reason = 'The boss was not defeated in time'; return; }   // a raid battle ends when its time is up
      } else {
        if (g.wave >= L.waves) { g.over = true; g.won = true; return; }
        g.waveT += dt;
        if (g.waveT > 3) X.nextWave();
      }
    } else {
      g.waveT += dt;
      if (g.spawnLeft > 0) {
        g.spawnT -= dt;
        const sw = isSwarm(L, g.wave);   // a swarm wave: many weaker raiders close together, nothing special among them
        while (g.spawnLeft > 0 && g.spawnT <= 0) {
          const hp = hpFor(g.wave) * (sw ? SWARM.hp : 1) * (RS || sw ? 1 : lateHp(g.wave));   // normal raiders: tougher from wave 30 (LATE); not in a swarm, its size is the danger
          const rock = !sw && g.wave >= 4 && rnd() < (isStoneWave(g.wave) ? STONE.wave : STONE.p[li]);
          const e: Enemy = { id: g.eidN = (g.eidN || 0) + 1, d: sw ? siegeD() : X.spawnD(), hp, max: hp, boss: false, spd: (52 + Math.min(g.wave, 30) * 0.6) * L.spd * (rock ? STONE.spd : 1), slowT: 0, slowF: 1, stunT: 0, kind: rock ? STONE.kind : Math.floor((g.wave - 1) / 10) % 4, v: rnd() < 0.5 ? 0 : 1, hitT: 0 };
          e.cls = rock ? 'r' : FOE_CLASS[li][e.kind][e.v];
          if (sw) e.sw = 1;
          if (!rock && !sw && g.wave >= SPLIT.from && rnd() < SPLIT.p[li] * (RS ? rsMods(g.wave).splitX : 1)) { e.split = 1; if (!g.splitSeen) { g.splitSeen = 1; g.events.push('split'); } }
          if (!rock && !sw && li >= SHIELD.minMap && g.wave >= SHIELD.from && rnd() < SHIELD.p) { e.sh = rnd() < 0.5 ? 'p' : 's'; e.shN = e.shM = SHIELD.hits(g.wave); if (!g.shieldSeen) { g.shieldSeen = 1; g.events.push('shield'); } }
          g.enemies.push(e);
          g.spawnLeft--; g.spawnT += sw ? swarmGap() : CFG.spawnGap;
        }
      }
      if (g.waveT >= (isSwarm(L, g.wave) ? SWARM.wave : CFG.waveTime)) X.nextWave();   // siege waves follow each other faster
    }
    X.moveEnemies(dt);
    X.bossTick(dt);
    X.runCasts(dt);
    if (L.doom || (RS && rsMods(g.wave).doom)) X.doomTick(dt);
    g.cells.forEach((c, i) => {
      if (!c) return;
      if (c.rf) { c.rf.t -= dt; if (c.rf.t <= 0) { const [rx, ry] = cellCenter(i); g.fx.push({ k: 'pop', x: rx, y: ry, t: 0.35, d: 0.35 }); g.events.push('rfback:' + c.rf.p); g.cells[i] = null; return; } }
      if (c.away! > 0) { c.away! -= dt; return; }
      if (c.rushT > 0) { c.rushT -= dt; if (c.actCd! > 0) c.actCd! -= dt; return; }   // Feast Master: out on the road (Royal Kitchen Rush)
      if (c.ultT > 0) c.ultT -= dt;
      if (c.actCd! > 0) c.actCd! -= dt;
      const ud = UNITS[c.u].drip;   // Caravan Trader: drops coins every few seconds while raiders come (not during a strategy break)
      if (ud && !(g.breakT > 0)) { c.dripT = (c.dripT || 0) + dt; if (c.dripT >= ud[0]) { c.dripT -= ud[0]; const pay = ud[1] + (metas[modOf(i)].sig.has('caravan') ? 10 : 0); withP(modOf(i), () => { g.coins += pay; }); const [dx, dy] = cellCenter(i); g.fx.push({ k: 'ulttxt', n: '+' + pay + ' coins', u: 'caravan', x: dx, y: dy - 30, t: 1.2, d: 1.2, c: '#f2c14e' }); g.events.push('coin'); } }
      const uq = UNITS[c.u].quick;
      if (uq) { c.qs = (c.qs == null ? uq.every : c.qs) - dt; if (c.qs <= 0) { c.qs += uq.every; c.qsT = uq.dur; const [qx, qy] = cellCenter(i); g.fx.push({ k: 'sptxt', n: uq.n, u: UNITS[c.u].id, x: qx, y: qy - 30, t: 1, d: 1, c: '#7cff9b' }); } if (c.qsT > 0) c.qsT -= dt; }
      if (c.atkT > 0) c.atkT -= dt;
      if (c.hasteT > 0) c.hasteT -= dt;
      if (c.shpT! > 0) c.shpT! -= dt;
      if (c.fzT > 0) { c.fzT -= dt; if (c.fzT <= 0) c.fz = 0; }   // Ink Frenzy calms down
      if (c.sp > 0) c.sp -= dt;
      if (c.actPoseT! > 0) c.actPoseT! -= dt;   // tap-skill pose (picture only)
      c.cd -= dt;
      const u = UNITS[c.u], op = cp, om = curM; cp = curM = c.rf ? c.rf.p : own(i);
      g.src = c;
      while (c.cd <= 0) {
        if (!X.fire(c, i)) { c.cd = 0; break; }
        c.cd += 1 / g.cellRate(c, u);
      }
      g.src = null; cp = op; curM = om;
    });
    const alive: Enemy[] = [];
    for (const e of g.enemies) {
      if (e.hp > 0) { alive.push(e); continue; }
      g.kills++; X.flameDeath(e); X.feed(e);
      if (TEAM && !e.mini) g.cbar = Math.min(CANNON_NEED, g.cbar + (e.boss ? 10 : 1));
      if (e.split && !e.mini) for (const dd of [-5, 5]) alive.push({ id: g.eidN = (g.eidN || 0) + 1, d: Math.max(0, e.d + dd), hp: e.max * SPLIT.hp, max: e.max * SPLIT.hp, boss: false, spd: e.spd * SPLIT.spd, slowT: 0, slowF: 1, stunT: 0, kind: e.kind, v: e.v, cls: e.cls, hitT: 0.15, mini: 1 });
      if (e.boss) { each(() => { g.gems += 3 + g.li; g.coins += 40 + g.wave * 2; X.tally('boss'); }); g.events.push('bossdown'); if (e.kind === STONE.kind) g.events.push('stoneboss'); }
      else if (!e.mini) { each(() => { g.coins += CFG.killCoins + P('bounty') + g.aura.coin; }); if (g.aura.coin) creditClock(g.aura.coin * NP); }   // the two halves of a splitter pay nothing extra
      const [x, y] = pathPos(e.d);
      g.fx.push({ k: 'pop', x, y, t: 0.35, d: 0.35, boss: e.boss, kind: e.kind, cls: e.cls });
    }
    g.enemies = alive;
    X.roadFill();
    if (g.enemies.length >= g.cap) { g.over = true; g.reason = 'Too many enemies on the road'; }
    for (const f of g.fx) f.t! -= dt;
    g.fx = g.fx.filter(f => f.t! > 0);
  };
  return g;
}

export { makeGame };
