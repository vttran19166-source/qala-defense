/* Monthly Raid screens: the raid card on the main screen, solo raid battles and their end screen, and the shared
   milestone rewards. Rules: ../core/raid.ts; server: ../server/raid.ts and accounts.ts (raid-*). Team raids start
   from the Team lobby (../net/team.js) and end here too (finishRaid). Moved out of app.js in Dec 2026. */
import { $, toast } from './dom.js';
import { ACCT } from '../net/account';
import { esc, renderTeamBar } from '../net/team.js';
import { Shared } from '../state/shared';
import { BOSS_TRAITS } from '../core/data';
import { TEAMN, UIDX, UNITS, makeGame, setLayout } from '../core/game';
import { RAID_BASE, RAID_HP, RAID_LEVEL, RAID_MILESTONES, RAID_REWARD, milestoneText } from '../core/raid';
import { clearBattle, closeSheets, fit, fmtN, owned, prog, progressReady, save, setTheme, show, sigOwned, waitForProgressReady } from './app.js';
let raidPub = null, raidPubAt = 0;
const fmtDur = ms => { const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60; return d ? d + 'd ' + h + 'h ' + mm + 'm' : h ? h + 'h ' + mm + 'm' : mm + 'm'; };
/** the Caravan Trader: earned with enough raid battles once the community defeated that month's boss (the server decides) */
// shared milestones (10, 20, 40 million): the server gives each one once; stars and orbs go into this device's progress
let raidClaiming = false;
const mFmt = n => n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : fmtN(n);   // 10M, 2.5M
function claimRaidMilestones() {
  const r = ACCT.signedIn() ? ACCT.raid : null; if (!r || !(r.claimable > 0) || raidClaiming) return;
  raidClaiming = true;
  // only once the online progress is loaded: loading it afterwards would replace the stars and orbs just given
  if (!progressReady) { waitForProgressReady(20000).then(ok => { raidClaiming = false; if (ok) claimRaidMilestones(); }); return; }
  ACCT.raidClaim().then(d => {
    const G = (d && d.grants) || [];
    for (const g of G) { if (g.stars) prog.stars += g.stars; if (g.orbs) prog.gems += g.orbs; }
    if (G.length) toast('Raid milestone' + (G.length > 1 ? 's' : '') + ' reached: +' + G.map(milestoneText).join(', +') + '!');   // one message for all of them
    if (G.length) { save(); if ($('raidCard')) renderRaid(); }
  }).catch(e => console.warn('[raid] could not claim the milestones', e)).finally(() => { raidClaiming = false; });
}
function claimRaidReward() {
  const r = ACCT.signedIn() ? ACCT.raid : null; if (!r || !r.reward || owned(r.rewardId || RAID_REWARD)) return;
  prog.own.push(r.rewardId || RAID_REWARD); save(); toast('Monthly Raid reward: ' + UNITS[UIDX(r.rewardId || RAID_REWARD)].name + ' is yours!');
}
export async function renderRaid(force) {
  const el = $('raidCard'); if (!el) return;
  try { if (!(await ACCT.available())) { el.hidden = true; return; } } catch (e) { el.hidden = true; return; }
  if (force || !raidPub || Date.now() - raidPubAt > 60000) { try { raidPub = await ACCT.raidState(); raidPubAt = Date.now(); } catch (e) { console.warn('[raid] could not load the raid state', e); } }
  const p = raidPub; if (!p || !p.ok) { el.hidden = true; return; }
  el.hidden = false; claimRaidReward(); claimRaidMilestones();
  const age = Date.now() - raidPubAt, me = ACCT.signedIn() ? ACCT.raid : null, reward = UNITS[UIDX(RAID_REWARD)].name;
  // short card: countdown in the title, the shared bar, one status line, the button; the explanation folds away
  let when = '', st = '', bar = '', btn = '';
  if (!p.open) { when = 'Opens in <b class="raidT">' + fmtDur(p.opensIn - age) + '</b>';
    bar = `<div class="rms">${RAID_MILESTONES.map(m => `<span>${mFmt(m.at)}<b>${milestoneText(m)}</b></span>`).join('')}<span>${mFmt(p.max)}<b>${reward}</b></span></div>`; }
  else {
    const pct = Math.max(0, Math.min(100, p.left / p.max * 100)), tr = me && me.trait ? BOSS_TRAITS[me.trait] : null;
    const mine = me && me.ms ? me.ms : [];
    bar = `<div class="raidbar"><i style="width:${pct.toFixed(1)}%"></i>${RAID_MILESTONES.map(m => `<em class="rtick" style="left:${(100 - m.at / p.max * 100).toFixed(1)}%"></em>`).join('')}<span>${p.defeated ? 'Defeated!' : mFmt(p.dmg) + ' / ' + mFmt(p.max) + ' damage'}</span></div>`
      + `<div class="rms">${RAID_MILESTONES.map(m => `<span class="${p.dmg >= m.at ? 'on' : ''}">${mFmt(m.at)}<b>${milestoneText(m)}</b>${mine.includes(m.at) ? ' ✓' : ''}</span>`).join('')}<span class="${p.defeated ? 'on' : ''}">${mFmt(p.max)}<b>${reward}</b>${me && me.reward ? ' ✓' : ''}</span></div>`;
    when = 'Ends in <b class="raidT">' + fmtDur(p.endsIn - age) + '</b>';
    st = tr ? 'This week: ' + tr.i + ' ' + tr.n : '';
    if (!ACCT.signedIn()) st += (st ? ' · ' : '') + 'Sign in to join';
    else if (me) {
      st += (st ? ' · ' : '') + (me.reward ? reward + ' earned ✓' : 'Your battles: ' + me.battles + (me.battles < me.need ? ' / ' + me.need : ' ✓'));
      btn = me.left > 0 ? `<button class="big" id="raidGo">Raid battle · ${me.left} left today</button>` : `<button class="big" disabled>No raid battles left today</button>`;
    }
  }
  el.innerHTML = `<div class="rsh"><b>Monthly Raid</b><span class="rwhen">${when}</span></div>${bar}${st ? `<small>${st}</small>` : ''}${btn}
    <details class="rhow"><summary>How the raid works</summary><p>One giant boss for every player together, for one week each month (from the 21st). Shared rewards when everyone's damage together passes ${RAID_MILESTONES.map(m => mFmt(m.at) + ' (' + milestoneText(m) + ')').join(', ')}: you get them if you played at least one raid battle that week. Play 3 raid battles (2 a day) and help defeat it (${mFmt(RAID_HP)}) to earn the <b>${reward}</b>. If the boss survives its week, next month brings a new one and a new chance.</p><p>${esc(RAID_LEVEL.hint)}</p></details>`;
  const g = $('raidGo'); if (g) g.onclick = startRaid;
}
setInterval(() => { const m = $('menu'); if (m && m.classList.contains('on')) renderRaid(); }, 30000);   // the countdown ticks on the main screen
async function startRaid() {
  const b = $('raidGo'); if (b) b.disabled = true;
  try { const r = await ACCT.raidStart(); if (!r || !r.ok) { toast((r && r.error) || 'Could not start the raid'); renderRaid(true); return; } launchRaid(r.trait); }
  catch (e) { console.warn(e); toast('No connection to the server'); if (b) b.disabled = false; }
}
function launchRaid(trait) {
  if (TEAMN !== 1) { setLayout(1); fit(); }
  setTheme(RAID_BASE); clearBattle();
  Shared.G = makeGame(RAID_BASE, null, { lv: prog.lv, pk: prog.pk, own: prog.own, lbu: ACCT.lbu, sig: sigOwned() }, { raid: { trait } }); Shared.sel = -1; Shared.paused = false; show(null);
  document.body.classList.remove('teamplay'); renderTeamBar();
  $('hLv').textContent = 'Monthly Raid';
  closeSheets(); toast('Monthly Raid: build up for 10 waves, then hit the Raid Boss for 90 seconds');
}
export function finishRaid() {
  const G = Shared.G, team = !!(G.team && G.raidDmgP), dmg = Math.floor(team ? G.raidDmgP[G.me || 0] || 0 : G.raidDmg || 0);
  const all = team ? Math.floor(G.raidDmgP.reduce((a, b) => a + b, 0)) : dmg;
  Shared.paused = true; closeSheets(); clearBattle(); $('brk').classList.remove('on');
  $('eT').textContent = team ? 'Team Raid' : 'Monthly Raid';
  $('eP').textContent = team
    ? `Your team dealt ${fmtN(all)} damage to the Raid Boss (with the +20% team bonus). Your part: ${fmtN(dmg)}. ` + G.names.map((n, p) => n + ' ' + fmtN(G.raidDmgP[p] || 0)).join(' · ')
    : G.won ? `You dealt ${fmtN(dmg)} damage to the Raid Boss.` : `${G.reason} before the Raid Boss left. Damage dealt: ${fmtN(dmg)}.`;
  if (team && Shared.raidCounted === false) { $('eS').textContent = 'Not counted: this raid battle could not be started on your account'; $('eX').textContent = ''; $('eNext').style.display = 'none'; $('eRetry').style.display = 'none'; show('end'); return; }
  $('eS').textContent = 'Stars: counting…'; $('eX').textContent = '';
  $('eNext').style.display = 'none'; $('eRetry').style.display = 'none';
  show('end');
  ACCT.raidFinish(dmg).then(r => {
    if (r && r.queued) { $('eS').textContent = 'No connection: your damage is kept on this phone and counted as soon as you are back online'; return; }
    if (!r || !r.ok) { $('eS').textContent = 'Not counted: ' + ((r && r.error) || 'no connection'); return; }
    prog.stars += r.stars; save();
    $('eS').textContent = '+' + r.stars + ' stars · ' + prog.stars + ' total';
    const sh = r.shared, mine = r.raid ? ' · your raid battles this month: ' + r.raid.battles : '';
    $('eX').textContent = (sh ? (sh.defeatedAt ? 'The Raid Boss is defeated!' : 'Shared health left: ' + (Math.max(0, 1 - sh.dmg / RAID_HP) * 100).toFixed(1) + '%') : '') + mine;
    raidPub = null; claimRaidReward(); claimRaidMilestones();
  }).catch(e => { console.warn(e); $('eS').textContent = 'Not counted: no connection'; });
}
