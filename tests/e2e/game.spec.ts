import { test, expect } from '@playwright/test';
import { watchErrors, state } from './helpers';

test('menu loads and a battle runs', async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto('/');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await expect(page.locator('#lvls button, #lvls .lvl').first()).toBeVisible();
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  expect(await page.locator('#lvls button, #lvls .lvl').count()).toBe(8);
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls button, #lvls .lvl').first().click();
  await page.waitForTimeout(800);
  for (let k = 0; k < 6; k++) { await page.click('#bRec').catch(() => {}); await page.waitForTimeout(300); }
  await page.waitForTimeout(6000);
  const s = await state(page);
  expect(s.cells).toBeGreaterThan(0);
  expect(s.wave).toBeGreaterThanOrEqual(1);
  expect(s.over).toBe(false);
  await page.screenshot({ path: 'test-results/battle.png' });
  expect(errs).toEqual([]);
});

test('fixed timestep: game speed does not depend on frame rate', async ({ page }) => {
  // Use Classic 2D so we measure the fixed-timestep loop rather than SwiftShader software-WebGL stalls (HD PixiJS is covered in the next test)
  await page.addInitScript(() => localStorage.setItem('qala.gfx', 'classic'));
  await page.goto('/');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls button, #lvls .lvl').first().click();
  await page.waitForTimeout(2000);
  // measure game time over ~3 s of real time, normal and with the main thread made slow
  const measure = () => page.evaluate(async () => { const G = (window as any).__qala.G; const t0 = G.t, r0 = performance.now(); await new Promise(r => setTimeout(r, 3000)); return (G.t - t0) / ((performance.now() - r0) / 1000); });
  const normal = await measure();
  await page.evaluate(() => { (window as any).__slow = setInterval(() => { const e = performance.now() + 40; while (performance.now() < e); }, 50); });
  const slowed = await measure();
  await page.evaluate(() => clearInterval((window as any).__slow));
  expect(normal).toBeGreaterThan(1.3);                 // 1x is 1.5x real time
  expect(Math.abs(slowed - normal) / normal).toBeLessThan(0.15);
});

test('HD graphics (PixiJS) load on demand and switch back to Classic', async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto('/');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls button, #lvls .lvl').first().click();
  await page.waitForFunction(() => !!(window as any).PIXI, null, { timeout: 30_000 });
  const hd = page.locator('#hdcv');
  await expect(hd).toBeVisible();
  await page.waitForTimeout(1500);
  // the PixiJS canvas really has a picture on it (not blank)
  const shot = (await hd.screenshot()).toString('base64');
  const colours = await page.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const t = document.createElement('canvas'); t.width = 60; t.height = 60; const x = t.getContext('2d')!; x.drawImage(im, 0, 0, 60, 60); const d = x.getImageData(0, 0, 60, 60).data; const seen = new Set<number>(); for (let k = 0; k < d.length; k += 4) seen.add((d[k] >> 4) << 8 | (d[k + 1] >> 4) << 4 | (d[k + 2] >> 4)); return seen.size; }, shot);
  expect(colours).toBeGreaterThan(40);          // a real picture, not an empty canvas
  await page.screenshot({ path: 'test-results/hd.png' });
  // switch to Classic from the pause menu, then back to HD
  await page.click('#bPause'); await page.click('#gfxP');
  await expect(hd).toBeHidden();
  await expect(page.locator('#gfxP')).toContainText('Classic');
  await page.click('#gfxP');
  await expect(hd).toBeVisible();
  expect(errs).toEqual([]);
});

test('performance overlay shows with ?perf', async ({ page }) => {
  await page.goto('/?perf');
  await page.waitForTimeout(2200);
  await expect(page.locator('#perfBox')).toContainText('fps');
});
