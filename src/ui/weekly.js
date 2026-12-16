/* Weekly Challenges on the start screen: this week's three challenges with progress bars, the time until new ones,
   and Claim buttons. Progress is counted in battles (core: X.tally, weekly.ts battleCounts) and added here when a
   battle ends (addWeekly); during a battle a short note appears when a challenge is done. Rewards: the server keeps
   the claims (accounts.ts weekly-claim), so each pays once per week, also across devices. Rules: ../core/weekly.ts. */
import { $, toast } from './dom.js';
import { ACCT } from '../net/account';
import { esc } from '../net/team.js';
import { Shared } from '../state/shared';
import { RECIPES, UIDX, UNITS } from '../core/game';
import { BONUS, WEEKLY_REWARDS, addCounts, battleCounts, counterKey, mineFor, rewardText, weekChallenges, weekEnd, weekOf } from '../core/weekly';
import { prog, progressReady, save, waitForProgressReady } from './app.js';

const LVL = ['Easy', 'Medium', 'Hard'];
/** the week on screen: the server's when known (its clock decides claims), else this device's */
const curWeek = () => (ACCT.signedIn() && ACCT.weekly ? ACCT.weekly.n : weekOf(Date.now()));
/** this week's record in the progress (a new week starts empty) */
function week() {
  const n = curWeek();
  if (!prog.weekly || prog.weekly.n !== n) {
    const mine = mineFor(n, RECIPES.map(r => r.m).filter(id => (prog.own || []).includes(id)), ACCT.name());
    prog.weekly = { n, c: {}, mine };
  }
  return prog.weekly;
}
/** the three challenges with their text and counter, for this player */
export function weeklyList() {
  const w = week();
  return weekChallenges(w.n).map((c, k) => {
    const key = counterKey(c, w.mine);
    const text = c.key !== 'forgeMine' ? c.text : w.mine ? c.text.replace('{m}', UNITS[UIDX(w.mine)].name) : 'Forge any Mythic ' + c.n + ' times';
    return { k, lvl: c.lvl, n: c.n, key, text, reward: WEEKLY_REWARDS[k] };
  });
}
/** the battle running now, as counts for this player (not yet added to the week) */
function liveCounts() {
  const G = Shared.G; if (!G || !G.pl) return {};
  return battleCounts(G.pl[G.team ? G.me || 0 : 0], false, 0);
}
const val = (c, counts) => Math.min(c.n, counts[c.key] || 0);
const claimed = () => (ACCT.signedIn() && ACCT.weekly && ACCT.weekly.n === week().n ? ACCT.weekly.cl : []);

/** a battle ended: add what it counted to the week (call before the forges are reset) */
export function addWeekly(G) {
  if (!G || !G.pl) return;
  const S = G.pl[G.team ? G.me || 0 : 0]; if (!S) return;
  const won = !!G.won && !(G.L && G.L.raid) && !G.rs;
  addCounts(week().c, battleCounts(S, won, G.wave || 0));
  S.wk = {};
  announced = null;
}
// during a battle: a short note the moment a challenge is done
let announced = null;
setInterval(() => {
  const G = Shared.G; if (!G || G.over || Shared.paused || !prog) return;
  const list = weeklyList(), live = liveCounts(), all = addCounts({ ...week().c }, live);
  const done = list.filter(c => val(c, all) >= c.n).map(c => c.k);
  if (!announced || announced.g !== G) { announced = { g: G, k: new Set(done) }; return; }   // done before this battle: no note
  for (const k of done) if (!announced.k.has(k)) { announced.k.add(k); toast('Weekly challenge done: ' + list[k].text + '!'); }
}, 1000);

const fmtLeft = ms => { const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + (m % 60) + 'm' : (m % 60) + 'm'; };
const short = r => [r.stars && r.stars + ' ★', r.orbs && r.orbs + ' orbs', r.red && r.red + ' red orbs'].filter(Boolean).join(' + ');
let claiming = false;
async function claim(k) {
  if (claiming) return; claiming = true;
  try {
    if (!progressReady && !(await waitForProgressReady(20000))) { toast('Your progress is still loading: try again in a moment'); return; }
    const d = await ACCT.weeklyClaim(week().n, k);
    if (!d || !d.ok) { toast((d && d.error) || 'Could not claim the reward'); return; }
    const r = d.grant || {};
    if (r.stars) prog.stars += r.stars;
    if (r.orbs) prog.gems += r.orbs;
    save();
    toast((k === BONUS ? 'Weekly bonus' : 'Weekly challenge') + ': +' + rewardText(r) + '!');
    if ($('mStars')) $('mStars').textContent = prog.stars;
  } catch (e) { console.warn('[weekly] could not claim', e); toast('No connection to the server'); }
  finally { claiming = false; renderWeekly(); }
}
export function renderWeekly() {
  const el = $('weeklyCard'); if (!el || !prog) return;
  const list = weeklyList(), counts = week().c, got = claimed(), signed = ACCT.signedIn();
  const left = weekEnd(week().n) - Date.now();
  const allDone = list.every(c => val(c, counts) >= c.n);
  const row = c => {
    const v = val(c, counts), done = v >= c.n, has = got.includes(c.k);
    const btn = has ? '<span class="wgot">✓</span>' : done && signed ? `<button class="wclaim" data-k="${c.k}">Claim</button>` : `<span class="wrw">${short(c.reward)}</span>`;
    return `<div class="wch l${c.lvl}${done ? ' done' : ''}${has ? ' got' : ''}"><i class="wl">${LVL[c.lvl]}</i><div class="wt"><b>${esc(c.text)}</b>
      <div class="wbar"><i style="width:${(v / c.n * 100).toFixed(1)}%"></i><span>${v} / ${c.n}</span></div></div>${btn}</div>`;
  };
  const bHas = got.includes(BONUS), bReady = signed && [0, 1, 2].every(k => got.includes(k));
  const bonus = `<div class="wbonus${bHas ? ' got' : ''}"><span>All three: <b>${short(WEEKLY_REWARDS[BONUS])}</b></span>${bHas ? '<span class="wgot">✓</span>' : bReady ? `<button class="wclaim" data-k="${BONUS}">Claim</button>` : allDone && signed ? '<small>claim the three first</small>' : ''}</div>`;
  el.innerHTML = `<div class="rsh"><b>Weekly Challenges</b><span class="rwhen">New ones in <b>${fmtLeft(left)}</b></span></div>
    ${list.map(row).join('')}${bonus}${signed ? '' : '<small class="wsign">Sign in to claim the rewards</small>'}
    <details class="rhow"><summary>How it works</summary><p>Every Saturday (00:00 Cairo time) everyone gets three new challenges: easy, medium and hard. Progress counts in every battle: normal, team, Red Sands and the Monthly Raid (in team battles your own merges, skills and forges count for you). Each reward can be claimed once; all three together earn a bonus. Unfinished challenges end with the week.</p></details>`;
  el.hidden = false;
  el.querySelectorAll('.wclaim').forEach(b => { b.onclick = () => { b.disabled = true; claim(+b.dataset.k); }; });
}
setInterval(() => { const m = $('menu'); if (m && m.classList.contains('on')) renderWeekly(); }, 60000);   // the countdown and a new week
