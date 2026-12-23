/* How much a host sends in a full 3-player late wave: messages and kilobytes per second. */
import { test } from '@playwright/test';
test('net', async ({ page: p }) => {
  await p.addInitScript(() => localStorage.setItem('qala.tut.v1', '1')); await p.goto('/'); await p.waitForTimeout(2000);
  await p.evaluate(() => (document.getElementById('openTeam') as HTMLElement).click()); await p.fill('#tmName', 'Net'); await p.click('#tmCreate'); await p.waitForSelector('#tmLobby:visible');
  await p.evaluate(() => { (window as any).__qala.NET.bots = 2; }); await p.selectOption('#tmLvl', '0'); await p.click('#tmGo'); await p.waitForFunction(() => { const G = (window as any).__qala.G; return G && G.team && G.t > 0; });
  const r = await p.evaluate(async () => { const q = (window as any).__qala, G = q.G, R = q.NET.room, n: any = {}; const real = q.NET.slots.slice(); q.NET.slots = [real[0], 'peer-b', 'peer-c']; const fake = Object.create(R); q.NET.room = fake; Object.defineProperty(fake, 'emit', { value: (k: string, d: any) => { const s = JSON.stringify(d).length; (n[k] = n[k] || [0, 0, 0]); n[k][0]++; n[k][1] += s; n[k][2] = Math.max(n[k][2], s); return Promise.resolve(); } });
    const ids = ['blaze', 'colossus', 'sundragon', 'tiger', 'rifle', 'fox']; G.cells.forEach((_: any, i: number) => { G.cells[i] = { u: q.UIDX(ids[i % 6]), n: 1, cd: 0, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 }; }); G.cap = 1e6; G.wave = 40;
    for (let k = 0; k < 200; k++) G.enemies.push({ id: 9e5 + k, d: (k % 3) * 1e6 + 5e5 + k * 7, hp: 1e9, max: 1e9, spd: 60, boss: false, kind: k % 4, v: k & 1, cls: 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 });
    await new Promise(f => setTimeout(f, 10000)); return n; });
  for (const [k, [c, b, m]] of Object.entries(r) as any) console.log(`ROW ${k}: ${(c / 10).toFixed(1)} messages/s, ${(b / 10240).toFixed(1)} KB/s, biggest ${(m / 1024).toFixed(1)} KB`);
});
