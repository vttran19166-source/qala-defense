import { test, expect, type Browser, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

// classic graphics and the browser's own renderer: three games drawn by the forced software WebGL run at 1-2 fps
test.use({ launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] } });
test.setTimeout(180_000);

/* Three separate players (one browser context each) must all end up in the same battle, in the right slot, also in the
   situations that used to leave one of them behind in the lobby. */

const Q = (P: Page) => P.evaluate(() => {
  const q = (window as any).__qala, G = q.G, N = q.NET;
  return { team: !!(G && G.team && !G.over), gid: N.gid as string, me: G ? G.me as number : -1, peer: N.peers.find((p: any) => p.sameTab)?.peer as string, slots: (N.startMsg?.slots || []) as string[], wave: G?.wave as number, names: G?.names as string[], np: G?.NP as number };
});
const plays = (P: Page) => P.evaluate(() => JSON.parse(localStorage.getItem('qala.plays') || '{}').n || 0);

async function open(b: Browser, nm: string, gated = true) {
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
  const p = await ctx.newPage(); (p as any)._errs = watchErrors(p, nm + ' ');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.addInitScript(() => { localStorage.setItem('qala.tut.v1', '1'); localStorage.setItem('qala.gfx', 'classic'); });
  // every room message passes through here, so a test can lose some of them on purpose
  const gate = { toPlayer: (_: any) => true, toServer: (_: any) => true }; (p as any)._gate = gate;
  if (gated) await p.routeWebSocket(/\/ws\?/, ws => {
    const server = ws.connectToServer();
    server.onMessage(m => { if (gate.toPlayer(JSON.parse(String(m)))) ws.send(m); });
    ws.onMessage(m => { if (gate.toServer(JSON.parse(String(m)))) server.send(m); });
  });
  await p.goto('/', { waitUntil: 'domcontentloaded' });
  await lobby(p, nm);
  return p;
}
const gateOf = (p: Page) => (p as any)._gate as { toPlayer: (m: any) => boolean; toServer: (m: any) => boolean };
const pass = () => true, isStart = (m: any) => m.t === 'ev' && (m.topic === 'start' || m.topic === 'snap' && !!m.data.st);
/** three players in one lobby, the host ready to start */
async function team(b: Browser, names = ['Anna', 'Bea', 'Cleo'], gated = true) {
  const all: Page[] = []; for (const n of names) all.push(await open(b, n, gated));   // one by one: six games loading at once choke one computer
  const [A, ...guests] = all, code = await create(A);
  await Promise.all(guests.map(g => join(g, code)));
  await A.bringToFront(); await expect(A.locator('#tmGo')).toContainText(names.length + ' players'); await expect(A.locator('#tmGo')).toBeEnabled();
  return all;
}
/** all screens show the same running battle: same wave and the same coins for every player */
async function expectSynced(all: Page[]) {
  // the answer names who differs and how, so a failure explains itself
  await expect.poll(async () => {
    const st = await Promise.all(all.map(p => p.evaluate(() => { const q = (window as any).__qala, G = q.G, N = q.NET; return { me: G.me, t: +G.t.toFixed(1), over: G.over, starting: !!N.starting, away: !!N.hostAwayT, connected: N.connected, k: JSON.stringify([G.wave, G.pl.map((x: any) => [x.coins, x.gems])]) }; })));
    return st.filter(x => x.k !== st[0].k || x.over || !(x.t > 0)).map(x => JSON.stringify({ ...x, host: st[0] })).join('\n') || 'in sync';
  }, { timeout: 20_000 }).toBe('in sync');
}
async function lobby(p: Page, nm?: string) {
  await expect(p.locator('#openTeam')).toBeVisible({ timeout: 15_000 });
  await p.click('#openTeam');
  if (nm != null) { await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change'); }
  await expect(p.locator('#tmStat')).toContainText('Online', { timeout: 15_000 });
}
async function create(host: Page) {
  await host.click('#tmCreate');
  await expect(host.locator('#tmLobby')).toBeVisible();
  return host.locator('#tmCodeShow').innerText();
}
async function join(p: Page, code: string) {
  await p.fill('#tmCode', code); await p.click('#tmJoin');
  await expect(p.locator('#tmMsg')).toContainText('Joined');
}
/** every page is in the same battle, with the slot the host gave to its player id */
async function expectTogether(host: Page, guests: Page[], timeout = 20_000) {
  await expect.poll(async () => {
    const h = await Q(host), g = await Promise.all(guests.map(Q));
    return h.team && h.np === guests.length + 1 && new Set(h.slots).size === guests.length + 1 && h.slots[0] === h.peer && h.me === 0 &&
      g.every(x => x.team && x.gid === h.gid && x.me > 0 && h.slots[x.me] === x.peer) && new Set(g.map(x => x.me)).size === guests.length;
  }, { timeout }).toBe(true);
}
const endBattle = async (host: Page, all: Page[]) => {
  await host.bringToFront();
  await host.evaluate(() => { const G = (window as any).__qala.G; G.over = true; G.won = false; G.reason = 'test'; });
  for (const p of all) { await p.bringToFront(); await expect(p.locator('#end')).toHaveClass(/on/, { timeout: 15_000 }); }
  for (const p of all) await expect.poll(() => p.evaluate(() => (window as any).__qala.NET.room), { timeout: 10_000 }).toBeNull();
  for (const p of all) { await p.bringToFront(); await p.click('#eMenu'); }
};
const noErrors = (all: Page[]) => expect(all.flatMap(p => (p as any)._errs)).toEqual([]);
const close = (all: Page[]) => Promise.all(all.map(p => p.context().close()));

test('a second team battle works without reloading, with the same host', async ({ browser }) => {
  const all = [await open(browser, 'Anna'), await open(browser, 'Bea'), await open(browser, 'Cleo')], [A, B, C] = all;
  for (let round = 0; round < 2; round++) {
    if (round) for (const p of all) { await p.bringToFront(); await lobby(p); }
    const code = await create(A); await Promise.all([join(B, code), join(C, code)]);
    await A.bringToFront(); await expect(A.locator('#tmGo')).toContainText('3 players'); await A.click('#tmGo');
    await expectTogether(A, [B, C]);
    await endBattle(A, all);
  }
  noErrors(all); await close(all);
});

test('another player can host the next battle', async ({ browser }) => {
  const all = [await open(browser, 'Anna'), await open(browser, 'Bea'), await open(browser, 'Cleo')];
  for (let round = 0; round < 3; round++) {
    const host = all[round], guests = all.filter(p => p !== host);
    if (round) for (const p of all) { await p.bringToFront(); await lobby(p); }
    const code = await create(host); await Promise.all(guests.map(g => join(g, code)));
    await host.bringToFront(); await expect(host.locator('#tmGo')).toContainText('3 players'); await host.click('#tmGo');
    await expectTogether(host, guests);
    await endBattle(host, all);
  }
  noErrors(all); await close(all);
});

test('a guest who played a solo battle after a team battle can join a different host', async ({ browser }) => {
  const all = [await open(browser, 'Anna'), await open(browser, 'Bea'), await open(browser, 'Cleo')], [A, B, C] = all;
  let code = await create(A); await Promise.all([join(B, code), join(C, code)]);
  await A.bringToFront(); await expect(A.locator('#tmGo')).toContainText('3 players'); await A.click('#tmGo');
  await expectTogether(A, [B, C]); await endBattle(A, all);
  // a solo battle replaces the finished team battle on C's phone
  await C.bringToFront(); await C.evaluate(() => (document.querySelector('#lvls .lvl') as HTMLButtonElement).click());
  await expect.poll(() => C.evaluate(() => !(window as any).__qala.G.team)).toBe(true);
  await C.evaluate(() => { (window as any).__qala.G.over = true; }); await expect(C.locator('#end')).toHaveClass(/on/); await C.click('#eMenu');
  for (const p of all) { await p.bringToFront(); await lobby(p); }
  code = await create(B); await Promise.all([join(A, code), join(C, code)]);
  await B.bringToFront(); await expect(B.locator('#tmGo')).toContainText('3 players'); await B.click('#tmGo');
  await expectTogether(B, [A, C]);
  await close(all);
});

for (const [label, names] of [['both guests', ['Anna', 'Sam', 'Sam']], ['all three players', ['Player', 'Player', 'Player']]] as const) {
  test(`the same display name for ${label} still gives three seats`, async ({ browser }) => {
    const all: Page[] = []; for (const n of names) all.push(await open(browser, n));
    const [A, B, C] = all, code = await create(A); await Promise.all([join(B, code), join(C, code)]);
    await A.bringToFront(); await expect(A.locator('#tmPeers li:not(.empty)')).toHaveCount(3);
    await expect(A.locator('#tmGo')).toContainText('3 players', { timeout: 10_000 }); await A.click('#tmGo');
    await expectTogether(A, [B, C]);
    expect(new Set((await Q(A)).names).size).toBe(3);   // told apart on the team bar
    noErrors(all); await close(all);
  });
}

test('two players still start with two fields', async ({ browser }) => {
  const all = await team(browser, ['Anna', 'Bea']); await all[0].click('#tmGo');
  await expectTogether(all[0], [all[1]]); await expectSynced(all);
  expect(await Promise.all(all.map(plays))).toEqual([1, 1]);
  noErrors(all); await close(all);
});

// TEAM_ROUNDS=30 for a long run
test('again and again: both guests join at the same moment and the host starts at once', async ({ browser }) => {
  const rounds = Number(process.env.TEAM_ROUNDS) || 5; test.setTimeout(60_000 + rounds * 30_000);
  const all = await Promise.all(['Anna', 'Bea', 'Cleo'].map(n => open(browser, n)));
  for (let k = 0; k < rounds; k++) {
    const host = all[k % 3], guests = all.filter(p => p !== host);
    for (const p of all) { await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('qala.plays') || '{}'); localStorage.setItem('qala.plays', JSON.stringify({ ...P, n: 0 })); }); if (k % 2) await p.reload(); if (k) { await p.bringToFront(); if (k % 2) await lobby(p); else { await p.evaluate(() => { (window as any).__qala.PLAYS?.load(); }); await lobby(p); } } }
    const code = await create(host);
    // press Start in the very moment the second guest appears
    const pressed = host.evaluate(() => new Promise<void>(done => { const go = document.getElementById('tmGo') as HTMLButtonElement, t = setInterval(() => { if (!go.disabled && /3 players/.test(go.textContent || '')) { clearInterval(t); go.click(); done(); } }, 0); }));
    await Promise.all(guests.map(g => join(g, code))); await pressed;
    await expectTogether(host, guests); await expectSynced(all);
    await endBattle(host, all);
    console.log('round ' + (k + 1) + '/' + rounds + ' ok');
  }
  noErrors(all); await close(all);
});

test('a guest who misses the start messages gets in with a later one, and nobody starts without them', async ({ browser }) => {
  const all = await team(browser), [A, B, C] = all; let lost = 0;
  gateOf(C).toPlayer = m => !(isStart(m) && lost++ < 3);
  await A.click('#tmGo');
  await expect(A.locator('#tmSyncL li.wait')).toHaveCount(1); await expect(A.locator('#tmSyncL li.wait')).toContainText('Cleo');   // Bea is in, only Cleo is missing
  expect(await A.evaluate(() => (window as any).__qala.G.t)).toBe(0);   // the battle waits
  expect(await Promise.all(all.map(plays))).toEqual([0, 0, 0]);
  await expectTogether(A, [B, C]); await expectSynced(all);
  expect(lost).toBeGreaterThan(3); expect(await Promise.all(all.map(plays))).toEqual([1, 1, 1]);
  noErrors(all); await close(all);
});

test('a lost confirmation is asked for again', async ({ browser }) => {
  const all = await team(browser), [A, B, C] = all; let lost = 0;
  gateOf(B).toServer = m => !(m.t === 'pres' && m.p && m.p.st === 'play' && lost++ < 2);
  await A.click('#tmGo'); await expectTogether(A, [B, C]); await expectSynced(all);
  expect(lost).toBeGreaterThan(2); expect(await Promise.all(all.map(plays))).toEqual([1, 1, 1]);
  await close(all);
});

test('a guest whose connection is dead stops the start for everyone, is named, costs no battle, and a retry works', async ({ browser }) => {
  const all = await team(browser), [A, B, C] = all;
  gateOf(C).toPlayer = () => false; gateOf(C).toServer = () => false;   // looks connected, nothing gets through
  await A.click('#tmGo');
  await expect(A.locator('#tmMsg')).toContainText('Cleo did not connect', { timeout: 30_000 });
  await expect(A.locator('#tmLobby')).toBeVisible(); await expect(B.locator('#tmMsg')).toContainText('Cleo did not connect'); await expect(B.locator('#tmLobby')).toBeVisible();
  expect(await Promise.all(all.map(plays))).toEqual([0, 0, 0]);
  // the host may go on without them, on purpose...
  await A.click('.tmskip'); await expect(A.locator('#tmGo')).toContainText('2 players'); await A.click('.tmskip');
  // ...or try again once they are back
  gateOf(C).toPlayer = pass; gateOf(C).toServer = pass; await C.evaluate(() => (window as any).__qala.NET.room.drop(0));
  await expect.poll(() => C.evaluate(() => (window as any).__qala.NET.connected)).toBe(true);
  await expect(A.locator('#tmGo')).toContainText('3 players'); await A.click('#tmGo');
  await expectTogether(A, [B, C]); await expectSynced(all);
  expect(await Promise.all(all.map(plays))).toEqual([1, 1, 1]);
  noErrors(all); await close(all);
});

test('connections dropping during the start: a guest, then the host', async ({ browser }) => {
  for (const who of [2, 0]) {
    const all = await team(browser), [A, B, C] = all;
    gateOf(B).toPlayer = m => !isStart(m);   // keeps the start open while the connection drops
    await A.click('#tmGo'); await expect(A.locator('#tmSync')).toHaveClass(/on/);
    const slots = (await Q(A)).slots;
    await all[who].evaluate(() => (window as any).__qala.NET.room.drop(1500));
    await expect.poll(() => all[who].evaluate(() => (window as any).__qala.NET.connected), { timeout: 10_000 }).toBe(true);
    gateOf(B).toPlayer = pass;
    await expectTogether(A, [B, C]); await expectSynced(all);
    expect((await Q(A)).slots).toEqual(slots); expect(await Promise.all(all.map(plays))).toEqual([1, 1, 1]);
    noErrors(all); await close(all);
  }
});

test('a guest who reloads during the start comes back into the same battle and slot', async ({ browser }) => {
  const all = await team(browser), [A, B, C] = all;
  gateOf(B).toPlayer = m => !isStart(m);
  await A.click('#tmGo'); await expect.poll(async () => (await Q(C)).team).toBe(true);
  const before = await Q(C); await C.reload(); gateOf(B).toPlayer = pass;
  await expectTogether(A, [B, C]); await expectSynced(all);
  const after = await Q(C); expect([after.gid, after.me, after.peer]).toEqual([before.gid, before.me, before.peer]);
  expect(await Promise.all(all.map(plays))).toEqual([1, 1, 1]);
  await close(all);
});

test('in a battle, each player can drop out and return to the same slot', async ({ browser }) => {
  const all = await team(browser), [A, B, C] = all; await A.click('#tmGo'); await expectTogether(A, [B, C]);
  for (const p of [B, C, A]) {
    const before = await Q(p); await p.evaluate(() => (window as any).__qala.NET.room.drop(1500));
    await expect.poll(() => p.evaluate(() => (window as any).__qala.NET.connected), { timeout: 15_000 }).toBe(true);
    await expectTogether(A, [B, C]); await expectSynced(all); expect(await Q(p)).toMatchObject({ gid: before.gid, me: before.me, peer: before.peer });
  }
  expect(await Promise.all(all.map(plays))).toEqual([1, 1, 1]);
  noErrors(all); await close(all);
});

test('a duplicated tab gets its own player id and leaves the first tab in its battle', async ({ browser }) => {
  const all = await team(browser), [A, B, C] = all; await A.click('#tmGo'); await expectTogether(A, [B, C]);
  await B.waitForTimeout(3200);   // the battle is kept for a reload every 3 s
  const before = await Q(B), kept = await B.evaluate(() => ({ ...sessionStorage })); expect(kept['qala.teamSession.v1']).toBeTruthy();
  const copy = await B.context().newPage();
  await copy.addInitScript(k => { if (!sessionStorage.getItem('qala.peerKey')) for (const x in k) sessionStorage.setItem(x, (k as any)[x]); }, kept);   // what "Duplicate tab" copies
  await copy.goto('/', { waitUntil: 'domcontentloaded' }); await copy.click('#openTeam'); await expect(copy.locator('#tmStat')).toContainText('Online', { timeout: 15_000 });
  expect(await copy.evaluate(() => { const q = (window as any).__qala; return { team: !!q.G.team, room: !!q.NET.room }; })).toEqual({ team: false, room: false });
  expect(await copy.evaluate(() => sessionStorage.getItem('qala.peerKey'))).not.toBe(kept['qala.peerKey']);
  expect((await Q(B)).peer).toBe(before.peer); await expectTogether(A, [B, C]); await expectSynced(all);
  await close(all);
});

test('the host sees at once when a guest has no battles left, and nothing starts', async ({ browser }) => {
  const all = await team(browser), [A, , C] = all;
  // used up on another device after joining: the host still sees the old number
  await C.evaluate(() => { const N = (window as any).__qala.NET, d = new Date(); const day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); localStorage.setItem('qala.plays', JSON.stringify({ day, n: 5 })); (window as any).__qala.PLAYS.load(); void N; });
  await A.click('#tmGo'); await expect(A.locator('#tmMsg')).toContainText('Cleo has no battles left today'); await expect(A.locator('#tmLobby')).toBeVisible();
  expect(await plays(A)).toBe(0); await close(all);
});

test('a server that is slow to answer at first does not lock a player out of team play', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 } }), p = await ctx.newPage(); let asked = 0;
  await p.route('**/health', r => ++asked <= 3 ? r.abort() : r.continue());
  await p.addInitScript(() => { localStorage.setItem('qala.tut.v1', '1'); localStorage.setItem('qala.gfx', 'classic'); });
  await p.goto('/', { waitUntil: 'domcontentloaded' }); await p.click('#openTeam');
  await expect(p.locator('#tmStat')).toContainText('Online', { timeout: 20_000 }); expect(asked).toBeGreaterThan(3);
  await create(p); await ctx.close();
});

test('in a team battle the battle button opens the settings, and the battle keeps going for everyone', async ({ browser }) => {
  const all = await team(browser, ['Anna', 'Bea']), [A, B] = all; await A.click('#tmGo'); await expectTogether(A, [B]);
  for (const P of [A, B]) {
    await P.bringToFront(); await expect(P.locator('#bPause')).toHaveAttribute('aria-label', 'Settings');
    const t0 = await A.evaluate(() => (window as any).__qala.G.t);
    await P.click('#bPause'); await expect(P.locator('#pause')).toHaveClass(/on/); await expect(P.locator('#pause h2')).toHaveText('Settings'); await expect(P.locator('#pQuit')).toBeHidden();
    const before = await P.locator('#vfxP').innerText(); await P.click('#vfxP'); await expect(P.locator('#vfxP')).not.toHaveText(before); await P.click('#vfxP');
    await expect.poll(() => A.evaluate(() => (window as any).__qala.G.t), { timeout: 10_000 }).toBeGreaterThan(t0 + 1);   // nobody paused
    await P.click('#pGo'); await expect(P.locator('#pause')).not.toHaveClass(/on/);
  }
  await expectSynced(all); noErrors(all); await close(all);
});

for (const n of [4, 5, 6]) test(n + ' players: a field each, all in the same battle, and back after a lost connection', async ({ browser }) => {
  const all = await team(browser, ['Anna', 'Bea', 'Cleo', 'Dina', 'Emre', 'Faris'].slice(0, n), false), [A, ...guests] = all, last = guests[guests.length - 1];   // not gated: passing every message through the test makes a queue of seconds with six
  // the largest update the host makes: every roster rides along with it
  const biggest = () => A.evaluate(() => new Promise<number>(done => { const N = (window as any).__qala.NET, room = N.room; let most = 0, k = 0; N.room = { ...room, emit: (t: string, d: any) => { most = Math.max(most, JSON.stringify({ t: 'ev', topic: t, data: d }).length); if (++k > 14) { N.room = room; done(most); } return room.emit(t, d); } }; }));
  await A.click('#tmGo'); await expectTogether(A, guests); await expectSynced(all);
  expect(await Promise.all(all.map(plays))).toEqual(all.map(() => 1));
  // every guest's own recruit lands on their own field on the host's board
  for (const g of guests) { const me = (await Q(g)).me; await A.evaluate(k => { (window as any).__qala.G.pl[k].coins = 500; }, me); await expect.poll(() => g.evaluate(() => (window as any).__qala.G.coins), { timeout: 20_000 }).toBeGreaterThan(400);
    await g.evaluate(() => (document.getElementById('bRec') as HTMLButtonElement).click()); await expect.poll(() => A.evaluate(k => (window as any).__qala.G.unitCount(k), me), { timeout: 15_000 }).toBe(1); }
  // the board opens on your own field, finger-sized, and a name scrolls to that player's field
  const view = () => last.evaluate(() => { const q = (window as any).__qala, cv = document.getElementById('cv') as any, st = document.getElementById('stage')!.getBoundingClientRect(), r = cv.getBoundingClientRect(); return [...Array(q.G.NP).keys()].filter((p: number) => { const z = q.G.zone(p), at = (i: number) => [r.left + q.cellCenter(i)[0] * cv._s, r.top + q.cellCenter(i)[1] * cv._s], [x0, y0] = at(z[0]), [x1, y1] = at(z[z.length - 1]); return y0 > st.top && y1 < st.bottom && x0 > st.left && x1 < st.right; }); });
  const own = (await Q(last)).me, far = n === 4 ? 3 - own : own >= n / 2 ? 0 : n - 1;   // seats follow the joining order; on the square the far one is diagonally across
  expect(await view()).toContain(own); expect(await view()).not.toContain(far);
  await last.screenshot({ path: 'test-results/team' + n + '-own.png' });
  await last.evaluate(p => (document.querySelector('#teamBar [data-f="' + p + '"]') as HTMLElement).click(), far); expect(await view()).toContain(far);
  await last.screenshot({ path: 'test-results/team' + n + '-first.png' });
  // the button on the board: the whole map shows every field, and tapping it again comes back to your own
  await last.click('#bView'); await expect.poll(view).toEqual([...Array(n).keys()]); await expect(last.locator('#bView')).toHaveText('My field');
  await last.screenshot({ path: 'test-results/team' + n + '-whole.png' });
  await last.click('#bView'); await expect.poll(async () => (await view()).includes(own)).toBe(true); await expect(last.locator('#bView')).toHaveText('Whole map');
  if (n === 4) expect(await last.evaluate(() => [...new Set((window as any).__qala.G.enemies.map((e: any) => Math.floor(e.d / 1e6)))].sort())).toEqual([0, 1, 2, 3]);   // raiders from every corner
  const before = await Q(last); await last.evaluate(() => (window as any).__qala.NET.room.drop(1500));
  await expect.poll(() => last.evaluate(() => (window as any).__qala.NET.connected), { timeout: 15_000 }).toBe(true);
  await expectTogether(A, guests); expect(await Q(last)).toMatchObject({ gid: before.gid, me: before.me, peer: before.peer });
  const size = await biggest(); console.log(n + ' players: biggest message ' + size); expect(size).toBeLessThan(24 * 1024);
  noErrors(all); await close(all);
});
