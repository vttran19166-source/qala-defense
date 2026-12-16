import { test, expect, type Browser } from '@playwright/test';
import { watchErrors } from './helpers';

/* A guest's tap reaches the host a moment later. A double tap on Sell or on the roulette in that moment must still be
   one sell and one spin; the sold unit leaves the guest's screen at once. */
test('a guest double-tapping Sell or the roulette sells once and spins once', async ({ browser }) => {
  test.setTimeout(180_000);
  const open = async (b: Browser, nm: string) => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    const p = await ctx.newPage(); watchErrors(p, nm + ' ');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1'));
    await p.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 });
    await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change');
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

  // the host gives the guest a stack of 3 on an empty tile of the guest's field, and gems for the roulette
  const tile = await A.evaluate(() => {
    const Q = (window as any).__qala, G = Q.G, u = Q.UNITS.findIndex((x: any) => x.tier === 0 && !x.team);
    const i = G.cells.findIndex((c: any, j: number) => !c && Q.modOf ? Q.modOf(j) === 1 : !c && j >= 18);
    G.cells[i] = { u, n: 3, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; G.pl[1].gems = 40; return i;
  });
  await expect.poll(() => B.evaluate(i => (window as any).__qala.G.cells[i]?.n, tile), { timeout: 15_000 }).toBe(3);

  // Sell, tapped twice at once: the second waits; the unit leaves the guest's tile at once
  await B.bringToFront();
  const sells = await B.evaluate(i => { const Q = (window as any).__qala; const a = Q.doAct('s', i), b = Q.doAct('s', i); return { a, b, nNow: Q.G.cells[i]?.n }; }, tile);
  expect(sells.nNow).toBe(2);           // shown at once
  expect(sells.b).not.toBe(sells.a);    // the second tap was not sent
  await A.bringToFront();
  await expect.poll(() => A.evaluate(i => (window as any).__qala.G.cells[i]?.n, tile), { timeout: 15_000 }).toBe(2);
  await A.waitForTimeout(2000);
  expect(await A.evaluate(i => (window as any).__qala.G.cells[i]?.n, tile)).toBe(2);   // still one sell
  await B.bringToFront();
  await expect.poll(() => B.evaluate(i => (window as any).__qala.G.cells[i]?.n, tile), { timeout: 15_000 }).toBe(2);   // and the guest agrees

  // the roulette, tapped three times at once: one spin (one payment)
  await A.bringToFront();
  const gems0 = await A.evaluate(() => (window as any).__qala.G.pl[1].gems);
  await B.bringToFront();
  await B.evaluate(() => { const Q = (window as any).__qala; Q.doAct('o', 0); Q.doAct('o', 0); Q.doAct('o', 0); });
  await A.bringToFront();
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.pl[1].gems), { timeout: 15_000 }).toBeLessThan(gems0);
  await A.waitForTimeout(2000);
  const cost = await A.evaluate(() => (window as any).__qala.G.rouletteCost(0));
  expect(gems0 - await A.evaluate(() => (window as any).__qala.G.pl[1].gems)).toBe(cost);
});

/* Three players: two guests act at the same time (recruit, move, sell, upgrade). Each guest sees its own certain actions at
   once, and afterwards the host's battle and both guests' screens agree exactly: nothing lost, nothing done twice. */
test('three players: two guests acting at once end up exactly as the host', async ({ browser }) => {
  test.setTimeout(180_000);
  const open = async (b: Browser, nm: string) => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    const p = await ctx.newPage(); watchErrors(p, nm + ' ');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1'));
    await p.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 });
    await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change');
    return p;
  };
  const A = await open(browser, 'Vuong'), B = await open(browser, 'Ali'), C = await open(browser, 'Omar');
  await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate');
  const code = await A.locator('#tmCodeShow').innerText();
  for (const P of [B, C]) { await P.bringToFront(); await P.fill('#tmCode', code); await P.click('#tmJoin'); await expect(P.locator('#tmMsg')).toContainText('Joined'); }
  await A.bringToFront(); await expect(A.locator('#tmGo')).toContainText('3 players'); await A.click('#tmGo');
  for (const P of [B, C]) await expect.poll(() => P.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);
  const slotOf = async (P: any) => P.evaluate(() => (window as any).__qala.G.me);
  const guests = [B, C], slots = [await slotOf(B), await slotOf(C)];
  await A.evaluate(() => { for (const S of (window as any).__qala.G.pl) { S.coins = 5000; S.gems = 50; } });
  await B.waitForTimeout(1200);

  // both guests at once: 3 recruits each, then a move, an upgrade and a sell
  const run = (P: any, slot: number) => P.evaluate(async (slot: number) => {
    const Q = (window as any).__qala, G = Q.G, base = slot * 18, wait = (ms: number) => new Promise(r => setTimeout(r, ms));
    for (let k = 0; k < 3; k++) { while (Q.NET.pendingRecruit != null) await wait(20); Q.doAct('r'); await wait(30); }
    while (Q.NET.pendingRecruit != null) await wait(20);
    await wait(400);
    const from = G.cells.findIndex((c: any, j: number) => c && j >= base && j < base + 18), to = G.cells.findIndex((c: any, j: number) => !c && j >= base && j < base + 18);
    const moved = G.cells[from]; Q.doAct('w', from, to); const movedNow = G.cells[to] === moved;
    const up0 = G.pl[slot].up[0]; Q.doAct('u', 0); const upNow = G.pl[slot].up[0] === up0 + 1;
    const sellAt = G.cells.findIndex((c: any, j: number) => c && j >= base && j < base + 18), n0 = G.cells[sellAt].n; Q.doAct('s', sellAt);
    const soldNow = (G.cells[sellAt]?.n || 0) === n0 - 1;
    return { movedNow, upNow, soldNow };
  }, slot);
  const res = await Promise.all(guests.map((P, k) => run(P, slots[k])));
  for (const r of res) expect(r).toEqual({ movedNow: true, upNow: true, soldNow: true });   // shown at once on the guest's own screen
  await A.bringToFront(); await A.waitForTimeout(2500);
  const view = (P: any) => P.evaluate(() => { const G = (window as any).__qala.G; return { cells: G.cells.map((c: any) => c ? c.u + 'x' + c.n : '-').join(','), up: G.pl.map((S: any) => S.up.join('/')).join(' '), units: G.pl.map((_: any, p: number) => G.unitCount(p)).join(' ') }; });
  const host = await view(A);
  for (const P of guests) { await P.bringToFront(); await expect.poll(() => view(P), { timeout: 10_000 }).toEqual(host); }
  const units = host.units.split(' ').map(Number);
  for (const s of slots) expect(units[s]).toBe(2);   // 3 recruited, 1 sold: exactly once each
});
