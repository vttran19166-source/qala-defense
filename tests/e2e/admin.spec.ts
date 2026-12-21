import { test, expect, type Browser, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

/* The admin account: reserved name (local test setup code from wrangler.local.jsonc), panel only for it, every admin
   request checked by the server, progress, battle tools, bots in team play, players overview. */
test.use({ launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] } });
test.setTimeout(240_000);
test.use({ actionTimeout: 15_000 });   // a missing button fails fast instead of waiting for the whole test
const SETUP = 'LOCALTESTSETUPCODE';
const api = (p: Page, op: string, body?: unknown, method = 'POST') => p.evaluate(async ([op, body, method]) => {
  const c = JSON.parse(localStorage.getItem('qala.acct') || 'null'), h: Record<string, string> = { 'content-type': 'application/json' };
  if (c) { h['x-qala-acct'] = encodeURIComponent(c.name); h.authorization = 'Bearer ' + c.token; }
  const r = await fetch('/api/' + op, { method: method as string, headers: h, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  return { status: r.status, data: await r.json().catch(() => null) };
}, [op, body, method] as const);
async function open(b: Browser) {
  const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); (p as any)._errs = watchErrors(p);
  await p.addInitScript(() => { localStorage.setItem('qala.tut.v1', '1'); localStorage.setItem('qala.gfx', 'classic'); });
  await p.goto('/', { waitUntil: 'domcontentloaded' }); await expect(p.locator('#openTeam')).toBeVisible({ timeout: 20_000 }); return p;
}
async function signUp(p: Page, name: string, code?: string) {
  if (code !== undefined) p.once('dialog', d => d.accept(code));
  await p.evaluate(() => (document.getElementById('openAcct') as HTMLElement).click());
  await p.fill('#acName', name); await p.fill('#acPass', 'secret123'); await p.click('#acNew');
}
/** signed in on this device (the account panel may show the recovery code: closed here) */
async function signedIn(p: Page) {
  await expect.poll(() => p.evaluate(() => !!JSON.parse(localStorage.getItem('qala.acct') || 'null')), { timeout: 15_000 }).toBe(true);
  await p.evaluate(() => { if (document.getElementById('acct')!.classList.contains('on')) (document.getElementById('acX') as HTMLElement).click(); });
}

test('the admin account, its panel, and that nobody else gets either', async ({ browser }) => {
  const suffix = Date.now().toString(36).slice(-5), friend = 'Friend' + suffix;
  // a normal player: no Admin button, and the admin requests answer as if they did not exist
  const F = await open(browser); await signUp(F, friend); await signedIn(F);
  await F.waitForTimeout(1500); await expect(F.locator('#openAdm')).toBeHidden();
  expect((await api(F, 'admin/players', undefined, 'GET')).status).toBe(404);
  expect((await api(F, 'admin/grant', { red: 100 })).status).toBe(404);
  expect((await api(F, 'int/grant', { red: 100 })).status).toBe(404);
  // the reserved name: refused without the code and with a wrong one
  const A = await open(browser);
  const noCode = await A.evaluate(() => fetch('/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'QalaAdmin', pass: 'secret123' }) }).then(r => r.status));
  const wrong = await A.evaluate(() => fetch('/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'qalaadmin', pass: 'secret123', setup: 'WRONG-CODE' }) }).then(r => r.status));
  // 403: the name is reserved; 409: an earlier run on this local server already made it. Never 200 without the code.
  expect([403, 409]).toContain(noCode); expect([403, 409]).toContain(wrong);
  // with the setup code (asked for in a prompt): the admin; on a local server that has it already, sign in
  if (noCode === 403) await signUp(A, 'QalaAdmin', SETUP);
  else { const r = await A.evaluate(() => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'QalaAdmin', pass: 'secret123' }) }).then(r => r.json()));
    await A.evaluate(r => { localStorage.setItem('qala.acct', JSON.stringify({ name: r.name, token: r.token })); }, r); await A.reload(); await expect(A.locator('#openTeam')).toBeVisible({ timeout: 20_000 }); }
  await signedIn(A); await expect(A.locator('#openAdm')).toBeVisible({ timeout: 5000 });
  // progress
  await A.click('#openAdm'); await expect(A.locator('#adm')).toHaveClass(/on/);
  const stars0 = await A.evaluate(() => (window as any).__qala && JSON.parse(localStorage.getItem('qala.prog@qalaadmin') || localStorage.getItem('qala.prog') || '{}').stars || 0);
  await A.fill('#admStars', String(stars0 + 10000)); await A.click('#adm [data-a="stars"]');
  await A.fill('#admOrbs', '777'); await A.click('#adm [data-a="orbs"]');
  await A.fill('#admRed', '150'); await A.click('#adm [data-a="red"]'); await A.waitForTimeout(400);
  for (const a of ['maps', 'mythics', 'levels', 'perks', 'lb', 'refillme']) { await A.click(`#adm [data-a="${a}"]`); await A.waitForTimeout(250); }
  // raid battles: use one, then the admin refill gives it back (only while the raid week is open)
  const used = (await api(A, 'raid-start')).data; await A.click('#adm [data-a="raidme"]'); await A.waitForTimeout(500);
  const raid = (await api(A, 'me', undefined, 'GET')).data.raid; if (used.ok) expect(raid.left).toBe(raid.perDay); else expect(raid.open).toBe(false);
  const me = (await api(A, 'me', undefined, 'GET')).data;
  expect(me.admin).toBe(true); expect(me.red).toBe(150); expect(me.lbu.length).toBeGreaterThan(5); expect(me.plays.left).toBe(5);
  await expect.poll(async () => JSON.parse((await api(A, 'me', undefined, 'GET')).data.save.p).stars).toBeGreaterThanOrEqual(stars0 + 10000);
  // players overview: the friend is listed; a new password for them works, their old sign-in is gone
  await A.click('#adm [data-tab="players"]'); await A.click('#adm [data-a="players"]'); await expect(A.locator('#admPlayers')).toContainText(friend);
  // edit the friend's progress: maps, stars, orbs, red orbs, level, a Mythic
  await A.click(`#admPlayers [data-a="edit"][data-p="${friend}"]`); await expect(A.locator('#admEdit')).toBeVisible();
  await A.fill('#admEStars', '1234'); await A.fill('#admEOrbs', '55'); await A.fill('#admERed', '7'); await A.fill('#admELevel', '5'); await A.selectOption('#admEMaps', '2');
  await A.locator('#admEAch input[value="smith"]').check();
  await A.locator('#admEMyth input[value="falcon"]').check(); await A.click('#adm [data-a="esave"]'); await A.waitForTimeout(600);
  const fme = (await api(F, 'me', undefined, 'GET')).data, fp = JSON.parse(fme.save.p);
  expect([fp.stars, fp.gems, fp.unlocked, fme.red]).toEqual([1234, 55, 2, 7]); expect(fp.own).toContain('falcon'); expect(fp.ach.smith).toBe(1); expect(fp.xp).toBeGreaterThan(0);
  // the friend's device has not loaded the edit yet: its older progress may not overwrite it
  const old = await api(F, 'save', { p: JSON.stringify({ unlocked: 8, stars: 999999, gems: 0 }), upd: Date.now() + 60_000 }, 'PUT');
  expect(old.status).toBe(409);
  await F.reload(); await expect.poll(() => F.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('qala.progress.v2@'))!) || '{}').stars), { timeout: 15_000 }).toBe(1234);
  await A.click('#adm [data-a="back"]');
  A.once('dialog', d => d.accept('newpass99')); await A.click(`#admPlayers [data-a="pass"][data-p="${friend}"]`); await A.waitForTimeout(800);
  expect([400, 401]).toContain((await api(F, 'me', undefined, 'GET')).status);   // 401: the old sign-in is refused; 400: the friend's game already noticed and signed out
  expect((await A.evaluate(n => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: n, pass: 'newpass99' }) }).then(r => r.status), friend))).toBe(200);
  await A.click('#admX');
  // battle tools in a solo battle
  await A.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click()); await A.locator('#lvls .lvl').first().click();
  await expect(A.locator('#bAdm')).toBeVisible(); await A.click('#bAdm');
  const myth = await A.evaluate(() => (window as any).__qala.UNITS.findIndex((u: any) => u.id === 'jewel'));
  await A.selectOption('#admUnit', String(myth)); await A.click('#adm [data-a="place"]');
  expect(await A.evaluate(m => (window as any).__qala.G.cells.some((c: any) => c && c.u === m), myth)).toBe(true);
  await A.fill('#admWave', '12'); await A.click('#adm [data-a="wave"]'); await expect.poll(() => A.evaluate(() => (window as any).__qala.G.wave)).toBe(12);
  await A.fill('#admCoins', '12345'); await A.click('#adm [data-a="coins"]'); expect(await A.evaluate(() => (window as any).__qala.G.coins)).toBe(12345);
  await A.fill('#admGems', '321'); await A.press('#admGems', 'Enter'); expect(await A.evaluate(() => (window as any).__qala.G.gems)).toBe(321);
  await A.click('#adm [data-a="win"]'); await expect(A.locator('#end')).toHaveClass(/on/, { timeout: 10_000 });
  await A.click('#eMenu');
  // bots: the admin hosts a team with two bots and no friends; the bots play their own fields
  await A.click('#openTeam'); await A.click('#tmCreate'); await expect(A.locator('#tmLobby')).toBeVisible();
  await A.evaluate(() => (document.getElementById('openAdm') as HTMLElement).click());
  await A.click('#adm [data-a="botplus"]'); await A.click('#adm [data-a="botplus"]'); await A.click('#admX');
  await A.selectOption('#tmLvl', '0');   // the list starts on the Monthly Raid while it is open, and bots can't play the raid
  await expect(A.locator('#tmGo')).toContainText('3 players (2 bots)'); await A.click('#tmGo');
  await expect.poll(() => A.evaluate(() => { const q = (window as any).__qala, G = q.G, N = q.NET; return G.team && G.NP === 3 && G.t > 0 ? 'running' : JSON.stringify({ team: !!G.team, np: G.NP, t: G.t, over: G.over, starting: !!N.starting, role: N.role, room: !!N.room, slots: N.slots, msg: document.getElementById('tmMsg')!.textContent, screens: ['menu', 'team', 'end'].filter(o => document.getElementById(o)!.classList.contains('on')) }); }), { timeout: 20_000 }).toBe('running');
  await expect.poll(() => A.evaluate(() => { const G = (window as any).__qala.G; return [1, 2].every(p => G.cells.some((c: any, i: number) => c && Math.floor(i / 18) === p)); }), { timeout: 30_000 }).toBe(true);
  expect([...(A as any)._errs, ...(F as any)._errs]).toEqual([]);
  await A.context().close(); await F.context().close();
});
