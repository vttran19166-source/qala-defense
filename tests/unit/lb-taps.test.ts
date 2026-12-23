/* The second Limit Break redesigns (23 Dec 2026): World Fracture, Predator's Execution, King's Dominion, Awakened Sword Draw. */
import { afterEach, describe, expect, it } from 'vitest';
import { cellCenter, makeGame, pathPos, setLayout } from '../../src/core/game';
import { AWAKE, armySize, heldSwords, roadNear } from '../../src/core/data';
import { cell, rng } from './helpers';
afterEach(() => setLayout(1));
const foe = (id: number, d: number, x: any = {}) => ({ id, d, hp: 1e10, max: 1e10, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0, ...x });
const game = (id: string, foes: any[], c: any = {}, seed = 5) => { const g: any = makeGame(0, rng(seed)); g.cap = 1e9; g.cells[1] = { ...cell(id, 1), lb: 1, ...c }; g.enemies = foes; return g; };
const run = (g: any, s: number, each?: () => void) => { for (let t = 0; t < s; t += 0.025) { g.wave = 1; g.waveT = 0; g.spawnLeft = 0; g.bossT = 1e9; g.update(0.025); if (each) each(); } };
const cast = (g: any, k: string) => g.casts.find((s: any) => s.k === k);

describe('Worldbreaker: World Fracture', () => {
  it('holds only the boss, for 10s, and lets it go', () => {
    const g = game('breaker_x', [foe(1, 100, { boss: true, spd: 40 }), foe(2, 100, { spd: 40 })]); g.act(1); const [b, r] = g.enemies; run(g, 9); expect(b.d).toBe(100); expect(r.d).toBeGreaterThan(300); run(g, 2); expect(b.d).toBeGreaterThan(120); expect(cast(g, 'fracture')).toBeUndefined();
    expect(g.canAct(1)).toBe(false);   // 60s cooldown
  });
  it('a Runner tears free in half the time', () => { const g = game('breaker_x', [foe(1, 100, { boss: true, spd: 40, bt: ['run'] })]); g.act(1); run(g, 4.8); expect(g.enemies[0].d).toBe(100); run(g, 1); expect(g.enemies[0].d).toBeGreaterThan(110); });
  it('every blow breaks one piece, never more than 4', () => {
    const g = game('breaker_x', [foe(1, 100, { boss: true })]); g.act(1); const s = cast(g, 'fracture'), c = g.cells[1]; let last = 0; g.cellRate = () => 2;
    run(g, 5, () => { expect(s.n).toBeLessThanOrEqual(c.hits); expect(s.n - last).toBeLessThanOrEqual(1); last = s.n; }); expect(c.hits).toBeGreaterThan(5); expect(s.n).toBe(4);
  });
  it('World Landslide breaks 60% of a boss shield, twice in a row all of it; other raiders keep theirs', () => {
    const g = game('breaker_x', [foe(1, 100, { boss: true, sh: 'p', shN: 20, shM: 20 }), foe(2, 700, { sh: 's', shN: 10, shM: 10 })]), c = g.cells[1], [b, r] = g.enemies; g.spChance = () => 0;
    const ult = () => { c.mana = 99.9; c.cd = 0; run(g, 0.025); }; ult(); expect(b.sh).toBe('p'); expect(b.shN).toBeGreaterThanOrEqual(5); expect(b.shN).toBeLessThanOrEqual(7); expect(r.shN).toBe(9); ult(); expect(b.sh).toBe(''); expect(r.sh).toBe('s');
  });
  it('ends with the boss', () => { const g = game('breaker_x', [foe(1, 100, { boss: true })]); g.act(1); g.enemies[0].hp = 0; run(g, 0.5); expect(cast(g, 'fracture')).toBeUndefined(); });
});

describe("Apex Hunter: Predator's Execution", () => {
  const start = (foes: any[], flk: number) => { const g = game('falcon_x', foes, { flk, mana: 99.9, cd: 0 }); for (let k = 0; k < 60 && !cast(g, 'predator'); k++) { g.cells[1].cd = 0; run(g, 0.025); } return g; };   // (his first shot may miss)
  it.each([[5, 0], [7, 2], [10, 5]])('with %i falcons five hunt and %i stay with him', (flk, stay) => { const s = cast(start([foe(1, 100)], flk), 'predator'); expect(s.free).toBe(stay); });
  it('lasts 10s, goes for the boss wherever it is, and the same number of dives with 5 or 10 falcons', () => {
    const dives = [5, 10].map(flk => { const g = start([foe(1, 100), foe(2, 700, { boss: true })], flk), s = cast(g, 'predator'); run(g, 9.5); expect(s.e.boss).toBe(true); expect(g.cells[1].mana).toBeLessThan(8); run(g, 1); expect(cast(g, 'predator')).not.toBe(s); return s.n; });
    expect(dives[0]).toBe(dives[1]); expect(dives[0]).toBeGreaterThan(70); expect(dives[0]).toBeLessThan(90);
  });
  it('the dives take no share of the boss health', () => {
    const lost = [1e10, 1e12].map(hp => { const g = start([foe(1, 100)], 5), b = foe(9, 700, { boss: true, hp, max: hp }); g.enemies.push(b); run(g, 5); return hp - b.hp; }); expect(lost[1] / lost[0]).toBeCloseTo(1, 1); expect(lost[0]).toBeGreaterThan(0);
  });
  it('without a boss: the toughest raider in reach, then the next', () => { const g = start([foe(1, 100, { hp: 5e4 }), foe(2, 110, { hp: 9e4 })], 5), s = cast(g, 'predator'); run(g, 0.6); expect(s.e.id).toBe(2); g.enemies.find((e: any) => e.id === 2).hp = 0; g.enemies.push(foe(3, 100)); run(g, 0.4); expect(s.e.id).toBe(3); });
});

describe("Dune Emperor: King's Dominion", () => {
  it('2 warriors, one more per 100 raiders, 7 at most', () => { const g = game('wanderer_x', []), A = { cnt: 2, per: 100, max: 7 }; expect([0, 99, 100, 299, 499, 500, 5000].map(k => armySize(A, k))).toEqual([2, 2, 3, 4, 6, 7, 7]);
    g.cells[1].pk = 250; g.act(1); expect(cast(g, 'army').list.length).toBe(4); expect(g.enemies.length).toBe(0); expect(g.cells.filter(Boolean).length).toBe(1); });
  it('they march in, strike, leave after 12s, and their takedowns are not his', () => {
    const g = game('wanderer_x', []); g.cells[1].cd = 1e9; g.act(1); const at = cast(g, 'army').list[0].d, weak = [0, 1, 2].map(k => foe(k + 1, at - 20 - k * 10, { hp: 10, max: 10 })), big = foe(9, at - 90); g.enemies = [...weak, big];
    run(g, 0.8); expect(weak.every(e => e.hp === 10)).toBe(true); run(g, 9); expect(weak.every(e => e.hp <= 0)).toBe(true); expect(big.hp).toBeLessThan(1e10); expect(g.cells[1].pk || 0).toBe(0); run(g, 3); expect(cast(g, 'army')).toBeUndefined();
  });
  it('his own takedowns count from Sand Wanderer on, through the Crown Trial and the Limit Break', () => {
    const g = game('wanderer', [], { lb: 0 }), c = g.cells[1]; for (let k = 0; k < 6; k++) { g.enemies.push(foe(k + 1, 100, { hp: 1, max: 1 })); run(g, 1); } expect(c.pk).toBe(6);
    c.tf = 1; c.tfk = 150; const g2: any = makeGame(0, rng(1), { lbu: ['wanderer'] } as any); g2.cells[1] = c; expect(g2.limitBreak(1)).toBe(1); expect(g2.cells[1].pk).toBe(6);
  });
  it.each([1, 2, 3, 4, 6])('the road beside every tile is found (%i players)', np => { setLayout(np); for (let i = 0; i < np * 18; i++) { const [x, y] = cellCenter(i), [a, b] = pathPos(roadNear(x, y)); expect(Math.hypot(a - x, b - y)).toBeLessThan(140); } });
});

describe('Ronin: Awakened Sword Draw', () => {
  const ult = (g: any) => { g.cells[1].mana = 99.9; g.cells[1].cd = 0; run(g, 0.025); };
  it('each ultimate draws a new sword until he holds 3; then they stay', () => {
    const g = game('keeper_x', [foe(1, 100)]), c = g.cells[1]; for (let k = 1; k <= 3; k++) { ult(g); expect(heldSwords(c.sws).length).toBe(k); } const held = c.sws; for (let k = 0; k < 5; k++) ult(g); expect(c.sws).toBe(held);
  });
  it('the first sword: each of the five about 20%', () => {
    const n = [0, 0, 0, 0, 0]; const g = game('keeper_x', [foe(1, 100)]); for (let k = 0; k < 2000; k++) { g.cells[1].sws = 0; ult(g); n[heldSwords(g.cells[1].sws)[0]]++; } for (const v of n) { expect(v).toBeGreaterThan(330); expect(v).toBeLessThan(470); }
  });
  it('only the Sheathe Swords button clears them, never a quick tap', () => {
    const g = game('keeper_x', [foe(1, 100)], { sws: 7, actCd: 50 }); expect(g.canAct(1)).toBe(false); expect(g.canAct(1, 2)).toBe(true); g.act(1); expect(g.cells[1].sws).toBe(7); g.act(1, 2); expect(g.cells[1].sws).toBe(0); expect(g.canAct(1, 2)).toBe(false);
    g.cells[1].sws = 7; g.cells[1].actCd = 0; g.act(1); expect(g.cells[1].sws).toBe(7);   // Rain of Blades
  });
  it('1 gem draws a sword at once, as often as he likes: up to 3, and again after sheathing', () => {
    const g = game('keeper_x', []); g.gems = 5; const c = g.cells[1];
    for (let k = 1; k <= 3; k++) { expect(g.act(1, 3)).toBe(1); expect(heldSwords(c.sws).length).toBe(k); expect(g.gems).toBe(5 - k); } expect(g.canAct(1, 3)).toBe(false); expect(g.act(1, 3)).toBe(-1); expect(g.gems).toBe(2);
    g.act(1, 2); expect(g.act(1, 3)).toBe(1); expect(g.act(1, 3)).toBe(1); expect(g.gems).toBe(0); expect(g.canAct(1, 3)).toBe(false);   // no gems left
    const o = game('chef_x', []); o.gems = 9; expect(o.canAct(1, 3)).toBe(false);
  });
  it('every sword makes him better at something', () => {
    const go = (sws: number, n = 1, x: any = {}) => { const g = game('keeper_x', Array.from({ length: n }, (_, k) => foe(k + 1, 100 + k * 5, x)), { sws }); g.coins = 0; const c0 = 0; run(g, 20, () => { g.cells[1].mana = 0; }); return { dmg: g.enemies.reduce((a: number, e: any) => a + e.max - e.hp, 0), coins: g.coins - c0, slow: g.enemies[0].slowT, hits: g.cells[1].hits }; };
    const base = go(0); expect(go(1).dmg).toBeGreaterThan(base.dmg * 1.15); expect(go(1, 1, { boss: true }).dmg / go(0, 1, { boss: true }).dmg).toBeGreaterThan(1.4); const frost = go(2); expect(frost.hits).toBeGreaterThan(base.hits * 1.15); expect(frost.slow).toBeGreaterThan(0);
    expect(go(4).dmg).toBeGreaterThan(base.dmg * 1.1); expect(go(8, 6).dmg).toBeGreaterThan(go(0, 6).dmg * 1.8); expect(go(16).coins).toBeGreaterThan(10); expect(AWAKE.length).toBe(5);
  });
});
