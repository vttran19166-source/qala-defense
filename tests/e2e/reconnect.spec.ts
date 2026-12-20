import { test, expect, type Browser, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

/* A phone that drops its connection in a team battle (another app opened, the screen turned off, signal lost) comes
   back as the same player: the team waits for it and the battle goes on, for a guest and for the host. */
test('a guest and the host who drop their connection come back to the same team battle', async ({ browser }) => {
  test.setTimeout(240_000);
  const toasts: Record<string, string[]> = { Vuong: [], Ali: [] };
  const open = async (b: Browser, nm: string) => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    const p = await ctx.newPage(); watchErrors(p, nm + ' ');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.exposeFunction('__toastSeen', (t: string) => toasts[nm].push(t));
    await p.addInitScript(() => {
      localStorage.setItem('qala.tut.v1', '1');
      new MutationObserver(() => { const t = document.getElementById('toast'); if (t && t.textContent && (t as any)._seen !== t.textContent) { (t as any)._seen = t.textContent; (window as any).__toastSeen(t.textContent); } })
        .observe(document, { subtree: true, childList: true, characterData: true });
    });
    await p.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 });
    await p.click('#openTeam');
    await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change');
    return p;
  };
  const A = await open(browser, 'Vuong'), B = await open(browser, 'Ali');
  await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate');
  const code = await A.locator('#tmCodeShow').innerText();
  await B.bringToFront(); await B.fill('#tmCode', code); await B.click('#tmJoin');
  await expect(B.locator('#tmMsg')).toContainText('Joined');
  await A.bringToFront();
  await expect(A.locator('#tmGo')).toBeEnabled();
  await A.click('#tmGo');
  await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.t), { timeout: 15_000 }).toBeGreaterThan(2);
  const peerOf = (P: Page) => P.evaluate(() => (window as any).__qala.NET.peers.find((x: any) => x.sameTab)?.peer);
  const guestPeer = await peerOf(B);

  // 1. the guest's connection drops; it reconnects by itself with the same player id, and the host takes it back
  await B.evaluate(() => (window as any).__qala.NET.room.drop(3000));   // 3 seconds without signal
  await expect.poll(() => B.evaluate(() => (window as any).__qala.NET.connected), { timeout: 20_000 }).toBe(true);
  expect(await peerOf(B)).toBe(guestPeer);
  await A.bringToFront();
  await expect.poll(() => toasts.Vuong.some(t => /Ali lost connection/.test(t)), { timeout: 10_000 }).toBe(true);
  await expect.poll(() => toasts.Vuong.some(t => /Ali is back/.test(t)), { timeout: 20_000 }).toBe(true);
  expect(await A.evaluate(() => (window as any).__qala.G.over)).toBe(false);
  expect(await B.evaluate(() => (window as any).__qala.G.over)).toBe(false);
  expect(await B.evaluate(() => (window as any).__qala.NET.actionsAvailable())).toBe(true);
  // the guest's actions still count: a recruit after the reconnect reaches the host
  const before = await A.evaluate(() => (window as any).__qala.G.unitCount(1));
  await B.bringToFront(); await B.evaluate(() => (window as any).__qala.G.coins = 500);
  await B.evaluate(() => (document.getElementById('bRec') as HTMLButtonElement).click());
  await A.bringToFront();
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.unitCount(1)), { timeout: 20_000 }).toBeGreaterThan(before);

  // 2. the host's connection drops: the guest waits (paused), the host comes back, the battle goes on for both
  const t0 = await A.evaluate(() => (window as any).__qala.G.t);
  await A.evaluate(() => (window as any).__qala.NET.room.drop(3000));
  await expect.poll(() => A.evaluate(() => (window as any).__qala.NET.connected), { timeout: 20_000 }).toBe(true);
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.t), { timeout: 20_000 }).toBeGreaterThan(t0 + 2);
  await B.bringToFront();
  await expect.poll(() => toasts.Ali.some(t => /host lost connection/.test(t)), { timeout: 10_000 }).toBe(true);
  await expect.poll(() => toasts.Ali.some(t => /host is back/.test(t)), { timeout: 20_000 }).toBe(true);
  expect(await A.evaluate(() => (window as any).__qala.G.over)).toBe(false);
  expect(await B.evaluate(() => (window as any).__qala.G.over)).toBe(false);
  // 3. the host opens another app: the phone freezes the page (no connection lost yet). The guest waits, then goes on.
  const cdp = await A.context().newCDPSession(A);
  await B.bringToFront();
  await cdp.send('Debugger.enable'); await cdp.send('Debugger.pause');   // the host's game stops, its connection stays open
  await expect.poll(() => toasts.Ali.some(t => /Waiting for the host/.test(t)), { timeout: 15_000 }).toBe(true);
  await B.waitForTimeout(4000);
  await cdp.send('Debugger.resume'); await cdp.send('Debugger.disable');
  await A.bringToFront();
  await expect.poll(() => toasts.Ali.filter(t => /host is back/.test(t)).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  expect(await A.evaluate(() => (window as any).__qala.G.over)).toBe(false);
  expect(await B.evaluate(() => (window as any).__qala.G.over)).toBe(false);
  console.log('host toasts:', toasts.Vuong.join(' | '));
  console.log('guest toasts:', toasts.Ali.join(' | '));
  for (const P of [A, B]) await P.context().close();   // or their battles keep running behind the next test
});

/* A phone that reloads the page in a team battle (iPhones often do after a while in the background) rejoins it by
   itself: a guest is rebuilt from the host's updates, the host's battle is restored; neither uses another battle. */
test('a guest and the host who reload the page rejoin the same team battle', async ({ browser }) => {
  test.setTimeout(240_000);
  const toasts: Record<string, string[]> = { Vuong: [], Ali: [] };
  const open = async (b: Browser, nm: string) => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    const p = await ctx.newPage(); watchErrors(p, nm + ' ');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.exposeFunction('__toastSeen', (t: string) => toasts[nm].push(t));
    await p.addInitScript(() => {
      localStorage.setItem('qala.tut.v1', '1');
      new MutationObserver(() => { const t = document.getElementById('toast'); if (t && t.textContent && (t as any)._seen !== t.textContent) { (t as any)._seen = t.textContent; (window as any).__toastSeen(t.textContent); } })
        .observe(document, { subtree: true, childList: true, characterData: true });
    });
    await p.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 });
    await p.click('#openTeam');
    await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change');
    return p;
  };
  const A = await open(browser, 'Vuong'), B = await open(browser, 'Ali');
  await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate');
  const code = await A.locator('#tmCodeShow').innerText();
  await B.bringToFront(); await B.fill('#tmCode', code); await B.click('#tmJoin');
  await expect(B.locator('#tmMsg')).toContainText('Joined');
  await A.bringToFront(); await expect(A.locator('#tmGo')).toBeEnabled(); await A.click('#tmGo');
  await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.t), { timeout: 15_000 }).toBeGreaterThan(4);
  const plays = (P: Page) => P.evaluate(() => JSON.parse(localStorage.getItem('qala.plays') || '{}').n || 0);
  const gid = await A.evaluate(() => (window as any).__qala.NET.gid), playsB = await plays(B), playsA = await plays(A);
  await B.waitForTimeout(3500);   // the session is kept every 3 seconds

  // 1. the guest reloads: back in the same battle, its field and actions working, no battle used
  await B.bringToFront(); await B.reload();
  await expect.poll(() => B.evaluate(() => (window as any).__qala.G?.team && (window as any).__qala.NET.gid), { timeout: 30_000 }).toBe(gid);
  expect(await B.evaluate(() => (window as any).__qala.G.me)).toBe(1);
  expect(await plays(B)).toBe(playsB);
  await A.bringToFront();
  const before = await A.evaluate(() => (window as any).__qala.G.unitCount(1));
  await B.bringToFront(); await B.evaluate(() => { (window as any).__qala.G.coins = 500; (document.getElementById('bRec') as HTMLButtonElement).click(); });
  await A.bringToFront();
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.unitCount(1)), { timeout: 20_000 }).toBeGreaterThan(before);

  // 2. the host reloads: its battle comes back at the same wave, and the guest carries on with it
  await A.waitForTimeout(3500);
  const wave = await A.evaluate(() => (window as any).__qala.G.wave), units = await A.evaluate(() => (window as any).__qala.G.unitCount(0));
  await A.reload();
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G?.team && (window as any).__qala.NET.role === 'host' && (window as any).__qala.NET.gid), { timeout: 30_000 }).toBe(gid);
  expect(await A.evaluate(() => (window as any).__qala.G.wave)).toBeGreaterThanOrEqual(wave);
  expect(await A.evaluate(() => (window as any).__qala.G.unitCount(0))).toBe(units);
  expect(await plays(A)).toBe(playsA);
  const t1 = await A.evaluate(() => (window as any).__qala.G.t);
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.t), { timeout: 15_000 }).toBeGreaterThan(t1 + 2);
  await B.bringToFront();
  await expect.poll(() => B.evaluate(() => !(window as any).__qala.NET.hostAwayT && !(window as any).__qala.G.over), { timeout: 20_000 }).toBe(true);
  console.log('host toasts:', toasts.Vuong.join(' | '));
  console.log('guest toasts:', toasts.Ali.join(' | '));
  for (const P of [A, B]) await P.context().close();   // or their battles keep running behind the next test
});
