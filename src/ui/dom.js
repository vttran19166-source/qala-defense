/* Page helpers with no dependencies, so every module can use them while the page is starting up. */
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
/** Rounded-rectangle path on the main canvas. */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
/** Small seeded random generator (same sequence for the same seed). */
function srand(seed) { let v = seed >>> 0; return () => { v = (v * 1664525 + 1013904223) >>> 0; return v / 4294967296; }; }
/** Short message at the bottom of the screen. */
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 1600); }

export { $, cv, ctx, rr, srand, toast };
