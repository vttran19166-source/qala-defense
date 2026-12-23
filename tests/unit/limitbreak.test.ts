import { describe, expect, it } from 'vitest';
import { makeGame, UIDX, UNITS, NCELLS, cellCenter, CW, CH, LB_UNIT, EXT } from '../../src/core/game';

const cell = (id: string, extra: Record<string, unknown> = {}) => ({ u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, ...extra });
const lv10 = { keeper: 10, ink1: 10, wanderer: 10, jewel: 10, chef: 10, blaze: 10, colossus: 10, sundragon: 10, stormdrg: 10, breaker: 10, falcon: 10, sat: 10, sunarch: 10 };
const raider = (d: number, hp: number, max = 1000, extra: Record<string, unknown> = {}) => ({ id: d, d, hp, max, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...extra });
const neighbours = (i: number) => { const [x, y] = cellCenter(i); const out: number[] = []; for (let j = 0; j < NCELLS(); j++) { const [a, b] = cellCenter(j); if ((Math.abs(a - x - CW) < 1 || Math.abs(x - a - CW) < 1) && Math.abs(b - y) < 1) out.push(j); if ((Math.abs(b - y - CH) < 1 || Math.abs(y - b - CH) < 1) && Math.abs(a - x) < 1) out.push(j); } return out; };

describe('Limit Break', () => {
  it('has a form for each of the thirteen Mythics, levelling with its base, with Prism Crystal Dragon on top', () => {
    expect(Object.keys(LB_UNIT).length).toBe(13);
    const jewelDps = UNITS[UIDX('jewel_x')].dmg * UNITS[UIDX('jewel_x')].rate;
    for (const [b, f] of Object.entries(LB_UNIT)) {
      const u = UNITS[UIDX(f)];
      expect(u.lbOf).toBe(b); expect(u.tier).toBe(5); expect(u.sp && u.pas && u.ult && u.act).toBeTruthy();
      if (f !== 'jewel_x') expect(u.dmg * u.rate).toBeLessThan(jewelDps);
    }
    expect(UNITS[UIDX('ink3_x')].lvId).toBe('ink1');
  });
  it('needs the unlock and the battle condition, then transforms for good', () => {
    const locked = makeGame(0, () => 0.5, { lv: lv10 });
    locked.cells[4] = cell('keeper', { sword: 3 });
    expect(locked.lbReady(4)).toBe(true); expect(locked.canLB(4)).toBe(false);
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['keeper', 'ink3', 'wanderer', 'jewel', 'chef'] });
    g.cells[4] = cell('keeper', { sword: 2 }); expect(g.canLB(4)).toBe(false);
    g.cells[4]!.sword = 3; expect(g.canLB(4)).toBe(true);
    expect(g.limitBreak(4)).toBe(4);
    expect(UNITS[g.cells[4]!.u].id).toBe('keeper_x'); expect(g.cells[4]!.lb).toBe(1);
    expect(g.canLB(4)).toBe(false);
    g.sell(4); expect(g.cells[4]).not.toBeNull();   // can't be sold
    // the other conditions
    g.cells[5] = cell('ink3', { absorbed: 1 }); expect(g.canLB(5)).toBe(false); g.cells[5]!.absorbed = 2; expect(g.canLB(5)).toBe(true);
    g.cells[6] = cell('wanderer', { tf: 1, tfk: 149 }); expect(g.canLB(6)).toBe(false); g.cells[6]!.tfk = 150; expect(g.canLB(6)).toBe(true);
    g.cells[7] = cell('jewel', { pw: 8 }); expect(g.canLB(7)).toBe(false); g.cells[7]!.pw = 9; expect(g.canLB(7)).toBe(true);
    g.limitBreak(7); expect(g.cells[7]!.pw).toBe(0);
    g.limitBreak(6); expect(g.cells[6]!.tf).toBe(0); expect(g.cells[6]!.st).toBe(0);
  });
  it('fills the Grand Chef pot with the four Beasts from neighbouring tiles', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['chef'] });
    const ci = 7, nb = neighbours(ci); expect(nb.length).toBeGreaterThanOrEqual(3);
    g.cells[ci] = cell('chef'); expect(g.canAct(ci)).toBe(false);
    const beasts = ['fox', 'camel', 'lion', 'tiger'];
    for (const b of beasts) { g.cells[nb[0]] = cell(b); expect(g.canAct(ci)).toBe(true); g.act(ci); expect(g.cells[nb[0]]).toBeNull(); }
    expect(g.cells[ci]!.pot).toEqual(beasts);
    g.cells[nb[0]] = cell('fox'); expect(g.canAct(ci)).toBe(false);   // each Beast only once
    expect(g.canLB(ci)).toBe(true); g.limitBreak(ci); expect(UNITS[g.cells[ci]!.u].id).toBe('chef_x');
  });
  it('lets Feast Master Serve the Team once per wave, then resets on the next wave', () => {
    const g = makeGame(0, () => 0.5);
    g.cells[0] = cell('chef_x', { lb: 1 }); g.gems = 10; g.wave = 1;
    expect(g.canAct(0)).toBe(true);
    g.act(0);
    expect(g.gems).toBe(8); expect(g.canAct(0)).toBe(false);
    g.wave = 2;
    expect(g.canAct(0)).toBe(true);
  });
  it('records Serve the Team before an extension handler can return early', () => {
    const previous = EXT.acts.serve;
    EXT.acts.serve = () => {};
    try {
      const g = makeGame(0, () => 0.5);
      g.cells[0] = cell('chef_x', { lb: 1 }); g.gems = 10; g.wave = 1;
      expect(g.act(0)).toBe(0);
      expect(g.cells[0]!.serveWave).toBe(1);
      expect(g.canAct(0)).toBe(false);
    } finally {
      if (previous) EXT.acts.serve = previous;
      else delete EXT.acts.serve;
    }
  });
  it('runs a battle with all five forms using their skills without errors', () => {
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const g = makeGame(0, rnd, { lv: lv10, lbu: [] });
    ['keeper_x', 'ink3_x', 'wanderer_x', 'jewel_x', 'chef_x'].forEach((id, k) => { g.cells[k] = cell(id, { lb: 1, mana: 90 }); });
    g.gems = 50;
    for (let t = 0; t < 60 * 40; t++) {
      g.update(1 / 40);
      if (t % 200 === 0) for (let k = 0; k < 5; k++) if (g.canAct(k)) g.act(k);
    }
    expect(g.wave).toBeGreaterThanOrEqual(3);
    expect(g.cells.slice(0, 5).filter(c => c && (c.actCd || 0) > 0).length).toBeGreaterThanOrEqual(3);   // tap skills went on cooldown
    expect(g.over).toBe(false);
    expect(g.cells.filter(c => c && UNITS[c.u].id === 'inkling').length).toBeGreaterThan(0);   // Ink Twins
  });
  it('tempers Flame Sword Master: fail grants +10% dmg stack, success unlocks Blue Flame Sword Master', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['blaze'] });   // 0.5 fails sword (15%) & twin (35%), succeeds master (65%) & lance (100%)
    const ci = 7, nb = neighbours(ci);
    g.cells[ci] = cell('blaze'); g.gems = 5;
    expect(g.canAct(ci)).toBe(false);
    const mult0 = g.cellMult(g.cells[ci]!, UNITS[g.cells[ci]!.u]);
    g.cells[nb[0]] = cell('sword');
    expect(g.canAct(ci)).toBe(true); g.act(ci);
    expect(g.gems).toBe(4); expect(g.cells[nb[0]]).toBeNull();
    expect(g.cells[ci]!.tmp).toBe(1); expect(g.canLB(ci)).toBe(false);
    expect(g.cellMult(g.cells[ci]!, UNITS[g.cells[ci]!.u])).toBeCloseTo(mult0 * 1.1, 5);
    g.cells[nb[0]] = cell('lance');
    g.act(ci);
    expect(g.gems).toBe(3); expect(g.cells[ci]!.tempered).toBe(1);
    expect(g.canLB(ci)).toBe(true); g.limitBreak(ci);
    expect(UNITS[g.cells[ci]!.u].id).toBe('blaze_x'); expect(g.cells[ci]!.tmp).toBe(0);
  });
  it('stokes Iron Colossus furnace to 10 Steam Pressure for Citadel Engine', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['colossus'] });
    const ci = 7, nb = neighbours(ci);
    g.cells[ci] = cell('colossus'); expect(g.canAct(ci)).toBe(false);
    g.cells[nb[0]] = cell('radio'); g.act(ci); expect(g.cells[ci]!.prs).toBe(1);       // tier 0: +1
    g.cells[nb[0]] = cell('lava'); g.act(ci); expect(g.cells[ci]!.prs).toBe(3);        // tier 2: +2
    g.cells[nb[0]] = cell('crystal'); g.act(ci); expect(g.cells[ci]!.prs).toBe(6);     // tier 3: +3
    expect(g.canLB(ci)).toBe(false);
    g.cells[nb[0]] = cell('pc'); g.act(ci); expect(g.cells[ci]!.prs).toBe(11);         // tier 4: +5 -> 11 >= 10
    expect(g.canLB(ci)).toBe(true); g.limitBreak(ci);
    expect(UNITS[g.cells[ci]!.u].id).toBe('colossus_x');
  });
  it('absorbs 2 Fire Dragons into Sun Dragon and 1 Storm Archer into Storm Dragon', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['sundragon', 'stormdrg'] });
    const ci = 7, nb = neighbours(ci);
    g.cells[ci] = cell('sundragon');
    g.cells[nb[0]] = cell('dragon'); g.act(ci); expect(g.cells[ci]!.drg).toBe(1); expect(g.canLB(ci)).toBe(false);
    g.cells[nb[0]] = cell('dragon'); g.act(ci); expect(g.cells[ci]!.drg).toBe(2); expect(g.canLB(ci)).toBe(true);
    g.limitBreak(ci); expect(UNITS[g.cells[ci]!.u].id).toBe('sundragon_x');
    const si = 9, snb = neighbours(si);
    g.cells[si] = cell('stormdrg'); expect(g.canAct(si)).toBe(false);
    g.cells[snb[0]] = cell('storm'); expect(g.canAct(si)).toBe(true); g.act(si);
    expect(g.cells[snb[0]]).toBeNull(); expect(g.canLB(si)).toBe(true);
    g.limitBreak(si); expect(UNITS[g.cells[si]!.u].id).toBe('stormdrg_x');
  });
  it('absorbs Golem, Lava Walker and Crystal Golem for Mountain Breaker -> Worldbreaker', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['breaker'] });
    const ci = 7, nb = neighbours(ci);
    g.cells[ci] = cell('breaker');
    for (const id of ['golem', 'lava', 'crystal']) {
      g.cells[nb[0]] = cell(id);
      expect(g.canLB(ci)).toBe(false);
      expect(g.canAct(ci, 2)).toBe(true);
      g.act(ci, 2);
      expect(g.cells[nb[0]]).toBeNull();
      g.cells[nb[0]] = cell(id); expect(g.canAct(ci, 2)).toBe(false); g.cells[nb[0]] = null;   // one of each: a second of the same kind is not taken
    }
    expect(g.cells[ci]!.ham).toEqual(['golem', 'lava', 'crystal']);
    expect(g.canLB(ci)).toBe(true); g.limitBreak(ci);
    expect(UNITS[g.cells[ci]!.u].id).toBe('breaker_x');
    // World Fracture: only with a boss in reach; shatters every shield and holds the boss
    g.enemies = [raider(100, 1000, 1000, { sh: 'p', shN: 5 })];
    expect(g.canAct(ci)).toBe(false);
    g.enemies.push(raider(100, 1000, 1000, { boss: true }));
    expect(g.canAct(ci)).toBe(true); g.act(ci);
    expect(g.enemies[0].sh).toBe(''); expect(g.enemies[1].trapT).toBeGreaterThan(9); expect(g.enemies[0].trapT).toBeUndefined();
  });
  it('grows Falconer flock with 5 gems x 5 -> Apex Hunter with 25% execute threshold', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['falcon'] });
    g.cells[4] = cell('falcon'); g.gems = 25; g.enemies = [raider(100, 1000)];
    // mode 1 triggers normal tap skill (Mark Prey) without spending gems; mode 2 triggers Expand the Flock
    expect(g.canAct(4, 1)).toBe(true); expect(g.canAct(4, 2)).toBe(true);
    g.act(4, 1);
    expect(g.gems).toBe(25); expect(g.enemies[0].markT).toBe(8); expect(g.canAct(4, 1)).toBe(false);
    for (let k = 1; k <= 5; k++) {
      expect(g.canAct(4, 2)).toBe(true); g.act(4, 2);
      expect(g.cells[4]!.flk).toBe(k);
    }
    expect(g.canAct(4, 2)).toBe(false);
    expect(g.gems).toBe(0); expect(g.canLB(4)).toBe(true);
    g.limitBreak(4); expect(UNITS[g.cells[4]!.u].id).toBe('falcon_x'); expect(g.cells[4]!.flk).toBe(5);   // keeps his 5 falcons
    g.update(0.001);
    expect(g.aura.exec).toBe(1); expect(g.aura.execHp).toBe(0.25);
    // the Apex Hunter grows his flock to 10 (5 gems each), then no more
    g.gems = 100;
    for (let k = 6; k <= 10; k++) { expect(g.canAct(4, 2)).toBe(true); g.act(4, 2); expect(g.cells[4]!.flk).toBe(k); }
    expect(g.canAct(4, 2)).toBe(false); expect(g.gems).toBe(75);
  });
  it('requires all 4 orthogonal Tech neighbours for Orbital Tower -> Aegis Orbital Array', () => {
    const g = makeGame(0, () => 0.5, { lv: lv10, lbu: ['sat'] });
    const ci = 7, nb = neighbours(ci); expect(nb.length).toBe(4);
    g.cells[ci] = cell('sat');
    g.cells[nb[0]] = cell('radio'); g.cells[nb[1]] = cell('speaker'); g.cells[nb[2]] = cell('tv');
    expect(g.canAct(ci)).toBe(false);   // only 3 of 4
    g.cells[nb[3]] = cell('pc');
    expect(g.canAct(ci)).toBe(true); g.act(ci);
    for (const j of nb) expect(g.cells[j]).toBeNull();
    expect(g.canLB(ci)).toBe(true); g.limitBreak(ci);
    expect(UNITS[g.cells[ci]!.u].id).toBe('sat_x');
    g.update(0.001);
    expect(g.aura.penS).toBe(0); expect(UNITS[g.cells[ci]!.u].penS).toBe(0.5); expect(g.aura.fam.tech).toBe(0.35);   // its beams pierce, the team does not
  });
  it('draws 3 Solar Arrows on Sun Archer -> Dawn Sovereign with team + neighbour haste', () => {
    let roll = 0.9;
    const g = makeGame(0, () => roll, { lv: lv10, lbu: ['sunarch'] });
    g.cells[7] = cell('sunarch'); g.cells[8] = cell('xbow'); g.cells[17] = cell('xbow');
    g.coins = 600; g.enemies = [raider(100, 50000, 50000)];
    // miss fires piercing sun volley
    g.act(7);
    expect(g.coins).toBe(480); expect(g.cells[7]!.sarr || 0).toBe(0);
    expect(g.enemies[0].hp).toBeLessThan(50000);
    // 3 successes unlock Dawn Sovereign
    roll = 0.1;
    for (let k = 1; k <= 3; k++) { g.act(7); expect(g.cells[7]!.sarr).toBe(k); }
    expect(g.canLB(7)).toBe(true); g.limitBreak(7);
    expect(UNITS[g.cells[7]!.u].id).toBe('sunarch_x'); expect(g.cells[7]!.sarr).toBe(0);
    // Dawn Call: +65% to self/neighbours, +20% to other allies
    g.act(7);
    expect(g.cells[8]!.hasteV).toBeCloseTo(0.65, 5);
    expect(g.cells[17]!.hasteV).toBeCloseTo(0.20, 5);
  });
  it('runs a battle with all eight new Limit Break forms using their skills without errors', () => {
    let s = 13; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const g = makeGame(0, rnd, { lv: lv10, lbu: [] });
    ['blaze_x', 'colossus_x', 'sundragon_x', 'stormdrg_x', 'breaker_x', 'falcon_x', 'sat_x', 'sunarch_x'].forEach((id, k) => {
      g.cells[k] = cell(id, { lb: 1, mana: 90 });
    });
    for (let t = 0; t < 60 * 40; t++) {
      g.update(1 / 40);
      if (t % 200 === 0) for (let k = 0; k < 8; k++) if (g.canAct(k)) g.act(k);
    }
    expect(g.wave).toBeGreaterThanOrEqual(3);
    expect(g.cells.slice(0, 8).filter(c => c && (c.actCd || 0) > 0).length).toBeGreaterThanOrEqual(5);   // (World Fracture and Orbital Lockdown wait for a boss in reach)
    expect(g.over).toBe(false);
  });
});
