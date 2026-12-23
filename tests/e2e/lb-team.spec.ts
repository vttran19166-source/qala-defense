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

test('a teammate sees the tentacles grow and the crystals fill and burst', async ({ browser }) => {
  test.setTimeout(180_000); const errs: string[][] = [];
  const open = async (nm: string) => { const p = await (await browser.newContext({ viewport: { width: 400, height: 860 } })).newPage(); errs.push(watchErrors(p, nm + ' ')); await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await p.goto('/', { waitUntil: 'domcontentloaded' }); await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 }); await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change'); return p; };
  const A = await open('Vuong'), B = await open('Ali'); await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate'); const code = await A.locator('#tmCodeShow').innerText(); await B.bringToFront(); await B.fill('#tmCode', code); await B.click('#tmJoin'); await expect(B.locator('#tmMsg')).toContainText('Joined');
  await A.bringToFront(); await expect(A.locator('#tmGo')).toBeEnabled(); await A.click('#tmGo'); await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);
  await A.evaluate(() => { const Q = (window as any).__qala, G = Q.G, mk = (id: string, x: any) => ({ u: Q.UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, lb: 1, ...x });
    G.cells[1] = mk('ink3_x', { tn: 3, tk: 4 }); G.cells[4] = mk('jewel_x', { mana: 99.9 }); for (let k = 0; k < 40; k++) G.enemies.push({ id: 99100 + k, d: k * 90, hp: 1e10, max: 1e10, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }); });
  const kr = () => B.evaluate(() => { const c = (window as any).__qala.G.cells[1]; return [c?.tn, c?.tk]; }); await expect.poll(kr, { timeout: 10_000 }).toEqual([3, 4]);
  const bloom = (P: typeof A) => P.evaluate(() => { const s = (window as any).__qala.G.casts.find((q: any) => q.k === 'bloom'); return s ? s.list.map((p: any) => p.gone ? -1 : p.ch) : null; });
  await expect.poll(async () => (await bloom(A))?.length).toBe(5); await A.evaluate(() => { const s = (window as any).__qala.G.casts.find((q: any) => q.k === 'bloom'); s.due = 99; s.t = 60; s.list[2].ch = 0.75; }); await expect.poll(() => bloom(B)).toEqual([0, 0, 0.75, 0, 0]);
  await A.evaluate(() => { const G = (window as any).__qala.G; G.cells[1].tk = 5; G.casts.find((q: any) => q.k === 'bloom').due = 0; }); await expect.poll(async () => (await kr())[0]).toBe(4);
  await expect.poll(async () => { const l = await bloom(B); return !l || l.some((v: number) => v < 0); }).toBe(true); await expect.poll(() => bloom(B), { timeout: 15_000 }).not.toEqual([0, 0, 0.75, 0, 0]);
  expect(errs.flat()).toEqual([]);
});

test('Orbital Lockdown: a guest fires it, both battles stand still, both see the scene, one strike', async ({ browser }) => {
  test.setTimeout(180_000); const errs: string[][] = [];
  const open = async (nm: string) => { const p = await (await browser.newContext({ viewport: { width: 400, height: 860 } })).newPage(); errs.push(watchErrors(p, nm + ' ')); await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await p.goto('/', { waitUntil: 'domcontentloaded' }); await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 }); await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change'); return p; };
  const A = await open('Vuong'), B = await open('Ali'); await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate'); const code = await A.locator('#tmCodeShow').innerText(); await B.bringToFront(); await B.fill('#tmCode', code); await B.click('#tmJoin'); await expect(B.locator('#tmMsg')).toContainText('Joined');
  await A.bringToFront(); await expect(A.locator('#tmGo')).toBeEnabled(); await A.click('#tmGo'); await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);
  await A.evaluate(() => { const Q = (window as any).__qala, G = Q.G; G.cells[19] = { u: Q.UIDX('sat_x'), n: 1, cd: 1e9, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, lb: 1 }; G.pl[1].gems = 9;
    const e = { id: 99200, d: 0, hp: 1e9, max: 1e9, spd: 0, boss: true, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }; G.enemies.push(e); for (let d = 0; d < 4000 && !G.canAct(19); d += 20) e.d = d; });
  await B.bringToFront(); await expect.poll(() => B.evaluate(() => (window as any).__qala.G.canAct(19)), { timeout: 10_000 }).toBe(true); await B.waitForTimeout(1500);
  for (const p of [A, B]) await p.evaluate(() => { const Q = (window as any).__qala; (window as any)._seen = []; const f = Q.Lockdown.play; Q.Lockdown.play = function (...a: any[]) { (window as any)._seen.push(Q.G.lock.n); return f.apply(this, a); }; });
  await B.evaluate(() => (window as any).__qala.NET.send('a', 19));
  for (const p of [B, A]) { await p.bringToFront(); await expect.poll(() => p.evaluate(() => (window as any)._seen), { timeout: 15_000 }).toEqual([1]); }
  await expect.poll(() => A.evaluate(() => (window as any).__qala.G.lock), { timeout: 15_000 }).toBeNull(); await expect.poll(() => B.evaluate(() => { const G = (window as any).__qala.G; return [G.lock, G.pl[1].gems, G.lockCost(1)]; }), { timeout: 15_000 }).toEqual([null, 4, 7]);
  const hp = await A.evaluate(() => (window as any).__qala.G.enemies.find((e: any) => e.id === 99200).hp); expect(hp).toBeLessThan(0.93e9); expect(hp).toBeGreaterThan(0.85e9);
  await A.waitForTimeout(1500); for (const p of [A, B]) expect(await p.evaluate(() => (window as any)._seen)).toEqual([1]);
  expect(errs.flat()).toEqual([]);
});

test('Perfect Spectrum: both battles stand still and both see the scene once', async ({ browser }) => {
  test.setTimeout(180_000); const errs: string[][] = [];
  const open = async (nm: string) => { const p = await (await browser.newContext({ viewport: { width: 400, height: 860 } })).newPage(); errs.push(watchErrors(p, nm + ' ')); await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await p.goto('/', { waitUntil: 'domcontentloaded' }); await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 }); await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change'); return p; };
  const A = await open('Vuong'), B = await open('Ali'); await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate'); const code = await A.locator('#tmCodeShow').innerText(); await B.bringToFront(); await B.fill('#tmCode', code); await B.click('#tmJoin'); await expect(B.locator('#tmMsg')).toContainText('Joined');
  await A.bringToFront(); await expect(A.locator('#tmGo')).toBeEnabled(); await A.click('#tmGo'); await expect.poll(() => B.evaluate(() => !!(window as any).__qala.G?.team), { timeout: 20_000 }).toBe(true);
  for (const p of [A, B]) await p.evaluate(() => { const Q = (window as any).__qala; (window as any)._seen = 0; const f = Q.Prism.play; Q.Prism.play = function (...a: any[]) { (window as any)._seen++; return f.apply(this, a); }; });
  await A.evaluate(() => { const Q = (window as any).__qala, G = Q.G; G.cells[4] = { u: Q.UIDX('jewel_x'), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 99.9, hits: 0, ultT: 0, lb: 1 }; for (let k = 0; k < 40; k++) G.enemies.push({ id: 99100 + k, d: k * 90, hp: 1e10, max: 1e10, spd: 0, boss: false, kind: 0, v: 0, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }); });
  await A.waitForFunction(() => { const s = (window as any).__qala.G.casts.find((q: any) => q.k === 'bloom'); if (!s) return false; s.list.forEach((p: any) => { p.ch = 1; }); s.due = 0; return true; });
  for (const p of [B, A]) { await p.bringToFront(); await expect.poll(() => p.evaluate(() => (window as any)._seen), { timeout: 15_000 }).toBe(1); }
  for (const p of [A, B]) await expect.poll(() => p.evaluate(() => (window as any).__qala.G.lock), { timeout: 15_000 }).toBeFalsy();
  expect(await A.evaluate(() => (window as any).__qala.G.enemies.filter((e: any) => e.max === 1e10 && e.hp < 1e10).length)).toBeGreaterThan(0); expect(errs.flat()).toEqual([]);
});
