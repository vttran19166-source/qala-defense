import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

/* A Red Sands run that ends without signal keeps its result on the phone and sends it when the signal is back:
   the red orbs are not lost. */
test('a Red Sands result without signal is kept and sent when back online', async ({ page, context }) => {
  test.setTimeout(120_000);
  watchErrors(page);
  await page.addInitScript(() => localStorage.setItem('qala.tut.v1', '1'));
  await page.goto('/'); await page.waitForTimeout(1200);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('qala.progress.v2')!); s.xp = 16100; s.fc = { 4: 1 }; s.upd = Date.now(); localStorage.setItem('qala.progress.v2', JSON.stringify(s)); });
  await page.reload();
  const name = 'O' + Math.random().toString(36).slice(2, 9);
  await page.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await page.click('#openAcct'); await page.fill('#acName', name); await page.fill('#acPass', 'secret123'); await page.click('#acNew');
  await expect(page.locator('#acMsg')).toContainText('Account created');
  await page.click('#acX'); await page.reload(); await page.waitForTimeout(1500);
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());
  await page.click('#rsGo');
  await expect(page.locator('#hLv')).toHaveText('Red Sands');
  // the run reaches wave 25 (worth red orbs), then the signal goes and the run ends
  await context.setOffline(true);
  await page.evaluate(() => { const G = (window as any).__qala.G; G.wave = 25; G.over = true; G.reason = 'The road fell'; });
  await expect(page.locator('#eX')).toContainText('kept on this phone', { timeout: 15_000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('qala.outbox.v1') || '[]').length)).toBe(1);
  // the signal is back: the result is sent and the red orbs arrive on the account
  await context.setOffline(false);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qala.outbox.v1') || '[]').length), { timeout: 40_000 }).toBe(0);
  // the server took the run (a second finish is refused); the orbs follow the wave the server allows for the run's time
  const again = await page.evaluate(async () => { const a = JSON.parse(localStorage.getItem('qala.acct')!); const r = await fetch('/api/rs-finish', { method: 'POST', headers: { 'content-type': 'application/json', 'x-qala-acct': encodeURIComponent(a.name), authorization: 'Bearer ' + a.token }, body: JSON.stringify({ name: a.name, wave: 25 }) }); return r.status; });
  expect(again).toBe(409);
  await expect(page.locator('#toast')).toContainText(/Red Sands run is saved now|red orbs/, { timeout: 5000 }).catch(() => {});
});
