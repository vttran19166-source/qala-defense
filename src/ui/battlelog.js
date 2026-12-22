/* Battle log screen: the last 100 battles, each with its defenders' damage, how full the road got per wave, and a Copy button.
   Records are kept on this device (per account) and, when signed in, on the account, so they follow the player to any device.
   A battle that ended without signal is sent the next time. The record itself: ../core/battlelog.ts. */
import { $, toast } from './dom.js';
import { ACCT } from '../net/account';
import { ZONECOL, esc } from '../net/team.js';
import { LOG_MAX, clock, makeRecord, mergeLogs, ranking, recordText, resultText, short } from '../core/battlelog';
import { Sprites } from '../render/sprites.js';
import { menu, portraitURL, show } from './app.js';

const KEY = 'qala.blog.v1';
const lkey = () => ACCT.signedIn() ? KEY + '@' + ACCT.name().toLowerCase() : KEY;
function read(k = lkey()) { try { const a = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { console.warn('[battle log] could not read', e); return []; } }
function write(list, k = lkey()) { try { localStorage.setItem(k, JSON.stringify(list.slice(0, LOG_MAX))); } catch (e) { console.warn('[battle log] could not keep the log on this device', e); } }

/** a battle ended: keep its record (call before the end screen changes anything) */
export function logBattle(G) {
  if (!G || G._logged || !(G.wave > 0)) return; G._logged = true;
  try { write(mergeLogs([makeRecord(G, Date.now())], read())); void sync(); } catch (e) { console.error('[battle log] the battle was not logged', e); }
}
let busy = false;
/** send what the account does not have yet; get: also fetch the account's log (other devices) */
async function sync(get = false) {
  if (busy || !ACCT.signedIn() || !await ACCT.available()) return false;
  busy = true; const k = lkey();
  try {
    for (;;) {
      const todo = read(k).filter(r => !r.s).slice(0, 10); if (!todo.length) break;
      const { status, data } = await ACCT.call('POST', 'log-add', { name: ACCT.name(), r: todo.map(({ s, ...r }) => r) });
      if (!data || !data.ok) { if (status >= 500 || status === 401 || status === 429 || status === 404) return false; }   // 400: a record the server refuses stays on this phone
      const ids = new Set(todo.map(r => r.id)); write(read(k).map(r => ids.has(r.id) ? { ...r, s: 1 } : r), k);
    }
    if (get) { const { data } = await ACCT.call('GET', 'logs'); if (data && data.ok && Array.isArray(data.logs)) write(mergeLogs(read(k), data.logs.map(r => ({ ...r, s: 1 }))), k); }
    return true;
  } catch (e) { console.warn('[battle log] could not reach the server; the log stays on this phone for now', e); return false; }
  finally { busy = false; }
}
if (typeof window !== 'undefined') window.addEventListener('online', () => { void sync(); });

const MODE = { solo: 'Solo', team: 'Team', raid: 'Monthly Raid', redsands: 'Red Sands' };
let open = '', filter = 'all';
const cls = r => r.mode === 'raid' || r.mode === 'redsands' ? 'mid' : r.won ? 'win' : 'loss';
function roadChart(r) {
  if (!r.road.length) return '';
  const w = 300, h = 54, n = r.road.length, bw = w / n, sg = new Set(r.siege);
  return `<h4>How full the road got, wave by wave</h4><svg class="blr" viewBox="0 0 ${w} ${h + 14}" role="img" aria-label="Fullest road per wave, highest ${Math.max(...r.road)} percent">
    <line x1="0" x2="${w}" y1="0.5" y2="0.5" class="lim"/>${r.road.map((v, k) => { const bh = Math.max(1, Math.min(100, v) / 100 * h); return `<rect x="${(k * bw).toFixed(2)}" y="${(h - bh).toFixed(1)}" width="${Math.max(0.8, bw - 0.8).toFixed(2)}" height="${bh.toFixed(1)}" class="${sg.has(k + 1) ? 'sg' : ''}"><title>Wave ${k + 1}: ${v}%</title></rect>`; }).join('')}
    <text x="0" y="${h + 11}">Wave 1</text><text x="${w}" y="${h + 11}" text-anchor="end">Wave ${n}</text></svg><p class="blk"><i></i>Normal waves<i class="sg"></i>Siege waves<span>Top line: road full</span></p>`;
}
function details(r) {
  const order = r.dmg.map((_, p) => p).sort((a, b) => (b === r.me) - (a === r.me) || a - b);
  return `<div class="bld">${r.why ? `<p class="why">${esc(r.why)}</p>` : ''}${order.map(p => {
    const list = ranking(r, p), top = list.length ? list[0].dmg : 1, up = r.up[p] || [0, 0, 0];
    return `<h4>${r.players.length ? `<i class="pc" style="background:${ZONECOL[p] || '#fff'}"></i>${esc(r.players[p])}${p === r.me ? ' (you)' : ''}` : 'Your defenders'}<small>Training ${up[0]} · Gem training ${up[1]}${r.leaks.length ? ' · ' + (r.leaks[p] || 0) + ' got past' : ''}</small></h4>
      <ol>${list.slice(0, 12).map(x => `<li><img src="${portraitURL(x.id)}" alt="" loading="lazy"><div><b>${esc(x.name)}</b><span class="bar"><i style="width:${Math.max(1, x.dmg / top * 100).toFixed(1)}%"></i></span></div><span class="n"><b>${short(x.dmg)}</b><small>${Math.round(x.share * 100)}% · ${x.kills} defeated</small></span></li>`).join('') || '<li class="none">No damage dealt</li>'}</ol>`;
  }).join('')}${r.est ? '<p class="why">Counted on this phone: the host left before the final numbers arrived.</p>' : ''}${roadChart(r)}<button class="cp1" data-copy="${r.id}">Copy this battle</button></div>`;
}
function render() {
  const all = read(), list = all.filter(r => filter === 'all' || r.mode === filter);
  $('blCopy').disabled = !list.length; $('blCopy').textContent = list.length ? `Copy data (${list.length} battle${list.length > 1 ? 's' : ''})` : 'Copy data';
  const real = list.filter(r => r.mode === 'solo' || r.mode === 'team'), won = real.filter(r => r.won).length;
  $('blSum').textContent = !all.length ? 'Your finished battles appear here.' : real.length ? `${won} of ${real.length} won` + (ACCT.signedIn() ? '' : '. Sign in to keep them on your account.') : '';
  for (const b of $('blTabs').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.m === filter));
  $('blList').innerHTML = list.map(r => `<li class="${cls(r)}"><button class="blh" data-id="${r.id}" aria-expanded="${open === r.id}"><span class="w"><b>${esc(r.name)}</b><small>${MODE[r.mode]}${r.players.length ? ' · ' + r.players.length + ' players' : ''} · ${new Date(r.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(r.t)}</small></span><span class="res">${resultText(r)}</span></button>${open === r.id ? details(r) : ''}</li>`).join('');
}
async function copy(recs) {
  const text = `Qal'a Defense battle log, ${recs.length} battle${recs.length > 1 ? 's' : ''}\n` + recs.map(recordText).join('\n\n');
  try { await navigator.clipboard.writeText(text); }
  catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (er) { console.warn(er); } t.remove(); if (!ok) return toast('Copying is blocked in this browser'); }
  toast('Copied: paste it in the chat');
}
Sprites.onReady(() => { if ($('blog').classList.contains('on')) render(); });   // pictures that finished loading
let back = 'menu';
export function openBattleLog(from = 'menu', id = '') { back = from; open = id; filter = 'all'; render(); show('blog'); $('blog').scrollTop = 0; void sync(true).then(ok => { if (ok && $('blog').classList.contains('on')) render(); }); }
$('openLog').onclick = () => openBattleLog('maps');
$('eLog').onclick = () => openBattleLog('end', (read()[0] || {}).id || '');
$('blX').onclick = () => back === 'menu' ? menu() : show(back);
$('blCopy').onclick = () => copy(read().filter(r => filter === 'all' || r.mode === filter));
$('blTabs').onclick = e => { const b = e.target.closest('button[data-m]'); if (b) { filter = b.dataset.m; open = ''; render(); } };
$('blList').onclick = e => {
  const c = e.target.closest('[data-copy]'); if (c) return void copy(read().filter(r => r.id === c.dataset.copy));
  const b = e.target.closest('.blh'); if (b) { open = open === b.dataset.id ? '' : b.dataset.id; render(); const n = $('blList').querySelector(`[data-id="${b.dataset.id}"]`); if (n) n.focus({ preventScroll: true }); }
};
