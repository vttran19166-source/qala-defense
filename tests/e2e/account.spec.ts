import { test, expect, type Page } from '@playwright/test';
import { watchErrors, state } from './helpers';

const uniq = () => 'T' + Math.random().toString(36).slice(2, 9);
// progress lives per account: KEY for a guest, KEY@name when signed in
const progOf = (p: Page) => p.evaluate(() => { const a = JSON.parse(localStorage.getItem('qala.acct') || 'null'); return JSON.parse(localStorage.getItem('qala.progress.v2' + (a ? '@' + a.name.toLowerCase() : '')) || 'null'); });

test('accounts: create, save online, load on a second device, daily battles counted on the server', async ({ browser }) => {
  test.setTimeout(180_000);
  const name = uniq(), pass = 'secret123';
  // device A: play a little, then create an account
  const a = await browser.newContext(); const pa = await a.newPage(); const errA = watchErrors(pa, 'A ');
  await pa.goto('/');
  await pa.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await expect(pa.locator('#openAcct')).toBeVisible();
  await pa.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await expect(pa.locator('#openAcct')).toContainText('create account');
  await pa.evaluate(() => { const s = JSON.parse(localStorage.getItem('qala.progress.v2')!); s.stars = 4321; s.upd = Date.now(); localStorage.setItem('qala.progress.v2', JSON.stringify(s)); });
  await pa.reload();
  await pa.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await pa.locator('#lvls .lvl').first().click(); await pa.waitForTimeout(500);   // battle 1 (counted on this device before the account exists)
  await pa.click('#bPause'); await pa.click('#pQuit');
  await pa.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await pa.click('#openAcct');
  await pa.fill('#acName', name); await pa.fill('#acPass', pass);
  await pa.click('#acNew');
  await expect(pa.locator('#acMsg')).toContainText('Account created');
  await expect(pa.locator('#acWho')).toHaveText(name);
  // a taken name is refused
  const dup = await pa.evaluate(async n => (await fetch('/api/register', { method: 'POST', body: JSON.stringify({ name: n.toLowerCase(), pass: 'whatever1' }) })).status, name);
  expect(dup).toBe(409);
  // progress changes are pushed online
  await pa.click('#acX');
  await pa.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await pa.locator('#lvls .lvl').first().click(); await pa.waitForTimeout(500);   // battle 2, counted on the account
  await pa.evaluate(() => { const w = window as any; w.__qala.G.over = true; });
  await pa.waitForTimeout(2500);
  const starsA = (await progOf(pa)).stars;
  expect(starsA).toBeGreaterThanOrEqual(4321);

  // device B: fresh browser, sign in, gets A's progress and the account's battle count
  const b = await browser.newContext(); const pb = await b.newPage(); const errB = watchErrors(pb, 'B ');
  await pb.goto('/');
  expect((await progOf(pb)).stars).toBe(0);
  await pb.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await pb.click('#openAcct');
  await pb.fill('#acName', name); await pb.fill('#acPass', 'wrong-pass');
  await pb.click('#acIn');
  await expect(pb.locator('#acMsg')).toContainText('Wrong name or password');
  await pb.fill('#acPass', pass); await pb.click('#acIn');
  await expect(pb.locator('#acMsg')).toContainText('Signed in');
  await expect.poll(async () => (await progOf(pb)).stars).toBe(starsA);
  await pb.click('#acX');
  await expect(pb.locator('#plays')).toContainText('3/5');   // 1 before the account + 1 after = 2 used

  // use up the rest on B; the server refuses a 6th battle even if a device's own count is wiped
  await pb.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  for (let k = 0; k < 3; k++) { await pb.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click()); await pb.locator('#lvls .lvl').first().click(); await pb.waitForTimeout(400); await pb.click('#bPause'); await pb.click('#pQuit'); }
  await expect(pb.locator('#plays')).toContainText('0/5');
  const sixth = await pb.evaluate(async () => {
    const a = JSON.parse(localStorage.getItem('qala.acct')!);
    return (await fetch('/api/play', { method: 'POST', headers: { 'x-qala-acct': encodeURIComponent(a.name), authorization: 'Bearer ' + a.token }, body: '{}' })).status;
  });
  expect(sixth).toBe(429);
  // device A still thinks it has battles left; starting one is stopped by the server
  await pa.goto('/'); await pa.evaluate(() => localStorage.setItem('qala.plays', '{}'));
  await pa.reload(); await pa.waitForTimeout(1500);
  await expect(pa.locator('#plays')).toContainText('0/5');

  // signing out takes the account's items off this device: back to its own guest progress
  await pb.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await pb.click('#openAcct'); await pb.click('#acOutB');
  await pb.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await expect(pb.locator('#openAcct')).toContainText('create account');
  expect((await progOf(pb)).stars).toBe(0);
  // signing back in brings them back
  await pb.click('#openAcct'); await pb.fill('#acName', name); await pb.fill('#acPass', pass); await pb.click('#acIn');
  await expect(pb.locator('#acMsg')).toContainText('Signed in');
  await expect.poll(async () => (await progOf(pb)).stars).toBe(starsA);
  expect(errA.concat(errB)).toEqual([]);
  await a.close(); await b.close();
});

test('a solo battle survives a reload and carries on', async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto('/');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls .lvl').first().click();
  for (let k = 0; k < 6; k++) { await page.click('#bRec').catch(() => {}); await page.waitForTimeout(250); }
  await page.waitForTimeout(9000);
  const before = await state(page);
  expect(before.wave).toBeGreaterThanOrEqual(2);
  await page.reload();
  await expect(page.locator('#resumeB')).toBeVisible();
  await expect(page.locator('#resumeB')).toContainText('wave');
  await page.click('#resumeB');
  await expect(page.locator('#pause')).toHaveClass(/on/);
  const after = await state(page);
  expect(after.wave).toBe(before.wave);
  expect(after.cells).toBe(before.cells);
  expect(Math.abs(after.coins - before.coins)).toBeLessThan(80);
  await page.click('#pGo');
  await page.waitForTimeout(6000);
  const later = await state(page);
  expect(later.over).toBe(false);
  expect(later.wave).toBeGreaterThanOrEqual(after.wave);
  // quitting forgets it
  await page.click('#bPause'); await page.click('#pQuit');
  await expect(page.locator('#resumeB')).toBeHidden();
  expect(errs).toEqual([]);
});
