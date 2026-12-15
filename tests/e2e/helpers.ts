import type { Page } from '@playwright/test';
/** Collects page errors and console errors (ignoring blocked web fonts). */
export function watchErrors(p: Page, tag = '') {
  const errs: string[] = [];
  p.on('pageerror', e => errs.push(tag + 'PAGEERROR ' + (e.stack || e.message)));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::|Failed to load resource/.test(m.text())) errs.push(tag + 'CONSOLE ' + m.text()); });
  return errs;
}
export const state = (p: Page) => p.evaluate(() => {
  const Q = (window as any).__qala, G = Q.G, fox = Q.UNITS[Q.UIDX('fox')];
  return {
    wave: G.wave,
    enemies: G.enemies.length,
    cells: G.cells.filter(Boolean).length,
    over: G.over,
    coins: G.coins,
    team: !!G.team,
    names: G.names,
    players: G.pl.map((player: any) => ({ coins: player.coins, gems: player.gems })),
    unitsBySlot: [0, 1, 2].map(slot => G.cells.reduce((n: number, c: any, i: number) => n + (c && Math.floor(i / 18) === slot ? c.n : 0), 0)),
    foxLevels: [0, 1, 2].map(slot => slot < G.NP ? G.ulv(fox, slot) : null)
  };
});
