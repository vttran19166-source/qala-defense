import { test } from '@playwright/test';
test('weapon split', async ({ page }) => {
  page.on('pageerror', e => console.log('ERR', e.message));
  await page.setViewportSize({ width: 1000, height: 300 });
  await page.goto('/'); await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const q = (window as any).__qala;
    const pic = (weapon: boolean) => { const cv = document.createElement('canvas'); cv.width = 768; cv.height = 768; const c = cv.getContext('2d')!; c.fillStyle = '#fff'; c.fillRect(0, 0, 768, 768); c.lineWidth = 10; c.strokeStyle = '#222';
      c.fillStyle = '#c87a5a'; c.beginPath(); c.ellipse(330, 480, 120, 160, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#222'; c.beginPath(); c.arc(330, 290, 70, Math.PI, 0); c.fill();
      if (weapon) { c.save(); c.translate(500, 470); c.rotate(0.35); c.fillStyle = '#8a6a3b'; c.fillRect(-12, -260, 24, 300); c.strokeRect(-12, -260, 24, 300); c.fillStyle = '#9aa0a8'; c.fillRect(-85, -340, 170, 95); c.strokeRect(-85, -340, 170, 95); c.restore(); }
      c.fillStyle = '#e0a080'; c.beginPath(); c.arc(495, 440, 34, 0, 7); c.fill(); c.stroke();
      return cv; };
    const sp = q.aiart.splitWeapon(pic(true), pic(false));
    if (!sp) return 'split failed';
    q.aiart.PICS.set('breaker', { idle: sp.body, atk: sp.body, ...sp });
    q.aiart.PICS.set('chef', { idle: sp.body, atk: sp.body, ...sp });
    const cv = document.createElement('canvas'); cv.width = 2000; cv.height = 600; Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: '1000px', height: '300px', zIndex: '99999' }); document.body.appendChild(cv);
    const c = cv.getContext('2d')!; c.setTransform(2, 0, 0, 2, 0, 0); c.fillStyle = '#cfe3a8'; c.fillRect(0, 0, 1000, 300);
    const as = [0, 0.92, 0.7, 0.6, 0.4, 0.1];
    ['breaker', 'chef'].forEach((id, r) => as.forEach((a, k) => q.drawUnit(c, q.UNITS[q.UIDX(id)], 80 + k * 160, 120 + r * 140, 1.5, { t: 1, a, ang: 0 })));
    return JSON.stringify({ grip: sp.grip.map(Math.round), head: sp.head.map(Math.round), w: sp.body.width, h: sp.body.height });
  });
  console.log('info', info);
  await page.screenshot({ path: '/tmp/shots/weapon_test.png' });
});
