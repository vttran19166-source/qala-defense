import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('cloudflare:workers', () => ({ DurableObject: class { ctx: any; env: any; constructor(ctx: any, env: any) { this.ctx = ctx; this.env = env; } } }));
import { botStep } from '../../src/core/bot';
import { makeGame, setLayout, UNITS } from '../../src/core/game';

// the server file is loaded at run time (as in server-rewards.test.ts), so the game's typecheck never reads Cloudflare-only types
let isAdminName: (n: string) => boolean, validateSaveUpdate: (p: string | null, n: string, admin?: boolean) => { ok: boolean; sanitized?: string };
beforeAll(async () => { const mod = await import(/* @vite-ignore */ ['..', '..', 'src', 'server', 'accounts'].join('/')); isAdminName = mod.isAdminName; validateSaveUpdate = mod.validateSaveUpdate; });

describe('admin account', () => {
  it('only the reserved name is the admin, whatever the case or spaces', () => {
    expect(isAdminName('QalaAdmin')).toBe(true); expect(isAdminName('qalaadmin')).toBe(true);
    expect(isAdminName('QalaAdmin2')).toBe(false); expect(isAdminName('Qala Admin')).toBe(false);
  });
  it('the admin may give itself progress; everyone else keeps the save limits', () => {
    const prev = JSON.stringify({ stars: 0, gems: 0 }), next = JSON.stringify({ stars: 500_000, gems: 5_000 });
    expect(validateSaveUpdate(prev, next, true).ok).toBe(true);
    expect(validateSaveUpdate(prev, next).ok).toBe(false);
    expect(JSON.parse(validateSaveUpdate(prev, JSON.stringify({ stars: 1, red: 99, lbu: ['x'] }), true).sanitized!)).toEqual({ stars: 1 });   // never red orbs or Limit Breaks
  });
});

describe('bot player', () => {
  it('plays its own field only: recruits, merges, upgrades, and presses Ready in a break', () => {
    setLayout(3); let s = 7; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const g: any = makeGame(0, rnd, {}, { metas: [0, 1, 2].map(p => ({ name: 'P' + p, lv: {}, pk: {} })) } as any);
    for (let t = 0; t < 1200; t++) { g.update(0.05); if (t % 10 === 0) botStep(g, 2); }
    expect(g.unitCount(2)).toBeGreaterThan(3); expect(g.unitCount(0)).toBe(0); expect(g.unitCount(1)).toBe(0);   // a stack of 3 counts 3
    g.breakT = 10; g.ready = [false, false, false]; botStep(g, 2); expect(g.ready[2]).toBe(true);
    expect(() => botStep(g, 9)).not.toThrow();
    setLayout(1); void UNITS;
  });
});
