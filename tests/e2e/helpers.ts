import type { Page } from '@playwright/test';
/** Collects page errors and console errors (ignoring blocked web fonts). */
export function watchErrors(p: Page, tag = '') {
  const errs: string[] = [];
  p.on('pageerror', e => errs.push(tag + 'PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::|Failed to load resource/.test(m.text())) errs.push(tag + 'CONSOLE ' + m.text()); });
  return errs;
}
export const state = (p: Page) => p.evaluate(() => { const G = (window as any).__qala.G; return { wave: G.wave, enemies: G.enemies.length, cells: G.cells.filter(Boolean).length, over: G.over, coins: G.coins, team: !!G.team }; });
