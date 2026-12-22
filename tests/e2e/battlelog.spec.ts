import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

/* Battle log: a finished battle is kept with its damage, opens from the end screen, reaches the account, and shows on another device. */
test('battle log: kept after a battle, copied, and on the account for the next device', async ({ browser }) => {
  test.setTimeout(150_000);
  const open = async () => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await p.goto('/'); await p.waitForTimeout(1000); return p; };
  const A = await open(), errs = watchErrors(A), name = 'L' + Math.random().toString(36).slice(2, 9);
  await A.evaluate(() => (document.getElementById('openAcct') as HTMLElement).click());
  await A.fill('#acName', name); await A.fill('#acPass', 'secret123'); await A.click('#acNew'); await expect(A.locator('#acMsg')).toContainText('Account created'); await A.click('#acX');
  await A.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click()); await A.locator('#lvls .lvl').first().click();
  await A.evaluate(() => { const q = (window as any).__qala, G = q.G, put = (i: number, id: string) => { G.cells[i] = { u: q.UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; }; put(1, 'blaze'); put(4, 'sunarch'); });
  await expect.poll(() => A.evaluate(() => { const G = (window as any).__qala.G; return !!(G.dlog && G.dlog[0] && G.dlog[0].blaze); }), { timeout: 30_000 }).toBe(true);
  await A.evaluate(() => { const G = (window as any).__qala.G; G.over = true; G.reason = 'Too many enemies on the road'; });
  await A.click('#eLog'); await expect(A.locator('#blList li').first()).toContainText('Oasis Gate');
  await expect(A.locator('#blList .bld')).toContainText('Flame Sword Master'); await expect(A.locator('#blList .bld')).toContainText('Too many enemies on the road');
  await A.click('#blCopy'); expect(await A.evaluate(() => navigator.clipboard.readText())).toContain('Flame Sword Master');
  await A.click('#blX'); await expect(A.locator('#end')).toHaveClass(/on/);   // back to where it was opened
  // another device, same account
  const B = await open(), errsB = watchErrors(B);
  await B.evaluate(() => (document.getElementById('openAcct') as HTMLElement).click());
  await B.fill('#acName', name); await B.fill('#acPass', 'secret123'); await B.click('#acIn'); await expect.poll(() => B.evaluate(() => (window as any).__qala.ACCT.signedIn())).toBe(true); await B.reload(); await B.waitForTimeout(1200);
  await B.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click()); await B.click('#openLog');
  await expect(B.locator('#blList li').first()).toContainText('Oasis Gate', { timeout: 10_000 }); await B.locator('#blList .blh').first().click(); await expect(B.locator('#blList .bld')).toContainText('Flame Sword Master');
  // a broken record is refused
  expect(await B.evaluate(async () => { const a = JSON.parse(localStorage.getItem('qala.acct')!); return (await fetch('/api/log-add', { method: 'POST', headers: { 'content-type': 'application/json', 'x-qala-acct': encodeURIComponent(a.name), authorization: 'Bearer ' + a.token }, body: JSON.stringify({ r: [{ v: 1, id: 'x' }] }) })).status; })).toBe(400);
  expect([...errs, ...errsB]).toEqual([]);
  await A.context().close(); await B.context().close();
});
