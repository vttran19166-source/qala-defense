import { describe, expect, it } from 'vitest';
import { makeGame, UIDX, RECIPES } from '../../src/core/game';
const cell = (id: string) => ({ u: UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
const raider = (d: number, hp: number, max = 1000) => ({ id: d, d, hp, max, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 });

describe('Falconer', () => {
  it('is a Grand Mythic from three families', () => {
    const r = RECIPES.find(r => r.m === 'falcon')!; expect(r.need).toEqual(['xbow', 'tv', 'tiger']); expect(r.easy).toBeFalsy();
  });
  it('Hunting Instinct: the team bonus is on only while a Falconer is on the board', () => {
    const g = makeGame(0, () => 0.5, {}); g.update(0.001); expect(g.aura.exec).toBe(0);
    g.cells[20] = cell('falcon'); g.update(0.001); expect(g.aura.exec).toBe(1);
  });
  it('Mark Prey: the raider furthest along takes +30% damage for 8s', () => {
    const g = makeGame(0, () => 0.5, {}); g.cells[4] = cell('falcon'); g.update(0.001);
    g.enemies = [raider(50, 1000), raider(300, 1000), raider(120, 1000)];
    expect(g.canAct(4)).toBe(true); g.act(4);
    const m = g.enemies.find(e => e.markT > 0)!; expect(m.d).toBe(300); expect(m.markV).toBeCloseTo(0.3);
    expect(g.canAct(4)).toBe(false);   // 30s cooldown
  });
});
