/* Room above the board.
   The board canvas ends just above the top road, so a figure taller than a raider (a boss) would be cut off
   while it walks there. This is a second, see-through canvas that sits directly on the board's upper edge
   inside #stage. A tall figure is drawn on both: the board shows it up to its top edge, this canvas shows the
   rest, so it towers over the wall. Nothing here takes input (pointer-events: none).
   When the window leaves no room above the board, units is 0 and callers keep tall figures inside the board. */
const NEED = 220;   // board units of room: a boss's head on the top road plus its health bar, and the Ronin's Sunfall sword falling onto the top road

export const Head = {
  el: null, c: null, units: 0, _k: '', _dirty: false, _s: 1, _sx: 0, _sy: 0,
  /** Once per frame, before anything is drawn. cv: the board canvas; dpr: its pixel ratio; (shx, shy): camera shake in board units. */
  begin(cv, dpr, shx, shy) {
    const st = cv && cv.parentNode; if (!st) return;
    // asking the browser where the board is makes it lay out the page: only when the board was moved or resized, and now and then
    const s = cv._s || 1, moved = cv.style.top + cv.style.left + cv.style.width + cv.width;
    if (this._m && this._mk === moved && --this._mn > 0) { /* still there */ } else { this._mk = moved; this._mn = 12; this._m = [cv.offsetTop, cv.offsetLeft, cv.clientWidth]; }
    const [top, left, w] = this._m;
    const want = Math.max(0, Math.min(Math.floor(top - 2), Math.round(NEED * s)));
    const key = left + '|' + top + '|' + w + '|' + want + '|' + dpr + '|' + cv.width;
    if (key !== this._k) {
      this._k = key;
      if (!this.el) {
        const el = document.createElement('canvas'); el.id = 'topcv'; el.setAttribute('aria-hidden', 'true');
        st.appendChild(el); this.el = el; this.c = el.getContext('2d');
      }
      const el = this.el;
      el.style.cssText = 'position:absolute;left:' + left + 'px;top:' + (top - want) + 'px;width:' + w + 'px;height:' + want + 'px;pointer-events:none;z-index:2;display:' + (want > 0 ? 'block' : 'none');
      el.width = Math.max(1, cv.width); el.height = Math.max(1, Math.round(want * dpr));
      this.units = want / s; this._dirty = false;
    }
    this._s = s * dpr; this._sx = shx || 0; this._sy = shy || 0;
    if (this._dirty) { this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.el.width, this.el.height); this._dirty = false; }
  },
  /** Draw into the room above the board, in board units: (0, 0) is the board's top left corner, so y is negative up here. */
  draw(fn) {
    if (!this.c || this.units <= 0) return;
    const c = this.c, s = this._s;
    c.save(); c.setTransform(s, 0, 0, s, this._sx * s, (this.units + this._sy) * s);
    try { fn(c); } finally { c.restore(); this._dirty = true; }
  },
};
