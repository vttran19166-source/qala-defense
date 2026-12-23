import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';
/* The four Supporters of 23 Dec in a battle (Move the Light: its button, then the ally), and the Triple Bond with three players. */
test('the four new Supporters fight, and the Beacon light moves to the tapped ally', async ({ page }) => {
  const errs = watchErrors(page); await page.setViewportSize({ width: 390, height: 844 }); await page.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await page.goto('/');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click()); await page.locator('#lvls .lvl').first().click(); await page.waitForTimeout(700);
  await page.evaluate(() => { const q = (window as any).__qala, G = q.G; ['captain', 'keeper', 'smith', 'rope', 'beacon', 'sunarch', 'sword', 'blaze'].forEach((id, k) => { G.cells[k + 5 - 4 * (k < 5 ? 1 : 0)] = { u: q.UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; }); });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => { const q = (window as any).__qala; return q.G.cells.map((c: any, i: number) => c ? i + ':' + q.UNITS[c.u].id + (c.lit ? '*' : '') : null).filter(Boolean); });
  const at = info.findIndex((x: string) => x.includes('beacon')), bi = +info[at].split(':')[0], si = +info.find((x: string) => x.includes(':sword'))!.split(':')[0];
 
  const tap = async (i: number) => { const p = await page.evaluate(i => { const cv = document.querySelector('#cv') as any || document.querySelector('canvas'), r = cv.getBoundingClientRect(), [x, y] = (window as any).__qala.cellCenter ? (window as any).__qala.cellCenter(i) : [0, 0]; return [r.left + x * cv._s, r.top + y * cv._s]; }, i); await page.mouse.click(p[0], p[1]); await page.waitForTimeout(400); };
  await tap(bi); 
  if (await page.locator('#qaA').isVisible()) await page.locator('#qaA').click(); else await page.evaluate(() => (document.getElementById('sAct') as HTMLElement).click());
  await page.waitForTimeout(200); await tap(si);
  expect(await page.evaluate(() => { const q = (window as any).__qala; return q.G.cells.map((c: any) => c && c.lit ? q.UNITS[c.u].id : null).filter(Boolean).join(); })).toBe('sword');
  await page.evaluate(() => { const q = (window as any).__qala; q.G.cells.forEach((c: any, i: number) => { if (c && q.G.canAct(i) && ['captain', 'smith', 'rope'].includes(q.UNITS[c.u].id)) q.doAct('a', i); }); }); await page.waitForTimeout(350);
  await page.waitForTimeout(4000); expect(errs).toEqual([]);
});

test('three players bond their dragons: he lands on the Dragon Perch on every screen', async ({ browser }) => {
  test.setTimeout(200000); const errs: string[][] = [];
  const open = async (nm: string) => { const p = await (await browser.newContext({ viewport: { width: 400, height: 860 } })).newPage(); errs.push(watchErrors(p, nm + ' ')); await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await p.goto('/', { waitUntil: 'domcontentloaded' }); await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 }); await p.click('#openTeam'); await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change'); return p; };
  const A = await open('Vuong'), B = await open('Ali'), C = await open('Omar');
  await A.bringToFront(); await A.click('#tmCreate'); const code = await A.locator('#tmCodeShow').innerText();
  for (const P of [B, C]) { await P.bringToFront(); await P.fill('#tmCode', code); await P.click('#tmJoin'); await expect(P.locator('#tmMsg')).toContainText('Joined'); }
  await A.bringToFront(); await A.waitForTimeout(1500); await expect(A.locator('#tmGo')).toBeEnabled(); await A.click('#tmGo');
  for (const P of [A, B, C]) await expect.poll(() => P.evaluate(() => { const G = (window as any).__qala.G; return G && G.team ? G.NP : 0; }), { timeout: 25000 }).toBe(3);
  await A.evaluate(() => { const Q = (window as any).__qala, G = Q.G, mk = (id: string, x: any = {}) => ({ u: Q.UIDX(id), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, ...x }); G.cells[1] = mk('sundragon'); G.cells[20] = mk('jewel', { pw: 3 }); G.cells[4] = mk('beacon'); });
  await A.waitForTimeout(1500);
  await A.evaluate(() => { const Q = (window as any).__qala; Q.G.cells[40] = { u: Q.UIDX('stormdrg'), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; });
  await C.waitForTimeout(1200); await A.evaluate(() => (window as any).__qala.doAct('tb', 1)); await B.evaluate(() => (window as any).__qala.NET.send('tb', 20)); await A.waitForTimeout(900);
  await C.evaluate(() => (window as any).__qala.NET.send('tb', 40));
  for (const P of [A, B, C]) await expect.poll(() => P.evaluate(() => { const Q = (window as any).__qala, c = Q.G.cells[54]; return c ? Q.UNITS[c.u].id + Q.G.triLv + ' by ' + c.by : ''; }), { timeout: 10000 }).toBe('tridragon1 by 2');
  await A.waitForTimeout(2500); await C.bringToFront(); await C.waitForTimeout(700);
  expect(errs.flat()).toEqual([]);
});
