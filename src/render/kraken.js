/* The Ink Kraken grows his tentacles one by one (Abyssal Evolution, cell.tn). Until he has all 8 he is put together from
   ink3_lb_parts.webp (tools/art/kraken-parts.py): his body, the tentacles in the order they grow, and the ink he stands in.
   With all 8 he is his own picture again, with its full motion strip. */
export const KRAKEN = 'ink3_lb', FULL = 8;
const GROW = 0.7;   // seconds a new tentacle takes to grow
// where each tentacle is joined to him (picture pixels), and which way it swings
const JOIN = [[230, 338, 1], [282, 338, -1], [142, 256, 1], [370, 256, -1], [180, 166, 1], [332, 166, -1], [208, 322, 1], [304, 322, -1]];
const BEHIND = [4, 5, 6, 7], FRONT = [2, 3, 0, 1];
//             idle ------- wind-up --- strike -- recover
const SWING = [-1, -0.35, 0.35, 1, -1.6, -1.6, 0.6, 2.4, 2.4, 1, 1], LUNGE = [0, 0, 0, 0, -8, -8, 6, 15, 15, 5, 5];
const POSE = [0, 1, 2, 3, 5, 5, 5, 7, 7, 9, 9];   // fewer drawings than the full strip: he changes shape often

/** What to draw for this cell now, or null for the whole picture. {n: tentacles, g: how far the newest has grown, 0..1}. t: seconds */
export function krakenLook(c, id, t) {
  if (id !== 'ink3_x') return null;
  const n = Math.min(FULL, c.tn || 0);
  if (c._kn == null) c._kn = n;                                       // just put down: as he is
  if (n !== c._kn) { c._kf = Math.min(c._kn, n); c._kn = n; c._kt = t; }
  const age = c._kt == null ? 9 : t - c._kt, g = age < 0 || age >= GROW ? 1 : (1 + Math.floor(age / GROW * 3)) / 4;
  return n >= FULL && g >= 1 ? null : { n, g, from: g < 1 ? c._kf || 0 : n };
}
export const krakenPose = p => POSE[p] ?? 0;
/** draws him in a frame of w x h with its top left corner at (x, y) */
export function drawKraken(c, im, look, pose, x, y, w, h) {
  const S = (im.naturalHeight || im.height), part = i => c.drawImage(im, i * S, 0, S, S, 0, 0, 512, 512);
  const { n, g, from } = look, sit = n === 0 ? 1 : from === 0 ? 1 - g : 0, sw = SWING[pose] || 0;   // without tentacles he sits in the ink
  c.save(); c.translate(x, y); c.scale(w / 512, h / 512);
  const tent = i => {
    if (i >= n) return; const [jx, jy, s] = JOIN[i], q = i >= from ? g : 1;
    c.save(); c.translate(jx, jy); c.rotate(s * (sw * 0.055 * (i % 4 < 2 ? 1 : -1) + (1 - q) * 0.7)); c.scale(q, q); c.translate(-jx, -jy); part(i + 1); c.restore();
  };
  if (sit > 0) { c.globalAlpha *= Math.min(1, sit * 1.6); part(9); c.globalAlpha = 1; }
  c.translate(LUNGE[pose] || 0, sit * 56);
  BEHIND.forEach(tent); part(0); FRONT.forEach(tent);
  if (sit >= 1) { c.translate(-(LUNGE[pose] || 0), -56); part(10); }
  c.restore();
}
