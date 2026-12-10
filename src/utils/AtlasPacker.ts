/* Shelf packing for texture atlases: places rectangles row by row on square pages.
   Pure maths (no canvas), so it is unit tested. Padding keeps neighbours from bleeding into each other. */
export interface Slot { page: number; x: number; y: number; w: number; h: number }

export class AtlasPacker {
  pages = 0;
  private x = 0; private y = 0; private rowH = 0;
  constructor(readonly size = 2048, readonly pad = 2) {}
  place(w: number, h: number): Slot | null {
    const W = w + this.pad * 2, H = h + this.pad * 2;
    if (W > this.size || H > this.size) return null;          // too big for an atlas: caller keeps it separate
    if (this.pages === 0) this.pages = 1;
    if (this.x + W > this.size) { this.x = 0; this.y += this.rowH; this.rowH = 0; }
    if (this.y + H > this.size) { this.pages++; this.x = 0; this.y = 0; this.rowH = 0; }
    const slot = { page: this.pages - 1, x: this.x + this.pad, y: this.y + this.pad, w, h };
    this.x += W; this.rowH = Math.max(this.rowH, H);
    return slot;
  }
}
