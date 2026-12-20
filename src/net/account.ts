// Player account on the game's own server (Cloudflare). Holds the sign-in for this device and talks to /api/*.
// Only used when the game is opened from the server; the claude.ai copy keeps using the claude.ai account save.
import { NETSRV } from './netroom';

export interface ServerPlays { day: string; n: number; left: number; max: number; resetIn: number }
export interface ServerSave { p: string; upd: number }
export interface RedSandsState { open: boolean; lv: number; doom: boolean; playedToday: boolean; running: boolean; wave: number; gained: number; resetIn: number }
export interface MeResult { ok: boolean; name: string; tz: string; save: ServerSave | null; plays: ServerPlays; red?: number; rs?: RedSandsState; token?: string; error?: string; stale?: boolean }

const KEY = 'qala.acct';
const BASE = () => (NETSRV as any).base ? (NETSRV as any).base() : location.origin;

function load(): { name: string; token: string } | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.name && s.token ? s : null; } catch (e) { return null; }
}

const OUTBOX = 'qala.outbox.v1';   // battle results waiting for a connection (ACCT.deliver)
export const ACCT = {
  cur: load(),
  /** true when this copy of the game runs from the server (accounts are possible here) */
  available(): Promise<boolean> { return NETSRV.available(); },
  signedIn(): boolean { return !!this.cur; },
  name(): string { return this.cur ? this.cur.name : ''; },
  plays: null as ServerPlays | null,
  red: 0,
  lbu: [] as string[],
  rs: null as RedSandsState | null,
  raid: null as any,
  weekly: null as { n: number; cl: number[]; endsIn: number } | null,   // Weekly Challenges: this week's claims (server: accounts.ts weeklyInfo)
  admin: false,   // the admin account (the server says so in every answer about this account; admin requests are checked there)
  hasRecovery: true,   // false: a signed-in account without a recovery code (the Account panel asks to make one)   // Monthly Raid: this account's raid battles and reward (server: accounts.ts raidInfo)
  rsAt: 0,
  playsAt: 0,
  lastSaved: 0,

  async call(method: string, op: string, body?: unknown): Promise<{ status: number; data: any }> {
    const h: Record<string, string> = { 'content-type': 'application/json' };
    if (this.cur) { h['x-qala-acct'] = encodeURIComponent(this.cur.name); h.authorization = 'Bearer ' + this.cur.token; }
    if (op === 'register' || op === 'login') { delete h['x-qala-acct']; delete h.authorization; }
    const r = await fetch(BASE() + '/api/' + op, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    let data: any = {}; try { data = await r.json(); } catch (e) { data = { ok: false, error: 'The server did not answer properly' }; }
    if (r.status === 401 && op !== 'login' && op !== 'register') this.forget();
    if (data && data.plays) this.setPlays(data.plays);
    if (data && typeof data.red === 'number') this.red = data.red;
    if (data && Array.isArray(data.lbu)) this.lbu = data.lbu;
    if (data && data.rs) { this.rs = data.rs; this.rsAt = Date.now(); }
    if (data && data.raid) this.raid = data.raid;
    if (data && data.weekly) this.weekly = data.weekly;
    if (data && typeof data.hasRecovery === 'boolean') this.hasRecovery = data.hasRecovery;
    if (data && typeof data.admin === 'boolean') this.admin = data.admin;
    if (data && data.recovery) this.hasRecovery = true;
    return { status: r.status, data };
  },
  setPlays(p: ServerPlays) { this.plays = p; this.playsAt = Date.now(); },
  /** milliseconds until the account's day resets */
  resetIn(): number { return this.plays ? Math.max(0, this.plays.resetIn - (Date.now() - this.playsAt)) : 0; },
  playsLeft(): number | null {
    if (!this.plays) return null;
    return this.resetIn() <= 0 ? this.plays.max : this.plays.left;
  },
  remember(name: string, token: string) { this.cur = { name, token }; try { localStorage.setItem(KEY, JSON.stringify(this.cur)); } catch (e) { console.warn('[storage] could not remember the sign-in on this device', e); } },
  forget() { this.admin = false; this.cur = null; this.plays = null; this.rs = null; this.red = 0; this.lbu = []; this.weekly = null; try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked: nothing to clear */ } },

  async register(name: string, pass: string, p: string, upd: number, plays: { day: string; n: number } | null, setup?: string): Promise<MeResult & { code?: string }> {
    const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'UTC'; } })();
    const { data } = await this.call('POST', 'register', { name, pass, tz, p, upd, plays, ...(setup ? { setup } : {}) });
    if (data.ok && data.token) this.remember(data.name, data.token);
    return data;
  },
  async login(name: string, pass: string): Promise<MeResult> {
    const { data } = await this.call('POST', 'login', { name, pass });
    if (data.ok && data.token) this.remember(data.name, data.token);
    return data;
  },
  /** forgotten password: name + recovery code + new password; answers with a new token and a new recovery code */
  async recover(name: string, code: string, pass: string): Promise<any> {
    const { data } = await this.call('POST', 'recover', { name, code, pass });
    if (data.ok && data.token) this.remember(data.name, data.token);
    return data;
  },
  /** admin panel requests (the server checks the admin sign-in on every one) */
  async adminCall(method: 'GET' | 'POST', op: string, body?: unknown): Promise<any> { const { data } = await this.call(method, 'admin/' + op, body); return data; },
  /** signed in: a new recovery code (the old one stops working) */
  async newRecovery(): Promise<any> { const { data } = await this.call('POST', 'recovery-new', { name: this.name() }); return data; },
  async me(): Promise<MeResult | null> {
    if (!this.cur) return null;
    const { status, data } = await this.call('GET', 'me');
    return status === 200 && data.ok ? data : null;
  },
  /** stores progress; answers 'stale' with the newer server copy when another device saved later */
  async save(p: string, upd: number): Promise<{ ok: boolean; stale?: ServerSave; error?: string }> {
    const { status, data } = await this.call('PUT', 'save', { name: this.name(), p, upd });
    if (status === 409 && data.save) return { ok: false, stale: data.save };
    if (data.ok) this.lastSaved = Date.now();
    return { ok: !!data.ok, error: data.error };
  },
  /** counts one battle on the server; false when today's battles are used up */
  async play(): Promise<{ ok: boolean; error?: string }> {
    const { data } = await this.call('POST', 'play', { name: this.name() });
    return { ok: !!data.ok, error: data.error };
  },
  /** Monthly Raid: the public state (countdown, shared health); no sign-in needed */
  async raidState(): Promise<any> { const r = await fetch(BASE() + '/api/raid', { cache: 'no-store' }); return r.json(); },
  /** starts a raid battle (2 a day); the answer carries this week's Raid Boss trait */
  async raidStart(): Promise<any> { await this.flushOutbox(); const { data } = await this.call('POST', 'raid-start', { name: this.name() }); return data; },
  /** reports the damage dealt to the Raid Boss; the server checks it and adds it to the shared total */
  async raidClaim(): Promise<any> { const { data } = await this.call('POST', 'raid-claim', { name: this.name() }); return data; },
  /** Weekly Challenges: claim reward k (0 easy, 1 medium, 2 hard, 3 the bonus) of week n; each once */
  async weeklyClaim(n: number, k: number): Promise<any> { const { data } = await this.call('POST', 'weekly-claim', { name: this.name(), n, k }); return data; },
  async raidFinish(dmg: number): Promise<any> { return this.deliver('raid-finish', { name: this.name(), dmg }); },
  /** starts today's Red Sands run on the server (once a day) */
  async rsStart(): Promise<{ ok: boolean; error?: string }> {
    await this.flushOutbox();
    const { data } = await this.call('POST', 'rs-start', { name: this.name() });
    return { ok: !!data.ok, error: data.error };
  },
  /** reports the wave reached; the server works out the red orbs */
  async rsFinish(wave: number): Promise<{ ok: boolean; gained?: number; red?: number; wave?: number; error?: string; queued?: boolean }> {
    return this.deliver('rs-finish', { name: this.name(), wave });
  },
  /* Outbox: a battle result that can't reach the server (no signal at the end of a battle, a phone in a lift) is kept on
     this phone and sent again when the signal is back (on opening the game, coming back to it, going online, every 30 s,
     and before the next raid or Red Sands start), so a finished Red Sands run or raid battle is never lost.
     Only a missing connection queues it; a refusal by the server is final. */
  async deliver(op: string, body: Record<string, unknown>): Promise<any> {
    try {
      const { status, data } = await this.call('POST', op, body);
      if (status < 500) return data;
    } catch (e) { console.warn('[account] ' + op + ' could not reach the server; kept on this phone', e); }
    this.queue(op, body);
    return { ok: false, queued: true, error: 'no connection (kept on this phone: it is sent when you are back online)' };
  },
  outbox(): { op: string; body: any; name: string; at: number }[] {
    try { const o = JSON.parse(localStorage.getItem(OUTBOX) || '[]'); return Array.isArray(o) ? o.filter(x => x && Date.now() - x.at < 48 * 3600e3) : []; } catch (e) { return []; }
  },
  queue(op: string, body: Record<string, unknown>) {
    const o = this.outbox().filter(x => !(x.op === op && x.name === this.name()));   // one result per kind: the newest
    o.push({ op, body, name: this.name(), at: Date.now() });
    try { localStorage.setItem(OUTBOX, JSON.stringify(o)); } catch (e) { console.warn('[storage] could not keep the result on this device', e); }
  },
  flushing: false,
  delivered: [] as ((op: string, data: any) => void)[],
  /** called when a kept result finally reached the server (the game adds the stars it earned) */
  onDelivered(f: (op: string, data: any) => void) { this.delivered.push(f); },
  async flushOutbox() {
    if (this.flushing || !this.signedIn()) return;
    const mine = this.outbox().filter(x => x.name === this.name()); if (!mine.length) return;
    this.flushing = true;
    try {
      for (const it of mine) {
        let r: { status: number; data: any } | null = null;
        try { r = await this.call('POST', it.op, it.body); } catch (e) { break; }   // still no signal: try again later
        if (r.status >= 500) break;
        const rest = this.outbox().filter(x => !(x.op === it.op && x.name === it.name && x.at === it.at));
        try { localStorage.setItem(OUTBOX, JSON.stringify(rest)); } catch (e) { /* storage blocked */ }
        if (r.data && r.data.ok) this.delivered.forEach(f => { try { f(it.op, r!.data); } catch (e) { console.error('[account] a delivery listener failed', e); } });
      }
    } finally { this.flushing = false; }
  },
  /** spends 50 red orbs on the server to unlock a Mythic's Limit Break for good */
  async lbUnlock(id: string): Promise<{ ok: boolean; error?: string }> {
    const { data } = await this.call('POST', 'lb-unlock', { name: this.name(), id });
    return { ok: !!data.ok, error: data.error };
  },
  async logout() { try { await this.call('POST', 'logout', { name: this.name() }); } catch (e) { console.warn('[account] the server did not hear the sign-out; signing out on this device anyway', e); } this.forget(); }
};

// send kept results whenever there is a chance the signal is back
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { ACCT.flushOutbox(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ACCT.flushOutbox(); });
  setInterval(() => { ACCT.flushOutbox(); }, 30000);
  setTimeout(() => { ACCT.flushOutbox(); }, 3000);
}
