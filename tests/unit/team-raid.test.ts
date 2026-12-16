/* Team raid battles: every player's damage on the Raid Boss is counted for that player, with the team bonus. */
import { afterEach, describe, expect, it } from 'vitest';
import { makeGame, UIDX, setLayout, pathPos, cellCenter, LOOP } from '../../src/core/game';
import { RAID_TEAM_BONUS } from '../../src/core/raid';

const cell = (id: string, n = 1) => ({ u: UIDX(id), n, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0 });
afterEach(() => setLayout(1));

function raidGame(np: number) {
  setLayout(np); let s = 7; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return makeGame(0, rnd, {}, { metas: Array.from({ length: np }, (_, p) => ({ name: 'P' + p, lv: {}, pk: {} })), raid: { trait: 'jug' } } as any) as any;
}
/** a Raid Boss standing on the road right beside tile i */
function bossNear(g: any, i: number) {
  const [cx, cy] = cellCenter(i); let best = 0, bd = Infinity;
  for (let d = 0; d < LOOP; d += 2) { const [x, y] = pathPos(d); const q = (x - cx) ** 2 + (y - cy) ** 2; if (q < bd) { bd = q; best = d; } }
  return { id: 999, d: best, hp: 1e13, max: 1e13, spd: 0, boss: true, raid: 1, kind: 0, cls: 'f', v: 0, slowT: 0, slowF: 1, stunT: 0, hitT: 0 };
}

describe('team raid battle', () => {
  it('starts with a damage counter per player', () => {
    const g = raidGame(3);
    expect(g.team).toBe(true); expect(g.L.raid).toBe(1); expect(g.raidDmgP).toEqual([0, 0, 0]);
  });
  it('counts the damage of each player\'s own defenders for that player only', () => {
    const g = raidGame(3);
    const mine = g.zone(1)[0];   // the middle player's first tile
    g.cells[mine] = cell('lance', 3);
    g.wave = 11; g.spawnLeft = 0; g.waveT = 99; g.bossT = 90;
    const boss = bossNear(g, mine);
    for (let k = 0; k < 120; k++) { g.enemies = [boss]; g.update(0.05); }
    expect(g.raidDmgP[1]).toBeGreaterThan(0);
    expect(g.raidDmgP[0]).toBe(0); expect(g.raidDmgP[2]).toBe(0);
    expect(g.raidDmg).toBeCloseTo(g.raidDmgP[1], 3);
  });
  it('adds the team bonus on top of the damage done', () => {
    expect(RAID_TEAM_BONUS).toBe(1.2);
    const g = raidGame(2), t = g.zone(0)[0];
    g.cells[t] = cell('lance', 3); g.wave = 11; g.spawnLeft = 0; g.waveT = 99; g.bossT = 90;
    const boss = bossNear(g, t); let lost = 0;
    for (let k = 0; k < 120; k++) { g.enemies = [boss]; const h = boss.hp; g.update(0.05); lost += h - boss.hp; }
    expect(g.raidDmgP[0]).toBeGreaterThan(0);
    expect(g.raidDmgP[0] / lost).toBeCloseTo(RAID_TEAM_BONUS, 2);
  });
});
