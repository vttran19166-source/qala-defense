import { test, expect, type Browser } from '@playwright/test';
import { watchErrors } from './helpers';
/* Limit Break skills in a team: a guest uses them, and both players see the warriors, the crack under the boss and the swords. */
test('a guest calls warriors, splits the ground and sheathes swords; both screens agree', async ({ browser }) => {
  test.setTimeout(180_000); const errs: string[][] = [];
  const open = async (b: Browser, nm: string) => {
    const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); errs.push(watchErrors(p, nm + ' '));
    await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await p.goto('/', { waitUntil: 'domcontentloaded' }); await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 });
    await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change'); return p;
  };
  const A = await open(browser, 'Vuong'), B = await open(browser, 'Ali'); await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate'); const code = await A.locator('#tmCodeShow').innerText(); await B.bringToFront(); await B.fill('#tmCode', code); await B.click('#tmJoin'); await expect(B.locator('#tmMsg')).toContainText('Joined');
  await A.bringToFront(); await expect(A.locator('#tmGo')).toBeEnabled(); await A.click('#tmGo'); await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);
  await A.evaluate(() => { const Q = (window as any).__qala, G = Q.G, mk = (id: string, x: any) => ({ u: Q.UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, lb: 1, ...x });
    G.cells[18] = mk('wanderer_x', { pk: 230 }); G.cells[19] = mk('breaker_x', {}); G.cells[20] = mk('keeper_x', { sws: 11 });
    const at = Q.G.cells && 460 + 100; G.enemies.push({ id: 99001, d: at + 200, hp: 1e10, max: 1e10, spd: 0, boss: true, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }); });
  const B1 = () => B.evaluate(() => { const c = (window as any).__qala.G.cells; return [c[18]?.pk, c[20]?.sws]; }); await expect.poll(B1, { timeout: 10_000 }).toEqual([230, 11]);
  const act = (i: number, m?: number) => B.evaluate(([i, m]) => (window as any).__qala.NET.send('a', i, m), [i, m] as any);
  const casts = (P: typeof A) => P.evaluate(() => (window as any).__qala.G.casts.filter((s: any) => s.k === 'army' || s.k === 'fracture').map((s: any) => s.k + (s.list ? s.list.length : '')).sort());
  await act(18); await expect.poll(() => casts(A)).toContain('army4'); await expect.poll(() => casts(B)).toContain('army4');
  const near = await A.evaluate(() => { const G = (window as any).__qala.G, e = G.enemies.find((q: any) => q.id === 99001); for (let d = 0; d < 4000; d += 20) { e.d = d; if (G.canAct(19)) return true; } return false; }); expect(near).toBe(true);
  await act(19); await expect.poll(() => casts(B)).toContain('fracture'); await expect.poll(() => casts(A)).toContain('fracture');
  const place = (P: typeof A) => P.evaluate(() => (window as any).__qala.G.casts.find((s: any) => s.k === 'army')?.list[0].d ?? null), [a, b] = [await place(A), await place(B)]; if (a != null && b != null) expect(Math.abs(a - b)).toBeLessThan(60);
  await act(20, 2); await expect.poll(B1).toEqual([expect.any(Number), 0]);
  await A.evaluate(() => { (window as any).__qala.G.pl[1].gems = 9; }); await expect.poll(() => B.evaluate(() => (window as any).__qala.G.canAct(20, 3)), { timeout: 8000 }).toBe(true);
  await act(20, 3); await expect.poll(async () => (await B1())[1] > 0).toBe(true); await expect.poll(() => B.evaluate(() => (window as any).__qala.G.pl[1].gems)).toBe(8);   // 1 gem, 1 sword
  await expect.poll(() => casts(B), { timeout: 25_000 }).toEqual([]);   // gone on both when they end
  expect(errs.flat()).toEqual([]);
});
