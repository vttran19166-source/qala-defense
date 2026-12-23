/* Battle log: one small record per finished battle, so past battles can be looked back at and used for balancing.
   Pure: no DOM, no storage (ui/battlelog.js keeps and shows them, server/accounts.ts stores them on the account). */
import { UNITS, isSwarm, modOf } from './data';
import type { Game } from './types';

export const LOG_MAX = 100;          // battles kept per account
export const LOG_BYTES = 12 * 1024;  // the biggest record the server takes

/** per player: unit id -> [damage dealt, raiders defeated] */
export type DmgTable = Record<string, [number, number]>;
export interface BattleRec {
  v: 1; id: string; /** when it ended (ms) */ at: number;
  mode: 'solo' | 'team' | 'raid' | 'redsands'; map: number; name: string;
  wave: number; waves: number; won: 0 | 1; why: string; /** battle seconds */ t: number;
  me: number; players: string[]; /** raiders that got past each field (team) */ leaks: number[];
  dmg: DmgTable[]; /** 1: this phone's own count (the host's never arrived) */ est?: 1;
  /** defenders on the field at the end: [player, unit id, copies, Inklings / Crystal level / falcons / marks] */ field: [number, string, number, number][];
  /** per player: battle upgrades (Common to Epic by coins, Mythic by gems, Recruit luck) */ up: [number, number, number][];
  /** the fullest the road got per wave, in % of its limit */ road: number[];
  /** the siege waves of this battle that were reached */ siege: number[];
}

const round3 = (v: number) => { if (!(v > 0)) return 0; const m = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 3); return Math.round(v / m) * m; };
/** the damage counted by the simulation, rounded to 4 digits (small to send and to store) */
export function packDmg(g: Game): DmgTable[] {
  return Array.from({ length: g.team ? g.names.length : 1 }, (_, p) => {
    const m = (g.dlog && g.dlog[p]) || {}, o: DmgTable = {};
    for (const [id, [d, k]] of Object.entries(m)) if (d >= 1 || k) o[id] = [round3(d), k];
    return o;
  });
}
export function makeRecord(g: Game & Record<string, any>, now: number, rnd = Math.random()): BattleRec {
  const L = g.L, team = !!g.team, host: DmgTable[] | undefined = g.dlogHost;
  const field = g.cells.map((c: any, i: number) => c && !c.rf ? [team ? c.by ?? modOf(i) : 0, UNITS[c.u].id, c.n, c.absorbed || c.pw || c.flk || c.st || 0] as [number, string, number, number] : null).filter(Boolean) as BattleRec['field'];
  const road = Array.from({ length: g.wave }, (_, k) => (g.roadPk && g.roadPk[k]) || 0).slice(-200);
  return {
    v: 1, id: now.toString(36) + '-' + Math.floor(rnd * 46656).toString(36).padStart(3, '0'), at: now,
    mode: g.rs ? 'redsands' : L.raid ? 'raid' : team ? 'team' : 'solo', map: g.li, name: L.name,
    wave: g.wave, waves: g.rs ? 0 : L.waves, won: g.won && !L.raid ? 1 : 0, why: g.won && !L.raid ? '' : g.reason || '', t: Math.round(g.t),
    me: team ? g.me || 0 : 0, players: team ? g.names.slice() : [], leaks: team ? g.leaks.slice() : [],
    dmg: host || packDmg(g), ...(g.mirror && !host ? { est: 1 as const } : {}),
    field, up: g.pl.map((S: any) => [S.up[0], S.up[1], S.rl]), road,
    siege: g.rs || L.raid ? [] : Array.from({ length: g.wave }, (_, k) => k + 1).filter(w => isSwarm(L, w))
  };
}

const num = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
const UID = /^[a-z0-9_]{1,24}$/;
/** the server's check: only a well-formed record is stored, and only its known fields */
export function cleanRecord(r: any): BattleRec | null {
  try {
    if (!r || r.v !== 1 || !/^[a-z0-9]{6,12}-[a-z0-9]{3}$/.test(r.id) || !num(r.at, 1e14) || !['solo', 'team', 'raid', 'redsands'].includes(r.mode)) return null;
    if (!num(r.map, 99) || !str(r.name, 40) || !num(r.wave, 9999) || !num(r.waves, 9999) || !str(r.why, 80) || !num(r.t, 1e6) || !num(r.me, 5)) return null;
    const list = (a: any, max: number, ok: (x: any) => boolean) => Array.isArray(a) && a.length <= max && a.every(ok);
    if (!list(r.players, 6, x => str(x, 24)) || !list(r.leaks, 6, x => num(x, 1e6)) || !list(r.road, 200, x => num(x, 1000)) || !list(r.siege, 40, x => num(x, 9999))) return null;
    if (!list(r.up, 6, x => list(x, 3, y => num(y, 999)) && x.length === 3)) return null;
    if (!list(r.field, 108, x => Array.isArray(x) && x.length === 4 && num(x[0], 5) && UID.test(x[1]) && num(x[2], 99) && num(x[3], 1e6))) return null;
    if (!list(r.dmg, 6, m => m && typeof m === 'object' && !Array.isArray(m) && Object.keys(m).length <= 80 && Object.entries(m).every(([k, x]: any) => UID.test(k) && Array.isArray(x) && x.length === 2 && num(x[0], 1e18) && num(x[1], 1e6)))) return null;
    const o: BattleRec = { v: 1, id: r.id, at: r.at, mode: r.mode, map: r.map, name: r.name, wave: r.wave, waves: r.waves, won: r.won ? 1 : 0, why: r.why, t: r.t, me: r.me, players: r.players, leaks: r.leaks, dmg: r.dmg, ...(r.est ? { est: 1 as const } : {}), field: r.field, up: r.up, road: r.road, siege: r.siege };
    return JSON.stringify(o).length <= LOG_BYTES ? o : null;
  } catch { return null; }
}

/** newest first, each battle once, at most LOG_MAX */
export function mergeLogs<T extends BattleRec>(a: T[], b: T[]): T[] {
  const m = new Map<string, T>(); for (const r of [...a, ...b]) if (!m.has(r.id)) m.set(r.id, r);
  return [...m.values()].sort((x, y) => y.at - x.at).slice(0, LOG_MAX);
}
const unitName = (id: string) => { const u = UNITS.find(q => q.id === id); return u ? u.name : id; };
export const short = (n: number) => n < 1000 ? String(Math.round(n)) : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'K' : n < 1e9 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M' : (n / 1e9).toFixed(1) + 'B';
export const clock = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
/** one player's defenders, the most damage first, each with its share of that player's damage */
export function ranking(r: BattleRec, p: number) {
  const all = Object.entries(r.dmg[p] || {}).map(([id, [d, k]]) => ({ id, name: unitName(id), dmg: d, kills: k })).sort((a, b) => b.dmg - a.dmg);
  const tot = all.reduce((t, x) => t + x.dmg, 0); return all.map(x => ({ ...x, share: tot ? x.dmg / tot : 0 }));
}
export const resultText = (r: BattleRec) => r.mode === 'raid' ? 'Raid ended' : r.mode === 'redsands' ? 'Wave ' + r.wave : r.won ? 'Won' : `Lost on wave ${r.wave} of ${r.waves}`;
/** plain text for the Copy button: readable, and complete enough to balance with */
export function recordText(r: BattleRec): string {
  const L = [`${new Date(r.at).toISOString().slice(0, 16).replace('T', ' ')} UTC | ${r.name} | ${r.mode}${r.players.length ? ' ' + r.players.length + 'p' : ''} | ${resultText(r)}${r.why ? ' (' + r.why + ')' : ''} | battle time ${clock(r.t)}${r.est ? ' | damage estimated on this phone' : ''}`];
  r.dmg.forEach((_, p) => {
    const who = r.players[p] || 'Me', up = r.up[p] || [0, 0, 0];
    L.push(`  ${who}: training ${up[0]}, gem training ${up[1]}, recruit luck ${up[2]}${r.leaks.length ? ', got past ' + (r.leaks[p] || 0) : ''}`);
    L.push('    damage: ' + (ranking(r, p).map(x => `${x.name} ${short(x.dmg)} (${Math.round(x.share * 100)}%, ${x.kills} defeated)`).join('; ') || 'none'));
    L.push('    field at the end: ' + (r.field.filter(f => f[0] === p).map(f => unitName(f[1]) + (f[2] > 1 ? ' x' + f[2] : '') + (f[3] ? ' [' + f[3] + ']' : '')).join(', ') || 'empty'));
  });
  L.push('  road fullest per wave %: ' + r.road.join(' ') + (r.siege.length ? ' | siege waves reached: ' + r.siege.join(', ') : ''));
  return L.join('\n');
}
