import { test, expect } from '@playwright/test';
/* Art Lab server: public list and sample page exist; without Workers AI (local) a sample answers with a clear error. */
test('art lab endpoints and the samples page', async ({ page, request }) => {
  const st = await (await request.get('/api/art/status')).json(); expect(st.ok).toBe(true);
  const ls = await (await request.get('/api/art/list')).json(); expect(ls.ok).toBe(true); expect(typeof ls.active).toBe('object');
  expect((await request.get('/api/art/sample/nobody/1')).status()).toBe(404);
  expect((await request.post('/api/art/claim', { data: {} })).status()).toBe(401);
  await page.goto('/samples.html');
  await expect(page.locator('.c')).toHaveCount(4);
});
