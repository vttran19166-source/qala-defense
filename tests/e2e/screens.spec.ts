import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

/* Opens every screen and panel once and uses the main battle actions. Catches broken wiring between modules. */
test('every screen and panel opens without errors', async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto('/');
  await page.click('#openArm'); await page.waitForTimeout(600);
  await expect(page.locator('#armory')).toBeVisible();
  await page.click('#tT'); await page.waitForTimeout(200);
  await page.click('#tG'); await page.waitForTimeout(200);
  await page.click('#tU'); await page.waitForTimeout(200);
  await page.locator('#ulist .ut[title="Falconer"]').click(); await page.waitForTimeout(300);
  await expect(page.locator('#udet')).toBeVisible();
  await expect(page.locator('#udF')).toContainText('Expand the Flock');
  await page.click('#udX'); await page.waitForTimeout(200);
  await page.click('#aBack'); await page.waitForTimeout(400);
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls button, #lvls .lvl').first().click();
  await page.waitForTimeout(600);
  await page.evaluate(() => { const G = (window as any).__qala.G; G.coins = 3000; G.gems = 40; });
  for (let k = 0; k < 14; k++) { await page.click('#bRec'); await page.waitForTimeout(120); }
  for (const id of ['#bUpg', '#bRoul', '#bMyth']) {
    await page.click(id); await page.waitForTimeout(500);
    await page.screenshot({ path: `test-results/panel_${id.slice(1)}.png` });
    await page.mouse.click(200, 120); await page.waitForTimeout(300);   // tap outside closes the panel
  }
  await page.click('#bMergeAll').catch(() => {}); await page.waitForTimeout(500);
  await page.click('#bSpd'); await page.waitForTimeout(300);
  // tap a defender: selection + info
  const tile = await page.evaluate(() => { const q = (window as any).__qala, i = q.G.cells.findIndex((c: any) => c); const cv = document.getElementById('cv') as any, r = cv.getBoundingClientRect(); return { i, r: { x: r.left, y: r.top, w: r.width, h: r.height } }; });
  expect(tile.i).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(3000);
  await page.click('#bPause'); await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/pause.png' });
  expect(errs).toEqual([]);
});
