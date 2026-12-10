import { test, expect, type Browser } from '@playwright/test';
import { watchErrors, state } from './helpers';

/* Three players in separate browsers play one team battle through the server; a fourth sees them online. */
test('team play through the server', async ({ browser }) => {
  const errs: string[] = [];
  const open = async (b: Browser, nm: string) => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    const p = await ctx.newPage(); errs.push(...[]); const e = watchErrors(p, nm + ' '); (p as any)._errs = e;
    await p.goto('/'); await p.waitForTimeout(900);
    await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change'); await p.waitForTimeout(800);
    return p;
  };
  const A = await open(browser, 'Vuong'), B = await open(browser, 'Ali'), C = await open(browser, 'Omar'), D = await open(browser, 'Yusuf');
  await expect(A.locator('#tmStat')).toContainText('3 other players');
  await A.click('#tmCreate'); await A.waitForTimeout(1500);
  for (const P of [B, C]) { await P.locator('#tmOpen [data-join]').first().click(); await P.waitForTimeout(1500); await expect(P.locator('#tmMsg')).toContainText('Joined'); }
  await expect(A.locator('#tmGo')).toContainText('3 players');
  await A.click('#tmGo');
  for (let k = 0; k < 4; k++) { await A.waitForTimeout(2500); for (const P of [A, B, C]) await P.click('#bRec').catch(() => {}); }
  const [sa, sb, sc] = await Promise.all([state(A), state(B), state(C)]);
  expect(sa.team && sb.team && sc.team).toBe(true);
  expect(sb.wave).toBe(sa.wave); expect(sc.wave).toBe(sa.wave);
  expect(Math.abs(sb.enemies - sa.enemies)).toBeLessThanOrEqual(2);
  await C.close();
  await A.waitForTimeout(2500);
  expect((await state(A)).over).toBe(false);
  for (const P of [A, B, D]) errs.push(...(P as any)._errs);
  expect(errs).toEqual([]);
});
