/* Performance bench in a real browser: the same six kinds of battle every time (seeded random, fixed raider and defender counts,
   raiders that cannot die or that are refilled), so two builds can be compared. Prints per scenario: main-thread script time per
   frame (mean, 95th percentile, worst), frames per second, garbage made per second, and with PROFILE=1 the functions that cost most.
   uploads: megabytes of pictures sent to the graphics card per second. fresh: 18 defenders appear at once in a new page (stutter).
   Env: DPR=2 (sharper screen) · SC=late,heavy (only these) · CPU=4 (slow the processor down 4x, like a weak laptop) · SECS=8 · PROFILE=1 · OUT=file.json
   This machine has no graphics card, so frames per second here are far below a real device: compare script time. */
import { test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';

const SECS = +(process.env.SECS || 8), CPU = +(process.env.CPU || 1), ONLY = (process.env.SC || '').split(',').filter(Boolean);
const LATE = ['blaze_x', 'colossus_x', 'sundragon_x', 'stormdrg_x', 'jewel', 'sunarch_x', 'chef', 'astro', 'clock', 'tortoise', 'sat', 'falcon_x', 'spirit', 'ink3_x', 'roc', 'keeper', 'dragon', 'tiger'];
const MID = ['blaze', 'rifle', 'fox', 'camel', 'dragon', 'tv', 'xbow', 'golem', 'musket'];
interface Sc { units: string[]; foes: number; wave: number; heavy?: boolean; team?: number; fresh?: boolean }
const SCENES: Record<string, Sc> = {
  early: { units: ['sword', 'stone', 'fox', 'radio'], foes: 10, wave: 3 },
  mid: { units: MID, foes: 40, wave: 22 },
  late: { units: LATE, foes: 90, wave: 47 },
  heavy: { units: LATE, foes: 90, wave: 47, heavy: true },
  team: { units: LATE, foes: 150, wave: 47, team: 3 },
  fresh: { units: LATE, foes: 40, wave: 30, fresh: true }
};
async function open(browser: any) {
  const p: Page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +(process.env.DPR || 1) })).newPage();
  await p.addInitScript(() => {
    localStorage.setItem('qala.tut.v1', '1'); let s = 12345; Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const up = (window as any).__up = { n: 0, px: 0 };   // count what is sent to the graphics card
    for (const C of [(window as any).WebGL2RenderingContext, (window as any).WebGLRenderingContext]) if (C) for (const fn of ['texImage2D', 'texSubImage2D']) { const o = C.prototype[fn]; C.prototype[fn] = function (...a: any[]) { const s = a[a.length - 1]; if (s && s.width) { up.n++; up.px += s.width * s.height; } return o.apply(this, a); }; }
    const w = window as any, raf = w.requestAnimationFrame.bind(w); w.__fr = null;   // time every animation-frame callback
    let cur = -1; w.requestAnimationFrame = (f: any) => raf((t: number) => { const a = performance.now(); f(t); const d = performance.now() - a, F = w.__fr; if (!F) return; if (t !== cur) { cur = t; F.push([t, d]); } else F[F.length - 1][1] += d; });
  });
  await p.goto('/'); await p.waitForTimeout(2500); return p;
}
async function setup(p: Page, sc: Sc, warm = 14) {
  if (sc.team) {
    await p.evaluate(() => (document.getElementById('openTeam') as HTMLElement).click()); await p.fill('#tmName', 'Bench'); await p.click('#tmCreate'); await p.waitForSelector('#tmLobby:visible');
    await p.evaluate(() => { (window as any).__qala.NET.bots = 2; }); await p.selectOption('#tmLvl', '0'); await p.click('#tmGo');
    await p.waitForFunction(() => { const G = (window as any).__qala.G; return G && G.team && G.t > 0; }, null, { timeout: 30000 });
  } else { await p.evaluate(() => (document.getElementById('openMaps') as HTMLElement).click()); await p.locator('#lvls .lvl').first().click(); await p.waitForTimeout(500); }
  await p.evaluate(sc => {
    const q = (window as any).__qala, G = q.G, n = G.cells.length; clearInterval((window as any).__keep);
    G.cells.forEach((_: any, i: number) => { const k = i % 18, id = sc.units[k]; G.cells[i] = id ? { u: q.UIDX(id), n: 1, cd: k * 0.05, atkT: 0, ang: 0, sp: 0, mana: (k * 17) % 100, hits: 0, ultT: 0, ...(q.UNITS[q.UIDX(id)].lbOf ? { lb: 1 } : {}) } : null; }); void n;
    let eid = 1e6; const keep = () => {
      G.wave = sc.wave; G.waveT = 1; G.spawnLeft = 0; G.breakT = 0; G.over = false; G.cap = 1e6;
      while (G.enemies.length < sc.foes) { const k = eid++, hp = k % 3 ? 3e8 : 4e5; G.enemies.push({ id: k, d: (sc.team ? (k % 3) * 1e6 + 5e5 : 0) + (k * 37) % 1400, hp, max: hp, spd: 60, boss: false, kind: k % 4, v: k & 1, cls: k & 1 ? 'v' : 'f', slowT: 0, slowF: 1, stunT: 0, hitT: 0 }); }
      if (sc.heavy) G.cells.forEach((c: any) => { if (c && q.UNITS[c.u].ult) c.mana = Math.max(c.mana, 90); });
    }; keep(); (window as any).__keep = setInterval(keep, 100);
  }, sc);
  if (!sc.fresh) for (let k = 0, last = -1; k < warm; k++) { await p.waitForTimeout(1000); const n = await p.evaluate(() => (window as any).__up.n); if (n === last && k > 4) break; last = n; }   // until every pose has been baked
}
const stat = (a: number[]) => { const s = a.slice().sort((x, y) => x - y), at = (q: number) => s[Math.min(s.length - 1, Math.floor(s.length * q))]; return { mean: a.reduce((t, x) => t + x, 0) / a.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: s[s.length - 1] }; };
test('performance', async ({ browser }) => {
  const out: Record<string, any> = {};
  for (const [name, sc] of Object.entries(SCENES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const p = await open(browser), cdp = await p.context().newCDPSession(p); await setup(p, sc);
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); }
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true } as any);
    await p.evaluate(() => { (window as any).__fr = []; (window as any).__up.n = (window as any).__up.px = 0; }); await p.waitForTimeout(SECS * 1000);
    const fr: number[][] = await p.evaluate(() => { const f = (window as any).__fr; (window as any).__fr = null; return f; });
    const up = await p.evaluate(() => (window as any).__up);
    const { profile: hp } = await cdp.send('HeapProfiler.stopSampling'); let alloc = 0; const walk = (n: any) => { alloc += n.selfSize; n.children.forEach(walk); }; walk(hp.head);
    const ms = stat(fr.map(f => f[1])), gaps = stat(fr.slice(1).map((f, i) => f[0] - fr[i][0])), secs = (fr[fr.length - 1][0] - fr[0][0]) / 1000;
    out[name] = { script: ms, frame: gaps, fps: fr.length / secs, allocKBperFrame: alloc / 1024 / fr.length, uploadMBperSec: up.px * 4 / 1048576 / secs };
    console.log(`ROW ${name.padEnd(6)} script/frame mean ${ms.mean.toFixed(2)} p95 ${ms.p95.toFixed(2)} p99 ${ms.p99.toFixed(2)} max ${ms.max.toFixed(1)} ms | frame gap p95 ${gaps.p95.toFixed(0)} ms, ${(fr.length / secs).toFixed(0)} fps here | garbage ${(alloc / 1024 / fr.length).toFixed(0)} KB/frame | uploads ${up.n} (${(up.px * 4 / 1048576 / secs).toFixed(1)} MB/s)`);
    if (process.env.PROFILE) {
      const { profile } = await cdp.send('Profiler.stop'), self = new Map<string, number>(), dt = profile.timeDeltas!, idx = new Map(profile.nodes.map(n => [n.id, n])); let tot = 0;
      profile.samples!.forEach((id, i) => { const n = idx.get(id)!, f = n.callFrame, k = (f.functionName || '(anon)') + ' ' + f.url.split('/').pop() + ':' + (f.lineNumber + 1) + ':' + f.columnNumber; if (f.functionName !== '(idle)') { self.set(k, (self.get(k) || 0) + dt[i]); tot += dt[i]; } });
      for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 32)) console.log(`   ${(v / tot * 100).toFixed(1).padStart(5)}%  ${(v / 1000 / fr.length).toFixed(2)} ms/frame  ${k}`);
      const by = new Map<string, number>(); const w2 = (n: any) => { const k = n.callFrame.functionName || '(anon)'; by.set(k, (by.get(k) || 0) + n.selfSize); n.children.forEach(w2); }; w2(hp.head); console.log('   garbage: ' + [...by].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ' ' + (v / 1024 / fr.length).toFixed(1)).join(', '));
    }
    await p.context().close();
  }
  // a long session: many battles in one page; what stays in memory afterwards
  if (!ONLY.length || ONLY.includes('memory')) {
    const p = await open(browser), cdp = await p.context().newCDPSession(p), pts: string[] = [];
    for (let k = 0; k <= 8; k++) {
      await setup(p, SCENES.mid, 5); await p.waitForTimeout(1500);
      await p.evaluate(() => { clearInterval((window as any).__keep); const G = (window as any).__qala.G; G.over = true; G.reason = 'bench'; }); await p.waitForTimeout(500); await p.evaluate(() => (document.getElementById('eMenu') as HTMLElement).click()); await p.waitForTimeout(500);
      await p.evaluate(() => { (window as any).__qala.PLAYS.n = 0; });
      await cdp.send('HeapProfiler.collectGarbage'); const m: any = Object.fromEntries((await cdp.send('Performance.enable').then(() => cdp.send('Performance.getMetrics'))).metrics.map((x: any) => [x.name, x.value]));
      pts.push(`${(m.JSHeapUsedSize / 1048576).toFixed(1)}MB/${m.Nodes}n/${m.JSEventListeners}l`);
    }
    console.log('ROW memory after battle 1..9: ' + pts.join('  ')); out.memory = pts; await p.context().close();
  }
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out, null, 1));
});
