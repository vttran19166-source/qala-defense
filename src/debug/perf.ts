/* Performance overlay. Turn on with ?perf in the address, or localStorage 'qala.perf' = '1'.
   Shows frames per second, average and worst frame time over the last second, memory (Chrome) and
   the error count. It measures with its own animation frame, so it never changes the game loop. */
import { errors } from './errors';

/** HD renderer numbers: raider views (active / dying / pooled) and atlas pages */
function hdLine() {
  const HD = (window as any).__qala?.HD;
  if (!HD?.on || !HD.stats) return '';
  const s = HD.stats();
  return `\nviews ${s.enemyActive}/${s.dying}/${s.enemyIdle} pool  atlas ${s.atlasPages}p ${s.atlasTextures}t`;
}

const on = /[?&]perf\b/.test(location.search) || (() => { try { return localStorage.getItem('qala.perf') === '1'; } catch { return false; } })();
if (on) {
  const box = document.createElement('div');
  box.id = 'perfBox';
  box.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:9999;font:11px/1.3 ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.65);padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre';
  document.body.appendChild(box);
  let last = performance.now(), frames = 0, sum = 0, worst = 0, windowStart = last;
  const tick = (now: number) => {
    const dt = now - last; last = now; frames++; sum += dt; if (dt > worst) worst = dt;
    if (now - windowStart >= 1000) {
      const mem = (performance as any).memory;
      box.textContent = `${frames} fps  avg ${(sum / frames).toFixed(1)}ms  worst ${worst.toFixed(0)}ms` +
        (mem ? `\nheap ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : '') + (errors.length ? `\nerrors ${errors.length}` : '') + hdLine();
      box.style.color = frames < 50 ? '#ffb4a8' : '#fff';
      frames = 0; sum = 0; worst = 0; windowStart = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
export {};
