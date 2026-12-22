import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers';

/* HD animation system in a real battle: defenders attack, raiders get hit and die with an animation,
   and raider views are reused from the pool instead of created per raider. */
test('HD animations: attacks, hits, deaths, pooled views', async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto('/');
  await page.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click());   // Battle opens the map list
  await page.locator('#lvls button, #lvls .lvl').first().click();
  await page.waitForFunction(() => (window as any).__qala.HD.on, null, { timeout: 30_000 });
  await page.evaluate(() => { const G = (window as any).__qala.G; G.coins = 4000; });
  for (let k = 0; k < 12; k++) { await page.click('#bRec'); await page.waitForTimeout(100); }
  // a fixed Rare among the recruits: with only Commons (about 1 run in 5) the kill check below failed on luck alone
  await page.evaluate(() => { const Q = (window as any).__qala, G = Q.G, j = G.cells.findIndex((c: any) => !c); if (j >= 0) G.cells[j] = { u: Q.UIDX('camel'), n: 3, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; });
  // and a thrower: without one only the camel fires, one shot in the air at a time, and the samples below can miss them all
  await page.evaluate(() => { const Q = (window as any).__qala, G = Q.G, j = G.cells.findIndex((c: any) => !c); if (j >= 0) G.cells[j] = { u: Q.UIDX('stone'), n: 1, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; });
  await page.click('#bSpd');
  // sample the renderer for a while
  const seen = await page.evaluate(async () => {
    const Q = (window as any).__qala, out = { attack: 0, special: 0, hit: 0, dyingMax: 0, peak: 0, projMax: 0, killed: 0, views: 0, atlas: 0 };
    const k0 = Q.G.kills;
    for (let n = 0; n < 160; n++) {
      await new Promise(r => setTimeout(r, 60));
      for (const v of Q.HD.uv) if (v && v.body.visible) { if (v.anim.state === 'attack') out.attack++; if (v.anim.state === 'special') out.special++; }
      for (const v of Q.HD.ev.values()) if (v.anim.state === 'hit') out.hit++;
      const st = Q.HD.stats(); out.dyingMax = Math.max(out.dyingMax, st.dying); out.peak = Math.max(out.peak, st.enemyActive + st.dying); out.projMax = Math.max(out.projMax, st.projectiles);
    }
    const s = Q.HD.stats(); out.killed = Q.G.kills - k0; out.views = s.enemyViews; out.atlas = s.atlasPages;
    return out;
  });
  console.log('animation sample', JSON.stringify(seen));
  expect(seen.attack).toBeGreaterThan(0);
  expect(seen.hit).toBeGreaterThan(0);
  expect(seen.projMax).toBeGreaterThan(0);           // projectiles drawn as PixiJS sprites
  expect(seen.dyingMax).toBeGreaterThan(0);
  expect(seen.killed).toBeGreaterThan(10);
  expect(seen.views).toBeLessThanOrEqual(seen.peak + 4);   // never more views than raiders on screen at once: the rest are reused
  expect(seen.atlas).toBeGreaterThan(0);              // stand-in frames are packed into atlas pages
  expect(seen.atlas).toBeLessThanOrEqual(2);          // and stay small (memory on phones)
  await page.screenshot({ path: 'test-results/hd_anim.png' });
  expect(errs).toEqual([]);
});
