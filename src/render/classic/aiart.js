// AI-made character pictures (Art Lab samples) drawn in place of the code drawings, with life added in code:
// idle breathing and personality touches, and an attack in three beats: wind-up (rest picture leans back and rises),
// the hit (attack-pose picture, squash, ground slam / swing trail / star burst), then the recovery.
// The pictures come from /api/art/sample/<id>/(1|atk). Their white background is removed here in the browser.
import { Shared } from '../../state/shared';

// which characters use AI pictures, and how they attack
const AI = {
  // weapon: the weapon is cut out of the main picture and swings around the hands. win/hit: angle of the weapon's head
  // (from the hands) at the top of the wind-up and at the end of the hit, in radians (0 = forward, -pi/2 = straight up)
  breaker: { src: 'mtnbreaker', set: '', kind: 'slam', h: 46, weapon: { win: -2.3, hit: 0.75, grip: [0.5, 0.56] } },   // grip: between his two hands (fraction of the picture)
  chef: { src: 'chef', set: 's', kind: 'swing', h: 44, weapon: { win: -2.5, hit: 0.15 } },
  astro: { src: 'astro', set: 's', kind: 'cast', h: 44 },
  colossus: { src: 'colossus', set: '', kind: 'slam', h: 48, heavy: 1 },
};
const PICS = new Map();   // unit id -> { idle, atk } canvases (background removed, cropped, feet at the bottom)

/** remove the flat white background (flood fill from the edges), soften the edge, crop to the character */
function cutOut(img, max = 360) {
  const k = Math.min(1, max / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h), st = [];
  const bgish = i => { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2]; return r > 178 && g > 178 && b > 178 && Math.max(r, g, b) - Math.min(r, g, b) < 22; };
  for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
  while (st.length) {
    const i = st.pop(); if (seen[i] || !bgish(i)) continue; seen[i] = 1; p[i * 4 + 3] = 0;
    const x = i % w; if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (h - 1)) st.push(i + w);
  }
  // soft edge: light pixels next to the removed background become partly see-through
  for (let i = 0; i < w * h; i++) {
    if (seen[i]) continue; const x = i % w;
    const nb = (x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || (i >= w && seen[i - w]) || (i < w * (h - 1) && seen[i + w]);
    if (!nb) continue; const l = (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3; if (l > 170) p[i * 4 + 3] = Math.max(0, Math.min(255, (255 - l) * 3));
  }
  c.putImageData(d, 0, 0);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
/** the main picture and the same picture without the weapon -> body, weapon (cut from the main picture), grip, head */
function splitWeapon(orig, nowp, max = 360, gripF = null) {
  const k = Math.min(1, max / Math.max(orig.width, orig.height)), w = Math.round(orig.width * k), h = Math.round(orig.height * k);
  const px = img => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, w, h); return c.getImageData(0, 0, w, h); };
  const O = px(orig), N = px(nowp), o = O.data, n = N.data, W = w * h;
  const fg = d => { const bg = new Uint8Array(W), st = [], p = d.data;
    const bgish = i => p[i * 4] > 178 && p[i * 4 + 1] > 178 && p[i * 4 + 2] > 178 && Math.max(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) - Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) < 22;
    for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
    while (st.length) { const i = st.pop(); if (bg[i] || !bgish(i)) continue; bg[i] = 1; const x = i % w; if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < W - w) st.push(i + w); }
    return bg.map(v => 1 - v); };
  const fO = fg(O), fN = fg(N);
  let wp = new Uint8Array(W);
  for (let i = 0; i < W; i++) if (fO[i] && (!fN[i] || Math.abs(o[i * 4] - n[i * 4]) + Math.abs(o[i * 4 + 1] - n[i * 4 + 1]) + Math.abs(o[i * 4 + 2] - n[i * 4 + 2]) > 110)) wp[i] = 1;
  const nb = (m, i, f) => { const x = i % w; return f(x > 0 ? m[i - 1] : 0, x < w - 1 ? m[i + 1] : 0, i >= w ? m[i - w] : 0, i < W - w ? m[i + w] : 0); };
  wp = wp.map((v, i) => v && nb(wp, i, (a, b, c2, d) => a && b && c2 && d) ? 1 : 0);   // erode: drop thin noise
  for (let r = 0; r < 2; r++) wp = wp.map((v, i) => v || (fO[i] && nb(wp, i, (a, b, c2, d) => a || b || c2 || d)) ? 1 : 0);   // grow back
  // keep the biggest piece
  const lab = new Int32Array(W); let best = 0, bestN = 0, cur = 0;
  for (let i = 0; i < W; i++) { if (!wp[i] || lab[i]) continue; cur++; let cnt = 0; const st = [i]; lab[i] = cur;
    while (st.length) { const j = st.pop(); cnt++; const x = j % w; for (const q of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (q >= 0 && q < W && wp[q] && !lab[q]) { lab[q] = cur; st.push(q); } }
    if (cnt > bestN) { bestN = cnt; best = cur; } }
  let fgN2 = 0; for (let i = 0; i < W; i++) fgN2 += fO[i];
  if (!best || bestN < fgN2 * 0.015 || bestN > fgN2 * 0.5) return null;
  for (let i = 0; i < W; i++) wp[i] = lab[i] === best ? 1 : 0;
  // head: the weapon's point farthest from the body's middle; tail: the weapon's point farthest from the head (the
  // handle end); the hands hold it a little in from the tail, so it turns around that point
  let cx = 0, cy = 0, cn = 0; for (let i = 0; i < W; i++) if (fN[i] && !wp[i]) { const x = i % w; cx += x; cy += (i - x) / w; cn++; }
  if (!cn) return null; cx /= cn; cy /= cn;
  const far = (ax, ay) => { let bx = ax, by = ay, bd = -1; for (let i = 0; i < W; i++) if (wp[i]) { const x = i % w, y = (i - x) / w, d = (x - ax) ** 2 + (y - ay) ** 2; if (d > bd) { bd = d; bx = x; by = y; } } return [bx, by, bd]; };
  const [hx, hy] = far(cx, cy), [tx, ty, td] = far(hx, hy);
  if (td < 400) return null;
  // keep only what lies along the weapon: near the line from handle end to head, or around the head itself
  // (drops bits of arms and clothes that came out slightly different in the picture without the weapon)
  { const L = Math.sqrt(td), ux = (hx - tx) / L, uy = (hy - ty) / L;
    for (let i = 0; i < W; i++) if (wp[i]) { const x = i % w, y = (i - x) / w, along = (x - tx) * ux + (y - ty) * uy, off = Math.abs(-(x - tx) * uy + (y - ty) * ux);
      if (!(off < L * 0.075 || Math.hypot(x - hx, y - hy) < L * 0.3)) wp[i] = 0; } }
  // the hands: given for the character (checked by eye), else a little in from the handle end
  const gx = gripF ? gripF[0] * w : tx + (hx - tx) * 0.12, gy = gripF ? gripF[1] * h : ty + (hy - ty) * 0.12;
  // crop box: body (picture without the weapon) plus the weapon
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < W; i++) if (fN[i] || wp[i]) { const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const layer = (src, mask) => { const cv = document.createElement('canvas'); cv.width = bw; cv.height = bh; const c = cv.getContext('2d'); const id = c.createImageData(bw, bh), q = id.data;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = (y + y0) * w + x + x0, j = (y * bw + x) * 4; if (!mask(i)) continue; q[j] = src[i * 4]; q[j + 1] = src[i * 4 + 1]; q[j + 2] = src[i * 4 + 2]; q[j + 3] = 255; }
    c.putImageData(id, 0, 0); return cv; };
  const body = layer(n, i => fN[i]), weapon = layer(o, i => wp[i]);
  return { body, weapon, grip: [gx - x0, gy - y0], head: [hx - x0, hy - y0] };
}
async function loadBitmap(url) {
  const r = await fetch(url); if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) return null;
  return createImageBitmap(await r.blob());
}
async function loadPic(url) {
  const r = await fetch(url); if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) return null;
  const bmp = await createImageBitmap(await r.blob()); return cutOut(bmp);
}
/** load the pictures that exist (never asks the server to make new ones), then let the HD view rebake its frames */
async function loadAiArt() {
  try {
    if (Shared.aiArtOff) return;
    const st = await (await fetch('/api/art/status')).json(), made = new Set(((st.samples || {}).made || []).map(k => k.replace('sample:', '')));
    await Promise.all(Object.entries(AI).map(async ([id, A]) => {
      // set 's': the simple redraw (s1, satk, snoweap); set '': the main picture (1, atk, noweap), chosen per character
      const sp0 = A.set === 's' && made.has(A.src + '/s1') ? 's' : '', K = { idle: sp0 ? 's1' : '1', atk: sp0 + 'atk', noweap: sp0 + 'noweap', wup: sp0 + 'wup', swg: sp0 + 'swg' };
      if (!made.has(A.src + '/' + K.idle)) return;
      const url = key => '/api/art/sample/' + A.src + '/' + key;
      if (A.weapon && made.has(A.src + '/' + K.noweap)) {   // the weapon swings: cut it out of the main picture
        const [o, nw] = await Promise.all([loadBitmap(url(K.idle)), loadBitmap(url(K.noweap))]);
        const sp = o && nw ? splitWeapon(o, nw, 360, A.weapon.grip) : null;
        if (sp) { PICS.set(id, { idle: sp.body, atk: sp.body, ...sp }); return; }
        console.warn('[art] could not cut the weapon out for ' + id + '; using the attack pose instead');
      }
      const idle = await loadPic(url(K.idle)); if (!idle) return;
      const atk = made.has(A.src + '/' + K.atk) ? await loadPic(url(K.atk)) : null;
      const wup = made.has(A.src + '/' + K.wup) ? await loadPic(url(K.wup)) : null;   // arms / leg / wings raised before the hit
      const swg = made.has(A.src + '/' + K.swg) ? await loadPic(url(K.swg)) : null;   // the middle of the motion
      PICS.set(id, { idle, atk: atk || idle, wup, swg }); return;
    }));
    if (PICS.size) window.dispatchEvent(new Event('qala:art'));
  } catch (e) { console.error('[art] AI pictures could not load', e); }
}
const hasAi = id => PICS.has(id) && !Shared.aiArtOff;

const ease = q => q * q * (3 - 2 * q);
/** draw an AI-picture character: feet at (x, y). st: { a: attack 1 (start) -> 0, t, ang } like the drawn ones */
function drawAi(c, u, x, y, s, st) {
  const A = AI[u.id], P = PICS.get(u.id), t = st.t || 0, a = st.a || 0, p = a > 0 ? 1 - a : -1;
  const flip = Math.cos(st.ang || 0) < -0.3 ? -1 : 1;
  let img = P.idle, rot = 0, dx = 0, dy = 0, sx = 1, sy = 1, fx = null;
  // Attacks are 4 frames: 1 neutral stand, 2 charging (wind-up), 3 swing / shot, 4 hit. The body never tilts: the pose
  // pictures (or the weapon) carry the motion; the body only breathes and gives a small squash on the hit.
  const F = p < 0 ? 1 : p < 0.25 ? 2 : p < 0.4 ? 3 : 4;
  if (F === 1) {   // neutral stand: breathing, a small bob and personality
    const b = Math.sin(t * 2.4); sy = 1 + 0.025 * b; sx = 1 - 0.012 * b; dy = -0.8 * (b + 1);
    if (u.id === 'breaker' && (t % 3.2) > 2.6) { const q = Math.sin(((t % 3.2) - 2.6) / 0.6 * Math.PI); sx += 0.05 * q; sy -= 0.02 * q; }   // flex
  } else if (F === 2) { if (P.wup) img = P.wup; sy = 1.02; sx = 0.99; }        // charging
  else if (F === 3) { img = P.swg || P.atk; }                                    // swing / shot
  else { const q = (p - 0.4) / 0.6, k = 1 - ease(Math.min(1, q * 2.5)); img = P.atk; sx = 1 + 0.05 * k; sy = 1 - 0.04 * k; fx = q; }   // hit
  // one scale for every pose, taken from the rest picture (about 3/4 of a tile), so raised arms don't shrink the body
  const H0 = A.h * s, k = Math.min(H0 / P.idle.height, 56 * s / P.idle.width), H = img.height * k, W = img.width * k;
  // weapon swing: angle of the weapon from its picture angle, through the wind-up and the hit
  let wr = 0, headW = null;
  if (P.weapon) {
    const a0 = Math.atan2(P.head[1] - P.grip[1], P.head[0] - P.grip[0]), nrm = v => Math.atan2(Math.sin(v), Math.cos(v));
    const dW = nrm(A.weapon.win - a0);                                                   // wind-up: the short way to up-and-behind
    let arc = A.weapon.hit - A.weapon.win; while (arc <= 0) arc += Math.PI * 2;          // the hit: forwards over the top, never backwards
    const dH = dW + arc;
    wr = F === 1 ? 0.06 * Math.sin(t * 2.4 + 1) : F === 2 ? dW : F === 3 ? dW + (dH - dW) * 0.68 : dH;   // weapon: up and back, over the top, down
    if (fx != null) { const r = Math.hypot(P.head[0] - P.grip[0], P.head[1] - P.grip[1]) * k, an = a0 + wr; headW = [(-W / 2 + P.grip[0] * k + Math.cos(an) * r) * flip + dx * s * flip, -H + P.grip[1] * k + Math.sin(an) * r];
      if (A.kind === 'swing') fx = { q: fx, gx: (-W / 2 + P.grip[0] * k) * flip, gy: -H + P.grip[1] * k, r, a1: a0 + dW, a2: a0 + wr, flip }; }
  }
  c.save(); c.translate(x, y);
  if (fx != null) attackFx(c, A, fx, s, flip, headW);
  c.save(); c.scale(flip, 1); c.translate(dx * s, dy * s); c.rotate(rot); c.scale(sx, sy);
  c.drawImage(img, -W / 2, -H, W, H);
  if (P.weapon) {   // the weapon in front, turning around the hands (at rest it sits exactly as in the main picture)
    c.save(); c.translate(-W / 2 + P.grip[0] * k, -H + P.grip[1] * k); c.rotate(wr); c.drawImage(P.weapon, -P.grip[0] * k, -P.grip[1] * k, W, H); c.restore();
  }
  c.restore();
  if (p < 0) idleExtras(c, u.id, t, s, H, flip);
  c.restore();
}
function attackFx(c, A, q0, s, flip, head) {
  const sw = typeof q0 === 'object' ? q0 : null, q = sw ? sw.q : q0, e = 1 - q * q;
  if (A.kind === 'slam') {   // shockwave ring, dust and cracks where the blow lands
    const cx = head ? head[0] : 14 * s * flip, r = (14 + 30 * q) * s * (A.heavy ? 1.3 : 1);   // where the weapon head lands
    c.strokeStyle = 'rgba(255,240,200,' + 0.85 * e + ')'; c.lineWidth = 4 * s * e + 0.5; c.beginPath(); c.ellipse(cx, 0, r, r * 0.32, 0, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,230,160,' + 0.5 * e + ')'; c.beginPath(); c.ellipse(cx, -2 * s, r * 0.55, r * 0.2, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(170,140,100,' + 0.85 * e + ')';
    for (let i = 0; i < 7; i++) { const an = Math.PI + (i / 6) * Math.PI, rr = r * 0.8; c.beginPath(); c.arc(cx + Math.cos(an) * rr, Math.sin(an) * rr * 0.45 - 3 * s * q, (3.5 + 4 * q) * s, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(120,95,60,' + e + ')'; for (let i = 0; i < 5; i++) { const an = -2.6 + i * 0.55, d = (8 + 26 * q) * s; c.fillRect(cx + Math.cos(an) * d, -4 * s + Math.sin(an) * d * 0.9 + q * q * 14 * s, 3 * s, 3 * s); }   // flying rocks
    c.strokeStyle = 'rgba(60,40,20,' + 0.8 * e + ')'; c.lineWidth = 1.4 * s;
    for (const an of [-0.4, 0.3, 1.1, 2.6]) { c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx + Math.cos(an) * 14 * s, Math.sin(an) * 4 * s); c.lineTo(cx + Math.cos(an) * 22 * s, Math.sin(an) * 7 * s); c.stroke(); }
  } else if (A.kind === 'swing') {   // a wide arc trail with soup drops
    c.strokeStyle = 'rgba(255,255,255,' + 0.9 * e + ')'; c.lineWidth = 8 * s * e + 1; c.lineCap = 'round';
    if (sw) { c.save(); c.translate(sw.gx, sw.gy); c.scale(sw.flip, 1); c.beginPath(); c.arc(0, 0, sw.r, sw.a1, sw.a2, false); c.stroke(); c.restore(); }   // along the ladle's real path
    else { c.beginPath(); c.arc(0, -26 * s, 28 * s, -1.6 * flip, (-1.6 + 2.2 * Math.min(1, q * 2)) * flip, flip < 0); c.stroke(); }
    c.fillStyle = 'rgba(240,160,60,' + e + ')'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc((20 + i * 6 + q * 14) * s * flip, (-22 + i * 5 + q * q * 18) * s, 2.2 * s, 0, 7); c.fill(); }
  } else {   // cast: a burst of little stars
    c.fillStyle = 'rgba(255,230,140,' + 0.45 * e + ')'; c.beginPath(); c.arc(16 * s * flip, -30 * s, (10 + 16 * q) * s, 0, 7); c.fill();
    for (let i = 0; i < 10; i++) { const an = i * 0.628 + q, rr = (8 + 34 * q) * s; star(c, 16 * s * flip + Math.cos(an) * rr, -30 * s + Math.sin(an) * rr, 4 * s * e + 0.8, 'rgba(255,214,90,' + e + ')'); }
  }
}
function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.closePath(); c.fill(); }
function idleExtras(c, id, t, s, H, flip) {
  if (id === 'chef') {   // tears from the onions
    for (let i = 0; i < 2; i++) { const q = ((t * 0.9 + i * 0.5) % 1); c.fillStyle = 'rgba(120,200,255,' + (1 - q) + ')'; c.beginPath(); c.ellipse((i ? 5 : -3) * s * flip, -H * 0.62 + q * 12 * s, 1.4 * s, 2 * s, 0, 0, 7); c.fill(); }
  } else if (id === 'astro') {   // sleepy zzz
    c.fillStyle = 'rgba(255,230,140,.9)'; c.font = '800 ' + Math.round(7 * s) + 'px Rubik,sans-serif';
    for (let i = 0; i < 2; i++) { const q = (t * 0.5 + i * 0.5) % 1; c.globalAlpha = 1 - q; c.fillText('z', (8 + q * 8 + i * 4) * s * flip, -H - q * 12 * s); }
    c.globalAlpha = 1;
  } else if (id === 'colossus') {   // steam from the chimneys
    for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; c.fillStyle = 'rgba(240,240,240,' + 0.6 * (1 - q) + ')'; c.beginPath(); c.arc((-6 + i * 3) * s * flip, -H + 2 * s - q * 16 * s, (2.5 + q * 4) * s, 0, 7); c.fill(); }
  }
}
export { AI, PICS, drawAi, hasAi, loadAiArt, cutOut, splitWeapon };
