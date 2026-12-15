import { test, expect, type Browser } from '@playwright/test';
import { watchErrors, state } from './helpers';

/* Three fresh players use normal battle actions and rewards through wave five. */
test('three fresh players earn and spend through normal team play, using natural merge and roulette opportunities', async ({ browser }) => {
  test.setTimeout(420_000);
  const errs: string[] = [];
  const open = async (b: Browser, nm: string) => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    const p = await ctx.newPage(), e = watchErrors(p, nm + ' '), failed: string[] = [];
    await p.emulateMedia({ reducedMotion: 'reduce' });
    p.on('requestfailed', r => failed.push(nm + ' REQUESTFAILED ' + r.url() + ' ' + (r.failure()?.errorText || 'unknown')));
    (p as any)._errs = e;
    await p.goto('/health', { waitUntil: 'domcontentloaded' });
    await expect(p.locator('body')).toHaveText('ok');
    await p.goto('/', { waitUntil: 'domcontentloaded' });
    try { await expect(p.locator('#openTeam')).toBeVisible({ timeout: 10000 }); }
    catch (error) { throw new Error(nm + ' menu did not load. Browser errors: ' + (e.concat(failed).join('\n') || 'none') + '\n' + String(error)); }
    await p.click('#openTeam');
    try { await expect(p.locator('#team')).toBeVisible({ timeout: 5000 }); }
    catch (error) { throw new Error('Team panel did not open. Browser errors: ' + (e.concat(failed).join('\n') || 'none') + '\n' + String(error)); }
    await expect(p.locator('#tmName')).toBeVisible();
    await p.fill('#tmName', nm); await p.dispatchEvent('#tmName', 'change');
    return p;
  };

  const A = await open(browser, 'Vuong'), B = await open(browser, 'Ali'), C = await open(browser, 'Omar');
  const pages = [A, B, C];
  const pageByName = { Vuong: A, Ali: B, Omar: C };
  await expect(A.locator('#tmStat')).toContainText('other player');
  await A.click('#tmCreate');
  await expect(A.locator('#tmLobby')).toBeVisible();
  const teamCode = await A.locator('#tmCodeShow').innerText();
  for (const P of [B, C]) {
    await P.bringToFront();
    await P.fill('#tmCode', teamCode);
    await P.click('#tmJoin');
    await expect(P.locator('#tmMsg')).toContainText('Joined');
  }
  await expect(A.locator('#tmGo')).toContainText('3 players');
  await expect(A.locator('#tmGo')).toBeEnabled();

  // Fix only the battle RNG seed. The normal game creates the roster, resources,
  // recruit outcomes, wave rewards, and roulette results from this seed.
  const battleSeed = 314159265;
  await A.bringToFront();
  await A.evaluate(seed => {
    const originalRandom = Math.random;
    let calls = 0;
    Math.random = () => calls++ === 0 ? 0.25 : seed / 1_000_000_000;
    try { (document.querySelector('#tmGo') as HTMLButtonElement).click(); }
    finally { Math.random = originalRandom; }
  }, battleSeed);
  const hostStart = await A.evaluate(() => {
    const Q = (window as any).__qala;
    return { role: Q.NET.role, team: !!Q.G.team, gameId: Q.NET.gid, seed: Q.NET.startMsg?.seed };
  });
  expect(hostStart).toMatchObject({ role: 'host', team: true, seed: battleSeed });
  await expect.poll(async () => Promise.all([B, C].map(P => P.evaluate(() => !!(window as any).__qala.G.team))).then(states => states.every(Boolean))).toBe(true);
  await expect.poll(async () => A.evaluate(() => (window as any).__qala.G.t), { timeout: 10_000 }).toBeGreaterThan(0);
  const slotPages = await A.evaluate(() => (window as any).__qala.NET.startMsg.names as string[])
    .then(names => names.map(name => pageByName[name as keyof typeof pageByName]));
  expect(slotPages).toHaveLength(3);

  const initial = await state(A);
  expect(initial.wave).toBe(1);
  expect(initial.unitsBySlot).toEqual([0, 0, 0]);
  expect(initial.players.map(p => p.coins)).toEqual([107, 107, 107]); // 100 start coins + wave-one reward
  expect(initial.players.map(p => p.gems)).toEqual([2, 2, 2]);
  const spent = [0, 0, 0], recruits = [0, 0, 0];

  const clickUI = async (P: typeof A, selector: string) => {
    await P.bringToFront();
    try { await expect(P.locator(selector)).toBeEnabled({ timeout: 10_000 }); }
    catch (error) {
      const debug = await P.evaluate(() => {
        const Q = (window as any).__qala, G = Q.G, slot = G.me;
        return {
          role: Q.NET.role, connected: Q.NET.connected, recoveryRequired: Q.NET.recoveryRequired,
          over: G.over, paused: (window as any).__paused, slot, coins: G.pl[slot].coins, cost: G.pl[slot].cost,
          canRecruit: G.canRecruit(slot), count: G.unitCount(slot), max: G.unitMax(),
          buttonDisabled: (document.querySelector('#bRec') as HTMLButtonElement).disabled,
          actionsAvailable: Q.NET.actionsAvailable(), pending: Q.NET.pendingRecruit,
          gameTime: G.t, waveTime: G.waveT, visibility: document.visibilityState, hidden: document.hidden,
          pausePanel: document.querySelector('#pause')?.className
        };
      });
      (debug as any).errors = (P as any)._errs;
      throw new Error('Button ' + selector + ' remained disabled with game state ' + JSON.stringify(debug) + '\n' + String(error));
    }
    await P.click(selector);
    await A.bringToFront();
  };

  const recruit = async (slot: number): Promise<boolean> => {
    const P = slotPages[slot];
    const canRecruit = await P.evaluate(() => {
      const Q = (window as any).__qala;
      return !!Q.G && !Q.G.over && Q.G.canRecruit() && Q.NET.pendingRecruit == null;
    });
    if (!canRecruit) return false;

    const beforeUnits = (await state(A)).unitsBySlot[slot];
    const cost = await A.evaluate(slot => (window as any).__qala.G.pl[slot].cost, slot);
    await clickUI(P, '#bRec');
    await expect.poll(async () => A.evaluate(slot => (window as any).__qala.G.pl[slot].cost, slot)).toBe(cost + 1);
    await expect.poll(async () => (await state(A)).unitsBySlot[slot]).toBeGreaterThan(beforeUnits);
    if (slot > 0) await expect.poll(async () => P.evaluate(() => (window as any).__qala.NET.pendingRecruit)).toBeNull();
    spent[slot] += cost;
    recruits[slot]++;
    return true;
  };

  const findNaturalMerge = async () => A.evaluate(() => {
    const Q = (window as any).__qala, G = Q.G;
    for (let slot = 0; slot < G.NP; slot++) {
      for (let i = slot * 18; i < (slot + 1) * 18; i++) {
        if (G.canMerge(i)) return { slot, index: i, unit: Q.UNITS[G.cells[i].u].id, tier: Q.UNITS[G.cells[i].u].tier };
      }
    }
    return null;
  });

  let mergedNaturally = false;
  const mergeIfNaturallyReady = async () => {
    const opportunity = await findNaturalMerge();
    if (!opportunity) return false;
    const before = (await state(A)).unitsBySlot[opportunity.slot];
    await clickUI(slotPages[opportunity.slot], '#bMergeAll');
    await expect.poll(async () => (await state(A)).unitsBySlot[opportunity.slot]).toBeLessThan(before);
    mergedNaturally = true;
    return true;
  };

  // Every player buys normally from the game’s 100 starting coins.
  for (let slot = 0; slot < 3; slot++) expect(await recruit(slot)).toBe(true);
  const afterFirstRecruit = await state(A);
  expect(recruits).toEqual([1, 1, 1]);
  const waveOneIncome = initial.players.map(p => p.coins - 100);
  await expect.poll(async () => {
    const now = await state(A);
    return now.players.every((p, slot) => p.coins + spent[slot] - 100 > waveOneIncome[slot]);
  }, { timeout: 60_000 }).toBe(true);
  for (let slot = 0; slot < 3; slot++) expect(await recruit(slot)).toBe(true);

  // Raise speed through the regular host control and continue until wave five,
  // purchasing only when a player’s current authoritative state allows it.
  await A.evaluate(() => { (document.querySelector('#bSpd') as HTMLButtonElement).click(); (document.querySelector('#bSpd') as HTMLButtonElement).click(); });
  await expect.poll(async () => (await state(A)).players.every((p, slot) => p.coins > afterFirstRecruit.players[slot].coins), { timeout: 60_000 }).toBe(true);
  for (let attempts = 0; attempts < 100; attempts++) {
    const current = await state(A);
    if (current.over) throw new Error('The fresh-profile battle ended before wave five: ' + JSON.stringify(current));
    if (current.wave >= 5) break;

    let bought = false;
    for (let slot = 0; slot < 3; slot++) {
      if (await recruit(slot)) bought = true;
      if (!mergedNaturally) await mergeIfNaturallyReady();
    }
    if (!bought) {
      const wave = current.wave, coins = current.players.map(p => p.coins);
      await expect.poll(async () => {
        const now = await state(A);
        const canRecruit = await A.evaluate(() => (window as any).__qala.G.pl.some((_, slot: number) => (window as any).__qala.G.canRecruit(slot)));
        return now.over || now.wave > wave || now.players.some((p, slot) => p.coins > coins[slot]) || canRecruit;
      }, { timeout: 45_000 }).toBe(true);
    }
  }

  const reachedWaveFive = await state(A);
  expect(reachedWaveFive.over).toBe(false);
  expect(reachedWaveFive.wave).toBeGreaterThanOrEqual(5);
  expect(recruits.every(count => count >= 2)).toBe(true);
  expect(spent.every(total => total >= 41)).toBe(true);
  expect(reachedWaveFive.players.every((p, slot) => p.coins + spent[slot] - 100 > waveOneIncome[slot])).toBe(true);

  const syncState = async () => {
    const [host, guestB, guestC] = await Promise.all(pages.map(state));
    return host.team && guestB.team && guestC.team && !host.over && !guestB.over && !guestC.over &&
      host.wave === guestB.wave && host.wave === guestC.wave &&
      JSON.stringify(host.players) === JSON.stringify(guestB.players) && JSON.stringify(host.players) === JSON.stringify(guestC.players) &&
      JSON.stringify(host.unitsBySlot) === JSON.stringify(guestB.unitsBySlot) && JSON.stringify(host.unitsBySlot) === JSON.stringify(guestC.unitsBySlot) &&
      Math.abs(host.enemies - guestB.enemies) <= 2 && Math.abs(host.enemies - guestC.enemies) <= 2;
  };
  await expect.poll(syncState, { timeout: 15_000 }).toBe(true);

  // Wave five gives each player a gem through the normal reward system.
  await expect.poll(async () => (await state(A)).players.every((p, slot) => p.gems >= initial.players[slot].gems + 1), { timeout: 10_000 }).toBe(true);
  await expect.poll(syncState, { timeout: 15_000 }).toBe(true);
  const rouletteStates = await A.evaluate(() => {
    const Q = (window as any).__qala, G = Q.G;
    return G.pl.map((p: any, slot: number) => {
      const packed = Q.NET.startMsg?.metas?.[slot];
      const ownedRares = (packed?.o || []).map((i: number) => Q.UNITS[i]).filter((u: any) => u?.tier === 2).map((u: any) => u.id);
      return { slot, gems: p.gems, canRoulette: G.canRoulette(0, slot), ownedRares };
    });
  });
  if (rouletteStates.every((player: any) => player.canRoulette)) {
    for (let slot = 0; slot < 3; slot++) {
      const P = slotPages[slot], beforeGems = (await state(A)).players[slot].gems;
      await clickUI(P, '#bRoul');
      await expect(P.locator('#r0')).toBeEnabled();
      await clickUI(P, '#r0');
      await expect.poll(async () => (await state(A)).players[slot].gems).toBe(beforeGems - 1);
      if (slot > 0) await expect.poll(async () => P.evaluate(() => (window as any).__qala.NET.pendingRoul)).toBeNull();
    }
  } else {
    const locked = rouletteStates.filter((player: any) => !player.canRoulette);
    const note = 'Roulette was not available through natural progression for slot(s) ' + locked.map((player: any) => player.slot + (player.ownedRares.length ? ' (roulette placement unavailable)' : ' (no owned Rare; fresh accounts start with Commons)')).join(', ') + '; no roster or resource state was seeded.';
    console.warn(note);
    test.info().annotations.push({ type: 'natural roulette', description: note });
  }

  await expect.poll(syncState, { timeout: 15_000 }).toBe(true);
  if (!mergedNaturally) {
    const note = 'No natural merge opportunity appeared through wave five with battle RNG seed ' + battleSeed + '.';
    console.warn(note);
    test.info().annotations.push({ type: 'natural merge', description: note });
  }

  for (const P of pages) errs.push(...(P as any)._errs);
  expect(errs).toEqual([]);
});
