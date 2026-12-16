// ---- Own multiplayer server (Cloudflare) ----
// Same interface as the claude.ai room (emit/on/presence/onPeers/onConnection/join/leave),
// so the team code works unchanged on either. Used when the game is opened from the server.
import { mergePresenceState } from './team-sync';
import { retryProbe } from './server-probe';
/** A room: who is here (peers + their presence) and named events between them. */
export interface RoomPeer { peer: string; by: null; isMe: boolean; sameTab: boolean; kind: 'viewer'; guest: boolean; presence: Record<string, any>; updatedAt?: number }
export interface RoomEvent { topic: string; data: any; peer: string | null; by: null; isMe: boolean; sameTab: boolean; kind: 'viewer'; guest: boolean }
export interface PeersChange { peers: readonly RoomPeer[]; joined: readonly any[]; left: any[]; updated: any[] }
export interface Room {
  name: string;
  emit(topic: string, data: any): Promise<void>;
  on(topic: string, f: (e: RoomEvent) => void): () => void;
  presence(patch: Record<string, any>): Promise<void>;
  peers(): readonly RoomPeer[];
  onPeers(f: (c: PeersChange) => void): () => void;
  connected(): boolean;
  onConnection(f: (c: boolean) => void): () => void;
  join(n: string): Promise<Room>;
  leave(): Promise<void>;
}

export const NETSRV = (() => {
  // Set this to the server address (e.g. 'https://qala-defense.NAME.workers.dev') to let the
  // claude.ai copy use it too. When the game is opened from the server itself, it is found automatically.
  const FIXED: string = (import.meta.env.VITE_TEAM_SERVER as string) || '';
  const onClaude = /(^|\.)claude\.ai$|claudeusercontent|claude\.site/.test(location.hostname);
  function base() {
    if (FIXED) return FIXED.replace(/\/$/, '');
    if (!onClaude && /^https?:$/.test(location.protocol)) return location.origin;
    return '';
  }
  // Cache success; retry transient failures on later checks.
  let probe: Promise<boolean> | null = null;
  function available(): Promise<boolean> {
    if (probe) return probe;
    const b = base();
    if (!b) return Promise.resolve(false);
    const check = () => new Promise<boolean>(resolve => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), 5000);
      // The server answers exactly 'ok'; other hosts may serve the game page (200) at this path.
      fetch(b + '/health', { cache: 'no-store' })
        .then(r => r.ok ? r.text() : '')
        .then(t => finish(t.trim() === 'ok'), () => finish(false));
    });
    const pending = retryProbe(check, 2, 250);
    probe = pending.then(ok => {
      if (!ok) probe = null;
      return ok;
    });
    return probe;
  }

  function makeRoom(name: string): Room {
    const b = base(), wsUrl = b.replace(/^http/, 'ws') + '/ws?room=' + encodeURIComponent(name);
    let ws: WebSocket | null = null, me: string | null = null, open = false, closed = false, tries = 0;
    let pres: Record<string, unknown> = {}, snap: readonly RoomPeer[] = Object.freeze([]);
    const peerL: ((c: PeersChange) => void)[] = [], connL: ((c: boolean) => void)[] = [], topicL: Record<string, ((e: RoomEvent) => void)[]> = {};
    const mk = (s: { peer: string; p?: Record<string, any>; t?: number }): RoomPeer => Object.freeze({ peer: s.peer, by: null, isMe: s.peer === me, sameTab: s.peer === me, kind: 'viewer', guest: false, presence: Object.freeze(s.p || {}), updatedAt: s.t });
    const setConn = (v: boolean) => { if (open !== v) { open = v; connL.forEach(f => { try { f(v); } catch (e) { console.error('[room] a connection listener failed', e); } }); } };
    function connect() {
      if (closed) return;
      try { ws = new WebSocket(wsUrl); } catch (e) { return retry(); }
      ws.onmessage = ev => {
        let m: any; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 'hi') {
          me = m.me; tries = 0; setConn(true);
          if (Object.keys(pres).length) ws!.send(JSON.stringify({ t: 'pres', p: pres, partial: false }));
        } else if (m.t === 'peers') {
          snap = Object.freeze(m.peers.map(mk));
          const byId = (id: string) => snap.find(p => p.peer === id) || { peer: id };
          const c = { peers: snap, joined: (m.joined || []).map(byId), left: (m.left || []).map((id: string) => ({ peer: id })), updated: (m.updated || []).map(byId) };
          peerL.forEach(f => { try { f(c); } catch (e) { console.error('[room] a players listener failed', e); } });
        } else if (m.t === 'ev') {
          const e: RoomEvent = { topic: m.topic, data: m.data, peer: m.peer, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false };
          (topicL[m.topic] || []).slice().forEach(f => { try { f(e); } catch (er) { console.error('[room] a "' + m.topic + '" message handler failed', er); } });
        }
      };
      ws.onclose = () => { setConn(false); retry(); };
      ws.onerror = () => { try { ws!.close(); } catch (e) { /* already closed */ } };
    }
    function retry() { if (closed) return; const d = Math.min(8000, 500 * Math.pow(2, tries++)); setTimeout(connect, d); }
    const pingT = setInterval(() => { if (open && ws && ws.readyState === 1) ws.send('{"t":"ping"}'); }, 25000);
    connect();
    const send = (o: object) => { if (!(ws && ws.readyState === 1)) return Promise.reject({ code: 'unavailable', message: 'not connected' }); ws!.send(JSON.stringify(o)); return Promise.resolve(); };
    return Object.freeze<Room>({
      name,
      emit: async (topic: string, data: any) => {
        await send({ t: 'ev', topic, data });
        const e: RoomEvent = { topic, data, peer: me, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false };
        (topicL[topic] || []).slice().forEach(f => { try { f(e); } catch (er) { console.error('[room] a "' + topic + '" message handler failed', er); } });
      },
      on: (topic: string, f: (e: RoomEvent) => void) => { (topicL[topic] = topicL[topic] || []).push(f); return () => { topicL[topic] = (topicL[topic] || []).filter(x => x !== f); }; },
      presence: async (patch: Record<string, any>) => {
        pres = mergePresenceState(pres, patch, true);
        if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'pres', p: patch, partial: true }));
      },
      peers: () => snap,
      onPeers: (f: (c: PeersChange) => void) => { peerL.push(f); setTimeout(() => f({ peers: snap, joined: snap, left: [], updated: [] }), 0); return () => { const i = peerL.indexOf(f); if (i >= 0) peerL.splice(i, 1); }; },
      connected: () => open,
      onConnection: (f: (c: boolean) => void) => { connL.push(f); setTimeout(() => f(open), 0); return () => { const i = connL.indexOf(f); if (i >= 0) connL.splice(i, 1); }; },
      join: async (n: string) => makeRoom(name + '.' + n),
      leave: async () => { closed = true; clearInterval(pingT); setConn(false); try { ws && ws.close(1000, 'leave'); } catch (e) { /* already closed */ } }
    });
  }
  let lobby: Room | null = null;
  return { base, available, lobby: (): Room => lobby || (lobby = makeRoom('lobby')) };
})();
