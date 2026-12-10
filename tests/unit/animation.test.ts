import { describe, it, expect } from 'vitest';
import { AnimationController } from '../../src/animations/AnimationController';
import { UNIT_ANIMS, ENEMY_ANIMS, clipDuration } from '../../src/animations/AnimationDefinitions';
import { ObjectPool } from '../../src/utils/ObjectPool';
import { AtlasPacker } from '../../src/utils/AtlasPacker';

describe('AnimationController', () => {
  it('loops idle through its frames', () => {
    const a = new AnimationController(UNIT_ANIMS);
    const seen: number[] = [];
    for (let k = 0; k < 10; k++) { seen.push(a.frame()); a.update(1 / 6); }
    expect(seen).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0, 1]);
  });
  it('attack fires impact once, then returns to idle', () => {
    const a = new AnimationController(UNIT_ANIMS), ev: string[] = [];
    a.on(e => ev.push(e));
    a.play('attack');
    expect(a.frame()).toBe(4);
    for (let k = 0; k < 20; k++) a.update(1 / 60);
    expect(ev).toEqual(['impact', 'end']);
    expect(a.state).toBe('idle');
  });
  it('speed makes a clip shorter', () => {
    const a = new AnimationController(UNIT_ANIMS);
    a.play('attack', { speed: 2 });
    a.update(clipDuration(UNIT_ANIMS.clips.attack!) / 2 + 0.001);
    expect(a.state).toBe('idle');
  });
  it('a hit cannot interrupt a death, and death stays finished', () => {
    const a = new AnimationController(ENEMY_ANIMS), ev: string[] = [];
    a.on(e => ev.push(e));
    a.play('death');
    expect(a.play('hit')).toBe(false);
    for (let k = 0; k < 60; k++) a.update(1 / 60);
    expect(a.finished).toBe(true);
    expect(a.progress()).toBe(1);
    expect(ev).toEqual(['pop', 'end']);
  });
  it('hit goes back to walking', () => {
    const a = new AnimationController(ENEMY_ANIMS);
    a.play('hit'); a.update(0.2);
    expect(a.state).toBe('walk');
  });
  it('a long pause does not fire an event many times', () => {
    const a = new AnimationController({ initial: 'walk', clips: { walk: { frames: [0, 1], fps: 10, loop: true, events: { 0: 'step' } } } });
    let steps = 0; a.on(e => { if (e === 'step') steps++; });
    a.update(30);
    expect(steps).toBe(1);
  });
  it('facing ignores tiny movements', () => {
    const a = new AnimationController(UNIT_ANIMS);
    a.face(-1); expect(a.facing).toBe(-1);
    a.face(0.05); expect(a.facing).toBe(-1);
    a.face(0.5); expect(a.facing).toBe(1);
  });
});

describe('ObjectPool', () => {
  it('reuses released objects', () => {
    let made = 0; const p = new ObjectPool(() => ({ id: ++made }), o => { (o as any).reset = true; });
    const a = p.acquire(); p.release(a);
    const b = p.acquire();
    expect(b).toBe(a); expect(made).toBe(1); expect((b as any).reset).toBe(true);
    expect(p.inUse).toBe(1);
  });
});

describe('AtlasPacker', () => {
  it('packs without overlaps and opens new pages', () => {
    const pk = new AtlasPacker(256, 2), slots: import('../../src/utils/AtlasPacker').Slot[] = [];
    for (let k = 0; k < 40; k++) slots.push(pk.place(50, 40)!);
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i], b = slots[j];
      if (a.page !== b.page) continue;
      const overlap = a.x < b.x + b.w + 2 && b.x < a.x + a.w + 2 && a.y < b.y + b.h + 2 && b.y < a.y + a.h + 2;
      expect(overlap).toBe(false);
    }
    expect(pk.pages).toBeGreaterThan(1);
    for (const s of slots) { expect(s.x + s.w).toBeLessThanOrEqual(256); expect(s.y + s.h).toBeLessThanOrEqual(256); }
    expect(pk.place(300, 10)).toBeNull();
  });
});
