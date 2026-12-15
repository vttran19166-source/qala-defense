// Monthly Raid: the shared Raid Boss (rules in ../core/raid.ts). One Durable Object holds every month's total damage;
// accounts (accounts.ts) count each player's raid battles and send their damage here when a battle ends.
// GET /api/raid gives the public state for the main screen: the countdown and the shared health.
import { DurableObject } from 'cloudflare:workers';
import { RAID_HP, raidSeason } from '../core/raid';

interface Month { dmg: number; defeatedAt: number; battles: number }
export interface RaidEnv { RAIDS: DurableObjectNamespace<RaidStore>; RAID_SHIFT_MS?: string }
/** the raid clock: local tests can move it with the RAID_SHIFT_MS variable (never set on the live server) */
export const raidNow = (env: { RAID_SHIFT_MS?: string }) => Date.now() + (Number(env && env.RAID_SHIFT_MS) || 0);

const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export class RaidStore extends DurableObject {
  private async month(n: number): Promise<Month> { return (await this.ctx.storage.get<Month>('m:' + n)) || { dmg: 0, defeatedAt: 0, battles: 0 }; }
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), n = Math.floor(Number(url.searchParams.get('n')));
    if (!Number.isInteger(n) || n < 0) return json({ ok: false, error: 'Bad raid month' }, 400);
    if (url.pathname === '/add' && req.method === 'POST') {
      const body: any = await req.json().catch(() => ({})), add = Math.max(0, Number(body.dmg) || 0);
      const m = await this.month(n);
      m.battles++;
      if (!m.defeatedAt) { m.dmg = Math.min(RAID_HP, m.dmg + add); if (m.dmg >= RAID_HP) m.defeatedAt = Date.now(); }
      await this.ctx.storage.put('m:' + n, m);
      return json({ ok: true, ...m });
    }
    return json({ ok: true, ...(await this.month(n)) });
  }
}

/** the one RaidStore for the whole server */
export const raidStub = (env: RaidEnv) => env.RAIDS.get(env.RAIDS.idFromName('raid'));

/** the public raid state: countdown and shared health (no sign-in needed) */
export async function raidState(env: RaidEnv, now = raidNow(env)) {
  const s = raidSeason(now);
  const base = { ok: true, now, n: s.n, open: s.open, start: s.start, end: s.end, opensIn: s.opensIn, endsIn: s.endsIn, max: RAID_HP };
  if (!s.open) return { ...base, dmg: 0, left: RAID_HP, defeated: false, battles: 0 };
  const r = await raidStub(env).fetch(new Request('https://raid/state?n=' + s.n));
  const m: Month = await r.json();
  return { ...base, dmg: m.dmg, left: Math.max(0, RAID_HP - m.dmg), defeated: !!m.defeatedAt, defeatedAt: m.defeatedAt, battles: m.battles };
}
export async function handleRaid(req: Request, env: RaidEnv): Promise<Response> {
  if (req.method !== 'GET') return json({ ok: false, error: 'Use GET' }, 405);
  return json(await raidState(env));
}
