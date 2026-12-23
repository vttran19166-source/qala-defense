import { LOCK } from '../core/data';
import { packDmg } from '../core/battlelog';
import { LEVELS, RECIPES, UNITS, bossTraits, cellCenter, isBoss, makeGame, modOf, setLayout, siegeGate } from '../core/game';
import { RAID_BASE, RAID_TRAITS } from '../core/raid';
import { NETSRV } from './netroom';
import { ACCT } from './account';
import { levelInfo } from '../core/levels';
import { Shared } from '../state/shared';
import { TREE, closeSheets, fit, menu, pickResult, prog, roulResult, setTheme, show, sigOwned, spdLabel, useLocalProgress, waitForProgressReady } from '../ui/app.js';
import { $, srand, toast } from '../ui/dom.js';
import { animDiff } from '../ui/effects.js';
import { allTeamMetasReady, decodeTeamMeta, guestActionsEnabled, inspectTeamMeta, packTeamMeta, publishTeamMeta, slotForPeer } from './team-sync';
import { applyRecruitAcknowledgement, canQueueRecruit } from './recruit-request';
import { botStep } from '../core/bot';
import { isBot, MAX_SEATS, chooseGuests, distinctNames, missingStartAcknowledgements, resolveGuestStart, resolveSnapshotStart, unconfirmedSlots } from './team-start';

/* ==TEAM== daily plays, team lobby and networked play (host runs the game, guests follow its snapshots) */

// ---------- 5 plays a day per account (counted by the server); only without an account on this device ----------
const PLAYS = {
  max: 5, day: '', n: 0, doc: null,
  today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
  load() { try { const s = JSON.parse(localStorage.getItem('qala.plays') || '{}'); this.day = s.day || ''; this.n = s.n || 0; } catch (e) { console.warn('[storage] could not read saved data', e); } },
  left() {
    // signed in on the game's server: the account's count is the one that matters, on every device
    // per account, not per device: a friend signing in on a phone someone else already played on keeps their own 5
    const s = ACCT.signedIn() ? ACCT.playsLeft() : null; if (s != null) return s;
    return this.localLeft();
  },
  localLeft() { return this.day === this.today() ? Math.max(0, this.max - this.n) : this.max; },
  use() {
    const t = this.today(); if (this.day !== t) { this.day = t; this.n = 0; }
    this.n++;
    try { localStorage.setItem('qala.plays', JSON.stringify({ day: this.day, n: this.n })); } catch (e) { console.warn('[storage] could not save on this device', e); }
    if (this.doc) this.doc.set({ day: this.day, n: this.n }).catch(() => {});
    if (ACCT.signedIn() && ACCT.plays) {
      const p = ACCT.plays; if (ACCT.resetIn() <= 0) { p.left = p.max; p.n = 0; p.resetIn = 86400000; ACCT.playsAt = Date.now(); }
      p.left = Math.max(0, p.left - 1); p.n++;
      ACCT.play().then(r => { if (!r.ok && r.error) this.denied(); }).catch(e => console.warn('Battle count not sent', e));
    }
    renderPlays();
  },
  // the server says today's battles were already used (on another device): end a solo battle that just started
  denied() {
    renderPlays();
    const G = Shared.G;
    if (G && !G.team && !G.over && G.wave <= 2) { Shared.paused = true; G.over = true; G.reason = 'No battles left today'; toast('No battles left today on your account. New battles in ' + untilReset()); menu(); }
  },
  async link() {
    try {
      if (!window.claude || !window.claude.use) return;
      const user = await window.claude.use('user'), db = await window.claude.use('db'); if (!user || !db) return;
      const id = await user.id(); if (!id) return;
      this.doc = db.collection('data/users/' + id).doc('plays');
      const snap = await Promise.race([this.doc.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 10000))]);
      if (snap && snap.exists) { const d = snap.data(); if (d.day === this.today() && d.day === this.day) this.n = Math.max(this.n, d.n || 0); else if (d.day === this.today()) { this.day = d.day; this.n = d.n || 0; } renderPlays(); }
    } catch (e) { console.warn('[plays] could not sync today\'s battles with the cloud copy', e); }
  }
};
PLAYS.load(); PLAYS.link();
function untilReset() { const d = new Date(), m = ACCT.signedIn() && ACCT.plays ? ACCT.resetIn() : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d; const h = Math.floor(m / 3600000), mm = Math.floor(m % 3600000 / 60000); return h + 'h ' + mm + 'm'; }
function renderPlays() {
  const el = $('plays'); if (!el) return;
  const n = PLAYS.left();
  el.innerHTML = `<b>${n}/${PLAYS.max}</b> battles left today` + (n ? '' : ` · new battles in ${untilReset()}`);
  el.classList.toggle('none', !n);
  const m = $('mPlays'); if (m) m.textContent = n ? n + ' of ' + PLAYS.max + ' left today' : 'New battles in ' + untilReset();
}

// ---------- actions: solo and host apply them, guests send them to the host ----------
const RES_PENDING = -9;
const RES_REJECTED = -10;
function applyAct(g, p, type, a, b) {
  const mine = i => Number.isInteger(i) && i >= 0 && i < g.cells.length && modOf(i) === p;
  switch (type) {
    case 'r': return g.recruit(p);
    case 'b': return g.boost(p) ? 1 : -1;
    case 'u': return g.upgrade(a === 1 ? 1 : 0, p) ? 1 : -1;
    case 'l': return g.upRL(p) ? 1 : -1;
    case 'o': return [0, 1, 2].includes(a) ? g.roulette(a, p) : -2;
    case 'c': return RECIPES[a] ? g.craft(RECIPES[a], p) : -1;
    case 'm': return mine(a) ? g.merge(a) : -1;
    case 's': if (mine(a)) g.sell(a); return 1;
    case 'w': if (mine(a) && mine(b)) g.swap(a, b); return 1;
    case 'k': return mine(a) ? g.inkMerge(a) : -1;
    case 'a': return mine(a) ? g.act(a, Number.isInteger(b) ? b : undefined) : -1;
    case 'lb': return mine(a) ? g.limitBreak(a) : -1;
    case 'g': return mine(a) && Number.isInteger(b) ? g.gift(a, b) : -1;
    case 'rf': return mine(a) && Number.isInteger(b) ? g.send(a, b) : -1;
    case 'cf': return g.fireCannon(p);
    case 'tb': return mine(a) ? g.bond(a) : -1;
    case 'ct': return Number.isFinite(a) ? g.cannonTap(p, a / 1000) : -1;
    case 'h': return Number.isInteger(a) ? g.pick(a, p, Number.isInteger(b) ? b : undefined) : -1;
    case 'y': return g.setReady(p);
  }
  return -1;
}
function doAct(type, a, b) {
  if (NET.role === 'guest') {
    if (!NET.send(type, a, b)) return RES_REJECTED;
    if (SURE.has(type)) showNow(type, a, b);
    return RES_PENDING;
  }
  return applyAct(Shared.G, Shared.G.me, type, a, b);
}

/* Guest actions whose result is certain (no dice): sell, move, the two upgrades, recruit luck, 2x Power. They are carried
   out on the guest's own screen at once, with the same rules the host uses (applyAct), and laid again over every update
   from the host until the host reports it has handled them (res.a), so the screen never jumps back. Actions with a
   random result (recruit, roulette, merge, forging) still wait for the host. */
const SURE = new Set(['s', 'w', 'u', 'l', 'b']);
function showNow(type, a, b) {
  const G = Shared.G; if (!G) return;
  applyAct(G, G.me, type, a, b);
  NET.pend.push({ seq: NET.qseq, type, a, b, at: performance.now() });
}
/** lay the actions the host has not handled yet over its update (quietly: no second sound or effect) */
function relayPending(ack) {
  const G = Shared.G, now = performance.now();
  NET.pend = NET.pend.filter(p => p.seq > ack && now - p.at < ACT_WAIT);
  for (const p of NET.pend) { const ne = G.events.length, nf = G.fx.length; applyAct(G, G.me, p.type, p.a, p.b); G.events.length = ne; G.fx.length = nf; }
}
// ---------- compact encodings for the network (every message must stay under 4 KB) ----------
const sig = x => +(+x).toPrecision(3);
const TEAM_UNIT_IDS = UNITS.map(u => u.id);
const teamPerkKeys = () => TREE.flatMap(b => b.nodes.map(n => n.k));
function packMeta() { return packTeamMeta(prog, ACCT.lbu, TEAM_UNIT_IDS, teamPerkKeys(), sigOwned()); }
function unpackMeta(m, name) { return decodeTeamMeta(m, name, TEAM_UNIT_IDS, teamPerkKeys()); }
const metaReady = m => inspectTeamMeta(m, TEAM_UNIT_IDS.length, teamPerkKeys().length).state === 'ready';
function packCells(g) { return g.cells.map(c => c ? trimZeros([c.u, c.n, c.mana | 0, Math.ceil(c.actCd || 0), c.sword || 0, c.pw || 0, c.st || 0, c.tf || 0, Math.ceil(c.away || 0), c.rf ? c.rf.p + 1 : 0, c.rf ? Math.ceil(c.rf.t) : 0, (c.bond ? 1 : 0) + (c.lit ? 2 : 0), c.serveWave == null ? -1 : c.serveWave, c.cr || 0, c.flk || 0, c.absorbed || 0, c.sws || 0, UNITS[c.u].stack ? c.pk || 0 : 0, c.tn || 0, c.tk || 0, c.tz || 0, ...(UNITS[c.u].heads ? [g.triLv || 1, c.by || 0] : [])]) : 0); }   // Tri-Crown Dragon: his level and who closed the bond
/** zeros at the end of a list say nothing: leave them out of the message (the reader takes 0 for a missing value) */
function trimZeros(a) { let n = a.length; while (n > 13 && !a[n - 1]) n--; return n === a.length ? a : a.slice(0, n); }
/* Effects that start on the host only: the Worldbreaker's fracture, the Dune Emperor's warriors, the Prism Crystal Dragon's
   crystals. Teammates get their place and time with every update and draw them; what they do to raiders is the host's business. */
const castUnit = id => UNITS.find(u => u.id === id), CASTS = ['fracture', 'army', 'bloom'], CAST_BY = ['breaker_x', 'wanderer_x', 'jewel_x'];
function packCasts(g) {   // [kind, seconds left, player, what: raider id | places of the warriors | place and quarters filled (-1: burst) of each crystal, count]
  return g.casts.filter(s => CASTS.includes(s.k)).slice(0, 6).map(s => { const t = +s.t.toFixed(1);
    return s.k === 'army' ? [1, t, s.p, s.list.map(w => Math.round(w.d))] : s.k === 'bloom' ? [2, t, s.p, s.list.flatMap(c => [Math.round(c.d), c.quiet ? -2 : c.gone ? -1 : Math.round(c.ch * 4)]), s.sp] : [0, t, s.p, s.e.id, s.n]; });
}
function applyCasts(G, list) {
  const mine = G.casts.filter(s => s.net), keep = [];
  for (const [kind, t, p, x, n] of list || []) {
    let s = mine.find(q => q.p === p && q.k === CASTS[kind] && !keep.includes(q) && (kind !== 1 || q.list.length === x.length) && (kind !== 2 || q.list[0].d === x[0]));
    if (!s) {
      const u = castUnit(CAST_BY[kind]), k = CASTS[kind];
      s = kind === 1 ? { k, d: u.act.t, u, dmg: 0, list: x.map(v => ({ d: v, cd: 0.5, a: 0 })) } : kind === 2 ? { k, d: u.ult.dur + 3, u, dmg: 0, age: 0, list: Array.from({ length: x.length / 2 }, (_, q) => ({ d: x[q * 2], ch: 0 })) } : { k, d: u.act.t, u, left: 0, n: 0 };
      Object.assign(s, { net: 1, p, m: p, tick: 0 }); G.casts.push(s);
    }
    s.t = t + 0.3;
    if (kind === 1) x.forEach((v, k) => { const w = s.list[k]; w.d = Math.abs(v - w.d) < 40 ? w.d + (v - w.d) * 0.5 : v; });
    else if (kind === 2) s.list.forEach((c, k) => { const q = x[k * 2 + 1]; if (q >= 0) c.ch = q / 4; else if (!c.gone) { c.gone = 1; if (q > -2) G.bloomFx(c, k, n); } });
    else { s.n = n; s.e = G.enemies.find(e => e.id === x) || s.e; if (s.e) { s.pos = s.e.d; s.e.trapT = 0.5; } }
    if (kind || s.e) keep.push(s);
  }
  G.casts = G.casts.filter(s => !s.net || keep.includes(s));
}
function packEnemy(e) { return [e.id || 0, Math.round(e.d), sig(e.hp), sig(e.max), (e.boss ? 1 : 0) | ((e.kind & 3) << 1) | (e.v << 3) | (e.kind === 4 ? 512 : 0) | (e.stunT > 0 ? 16 : 0) | (e.slowT > 0 ? 32 : 0) | (e.burnT > 0 ? 64 : 0) | (e.brkT > 0 ? 128 : 0) | (e.cls === 'v' ? 256 : 0) | (e.split ? 1024 : 0) | (e.mini ? 2048 : 0) | (e.sh === 'p' ? 4096 : e.sh === 's' ? 8192 : 0), Math.round(e.spd)]; }

// ---------- the platform room: asked for at load, so tapping Create or Join never waits on it ----------
// state: checking -> ready | none. 'slow' means still checking after a few seconds (it can take a minute to say no).
/** how long the team waits for a player whose connection dropped (phone in the background, signal lost) */
/** guest actions that change a tile: one at a time per tile until the host has handled it */
const TILE_ACTS = new Set(['s', 'm', 'k', 'lb', 'tb', 'g', 'rf']);
/** the longest a guest waits for the host to handle an action before it may tap again (an answer can get lost) */
const ACT_WAIT = 4000;
const RECONNECT_WAIT = 120000;
/** how long the host waits for every player to confirm a new battle, and a guest for the battle to begin */
const START_WAIT = 20000, BEGIN_WAIT = 30000;
const ROOM = { R: null, state: 'checking', conn: false, peers: [], err: '', wait: null, tries: 0 };
ROOM.wait = new Promise(done => {
  const hook = R => {
    ROOM.R = R || null; ROOM.state = R ? 'ready' : 'none';
    if (R) {
      // the admin changed someone's progress: that player's open game fetches it now (anyone may send this; it only re-reads the player's own save)
      try { R.on('progsync', m => { const n = m && m.data && m.data.name; if (typeof n === 'string') window.dispatchEvent(new CustomEvent('qala:progsync', { detail: n })); }); } catch (e) { console.warn('[team] progress refresh signal not heard', e); }
      try {
        R.onConnection(c => { ROOM.conn = c; teamStatus(); }, e => { ROOM.err = e.code; ROOM.state = 'none'; teamStatus(); });
        R.onPeers(ch => { ROOM.peers = ch.peers; teamStatus(); }, e => { ROOM.err = e.code; ROOM.state = 'none'; teamStatus(); });
      } catch (e) { console.warn('[team] could not watch the lobby connection', e); }
      lobbyPresence();
    }
    teamStatus(); done(ROOM.R);
  };
  // 1) our own server, when the game is opened from it (or a server address is set)
  const first = () => NETSRV.available().then(ok => { if (ok) { ROOM.srv = true; hook(NETSRV.lobby()); } else ask(); });
  const ask = () => {
    if (!(window.claude && window.claude.use) && NETSRV.base()) {   // our own server was too slow to answer (weak signal, a busy phone): keep asking, never give up until a reload
      ROOM.srv = true; ROOM.state = 'slow'; teamStatus(); return setTimeout(first, 2000);
    }
    if (!(window.claude && window.claude.use)) { if (++ROOM.tries < 20) return setTimeout(ask, 500); ROOM.state = 'none'; teamStatus(); return done(null); }
    let pr; try { pr = window.claude.use('room'); } catch (e) { pr = Promise.resolve(null); }
    Promise.resolve(pr).then(R => {
      ROOM.R = R || null; ROOM.state = R ? 'ready' : 'none';
      if (R) {
        try {
          R.onConnection(c => { ROOM.conn = c; teamStatus(); }, e => { ROOM.err = e.code; ROOM.state = 'none'; teamStatus(); });
          R.onPeers(ch => { ROOM.peers = ch.peers; teamStatus(); }, e => { ROOM.err = e.code; ROOM.state = 'none'; teamStatus(); });
        } catch (e) { console.warn('[team] could not watch the lobby connection', e); }
        lobbyPresence();
      }
      teamStatus(); done(ROOM.R);
    }).catch(() => { ROOM.state = 'none'; teamStatus(); done(null); });
  };
  setTimeout(first, 0);
  setTimeout(() => { if (ROOM.state === 'checking') { ROOM.state = 'slow'; teamStatus(); } }, 6000);
});
// what everyone with the game open sees about me: my name, and my team code while I host one in its lobby
/** raid battles this account has left today (0 when not signed in or outside the raid week) */
const raidLeft = () => ACCT.signedIn() && ACCT.raid && ACCT.raid.open ? ACCT.raid.left || 0 : 0;
function lobbyPresence() {
  if (!ROOM.R) return;
  const host = NET.role === 'host' && NET.room && !(Shared.G && Shared.G.team && !Shared.G.over);
  ROOM.R.presence({ nm: NET.name(), lv: levelInfo(prog.xp).lv, team: host ? NET.code : null, pl: PLAYS.left() }).catch(() => {});
}
// players with the game open right now (other tabs and devices), and the teams waiting for players
const lobbyOthers = () => ROOM.peers.filter(p => !p.sameTab && p.kind === 'viewer');
function teamStatus() {
  const el = $('tmStat'); if (!el) return;
  if (ROOM.srv) $('tmNote').textContent = 'Everyone opens this same website at the same time. The host\'s screen runs the battle, so the host should keep the game open.';
  const others = lobbyOthers();
  let cls = '', txt = '';
  if (ROOM.state === 'checking') txt = 'Connecting to team play…';
  else if (ROOM.state === 'slow' && ROOM.srv) { cls = 'warn'; txt = 'Still connecting to the team server…'; }
  else if (ROOM.state === 'slow') { cls = 'warn'; txt = 'Still connecting… Team play needs the game opened on claude.ai while signed in.'; }
  else if (ROOM.state === 'none') { cls = 'bad'; txt = 'Team play can\'t connect here' + (ROOM.err ? ' (' + ROOM.err + ')' : '') + '. Open the game on claude.ai in a web browser, signed in. Friends must be invited to the game by name in Share: someone who only has the public link can play alone but can\'t join a team.'; }
  else if (!ROOM.conn) { cls = 'warn'; txt = ROOM.srv ? 'Connecting to the team server…' : 'Reconnecting…'; }
  else { cls = 'ok'; txt = 'Online · ' + (others.length ? others.length + (others.length === 1 ? ' other player has' : ' other players have') + ' the game open' : 'no one else has the game open right now'); }
  el.className = 'tmstat ' + cls; el.textContent = txt;
  // open teams you can join with one tap
  const box = $('tmOpen'); if (!box) return;
  const teams = NET.room ? [] : others.filter(p => p.presence && typeof p.presence.team === 'string' && /^[a-z0-9]{4}$/.test(p.presence.team));
  const html = teams.map(p => `<button class="big team" data-join="${esc(p.presence.team)}">Join ${esc(String(p.presence.nm || 'a friend').slice(0, 12))}'s team</button>`).join('');
  if (box._html !== html) { box._html = html; box.innerHTML = html; }   // only rebuild when the list changes, so a tap is never lost
  box.hidden = !teams.length;
}

// ---------- the network ----------
const NET = {
  role: null, room: null, code: '', peers: [], slots: [], gid: '', seq: 0, lastSnap: 0, lastStart: 0, startMsg: null, finalSnap: false,
  q: [], qseq: 0, lastSeq: {}, res: {}, hostPeer: null, chunks: {}, pendingRoul: null, pendingRoulAt: 0, pendingRecruit: null, unsub: [],
  tileLock: {}, pend: [], qT: null,   // guest: tiles with an action on its way, and sells shown before the host confirms them
  connected: false, everConnected: false, recoveryRequired: false, lastMeta: '',
  // a battle being started: prepared on the screen but paused and not counted until every player confirmed it (startTick)
  bots: 0, botT: 0,   // admin: bot players the host adds in the lobby (core/bot.ts)
  starting: null, counted: false, cancelled: '', joinOrder: new Map(), silent: new Set(), skip: new Set(),
  lostT: null, autoPaused: false, hostAwayT: null, away: {}, quit: {}, lastSnapAt: 0, rejoinGid: '',   // reconnecting (see lostConnection, rejoinTeam)
  async api() { if (ROOM.R) return ROOM.R; if (ROOM.state === 'none') return null; return Promise.race([ROOM.wait, new Promise(r => setTimeout(() => r(null), 12000))]); },
  name() { if (ACCT.signedIn() && ACCT.name()) return ACCT.name().slice(0, 12); return ($('tmName').value || '').trim().slice(0, 12) || 'Player'; },   // signed in: always your account name
  actionsAvailable() { return this.role !== 'guest' || guestActionsEnabled(this.connected, this.recoveryRequired); },
  /* A phone that goes to the background (another app, the screen off) or loses its signal drops its connection. It comes
     back as the same player (netroom.ts: a private reconnect key keeps its player id), so the team waits for it for up to
     RECONNECT_WAIT instead of ending the battle: the host's battle pauses while the host is away, guests keep playing
     while another guest is away. Only after the wait does the battle end (host or own connection) or go on without them. */
  lostConnection() {
    if (this.starting || this.lostT || !Shared.G || !Shared.G.team || Shared.G.over) return;
    if (this.role === 'host' && !Shared.paused) { Shared.paused = true; this.autoPaused = true; }   // nobody can see it: wait for the team
    toast('Connection lost: reconnecting… The battle waits up to 2 minutes.');
    this.lostT = setTimeout(() => {
      this.lostT = null;
      if (this.connected || !Shared.G || !Shared.G.team || Shared.G.over) return;
      Shared.G.won = false; Shared.G.over = true; Shared.G.reason = 'Team connection lost';
      if (this.autoPaused) { this.autoPaused = false; Shared.paused = false; }   // let the battle end properly
    }, RECONNECT_WAIT);
  },
  reconnected() {
    if (this.lostT) { clearTimeout(this.lostT); this.lostT = null; }
    if (this.autoPaused) { this.autoPaused = false; Shared.paused = false; }
    this.lastSnap = 0;   // host: send the team the current state at once
    if (!this.starting && Shared.G && Shared.G.team && !Shared.G.over) toast('Reconnected: the battle goes on');
  },
  /** guest: the host's connection dropped; wait for them, with the battle paused (it runs on the host's phone) */
  hostAway(quiet) {
    if (this.starting || this.hostAwayT || !Shared.G || !Shared.G.team || Shared.G.over) return;
    if (!Shared.paused) { Shared.paused = true; this.autoPaused = true; }
    toast(quiet ? 'Waiting for the host: their game stopped (another app open?). Up to 2 minutes' : 'The host lost connection: waiting for them (up to 2 minutes)');
    this.hostAwayT = setTimeout(() => {
      this.hostAwayT = null;
      if (!Shared.G || !Shared.G.team || Shared.G.over) return;
      Shared.G.over = true; Shared.G.reason = 'The host left the battle';
      if (this.autoPaused) { this.autoPaused = false; Shared.paused = false; }
    }, RECONNECT_WAIT);
  },
  hostBack() {
    if (!this.hostAwayT) return;
    clearTimeout(this.hostAwayT); this.hostAwayT = null;
    if (this.autoPaused && !this.lostT) { this.autoPaused = false; Shared.paused = false; }
    toast('The host is back: the battle goes on');
  },
  clearWaits() {
    if (this.lostT) clearTimeout(this.lostT); if (this.hostAwayT) clearTimeout(this.hostAwayT);
    for (const k in this.away) clearTimeout(this.away[k]);
    this.lostT = this.hostAwayT = null; this.away = {}; this.quit = {}; this.autoPaused = false; this.lastSnapAt = 0;
  },
  refreshMeta() {
    if (!this.room) return Promise.resolve(false);
    const meta = packMeta(), fingerprint = JSON.stringify(meta);
    if (fingerprint === this.lastMeta) return Promise.resolve(true);
    this.lastMeta = fingerprint;
    return publishTeamMeta(this.room, meta, TEAM_UNIT_IDS.length, teamPerkKeys().length).catch(e => {
      if (this.lastMeta === fingerprint) this.lastMeta = '';
      console.warn('Team metadata sync failed', e);
      tmMsg('Could not sync your roster. Leave and rejoin before starting a team battle.');
      return false;
    });
  },
  async open(code, host) {
    if (!await waitForProgressReady()) { useLocalProgress(); toast('Your online save did not answer; joining with this phone\'s progress.'); }   // never block a join on the account server
    const initialMeta = packMeta();
    if (!metaReady(initialMeta)) { tmMsg('Account progression is incomplete. Team play is waiting for a valid roster.'); return false; }
    const R = await this.api();
    if (!R) { teamStatus(); tmMsg(ROOM.state === 'none' ? 'Team play is not available in this view (see above).' : 'Team play did not answer yet. Wait a moment and try again.'); return false; }
    try { this.room = await R.join('qala-' + code); } catch (e) { const c = e && e.code; tmMsg(c === 'not_permitted' ? 'Your access to this game does not allow team rooms. Ask the owner to invite you by name in Share.' : 'Could not open the team room (' + (c || 'error') + '). Try again in a moment.'); return false; }
    this.hostPeer = null; this.gid = ''; this.startMsg = null; this.slots = [];   // nothing from an earlier team: its host is not this team's host
    this.bots = 0; this.starting = null; this.counted = false; this.joinOrder = new Map(); this.silent = new Set(); this.skip = new Set();
    this.code = code; this.role = host ? 'host' : 'guest'; this.q = []; this.qseq = 0; this.tileLock = {}; this.pend = []; this.pendingRoul = null; this.lastSeq = {}; this.res = {}; this.chunks = {}; this.pendingRecruit = null;
    this.connected = this.room.connected(); this.everConnected = false; this.recoveryRequired = false; this.lastMeta = JSON.stringify(initialMeta);
    try { localStorage.setItem('qala.name', this.name()); } catch (e) { console.warn('[storage] could not save on this device', e); }
    // Subscribe before publishing presence: the host may start as soon as this peer appears.
    this.unsub.push(this.room.onConnection(connected => {
      this.connected = connected;
      const live = Shared.G && Shared.G.team && !Shared.G.over;
      if (connected) { if (this.everConnected && live) this.reconnected(); this.everConnected = true; }
      else if (this.everConnected && live) this.lostConnection();
    }));
    this.unsub.push(this.room.onPeers(ch => { this.peers = ch.peers; this.onPeers(ch); }));
    this.unsub.push(this.room.on('start', m => this.onStart(m)));
    this.unsub.push(this.room.on('snap', m => this.onSnap(m)));
    this.unsub.push(this.room.on('act', m => {   // a guest's tap, sent straight to the host: handled and answered at once
      if (this.role !== 'host' || !Shared.G || !Shared.G.team || Shared.G.over || !m.data || m.data.gid !== this.gid) return;
      const slot = slotForPeer(this.slots, m.peer); if (slot <= 0) return;
      if (this.takeGuestAction(m.peer, slot, m.data.it)) this.answerNow();
    }));
    this.unsub.push(this.room.on('quit', m => { if (this.role === 'host' && m.data && m.data.gid === this.gid) { const s = slotForPeer(this.slots, m.peer); if (s > 0) { if (this.starting) this.abortStart(this.startMsg.names[s] + ' left the team.'); else this.quit[s] = true; } } }));
    // a guest that cannot take part says why, so the host does not wait for nothing
    this.unsub.push(this.room.on('no', m => { if (this.role === 'host' && this.starting && m.data && m.data.gid === this.gid) { const s = slotForPeer(this.slots, m.peer); if (s > 0) this.abortStart(this.startMsg.names[s] + ' ' + String(m.data.why || 'cannot join this battle').slice(0, 80) + '.'); } }));
    this.unsub.push(this.room.on('cancel', m => {
      if (this.role !== 'guest' || !m.data || !m.data.gid || (this.hostPeer && m.peer !== this.hostPeer)) return;
      this.cancelled = m.data.gid;
      if (this.starting && m.data.gid === this.gid) this.abortStart(String(m.data.why || 'The host cancelled the start.').slice(0, 120));
    }));
    this.unsub.push(this.room.on('bye', m => { if (this.starting && this.role === 'guest' && m.data && m.data.gid === this.gid) { this.abortStart('The host left the team.'); return; } if (this.role === 'guest' && Shared.G && Shared.G.team && !Shared.G.over && m.data && m.data.gid === this.gid) { Shared.G.over = true; Shared.G.won = !!m.data.wn; Shared.G.reason = m.data.o ? m.data.rs : 'The host ended the battle'; } }));   // the bye carries the result, so a guest who missed the last snapshot still gets the win
    try { await this.room.presence({ nm: this.name(), lv: levelInfo(prog.xp).lv, host: host ? 1 : 0, mt: initialMeta, pl: PLAYS.left(), rl: raidLeft(), si: ACCT.signedIn() ? 1 : 0, st: 'lobby', q: [] }); }
    catch (e) {
      tmMsg('Could not join the team room (' + (e && e.code || 'error') + ').');
      for (const u of this.unsub) try { u(); } catch (e2) { /* the room is already closed */ }
      this.unsub = [];
      try { await this.room.leave(); } catch (e2) { /* the room is already closed */ }
      this.room = null; this.role = null; return false;
    }
    renderLobby(); lobbyPresence(); teamStatus();
    return true;
  },
  async leave() {
    const room = this.room, role = this.role, gid = this.gid, G = Shared.G, unsub = this.unsub;
    // let go of the team first, then say goodbye: a new team opened meanwhile must not be touched by this one's end
    this.clearWaits(); forgetTeamSession(); this.rejoinGid = ''; this.starting = null; this.unsub = [];
    this.room = null; this.role = null; this.gid = ''; this.hostPeer = null; this.peers = [];
    this.connected = false; this.everConnected = false; this.recoveryRequired = false; this.lastMeta = '';
    renderStarting(); renderLobby(); lobbyPresence(); teamStatus();
    for (const u of unsub) try { u(); } catch (e) { /* the room is already closed */ }
    if (!room) return;
    try {
      if (role === 'guest' && gid && G && G.team && !G.over) await room.emit('quit', { gid });
      if (role === 'host' && gid) await room.emit('bye', { gid, o: G && G.over ? 1 : 0, wn: G && G.won ? 1 : 0, rs: G && G.reason || '' });
    } catch (e) { /* not connected: the others wait, then go on */ }
    try { await room.leave(); } catch (e) { /* the room is already closed */ }
  },
  /** the battle is over: the host sends the result (and again, or a guest may never see the end), then everyone leaves.
      Only this battle's room: the player may already be in the next team when the timers run. */
  finishBattle() {
    const room = this.room; if (!room) return;
    const mine = f => () => { if (this.room === room) f(); };
    if (this.role === 'host') { const fin = mine(() => { this.finalSnap = true; this.lastSnap = 0; this.hostTick(performance.now()); this.finalSnap = false; }); fin(); setTimeout(fin, 500); setTimeout(fin, 1000); }
    setTimeout(mine(() => this.leave()), 1500);
  },
  others() { return this.peers.filter(p => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.nm); },
  /** who gets the two guest seats (see chooseGuests): by player id, so two friends with the same name both play */
  pickGuests() { return chooseGuests(this.others().filter(p => !this.skip.has(p.peer)), p => metaReady(p.presence.mt), this.joinOrder, this.silent, MAX_SEATS - 1 - this.bots); },
  me() { return this.peers.find(p => p.sameTab); },
  onPeers(ch) {
    for (const p of this.others()) if (!this.joinOrder.has(p.peer)) this.joinOrder.set(p.peer, this.joinOrder.size);
    for (const p of [...(ch.joined || []), ...(ch.updated || [])]) { this.silent.delete(p.peer); this.skip.delete(p.peer); }   // a sign of life
    renderLobby();
    if (this.starting) { this.startTick(); return; }   // startTick sees who is missing
    if (!Shared.G || !Shared.G.team || Shared.G.over) return;
    if (this.role === 'guest') {
      if (ch.left.some(p => p.peer === this.hostPeer)) this.hostAway();
      else if (this.hostAwayT && ch.peers.some(p => p.peer === this.hostPeer)) this.hostBack();   // the same player id: the host is back
    }
    if (this.role === 'host') {
      for (const p of ch.left) {
        const s = slotForPeer(this.slots, p.peer); if (s <= 0) continue;
        if (this.quit[s]) { toast(Shared.G.names[s] + ' left the battle. Their defenders keep fighting on their own.'); continue; }
        if (this.away[s]) continue;
        toast(Shared.G.names[s] + ' lost connection: waiting for them (up to 2 minutes)');
        this.away[s] = setTimeout(() => { delete this.away[s]; if (Shared.G && Shared.G.team && !Shared.G.over) toast(Shared.G.names[s] + ' did not come back. Their defenders keep fighting on their own.'); }, RECONNECT_WAIT);
      }
      for (const p of ch.joined) {
        const s = slotForPeer(this.slots, p.peer);   // the same player id as before: the same player, back in their own slot
        if (s > 0 && this.away[s]) { clearTimeout(this.away[s]); delete this.away[s]; this.lastSnap = 0; toast(Shared.G.names[s] + ' is back!'); }
      }
    }
  },
  // ----- host side -----
  async start(li) {
    if (this.starting || this.role !== 'host' || !this.room) return;
    if (!this.connected || !this.me()) return tmMsg('Reconnecting to the team server. Try again in a moment.');
    const raid = li === 'raid';   // team Monthly Raid: uses everyone's raid battles, not the 5 normal battles
    const guests = this.pickGuests();
    if (!guests.length && !this.bots) return tmMsg('Wait for at least one friend to join with your code.');
    if (raid && this.bots) return tmMsg('Bots can\'t play the Monthly Raid. Remove them or pick a normal map.');
    const syncing = guests.find(p => !metaReady(p.presence.mt));
    if (syncing) return tmMsg('Waiting for ' + String(syncing.presence.nm || 'a player').slice(0, 12) + ' to sync account progress.');
    if (raid) {
      if (guests.length > 2) return tmMsg('The Monthly Raid is for up to 3 players. Choose a normal map to play with ' + (guests.length + 1) + '.');
      if (!ACCT.signedIn()) return tmMsg('Sign in to play the Monthly Raid.');
      if (raidLeft() <= 0) return tmMsg('You have no raid battles left today.');
      const out = guests.find(p => !(p.presence.si && p.presence.rl > 0));
      if (out) return tmMsg(String(out.presence.nm || 'A player').slice(0, 12) + (out.presence.si ? ' has no raid battles left today.' : ' must sign in to play the raid.'));
    } else {
      const tired = guests.find(p => !(p.presence.pl > 0));
      if (tired) return tmMsg(String(tired.presence.nm).slice(0, 12) + ' has no battles left today.');
      if (PLAYS.left() <= 0) return tmMsg('You have no battles left today.');
    }
    const me = this.me();
    const bots = Array.from({ length: this.bots }, (_, k) => k + 1);   // bots play with the host's roster
    const slots = [me.peer].concat(guests.map(p => p.peer), bots.map(k => 'bot:' + k));
    const names = distinctNames([this.name()].concat(guests.map(p => String(p.presence.nm || 'Friend')), bots.map(k => 'Bot ' + k)));
    const metas = [packMeta()].concat(guests.map(p => p.presence.mt || {}), bots.map(() => packMeta()));
    if (!allTeamMetasReady(metas, TEAM_UNIT_IDS.length, teamPerkKeys().length)) return tmMsg('Team roster synchronization is incomplete. Wait for every player to finish syncing.');
    let raidOpt = null;
    if (raid) {   // everyone's raid battle only counts once the whole team is in (commitStart)
      if (!RAID_TRAITS.includes(ACCT.raid.trait)) return tmMsg('Could not read this week\'s Raid Boss. Try again in a moment.');
      raidOpt = { trait: ACCT.raid.trait }; li = RAID_BASE;
    }
    this.slots = slots;
    this.gid = Math.random().toString(36).slice(2, 8);
    const seed = (Math.random() * 1e9) | 0;
    this.startMsg = { gid: this.gid, li, seed, slots: this.slots, names, metas, ...(raidOpt ? { raid: raidOpt } : {}) };
    this.lastSeq = {}; this.res = {}; this.seq = 0;
    if (!beginTeamGame(this.startMsg, 0)) { this.gid = ''; this.startMsg = null; return tmMsg('The team roster could not be initialized. Please sync and try again.'); }
    this.room.emit('start', this.startMsg).catch(e => console.warn('[team] start not sent yet, trying again', e));
    this.lastStart = performance.now();
  },
  /* ---- starting a battle together ----
     1. The host fixes the roster (battle id, player id per slot) and sends 'start', again every second to whoever has
        not answered. Everyone prepares the battle, paused; it is not counted yet.
     2. Each guest confirms the battle id and its slot in its profile (presence), or says why it cannot play ('no').
     3. Only when every guest has confirmed does the host's battle run and count. Its first update tells the guests to
        run and count theirs. If someone does not confirm in time, the start is cancelled for all, naming who is missing.
     A message over a WebSocket says nothing about whether the other game really started, so only step 2 counts. */
  startTick() {
    const S = this.starting; if (!S) return;
    const now = performance.now();
    if (this.role === 'guest') { if (now - S.at > BEGIN_WAIT) this.abortStart('The battle did not begin. Wait for the host to start again.'); return; }
    if (S.busy) return;
    const open = unconfirmedSlots(this.slots, this.peers, this.gid), key = open.join() + this.connected;
    if (S.key !== key) { S.key = key; S.open = open; renderStarting(); }
    if (!open.length && this.connected) { this.commitStart(); return; }
    if (now - S.at > START_WAIT) {
      if (!this.connected) { this.abortStart('Your connection dropped during the start. Try again.'); return; }
      for (const s of open) this.silent.add(this.slots[s]);
      this.abortStart(open.map(s => this.startMsg.names[s]).join(' and ') + ' did not connect. Try again, or leave them out. If it keeps happening, ask them to reload the game.');
    } else if (now - this.lastStart > 1000) { this.lastStart = now; this.room.emit('start', this.startMsg).catch(() => { /* not connected: the next try sends it */ }); }
  },
  /** the battle runs and counts from here (host: everyone confirmed; guest: the host's first update arrived) */
  async commitStart() {
    const S = this.starting, G = Shared.G; if (!S || S.busy) return;
    const raid = !!(G.L && G.L.raid), gid = this.gid;
    if (raid && this.role === 'host') {
      S.busy = true;
      const r = await ACCT.raidStart().catch(e => { console.warn('[raid] team raid start failed', e); return null; });
      if (this.starting !== S) return;   // cancelled meanwhile
      if (!r || !r.ok) { this.abortStart((r && r.error) || 'Could not start the raid (no connection).'); return; }
      Shared.raidGid = gid; Shared.raidCounted = true;
    } else if (raid) {   // a guest: this battle is one of my raid battles today
      if (Shared.raidGid !== gid) {
        Shared.raidGid = gid; Shared.raidCounted = null;
        ACCT.raidStart().then(r => { Shared.raidCounted = !!(r && r.ok); if (!Shared.raidCounted) toast('Your raid damage will not count: ' + ((r && r.error) || 'no connection')); })
          .catch(e => { Shared.raidCounted = false; console.warn('[raid] team raid start failed', e); toast('Your raid damage will not count: no connection'); });
      }
    } else PLAYS.use();
    this.starting = null; this.counted = true; this.lastSnap = 0; this.lastSnapAt = performance.now();
    Shared.paused = false; renderStarting(); keepTeamSession();
    toast((raid ? 'Team raid! +20% damage together. You hold the ' : 'Team battle! You hold the ') + ZONENAME(G.me, G.NP).toLowerCase());
  },
  /** the start did not work out: back to the lobby with the reason, nothing counted, ready to try again */
  abortStart(why) {
    if (!this.starting) return;
    const gid = this.gid;
    if (this.role === 'host' && this.room) this.room.emit('cancel', { gid, why }).catch(() => { /* not connected: the guests stop waiting by themselves */ });
    this.starting = null; this.gid = ''; this.startMsg = null; this.slots = []; this.hostPeer = null;
    this.clearWaits(); forgetTeamSession();
    if (this.role === 'guest' && this.room) this.room.presence({ gid: null, slot: null, st: 'lobby' }).catch(() => { /* sent again on reconnect */ });
    Shared.G.over = true; Shared.paused = true;   // as on the start screen: nothing runs
    renderStarting(); menu(); renderLobby(); lobbyPresence(); show('team'); tmMsg(why);
  },
  /** host: carry out one action of the guest in `slot`, once (actions are numbered; anything already seen is skipped) */
  takeGuestAction(peer, slot, it) {
    if (!Array.isArray(it) || !(it[0] > (this.lastSeq[peer] || 0))) return false;
    this.lastSeq[peer] = it[0];
    const r = applyAct(Shared.G, slot, String(it[1]), it[2], it[3]), R = this.res[slot] || (this.res[slot] = {});
    if (it[1] === 'o') R.o = [it[0], r]; if (it[1] === 'r') R.r = [it[0], r];
    if (it[1] === 'h' && r !== -1) R.h = [it[0], r >= 0 && Shared.G.cells[r] ? UNITS[Shared.G.cells[r].u].id : '-'];
    R.a = it[0];   // the last action handled: the guest drops what it showed in advance up to here
    return true;
  },
  /** host: send the battle now (a guest is waiting for the answer to a tap), at most every 40 ms */
  answerNow() {
    const now = performance.now();
    if (now - this.lastSnap >= 40) { this.lastSnap = 0; this.hostTick(now); } else this.lastSnap = Math.min(this.lastSnap, now - 260);
  },
  hostTick(now) {
    if (this.role !== 'host' || this.starting || !this.connected || !Shared.G || !Shared.G.team || (Shared.G.over && !this.finalSnap)) return;   // finalSnap: the result after the end
    if (Shared.G.over && performance.now() - this.lastSnap < 300 && this.lastSnap) return;
    // bots play their fields (twice a second); the host's game is the battle, so everyone sees them in the updates
    if (!Shared.G.over && now - this.botT > 500) { this.botT = now; this.slots.forEach((peer, s) => { if (isBot(peer)) botStep(Shared.G, s); }); }
    // read guests' queued actions from their presence
    for (const peer of this.peers) {
      if (peer.sameTab) continue;
      const slot = slotForPeer(this.slots, peer.peer); if (slot <= 0) continue;
      const pr = peer.presence || {}; if (pr.gid !== this.gid) continue;
      const q = Array.isArray(pr.q) ? pr.q : [];
      for (const it of q) this.takeGuestAction(peer.peer, slot, it);   // the backup route: actions also arrive directly ('act')
    }
    // keep announcing the start until every guest has picked it up
    const missing = missingStartAcknowledgements(this.slots, this.peers, this.gid);
    if (missing && now - this.lastStart > 2000) { this.lastStart = now; this.room.emit('start', this.startMsg).catch(() => {}); }
    // the start (every player's roster: the biggest part) rides along only while someone still needs it, and every 3 s
    // for a guest coming back after a reload; the other updates stay small and quick
    const withStart = !!missing || now - (this.lastStIn || 0) > 3000 || !!this.finalSnap;
    if (now - this.lastSnap < 300) return;
    this.lastSnap = now; this.seq++;
    const E = Shared.G.enemies.filter(e => e.hp > 0).map(packEnemy), first = E.splice(0, 45), rest = [];
    while (E.length) rest.push(E.splice(0, 95));
    const head = { gid: this.gid, sx: Shared.speed, ...(Shared.G.raidDmgP ? { rdm: Shared.G.raidDmgP.map(v => Math.round(v)) } : {}),   /* rd is the Ready flags */ fg: Shared.G.pl.map(S => S.fg || {}), wk: Shared.G.pl.map(S => S.wk || {}), s: this.seq, n: 1 + rest.length, w: Shared.G.wave, wt: +Shared.G.waveT.toFixed(1), sl: Shared.G.spawnLeft, sp: +Shared.G.spawnT.toFixed(2), si: Shared.G.spawnIdx || 0, ba: Shared.G.breakAt || 0, bt: +Shared.G.bossT.toFixed(1), br: +Shared.G.breakT.toFixed(1), nb: Shared.G.nBrk || 0, gu: Shared.G.names.map((_, p) => Shared.G.giftUsed[p] == null ? -1 : Shared.G.giftUsed[p]), pk: Shared.G.names.map((_, p) => Shared.G.picked[p] ? 1 : 0), rd: Shared.G.names.map((_, p) => Shared.G.ready[p] ? 1 : 0), mk: Shared.G.marks.map(m => [m.i, +m.t.toFixed(2)]), o: Shared.G.over ? 1 : 0, wn: Shared.G.won ? 1 : 0, rs: Shared.G.reason || '', t: +Shared.G.t.toFixed(1),
      pl: Shared.G.pl.map(S => [S.coins | 0, S.gems, S.cost, S.rl, S.up[0], S.up[1], Math.ceil(S.boostT * 10), Math.ceil(S.boostCd * 10), S.orb || 0]), ol: Shared.G.lock ? [Shared.G.lock.n, +Shared.G.lock.t.toFixed(2), Shared.G.lock.p, Shared.G.lock.i, Shared.G.lock.e, ...(Shared.G.lock.pts ? [Shared.G.lock.pts] : [])] : 0, c: packCells(Shared.G), ca: packCasts(Shared.G), e: first, res: this.res, ...(withStart ? { st: this.startMsg } : {}), ...(Shared.G.over ? { dl: packDmg(Shared.G) } : {}), lk: Shared.G.leaks, fm: Shared.G.formT > 0 ? +Shared.G.formT.toFixed(1) : 0, cb: Shared.G.cbar, cn: Shared.G.cannon ? [+Shared.G.cannon.t.toFixed(1), Shared.G.cannon.taps.map(a => a == null ? -1 : Math.round(a * 1000))] : 0, ...(Shared.G.cannonLast ? { cl: Shared.G.cannonLast.map(a => a == null ? -1 : Math.round(a * 1000)) } : {}), ru: Shared.G.rfUsed };
    if (withStart) this.lastStIn = now;
    this.room.emit('snap', head).catch(() => {});
    rest.forEach((e, k) => this.room.emit('snap', { gid: this.gid, s: this.seq, k: k + 1, e }).catch(() => {}));
  },
  // ----- guest side -----
  send(type, a, b) {
    if (!this.actionsAvailable()) {
      toast(this.recoveryRequired ? 'This team connection cannot safely resume. Rejoin after the host restarts.' : 'Waiting for the team connection.');
      return false;
    }
    // a guest's tap reaches the host a moment later: a second tap on the same tile (or a second spin) before the first is
    // handled would be a second action, so it waits (at most ACT_WAIT, in case an answer got lost)
    const now = performance.now();
    if (TILE_ACTS.has(type) && Number.isInteger(a) && this.tileLock[a] && now - this.tileLock[a].at < ACT_WAIT) { toast('One moment…'); return false; }
    if (type === 'o' && this.pendingRoul && now - this.pendingRoulAt < ACT_WAIT) { toast('Spinning…'); return false; }
    if (type === 'r' && !canQueueRecruit(this)) return false;
    const item = [++this.qseq, type, a == null ? null : a, b == null ? null : b];
    this.q.push(item);
    if (this.hostPeer && this.room && this.room.emitTo) this.room.emitTo(this.hostPeer, 'act', { gid: this.gid, it: item }).catch(() => {});   // straight to the host
    if (type === 'r') this.pendingRecruit = this.qseq;
    if (this.q.length > 12) this.q.shift();
    if (type === 'o') { this.pendingRoul = this.qseq; this.pendingRoulAt = now; }
    if (TILE_ACTS.has(type) && Number.isInteger(a)) this.tileLock[a] = { seq: this.qseq, at: now };
    if (type === 'h') this.pendingPick = this.qseq;
    // the backup copy in this player's profile (it goes to everyone with the whole player list): bundled, at most every 0.8 s
    if (!this.qT) this.qT = setTimeout(() => { this.qT = null; this.room && this.room.presence({ q: this.q }).catch(() => {}); }, 800);
    return true;
  },
  /** in a team battle that is still going on (a finished one stays on the screen, but must not block the next) */
  inBattle() { return !!(this.gid && Shared.G && Shared.G.team && !Shared.G.over); },
  onStart(m) {
    if (this.role !== 'guest' || !m) return;
    this.acceptStart(m.data, m.peer);
  },
  acceptStart(d, senderPeer) {
    if (this.role !== 'guest') return false;
    const peers = this.room ? this.room.peers() : this.peers;
    this.peers = peers;
    const me = peers.find(p => p.sameTab);
    if (d && d.gid && d.gid === this.cancelled) return false;   // a late copy of a start the host called off
    const decide = ready => resolveGuestStart(d, senderPeer, me && me.peer, this.hostPeer, this.gid, this.inBattle(), ready);
    const decision = decide(metas => allTeamMetasReady(metas, TEAM_UNIT_IDS.length, teamPerkKeys().length));
    const confirm = slot => this.room.presence({ gid: d.gid, slot, st: 'play' }).catch(() => { /* sent again on reconnect */ });
    const refuse = why => { const no = { gid: d.gid, why }; (this.room.emitTo ? this.room.emitTo(senderPeer, 'no', no) : this.room.emit('no', no)).catch(() => { /* the host asks again */ }); };
    if (decision.kind === 'duplicate') { if (this.starting) confirm(Shared.G.me); return true; }   // asked again: the answer may have been lost
    if (decision.kind !== 'initialize') {
      // everything fits but the rosters: the two games are different versions
      if (decide(() => true).kind === 'initialize') { console.warn('[team] start refused: rosters do not match this version'); refuse('has a different version of the game: everyone should reload it'); tmMsg('This game and the host\'s are different versions. Reload the game, then join again.'); }
      return false;
    }
    if (this.rejoinGid !== d.gid && (d.raid ? raidLeft() <= 0 : PLAYS.left() <= 0)) { refuse(d.raid ? 'has no raid battles left today' : 'has no battles left today'); tmMsg(d.raid ? 'You have no raid battles left today.' : 'You have no battles left today.'); return false; }
    if (!beginTeamGame(d, decision.slot)) { this.refreshMeta(); tmMsg('Waiting for the host to send a complete team roster.'); return false; }
    this.hostPeer = senderPeer; this.gid = d.gid; this.recoveryRequired = false; this.lastSnapAt = performance.now();
    keepTeamSession();   // a reload from here on comes back to this battle
    confirm(decision.slot);
    return true;
  },
  onSnap(m) {
    const d = m.data; if (this.role !== 'guest' || this.recoveryRequired || !d) return;
    if (!Shared.G || !Shared.G.team || d.gid !== this.gid) {
      const peers = this.room ? this.room.peers() : this.peers;
      const me = peers.find(p => p.sameTab);
      const decision = resolveSnapshotStart(
        d.gid, d.st, m.peer, me && me.peer, this.hostPeer, this.gid, this.inBattle(),
        metas => allTeamMetasReady(metas, TEAM_UNIT_IDS.length, teamPerkKeys().length)
      );
      if (decision.kind === 'initialize') this.acceptStart(d.st, m.peer);
    }
    if (this.recoveryRequired || d.gid !== this.gid || !Shared.G || !Shared.G.team) return;
    if (this.starting) this.commitStart();   // the host's battle runs: everyone is in
    this.lastSnapAt = performance.now(); if (this.hostAwayT) this.hostBack();   // the host's game is running again
    const box = this.chunks[d.s] || (this.chunks[d.s] = { parts: {}, head: null });
    if (d.k) box.parts[d.k] = d.e; else box.head = d;
    if (!box.head || Object.keys(box.parts).length < box.head.n - 1) return;
    for (const s in this.chunks) if (+s <= d.s) delete this.chunks[s];
    applySnap(box.head, [box.head.e].concat(Array.from({ length: box.head.n - 1 }, (_, k) => box.parts[k + 1] || [])).flat());
  }
};
setInterval(() => NET.startTick(), 250);
// guest: the host sends the battle several times a second while their game runs. A phone that switches to another app
// freezes the game before its connection drops, so silence from the host also means 'wait for the host'.
setInterval(() => {
  if (NET.role !== 'guest' || NET.starting || !NET.connected || NET.hostAwayT || !NET.lastSnapAt || !Shared.G || !Shared.G.team || Shared.G.over) return;
  if (performance.now() - NET.lastSnapAt > 5000) NET.hostAway(true);
}, 1000);
function applySnap(h, E) {
  const wasBreak = Shared.G.breakT > 0, oldWave = Shared.G.wave;
  if (h.sx && h.sx !== Shared.speed) { Shared.speed = h.sx; spdLabel(); toast('The host set the speed to ' + h.sx + '×'); }
  Shared.G.wave = h.w; Shared.G.waveT = h.wt; Shared.G.spawnLeft = h.sl; Shared.G.spawnT = h.sp; Shared.G.spawnIdx = h.si; Shared.G.breakAt = h.ba; Shared.G.bossT = h.bt; Shared.G.breakT = h.br; Shared.G.nBrk = h.nb || 0; Shared.G.giftUsed = (h.gu || []).map(x => x < 0 ? undefined : x); Shared.G.picked = (h.pk || []).map(Boolean); Shared.G.ready = (h.rd || []).map(Boolean); Shared.G.t = h.t;
  if (h.lk) Shared.G.leaks = h.lk; Shared.G.cbar = h.cb || 0; Shared.G.formT = h.fm || 0; Shared.G.rfUsed = h.ru || [];
  Shared.G.cannon = h.cn ? { t: h.cn[0], taps: h.cn[1].map(a => a < 0 ? null : a / 1000), by: -1 } : null;
  if (h.cl) Shared.G.cannonLast = h.cl.map(a => a < 0 ? null : a / 1000);
  Shared.G.marks = (h.mk || []).map(([i, t]) => { const o = Shared.G.marks.find(m => m.i === i); if (o) { if (!o.fired) o.t = t; return o; } return { i, t, d: 4.5 }; });
  (h.fg || []).forEach((f, p) => { const S = Shared.G.pl[p]; if (S && f && typeof f === 'object') S.fg = f; });   // forges this battle (signature items)
  (h.wk || []).forEach((w, p) => { const S = Shared.G.pl[p]; if (S && w && typeof w === 'object') S.wk = w; });   // Weekly Challenge counts this battle
  (h.pl || []).forEach((a, p) => { const S = Shared.G.pl[p]; if (!S) return; [S.coins, S.gems, S.cost, S.rl, S.up[0], S.up[1]] = a; S.boostT = a[6] / 10; S.boostCd = a[7] / 10; S.orb = a[8] || 0; });
  if (h.ol && h.ol[0] !== Shared.G.lockN) { const [n, t, p, i, e, pts] = h.ol; Shared.G.lockN = n; Shared.G.lock = { n, t: LOCK.t - t < 0.8 ? LOCK.t : t, p, i, e, hit: 0, pts }; }   // Orbital Lockdown: seen from the start, or from the middle by someone who just came back
  const prevC = Shared.G.cells.map(c => c ? { u: c.u, n: c.n, pw: c.pw || 0 } : null);
  const bonded = [];
  (h.c || []).forEach((v, i) => {
    if (!v) { Shared.G.cells[i] = null; return; }
    const [u, n, mana, cd, sw, pw, st, tf, aw, rfp, rft, bd, serveWave, cr, flk, ab, sws, pk, tn, tk, tz, tl, by] = v, c = Shared.G.cells[i], hadHelp = !!(c && c.rf), hadBond = !!(c && c.bond);
    if (c && c.u === u) { c.n = n; c.mana = mana; c.actCd = cd; c.serveWave = serveWave >= 0 ? serveWave : undefined; c.sword = sw; c.pw = pw || 0; c.st = st || 0; c.cr = cr || 0; c.flk = flk || 0; c.absorbed = ab || 0; c.sws = sws || 0; c.pk = pk || 0; if (tf && !c.tf) Shared.G.refresh && Shared.G.refresh(); c.tf = tf || 0; }
    else Shared.G.cells[i] = { u, n, cd: Math.random() * 0.4, atkT: 0, ang: 0, sp: 0, mana, hits: 0, ultT: 0, actCd: cd, serveWave: serveWave >= 0 ? serveWave : undefined, sword: sw, pw: pw || 0, st: st || 0, cr: cr || 0, flk: flk || 0, absorbed: ab || 0, sws: sws || 0, pk: pk || 0, tf: tf || 0 };
    const C = Shared.G.cells[i]; if (((tn || 0) && !C.tn || (tz || 0) > (C.tz || 0)) && C === c) { const [x, y] = cellCenter(i); Shared.G.surge(x, y, UNITS[u].range); C.ultT = 1.2; }   // the pool opens, or Abyssal Convergence
    C.tn = tn || 0; C.tk = tk || 0; C.tz = tz || 0; C.away = aw || 0; C.rf = rfp ? { p: rfp - 1, t: rft, from: -1 } : null; C.bond = bd & 1; C.lit = bd & 2 ? 1 : 0; if (UNITS[u] && UNITS[u].heads) { Shared.G.triLv = tl || 1; C.by = by || 0; }
    if (C.rf && !hadHelp && modOf(i) === Shared.G.me) Shared.G.events.push('rf:' + C.rf.p + ':' + Shared.G.me + ':' + UNITS[u].id);   // the host's battle events stay with the host: the guest sees help arrive,
    if (C.bond && !hadBond) bonded.push(modOf(i));                                                                             // a teammate bond, and (below) the gate a siege or a boss comes to
    if (UNITS[u] && UNITS[u].lbOf) Shared.G.cells[i].lb = 1;   // a Limit Break form keeps its red glow on a teammate's screen
  });
  relayPending(h.res && h.res[Shared.G.me] && h.res[Shared.G.me].a || 0);   // before animDiff: what the guest already sees stays put
  animDiff(prevC);
  const byId = new Map(Shared.G.enemies.map(e => [e.id, e]));
  Shared.G.enemies = E.map(a => { const [id, dd, hp, max, f, spd] = a; let e = byId.get(id);
    if (!e) e = { id, d: dd, hp, max, boss: !!(f & 1), kind: f & 512 ? 4 : (f >> 1) & 3, v: (f >> 3) & 1, cls: f & 512 ? 'r' : f & 256 ? 'v' : 'f', spd, slowT: 0, slowF: 1, stunT: 0, hitT: 0, split: f & 1024 ? 1 : 0, mini: f & 2048 ? 1 : 0 };
    const gap = dd - e.d; e.d = Math.abs(gap) < 40 ? e.d + gap * 0.5 : dd; e.hp = hp; e.max = max; e.dead = false; e.spd = spd;
    e.stunT = f & 16 ? Math.max(e.stunT, 0.2) : 0; e.slowT = f & 32 ? Math.max(e.slowT, 0.2) : 0; if (f & 32) e.slowF = Math.min(e.slowF, 0.6); e.burnT = f & 64 ? Math.max(e.burnT || 0, 0.2) : 0; e.burnD = e.burnD || 0; e.brkT = f & 128 ? 0.3 : 0; e.brk = e.brk || 0.2;
    e.sh = f & 4096 ? 'p' : f & 8192 ? 's' : ''; if (e.sh) { e.shM = e.shM || 1; e.shN = e.shN || 1; }   // shields: the host decides, guests show the bubble
    if (e.boss && !e.bt) e.bt = bossTraits(Shared.G.L, h.w);
    return e; });
  applyCasts(Shared.G, h.ca);
  for (const p of bonded) Shared.G.events.push('bond:' + p);
  if (h.w !== oldWave && isBoss(Shared.G.L, h.w)) Shared.G.events.push('boss');
  { const q = h.w !== oldWave ? siegeGate(Shared.G.L, h.w, Shared.G.NP) : -1; if (q >= 0) Shared.G.events.push('siege:' + q); }
  if (!wasBreak && Shared.G.breakT > 0) { Shared.brkRes = ''; toast('Strategy break! 4 minutes to re-organize'); }
  const R = h.res && h.res[Shared.G.me]; NET._lastRes = R;   // (also read by the delay measurement)
  const ack = R && R.a || 0, nowP = performance.now();
  for (const k in NET.tileLock) if (NET.tileLock[k].seq <= ack || nowP - NET.tileLock[k].at > ACT_WAIT) delete NET.tileLock[k];
  if (R && R.o && NET.pendingRoul && R.o[0] === NET.pendingRoul) { NET.pendingRoul = null; roulResult(R.o[1]); }
  if (R && R.h && NET.pendingPick && R.h[0] === NET.pendingPick) { NET.pendingPick = null; pickResult(R.h[1]); Shared.brkKey = ''; }
  if (R && R.r) {
    const ack = applyRecruitAcknowledgement(NET, R.r[0], R.r[1], Shared.pendRec, performance.now());
    if (ack.matched) Shared.pendRec = ack.pendingAt;
  }
  if (Array.isArray(h.rdm) && Shared.G.raidDmgP) { Shared.G.raidDmgP = h.rdm.map(v => Math.max(0, +v || 0)); Shared.G.raidDmg = Shared.G.raidDmgP.reduce((a, b) => a + b, 0); }   // team raid damage per player
  if (h.o) { if (Array.isArray(h.dl)) Shared.G.dlogHost = h.dl;   /* battle log: the host's damage count */ Shared.G.over = true; Shared.G.won = !!h.wn; Shared.G.reason = h.rs; }
}

// ---------- starting a team battle on every device ----------
function beginTeamGame(d, slot) {
  if (!d || !Array.isArray(d.slots) || !Array.isArray(d.names) || !Array.isArray(d.metas) ||
    d.slots.length < 2 || d.slots.length > MAX_SEATS || d.names.length !== d.slots.length ||
    d.metas.length !== d.slots.length || !Number.isInteger(slot) || slot < 0 || slot >= d.slots.length) return false;
  const metas = d.metas.map((m, i) => unpackMeta(m, d.names[i]));
  if (metas.some(m => !m)) return false;
  setLayout(d.slots.length, !!d.raid); fit();   // the Monthly Raid keeps one road past every field: its single boss has to meet everybody
  const raid = d.raid && RAID_TRAITS.includes(d.raid.trait) ? { trait: d.raid.trait } : null;
  setTheme(raid ? RAID_BASE : d.li);
  Shared.G = makeGame(raid ? RAID_BASE : d.li, srand(d.seed), null, { metas, ...(raid ? { raid } : {}) });
  Shared.G.setMe(slot); Shared.G.mirror = NET.role === 'guest';
  const back = NET.rejoinGid === d.gid; NET.rejoinGid = '';   // back after a reload: the same battle, already counted
  Shared.speed = 1; spdLabel(); Shared.sel = -1; Shared.paused = !back; show(null); closeSheets();
  if (back) { if (raid) { Shared.raidGid = d.gid; Shared.raidCounted = true; } }
  NET.counted = back; NET.starting = back ? null : { at: performance.now(), names: d.names, open: d.slots.map((_, k) => k).slice(1), key: '', busy: false };
  renderStarting();
  $('hLv').textContent = raid ? 'Monthly Raid' : (d.li + 1) + '. ' + Shared.G.L.name;   // the team bar below already shows it is a team battle
  document.body.classList.add('teamplay');
  renderTeamBar(); window.dispatchEvent(new Event('qala:teambar')); fit(); requestAnimationFrame(() => fit()); lobbyPresence();
  if (back) toast('Back in your team battle!');
  keepTeamSession();
  return true;
}
function renderTeamBar() {
  const el = $('teamBar'); if (!el) return;
  if (!Shared.G || !Shared.G.team) { el.hidden = true; return; }
  el.hidden = false;
  // tap a name: the big board scrolls to that player's field (app.js)
  el.innerHTML = '<div class="tms">' + Shared.G.names.map((n, p) => `<button class="tm ${p === Shared.G.me ? 'me' : ''}" data-f="${p}" style="--zc:${ZONECOL[p]}"><i></i>${esc(n)}${p === Shared.G.me && Shared.G.NP < 4 ? ' (you)' : ''}</button>`).join('') + '</div>'
    + `<button id="cnBtn" class="cnb" aria-label="Qal'a Cannon"><i></i><span>Qal'a Cannon</span></button>`;
}
const ZONECOL = ['#f2b705', '#4fc3f7', '#ff8a65', '#8fdc6a', '#c9a2ff', '#ff9ecb'];
const ZONENAME = (k, n) => n === 2 ? ['Top field', 'Bottom field'][k] : n === 3 ? ['Top field', 'Middle field', 'Bottom field'][k] : ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'][k] + ' field';
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** the panel over the battlefield while a start waits for every player */
function renderStarting() {
  const el = $('tmSync'), S = NET.starting; if (!el) return;
  el.classList.toggle('on', !!S); if (!S) return;
  const host = NET.role === 'host';
  $('tmSyncT').textContent = host ? 'Connecting your team' : 'Getting ready';
  $('tmSyncL').innerHTML = S.names.map((n, k) => { const wait = host && S.open.includes(k); return `<li class="${wait ? 'wait' : 'ok'}" style="--zc:${ZONECOL[k]}"><i></i><span>${esc(n)}</span>${host ? `<small>${wait ? 'Connecting…' : 'Ready'}</small>` : ''}</li>`; }).join('');
  $('tmSyncN').textContent = host ? 'The battle begins when everyone is ready.' : 'The battle begins as soon as everyone is connected.';
}
$('tmSyncX').onclick = async () => {
  if (NET.role === 'host') NET.abortStart('You cancelled the start.');
  else { await NET.leave(); Shared.G.over = true; Shared.paused = true; menu(); renderLobby(); show('team'); tmMsg('You left the team.'); }
};

// ---------- lobby ----------
function tmMsg(t) { $('tmMsg').textContent = t; }
function renderLobby() {
  const inRoom = !!NET.room;
  $('tmStartBox').hidden = inRoom; $('tmLobby').hidden = !inRoom;
  if (!inRoom) return;
  $('tmCodeShow').textContent = NET.code.toUpperCase();
  const seated = NET.role === 'host' ? NET.pickGuests() : [], hostP = p => p.presence.host ? 0 : 1;
  const others = seated.concat(NET.others().filter(p => !seated.includes(p)).sort((a, b) => hostP(a) - hostP(b) || NET.joinOrder.get(a.peer) - NET.joinOrder.get(b.peer))), raidSel = $('tmLvl') && $('tmLvl').value === 'raid';
  const list = [{ nm: NET.name() + ' (you)', pl: PLAYS.left(), rl: raidLeft(), si: ACCT.signedIn(), host: NET.role === 'host', lv: levelInfo(prog.xp).lv }].concat(others.map(p => ({ nm: String(p.presence.nm || 'Friend'), pl: p.presence.pl, rl: +p.presence.rl || 0, si: !!p.presence.si, host: !!p.presence.host, lv: +p.presence.lv || 0, peer: p.peer, silent: NET.silent.has(p.peer), skip: NET.skip.has(p.peer) })));
  const labels = distinctNames([NET.name()].concat(others.map(p => String(p.presence.nm || 'Friend'))));
  list.forEach((p, k) => { p.nm = labels[k] + (k ? '' : ' (you)'); });
  // the host decides the seats, so a guest only knows the host's: the top field
  const seatsKnown = NET.role === 'host'; if (!seatsKnown) list.sort((a, b) => (b.host ? 1 : 0) - (a.host ? 1 : 0));
  $('tmPeers').innerHTML = list.map((p, k) => `<li style="--zc:${(seatsKnown || p.host) && ZONECOL[k] || '#8fb8bc'}"><i></i><div class="tmwho"><span class="${p.lv >= 60 ? 'gname' : ''}">${esc(p.nm.slice(0, 20))}</span>${p.lv >= 10 ? '<b class="lvb10">Lv ' + p.lv + '</b>' : ''}${p.host ? '<em>Host</em>' : ''}</div><small>${p.skip ? 'Left out' : p.silent ? 'Did not connect' : seatsKnown || p.host ? (k < MAX_SEATS ? ZONENAME(k, Math.min(MAX_SEATS, list.length)) : 'Waiting: a team has ' + MAX_SEATS + ' seats') : 'Ready to play'} · ${raidSel ? (!p.si ? 'not signed in' : p.rl > 0 ? p.rl + ' raid battles left' : 'no raid battles left today') : p.pl > 0 ? p.pl + ' battles left' : 'no battles left today'}</small>${NET.role === 'host' && (p.silent || p.skip) ? `<button class="tmskip" data-peer="${esc(p.peer)}">${p.skip ? 'Include again' : 'Leave out'}</button>` : ''}</li>`).join('')
    + Array.from({ length: NET.bots }, (_, k) => `<li class="bot"><i></i><div class="tmwho"><span>Bot ${k + 1}</span><em>Bot</em></div><small>Played by the host's game</small></li>`).join('')
    + (list.length + NET.bots < MAX_SEATS ? `<li class="empty"><i></i><small>${MAX_SEATS - list.length - NET.bots} more ${MAX_SEATS - list.length - NET.bots === 1 ? 'friend' : 'friends'} can join</small></li>` : '');
  $('tmHostCtl').hidden = NET.role !== 'host'; $('tmWait').hidden = NET.role === 'host';
  if (NET.role === 'host') {
    const seats = seated, syncing = seats.find(p => !metaReady(p.presence.mt)), n = seats.length + NET.bots;
    $('tmGo').disabled = !n || !!syncing;
    $('tmGo').textContent = syncing ? 'Syncing ' + String(syncing.presence.nm || 'player').slice(0, 12) + '…' : n ? 'Start with ' + (n + 1) + ' players' + (NET.bots ? ' (' + NET.bots + (NET.bots === 1 ? ' bot)' : ' bots)') : '') : 'Waiting for friends…';
  }
}
$('openTeam').onclick = () => {
  if (NET.room && NET.gid && Shared.G && Shared.G.over) NET.leave();   // straight from a finished battle: that team is done
  $('tmName').value = localStorage.getItem('qala.name') || '';
  $('tmLvl').innerHTML = (ACCT.signedIn() && ACCT.raid && ACCT.raid.open ? '<option value="raid">⚔ Monthly Raid (team, +20% damage)</option>' : '') + LEVELS.map((L, i) => `<option value="${i}" ${i < prog.unlocked ? '' : 'disabled'}>${i + 1}. ${L.name}</option>`).join('');
  tmMsg(''); renderLobby(); show('team'); teamStatus(); lobbyPresence();
};
$('tmPeers').addEventListener('click', e => { const b = e.target.closest('[data-peer]'); if (!b) return; const id = b.dataset.peer; if (NET.skip.has(id)) NET.skip.delete(id); else NET.skip.add(id); renderLobby(); });
$('tmName').addEventListener('change', () => { try { localStorage.setItem('qala.name', NET.name()); } catch (e) { console.warn('[storage] could not save on this device', e); } lobbyPresence(); });
$('tmOpen').addEventListener('click', e => { const b = e.target.closest('[data-join]'); if (!b) return; $('tmCode').value = b.dataset.join.toUpperCase(); $('tmJoin').click(); });
$('tmX').onclick = async () => { if (NET.room && (!(Shared.G && Shared.G.team && !Shared.G.over) || NET.recoveryRequired)) await NET.leave(); menu(); };
$('tmCreate').onclick = async () => {
  if (PLAYS.left() <= 0 && raidLeft() <= 0) return tmMsg('You have no battles left today. New battles in ' + untilReset() + '.');
  const code = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  if (NET.busy) return; NET.busy = true; $('tmCreate').disabled = true;
  tmMsg('Opening the team room…'); try { if (await NET.open(code, true)) tmMsg('Friends who have the game open will see a Join button, or they can type this code.'); } finally { NET.busy = false; $('tmCreate').disabled = false; }
};
$('tmJoin').onclick = async () => {
  const code = ($('tmCode').value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (code.length < 4) return tmMsg('Type the 4-letter code from your friend.');
  if (PLAYS.left() <= 0 && raidLeft() <= 0) return tmMsg('You have no battles left today. New battles in ' + untilReset() + '.');
  if (NET.busy) return; NET.busy = true; $('tmJoin').disabled = true;
  tmMsg('Joining…'); try { if (await NET.open(code, false)) { tmMsg('Joined! Waiting for the host to start.'); setTimeout(() => { if (NET.room && NET.role === 'guest' && !NET.others().some(p => p.presence.host)) tmMsg('No host in this team yet. Check the code with your friend.'); }, 6000); } } finally { NET.busy = false; $('tmJoin').disabled = false; }
};
$('tmLvl').addEventListener('change', () => renderLobby());
window.addEventListener('qala:lobby', () => renderLobby());   // the admin panel added or removed a bot
$('tmCopy').onclick = () => { const c = $('tmCodeShow').textContent; (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject(new Error('no clipboard'))).then(() => toast('Team code copied')).catch(e => { console.warn('[team] copy failed', e); toast('Copy did not work: the code is ' + c); }); };
/* ---------- back after a reload ----------
   A phone can reload the page while the game is in the background (iPhones often do; also a crash or an accidental
   refresh). The team battle is kept for this tab: who you are in it (sessionStorage, with the reconnect key that keeps
   your player id) and, for the host, the whole battle, which only the host's phone runs. On opening again within
   RECONNECT_WAIT the game rejoins the room by itself: a guest is rebuilt from the host's next update (it carries the
   start), the host's battle is restored and the team carries on. A rejoin never uses another battle. */
const TSKEY = 'qala.teamSession.v1', THKEY = 'qala.teamHost.v1';
const HSKIP = new Set(['L', 'casts', 'fx', 'events', 'src', 'coins', 'gems', 'cost', 'up', 'boostT', 'boostCd', 'boostDur', 'luck', 'rl']);   // rebuilt by makeGame (as in a solo resume)
function keepTeamSession() {
  const G = Shared.G; if (!NET.room || !NET.gid || !G || !G.team) return;
  if (G.over) { forgetTeamSession(); return; }
  try {
    sessionStorage.setItem(TSKEY, JSON.stringify({ code: NET.code, role: NET.role, gid: NET.gid, counted: NET.counted, name: NET.name(), qseq: NET.qseq, at: Date.now() }));
    if (NET.role === 'host') {
      const o = {}; for (const k of Object.keys(G)) { const v = G[k]; if (typeof v !== 'function' && !HSKIP.has(k)) o[k] = v; }
      sessionStorage.setItem(THKEY, JSON.stringify({ gid: NET.gid, startMsg: NET.startMsg, slots: NET.slots, lastSeq: NET.lastSeq, res: NET.res, seq: NET.seq, s: o }));
    }
  } catch (e) { console.warn('[team] could not keep the team battle on this device', e); }
}
function forgetTeamSession() { try { sessionStorage.removeItem(TSKEY); sessionStorage.removeItem(THKEY); } catch (e) { /* storage blocked: nothing kept */ } }
setInterval(keepTeamSession, 3000);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepTeamSession(); });
window.addEventListener('pagehide', keepTeamSession);
async function rejoinTeam() {
  let s = null, h = null;
  try { s = JSON.parse(sessionStorage.getItem(TSKEY) || 'null'); h = JSON.parse(sessionStorage.getItem(THKEY) || 'null'); } catch (e) { /* unreadable: nothing to rejoin */ }
  if (s && !await NETSRV.owner) { forgetTeamSession(); return; }   // a duplicated tab: the battle belongs to the first one
  if (!s || !s.code || !s.gid || (s.role === 'host' && s.counted === false) || Date.now() - s.at > RECONNECT_WAIT || (s.role === 'host' && !(h && h.gid === s.gid && h.startMsg))) { forgetTeamSession(); return; }
  toast('Rejoining your team battle…');
  if ($('tmName') && s.name) $('tmName').value = s.name;
  NET.rejoinGid = s.counted === false ? '' : s.gid;   // reloaded while the battle was starting: it still has to be counted
  if (!await NET.open(s.code, s.role === 'host')) { NET.rejoinGid = ''; forgetTeamSession(); toast('Could not rejoin the team battle'); return; }
  // the host only takes actions numbered above the last one it saw from this player: count on well past the kept number
  NET.qseq = (Number(s.qseq) || 0) + 1000;
  if (s.role === 'host') {
    NET.gid = h.gid; NET.startMsg = h.startMsg; NET.slots = h.slots; NET.lastSeq = h.lastSeq || {}; NET.res = h.res || {}; NET.seq = h.seq || 0;
    if (!beginTeamGame(h.startMsg, 0)) { NET.rejoinGid = ''; forgetTeamSession(); toast('Could not restore the team battle'); return; }
    Object.assign(Shared.G, h.s); Shared.G.casts = []; Shared.G.fx = []; Shared.G.events = []; Shared.G.src = null;
    Shared.paused = false; NET.lastStart = performance.now(); NET.lastSnap = 0;
    toast('Back in your team battle at wave ' + Shared.G.wave);
    return;
  }
  // guest: the host's next update rebuilds the battle; if none comes, it ended meanwhile
  setTimeout(() => { if (NET.role === 'guest' && NET.code === s.code && !NET.gid && NET.cancelled !== s.gid) { NET.rejoinGid = ''; forgetTeamSession(); NET.leave(); toast('That team battle has ended'); } }, 20000);
}
setTimeout(() => { rejoinTeam().catch(e => console.warn('[team] rejoin failed', e)); }, 300);

$('tmGo').onclick = () => NET.start($('tmLvl').value === 'raid' ? 'raid' : +$('tmLvl').value);
$('tmLeave').onclick = async () => { await NET.leave(); renderLobby(); tmMsg('You left the team.'); };
/* ==TEAM END== */

export { NET, PLAYS, RES_PENDING, RES_REJECTED, ZONECOL, doAct, esc, renderPlays, renderTeamBar, untilReset };
