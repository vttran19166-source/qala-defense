// Player account on the game's own server (Cloudflare). Holds the sign-in for this device and talks to /api/*.
// Only used when the game is opened from the server; the claude.ai copy keeps using the claude.ai account save.
import { NETSRV } from './netroom';

export interface ServerPlays { day: string; n: number; left: number; max: number; resetIn: number }
export interface ServerSave { p: string; upd: number }
export interface MeResult { ok: boolean; name: string; tz: string; save: ServerSave | null; plays: ServerPlays; token?: string; error?: string; stale?: boolean }

const KEY = 'qala.acct';
const BASE = () => (NETSRV as any).base ? (NETSRV as any).base() : location.origin;

function load(): { name: string; token: string } | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.name && s.token ? s : null; } catch (e) { return null; }
}

export const ACCT = {
  cur: load(),
  /** true when this copy of the game runs from the server (accounts are possible here) */
  available(): Promise<boolean> { return NETSRV.available(); },
  signedIn(): boolean { return !!this.cur; },
  name(): string { return this.cur ? this.cur.name : ''; },
  plays: null as ServerPlays | null,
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
    return { status: r.status, data };
  },
  setPlays(p: ServerPlays) { this.plays = p; this.playsAt = Date.now(); },
  /** milliseconds until the account's day resets */
  resetIn(): number { return this.plays ? Math.max(0, this.plays.resetIn - (Date.now() - this.playsAt)) : 0; },
  playsLeft(): number | null {
    if (!this.plays) return null;
    return this.resetIn() <= 0 ? this.plays.max : this.plays.left;
  },
  remember(name: string, token: string) { this.cur = { name, token }; try { localStorage.setItem(KEY, JSON.stringify(this.cur)); } catch (e) {} },
  forget() { this.cur = null; this.plays = null; try { localStorage.removeItem(KEY); } catch (e) {} },

  async register(name: string, pass: string, p: string, upd: number, plays: { day: string; n: number } | null): Promise<MeResult> {
    const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'UTC'; } })();
    const { data } = await this.call('POST', 'register', { name, pass, tz, p, upd, plays });
    if (data.ok && data.token) this.remember(data.name, data.token);
    return data;
  },
  async login(name: string, pass: string): Promise<MeResult> {
    const { data } = await this.call('POST', 'login', { name, pass });
    if (data.ok && data.token) this.remember(data.name, data.token);
    return data;
  },
  async me(): Promise<MeResult | null> {
    if (!this.cur) return null;
    const { status, data } = await this.call('GET', 'me');
    return status === 200 && data.ok ? data : null;
  },
  /** stores progress; answers 'stale' with the newer server copy when another device saved later */
  async save(p: string, upd: number): Promise<{ ok: boolean; stale?: ServerSave }> {
    const { status, data } = await this.call('PUT', 'save', { name: this.name(), p, upd });
    if (status === 409 && data.save) return { ok: false, stale: data.save };
    if (data.ok) this.lastSaved = Date.now();
    return { ok: !!data.ok };
  },
  /** counts one battle on the server; false when today's battles are used up */
  async play(): Promise<{ ok: boolean; error?: string }> {
    const { data } = await this.call('POST', 'play', { name: this.name() });
    return { ok: !!data.ok, error: data.error };
  },
  async logout() { try { await this.call('POST', 'logout', { name: this.name() }); } catch (e) {} this.forget(); }
};
