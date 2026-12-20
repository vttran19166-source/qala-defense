/* ==ADMIN== The admin panel: only for the admin account (accounts.ts ADMIN_NAME). The button shows only when the server
   says this account is the admin, and every request that changes an account (red orbs, Limit Breaks, a friend's battles
   or password) is checked again on the server. The rest changes this device's own progress or a battle this device runs
   itself (solo, or as the host of a team battle: a guest's game only shows the host's battle, so it can't change it). */
import { $, toast } from './dom.js';
import { ACCT } from '../net/account';
import { NET, esc, renderPlays } from '../net/team.js';
import { Shared } from '../state/shared';
import { CFG, MYTH, TIERS, UNITS, zoneCells } from '../core/game';
import { MAX_SEATS } from '../net/team-start';
import { TREE, menu, prog, renderLevelBar, save } from './app.js';

const el = document.createElement('div');
el.className = 'ov'; el.id = 'adm';
el.innerHTML = `<div class="card admc">
  <button class="xb" id="admX" aria-label="Close">✕</button>
  <h2>Admin</h2>
  <p class="admnote">Only this account sees this panel.</p>
  <section id="admBattle"><h3>This battle</h3>
    <div class="admg"><button data-a="coins">+5,000 coins</button><button data-a="gems">+50 gems</button><button data-a="freeze">Freeze raiders</button><button data-a="clear">Clear the road</button></div>
    <div class="admrow"><label>Wave <input id="admWave" type="number" min="1" max="200" value="10"></label><button data-a="wave">Go to wave</button></div>
    <div class="admrow"><select id="admUnit" aria-label="Defender"></select></div>
    <div class="admg"><button data-a="place">Place on my field</button><button data-a="fill">Fill my field</button></div>
    <div class="admg"><button data-a="win" class="good">Win now</button><button data-a="lose" class="bad">Lose now</button></div>
    <p class="admnote" id="admBattleNote"></p>
  </section>
  <section id="admTeam"><h3>Bots in team play</h3>
    <p class="admnote">Create a team, then add bots here: each bot plays a field on the host's game. Up to ${MAX_SEATS - 1} with friends.</p>
    <div class="admrow"><button data-a="botminus">− Bot</button><b id="admBots">0 bots</b><button data-a="botplus">+ Bot</button></div>
  </section>
  <section><h3>My progress</h3>
    <div class="admg"><button data-a="stars">+10,000 stars</button><button data-a="orbs">+500 orbs</button><button data-a="red">+100 red orbs</button><button data-a="refillme">Refill my 5 battles</button>
    <button data-a="maps">Unlock all maps</button><button data-a="mythics">Own every Mythic</button><button data-a="levels">All defenders Lv 10</button><button data-a="perks">All fort perks max</button><button data-a="lb">Unlock all Limit Breaks</button></div>
  </section>
  <section><h3>Players</h3>
    <div class="admrow"><button data-a="players">Show players</button></div>
    <ul id="admPlayers"></ul>
  </section>
</div>`;
document.body.appendChild(el);

const isAdmin = () => ACCT.signedIn() && ACCT.admin;
const G = () => Shared.G;
/** a battle this device runs itself: solo, or the host of a team battle */
const ownBattle = () => { const g = G(); return !!(g && !g.over && (!g.team || NET.role === 'host')); };

// the defenders to place: every unit, strongest first, Limit Break forms and team-only Mythics included
const unitSel = $('admUnit');
unitSel.innerHTML = [...TIERS.keys()].reverse().map(t => `<optgroup label="${esc(TIERS[t].name)}">${UNITS.map((u, i) => u.tier === t ? `<option value="${i}">${esc(u.name)}${u.lbOf ? ' (Limit Break)' : ''}</option>` : '').join('')}</optgroup>`).join('');

let freeze = false;
setInterval(() => { const g = G(); if (freeze && g && !g.over && ownBattle()) for (const e of g.enemies) e.stunT = Math.max(e.stunT || 0, 0.3); }, 100);

function refresh() {
  const on = isAdmin();
  for (const id of ['openAdm', 'bAdm']) $(id).hidden = !on;
  if (!on && el.classList.contains('on')) el.classList.remove('on');
  if (!el.classList.contains('on')) return;
  const g = G(), battle = !!(g && !g.over && !$('menu').classList.contains('on'));
  $('admBattle').hidden = !battle;
  $('admBattleNote').textContent = battle && !ownBattle() ? 'You are a guest: the host\'s game runs this battle, so only the host can change it.' : '';
  for (const b of $('admBattle').querySelectorAll('button')) b.disabled = !ownBattle();
  $('admBattle').querySelector('[data-a="freeze"]').textContent = freeze ? 'Unfreeze raiders' : 'Freeze raiders';
  $('admTeam').hidden = !(NET.room && NET.role === 'host' && !(g && g.team && !g.over));
  $('admBots').textContent = NET.bots + (NET.bots === 1 ? ' bot' : ' bots');
}
setInterval(refresh, 1000);
const open = () => { if (!isAdmin()) return; el.classList.add('on'); refresh(); };
$('openAdm').onclick = open; $('bAdm').onclick = open;
$('admX').onclick = () => el.classList.remove('on');

const saved = msg => { prog.upd = Date.now(); save(); renderLevelBar(); renderPlays(); if ($('menu').classList.contains('on')) menu(); toast(msg); };
const cell = u => ({ u, n: 1, cd: Math.random() * 0.5, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 });

const ACTS = {
  // ---- this battle (own battles only) ----
  coins() { G().pl[G().me].coins += 5000; toast('+5,000 coins'); },
  gems() { G().pl[G().me].gems += 50; toast('+50 gems'); },
  freeze() { freeze = !freeze; toast(freeze ? 'Raiders frozen' : 'Raiders move again'); },
  clear() { for (const e of G().enemies) e.hp = 0; toast('Road cleared'); },
  wave() {
    const g = G(), n = Math.max(1, Math.min(g.L.waves, Math.floor(Number($('admWave').value) || 1)));
    g.wave = n - 1; g.breakAt = n - 1; g.breakT = 0; g.spawnLeft = 0; g.waveT = CFG.waveTime; toast('Wave ' + n + ' is coming');
  },
  place(fill) {
    const g = G(), u = Number(unitSel.value), free = zoneCells(g.me).filter(i => !g.cells[i]);
    if (!free.length) return toast('Your field is full');
    for (const i of fill ? free : free.slice(0, 1)) g.cells[i] = cell(u);
    g.refresh && g.refresh(); toast((fill ? free.length + '× ' : '') + UNITS[u].name + ' placed');
  },
  fill() { ACTS.place(true); },
  win() { const g = G(); g.won = true; g.over = true; g.reason = 'Admin: won'; el.classList.remove('on'); },
  lose() { const g = G(); g.won = false; g.over = true; g.reason = 'Admin: lost'; el.classList.remove('on'); },
  // ---- bots (team lobby, host) ----
  botplus() { if (NET.bots + 1 + NET.others().filter(p => !p.presence.host).length >= MAX_SEATS) return toast('The team is full'); NET.bots++; window.dispatchEvent(new Event('qala:lobby')); refresh(); },
  botminus() { if (NET.bots > 0) NET.bots--; window.dispatchEvent(new Event('qala:lobby')); refresh(); },
  // ---- my progress (this account; red orbs and Limit Breaks are kept on the server) ----
  stars() { prog.stars = (prog.stars || 0) + 10000; saved('+10,000 stars'); },
  orbs() { prog.gems = (prog.gems || 0) + 500; saved('+500 orbs'); },
  maps() { prog.unlocked = 8; saved('All maps unlocked'); },
  mythics() { const own = new Set(prog.own || []); for (const u of UNITS) if (u.tier === MYTH && !u.lbOf) own.add(u.id); prog.own = [...own]; saved('You own every Mythic'); },
  levels() { prog.lv = prog.lv || {}; for (const u of UNITS) if (!u.lvId) prog.lv[u.id] = 10; saved('Every defender is Lv 10'); },
  perks() { prog.pk = prog.pk || {}; for (const b of TREE) for (const n of b.nodes) prog.pk[n.k] = n.max; saved('Every fort perk is maxed'); },
  async red() { const r = await ACCT.adminCall('POST', 'grant', { red: 100 }); toast(r.ok ? '+100 red orbs (' + r.red + ' now)' : r.error || 'Not allowed'); },
  async lb() { const r = await ACCT.adminCall('POST', 'grant', { lbu: 'all' }); if (r.ok) ACCT.lbu = r.lbu; toast(r.ok ? 'Every Limit Break unlocked' : r.error || 'Not allowed'); },
  async refillme() { const r = await ACCT.adminCall('POST', 'refill', { player: ACCT.name() }); if (r.ok && r.plays) ACCT.setPlays(r.plays); renderPlays(); toast(r.ok ? 'Your 5 battles are back' : r.error || 'Not allowed'); },
  // ---- players ----
  async players() {
    const r = await ACCT.adminCall('GET', 'players'), list = $('admPlayers');
    if (!r.ok) { list.innerHTML = '<li>' + esc(r.error || 'Not allowed') + '</li>'; return; }
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
    list.innerHTML = r.players.length ? r.players.map(p => `<li><div><b>${esc(p.name)}</b><small>Lv ${p.lv} · seen ${ago(p.last)}</small></div><button data-a="refill" data-p="${esc(p.name)}">Refill battles</button><button data-a="pass" data-p="${esc(p.name)}">New password</button></li>`).join('')
      : '<li>No players yet. Players appear when they next open the game while signed in.</li>';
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
  finally { b.disabled = false; refresh(); }
});
refresh();
