// Qal'a Defense server (Cloudflare Worker + Durable Objects).
// - Serves the game from ./public (static assets).
// - /api/*  player accounts and cloud saves (see accounts.ts).
// - /ws?room=<name>  opens a WebSocket to one room. Each room is a Durable Object.
// The server is a relay: it tracks who is in a room and what they share about
// themselves (presence), and passes game events between them. The host's browser
// still runs the battle, exactly like before.
import { DurableObject } from 'cloudflare:workers';
import { Account, Directory, handleAdmin, handleApi } from './accounts';
import { ArtStore, handleArt } from './art';
import { RaidStore, handleRaid } from './raid';
import { mergePresenceState } from '../net/team-sync';
export { Account, ArtStore, RaidStore, Directory };

export interface Env { DIRECTORY: DurableObjectNamespace<Directory>; ADMIN_SETUP_SHA?: string; ROOMS: DurableObjectNamespace<Room>; ACCOUNTS: DurableObjectNamespace<Account>; ARTS: DurableObjectNamespace<ArtStore>; RAIDS: DurableObjectNamespace<RaidStore>; AI?: any; ASSETS: Fetcher }
interface PeerInfo { peer: string; p: Record<string, unknown>; t: number }

const MAX_MSG = 48 * 1024;        // bytes per incoming message (a six-player update with every roster is the largest)
const MAX_PEERS = 40;             // per room (the lobby holds everyone online)
const ROOM_RE = /^[a-z0-9.\-]{1,48}$/;
const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;   // a tab's private reconnect key (?k=): the same key always gets the same player id
/** a player id that only the holder of the key can claim (others see the id, never the key) */
async function peerFor(k: string) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('qala-peer:' + k))); return Array.from(d.slice(0, 4), x => x.toString(16).padStart(2, '0')).join(''); }
const REPLACED = 4001;   // close code for an older connection of the same tab: the client does not reconnect it

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const room = (url.searchParams.get('room') || '').toLowerCase();
      if (!ROOM_RE.test(room)) return new Response('Bad room name', { status: 400 });
      const stub = env.ROOMS.get(env.ROOMS.idFromName(room));
      return stub.fetch(req);
    }
    if (url.pathname === '/health') return new Response('ok');
    if (url.pathname.startsWith('/api/art/')) return handleArt(req, env as any, url.pathname.slice(9));
    if (url.pathname === '/api/raid') return handleRaid(req, env);   // Monthly Raid: countdown and shared health
    if (url.pathname.startsWith('/api/admin/')) return handleAdmin(req, env, url.pathname.slice(11));   // admin panel (checked inside)
    if (url.pathname.startsWith('/api/')) return handleApi(req, env);
    return env.ASSETS.fetch(req);
  }
};

export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Answer pings without waking the room up (keeps it free and cheap).
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }

  async fetch(req: Request): Promise<Response> {
    // A phone that went to the background (or lost its signal) comes back with the same key, so it gets its old player id
    // back: the team sees the same player return instead of a stranger. Its old connection, if still open, is closed quietly.
    const k = new URL(req.url).searchParams.get('k') || '';
    const peer = KEY_RE.test(k) ? await peerFor(k) : crypto.randomUUID().slice(0, 8);
    let p: Record<string, unknown> = {};
    for (const old of this.ctx.getWebSockets()) {
      const info = old.deserializeAttachment() as PeerInfo | null;
      if (!info || info.peer !== peer) continue;
      p = info.p; old.serializeAttachment(null);   // no 'left' for it: the same player is taking over
      try { old.close(REPLACED, 'replaced'); } catch (e) { /* already closed */ }
    }
    if (this.ctx.getWebSockets().length >= MAX_PEERS) return new Response('Room full', { status: 503 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ peer, p, t: Date.now() } satisfies PeerInfo);
    server.send(JSON.stringify({ t: 'hi', me: peer }));
    this.broadcastPeers({ joined: [peer] });
    return new Response(null, { status: 101, webSocket: client });
  }

  peerList(): PeerInfo[] {
    const seen = new Set<string>();   // one entry per player, even while an old connection of theirs is still closing
    return this.ctx.getWebSockets().map(ws => ws.deserializeAttachment() as PeerInfo | null).filter((x): x is PeerInfo => !!x && !seen.has(x.peer) && !!seen.add(x.peer));
  }

  broadcastPeers(change: { joined?: string[]; left?: string[]; updated?: string[] }) {
    const msg = JSON.stringify({ t: 'peers', peers: this.peerList(), ...change });
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(msg); } catch (e) { /* that player just left */ } }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MAX_MSG) { if (typeof raw === 'string') console.warn('[room] message too large, not passed on: ' + raw.length); return; }
    let m: any; try { m = JSON.parse(raw); } catch (e) { return; }
    const me = ws.deserializeAttachment() as PeerInfo | null; if (!me) return;
    if (m.t === 'pres' && m.p && typeof m.p === 'object') {
      me.p = mergePresenceState(me.p, m.p, m.partial === true);
      me.t = Date.now();
      ws.serializeAttachment(me);
      this.broadcastPeers({ updated: [me.peer] });
    } else if (m.t === 'ev' && typeof m.topic === 'string' && m.topic.length < 24) {
      // to: one player only (a guest's tap goes straight to the host); otherwise everyone else in the room
      const out = JSON.stringify({ t: 'ev', topic: m.topic, data: m.data, peer: me.peer }), to = typeof m.to === 'string' ? m.to : '';
      for (const other of this.ctx.getWebSockets()) {
        if (other === ws) continue;
        if (to) { const o = other.deserializeAttachment() as PeerInfo | null; if (!o || o.peer !== to) continue; }
        try { other.send(out); } catch (e) { /* that player just left */ }
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    this.gone(ws);
    // echo the close so the phone's side finishes closing at once; 1005 (no status) and 1006 can't be sent back, and a
    // close that was never answered left the phone stuck in 'closing' without reconnecting
    const c = code >= 3000 && code < 5000 || code === 1000 ? code : 1000;
    try { ws.close(c, 'bye'); } catch (e) { /* already closed */ }
  }
  async webSocketError(ws: WebSocket) { this.gone(ws); }
  gone(ws: WebSocket) {
    // a closed connection can lose its attachment: send the new list anyway, the players see from it who is missing
    const me = ws.deserializeAttachment() as PeerInfo | null;
    if (me) ws.serializeAttachment(null);
    this.broadcastPeers(me ? { left: [me.peer] } : {});
  }
}
