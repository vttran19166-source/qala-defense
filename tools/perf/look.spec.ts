/* Side by side: the same frozen battle moment drawn by this build, to compare with another build's picture (OUT=folder). */
import { test } from '@playwright/test';
test('look', async ({ browser }) => {
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage(), dir = process.env.OUT || '/tmp';
  await p.addInitScript(() => { localStorage.setItem('qala.tut.v1', '1'); let s = 5; Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; });
  await p.goto('/'); await p.waitForTimeout(2500); await p.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click()); await p.locator('#lvls .lvl').first().click(); await p.waitForTimeout(4000);
  for (const gfx of ['hd', 'classic']) {
    await p.evaluate(gfx => { const q = (window as any).__qala, G = q.G; q.HD.setOn(gfx === 'hd'); const ids = ['blaze_x', 'colossus_x', 'sundragon', 'stormdrg', 'jewel', 'sunarch', 'chef', 'astro', 'clock', 'tortoise', 'sat', 'falcon', 'wanderer', 'ink3', 'rifle', 'fox', 'tv', 'golem'];
      G.cells = ids.map((id: string, i: number) => ({ u: q.UIDX(id), n: i > 14 ? 3 : 1, cd: 1e9, atkT: 0, ang: 0, sp: 0, mana: 60, hits: 0, ultT: 0, st: 40, ...(q.UNITS[q.UIDX(id)].lbOf ? { lb: 1 } : {}) })); G.wave = 5; G.waveT = 0; G.spawnLeft = 0; G.fx = []; G.casts = [];
      G.enemies = Array.from({ length: 34 }, (_, k) => ({ id: k, d: 20 + k * 42, hp: 1e9 * (0.3 + (k % 7) / 10), max: 1e9, spd: 0, boss: k === 20, kind: k % 5, v: k & 1, cls: k % 5 === 4 ? 'r' : k & 1 ? 'v' : 'f', slowT: k % 4 === 1 || k % 4 === 3 ? 1e9 : 0, slowF: 1, stunT: k % 4 >= 2 ? 1e9 : 0, hitT: 0, burnT: 0, sh: k % 9 === 8 ? 'p' : '', shN: 5, shM: 5 })); G.bossT = 50; }, gfx);
    await p.waitForTimeout(3500); await p.screenshot({ path: `${dir}/${gfx}.png`, clip: { x: 0, y: 0, width: 390, height: 844 } });
  }
});
