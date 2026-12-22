/* Pictures of the raiders as the game draws them now (by code), the design references of the Raider Art Lab.
   node tools/foe-refs.mjs  -> public/foe-ref/foe_t<look>_<kind><a|b>.webp (b only for the Oasis look: the other looks have one design per kind) and foe_t<look>_stone.webp (512 px, clear background) */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
mkdirSync('public/foe-ref', { recursive: true });
const entry = `import { drawFoe } from './src/render/classic/foes.js'; import { drawStone, STONE_COL } from './src/render/classic/status.js'; import { ell, fruit, shade } from './src/render/classic/art.js'; import { Shared } from './src/state/shared';
window.shot = (th, kind, v) => { const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d'), stone = kind === 4, r = 12; Shared.FTH = th;
  c.scale(22, 22); c.translate(1024 / 44, 1024 / 44 + 3);
  const foot = stone ? shade(STONE_COL[th] || STONE_COL[0], 0.55) : '#4a3520'; Shared.OUT = false; ell(c, -r * .4, r * .95, r * .28, r * .18, foot); ell(c, r * .4, r * .95, r * .28, r * .18, foot);
  Shared.OUT = true; Shared.OUTW = 1.2; if (stone) drawStone(c, v, r, false, 0, th); else if (th > 0) drawFoe(c, kind, v, r, false, 0, th); else fruit(c, kind, v, r, false, 0); Shared.OUT = false; return cv.toDataURL('image/png'); };`;
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'error', plugins: [{ name: 'no-assets', setup(b) { b.onResolve({ filter: /^virtual:/ }, a => ({ path: a.path, namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: 'export default new Set()' })); } }], define: { 'import.meta.env': '{}' } })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }), p = await b.newPage();
p.on('pageerror', e => console.error('page:', e.message));
await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: '<canvas id="cv"></canvas>' })); await p.goto('http://refs.local/'); await p.addScriptTag({ content: js });
for (let th = 0; th < 5; th++) for (let k = 0; k < 5; k++) for (let v = 0; v < (k < 4 && th === 0 ? 2 : 1); v++) {
  const png = Buffer.from((await p.evaluate(a => window.shot(...a), [th, k, v])).split(',')[1], 'base64');
  await sharp(png).trim().resize(460, 460, { fit: 'inside' }).extend({ top: 26, bottom: 26, left: 26, right: 26, background: '#0000' }).webp({ quality: 88 }).toFile('public/foe-ref/foe_t' + th + '_' + (k === 4 ? 'stone' : k + 'ab'[v]) + '.webp');
}
await b.close();
