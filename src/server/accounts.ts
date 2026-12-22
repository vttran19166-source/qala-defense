// Player accounts (Cloudflare Durable Object with SQLite storage, free plan).
// One object per account name. It keeps:
//   auth   password hash (PBKDF2-SHA256, random salt) and the time zone fixed at sign-up
//   tokens hashed sign-in tokens (one per device, at most MAX_TOKENS)
//   recovery  hashed one-time recovery code: with it a forgotten password can be replaced (op recover); it is shown only once
//   save   the player's progress (JSON text) and when it was last changed
//   plays  today's battle count. The server decides the day, so changing the phone's clock does not help.
import { DurableObject } from 'cloudflare:workers';
import { RAID_MAX_DMG, RAID_MILESTONES, RAID_MIN_MS, RAID_NEED, RAID_PER_DAY, RAID_REWARD, raidDay, raidSeason, raidStars, raidTrait } from '../core/raid';
import { type RaidStore, raidNow, raidStub } from './raid';
import { newRecoveryCode, normRecovery } from './recovery';
import { BONUS, WEEKLY_REWARDS, weekEnd, weekOf } from '../core/weekly';
import { LOG_MAX, cleanRecord, type BattleRec } from '../core/battlelog';
import { levelInfo, MAX_LEVEL, RED_SANDS_LEVEL, xpTotalFor } from '../core/levels';
import { RS_FIRST_DOOM, RS_MIN_MS_PER_WAVE, redOrbsFor } from '../core/redsands';

/** Limit Break: the Mythics that have a form, and its price in red orbs (needs Armory Level 10) */
export const LB_IDS = ['keeper', 'ink3', 'wanderer', 'jewel', 'chef', 'blaze', 'colossus', 'sundragon', 'stormdrg', 'breaker', 'falcon', 'sat', 'sunarch'];
export const LB_COST = 50;

/* The admin account (owner, 20 Dec 2026): only this name gets the admin panel. The name is reserved: creating it needs a
   one-time setup code. Only the code's SHA-256 is kept here (the code itself is never stored), and local tests use their own
   code through the ADMIN_SETUP_SHA variable in wrangler.local.jsonc. Every admin request is checked on the server. */
export const ADMIN_NAME = 'qalaadmin';
const ADMIN_SETUP_SHA = '96ed8af62fab9579ec4b4cafd50457f49191f280dda51f3cd60783a2bdfe3ad4';
export const isAdminName = (n: string) => nameKey(n) === ADMIN_NAME;

export const PLAYS_PER_DAY = 5;
const ITER = 100_000;            // PBKDF2 rounds (the most Workers allow)
const MAX_TOKENS = 8;            // devices signed in at once
const MAX_SAVE = 200 * 1024;     // bytes of progress JSON
const LOCK_AFTER = 8, LOCK_MS = 15 * 60_000;   // wrong passwords before a 15-minute pause
const REC_LOCK_AFTER = 5, REC_LOCK_MS = 60 * 60_000;   // wrong recovery codes before a one-hour pause


const MAX_UNLOCKED = 8;
const MAX_UNIT_LV = 10;
const MAX_PERK_LV = 5;
const MAX_STAR_DELTA = 100_000;
const MAX_ORB_DELTA = 500;
const MAX_XP_DELTA = 50_000;
const PERK_MAX: Record<string, number> = {
  coins: 3, bounty: 2, odds: 3, rich: 3,
  train: 5, boost: 3, boss: 2, stand: 3,
  gems: 3, luck: 3, myth: 3,
  melee: 5, ranged: 5, stunx: 3, spdmg: 3,
  gauge: 3, crit: 3, slow: 3, bossdmg: 3,
};

export interface SaveValidationResult {
  ok: boolean;
  error?: string;
  sanitized?: string;
}

const isPlainObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Validates and sanitizes a client save payload before storing it in Durable Object storage.
 * - Enforces JSON object structure and finite non-negative bounds on currencies, XP, unlocked maps, unit levels, and perks.
 * - Rejects absurd single-save currency/XP jumps on subsequent saves for an existing account.
 * - Strips server-authoritative fields (`red`, `lbu`) so `/api/save` can never inject or overwrite them.
 */
export function validateSaveUpdate(prevJson: string | null, nextJson: string, admin = false): SaveValidationResult {
  if (typeof nextJson !== 'string' || !nextJson || nextJson.length > MAX_SAVE) {
    return { ok: false, error: 'Bad save' };
  }
  let nextRaw: unknown;
  try {
    nextRaw = JSON.parse(nextJson);
  } catch {
    return { ok: false, error: 'Invalid save JSON' };
  }
  if (!isPlainObj(nextRaw)) {
    return { ok: false, error: 'Save must be a JSON object' };
  }
  const next = nextRaw;

  for (const field of ['stars', 'gems', 'xp'] as const) {
    const val = next[field];
    if (val !== undefined) {
      if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
        return { ok: false, error: `Invalid ${field} value` };
      }
    }
  }

  if (next.unlocked !== undefined) {
    if (typeof next.unlocked !== 'number' || !Number.isInteger(next.unlocked) || next.unlocked < 1 || next.unlocked > MAX_UNLOCKED) {
      return { ok: false, error: `Invalid unlocked map count (must be 1..${MAX_UNLOCKED})` };
    }
  }

  if (next.lv !== undefined) {
    if (!isPlainObj(next.lv)) return { ok: false, error: 'Invalid unit levels' };
    for (const [id, lv] of Object.entries(next.lv)) {
      if (typeof lv !== 'number' || !Number.isInteger(lv) || lv < 1 || lv > MAX_UNIT_LV) {
        return { ok: false, error: `Invalid level for unit ${id} (must be 1..${MAX_UNIT_LV})` };
      }
    }
  }

  if (next.pk !== undefined) {
    if (!isPlainObj(next.pk)) return { ok: false, error: 'Invalid perks' };
    for (const [k, lv] of Object.entries(next.pk)) {
      const cap = PERK_MAX[k] ?? MAX_PERK_LV;
      if (typeof lv !== 'number' || !Number.isInteger(lv) || lv < 0 || lv > cap) {
        return { ok: false, error: `Invalid perk level for ${k} (must be 0..${cap})` };
      }
    }
  }

  if (prevJson !== null && !admin) {   // the admin gives itself progress from the admin panel
    let prevRaw: unknown = null;
    try { prevRaw = JSON.parse(prevJson); } catch { prevRaw = null; }
    if (isPlainObj(prevRaw)) {
      const prevStars = typeof prevRaw.stars === 'number' && Number.isFinite(prevRaw.stars) ? prevRaw.stars : 0;
      const nextStars = typeof next.stars === 'number' ? next.stars : 0;
      if (nextStars - prevStars > MAX_STAR_DELTA) {
        return { ok: false, error: 'Star gain in a single save exceeds allowed limit' };
      }

      const prevGems = typeof prevRaw.gems === 'number' && Number.isFinite(prevRaw.gems) ? prevRaw.gems : 0;
      const nextGems = typeof next.gems === 'number' ? next.gems : 0;
      if (nextGems - prevGems > MAX_ORB_DELTA) {
        return { ok: false, error: 'Orb gain in a single save exceeds allowed limit' };
      }

      const prevXp = typeof prevRaw.xp === 'number' && Number.isFinite(prevRaw.xp) ? prevRaw.xp : 0;
      const nextXp = typeof next.xp === 'number' ? next.xp : 0;
      if (nextXp - prevXp > MAX_XP_DELTA) {
        return { ok: false, error: 'XP gain in a single save exceeds allowed limit' };
      }
    }
  }

  // Strip server-authoritative fields if a client attempted to include them in the save JSON
  let sanitized = nextJson;
  if ('red' in next || 'lbu' in next) {
    const clean = { ...next };
    delete clean.red;
    delete clean.lbu;
    sanitized = JSON.stringify(clean);
  }

  return { ok: true, sanitized };
}

interface Auth { salt: string; hash: string; iter: number; tz: string; name: string; created: number }
interface Recovery { salt: string; hash: string; iter: number; created: number }
interface Tok { h: string; t: number; last: number }
interface Save { p: string; upd: number }
interface Plays { day: string; n: number }
interface Fails { n: number; until: number }
interface RedSands { day: string; started: number; done: boolean; wave: number; gained: number }

export interface AcctEnv { ACCOUNTS: DurableObjectNamespace<Account>; RAIDS?: DurableObjectNamespace<RaidStore>; DIRECTORY?: DurableObjectNamespace<Directory>; ADMIN_SETUP_SHA?: string }
interface RaidRec { n: number; battles: number; day: string; today: number; started: number; active: boolean; ms?: number[] }
/** Weekly Challenges: the week and the rewards claimed in it (0 easy, 1 medium, 2 hard, 3 the bonus for all three) */
interface WeeklyRec { n: number; cl: number[] }

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => new Uint8Array((s.match(/../g) || []).map(x => parseInt(x, 16)));
async function pbkdf2(pass: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

/** Names: 3 to 16 letters (any language), digits, spaces, _ or -. Matching ignores case. */
export function cleanName(n: unknown): string | null {
  if (typeof n !== 'string') return null;
  const s = n.normalize('NFKC').replace(/\s+/g, ' ').trim();
  return /^[\p{L}\p{N} _\-]{3,16}$/u.test(s) ? s : null;
}
export const nameKey = (n: string) => n.toLowerCase();

function validTz(tz: unknown): string {
  if (typeof tz !== 'string' || tz.length > 64) return 'UTC';
  try { new Intl.DateTimeFormat('en-CA', { timeZone: tz }); return tz; } catch { return 'UTC'; }
}
/** Today's date in the account's time zone, and milliseconds until its midnight. */
export function dayInfo(tz: string, now = Date.now()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p: Record<string, string> = {}; for (const x of f.formatToParts(new Date(now))) p[x.type] = x.value;
  const into = (+p.hour * 3600 + +p.minute * 60 + +p.second) * 1000 + (now % 1000);
  return { day: `${p.year}-${p.month}-${p.day}`, resetIn: 86_400_000 - into };
}

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const err = (msg: string, status: number) => json({ ok: false, error: msg }, status);

export class Account extends DurableObject {
  private get<T>(k: string) { return this.ctx.storage.get<T>(k); }
  private put(k: string, v: unknown) { return this.ctx.storage.put(k, v); }

  /** makes a new recovery code (the old one stops working) and returns it to show the player once */
  private async newRecovery(): Promise<string> {
    const code = newRecoveryCode(), salt = crypto.getRandomValues(new Uint8Array(16));
    await this.put('recovery', { salt: hex(salt), hash: await pbkdf2(normRecovery(code), salt, ITER), iter: ITER, created: Date.now() } satisfies Recovery);
    return code;
  }
  private async newToken(): Promise<string> {
    const tok = hex(crypto.getRandomValues(new Uint8Array(24)));
    const list = ((await this.get<Tok[]>('tokens')) || []).sort((a, b) => b.last - a.last).slice(0, MAX_TOKENS - 1);
    list.unshift({ h: await sha(tok), t: Date.now(), last: Date.now() });
    await this.put('tokens', list);
    return tok;
  }
  private async checkToken(tok: string): Promise<boolean> {
    if (!/^[0-9a-f]{48}$/.test(tok)) return false;
    const h = await sha(tok), list = (await this.get<Tok[]>('tokens')) || [];
    const t = list.find(x => same(x.h, h)); if (!t) return false;
    if (Date.now() - t.last > 3600_000) { t.last = Date.now(); await this.put('tokens', list); }
    return true;
  }
  private async plays(auth: Auth) {
    const { day, resetIn } = dayInfo(auth.tz);
    const p = (await this.get<Plays>('plays')) || { day, n: 0 };
    const n = p.day === day ? p.n : 0;
    return { day, n, left: Math.max(0, PLAYS_PER_DAY - n), max: PLAYS_PER_DAY, resetIn };
  }
  // Red Sands: once a day; opens at account level 15 with the first doom map cleared (read from the saved progress)
  private async redSands(auth: Auth) {
    const { day, resetIn } = dayInfo(auth.tz);
    const r = (await this.get<RedSands>('rs')) || null, today = r && r.day === day ? r : null;
    let lv = 1, doom = false;
    try { const s = await this.get<Save>('save'); const p = s ? JSON.parse(s.p) : null; if (p) { lv = levelInfo(p.xp || 0).lv; doom = !!(p.fc && p.fc[RS_FIRST_DOOM]); } } catch { /* no save yet */ }
    return { open: lv >= RED_SANDS_LEVEL && doom, lv, doom, playedToday: !!today, running: !!(today && !today.done), wave: today ? today.wave : 0, gained: today ? today.gained : 0, resetIn };
  }
  /** Monthly Raid (../core/raid.ts): this account's raid battles; reward = the Caravan Trader once earned */
  private async raidInfo() {
    const env = this.env as AcctEnv, now = raidNow(this.env as any), s = raidSeason(now), day = raidDay(now);
    let rec = (await this.get<RaidRec>('raid')) || null;
    let reward = !!(await this.get<boolean>('raidReward'));
    // a month you played enough of: the reward is yours once the community defeated that month's boss (also after it ended)
    if (!reward && rec && rec.battles >= RAID_NEED && env.RAIDS) {
      try { const m: any = await (await raidStub(env as any).fetch(new Request('https://raid/state?n=' + rec.n))).json(); if (m && m.defeatedAt) { reward = true; await this.put('raidReward', true); } } catch { /* try again next time */ }
    }
    // shared milestones reached but not yet given to this player (they played a raid battle that month)
    let claimable = 0;
    if (rec && rec.battles >= 1 && (rec.ms || []).length < RAID_MILESTONES.length && env.RAIDS) {
      try { const m: any = await (await raidStub(env as any).fetch(new Request('https://raid/state?n=' + rec.n))).json(); claimable = RAID_MILESTONES.filter(x => m && m.dmg >= x.at && !(rec!.ms || []).includes(x.at)).length; } catch { /* try again next time */ }
    }
    const ms = rec && rec.n === s.n ? rec.ms || [] : [];
    if (rec && rec.n !== s.n) rec = null;   // a new month: count again
    const today = rec && rec.day === day ? rec.today : 0;
    return { open: s.open, n: s.n, left: s.open ? Math.max(0, RAID_PER_DAY - today) : 0, perDay: RAID_PER_DAY, battles: rec ? rec.battles : 0, need: RAID_NEED,
      running: !!(rec && rec.active && rec.day === day), trait: raidTrait(now), reward, rewardId: RAID_REWARD, ms, claimable };
  }
  /** this week's claims (a record from an older week counts as none) */
  private async weeklyInfo() {
    const now = raidNow(this.env as any), n = weekOf(now), rec = await this.get<WeeklyRec>('weekly');
    return { n, cl: rec && rec.n === n ? rec.cl : [], endsIn: weekEnd(n) - now };
  }
  /** the player list for the admin panel: name, level and when last seen (at most every 10 minutes per account) */
  private async listMe(auth: Auth, force = false) {
    const env = this.env as AcctEnv; if (!env.DIRECTORY) return;
    const at = (await this.get<number>('dirAt')) || 0; if (!force && Date.now() - at < 600_000) return;
    await this.put('dirAt', Date.now());
    let lv = 1; try { const s = await this.get<Save>('save'); const p = s ? JSON.parse(s.p) : null; if (p) lv = levelInfo(p.xp || 0).lv; } catch { /* no save yet */ }
    try { await dirStub(env).fetch(new Request('https://dir/put', { method: 'POST', body: JSON.stringify({ name: auth.name, lv, created: auth.created, last: Date.now() }) })); } catch (e) { console.error('[admin] player list not updated', e); }
  }
  private async me(auth: Auth) {
    const save = (await this.get<Save>('save')) || null;
    void this.listMe(auth);
    return { ok: true, admin: isAdminName(auth.name), name: auth.name, tz: auth.tz, save, hasRecovery: !!(await this.get<Recovery>('recovery')), plays: await this.plays(auth), red: (await this.get<number>('red')) || 0, lbu: (await this.get<string[]>('lbu')) || [], rs: await this.redSands(auth), raid: await this.raidInfo(), weekly: await this.weeklyInfo() };
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), op = url.pathname.replace(/^\/api\//, '');
    let body: any = {};
    if (req.method !== 'GET') { try { const t = await req.text(); if (t.length > MAX_SAVE + 4096) return err('Too much data', 413); body = t ? JSON.parse(t) : {}; } catch { return err('Bad request', 400); } }
    const auth = await this.get<Auth>('auth');

    // the server's own requests (admin panel, worker.ts handleAdmin). Players can't reach these: the game sends every
    // player request to /api/<op>, never to /int/
    if (url.pathname.startsWith('/int/')) return this.internal(url.pathname.slice(5), body, auth || null);

    if (op === 'register') {
      if (auth) return err('That name is already taken', 409);
      const name = cleanName(body.name), pass = body.pass;
      if (!name) return err('Pick a name of 3 to 16 letters or digits', 400);
      if (isAdminName(name)) {   // the reserved admin name: only with the setup code
        const want = (this.env as AcctEnv).ADMIN_SETUP_SHA || ADMIN_SETUP_SHA, code = typeof body.setup === 'string' ? body.setup.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
        if (!code) return json({ ok: false, code: 'setup', error: 'This name is reserved. Enter the admin setup code.' }, 403);
        if (!same(await sha('qala-admin:' + code), want)) return json({ ok: false, code: 'setup', error: 'Wrong setup code' }, 403);
      }
      if (typeof pass !== 'string' || pass.length < 6 || pass.length > 128) return err('The password needs at least 6 characters', 400);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const a: Auth = { salt: hex(salt), hash: await pbkdf2(pass, salt, ITER), iter: ITER, tz: validTz(body.tz), name, created: Date.now() };
      let initSave: string | null = null;
      if (typeof body.p === 'string' && body.p.length <= MAX_SAVE) {
        const v = validateSaveUpdate(null, body.p);
        if (!v.ok) return err(v.error || 'Bad save', 400);
        initSave = v.sanitized!;
      }
      await this.put('auth', a);
      if (initSave !== null) await this.put('save', { p: initSave, upd: Number(body.upd) || Date.now() } satisfies Save);
      if (body.plays && typeof body.plays.n === 'number' && body.plays.day === dayInfo(a.tz).day) await this.put('plays', { day: body.plays.day, n: Math.min(PLAYS_PER_DAY, Math.max(0, body.plays.n | 0)) } satisfies Plays);
      const recovery = await this.newRecovery();
      await this.listMe(a, true);
      return json({ ...(await this.me(a)), token: await this.newToken(), recovery });
    }
    if (!auth) return err('No account with that name', 404);

    // forgotten password: the recovery code sets a new password, signs out every device and is replaced by a new code
    if (op === 'recover' && req.method === 'POST') {
      const f = (await this.get<Fails>('rfails')) || { n: 0, until: 0 };
      if (f.until > Date.now()) return err('Too many wrong recovery codes. Try again in ' + Math.ceil((f.until - Date.now()) / 60_000) + ' minutes', 429);
      const rec = await this.get<Recovery>('recovery'), code = normRecovery(body.code);
      if (!rec) return err('This account has no recovery code', 404);
      if (typeof body.pass !== 'string' || body.pass.length < 6 || body.pass.length > 128) return err('The new password needs at least 6 characters', 400);
      f.n++; if (f.n >= REC_LOCK_AFTER) { f.n = 0; f.until = Date.now() + REC_LOCK_MS; }   // counted before the slow check (see login)
      await this.put('rfails', f);
      const ok = code.length === 12 && same(await pbkdf2(code, unhex(rec.salt), rec.iter), rec.hash);
      if (!ok) return err('Wrong name or recovery code', 401);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const a: Auth = { ...auth, salt: hex(salt), hash: await pbkdf2(body.pass, salt, ITER), iter: ITER };
      await this.put('auth', a); await this.put('tokens', []); await this.put('fails', { n: 0, until: 0 }); await this.put('rfails', { n: 0, until: 0 });
      const recovery = await this.newRecovery();
      return json({ ...(await this.me(a)), token: await this.newToken(), recovery });
    }

    if (op === 'login') {
      const f = (await this.get<Fails>('fails')) || { n: 0, until: 0 };
      if (f.until > Date.now()) return err('Too many wrong passwords. Try again in ' + Math.ceil((f.until - Date.now()) / 60_000) + ' minutes', 429);
      // the attempt is counted BEFORE the slow password check: attempts sent at the same moment can't all read the same count
      f.n++; if (f.n >= LOCK_AFTER) { f.n = 0; f.until = Date.now() + LOCK_MS; }
      await this.put('fails', f);
      const ok = typeof body.pass === 'string' && same(await pbkdf2(body.pass, unhex(auth.salt), auth.iter), auth.hash);
      if (!ok) return err('Wrong name or password', 401);
      await this.put('fails', { n: 0, until: 0 });
      return json({ ...(await this.me(auth)), token: await this.newToken() });
    }

    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!(await this.checkToken(tok))) return err('Please sign in again', 401);

    if (op === 'me' && req.method === 'GET') return json(await this.me(auth));
    if (op === 'save' && req.method === 'PUT') {
      if (typeof body.p !== 'string' || body.p.length > MAX_SAVE) return err('Bad save', 400);
      const upd = Number(body.upd) || 0, cur = await this.get<Save>('save');
      // an older copy (a second device that was offline) never overwrites newer progress
      if (cur && cur.upd > upd && !body.force) return json({ ok: false, stale: true, save: cur }, 409);
      // the admin changed this progress (stamp adm): a device that has not loaded that version yet gets it instead of overwriting it
      try { const was = JSON.parse(cur ? cur.p : 'null'), now = JSON.parse(body.p); if (was && was.adm && !(now && now.adm >= was.adm)) return json({ ok: false, stale: true, save: cur }, 409); } catch { /* checked below */ }
      const v = validateSaveUpdate(cur ? cur.p : null, body.p, isAdminName(auth.name));
      if (!v.ok) return err(v.error || 'Bad save', 400);
      await this.put('save', { p: v.sanitized!, upd } satisfies Save);
      void this.listMe(auth);
      return json({ ok: true, upd });
    }
    // battle log (../core/battlelog.ts): one entry per battle, the newest LOG_MAX are kept. For looking back only: it gives nothing
    if (op === 'log-add' && req.method === 'POST') {
      const recs = (Array.isArray(body.r) ? body.r.slice(0, 10) : []).map(cleanRecord).filter(Boolean) as BattleRec[];
      if (!recs.length) return err('Bad battle record', 400);
      for (const r of recs) await this.put('bl:' + String(Math.min(r.at, Date.now() + 86_400_000)).padStart(14, '0') + ':' + r.id, r);
      const keys = [...(await this.ctx.storage.list({ prefix: 'bl:' })).keys()];
      if (keys.length > LOG_MAX) await this.ctx.storage.delete(keys.slice(0, Math.min(128, keys.length - LOG_MAX)));
      return json({ ok: true, kept: Math.min(keys.length, LOG_MAX) });
    }
    if (op === 'logs' && req.method === 'GET') return json({ ok: true, logs: [...(await this.ctx.storage.list<BattleRec>({ prefix: 'bl:', reverse: true, limit: LOG_MAX })).values()] });
    if (op === 'play' && req.method === 'POST') {
      const p = await this.plays(auth);
      if (p.left <= 0) return json({ ok: false, error: 'No battles left today', plays: p }, 429);
      await this.put('plays', { day: p.day, n: p.n + 1 } satisfies Plays);
      return json({ ok: true, plays: { ...p, n: p.n + 1, left: p.left - 1 } });
    }
    if (op === 'raid-start' && req.method === 'POST') {
      const now = raidNow(this.env as any), s = raidSeason(now), day = raidDay(now);
      if (!s.open) return err(s.n < 0 ? 'The Monthly Raid has not started yet' : 'This month\'s raid week is over: the next one opens on the 21st', 403);
      const old = (await this.get<RaidRec>('raid')) || null, rec: RaidRec = old && old.n === s.n ? old : { n: s.n, battles: 0, day, today: 0, started: 0, active: false };
      if (rec.day !== day) { rec.day = day; rec.today = 0; }
      if (rec.today >= RAID_PER_DAY) return json({ ok: false, error: 'No raid battles left today', raid: await this.raidInfo() }, 429);
      rec.today++; rec.started = now; rec.active = true;   // the battle counts when it starts, so leaving early can't give extra tries
      await this.put('raid', rec);
      return json({ ok: true, trait: raidTrait(now), raid: await this.raidInfo() });
    }
    if (op === 'raid-claim' && req.method === 'POST') {   // give this player the shared milestones reached so far (each once)
      // the shared total comes first: a call to another object lets other requests in, so this player's record is read
      // and written only afterwards, with nothing in between (two claims at the same moment can't both pay out)
      const first = await this.get<RaidRec>('raid'), grants: { at: number; stars?: number; orbs?: number; red?: number }[] = [];
      const m: any = first && first.battles >= 1 ? await (await raidStub(this.env as any).fetch(new Request('https://raid/state?n=' + first.n))).json() : null;
      const rec = await this.get<RaidRec>('raid');
      if (m && rec && rec.n === first!.n && rec.battles >= 1) {
        const got = rec.ms || [];
        for (const x of RAID_MILESTONES) if (m && m.dmg >= x.at && !got.includes(x.at)) grants.push({ ...x });
        if (grants.length) {
          rec.ms = got.concat(grants.map(g => g.at)); await this.put('raid', rec);
          const red = grants.reduce((t, g) => t + (g.red || 0), 0); if (red) await this.put('red', ((await this.get<number>('red')) || 0) + red);
        }
      }
      return json({ ok: true, grants, red: (await this.get<number>('red')) || 0, raid: await this.raidInfo() });
    }
    if (op === 'raid-finish' && req.method === 'POST') {
      const now = raidNow(this.env as any), s = raidSeason(now), rec = await this.get<RaidRec>('raid');
      if (!rec || !rec.active || rec.n !== s.n) return err('No raid battle to finish', 409);
      if (now - rec.started < RAID_MIN_MS) return err('That raid battle was too short to count', 409);
      const dmg = Math.max(0, Math.min(RAID_MAX_DMG, Math.floor(Number(body.dmg) || 0)));   // anything above the most a battle can do is cut
      rec.active = false; rec.battles++;
      await this.put('raid', rec);
      let shared: any = null;
      try { shared = await (await raidStub(this.env as any).fetch(new Request('https://raid/add?n=' + s.n, { method: 'POST', body: JSON.stringify({ dmg }) }))).json(); } catch (e) { console.error('[raid] could not add damage', e); }
      return json({ ok: true, dmg, stars: raidStars(dmg), shared, raid: await this.raidInfo() });
    }
    if (op === 'rs-start' && req.method === 'POST') {
      const s = await this.redSands(auth);
      if (!s.open) return err('Red Sands opens at account level ' + RED_SANDS_LEVEL + ' with Ember Wadi cleared', 403);
      if (s.playedToday) return json({ ok: false, error: 'You already played Red Sands today', rs: s }, 409);
      await this.put('rs', { day: dayInfo(auth.tz).day, started: Date.now(), done: false, wave: 0, gained: 0 } satisfies RedSands);
      return json({ ok: true, rs: await this.redSands(auth) });
    }
    if (op === 'rs-finish' && req.method === 'POST') {
      const r = await this.get<RedSands>('rs');
      // a result kept on the phone (no signal at the end) may arrive after midnight: accepted up to 26 hours after the start
      if (!r || r.done || (r.day !== dayInfo(auth.tz).day && Date.now() - r.started > 26 * 3600e3)) return err('No Red Sands run to finish', 409);
      // the wave can't be higher than the fastest possible pace allows since the run started
      const most = Math.floor((Date.now() - r.started) / RS_MIN_MS_PER_WAVE) + 1;
      const wave = Math.max(0, Math.min(Math.floor(Number(body.wave) || 0), most));
      const gained = redOrbsFor(wave), red = ((await this.get<number>('red')) || 0) + gained;
      await this.put('red', red);
      await this.put('rs', { ...r, done: true, wave, gained } satisfies RedSands);
      return json({ ok: true, wave, gained, red, rs: await this.redSands(auth) });
    }
    if (op === 'weekly-claim' && req.method === 'POST') {   // one Weekly Challenge reward, once per week (progress is counted on the device)
      const now = raidNow(this.env as any), n = weekOf(now), k = Number(body.k);
      if (Number(body.n) !== n) return json({ ok: false, error: 'This week\'s challenges are over: new ones are waiting', weekly: await this.weeklyInfo() }, 409);
      if (!Number.isInteger(k) || k < 0 || k > BONUS) return err('Bad challenge', 400);
      const old = await this.get<WeeklyRec>('weekly'), rec: WeeklyRec = old && old.n === n ? old : { n, cl: [] };
      if (rec.cl.includes(k)) return json({ ok: false, error: 'Already claimed', weekly: await this.weeklyInfo() }, 409);
      if (k === BONUS && ![0, 1, 2].every(x => rec.cl.includes(x))) return json({ ok: false, error: 'Finish all three challenges first', weekly: await this.weeklyInfo() }, 409);
      // read and written with nothing in between, so two claims at the same moment can't both pay out
      rec.cl = rec.cl.concat(k); await this.put('weekly', rec);
      const r = WEEKLY_REWARDS[k];
      if (r.red) await this.put('red', ((await this.get<number>('red')) || 0) + r.red);
      return json({ ok: true, grant: r, red: (await this.get<number>('red')) || 0, weekly: await this.weeklyInfo() });
    }
    if (op === 'lb-unlock' && req.method === 'POST') {
      const id = String(body.id || ''); if (!LB_IDS.includes(id)) return err('That Mythic has no Limit Break', 400);
      const have = (await this.get<string[]>('lbu')) || []; if (have.includes(id)) return json({ ok: true, lbu: have, red: (await this.get<number>('red')) || 0 });
      // the Ink line levels as Ink Drop in the Armory
      let lv = 1; try { const s = await this.get<Save>('save'); const p = s ? JSON.parse(s.p) : null; lv = (p && p.lv && p.lv[id === 'ink3' ? 'ink1' : id]) || 1; } catch { /* no save */ }
      if (lv < 10) return err('Level this Mythic to 10 in the Armory first', 403);
      const red = (await this.get<number>('red')) || 0; if (red < LB_COST) return err('You need ' + LB_COST + ' red orbs (you have ' + red + ')', 403);
      const lbu = have.concat(id); await this.put('red', red - LB_COST); await this.put('lbu', lbu);
      return json({ ok: true, lbu, red: red - LB_COST });
    }
    if (op === 'recovery-new' && req.method === 'POST') return json({ ok: true, recovery: await this.newRecovery() });   // signed in: a new code (the old one stops working)
    if (op === 'logout' && req.method === 'POST') {
      const h = await sha(tok), list = ((await this.get<Tok[]>('tokens')) || []).filter(x => !same(x.h, h));
      await this.put('tokens', list);
      return json({ ok: true });
    }
    return err('Not found', 404);
  }

  /** what the admin panel may do to an account (called by handleAdmin after it checked the admin's sign-in) */
  private async internal(op: string, body: any, auth: Auth | null): Promise<Response> {
    if (!auth) return err('No account with that name', 404);
    if (op === 'refill') { await this.put('plays', { day: dayInfo(auth.tz).day, n: 0 } satisfies Plays); return json({ ok: true, plays: await this.plays(auth) }); }
    if (op === 'refill-raid') {   // today's raid battles back (this month's count of raid battles played stays)
      const now = raidNow(this.env as any), s = raidSeason(now), rec = await this.get<RaidRec>('raid');
      if (rec && rec.n === s.n) { rec.today = 0; rec.day = raidDay(now); rec.active = false; await this.put('raid', rec); }
      return json({ ok: true, raid: await this.raidInfo() });
    }
    if (op === 'set-pass') {   // a friend lost the password: a new one, every device signed out, wrong-password pauses cleared
      if (typeof body.pass !== 'string' || body.pass.length < 6 || body.pass.length > 128) return err('The new password needs at least 6 characters', 400);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      await this.put('auth', { ...auth, salt: hex(salt), hash: await pbkdf2(body.pass, salt, ITER), iter: ITER } satisfies Auth);
      await this.put('tokens', []); await this.put('fails', { n: 0, until: 0 }); await this.put('rfails', { n: 0, until: 0 });
      return json({ ok: true });
    }
    if (op === 'grant') {   // the admin's own account: red orbs and Limit Breaks (both kept on the server)
      if (!isAdminName(auth.name)) return err('Only for the admin account', 403);
      if (body.setRed != null) await this.put('red', Math.max(0, Math.min(1_000_000, Math.floor(Number(body.setRed) || 0))));   // the admin types the amount it wants
      const red = Math.max(0, Math.min(10_000, Math.floor(Number(body.red) || 0)));
      if (red) await this.put('red', ((await this.get<number>('red')) || 0) + red);
      if (body.lbu === 'all') await this.put('lbu', LB_IDS.slice());
      return json({ ok: true, red: (await this.get<number>('red')) || 0, lbu: (await this.get<string[]>('lbu')) || [] });
    }
    if (op === 'get') {   // a player's progress for the admin's editor
      const s = await this.get<Save>('save'); let p: any = {}; try { p = s ? JSON.parse(s.p) : {}; } catch { p = {}; }
      return json({ ok: true, name: auth.name, stars: p.stars || 0, gems: p.gems || 0, unlocked: p.unlocked || 1, level: levelInfo(p.xp || 0).lv, own: p.own || [], ach: Object.keys(p.ach || {}).filter(k => p.ach[k]),
        red: (await this.get<number>('red')) || 0, lbu: (await this.get<string[]>('lbu')) || [], allLb: LB_IDS, hasSave: !!s });
    }
    if (op === 'edit') {   // the admin sets a player's progress; the player's devices load it (see the adm stamp in op save)
      const s = await this.get<Save>('save'); let p: any; try { p = s ? JSON.parse(s.p) : null; } catch { p = null; }
      if (!p || typeof p !== 'object') p = { unlocked: 1, best: {}, stars: 0, lv: {}, pk: {}, own: [] };
      const int = (v: unknown, lo: number, hi: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null; };
      const stars = int(body.stars, 0, 1e9), gems = int(body.gems, 0, 1e7), unlocked = int(body.unlocked, 1, MAX_UNLOCKED), level = int(body.level, 1, MAX_LEVEL);
      if (stars != null) p.stars = stars;
      if (gems != null) p.gems = gems;
      if (unlocked != null) {   // fewer maps: the maps above it lose their records too, so nothing unlocks them again at once
        p.unlocked = unlocked; p.best = p.best || {}; p.fc = p.fc || {};
        for (let i = unlocked; i < MAX_UNLOCKED; i++) { delete p.best[i]; delete p.fc[i]; }   // maps unlock only by winning a battle, so this keeps them locked
      }
      if (level != null && levelInfo(p.xp || 0).lv !== level) p.xp = xpTotalFor(level);
      const ids = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[a-z0-9_]{1,24}$/.test(x)).slice(0, 200) : null;
      const myth = ids(body.myth), own = ids(body.own);
      const achAll = ids(body.achAll), ach = ids(body.ach);   // achievements: done or not (no orbs are paid for ticking one)
      if (achAll && ach) { p.ach = { ...(p.ach || {}) }; for (const k of achAll) delete p.ach[k]; for (const k of ach) if (achAll.includes(k)) p.ach[k] = 1; }
      if (myth && own) p.own = Array.from(new Set((p.own || []).filter((x: string) => !myth.includes(x)).concat(own.filter(x => myth.includes(x)))));
      p.upd = Date.now(); p.adm = Date.now();
      await this.put('save', { p: JSON.stringify(p), upd: p.upd } satisfies Save);
      const red = int(body.red, 0, 1e6); if (red != null) await this.put('red', red);
      const lbu = ids(body.lbu); if (lbu) await this.put('lbu', lbu.filter(x => LB_IDS.includes(x)));
      await this.listMe(auth, true);   // the players list shows the new level at once
      return json({ ok: true });
    }
    if (op === 'info') { await this.listMe(auth, true); return json({ ok: true, name: auth.name, plays: await this.plays(auth) }); }
    return err('Not found', 404);
  }
}

/* The player list (admin panel). One object holds name, level, created and last seen per account; accounts add
   themselves when they sign up, sign in, open the game or save (at most every 10 minutes). */
interface DirEntry { name: string; lv: number; created: number; last: number }
export class Directory extends DurableObject {
  async fetch(req: Request): Promise<Response> {
    const op = new URL(req.url).pathname;
    if (op === '/put' && req.method === 'POST') {
      const d: any = await req.json().catch(() => null), name = d && cleanName(d.name); if (!name) return err('Bad name', 400);
      const e: DirEntry = { name, lv: Math.max(1, Math.floor(Number(d.lv) || 1)), created: Number(d.created) || 0, last: Number(d.last) || Date.now() };
      await this.ctx.storage.put('p:' + nameKey(name), e); return json({ ok: true });
    }
    if (op === '/list') { const all = await this.ctx.storage.list<DirEntry>({ prefix: 'p:' }); return json({ ok: true, players: [...all.values()].sort((a, b) => b.last - a.last) }); }
    return err('Not found', 404);
  }
}
export const dirStub = (env: AcctEnv) => env.DIRECTORY!.get(env.DIRECTORY!.idFromName('players'));
const acctStub = (env: AcctEnv, name: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('acct:' + nameKey(name)));

/** /api/admin/<op>: only for the admin account, checked here with its own sign-in on every request */
export async function handleAdmin(req: Request, env: AcctEnv, op: string): Promise<Response> {
  let raw = req.headers.get('x-qala-acct'); try { raw = raw && decodeURIComponent(raw); } catch { raw = null; }
  const name = cleanName(raw); if (!name || !isAdminName(name)) return err('Not found', 404);
  const who = await acctStub(env, name).fetch(new Request('https://acct/api/me', { method: 'GET', headers: { authorization: req.headers.get('authorization') || '', 'x-qala-acct': name } }));
  const me: any = who.status === 200 ? await who.json().catch(() => null) : null;
  if (!me || !me.ok || !me.admin) return err('Not found', 404);
  const body: any = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const to = (n: unknown, path: string, b: unknown = {}) => { const t = cleanName(n); return t ? acctStub(env, t).fetch(new Request('https://acct/int/' + path, { method: 'POST', body: JSON.stringify(b) })) : Promise.resolve(err('Pick a player', 400)); };
  if (op === 'players' && req.method === 'GET') return env.DIRECTORY ? dirStub(env).fetch(new Request('https://dir/list')) : json({ ok: true, players: [] });
  if (op === 'refill' && req.method === 'POST') return to(body.player, 'refill');
  if (op === 'refill-raid' && req.method === 'POST') return to(body.player, 'refill-raid');
  if (op === 'player' && req.method === 'POST') return to(body.player, 'get');
  if (op === 'edit' && req.method === 'POST') return to(body.player, 'edit', body);
  if (op === 'set-pass' && req.method === 'POST') return to(body.player, 'set-pass', { pass: body.pass });
  if (op === 'grant' && req.method === 'POST') return to(name, 'grant', { red: body.red, setRed: body.setRed, lbu: body.lbu });
  return err('Not found', 404);
}

/** Routes /api/* to the right account. The account name travels in the body (sign-up, sign-in) or the x-qala-acct header. */
export async function handleApi(req: Request, env: AcctEnv): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (new URL(req.url).pathname.startsWith('/api/int')) return err('Not found', 404);   // the server's own requests only
  let raw: string | null = req.headers.get('x-qala-acct');
  let fwd = req;
  if (!raw && req.method === 'POST') {
    const t = await req.text();
    try { raw = JSON.parse(t).name; } catch { return err('Bad request', 400); }
    fwd = new Request(req.url, { method: req.method, headers: req.headers, body: t });
  } else if (raw) { try { raw = decodeURIComponent(raw); } catch { raw = null; } }
  const name = cleanName(raw);
  if (!name) return err('Pick a name of 3 to 16 letters or digits', 400);
  const stub = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('acct:' + nameKey(name)));
  return stub.fetch(fwd);
}
