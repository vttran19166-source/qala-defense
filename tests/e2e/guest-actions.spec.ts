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
