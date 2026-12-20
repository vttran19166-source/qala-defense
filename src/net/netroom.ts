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
  /** close the connection as if the signal was lost; it reconnects by itself (tests) */
  drop?(hold?: number): void;
  /** send to one player only (no echo to this tab's own listeners) */
  emitTo?(peer: string, topic: string, data: any): Promise<void>;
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
      fetch(b + '/health', { cache: 'no-store', priority: 'high' })   // before the pictures that load at the same time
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

  /** this tab's private reconnect key: the server gives the same key the same player id, so a phone that was in the
      background or lost its signal returns as the same player (kept for the tab's lifetime, never shown to others) */
  const newKey = () => {
    const a = new Uint8Array(18); crypto.getRandomValues(a);
    const k = Array.from(a, x => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[x & 63]).join('');
    try { sessionStorage.setItem('qala.peerKey', k); } catch (e) { /* storage blocked: a key for this page only */ }
    void hold(k);
    return k;
  };
  /** hold the key for as long as this page lives (the browser frees it on close or reload); false: another tab holds it */
  function hold(k: string): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.locks) return Promise.resolve(true);   // old browser: the server's 'replaced' close sorts it out
    return new Promise(resolve => {
      navigator.locks.request('qala-peer-' + k, { ifAvailable: true }, lock => { resolve(!!lock); return lock ? new Promise<void>(() => { /* until the page goes */ }) : undefined; })
        .catch(e => { console.warn('[room] could not check for a duplicate tab', e); resolve(true); });
    });
  }
  let peerKey = (() => {
    let k = ''; try { k = sessionStorage.getItem('qala.peerKey') || ''; } catch (e) { /* storage blocked: a key for this page only */ }
    return /^[A-Za-z0-9_-]{16,64}$/.test(k) ? k : '';
  })();
  /** Settled before the first connection: true when this tab is the player its key belongs to. "Duplicate tab" copies the
      key, and connecting with it would take the player id (and the battle) away from the first tab, so a copy gets a key
      of its own. On a reload the old page can hold the key a moment longer: look again before calling it a copy. */
  const owner: Promise<boolean> = (async () => {
    if (!peerKey) { peerKey = newKey(); return true; }
    for (let i = 0; i < 6; i++) { if (await hold(peerKey)) return true; await new Promise(r => setTimeout(r, 150)); }
    peerKey = newKey(); return false;
  })();
  function makeRoom(name: string): Room {
    const b = base(), wsUrl = () => b.replace(/^http/, 'ws') + '/ws?room=' + encodeURIComponent(name) + '&k=' + peerKey;
    let ws: WebSocket | null = null, me: string | null = null, open = false, closed = false, tries = 0;
    let pres: Record<string, unknown> = {}, snap: readonly RoomPeer[] = Object.freeze([]);
    const peerL: ((c: PeersChange) => void)[] = [], connL: ((c: boolean) => void)[] = [], topicL: Record<string, ((e: RoomEvent) => void)[]> = {};
    const mk = (s: { peer: string; p?: Record<string, any>; t?: number }): RoomPeer => Object.freeze({ peer: s.peer, by: null, isMe: s.peer === me, sameTab: s.peer === me, kind: 'viewer', guest: false, presence: Object.freeze(s.p || {}), updatedAt: s.t });
    const setConn = (v: boolean) => { if (open !== v) { open = v; connL.forEach(f => { try { f(v); } catch (e) { console.error('[room] a connection listener failed', e); } }); } };
    function connect() {
      if (closed) return;
      try { ws = new WebSocket(wsUrl()); } catch (e) { return retry(); }
      ws.onmessage = ev => {
        let m: any; try { m = JSON.parse(ev.data); } catch (e) { return; }
        // anything that arrives shows the connection lives, also when the pong itself waits behind a queue of battle updates
        pongOk = true; if (pongT) { clearTimeout(pongT); pongT = null; }
        if (m.t === 'pong') return;
        if (m.t === 'hi') {
          clearTimeout(helloT);
          me = m.me; tries = 0; setConn(true);
          if (Object.keys(pres).length) ws!.send(JSON.stringify({ t: 'pres', p: pres, partial: false }));
        } else if (m.t === 'peers') {
          const before = snap; snap = Object.freeze(m.peers.map(mk));
          const byId = (id: string) => snap.find(p => p.peer === id) || { peer: id };
          // who left: what the server says, plus anyone missing from its new list (that message may have been missed)
          const left = new Set<string>(m.left || []); for (const p of before) if (!p.isMe && !snap.some(x => x.peer === p.peer)) left.add(p.peer);
          const c = { peers: snap, joined: (m.joined || []).map(byId), left: [...left].map(id => ({ peer: id })), updated: (m.updated || []).map(byId) };
          peerL.forEach(f => { try { f(c); } catch (e) { console.error('[room] a players listener failed', e); } });
        } else if (m.t === 'ev') {
          const e: RoomEvent = { topic: m.topic, data: m.data, peer: m.peer, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false };
          (topicL[m.topic] || []).slice().forEach(f => { try { f(e); } catch (er) { console.error('[room] a "' + m.topic + '" message handler failed', er); } });
        }
      };
      const mine = ws;
      // a phone can hang in 'connecting' for minutes: try again. One that did open is left to the heartbeat, because after a
      // frozen moment this timer can run before the greeting that is already waiting to be read
      const helloT = setTimeout(() => { if (ws !== mine || mine.readyState !== 0) return; ws = null; try { mine.close(); } catch (e) { /* already closed */ } setConn(false); retry(); }, 15000);
      ws.onclose = ev => {
        clearTimeout(helloT);
        if (ws !== mine) return;   // an older connection closing after a newer one opened
        // another tab took this tab's player id (a duplicated tab copies its key): carry on as a new player with a key of its own
        if (ev.code === 4001) { peerKey = newKey(); setConn(false); tries = 0; connect(); return; }
        setConn(false); retry();
      };
      ws.onerror = () => { try { mine.close(); } catch (e) { /* already closed */ } };
    }
    /** give up on the current connection now and open a new one (a dead connection can take minutes to report itself) */
    function reconnectNow() {
      if (closed) return;
      const old = ws; ws = null;   // its close event, whenever it comes, is ignored (ws !== mine)
      try { old && old.close(3000, 'reconnect'); } catch (e) { /* already closed */ }
      setConn(false); if (retryT) { clearTimeout(retryT); retryT = null; } tries = 0; connect();
    }
    // heartbeat: the server answers every ping with a pong. No pong in time means the connection died silently (a phone
    // that was in the background, a lost signal): open a new one instead of waiting for the phone to notice.
    let pongOk = true, pongT: ReturnType<typeof setTimeout> | null = null;
    const ping = (wait: number) => {
      if (!(ws && ws.readyState === 1)) return;
      pongOk = false; try { ws.send('{"t":"ping"}'); } catch (e) { return reconnectNow(); }
      if (pongT) clearTimeout(pongT);
      pongT = setTimeout(() => { pongT = null; if (!pongOk) reconnectNow(); }, wait);
    };
    let retryT: ReturnType<typeof setTimeout> | null = null;
    function retry() { if (closed) return; if (retryT) clearTimeout(retryT); const d = Math.min(8000, 500 * Math.pow(2, tries++)); retryT = setTimeout(() => { retryT = null; connect(); }, d); }
    // back from the background: a phone often kills the connection without telling the page, so check at once instead of
    // waiting for the next retry (or for a ping to fail)
    const onVisible = () => {
      if (closed || document.visibilityState !== 'visible') return;
      if (!ws || ws.readyState > 1) reconnectNow();
      else if (ws.readyState === 1) ping(4000);   // looks open: check it really is
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    const pingT = setInterval(() => { ping(10000); }, 25000);   // also one that opened but never got its greeting
    void owner.then(() => { if (!ws && !retryT) connect(); });
    const send = (o: object) => { if (!(ws && ws.readyState === 1)) return Promise.reject({ code: 'unavailable', message: 'not connected' }); ws!.send(JSON.stringify(o)); return Promise.resolve(); };
    return Object.freeze<Room>({
      name,
      emit: async (topic: string, data: any) => {
        await send({ t: 'ev', topic, data });
        const e: RoomEvent = { topic, data, peer: me, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false };
        (topicL[topic] || []).slice().forEach(f => { try { f(e); } catch (er) { console.error('[room] a "' + topic + '" message handler failed', er); } });
      },
      emitTo: (peer: string, topic: string, data: any) => send({ t: 'ev', topic, data, to: peer }),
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
      leave: async () => { closed = true; clearInterval(pingT); if (retryT) clearTimeout(retryT); if (pongT) clearTimeout(pongT); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible); setConn(false); try { ws && ws.close(1000, 'leave'); } catch (e) { /* already closed */ } },
      /** close the connection as if the signal was lost (it reconnects by itself): for tests */
      drop: (hold = 0) => {   // as if the signal was lost for `hold` ms
        const old = ws; ws = null; try { old && old.close(3000, 'drop'); } catch (e) { /* already closed */ }
        setConn(false); if (retryT) clearTimeout(retryT);
        retryT = setTimeout(() => { retryT = null; tries = 0; connect(); }, hold);
      }
    });
  }
  let lobby: Room | null = null;
  return { base, available, owner, lobby: (): Room => lobby || (lobby = makeRoom('lobby')) };
})();
