import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

test('account level: battle XP, level-up reward and the menu bar', async ({ page }) => {
  const errs = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('qala.progress.v2')!); s.xp = 480; s.stars = 0; s.upd = Date.now(); localStorage.setItem('qala.progress.v2', JSON.stringify(s)); });
  await page.reload();
  await expect(page.locator('#aLvl')).toContainText('Level 1');
  await expect(page.locator('#aLvl')).toContainText('480 / 500 XP');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls .lvl').first().click();
  await page.waitForTimeout(600);
  await page.evaluate(() => { const G = (window as any).__qala.G; G.wave = 3; G.over = true; G.reason = 'test'; });
  await expect(page.locator('#end')).toHaveClass(/on/);
  await expect(page.locator('#eX')).toContainText('+30 XP');
  await expect(page.locator('#eX')).toContainText('Account level 2! +50 stars');
  await page.screenshot({ path: 'test-results/levelup-end.png' });
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem('qala.progress.v2')!));
  expect(p.xp).toBe(510);
  expect(p.stars).toBe(9 + 50);   // 3 waves × level 1 × 3 stars, plus the level-up reward
  await page.click('#eMenu');
  await expect(page.locator('#aLvl')).toContainText('Level 2');
  await expect(page.locator('#aLvl')).toContainText('10 / 600 XP');
  await page.screenshot({ path: 'test-results/levelbar.png' });
  expect(errs).toEqual([]);
});
