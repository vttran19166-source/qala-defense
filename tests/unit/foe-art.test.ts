/* Raider pictures: the names the game looks for, and which way a raider faces. */
import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Sprites } from '../../src/render/sprites.js';
describe('raider pictures', () => {
  it('every picture file has a name the game can show', () => {
    const f = readdirSync('public/assets/enemies').filter(n => n.startsWith('foe_')); expect(f.length).toBeGreaterThan(20);
    for (const n of f) { expect(n).toMatch(/^foe_t[0-4]_([0-3]a|stone|0b)\.webp$|^foe_t0_[0-3]b\.webp$/); expect(existsSync('public/foe-ref/' + n), n + ' is a raider of the Art Lab').toBe(true); }
  });
  it('turns with its walk, and not when it goes up or down or stands still', () => {
    const e: any = {}; expect(Sprites.foeFace(e, 10)).toBe(1); expect(Sprites.foeFace(e, 9)).toBe(-1); expect(Sprites.foeFace(e, 9)).toBe(-1); expect(Sprites.foeFace(e, 9.5)).toBe(1); expect(Sprites.foeFace({ face: -1 }, 5)).toBe(-1);
  });
});
