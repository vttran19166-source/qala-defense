/* Sprite & animation-strip packer for Qal'a Defense.
   Converts raw white-background images (.png/.jpg/.webp) into game-ready transparent 512x512 WebP sprites
   (feet aligned at 82% down the frame, matching src/render/sprites.js FEET = 0.82) and 1536x512 3-pose
   `_act.webp` strips (idle2 | windup | strike), with optional flat cel-posterization.

   Usage:
     node tools/pack-sprites.mjs sprite <srcImage> <out.webp> [--posterize]
     node tools/pack-sprites.mjs strip  <idle2> <windup> <strike> <out_act.webp> [--posterize]
     node tools/pack-sprites.mjs bg     <srcImage> <out.png>
*/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');

const args = process.argv.slice(2);
const posterizeOn = args.includes('--posterize');
const pos = args.filter(a => a !== '--posterize');
const mode = pos[0];

if (!mode || !['sprite', 'strip', 'bg'].includes(mode)) {
  console.error('Usage: node tools/pack-sprites.mjs <sprite|strip|bg> <inputs...> <output> [--posterize]');
  process.exit(1);
}

const chromePath = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: chromePath, args: ['--no-sandbox'] });
const page = await browser.newPage();

function readDataUrl(filePath) {
  const ext = path.extname(filePath).toLowerCase().slice(1);
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

async function processSprites(urls, isStrip, outPath) {
  const b64 = await page.evaluate(async ({ urls, isStrip, posterizeOn }) => {
    const SIZE = 512;
    async function cutAndCenter(dataUrl) {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      // Cut out at the source's own size and shape: squashing it into a 512 square first stretched wide pictures
      // and blurred their outlines away (Dec 2026).
      const W = img.naturalWidth, H = img.naturalHeight;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.drawImage(img, 0, 0);
      const id = c.getImageData(0, 0, W, H);
      const p = id.data;
      const N = W * H;
      const seen = new Uint8Array(N);
      const st = [];
      for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
      for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
      while (st.length) {
        const i = st.pop();
        if (seen[i]) continue;
        const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2];
        const lo = Math.min(r, g, b), hi = Math.max(r, g, b);
        if ((hi - lo) >= 28 || lo <= 215) continue;
        seen[i] = 1; p[i * 4 + 3] = 0;
        const x = i % W, y = (i - x) / W;
        if (x > 0 && !seen[i - 1]) st.push(i - 1);
        if (x < W - 1 && !seen[i + 1]) st.push(i + 1);
        if (y > 0 && !seen[i - W]) st.push(i - W);
        if (y < H - 1 && !seen[i + W]) st.push(i + W);
      }
      // Soft edge cleanup + optional flat cel-quantization
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let i = 0; i < N; i++) {
        if (seen[i]) continue;
        const x = i % W, y = (i - x) / W;
        const nb = (x > 0 && seen[i - 1]) || (x < W - 1 && seen[i + 1]) || (y > 0 && seen[i - W]) || (y < H - 1 && seen[i + W]);
        if (nb) {
          const lum = (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3;
          if (lum > 180) p[i * 4 + 3] = Math.max(0, Math.min(255, (255 - lum) * 3));
        }
        if (posterizeOn && p[i * 4 + 3] > 30) {
          const mx = Math.max(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]);
          if (mx > 48) {
            p[i * 4] = Math.round(p[i * 4] / 32) * 32;
            p[i * 4 + 1] = Math.round(p[i * 4 + 1] / 32) * 32;
            p[i * 4 + 2] = Math.round(p[i * 4 + 2] / 32) * 32;
          }
        }
        if (p[i * 4 + 3] > 40) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      c.putImageData(id, 0, 0);
      const out = document.createElement('canvas');
      out.width = SIZE; out.height = SIZE;
      const oc = out.getContext('2d');
      oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';
      if (x1 >= x0 && y1 >= y0) {
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        const sc = Math.min((SIZE * 0.72) / bh, (SIZE * 0.80) / bw);
        const dw = Math.round(bw * sc), dh = Math.round(bh * sc);
        const dx = Math.round((SIZE - dw) / 2), dy = Math.round(SIZE * 0.82 - dh);
        oc.drawImage(cv, x0, y0, bw, bh, dx, dy, dw, dh);
      }
      return out;
    }

    const frames = [];
    for (const u of urls) frames.push(await cutAndCenter(u));
    const finalCv = document.createElement('canvas');
    finalCv.width = isStrip ? SIZE * frames.length : SIZE;
    finalCv.height = SIZE;
    const fc = finalCv.getContext('2d');
    frames.forEach((fr, k) => fc.drawImage(fr, k * SIZE, 0));
    return finalCv.toDataURL('image/webp', 0.94).replace(/^data:image\/webp;base64,/, '');
  }, { urls, isStrip, posterizeOn });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
  console.log('Packed:', outPath);
}

try {
  if (mode === 'sprite') {
    await processSprites([readDataUrl(pos[1])], false, pos[2]);
  } else if (mode === 'strip') {
    await processSprites([readDataUrl(pos[1]), readDataUrl(pos[2]), readDataUrl(pos[3])], true, pos[4]);
  } else if (mode === 'bg') {
    const dataUrl = readDataUrl(pos[1]);
    const b64 = await page.evaluate(async (u) => {
      const img = new Image(); img.src = u; await img.decode();
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 616;
      cv.getContext('2d').drawImage(img, 0, 0, 1024, 616);
      return cv.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
    }, dataUrl);
    fs.mkdirSync(path.dirname(pos[2]), { recursive: true });
    fs.writeFileSync(pos[2], Buffer.from(b64, 'base64'));
    console.log('Packed BG:', pos[2]);
  }
} finally {
  await browser.close();
}
