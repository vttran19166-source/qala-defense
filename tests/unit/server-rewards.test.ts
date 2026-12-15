import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    ctx: any;
    env: any;
    constructor(ctx: any, env: any) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

interface SaveValidationResult {
  ok: boolean;
  error?: string;
  sanitized?: string;
}

type ValidateSaveUpdateFn = (prevJson: string | null, nextJson: string) => SaveValidationResult;
type AccountCtor = new (ctx: any, env: any) => { fetch(req: Request): Promise<Response> };

let validateSaveUpdate: ValidateSaveUpdateFn;
let Account: AccountCtor;

beforeAll(async () => {
  const accountsPath = ['..', '..', 'src', 'server', 'accounts'].join('/');
  const mod = await import(/* @vite-ignore */ accountsPath);
  validateSaveUpdate = mod.validateSaveUpdate;
  Account = mod.Account;
});

function makeSave(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    unlocked: 1,
    stars: 0,
    gems: 0,
    xp: 0,
    lv: {},
    pk: {},
    best: {},
    own: ['sword', 'archer'],
    ...overrides,
  });
}

describe('validateSaveUpdate', () => {
  it('accepts valid initial and migration saves', () => {
    expect(validateSaveUpdate(null, makeSave())).toMatchObject({ ok: true });
    // Matches existing e2e account.spec.ts migration save
    expect(validateSaveUpdate(null, makeSave({ stars: 4321, unlocked: 1 }))).toMatchObject({ ok: true });
    // Veteran local migration save before account creation
    expect(
      validateSaveUpdate(
        null,
        makeSave({
          unlocked: 8,
          stars: 250_000,
          gems: 1_200,
          xp: 120_000,
          lv: { keeper: 10, sword: 5, ink1: 10 },
          pk: { coins: 3, bounty: 2, train: 5, melee: 5, ranged: 5, bossdmg: 3 },
        }),
      ),
    ).toMatchObject({ ok: true });
  });

  it('accepts valid incremental battle rewards, retro-orb payouts, and currency spending', () => {
    const prev = makeSave({ stars: 4321, gems: 40, xp: 1200, unlocked: 2, lv: { sword: 3 }, pk: { coins: 1 } });
    // Normal battle reward + retro orbs
    const next = makeSave({ stars: 5821, gems: 390, xp: 4200, unlocked: 3, lv: { sword: 4 }, pk: { coins: 2 } });
    expect(validateSaveUpdate(prev, next)).toMatchObject({ ok: true });

    // Spending currencies (negative delta)
    const spent = makeSave({ stars: 100, gems: 290, xp: 4200, unlocked: 3, lv: { sword: 6 }, pk: { coins: 3 } });
    expect(validateSaveUpdate(next, spent)).toMatchObject({ ok: true });

    // Exact boundary deltas are allowed
    const boundary = makeSave({ stars: 100_100, gems: 790, xp: 54_200, unlocked: 3 });
    expect(validateSaveUpdate(spent, boundary)).toMatchObject({ ok: true });
  });

  it('rejects invalid JSON or non-object payloads', () => {
    expect(validateSaveUpdate(null, '')).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, '{not-json')).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, '[]')).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, 'null')).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, '123')).toMatchObject({ ok: false });
  });

  it('rejects negative, NaN, infinite, or non-numeric currencies and XP', () => {
    expect(validateSaveUpdate(null, makeSave({ stars: -1 }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ gems: -10 }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ xp: -5 }))).toMatchObject({ ok: false });
    // JSON.stringify(NaN) and JSON.stringify(Infinity) serialize as null
    expect(validateSaveUpdate(null, makeSave({ stars: NaN }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ gems: Infinity }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ xp: -Infinity }))).toMatchObject({ ok: false });
    // Raw JSON numeric overflow parses as Infinity in JS
    expect(validateSaveUpdate(null, '{"unlocked":1,"stars":1e309}')).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ stars: '9999' }))).toMatchObject({ ok: false });
  });

  it('rejects out-of-range unlocked map counts', () => {
    expect(validateSaveUpdate(null, makeSave({ unlocked: 0 }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ unlocked: -1 }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ unlocked: 9 }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ unlocked: 2.5 }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ unlocked: null }))).toMatchObject({ ok: false });
  });

  it('rejects out-of-range unit levels (lv)', () => {
    expect(validateSaveUpdate(null, makeSave({ lv: { keeper: 0 } }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ lv: { keeper: 11 } }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ lv: { keeper: 4.5 } }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ lv: { keeper: -2 } }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ lv: [] }))).toMatchObject({ ok: false });
  });

  it('rejects invalid or over-capped perk levels (pk)', () => {
    expect(validateSaveUpdate(null, makeSave({ pk: { coins: -1 } }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ pk: { coins: 4 } }))).toMatchObject({ ok: false }); // max 3
    expect(validateSaveUpdate(null, makeSave({ pk: { bounty: 3 } }))).toMatchObject({ ok: false }); // max 2
    expect(validateSaveUpdate(null, makeSave({ pk: { train: 6 } }))).toMatchObject({ ok: false }); // max 5
    expect(validateSaveUpdate(null, makeSave({ pk: { train: 1.5 } }))).toMatchObject({ ok: false });
    expect(validateSaveUpdate(null, makeSave({ pk: { futurePerk: 6 } }))).toMatchObject({ ok: false }); // fallback max 5
    expect(validateSaveUpdate(null, makeSave({ pk: 'bad' }))).toMatchObject({ ok: false });
  });

  it('rejects absurd single-save currency and XP tamper jumps on subsequent saves', () => {
    const prev = makeSave({ stars: 1000, gems: 50, xp: 2000 });

    const starJump = validateSaveUpdate(prev, makeSave({ stars: 101_001, gems: 50, xp: 2000 }));
    expect(starJump.ok).toBe(false);
    expect(starJump.error).toMatch(/star/i);

    const orbJump = validateSaveUpdate(prev, makeSave({ stars: 1000, gems: 551, xp: 2000 }));
    expect(orbJump.ok).toBe(false);
    expect(orbJump.error).toMatch(/orb/i);

    const xpJump = validateSaveUpdate(prev, makeSave({ stars: 1000, gems: 50, xp: 52_001 }));
    expect(xpJump.ok).toBe(false);
    expect(xpJump.error).toMatch(/xp/i);
  });

  it('strips server-authoritative red and lbu fields if injected into save payload', () => {
    const res = validateSaveUpdate(null, makeSave({ stars: 500, red: 9999, lbu: ['keeper', 'jewel'] }));
    expect(res.ok).toBe(true);
    const parsed = JSON.parse(res.sanitized!);
    expect(parsed.red).toBeUndefined();
    expect(parsed.lbu).toBeUndefined();
    expect(parsed.stars).toBe(500);
  });
});

describe('Account /api/save integration', () => {
  function makeMockAccount() {
    const store = new Map<string, unknown>();
    const ctx = {
      storage: {
        get: async <T>(k: string) => store.get(k) as T | undefined,
        put: async (k: string, v: unknown) => { store.set(k, v); },
      },
    };
    const acct = new Account(ctx as any, {} as any);
    return { acct, store };
  }

  it('returns HTTP 400 on tampered /api/save and preserves server-authoritative red and lbu', async () => {
    const { acct, store } = makeMockAccount();

    // Register an account with initial save
    const regReq = new Request('https://example.test/api/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Tester1', pass: 'secret123', tz: 'UTC', p: makeSave({ stars: 100 }), upd: 1000 }),
    });
    const regRes = await acct.fetch(regReq);
    expect(regRes.status).toBe(200);
    const regData = (await regRes.json()) as { token: string };
    const authHeaders = {
      'content-type': 'application/json',
      authorization: `Bearer ${regData.token}`,
    };

    // Seed server-authoritative red orbs and limit break unlocks
    store.set('red', 75);
    store.set('lbu', ['keeper']);

    // Tampered save (+500,000 stars in one jump) is rejected with 400
    const badSave = await acct.fetch(
      new Request('https://example.test/api/save', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ p: makeSave({ stars: 500_100 }), upd: 2000 }),
      }),
    );
    expect(badSave.status).toBe(400);
    const badBody = (await badSave.json()) as { ok: boolean; error: string };
    expect(badBody.ok).toBe(false);
    expect(badBody.error).toMatch(/star/i);

    // Valid save attempting to sneak red/lbu succeeds, strips them from save JSON, and never overwrites DO storage
    const sneakySave = await acct.fetch(
      new Request('https://example.test/api/save', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ p: makeSave({ stars: 600, red: 9999, lbu: ['jewel'] }), upd: 3000 }),
      }),
    );
    expect(sneakySave.status).toBe(200);
    expect(store.get('red')).toBe(75);
    expect(store.get('lbu')).toEqual(['keeper']);
    const savedRecord = store.get('save') as { p: string; upd: number };
    expect(JSON.parse(savedRecord.p).red).toBeUndefined();
    expect(JSON.parse(savedRecord.p).lbu).toBeUndefined();
    expect(JSON.parse(savedRecord.p).stars).toBe(600);
  });
});
