import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';
/* Icon page: one press makes every sheet in three versions, keeps each, and a second press makes only what is missing.
   The picture model does not exist locally, so its answer is played by the model sheet. */
test('icon lab: one press makes and keeps all', async ({ page }) => {
  const errs = watchErrors(page), sent: any[] = [], kept: Record<string, number> = {}; let fail = true;
  await page.addInitScript(() => localStorage.setItem('qala.acct', JSON.stringify({ name: 'Lab Tester', token: 'x' })));
  await page.route('**/api/art/me', r => r.fulfill({ json: { ok: true, admin: true, claimed: true, left: 150 } }));
  await page.route('**/api/art/list', r => r.fulfill({ json: { ok: true, active: kept } }));
  await page.route('**/api/art/gen', r => { const b = r.request().postDataJSON(); sent.push(b); return r.fulfill({ json: fail && b.prompt.includes('camel') ? { ok: false, error: 'no picture' } : { ok: true, image: b.refs[0].split(',')[1] } }); });
  await page.route('**/api/art/save', r => { const b = r.request().postDataJSON(); expect(b.unit).toMatch(/^[a-z0-9_]{2,24}$/); kept[b.unit] = Date.now(); return r.fulfill({ json: { ok: true, active: kept } }); });
  await page.goto('/iconlab'); await expect(page.locator('#go')).toBeEnabled(); await page.click('#go');
  await expect(page.locator('#st')).toContainText('21 of 24 made. 3 did not work'); expect(Object.keys(kept)).toHaveLength(21);
  for (const s of sent) { expect(s.prompt.length).toBeLessThan(2400); expect(s.refs[0].startsWith('data:image/png') && s.refs[0].length < 700_000).toBe(true); }
  fail = false; sent.length = 0; await page.click('#go'); await expect(page.locator('#st')).toContainText('Done'); expect(sent).toHaveLength(3); expect(Object.keys(kept)).toHaveLength(24);
  expect(errs).toEqual([]);
});
test('icon lab: says how to sign in', async ({ page }) => { await page.goto('/iconlab'); await expect(page.locator('#who')).toContainText('not signed in'); await expect(page.locator('#go')).toBeDisabled(); });
