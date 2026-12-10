import { UNITS } from '../../src/core/game';
import type { Cell } from '../../src/core/types';

/** Small deterministic random generator, so every test battle plays out identically. */
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const idx = (id: string) => UNITS.findIndex(u => u.id === id);
export const cell = (id: string, n: number): Cell => ({ u: idx(id), n, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, actCd: 0, sword: 0 });
