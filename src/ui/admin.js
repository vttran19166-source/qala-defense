/* ==ADMIN== The admin panel: only for the admin account (accounts.ts ADMIN_NAME). The button shows only when the server
   says this account is the admin, and every request that changes an account (red orbs, Limit Breaks, a friend's battles
   or password) is checked again on the server. The rest changes this device's own progress or a battle this device runs
   itself (solo, or as the host of a team battle: a guest's game only shows the host's battle, so it can't change it).
   Layout: four tabs (Battle, Progress, Team, Players); amounts are typed in and set exactly. */
import { $, toast } from './dom.js';
import { ACCT } from '../net/account';
import { NET, esc, renderPlays } from '../net/team.js';
import { NETSRV } from '../net/netroom';
import { Shared } from '../state/shared';
import { CFG, LEVELS, MYTH, TIERS, UNITS, zoneCells } from '../core/game';
import { MAX_SEATS } from '../net/team-start';
import { ACH, TREE, menu, prog, renderLevelBar, save } from './app.js';
import { renderRaid } from './raid.js';

const num = (id, label, act, btn = 'Set') => `<div class="arow"><span>${label}</span><input id="${id}" type="number" inputmode="numeric" min="0" step="1"><button data-a="${act}">${btn}</button></div>`;
/** an editor row: label and amount (the Save button below saves them all) */
const field = (id, label) => `<div class="arow"><span>${label}</span><input id="${id}" type="number" inputmode="numeric" min="0" step="1"></div>`;
const MYTH_IDS = UNITS.filter(u => u.tier === MYTH && !u.lbOf && !u.soon).map(u => u.id);
const unitName = id => { const u = UNITS.find(x => x.id === id); return u ? u.name : id; };
const el = document.createElement('div');
el.className = 'ov'; el.id = 'adm';
el.innerHTML = `<div class="card admc">
  <div class="ahead"><h2>Admin</h2><button class="xb" id="admX" aria-label="Close">✕</button></div>
  <div class="atabs" role="tablist">
    <button role="tab" data-tab="battle">Battle</button><button role="tab" data-tab="prog">Progress</button><button role="tab" data-tab="team">Team</button><button role="tab" data-tab="players">Players</button>
  </div>
  <section data-pane="battle">
    <p class="anote" id="admBattleNote"></p>
    ${num('admCoins', 'Coins', 'coins')}
    ${num('admGems', 'Gems', 'gems')}
    ${num('admWave', 'Wave', 'wave', 'Go')}
    <div class="arow wide"><select id="admUnit" aria-label="Defender"></select></div>
    <div class="agrid"><button data-a="place">Place 1</button><button data-a="fill">Fill my field</button></div>
    <div class="agrid"><button data-a="freeze" id="admFreeze">Freeze raiders</button><button data-a="clear">Clear the road</button></div>
    <div class="agrid"><button data-a="win" class="good">Win now</button><button data-a="lose" class="bad">Lose now</button></div>
  </section>
  <section data-pane="prog">
    ${num('admStars', 'Stars', 'stars')}
    ${num('admOrbs', 'Orbs', 'orbs')}
    ${num('admRed', 'Red orbs', 'red')}
    <div class="agrid"><button data-a="maps">Unlock all maps</button><button data-a="mythics">Own every Mythic</button><button data-a="levels">All defenders Lv 10</button><button data-a="perks">All fort perks max</button><button data-a="lb">All Limit Breaks</button><button data-a="refillme">Refill my battles</button><button data-a="raidme">Refill my raid battles</button></div>
  </section>
  <section data-pane="team">
    <p class="anote" id="admTeamNote"></p>
    <div class="arow"><span>Bots</span><div class="astep"><button data-a="botminus" aria-label="One bot less">−</button><b id="admBots">0</b><button data-a="botplus" aria-label="One bot more">+</button></div></div>
    <p class="anote">Each bot plays one field on your game. Not in the Monthly Raid.</p>
  </section>
  <section data-pane="players">
    <div id="admList"><div class="agrid one"><button data-a="players">Refresh list</button></div><ul id="admPlayers"></ul></div>
    <div id="admEdit" hidden>
      <div class="ahead"><h3 id="admEName"></h3><button data-a="back" class="aback">Back</button></div>
      ${field('admEStars', 'Stars')}
      ${field('admEOrbs', 'Orbs')}
      ${field('admERed', 'Red orbs')}
      ${field('admELevel', 'Level')}
      <div class="arow"><span>Maps</span><select id="admEMaps"></select></div>
      <h4>Mythics owned</h4><div class="achips" id="admEMyth"></div>
      <h4>Limit Breaks</h4><div class="achips" id="admELb"></div>
      <h4>Achievements</h4><div class="achips" id="admEAch"></div>
      <div class="agrid one"><button data-a="esave" class="good">Save changes</button></div>
      <p class="anote">Their game loads it at once if it is open, otherwise next time they start it.</p>
    </div>
  </section>
</div>`;
document.body.appendChild(el);
// in a battle the button sits on the board (bottom right), out of the way of the top bar
$('stage').appendChild($('bAdm'));
// on the start screen it sits on the courtyard picture, not over the title
{ const hub = $('hub'); if (hub) hub.appendChild($('openAdm')); }

const isAdmin = () => ACCT.signedIn() && ACCT.admin;
const G = () => Shared.G;
const inBattle = () => { const g = G(); return !!(g && !g.over && !$('menu').classList.contains('on')); };
/** a battle this device runs itself: solo, or the host of a team battle */
const ownBattle = () => { const g = G(); return !!(g && !g.over && (!g.team || NET.role === 'host')); };
const inLobbyAsHost = () => !!(NET.room && NET.role === 'host' && !(G() && G().team && !G().over));

$('admEMaps').innerHTML = LEVELS.map((L, i) => `<option value="${i + 1}">${i + 1} unlocked (up to ${esc(L.name)})</option>`).join('');
let editing = null;   // the player whose progress is open in the editor
// the defenders to place: every unit, strongest first, Limit Break forms and team-only Mythics included
const unitSel = $('admUnit');
unitSel.innerHTML = [...TIERS.keys()].reverse().map(t => `<optgroup label="${esc(TIERS[t].name)}">${UNITS.map((u, i) => u.tier === t ? `<option value="${i}">${esc(u.name)}${u.lbOf ? ' (Limit Break)' : u.soon ? ' (not out yet)' : ''}</option>` : '').join('')}</optgroup>`).join('');

let freeze = false, tab = 'prog';
setInterval(() => { const g = G(); if (freeze && g && !g.over && ownBattle()) for (const e of g.enemies) e.stunT = Math.max(e.stunT || 0, 0.3); }, 100);

function showTab(t) {
  tab = t;
  for (const b of el.querySelectorAll('[data-tab]')) { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', String(b.dataset.tab === t)); }
  for (const p of el.querySelectorAll('[data-pane]')) p.hidden = p.dataset.pane !== t;
  if (t === 'players' && !$('admPlayers').children.length) ACTS.players();
  fillValues(true);
}
/** the boxes show what you have now (not while you are typing in one) */
function fillValues(all) {
  const g = G(), set = (id, v) => { const i = $(id); if (i && (all || document.activeElement !== i)) i.value = v; };
  if (g) { set('admCoins', Math.floor(g.pl ? g.pl[g.me].coins : g.coins)); set('admGems', g.pl ? g.pl[g.me].gems : g.gems); set('admWave', Math.max(1, g.wave + 1)); }
  set('admStars', prog.stars || 0); set('admOrbs', prog.gems || 0); set('admRed', ACCT.red || 0);
}
function refresh() {
  const on = isAdmin();
  for (const id of ['openAdm', 'bAdm']) $(id).hidden = !on;
  if (!on && el.classList.contains('on')) el.classList.remove('on');
  if (!el.classList.contains('on')) return;
  const own = ownBattle(), battle = inBattle();
  $('admBattleNote').textContent = !battle ? 'Start a battle to use these.' : own ? '' : 'You are a guest: only the host can change this battle.';
  for (const b of el.querySelectorAll('[data-pane="battle"] button, [data-pane="battle"] input, [data-pane="battle"] select')) b.disabled = !(battle && own);
  $('admFreeze').textContent = freeze ? 'Unfreeze raiders' : 'Freeze raiders';
  $('admFreeze').classList.toggle('active', freeze);
  $('admTeamNote').textContent = inLobbyAsHost() ? '' : 'Create a team first, then add bots here before you start.';
  for (const b of el.querySelectorAll('[data-pane="team"] button')) b.disabled = !inLobbyAsHost();
  $('admBots').textContent = NET.bots;
  fillValues(false);
}
setInterval(refresh, 700);
const open = () => { if (!isAdmin()) return; el.classList.add('on'); showTab(inBattle() ? 'battle' : inLobbyAsHost() ? 'team' : tab === 'battle' ? 'prog' : tab); refresh(); };
$('openAdm').onclick = open; $('bAdm').onclick = open;
$('admX').onclick = () => el.classList.remove('on');
el.addEventListener('click', e => { if (e.target === el) el.classList.remove('on'); const t = e.target.closest('[data-tab]'); if (t) showTab(t.dataset.tab); });
// Enter in a box does what its button does
el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.target.parentElement.querySelector('button').click(); });

const saved = msg => { prog.upd = Date.now(); save(); renderLevelBar(); renderPlays(); if ($('menu').classList.contains('on')) menu(); toast(msg); };
const cell = u => ({ u, n: 1, cd: Math.random() * 0.5, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });
const val = (id, max) => { const v = Math.floor(Number($(id).value)); return Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null; };
const fmt = n => n.toLocaleString();

const ACTS = {
  // ---- this battle (own battles only) ----
  coins() { const v = val('admCoins', 1e9); if (v == null) return toast('Type an amount'); G().pl[G().me].coins = v; toast('Coins: ' + fmt(v)); },
  gems() { const v = val('admGems', 1e6); if (v == null) return toast('Type an amount'); G().pl[G().me].gems = v; toast('Gems: ' + fmt(v)); },
  wave() {
    const g = G(), n = Math.max(1, Math.min(g.L.waves, val('admWave', 1e4) || 1));
    g.wave = n - 1; g.breakAt = n - 1; g.breakT = 0; g.spawnLeft = 0; g.waveT = CFG.waveTime; toast('Wave ' + n + ' is coming');
  },
  freeze() { freeze = !freeze; toast(freeze ? 'Raiders frozen' : 'Raiders move again'); },
  clear() { for (const e of G().enemies) e.hp = 0; toast('Road cleared'); },
  place(fill) {
    const g = G(), u = Number(unitSel.value), free = zoneCells(g.me).filter(i => !g.cells[i]);
    if (!free.length) return toast('Your field is full');
    for (const i of fill === true ? free : free.slice(0, 1)) g.cells[i] = cell(u);
    g.refresh && g.refresh(); toast((fill === true ? free.length + '× ' : '') + UNITS[u].name + ' placed');
  },
  fill() { ACTS.place(true); },
  win() { const g = G(); g.won = true; g.over = true; g.reason = 'Admin: won'; el.classList.remove('on'); },
  lose() { const g = G(); g.won = false; g.over = true; g.reason = 'Admin: lost'; el.classList.remove('on'); },
  // ---- bots (team lobby, host) ----
  botplus() { if (NET.bots + 1 + NET.others().filter(p => !p.presence.host).length >= MAX_SEATS) return toast('The team is full'); NET.bots++; window.dispatchEvent(new Event('qala:lobby')); },
  botminus() { if (NET.bots > 0) NET.bots--; window.dispatchEvent(new Event('qala:lobby')); },
  // ---- my progress (this account; red orbs and Limit Breaks are kept on the server) ----
  stars() { const v = val('admStars', 1e9); if (v == null) return toast('Type an amount'); prog.stars = v; saved('Stars: ' + fmt(v)); },
  orbs() { const v = val('admOrbs', 1e7); if (v == null) return toast('Type an amount'); prog.gems = v; saved('Orbs: ' + fmt(v)); },
  async red() { const v = val('admRed', 1e6); if (v == null) return toast('Type an amount'); const r = await ACCT.adminCall('POST', 'grant', { setRed: v }); toast(r.ok ? 'Red orbs: ' + fmt(r.red) : r.error || 'Not allowed'); },
  maps() { prog.unlocked = 8; saved('All maps unlocked'); },
  mythics() { const own = new Set(prog.own || []); for (const u of UNITS) if (u.tier === MYTH && !u.lbOf && !u.soon) own.add(u.id); prog.own = [...own]; saved('You own every Mythic'); },
  levels() { prog.lv = prog.lv || {}; for (const u of UNITS) if (!u.lvId) prog.lv[u.id] = 10; saved('Every defender is Lv 10'); },
  perks() { prog.pk = prog.pk || {}; for (const b of TREE) for (const n of b.nodes) prog.pk[n.k] = n.max; saved('Every fort perk is maxed'); },
  async lb() { const r = await ACCT.adminCall('POST', 'grant', { lbu: 'all' }); if (r.ok) ACCT.lbu = r.lbu; toast(r.ok ? 'Every Limit Break unlocked' : r.error || 'Not allowed'); },
  async refillme() { const r = await ACCT.adminCall('POST', 'refill', { player: ACCT.name() }); if (r.ok && r.plays) ACCT.setPlays(r.plays); renderPlays(); toast(r.ok ? 'Your 5 battles are back' : r.error || 'Not allowed'); },
  async raidme() { const r = await ACCT.adminCall('POST', 'refill-raid', { player: ACCT.name() }); if (r.ok && r.raid) ACCT.raid = r.raid; renderRaid(true).catch(e => console.warn('[admin] raid card not redrawn', e)); toast(r.ok ? (r.raid && r.raid.open ? 'Raid battles back: ' + r.raid.left + ' today' : 'Done (the raid is closed right now)') : r.error || 'Not allowed'); },
  async raid(_, name) { const r = await ACCT.adminCall('POST', 'refill-raid', { player: name }); toast(r.ok ? name + ' has their raid battles again' : r.error || 'Not allowed'); },
  // ---- players ----
  async players() {
    const r = await ACCT.adminCall('GET', 'players'), list = $('admPlayers');
    if (!r.ok) { list.innerHTML = '<li class="aempty">' + esc(r.error || 'Not allowed') + '</li>'; return; }
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'online now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
    list.innerHTML = r.players.length ? r.players.map(p => `<li><div class="awho"><b>${esc(p.name)}</b><small>Lv ${p.lv} · ${ago(p.last)}</small></div><button data-a="edit" data-p="${esc(p.name)}" class="aedit">Edit</button><button data-a="refill" data-p="${esc(p.name)}">Battles</button><button data-a="raid" data-p="${esc(p.name)}">Raid</button><button data-a="pass" data-p="${esc(p.name)}">Password</button></li>`).join('')
      : '<li class="aempty">No players yet. Players appear when they next open the game while signed in.</li>';
  },
  async edit(_, name) {
    const r = await ACCT.adminCall('POST', 'player', { player: name }); if (!r.ok) return toast(r.error || 'Could not load ' + name);
    editing = r.name; $('admEName').textContent = r.name; $('admList').hidden = true; $('admEdit').hidden = false;
    $('admEStars').value = r.stars; $('admEOrbs').value = r.gems; $('admERed').value = r.red; $('admELevel').value = r.level; $('admEMaps').value = String(r.unlocked);
    const chips = (ids, have, name = unitName) => ids.map(id => '<label class="achip"><input type="checkbox" value="' + esc(id) + '"' + (have.includes(id) ? ' checked' : '') + '>' + esc(name(id)) + '</label>').join('');
    $('admEMyth').innerHTML = chips(MYTH_IDS, r.own); $('admELb').innerHTML = chips(r.allLb, r.lbu);
    $('admEAch').innerHTML = chips(ACH.map(a => a.k), r.ach || [], k => ACH.find(a => a.k === k).n);
  },
  back() { editing = null; $('admEdit').hidden = true; $('admList').hidden = false; ACTS.players(); },
  async esave() {
    if (!editing) return;
    const ticked = id => [...$(id).querySelectorAll('input:checked')].map(i => i.value);
    const n = id => { const v = $(id).value; return v === '' ? undefined : Number(v); };
    const r = await ACCT.adminCall('POST', 'edit', { player: editing, stars: n('admEStars'), gems: n('admEOrbs'), red: n('admERed'), level: n('admELevel'), unlocked: Number($('admEMaps').value), myth: MYTH_IDS, own: ticked('admEMyth'), lbu: ticked('admELb'), achAll: ACH.map(a => a.k), ach: ticked('admEAch') });
    toast(r.ok ? editing + "'s progress saved" : r.error || 'Not allowed');
    if (r.ok) NETSRV.lobby().emit('progsync', { name: editing }).catch(e => console.warn('[admin] could not tell their game; it updates within a minute', e));   // their open game fetches it now
    if (r.ok && editing.toLowerCase() === ACCT.name().toLowerCase()) setTimeout(() => location.reload(), 600);   // your own account: this device loads it now
  },
  async refill(_, name) { const r = await ACCT.adminCall('POST', 'refill', { player: name }); toast(r.ok ? name + ' has 5 battles again' : r.error || 'Not allowed'); },
  async pass(_, name) {
    const pw = prompt('New password for ' + name + ' (at least 6 characters). Tell them yourself; every device of theirs is signed out.');
    if (!pw) return; if (pw.length < 6) return toast('At least 6 characters');
    const r = await ACCT.adminCall('POST', 'set-pass', { player: name, pass: pw }); toast(r.ok ? 'New password set for ' + name : r.error || 'Not allowed');
  },
};
const BATTLE = new Set(['coins', 'gems', 'freeze', 'clear', 'wave', 'place', 'fill', 'win', 'lose']);
el.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || !isAdmin()) return;
  const a = b.dataset.a; if (BATTLE.has(a) && !ownBattle()) return toast('Only in a battle you run yourself');
  b.disabled = true;
  try { await ACTS[a](false, b.dataset.p); } catch (er) { console.error('[admin] ' + a + ' failed', er); toast('That did not work: ' + (er && er.message || er)); }
  finally { b.disabled = false; refresh(); fillValues(true); }
});
showTab(tab); refresh();
