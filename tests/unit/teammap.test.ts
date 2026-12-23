import { afterEach, describe, expect, it } from 'vitest';
import { makeGame, UIDX, UNITS, setLayout, cellCenter, cellAt, pathPos, LOOP, rowStart, fieldPassAt, modOf, NCELLS, H, W, LEVELS, SQUARE, siegeGate, TEAM_MERGES, MAX_TEAM, QB, cornerD, prog, fieldAt, roadSpans, perchTile, TRI_HEADS } from '../../src/core/game';
import { MAX_SEATS } from '../../src/net/team-start';
import { decodeTeamMeta, packTeamMeta } from '../../src/net/team-sync';
const cell = (id: string, n = 1) => ({ u: UIDX(id), n, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
const team = (np: number, seed = 1) => { setLayout(np); let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return makeGame(0, rnd, {}, { metas: Array.from({ length: np }, (_, p) => ({ name: 'P' + p, lv: {}, pk: {} })) } as any) as any; };
afterEach(() => setLayout(1));

describe('stacked team map', () => {
  it('every player has a full 6x3 field, stacked top to bottom', () => {
    setLayout(5);
    expect(NCELLS()).toBe(90); expect(H).toBe(308 + 4 * 256);
    for (let p = 0; p < 5; p++) expect(Array.from({ length: 90 }, (_, i) => i).filter(i => modOf(i) === p).length).toBe(18);
    for (let i = 0; i < 90; i++) { const [x, y] = cellCenter(i); expect(cellAt(x, y)).toBe(i); }
    expect(cellCenter(18)[1] - cellCenter(0)[1]).toBe(256);
  });

  describe('player-specific roster synchronization', () => {
    it('uses the synchronized guest roster for Recruit, Merge and Roulette without changing the host', () => {
      setLayout(2);
      const unitIds = UNITS.map(u => u.id);
      const guestPacked = packTeamMeta(
        { own: ['fox', 'xbow'], lv: { fox: 2 }, pk: {}, upd: 4 },
        [], unitIds, []
      );
      const guestMeta = decodeTeamMeta(guestPacked, 'guest', unitIds, [])!;
      const g = makeGame(0, () => 0, undefined, { metas: [
        { name: 'host', own: ['fox'], lv: {}, pk: {} },
        guestMeta
      ] } as any) as any;
      g.setMe(1);
      g.pl[0].coins = 100; g.pl[0].gems = 7;
      g.pl[1].coins = 100; g.pl[1].gems = 7;
      g.cells[0] = cell('fox');
      g.cells[18] = cell('fox', 2);
      const hostCell = { ...g.cells[0] };
      const hostResources = { coins: g.pl[0].coins, gems: g.pl[0].gems };

      expect(g.canRecruit()).toBe(true);
      expect(modOf(g.recruit())).toBe(1);
      expect(g.cells[18].n).toBe(3);

      expect(g.canMerge(18)).toBe(true);
      expect(g.merge(18)).toBe(18);
      expect(UNITS[g.cells[18].u].id).toBe('xbow');
      expect(g.cells[18].n).toBe(1);

      expect(g.canRoulette(0)).toBe(true);
      expect(g.roulette(0)).toBe(18);
      expect(g.cells[18].n).toBe(2);
      expect(g.pl[1].coins).toBeLessThan(100);
      expect(g.pl[1].gems).toBeLessThan(7);
      expect(g.cells[0]).toEqual(hostCell);
      expect(g.pl[0]).toEqual(expect.objectContaining(hostResources));
      expect(g.ulv(UNITS[UIDX('fox')], 1)).toBe(2);
      expect(g.ulv(UNITS[UIDX('fox')], 0)).toBe(1);
    });
  });
  it('one road snakes through all fields: rows joined at alternating sides, back to the top after the last row', () => {
    setLayout(5);
    expect(pathPos(0)).toEqual([26, 26]);
    expect(pathPos(rowStart(1))).toEqual([486, 282]);   // row 1 starts on the right
    expect(pathPos(rowStart(2))).toEqual([26, 538]);    // row 2 starts on the left
    expect(pathPos(LOOP - 1)[1]).toBe(26 + 5 * 256);             // the last row, under the bottom field
    expect(pathPos(LOOP)).toEqual([26, 26]);            // through the Qal'a gate and back in at the top
    for (let d = 0; d < LOOP; d += 3) { const [x1, y1] = pathPos(d), [x2, y2] = pathPos(d + 3); if (Math.floor((d + 3) / LOOP) === 0) expect(Math.hypot(x2 - x1, y2 - y1)).toBeLessThan(3.01); }
  });
  it.each([5, 6])('%i players: a field each, one unbroken road past all of them, every gate used', np => {
    const g = team(np); expect(NCELLS()).toBe(18 * np); expect(H).toBe(308 + (np - 1) * 256);
    for (let i = 0; i < 18 * np; i++) { const [x, y] = cellCenter(i); expect(cellAt(x, y)).toBe(i); }
    for (let d = 0; d + 3 < LOOP; d += 3) { const [x1, y1] = pathPos(d), [x2, y2] = pathPos(d + 3); expect(Math.hypot(x2 - x1, y2 - y1)).toBeLessThan(3.01); }
    expect(new Set(Array.from({ length: np }, (_, k) => { g.nBrk = k; return g.spawnRow(); })).size).toBe(np);
    expect(MAX_TEAM).toBe(MAX_SEATS);
    g.nBrk = 0; for (let k = 0; k < 400; k++) g.update(0.05); expect(Number.isFinite(g.enemies[0].hp)).toBe(true);
  });
  describe('4 players: the square', () => {
    it('two fields side by side, two rows, every tile found where it is drawn', () => {
      setLayout(4); expect(NCELLS()).toBe(72); expect([W, H]).toEqual([972, 564]);
      for (let i = 0; i < 72; i++) { const [x, y] = cellCenter(i); expect(cellAt(x, y)).toBe(i); }
      const [x0, y0] = cellCenter(0), [x1, y1] = cellCenter(18), [x2, y2] = cellCenter(36), [x3, y3] = cellCenter(54);
      expect(y1).toBe(y0); expect(x1 - x0).toBe(460); expect(x2).toBe(x0); expect(y2 - y0).toBe(256); expect([x3, y3]).toEqual([x1, y2]);
    });
    it('every corner sends its raiders around its own field, starting on the outside and using the middle cross', () => {
      setLayout(4);
      for (let q = 0; q < 4; q++) {
        const o = cornerD(q), [ox, oy] = fieldAt(q), cx = 58 + ox + 198, cy = 58 + oy + 96;
        expect(pathPos(o)).toEqual([q % 2 ? W - 26 : 26, q >= 2 ? H - 26 : 26]);                 // its own outer corner
        let near = 0;
        for (let d = o; d < o + LOOP; d += 3) { const [x, y] = pathPos(d), [x2, y2] = pathPos(d + 3); expect(Math.hypot(x2 - x, y2 - y)).toBeLessThan(3.01);
          expect(Math.abs(x - cx) <= 230.01 && Math.abs(y - cy) <= 128.01).toBe(true);               // it never leaves the road around its own field
          if (Math.abs(x - 486) < 1 || Math.abs(y - 282) < 1) near++; }
        expect(near).toBeGreaterThan(200);                                                              // and half of it is the shared middle
        expect(pathPos(o + LOOP)).toEqual(pathPos(o));                                                  // a loop, round and round
      }
      expect(roadSpans()).toHaveLength(4);
    });
    it('the corners take turns, so all four players meet raiders; a full lap counts for that field', () => {
      const g = team(4); for (let k = 0; k < 200; k++) g.update(0.05);
      const qs = new Set(g.enemies.map((e: any) => Math.floor(e.d / QB))); expect(qs).toEqual(new Set([0, 1, 2, 3]));
      expect(g.spawnRow()).toBe(-1);
      const e = g.enemies.find((x: any) => Math.floor(x.d / QB) === 2); e.d = cornerD(2) + LOOP - 1; e.hp = e.max = 1e12; g.update(0.05);
      expect(g.leaks[2]).toBe(1); expect(g.leaks[0] + g.leaks[1] + g.leaks[3]).toBe(0);
      expect(prog(cornerD(3) + 10)).toBe(prog(cornerD(0) + 10));                                        // furthest along compares like for like
    });
  });
  describe('3 players: the triangle (own gates, like the square)', () => {
    it('two fields on top, the third centred below; every tile found where it is drawn', () => {
      setLayout(3); expect(NCELLS()).toBe(54); expect([W, H]).toEqual([972, 564]);
      for (let i = 0; i < 54; i++) { const [x, y] = cellCenter(i); expect(cellAt(x, y)).toBe(i); }
      expect([fieldAt(0), fieldAt(1), fieldAt(2)]).toEqual([[0, 0], [460, 0], [230, 256]]);
    });
    it('every player has a gate in the own outer corner and a loop around the own field; roads are shared', () => {
      setLayout(3); const seen: Set<string>[] = [];
      for (let q = 0; q < 3; q++) {
        const o = cornerD(q), [ox, oy] = fieldAt(q), cx = 58 + ox + 198, cy = 58 + oy + 96, S = new Set<string>();
        for (let d = o; d < o + LOOP; d += 2) { const [x, y] = pathPos(d), [x2, y2] = pathPos(d + 2); expect(Math.hypot(x2 - x, y2 - y)).toBeLessThan(2.01); expect(Math.abs(x - cx) <= 230.01 && Math.abs(y - cy) <= 128.01).toBe(true); S.add(Math.round(x / 6) + ',' + Math.round(y / 6)); }
        expect(pathPos(o + LOOP)).toEqual(pathPos(o)); seen.push(S);
      }
      expect([0, 1, 2].map(q => pathPos(cornerD(q)))).toEqual([[26, 26], [946, 26], [256, 538]]);
      const both = (a: number, b: number) => [...seen[a]].filter(k => seen[b].has(k)).length;
      expect(both(0, 1)).toBeGreaterThan(20); expect(both(0, 2)).toBeGreaterThan(20); expect(both(1, 2)).toBeGreaterThan(20);   // each field shares road with both others
    });
    it('the Monthly Raid keeps the one shared road: its single boss passes every field', () => {
      setLayout(3, true); expect([W, H]).toEqual([512, 820]);
      const met = new Set<number>(); for (let d = 0; d < LOOP; d += 4) { const [x, y] = pathPos(d); for (let p = 0; p < 3; p++) if (Math.abs(x - 256) < 200 && Math.abs(y - (154 + p * 256)) <= 129) met.add(p); } expect(met.size).toBe(3);
      setLayout(3); expect([W, H]).toEqual([972, 564]);
    });
    it('the gates take turns', () => {
      const g = team(3); for (let k = 0; k < 200; k++) g.update(0.05);
      const n = [0, 0, 0]; g.enemies.forEach((e: any) => n[Math.floor(e.d / QB)]++); expect(Math.min(...n)).toBeGreaterThan(0); expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1);
    });
  });
  it('a perfect volley is equally strong at every team size', () => {
    const left = (np: number) => { const g = team(np); g.update(0.001); g.cbar = 999; g.fireCannon(0); g.enemies = [{ id: 9, d: 100, hp: 1000, max: 1000, spd: 60, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }]; for (let p = 0; p < np; p++) g.cannonTap(p, 1); g.update(0.01); return g.enemies[0].hp; };
    for (const np of [2, 4, 5, 6]) expect(left(np)).toBeCloseTo(left(3), 3);
  });
  it('solo layout is unchanged', () => {
    setLayout(1); expect(pathPos(0)).toEqual([26, 26]); expect(NCELLS()).toBe(18); expect(cellCenter(17)).toEqual([58 + 5 * 66 + 33, 58 + 2 * 64 + 32]);
  });
  it('raiders come in at a different row after every strategy break', () => {
    const g = team(5); expect(g.spawnRow()).toBe(0); g.nBrk = 1; expect(g.spawnRow()).toBe(1); g.nBrk = 5; expect(g.spawnRow()).toBe(0);
  });
  it('counts raiders that get completely past a field', () => {
    const g = team(2); g.update(0.001);
    g.enemies = [{ id: 1, d: fieldPassAt(0) - 1, hp: 1e9, max: 1e9, spd: 60, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }];
    g.spawnLeft = 0; for (let k = 0; k < 10; k++) g.update(0.05);
    expect(g.leaks).toEqual([1, 0]);
  });
});

describe('siege waves in team play', () => {
  it.each([2, 3, 4, 5])('%i players: a siege wave attacks one gate, the next wave the next player', np => {
    const g = team(np), L = LEVELS[1], w0 = L.waves - 13, seen: number[] = [];   // the first siege: three waves before the second-to-last boss
    expect(siegeGate(L, w0 - 1, np)).toBe(-1);
    for (const w of [w0, w0 + 1, w0 + 2, L.waves - 3, L.waves - 2, L.waves - 1]) { const q = siegeGate(L, w, np); expect(q).toBeGreaterThanOrEqual(0); expect(q).toBeLessThan(np); seen.push(q); }
    expect(new Set(seen).size).toBe(Math.min(np, 6));                           // over a battle everybody gets a turn
    const h = makeGame(1, () => 0.3, {}, { metas: Array.from({ length: np }, () => ({})) }) as any; h.wave = w0 - 1; h.enemies = []; h.update(0.001); h.breakT = 0; h.waveT = 999; h.spawnLeft = 0; h.update(0.01);
    expect(h.wave).toBe(w0); for (let k = 0; k < 30; k++) h.update(0.05);
    const first = SQUARE ? cornerD(seen[0]) : rowStart(seen[0]); expect(h.enemies.length).toBeGreaterThan(3);
    for (const e of h.enemies) { expect(e.d).toBeGreaterThanOrEqual(first); expect(e.d).toBeLessThan(first + 400); }
    expect(h.events).toContain('siege:' + seen[0]);
  });
  it('the longer team road holds more raiders; the Monthly Raid keeps its own numbers', () => {
    expect(team(3).cap).toBeGreaterThan(LEVELS[0].cap); setLayout(1); expect((makeGame(0, () => 0.3) as any).cap).toBe(LEVELS[0].cap);
    setLayout(3, true); const r = makeGame(0, () => 0.3, {}, { metas: [{}, {}, {}], raid: { trait: 'jug' } } as any) as any; expect(r.cap).toBe(r.L.cap);
    r.update(0.001); r.cells[0] = cell('lion'); const j = r.send(0, 1); expect(r.cells[0].away).toBe(20); expect(r.rfLeft(0)).toBe(1);   // the raid boss is shared by all groups: help stays as it was
    const u = UNITS[r.cells[j].u]; expect(r.cellMult(r.cells[j], u)).toBeCloseTo(r.cellMult({ ...r.cells[j], rf: null }, u), 6);
    r.enemies = [{ id: 9, d: 100, hp: 1000, max: 1000, spd: 60, boss: true, raid: 1, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }]; r.cbar = 999; r.fireCannon(0); for (let p = 0; p < 3; p++) r.cannonTap(p, 1); r.update(0.01); expect(r.enemies[0].hp).toBeCloseTo(1000 - 1000 * 0.22 * 0.25 * 3, 3); setLayout(1);
  });
});

describe('reinforcements', () => {
  it('lends a tile to a teammate for 30 seconds, three times per 20 waves, and it hits three times as hard there', () => {
    const g = team(2); g.update(0.001);
    g.cells[0] = cell('fox', 3); g.cells[1] = cell('lion'); g.cells[2] = cell('tiger'); g.cells[3] = cell('tiger');
    expect(g.canSend(0, 1)).toBe(true); expect(g.canSend(0, 0)).toBe(false);
    const j = g.send(0, 1); expect(modOf(j)).toBe(1);
    expect(g.cells[j].rf.p).toBe(0); expect(g.cells[j].n).toBe(3); expect(g.cells[0].away).toBe(30);
    const u = UNITS[g.cells[j].u]; expect(g.cellMult(g.cells[j], u) / g.cellMult({ ...g.cells[j], rf: null }, u)).toBeCloseTo(3, 6);
    expect(g.canMerge(0)).toBe(false); expect(g.canSend(0, 1)).toBe(false);   // away: no merging, no second trip
    g.sell(j); expect(g.cells[j]).toBeTruthy();                                 // the teammate can't sell it
    g.send(1, 1); expect(g.rfLeft(0)).toBe(1); g.send(2, 1); expect(g.rfLeft(0)).toBe(0); expect(g.canSend(3, 1)).toBe(false);
    for (let k = 0; k < 320; k++) g.update(0.1);
    expect(g.cells[j]).toBeNull(); expect(g.cells[0].away).toBeLessThanOrEqual(0);
    g.nBrk = 1; expect(g.rfLeft(0)).toBe(3);
  });
  it('a full field can be helped too: its weakest defender (never a Mythic) steps aside and comes back', () => {
    const g = team(2); g.update(0.001); g.cells[0] = cell('lion');
    for (let i = 18; i < 36; i++) g.cells[i] = cell('sundragon');
    expect(g.canSend(0, 1)).toBe(false);                                        // only Mythics: nobody steps aside
    g.cells[20] = cell('lion'); g.cells[25] = cell('fox', 2); const n = g.unitCount(1);
    const j = g.send(0, 1); expect(j).toBe(25); expect(g.cells[25].u).toBe(UIDX('lion')); expect(g.unitCount(1)).toBe(n + 1);   // the fox makes room, and still counts
    for (let k = 0; k < 320; k++) g.update(0.1);
    expect(g.cells[25].u).toBe(UIDX('fox')); expect(g.cells[25].n).toBe(2); expect(g.unitCount(1)).toBe(n);
  });
});

describe("Qal'a Cannon", () => {
  it('fills from defeated raiders, freezes the battle, and each shot adds damage by timing', () => {
    const g = team(3); g.update(0.001);
    expect(g.canCannon(0)).toBe(false);
    g.cbar = g.cannonNeed; expect(g.fireCannon(1)).toBe(1); expect(g.cbar).toBe(0);
    g.enemies = [{ id: 9, d: 100, hp: 1000, max: 1000, spd: 60, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }];
    const t0 = g.t; g.update(0.5); expect(g.t).toBe(t0); expect(g.enemies[0].d).toBe(100);   // frozen
    g.cannonTap(0, 1); g.cannonTap(1, 0.5); expect(g.cannonTap(1, 1)).toBe(-1);            // one shot each
    g.update(0.1); expect(g.cannon).not.toBeNull();
    g.cannonTap(2, 0.2); g.update(0.01);
    expect(g.cannon).toBeNull();
    const pw = 1 + 0.25 + 0.04; expect(g.enemies[0].hp).toBeCloseTo(1000 - 1000 * 0.22 * pw, 3);
  });
  it('a full volley (nobody misses) hits a boss three times as hard as the same shots with one miss would add up to', () => {
    const left = (taps: number[]) => { const g = team(3); g.update(0.001); g.cbar = 999; g.fireCannon(0); g.enemies = [{ id: 9, d: 100, hp: 1000, max: 1000, spd: 60, boss: true, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }]; taps.forEach((a, p) => g.cannonTap(p, a)); g.update(0.01); return 1000 - g.enemies[0].hp; };
    expect(left([1, 1, 1])).toBeCloseTo(1000 * 0.22 * 0.25 * 3 * 3, 3); expect(left([1, 1, 0])).toBeCloseTo(1000 * 0.22 * 0.25 * 2, 3);
    expect(left([1, 0.8, 0.5])).toBeGreaterThan(left([1, 1, 0.4]) * 2);
  });
  it('fires with whatever taps came in when time runs out', () => {
    const g = team(2); g.update(0.001); g.cbar = 999; g.fireCannon(0); g.cannonTap(0, 0.96);
    for (let k = 0; k < 100; k++) g.update(0.1);
    expect(g.cannon).toBeNull();
  });
});

describe('Storm Dragon and the Triple Bond', () => {
  it('Storm Dragon is a normal Mythic with its own recipe', async () => {
    const { RECIPES } = await import('../../src/core/game');
    expect(RECIPES.find(r => r.m === 'stormdrg')!.need).toEqual(['musket', 'lion', 'dragon']);
    expect(RECIPES.some(r => r.m === 'tridragon')).toBe(false);
  });
  it('three players, one dragon each, all bond: they fuse into the Tri-Crown Dragon', () => {
    const g = team(3); g.update(0.001);
    g.cells[2] = cell('sundragon'); g.cells[18 + 4] = cell('jewel'); g.cells[36 + 7] = cell('stormdrg');
    expect(g.triCells()).toEqual([2, 22, 43]);
    expect(g.canBond(2)).toBe(true);
    g.bond(2); g.bond(22); expect(g.cells[2].u).toBe(UIDX('sundragon')); expect(g.canBond(2)).toBe(false);
    const perch = perchTile();
    expect(perch).toBe(54); expect(g.cells.length).toBe(55); expect(g.bond(43)).toBe(perch);
    expect([2, 22, 43].map(k => g.cells[k])).toEqual([null, null, null]); expect(UNITS[g.cells[perch].u].id).toBe('tridragon');
    expect(cellAt(...(cellCenter(perch) as [number, number]))).toBe(perch); expect(cellCenter(perch)).toEqual([486, 282]);
    for (let k = 0; k < 20; k++) g.update(0.05);
  });
  it('no bond with two of the same dragon, with only two players, or with a dragon lent away', () => {
    const g = team(3); g.update(0.001);
    g.cells[2] = cell('sundragon'); g.cells[22] = cell('sundragon'); g.cells[43] = cell('stormdrg');
    expect(g.triCells()).toBeNull(); expect(g.canBond(2)).toBe(false);
    const g2 = team(2); g2.update(0.001); g2.cells[2] = cell('sundragon'); g2.cells[22] = cell('jewel'); expect(g2.canBond(2)).toBe(false);
  });
  it('he takes the average Armory level of the three dragons, and grows with it', () => {
    setLayout(3); const lv = [{ sundragon: 10 }, { jewel: 6 }, { stormdrg: 5 }];
    const g: any = makeGame(0, () => 0.5, {}, { metas: lv.map((l, p) => ({ name: 'P' + p, lv: l, pk: {} })) } as any); g.update(0.001);
    g.cells[2] = cell('sundragon'); g.cells[22] = cell('jewel'); g.cells[43] = cell('stormdrg');
    g.bond(2); g.bond(22); const at = g.bond(43); expect(g.triLv).toBe(7); expect(g.ulv(UNITS[UIDX('tridragon')])).toBe(7);
    const strong = g.cellInfo(at).dmg; g.triLv = 1; expect(strong / g.cellInfo(at).dmg).toBeCloseTo(1.19 ** 6, 5);
  });
  it('a Limit Break dragon is never fused away, and of two Crystal Dragons the least fed one is used', () => {
    const g = team(3); g.update(0.001);
    g.cells[2] = cell('sundragon'); g.cells[22] = cell('jewel_x'); g.cells[43] = cell('stormdrg');
    expect(g.triCells()).toBeNull(); expect(g.canBond(22)).toBe(false);
    g.cells[20] = { ...cell('jewel'), pw: 9 }; g.cells[23] = cell('jewel'); expect(g.triCells()).toEqual([2, 23, 43]);
  });
  it('one job per head: the crystal head slows and freezes a group, the storm head goes for the boss', () => {
    const g = team(3); g.update(0.001); const at = perchTile(); g.cells[at] = { ...cell('tridragon'), by: 1, hits: TRI_HEADS.ice.every - 1 };
    const [x, y] = cellCenter(at); let d = 0, bd = 1e9; for (let k = 0; k < LOOP; k += 2) { const [a, b] = pathPos(k), q = (a - x) ** 2 + (b - y) ** 2; if (q < bd) { bd = q; d = k; } }
    const foe = (id: number, dd: number, boss = false) => ({ id, d: d + dd, hp: 1e9, max: 1e9, spd: 0, boss, kind: 0, cls: 'f', v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0 });
    const foes = [foe(1, 0), foe(2, -10), foe(3, -20), foe(4, -120, true)]; g.enemies = foes; g.wave = 1; g.spawnLeft = 0; g.update(0.02);
    expect(foes.filter(e => !e.boss && e.slowT > 0).length).toBeGreaterThanOrEqual(2); expect(foes.some(e => !e.boss && e.stunT > 0.9)).toBe(true);
    expect(1e9 - foes[3].hp).toBeGreaterThan(UNITS[UIDX('tridragon')].dmg);   // the boss is far from the crowd: only the storm head reached for it
    expect(g.dlog[1].tridragon[0]).toBeGreaterThan(0);                          // counted for the player who closed the bond
  });
  it('the Tri-Crown Dragon never comes from a roulette or a rarity pick', () => {
    const g = team(3); g.update(0.001);
    for (let t = 0; t < 5; t++) expect(g.pickPool(5).map((i: number) => UNITS[i].id)).not.toContain('tridragon');
  });
  it('a future team merge only needs a row in TEAM_MERGES: its team size gets the tile, the bond and the average level', () => {
    setLayout(4); expect(perchTile()).toBe(-1);                                  // four players have no team merge yet
    TEAM_MERGES.push({ m: 'tridragon', n: 'Test Bond', tile: 'Test tile', need: ['roc', 'clock', 'storm', 'astro'] });
    try {
      setLayout(4); expect(perchTile()).toBe(72); expect(cellAt(...cellCenter(72) as [number, number])).toBe(72);
      const g = makeGame(0, () => 0.3, {}, { metas: [2, 4, 6, 8].map(l => ({ lv: { roc: l, clock: l, storm: l, astro: l } })) } as any) as any; g.update(0.001);
      const at = [3, 18 + 5, 36, 54 + 9]; ['clock', 'roc', 'astro', 'storm'].forEach((id, p) => { g.cells[at[p]] = cell(id); });   // any order: each player a different one
      expect(g.triCells()).toEqual(at); expect(g.mergeOf(3).n).toBe('Test Bond');
      for (const i of at.slice(0, 3)) expect(g.bond(i)).toBe(i); expect(g.bond(at[3])).toBe(72);
      expect(g.triLv).toBe(5); expect(at.map(i => g.cells[i])).toEqual([null, null, null, null]); expect(g.canBond(3)).toBe(false);
    } finally { TEAM_MERGES.pop(); setLayout(1); }
  });
});
