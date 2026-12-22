import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { watchErrors } from './helpers';
/* Raider Lab: every raider has its reference picture, a picture is cut out, kept over a reload and comes back in the .zip.
   The picture model does not exist locally, so its answer is played by a boss picture on white. */
test('raider lab: make, keep, reload, download', async ({ page }) => {
  const errs = watchErrors(page); const sent: any[] = [];
  await page.addInitScript(() => localStorage.setItem('qala.acct', JSON.stringify({ name: 'Lab Tester', token: 'x' })));
  await page.route('**/api/art/me', r => r.fulfill({ json: { ok: true, admin: true, claimed: true, left: 150 } }));
  await page.route('**/api/art/gen', async r => { sent.push(r.request().postDataJSON()); await r.fulfill({ json: { ok: true, image: await page.evaluate(async () => { const im = new Image(); im.src = '/assets/enemies/boss1.webp'; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 768; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 768, 768); const s = 600 / Math.max(im.width, im.height); x.drawImage(im, 84, 84, im.width * s, im.height * s); return c.toDataURL('image/png').split(',')[1]; }) } }); });
  await page.goto('/artlab'); await page.click('nav a:has-text("Enemies")'); await expect(page.locator('#go')).toBeEnabled();
  let n = 0;
  for (let l = 0; l < 5; l++) { await page.locator('#looks button').nth(l).click(); const im = page.locator('#foes img'); const c = await im.count(); n += c; for (let k = 0; k < c; k++) await expect.poll(() => im.nth(k).evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(50); 
    for (let k = 0; k < c; k++) { await page.locator('#foes button').nth(k).click(); const t = await page.locator('#prompt').inputValue(); expect(t.length).toBeLessThan(2400); expect(t).toContain('No eyes'); } }
  expect(n).toBe(29);
  await page.fill('#mine', 'a pirate with $& a blue scarf.'); await page.click('#go'); await expect(page.locator('.pic')).toHaveCount(2); await expect(page.locator('#go')).toBeEnabled();   // his own idea goes into the prompt as written
  expect(sent).toHaveLength(2); expect(sent[0].prompt).toContain('Its look: a pirate with $& a blue scarf. The upper half'); expect(sent[0].prompt).not.toContain('[DESIGN]'); sent.length = 0;
  await page.locator('#looks button').nth(1).click(); await page.locator('#foes button').nth(1).click(); await page.selectOption('#idea', 'all'); await page.click('#go');
  await expect(page.locator('.pic')).toHaveCount(4); expect(new Set(sent.map(s => s.prompt)).size).toBe(4);   // four different designs
  for (const s of sent) { expect(s.prompt).not.toContain('[DESIGN]'); expect(s.prompt).toContain('A round orange'); expect(s.prompt.length).toBeLessThan(2400); expect(s.refs).toHaveLength(1); expect(s.refs[0].startsWith('data:image/png') && s.refs[0].length < 700_000).toBe(true); }
  await expect(page.locator('#go')).toBeEnabled();
  expect(await page.locator('.cut').first().evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(3, 3, 1, 1).data[3])).toBe(0);
  await page.locator('.pic button').first().click(); await expect(page.locator('#n')).toContainText('1 of 29');
  if (process.env.SHOT) { await page.selectOption('#idea', 'own'); await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: process.env.SHOT, fullPage: true }); }
  await page.reload(); await expect(page.locator('#n')).toContainText('1 of 29');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#zip')]); const b = readFileSync((await dl.path())!);
  if (process.env.SHOT) await dl.saveAs('/tmp/picks.zip');
  expect(b.readUInt32LE(0)).toBe(0x04034b50); expect(b.includes('foe_t1_1a.png')).toBe(true);
  expect(errs).toEqual([]);
});
