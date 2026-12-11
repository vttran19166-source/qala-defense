/* Interactive main menu: a fort courtyard with buildings. Tap a building and your defender walks over and
   hops in, then that screen opens. The Armory and Team buildings ARE the menu's own buttons (same ids, same
   handlers), moved into the scene, so everything that opens those screens keeps working.
   Art: public/assets/ui/hub-*.webp. Looks: the "hub" block in src/ui/skin.css. */
import { MANIFEST } from '../assets/AssetManifest';

const $ = id => document.getElementById(id);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const UI = MANIFEST.basePath + 'ui/';
let busy = false;

// walk to the building's door, hop in, then run `done`
function walkTo(btn, done) {
  const me = $('hubMe'), hub = $('hub');
  if (!me || !hub || still() || !hub.offsetWidth) return done();
  const hb = hub.getBoundingClientRect(), bb = btn.getBoundingClientRect();
  const tx = (bb.left + bb.width / 2 - hb.left) / hb.width * 100, ty = (bb.bottom - hb.top) / hb.height * 100 + 3;
  const cx = parseFloat(me.style.left) || 50, cy = parseFloat(me.style.top) || 90;
  const ms = Math.max(240, Math.min(560, Math.hypot(tx - cx, (ty - cy) * 0.75) * 9));
  me.classList.toggle('flip', tx < cx - 1);
  me.style.setProperty('--s', (0.62 + ty * 0.0042).toFixed(3));   // a little smaller further back
  me.style.transitionDuration = ms + 'ms'; me.classList.add('walk');
  me.style.left = tx + '%'; me.style.top = ty + '%';
  setTimeout(() => {
    me.classList.remove('walk'); me.classList.add('hop'); btn.classList.add('hit');
    setTimeout(() => { me.classList.remove('hop'); btn.classList.remove('hit'); done(); }, 280);
  }, ms);
}
function go(btn, after) {
  if (busy) return;
  busy = true; walkTo(btn, () => { busy = false; try { after(); } catch (e) { console.error('[hub] could not open', e); } });
}

function build() {
  const menu = $('menu'), card = menu && menu.querySelector('.card'), arm = $('openArm'), team = $('openTeam'), title = card && card.querySelector('h1');
  if (!card || !arm || !team || !title || $('hub')) return;
  const hub = document.createElement('div'); hub.id = 'hub';
  hub.innerHTML = `<img class="hub-bg" src="${UI}hub-bg.webp" alt="" draggable="false">
    <button class="hub-b hub-gate" id="hubGate" aria-label="Battle: choose a level"><img src="${UI}hub-gate.webp" alt="" draggable="false"><span class="hub-l">Battle</span></button>
    <span class="hub-me" id="hubMe" style="left:50%;top:90%"><img src="${MANIFEST.basePath}units/xbow/xbow.webp" alt="" draggable="false"></span>`;
  title.after(hub);
  // the two existing buttons become buildings: picture on top, their own label (and the star count) on a plaque
  const adopt = (btn, cls, img, label) => {
    const l = document.createElement('span'); l.className = 'hub-l';
    while (btn.firstChild) l.appendChild(btn.firstChild);
    if (l.firstChild && l.firstChild.nodeType === 3) l.firstChild.textContent = label;
    const im = new Image(); im.src = UI + img; im.alt = ''; im.draggable = false;
    btn.append(im, l); btn.classList.add('hub-b', cls); hub.insertBefore(btn, $('hubMe'));
    const open = btn.onclick; btn.onclick = e => go(btn, () => open && open.call(btn, e));
  };
  adopt(arm, 'hub-arm', 'hub-armory.webp', 'Armory ');
  adopt(team, 'hub-team', 'hub-team.webp', 'Team play');
  $('hubGate').onclick = () => go($('hubGate'), () => {
    const l = $('lvls'); if (!l) return;
    l.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });
    l.classList.remove('hub-pulse'); void l.offsetWidth; l.classList.add('hub-pulse');
  });
  document.body.classList.add('has-hub');
}

// The level cards show the boss that waits at the end of each level (pictures: public/assets/enemies).
// The paths are handed to the stylesheet as variables, so the cards themselves stay as the game builds them.
function portraits() {
  const root = document.documentElement.style;
  // a full address: a relative one would be read from the stylesheet's folder, not the page's
  for (let k = 0; k < 5; k++) root.setProperty('--boss' + k, 'url("' + new URL(MANIFEST.basePath + 'enemies/boss' + k + '.webp', document.baseURI).href + '")');
}
// A long explanation folds away behind a one-line header, so the buttons below it are on the first screen.
function fold(p, title) {
  if (!p || p.closest('details')) return;
  const d = document.createElement('details'), s = document.createElement('summary');
  d.className = 'k-fold'; s.textContent = title;
  p.before(d); d.append(s, p);
}
try { build(); } catch (e) { console.error('[hub] menu scene failed, the plain menu stays', e); }
try { portraits(); fold(document.querySelector('#team .card > p'), 'How team play works'); } catch (e) { console.error('[hub] menu extras failed', e); }

// The Armory's detail sheet. A Mythic with a Limit Break form has a long part about that form; it folds behind its title,
// so the level-up and buy buttons are on the first screen. The unlock button stays outside the fold.
function foldLimitBreak() {
  const box = document.querySelector('#udB .lbrow > div'); if (!box || box.querySelector('details')) return;
  const title = box.querySelector('.lbt'); if (!title) return;
  const d = document.createElement('details'), s = document.createElement('summary');
  d.className = 'k-fold lbfold'; s.textContent = title.textContent;
  for (let n = title.nextSibling; n;) { const next = n.nextSibling; if (!(n.classList && (n.classList.contains('lbu') || n.classList.contains('lbok')))) d.appendChild(n); n = next; }
  d.insertBefore(s, d.firstChild); title.replaceWith(d);
}
{
  const sheet = document.getElementById('udB');
  if (sheet && typeof MutationObserver !== 'undefined') new MutationObserver(() => { try { foldLimitBreak(); } catch (e) { console.error('[hub] could not fold the Limit Break part', e); } }).observe(sheet, { childList: true });
}


