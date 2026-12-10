/* Bakes many small textures (stand-in unit frames, raiders, effects) onto a few big canvas pages, so
   the GPU switches textures far less often. Big images (the battlefield) stay separate. */
import type { Texture as PixiTexture } from 'pixi.js';
import { AtlasPacker } from '../../utils/AtlasPacker';

type Pixi = { Texture: any; Rectangle: any };
interface Page { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: PixiTexture }

export class TextureAtlas {
  private packer: AtlasPacker;
  private pages: Page[] = [];
  private dirty = new Set<Page>();
  baked = 0; separate = 0;
  constructor(private PIXI: Pixi, readonly size = 2048, readonly maxPiece = 640) { this.packer = new AtlasPacker(size, 2); }

  /** draw(ctx) paints in board units; res = pixels per unit */
  bake(w: number, h: number, res: number, draw: (c: CanvasRenderingContext2D) => void): PixiTexture & { _r?: number } {
    const pw = Math.ceil(w * res), ph = Math.ceil(h * res);
    const slot = pw <= this.maxPiece && ph <= this.maxPiece ? this.packer.place(pw, ph) : null;
    if (!slot) {             // too big: its own canvas
      const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
      const c = cv.getContext('2d')!; c.scale(res, res); draw(c);
      const t = this.PIXI.Texture.from(cv); t._r = res; this.separate++; return t;
    }
    while (this.pages.length <= slot.page) {
      const cv = document.createElement('canvas'); cv.width = cv.height = this.size;
      this.pages.push({ cv, ctx: cv.getContext('2d')!, tex: this.PIXI.Texture.from(cv) });
    }
    const pg = this.pages[slot.page], c = pg.ctx;
    c.save(); c.beginPath(); c.rect(slot.x, slot.y, pw, ph); c.clip(); c.translate(slot.x, slot.y); c.scale(res, res); draw(c); c.restore();
    this.dirty.add(pg);
    const t = new this.PIXI.Texture({ source: pg.tex.source, frame: new this.PIXI.Rectangle(slot.x, slot.y, pw, ph) });
    t._r = res; t._atlas = true; this.baked++;
    return t;
  }

  /** upload changed pages to the GPU (once per frame at most) */
  flush() { for (const pg of this.dirty) pg.tex.source.update(); this.dirty.clear(); }
  get pageCount() { return this.pages.length; }
  destroy() { for (const pg of this.pages) pg.tex.destroy(true); this.pages = []; this.dirty.clear(); }
}
