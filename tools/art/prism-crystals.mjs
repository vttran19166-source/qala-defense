/* Prismatic Bloom: draws the crystals in 2D, in the style of the Crystal Dragons (dark outline, flat facets, many soft shades, rainbow
   light inside: that part is painted with the Prism Crystal Dragon's own wing), into public/assets/fx/prism.webp, 1000 x 1700.
   One row of 340 px for each of the 5 colours: the cluster (340 wide), two tall crystals (160 each), nine shards (113 each, 3 x 3).
   node tools/art/prism-crystals.mjs   (needs playwright's Chromium, or CHROME_PATH) */
import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const wing = 'data:image/webp;base64,' + readFileSync('public/assets/units/jewel/jewel_lb.webp').toString('base64');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
const url = await p.evaluate(async wing => {
  const SS = 2, W = 1000, H = 1700, out = document.createElement('canvas'); out.width = W * SS; out.height = H * SS; const c = out.getContext('2d'); c.scale(SS, SS); c.lineJoin = c.lineCap = 'round';
  const im = new Image(); im.src = wing; await im.decode();
  // the rainbow of the wing, laid out as a cloth without the wing's bones: only its pale pixels, spread by blurring
  const cloth = document.createElement('canvas'); cloth.width = cloth.height = 256; { const g = cloth.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 62, 118, 110, 80, 0, 0, 256, 256); const d = g.getImageData(0, 0, 256, 256), q = d.data; for (let i = 0; i < q.length; i += 4) { const l = q[i] * .3 + q[i + 1] * .6 + q[i + 2] * .1; if (q[i + 3] < 200 || l < 168) q[i + 3] = 0; } g.putImageData(d, 0, 0);
    const t = document.createElement('canvas'); t.width = t.height = 256; const h = t.getContext('2d'); for (const r of [40, 20, 9, 4]) { h.filter = 'blur(' + r + 'px)'; for (let k = 0; k < 3; k++) h.drawImage(cloth, 0, 0); } h.filter = 'none'; h.globalAlpha = .8; h.drawImage(cloth, 0, 0); g.clearRect(0, 0, 256, 256); g.filter = 'saturate(1.7) contrast(1.1)'; g.drawImage(t, 0, 0); g.filter = 'none'; }
  let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const mix = (a, b, k) => { const f = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = f(a), y = f(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const poly = (...P) => { c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
  /** one facet: a gradient from top to bottom colour, the wing's rainbow over it, a soft light at one corner */
  const facet = (P, top, bot, rain, lit) => { const ys = P.map(q => q[1]), xs = P.map(q => q[0]), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs); c.save(); poly(...P); c.clip();
    const g = c.createLinearGradient(x0, y0, x0 + (x1 - x0) * .5, y1); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    const s = Math.max(x1 - x0, y1 - y0) * (1.2 + rnd()); c.globalAlpha = rain; c.globalCompositeOperation = 'soft-light'; c.translate((x0 + x1) / 2, (y0 + y1) / 2); c.rotate(rnd() * 6.28); c.drawImage(cloth, -s / 2, -s / 2, s, s); c.globalCompositeOperation = 'source-over'; c.globalAlpha = rain * .20; c.drawImage(cloth, -s / 2, -s / 2, s, s); c.restore();
    if (lit) { c.save(); poly(...P); c.clip(); const [lx, ly, r] = lit, q = c.createRadialGradient(lx, ly, 0, lx, ly, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.45, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.restore(); } };
  const line = (col, w, ...P) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  /** a standing crystal: foot at (x, y), w wide, h tall, leaning by a. C: [darkest, dark, main, light, pale, ink] */
  function crystal(x, y, w, h, a, C, o = 3.4) {
    c.save(); c.translate(x, y); c.rotate(a); const j = (k = .1) => (rnd() - .5) * k * w, s1 = -h * (.66 + rnd() * .07), s2 = s1 + h * (.05 + rnd() * .05), sm = (s1 + s2) / 2 + h * (.055 + rnd() * .03), L = -w * .5, Rr = w * .5, m = -w * .06 + j(.16), m2 = w * .24 + j(.08), T = [j(.24), -h], f = .36;
    const bl = [L * f * 1.9, 0], br = [Rr * f * 1.9, 0], bm = [m * .8, h * .035], b2 = [m2 * .85, h * .02], lu = [L, s1], ru = [Rr, s2], mu = [m, sm], m2u = [m2, sm * .97 + s2 * .03];
    poly(T, ru, br, b2, bm, bl, lu); c.fillStyle = c.strokeStyle = C[5]; c.lineWidth = o * 2; c.stroke(); c.fill();
    facet([lu, mu, bm, bl], C[3], C[2], .75, [L * .8, s1 + h * .06, h * .24]); facet([mu, m2u, b2, bm], C[2], C[1], .65); facet([m2u, ru, br, b2], C[1], C[0], .55);
    facet([T, lu, mu], C[4], C[3], .7, [L * .45, s1 - h * .10, w * .62]); facet([T, mu, m2u], C[3], C[2], .85); facet([T, m2u, ru], C[2], C[1], .6);
    c.save(); poly(lu, mu, bm, bl); c.clip(); c.fillStyle = 'rgba(255,255,255,.62)'; const q = s1 + h * .10; poly([L * .86, q], [L * .60, q + h * .045], [L * .52, q + h * .30], [L * .72, q + h * .24]); c.fill(); poly([L * .42, q + h * .07], [L * .33, q + h * .085], [L * .29, q + h * .24], [L * .38, q + h * .21]); c.fill(); c.restore();      // painted shine
    c.save(); poly(mu, m2u, ru, br, b2, bm); c.clip(); c.globalAlpha = .5; const e = sm * (.30 + rnd() * .2); facet([[m, e], [Rr, e - h * .13], [Rr, e - h * .02], [m, e + h * .10]], C[3], C[1], .8); c.globalAlpha = .55; facet([[m * .9, e + h * .16], [m2, e + h * .10], [m2, 0], [m, 0]], C[1], C[0], .4); c.restore();   // cuts inside the stone
    const gl = c.createLinearGradient(0, 0, 0, -h * .3); gl.addColorStop(0, C[0] + 'd0'); gl.addColorStop(1, C[0] + '00'); c.save(); poly(lu, mu, ru, br, bm, bl); c.clip(); c.fillStyle = gl; c.fillRect(L, -h * .3, w, h * .4); c.restore();                                                                          // darker towards the ground
    line('rgba(255,255,255,.80)', 1.3, lu, mu, m2u, ru); line('rgba(255,255,255,.85)', 1.4, T, mu); line('rgba(255,255,255,.45)', 1.1, T, m2u); line('rgba(255,255,255,.42)', 1.1, mu, bm); line(C[0] + '80', 1, m2u, b2);
    line('rgba(255,255,255,.55)', 1.5, [T[0] - 1, T[1] + 5], [L + 2.4, s1 + 1], [bl[0] + 2, -h * .12]); c.restore();
  }
  /** a splinter: four facets round a ridge */
  function shard(x, y, r, a, C, k) {
    c.save(); c.translate(x, y); c.rotate(a); const S = [[[0, -1], [.44, -.18], [.18, .95], [-.36, .22]], [[-.1, -.95], [.60, -.30], [.42, .62], [-.52, .46]], [[0, -.8], [.72, .05], [.10, .78], [-.60, -.05]], [[.05, -1], [.34, .1], [0, 1], [-.30, -.05]]][k % 4].map(([p, q]) => [p * r * (1 + (rnd() - .5) * .16), q * r * (1 + (rnd() - .5) * .12)]), m = [r * (rnd() - .5) * .14, r * (-.12 + rnd() * .16)];
    poly(...S); c.fillStyle = c.strokeStyle = C[5]; c.lineWidth = 5.6; c.stroke(); c.fill(); facet([S[3], S[0], m], C[4], C[3], .7, [S[3][0] * .4, -r * .4, r * .7]); facet([S[0], S[1], m], C[3], C[2], .85); facet([S[1], S[2], m], C[1], C[0], .6); facet([S[2], S[3], m], C[2], C[1], .75);
    for (const q of S) line('rgba(255,255,255,.75)', 1.2, q, m); line('rgba(255,255,255,.7)', 1.5, S[3].map(v => v * .93), S[0].map(v => v * .93)); c.restore();
  }
  const PAL = [['#7a1440', '#c22a5c', '#f25a80', '#ff9db0', '#ffe3e6'], ['#8a3d10', '#d9791c', '#ffb13c', '#ffd884', '#fff6d6'], ['#0f5a4a', '#1f9c6a', '#46d48c', '#9af2bd', '#e6fff0'], ['#1c3a8e', '#2f74dc', '#55b8fa', '#a4e6ff', '#eafaff'], ['#3f1f86', '#7544cf', '#a97af2', '#d6b8ff', '#f6ecff']];
  PAL.forEach((q, n) => { const C = [...q, mix(q[0], '#160c30', .72)], y = n * 340; sd = 41; const x = 170, g = y + 322, S = [[-40, -10, 44, 176, -.30], [46, -10, 46, 186, .28], [4, -14, 60, 268, .015], [-76, -2, 40, 128, -.62], [80, -2, 40, 132, .60], [-30, 2, 46, 196, -.15], [36, 3, 44, 158, .16], [-56, 8, 36, 86, -.42], [60, 9, 34, 82, .46], [4, 10, 42, 104, -.03]];
    for (const [a, b2, w, h, r] of S) crystal(x + a, g + b2 - 8, w, h, r, C); sd = 77 + n; crystal(340 + 80, y + 326, 82, 300, 0, C, 3.6); sd = 177 + n; crystal(500 + 80, y + 326, 64, 312, 0, C, 3.6);
    sd = 300 + n * 7; for (let k = 0; k < 9; k++) shard(660 + (k % 3) * 113 + 56, y + Math.floor(k / 3) * 113 + 56, [46, 42, 38, 47, 34, 40, 30, 36, 44][k], k * .7, C, k); });
  const f = document.createElement('canvas'); f.width = W; f.height = H; const h = f.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(out, 0, 0, W, H); return f.toDataURL('image/webp', .92);
}, wing);
mkdirSync('public/assets/fx', { recursive: true }); writeFileSync('public/assets/fx/prism.webp', Buffer.from(url.split(',')[1], 'base64')); await b.close();
