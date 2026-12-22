/* Bakes many small textures (unit frames, raiders, effects) onto a few big pages, so the GPU switches textures far less often.
   Big images (the battlefield) stay separate.
   - Only the new picture goes to the GPU, not its whole page: a page is 16 MB, and sending one for every new pose froze weak
     phones and laptops for a moment each time (22 Dec 2026).
   - The empty border of a picture is cut off (PixiJS keeps its full size through orig/trim, so nothing moves): about a third of the
     memory, and fewer see-through pixels to blend.
   - The page canvas lives in normal memory (willReadFrequently) and is only read again after the browser lost the GPU. */
import type { Texture as PixiTexture } from 'pixi.js';
import { AtlasPacker } from '../../utils/AtlasPacker';

type Pixi = { Texture: any; Rectangle: any };
interface Piece { x: number; y: number; w: number; h: number; data: ImageData }
interface Page { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: PixiTexture; fresh: Piece[] }

/** the part of the picture that is not see-through, or null when all of it is */
export function visibleBox(d: Uint8ClampedArray, w: number, h: number): { x: number; y: number; w: number; h: number } | null {
  const px = new Uint32Array(d.buffer, d.byteOffset, w * h);
  let y0 = 0, y1 = h - 1, x0 = w, x1 = -1;
  top: for (; y0 < h; y0++) for (let i = y0 * w, e = i + w; i < e; i++) if (px[i]) break top;
  if (y0 === h) return null;
  bottom: for (; y1 > y0; y1--) for (let i = y1 * w, e = i + w; i < e; i++) if (px[i]) break bottom;
  for (let y = y0; y <= y1; y++) {
    const r = y * w; let x = 0; for (; x < x0; x++) if (px[r + x]) { x0 = x; break; }
    for (x = w - 1; x > x1; x--) if (px[r + x]) { x1 = x; break; }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export class TextureAtlas {
  private packer: AtlasPacker;
  private pages: Page[] = [];
  private pad: CanvasRenderingContext2D | null = null;   // where a picture is drawn before it is cut out
  baked = 0; separate = 0;
  constructor(private PIXI: Pixi, readonly size = 2048, readonly maxPiece = 640) { this.packer = new AtlasPacker(size, 2); }

  /** draw(ctx) paints in board units; res = pixels per unit */
  bake(w: number, h: number, res: number, draw: (c: CanvasRenderingContext2D) => void): PixiTexture & { _r?: number } {
    const pw = Math.ceil(w * res), ph = Math.ceil(h * res);
    if (pw > this.maxPiece || ph > this.maxPiece) {             // too big: its own canvas
      const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
      const c = cv.getContext('2d')!; c.scale(res, res); draw(c);
      const t = this.PIXI.Texture.from(cv); t._r = res; this.separate++; return t;
    }
    if (!this.pad || this.pad.canvas.width < pw || this.pad.canvas.height < ph) { const cv = document.createElement('canvas'); cv.width = Math.max(pw, this.pad ? this.pad.canvas.width : 0); cv.height = Math.max(ph, this.pad ? this.pad.canvas.height : 0); this.pad = cv.getContext('2d', { willReadFrequently: true })!; }
    const c = this.pad; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.save(); c.beginPath(); c.rect(0, 0, pw, ph); c.clip(); c.scale(res, res); draw(c); c.restore();
    const box = visibleBox(c.getImageData(0, 0, pw, ph).data, pw, ph) || { x: 0, y: 0, w: 1, h: 1 };
    const slot = this.packer.place(box.w, box.h)!, data = c.getImageData(box.x, box.y, box.w, box.h);
    while (this.pages.length <= slot.page) {
      const cv = document.createElement('canvas'); cv.width = cv.height = this.size;
      this.pages.push({ cv, ctx: cv.getContext('2d', { willReadFrequently: true })!, tex: this.PIXI.Texture.from(cv), fresh: [] });
    }
    const pg = this.pages[slot.page], R = this.PIXI.Rectangle;
    pg.ctx.putImageData(data, slot.x, slot.y); pg.fresh.push({ x: slot.x, y: slot.y, w: box.w, h: box.h, data });
    const t = new this.PIXI.Texture({ source: pg.tex.source, frame: new R(slot.x, slot.y, box.w, box.h), orig: new R(0, 0, pw, ph), trim: new R(box.x, box.y, box.w, box.h) });
    t._r = res; t._atlas = true; this.baked++;
    return t;
  }

  /** send the new pictures to the GPU (once per frame) */
  flush(renderer?: any) {
    for (const pg of this.pages) {
      if (!pg.fresh.length) continue;
      const src: any = pg.tex.source, gl = renderer && renderer.gl, T = renderer && renderer.texture;
      // a page the GPU has not seen yet, or another kind of renderer: the whole page, as PixiJS does it
      if (!gl || !T || typeof T.bindSource !== 'function' || !src._gpuData || !src._gpuData[renderer.uid]) src.update();
      else {
        T.bindSource(src, 0); if (T._activateLocation) T._activateLocation(0);
        const tex = src._gpuData[renderer.uid], pre = src.alphaMode === 'premultiply-alpha-on-upload';
        if (T._premultiplyAlpha !== pre) { T._premultiplyAlpha = pre; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); }
        for (const p of pg.fresh) gl.texSubImage2D(tex.target, 0, p.x, p.y, tex.format, tex.type, p.data);
      }
      pg.fresh.length = 0;
    }
  }
  get pageCount() { return this.pages.length; }
  destroy() { for (const pg of this.pages) pg.tex.destroy(true); this.pages = []; this.pad = null; }
}
