import { test, expect, type Browser, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

/* Teamwork is what makes a team battle as hard as a solo one, so a guest must see when it is asked for: whose gate a siege
   attacks, that help arrived (also in a full field), who has bonded, and that a full volley was fired. */
const said = (p: Page) => p.evaluate(() => (window as any).__said as string[]);
test('a guest sees the sieged gate, help arriving and the full volley', async ({ browser }) => {
  test.setTimeout(180_000);
  const open = async (b: Browser, nm: string) => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    const p = await ctx.newPage(); watchErrors(p, nm + ' ');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.addInitScript(() => { localStorage.setItem('qala.tut.v1', '1');
      document.addEventListener('DOMContentLoaded', () => { const S: string[] = (window as any).__said = [], t = document.getElementById('toast')!; new MutationObserver(() => { const s = t.textContent || ''; if (s && S[S.length - 1] !== s) S.push(s); }).observe(t, { childList: true, characterData: true, subtree: true }); }); });
    await p.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 });
    await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change');
    return p;
  };
  const A = await open(browser, 'Vuong'), B = await open(browser, 'Ali');
  await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate');
  const code = await A.locator('#tmCodeShow').innerText();
  await B.bringToFront(); await B.fill('#tmCode', code); await B.click('#tmJoin');
  await expect(B.locator('#tmMsg')).toContainText('Joined');
  await A.bringToFront(); await expect(A.locator('#tmGo')).toBeEnabled(); await A.click('#tmGo');
  await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);

  // the guest's field is full; the first siege wave is about to start
  const w0 = await A.evaluate(() => { const Q = (window as any).__qala, G = Q.G, mk = (id: string) => ({ u: Q.UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
    G.cells[0] = mk('lion'); for (let i = 18; i < 36; i++) G.cells[i] = mk('fox');
    G.wave = G.L.waves - 14; G.breakT = 0; G.enemies = []; G.spawnLeft = 0; G.waveT = 999; return G.wave + 1; });
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.wave), { timeout: 10_000 }).toBe(w0);
  await expect.poll(() => B.evaluate(() => (window as any).__qala.G.wave), { timeout: 15_000 }).toBe(w0);   // the guest has it before the host's tab goes to the back (a hidden tab stands still)
  await B.bringToFront();
  await expect.poll(async () => (await said(B)).some(s => s.includes('Siege at')), { timeout: 15_000 }).toBe(true);

  // the host lends the Desert Lion: it takes the place of the guest's weakest defender, and the guest is told
  await A.bringToFront();
  const j = await A.evaluate(() => (window as any).__qala.doAct('rf', 0, 1)); expect(j).toBeGreaterThanOrEqual(18);
  await expect.poll(() => B.evaluate(i => !!(window as any).__qala.G.cells[i]?.rf, j), { timeout: 15_000 }).toBe(true);
  await B.bringToFront();
  await expect.poll(async () => (await said(B)).some(s => s.includes('Vuong sent you Desert Lion')), { timeout: 15_000 }).toBe(true);
  expect(await B.evaluate(i => (window as any).__qala.G.cells[i].rf.p, j)).toBe(0);

  // both shoot well: a full volley, also on the guest's screen (the last shot used to show as a miss)
  await A.bringToFront();
  await A.evaluate(() => { const G = (window as any).__qala.G; G.cbar = 999; G.fireCannon(0); });
  await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G.cannon), { timeout: 15_000 }).toBe(true);
  await B.bringToFront(); await expect(B.locator('#cnGame')).toBeVisible({ timeout: 10_000 });
  await A.bringToFront(); await A.evaluate(() => { const G = (window as any).__qala.G; G.cannonTap(0, 0.97); G.cannonTap(1, 0.9); });
  for (const p of [A, B]) { await p.bringToFront(); await expect.poll(async () => (await said(p)).some(s => s.includes('FULL VOLLEY')), { timeout: 10_000 }).toBe(true); }
});
