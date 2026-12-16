// Qal'a Defense server (Cloudflare Worker + Durable Objects).
// - Serves the game from ./public (static assets).
// - /api/*  player accounts and cloud saves (see accounts.ts).
// - /ws?room=<name>  opens a WebSocket to one room. Each room is a Durable Object.
// The server is a relay: it tracks who is in a room and what they share about
// themselves (presence), and passes game events between them. The host's browser
// still runs the battle, exactly like before.
import { DurableObject } from 'cloudflare:workers';
import { Account, handleApi } from './accounts';
import { ArtStore, handleArt } from './art';
import { RaidStore, handleRaid } from './raid';
import { mergePresenceState } from '../net/team-sync';
export { Account, ArtStore, RaidStore };

export interface Env { ROOMS: DurableObjectNamespace<Room>; ACCOUNTS: DurableObjectNamespace<Account>; ARTS: DurableObjectNamespace<ArtStore>; RAIDS: DurableObjectNamespace<RaidStore>; AI?: any; ASSETS: Fetcher }
interface PeerInfo { peer: string; p: Record<string, unknown>; t: number }

const MAX_MSG = 16 * 1024;        // bytes per incoming message
const MAX_PEERS = 40;             // per room (the lobby holds everyone online)
const ROOM_RE = /^[a-z0-9.\-]{1,48}$/;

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

  async fetch(_req: Request): Promise<Response> {
    if (this.ctx.getWebSockets().length >= MAX_PEERS) return new Response('Room full', { status: 503 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const peer = crypto.randomUUID().slice(0, 8);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ peer, p: {}, t: Date.now() } satisfies PeerInfo);
    server.send(JSON.stringify({ t: 'hi', me: peer }));
    this.broadcastPeers({ joined: [peer] });
    return new Response(null, { status: 101, webSocket: client });
  }

  peerList(): PeerInfo[] {
    return this.ctx.getWebSockets().map(ws => ws.deserializeAttachment() as PeerInfo | null).filter((x): x is PeerInfo => !!x);
  }

  broadcastPeers(change: { joined?: string[]; left?: string[]; updated?: string[] }) {
    const msg = JSON.stringify({ t: 'peers', peers: this.peerList(), ...change });
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(msg); } catch (e) { /* that player just left */ } }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MAX_MSG) return;
    let m: any; try { m = JSON.parse(raw); } catch (e) { return; }
    const me = ws.deserializeAttachment() as PeerInfo | null; if (!me) return;
    if (m.t === 'pres' && m.p && typeof m.p === 'object') {
      me.p = mergePresenceState(me.p, m.p, m.partial === true);
      me.t = Date.now();
      ws.serializeAttachment(me);
      this.broadcastPeers({ updated: [me.peer] });
    } else if (m.t === 'ev' && typeof m.topic === 'string' && m.topic.length < 24) {
      const out = JSON.stringify({ t: 'ev', topic: m.topic, data: m.data, peer: me.peer });
      for (const other of this.ctx.getWebSockets()) if (other !== ws) { try { other.send(out); } catch (e) { /* that player just left */ } }
    }
  }

  async webSocketClose(ws: WebSocket, code: number) { this.gone(ws); try { ws.close(code, 'bye'); } catch (e) { /* already closed */ } }
  async webSocketError(ws: WebSocket) { this.gone(ws); }
  gone(ws: WebSocket) {
    const me = ws.deserializeAttachment() as PeerInfo | null; if (!me) return;
    ws.serializeAttachment(null);
    this.broadcastPeers({ left: [me.peer] });
  }
}
