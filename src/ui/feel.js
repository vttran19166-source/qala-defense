/* Small answers to a touch, so the battle controls feel alive without getting louder.
   - A pressed control gives one short bounce (.k-pop).
   - A counter in the top bar gives a tick when its number changes (.k-bump): gems always, coins at most twice a second.
   Looks are in src/ui/skin.css. Nothing here changes what a tap does. People who ask for reduced motion get none of it. */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const again = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

document.addEventListener('pointerup', e => {
  if (still() || !(e.target instanceof Element)) return;
  const b = e.target.closest('#ctl .cb, .sheet .sb, .sheet .md, .sheet .fc, .sheet .chip, #hud .rb, #brk button');
  if (b && !b.disabled) again(b, 'k-pop');
}, { passive: true });
document.addEventListener('animationend', e => { if (e.target instanceof Element && (e.animationName === 'kpop' || e.animationName === 'kbump')) e.target.classList.remove('k-pop', 'k-bump'); });

function watch(id, gap) {
  const el = document.getElementById(id); if (!el || typeof MutationObserver === 'undefined') return;
  let last = el.textContent, t = 0;
  new MutationObserver(() => {
    if (el.textContent === last) return; last = el.textContent;
    const now = Date.now(); if (still() || now - t < gap) return; t = now; again(el, 'k-bump');
  }).observe(el, { childList: true, characterData: true, subtree: true });
}
try { watch('hGem', 0); watch('hCoin', 500); } catch (e) { console.error('[feel] counters', e); }
