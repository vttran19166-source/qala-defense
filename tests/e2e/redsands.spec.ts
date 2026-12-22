import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

test('Red Sands: locked, then once a day with red orbs counted by the server', async ({ page }) => {
  const errs = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());
  await expect(page.locator('#rsCard')).toBeVisible();
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());
  await expect(page.locator('#rsCard')).toContainText('Opens at account level 15');
  // an account at level 15 with Iron Citadel cleared
  const name = 'R' + Math.random().toString(36).slice(2, 9);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('qala.progress.v2')!); s.xp = 16100; s.fc = { 4: 1 }; s.upd = Date.now(); localStorage.setItem('qala.progress.v2', JSON.stringify(s)); });
  await page.reload();
  await page.evaluate(() => (document.getElementById('openSet') as HTMLElement).click());
  await page.click('#openAcct'); await page.fill('#acName', name); await page.fill('#acPass', 'secret123'); await page.click('#acNew');
  await expect(page.locator('#acMsg')).toContainText('Account created');
  await page.click('#acX');
  await page.reload(); await page.waitForTimeout(1500);
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());
  await expect(page.locator('#rsGo')).toBeVisible();
  await expect(page.locator('#plays')).toContainText('5/5');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());
  await page.click('#rsGo');
  await expect(page.locator('#hLv')).toHaveText('Red Sands');
  await expect(page.locator('#hWv')).toHaveText(/^Wave \d+$/);
  await page.waitForTimeout(1500);
  // Red Sands does not use one of the 5 daily battles; a second start the same day is refused
  const second = await page.evaluate(async () => { const a = JSON.parse(localStorage.getItem('qala.acct')!); return (await fetch('/api/rs-start', { method: 'POST', headers: { 'x-qala-acct': encodeURIComponent(a.name), authorization: 'Bearer ' + a.token }, body: '{}' })).status; });
  expect(second).toBe(409);
  // claim wave 60 after 2 seconds: the server caps it at the fastest possible pace, so no red orbs
  await page.evaluate(() => { const G = (window as any).__qala.G; G.wave = 60; G.over = true; G.reason = 'Too many enemies on the road'; });
  await expect(page.locator('#eT')).toHaveText('Red Sands');
  await expect(page.locator('#eX')).toContainText('+0 red orbs (0 total)');
  await page.click('#eMenu');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());
  await expect(page.locator('#rsCard')).toContainText('Played today');
  await page.screenshot({ path: 'test-results/redsands-card.png' });
  expect(errs).toEqual([]);
});
