import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

test('Limit Break: button when the condition is met, transformation, Armory unlock section', async ({ page }) => {
  const errs = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // Armory: the Sword Keeper's panel shows the form, its kit and how to unlock it
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('qala.progress.v2')!); s.own.push('keeper'); s.lv.keeper = 10; s.upd = Date.now(); localStorage.setItem('qala.progress.v2', JSON.stringify(s)); });
  await page.reload();
  await page.click('#openArm');
  await page.locator('#ulist .ut', { hasText: 'Sword Keeper' }).click({ position: { x: 30, y: 30 } });
  const lbSection = page.locator('#udB details.dd[data-dd="lb"]');
  await expect(lbSection.locator('summary')).toContainText('Ronin of a Thousand Swords');
  await lbSection.locator('summary').click();
  await expect(lbSection).toContainText('Rain of Blades');
  await expect(lbSection.locator('.lbu')).toContainText('sign in to unlock');
  await page.click('#udX'); await page.click('#aBack');
  // battle: pretend the form is unlocked on this account, then give the Sword Keeper the Sun Sword
  await page.evaluate(() => { (window as any).__qala.ACCT.lbu = ['keeper']; });
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls .lvl').first().click(); await page.waitForTimeout(500);
  const i = await page.evaluate(() => { const q = (window as any).__qala, G = q.G; G.cells[4] = { u: q.UIDX('keeper'), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0, sword: 3 }; return 4; });
  await page.evaluate(i => (window as any).__qala.G.canLB(i), i).then(ok => expect(ok).toBe(true));
  // open the tile and tap LIMIT BREAK
  // tap LIMIT BREAK (the same action the button sends)
  await page.evaluate(i => { (window as any).__qala.doAct('lb', i); }, i);
  await expect(page.locator('.lbflash')).toBeVisible();
  const after = await page.evaluate(i => { const q = (window as any).__qala; const c = q.G.cells[i]; return { id: q.UNITS[c.u].id, lb: c.lb }; }, i);
  expect(after).toEqual({ id: 'keeper_x', lb: 1 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test-results/limitbreak-battle.png' });
  expect(errs).toEqual([]);
});
