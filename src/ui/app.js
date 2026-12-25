import { loadAiArt, PICS as AIPICS, cutOut, splitWeapon } from '../render/classic/aiart.js';
import { storePrev, drawD } from '../render/interp';
const NO_HEAD = { noHead: true };
import { $, cv, ctx, rr, srand, toast } from './dom.js';
import { gatePts, siegeGate, teamMerges, SQUARE, QB, fieldAt, prog as roadProg, roadSpans, FH, LOOP, roadLines, LB_UNIT, CFG, CH, COLS, CW, DT_NAME, FAMILIES, FOE_CLASS, GX, GY, H, LEVELS, MAX_MYTHIC, MYTH, P0, P1x, PERIM, RECIPES, STARTER, SWORDS, TEAMN, TIERS, UIDX, UNITS, W, cellAt, cellCenter, bossTraits, isBoss, isStoneWave, isSwarm, SPLIT, glStage, makeGame, modOf, perchTile, pathPos, setLayout, unitLvMult, inkBonus } from '../core/game';
import { traitLine } from '../render/boss.js';
import { Shared } from '../state/shared';
import { HD, HD_PROJ, drawEnemyOverlay, gfxLabels } from '../render/hd/hd.js';
import { Head } from '../render/headroom.js';
import { Persona } from '../render/persona.js';
import { ACCT } from '../net/account';
import { battleXp, levelInfo, rewardFor, RED_SANDS_LEVEL } from '../core/levels';
import { MYTHIC_GATE, MYTHIC_ORB_COST, mythicGateMap, normalizeRarityOwnership, orderMythicIds, purchaseMythic, mythicRefundInfo, refundMythic } from '../core/progression';
import { RED_SANDS, RS_BASE, RS_THEME, RS_FIRST_DOOM, RS_MOD_LIST, redOrbsFor } from '../core/redsands';
import { AWAKE, armySize, heldSwords, CROWN, FLOCK, LB_HAMMER, SIGS, SIG_NEED, sigKey, sigNeed } from '../core/data';
import { NET, PLAYS, RES_PENDING, RES_REJECTED, ZONECOL, doAct, esc, renderPlays, renderTeamBar, untilReset } from '../net/team.js';
import { recruitButtonDisabled } from '../net/recruit-request';
import { markScale } from '../render/classic/status.js';
import { inkPool, drawCasts, drawEnemy, drawFx, drawGroup, drawLBPreview, drawUnit, fmtHp, pillText, shade } from '../render/classic/art.js';
import { Sprites } from '../render/sprites.js';
import { krakenLook } from '../render/kraken.js';
import { Lockdown } from '../render/lockdown.js';
import { Prism } from '../render/prismfx.js';
import { Star } from '../render/starfx.js';
import { Storm } from '../render/stormfx.js';
import { Rift } from '../render/fracturefx.js';
import { LOCK } from '../core/data';
import { MANIFEST, UNIT_ART } from '../assets/AssetManifest';
import { finishRaid, renderRaid } from './raid.js';
import { addWeekly, renderWeekly } from './weekly.js';
import { logBattle } from './battlelog.js';
import { COMMON_LIMITS, abilityLimits, hitLimits } from '../core/limits';
import { ccHint, ccTag, dtHint, dtTag, rangeName, reachW, roleOf, roleTag, vsTag } from './labels.js';
import ASSETS from 'virtual:asset-list';
import { iconCanvas, iconURL } from '../render/classic/icons.js';
import { hasLB, LB_FORMS } from '../render/classic/limitbreak.js';
import { RM, SFX, animForge, animMerge, animMove, animRecruit, animRoulette, animSell, drawNewTag, drawVFX, elMid, floatAt, forgeFrom, glAnim, nowS, sfxLabels, squish, trackDeaths, trackWave, unitAnim } from './effects.js';
import { Tutorial } from './tutorial.js';

const BASE_SPEED = 1.5, SIM_STEP = 1 / 60;
let spdAcc = 0;   // carries the half steps of 1.5× from one tick to the next   // the game's '1×' runs 50% faster than real time
let simAcc = 0;   // real time not yet simulated
let last = 0, dpr = 1, armFrom = 'menu';
const KEY = 'qala.progress.v2';   // v2: everybody started fresh when gems, breaks and doom maps arrived
function freshProg() { return { unlocked: 1, best: {}, stars: 0, lv: {}, pk: {}, own: STARTER.slice() }; }
function normProg(p) {
  const previousOwn = JSON.stringify(p.own || []);
  p.xp = p.xp || 0; p.lv = p.lv || {}; p.pk = p.pk || {}; p.best = p.best || {}; p.stars = p.stars || 0; p.gems = p.gems || 0; p.ms = p.ms || {}; p.trec = p.trec || {}; p.ach = p.ach || {}; p.paid = p.paid || {}; p.daily = p.daily || {}; p.dodges = p.dodges || 0; p.fc = p.fc || {};
  p.own = Array.from(new Set(STARTER.concat((p.own || []).filter(id => UIDX(id) >= 0))));
  normalizeRarityOwnership(p);
  return JSON.stringify(p.own) !== previousOwn;
}
let prog = null;
// Progress is stored per account: guests use KEY, a signed-in account uses KEY@name. Signing out or switching accounts
// never carries one account's items into another.
const pkey = () => ACCT.signedIn() ? KEY + '@' + ACCT.name().toLowerCase() : KEY;
const readP = k => { try { const s = JSON.parse(localStorage.getItem(k)); return s && s.unlocked ? s : null; } catch (e) { return null; } };
let legacy = null;   // a signed-in device from before per-account saves: its copy under KEY, used only if the account has none online
if (ACCT.signedIn()) {
  prog = readP(pkey());
  if (!prog) { legacy = readP(KEY); if (legacy) { prog = JSON.parse(JSON.stringify(legacy)); prog.upd = 0; try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked: nothing to clear */ } } }   // upd 0: the account's online copy always wins
}
else prog = readP(KEY);
if (!prog) { prog = freshProg(); if (ACCT.signedIn()) prog.upd = 0; try { localStorage.setItem(pkey(), JSON.stringify(prog)); } catch (e) { console.warn('[storage] could not save on this device', e); } }
const rosterMigration = normProg(prog);
const loadUpd = prog.upd || 0;
let progKey = pkey();   // where the progress on screen belongs
let progressReady = !ACCT.signedIn() && !(window.claude && window.claude.use);
const progressReadyWaiters = new Set();
export function waitForProgressReady(timeoutMs = 10000) {
  if (progressReady) return Promise.resolve(true);
  return new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true; clearTimeout(timer); progressReadyWaiters.delete(finish); resolve(true);
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true; progressReadyWaiters.delete(finish); resolve(false);
    }, timeoutMs);
    progressReadyWaiters.add(finish);
  });
}
/** team play: the online save did not answer in time, so use the progress stored on this device */
export function useLocalProgress() { console.warn('[account] online progress did not sync in time; using this device\'s progress'); markProgressReady(); }
function markProgressReady() {
  if (progressReady) return;
  progressReady = true;
  const waiters = Array.from(progressReadyWaiters); progressReadyWaiters.clear();
  waiters.forEach(f => f());
}
function save() {
  if (pkey() !== progKey) { if (adoptProg(readP(pkey()) || freshProg())) save(); return; }   // signed out underneath us: never write an account's items into the guest save
  normalizeRarityOwnership(prog);
  prog.upd = Date.now(); try { localStorage.setItem(pkey(), JSON.stringify(prog)); } catch (e) { console.warn('[storage] could not save on this device', e); } CLOUD.push(); NET.refreshMeta(); }
// cloud save: every signed-in player's progress lives in their own private folder, so it follows them to any device
const CLOUD = {
  doc: null, ready: false, dirty: false, busy: false, tm: 0, tries: 0,
  srv: false, lastLink: 0,
  async link() {
    this.lastLink = Date.now();
    try {
      // the game's own server: progress lives in the player's account (see net/account.ts)
      if (ACCT.signedIn() && await ACCT.available()) {
        const me = await ACCT.me();
        // the account could not be loaded: carry on with this phone's progress, so team play is never blocked waiting for it
        if (!me) { this.srv = false; this.ready = false; acctUI(); console.warn('[account] could not load the online save; using this device\'s progress'); if (!ACCT.signedIn()) toast('Please sign in again to keep saving online'); markProgressReady(); return; }
        this.fromServer(me, false); return;
      }
      if (!window.claude || !window.claude.use) { if (!ACCT.signedIn()) markProgressReady(); return; }
      const user = await window.claude.use('user'), db = await window.claude.use('db');
      if (!user || !db) { markProgressReady(); return; }
      const id = await user.id(); if (!id) { markProgressReady(); return; }
      const doc = db.collection('data/users/' + id).doc('progress');
      const snap = await Promise.race([doc.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 10000))]);
      let cloudUpd = 0;
      if (snap && snap.exists) {
        const d = snap.data(), c = d && d.p ? JSON.parse(d.p) : null; cloudUpd = (c && c.upd) || 0;
        if (c && c.unlocked && cloudUpd > loadUpd) {   // the cloud has newer progress than this device had when it opened
          const rosterChanged = adoptProg(c);
          this.doc = doc; this.ready = true; this.dirty = false;
          if (rosterChanged) save();
          markProgressReady();
          return;
        }
      } else if (!snap || (snap.metadata && snap.metadata.fromCache)) {
        if (++this.tries < 3) { setTimeout(() => this.link(), 20000); return; }
        console.warn('Cloud progress unavailable; continuing with the local save');
        this.doc = doc; this.ready = true; markProgressReady(); return;
      }
      this.doc = doc; this.ready = true;
      if (this.dirty || (prog.upd || 0) > cloudUpd) this.push();
      markProgressReady();
    } catch (e) {
      if (++this.tries < 3) setTimeout(() => this.link(), 20000);
      else { console.warn('Cloud progress sync failed; continuing with the local save', e); markProgressReady(); }
    }
  },
  /** after signing in or opening the game: take the account's progress when it is newer (or when asked to) */
  fromServer(me, preferServer) {
    const s = me.save; let c = null;
    try { c = s && s.p ? JSON.parse(s.p) : null; } catch (e) { console.warn('Bad cloud save', e); }
    this.srv = true; this.doc = null; this.ready = true;
    if (!c && legacy) { const rosterChanged = adoptProg(legacy); legacy = null; if (rosterChanged) save(); else this.push(); }
    else if (c && c.unlocked && (preferServer || (s.upd || 0) > (prog.upd || 0) || (c.adm || 0) > (prog.adm || 0))) { if (adoptProg(c)) save(); if ((c.adm || 0) > (prog.adm || 0) && !preferServer) toast('Your progress was updated'); }   // an admin edit always wins, whatever this phone's clock says
    else if (!c || (prog.upd || 0) > (s.upd || 0) || this.dirty) this.push();
    renderPlays(); acctUI(); markProgressReady(); NET.refreshMeta();
    if ($('menu').classList.contains('on')) { renderRS(); renderRaid(); renderWeekly(); }   // the main screen was drawn before the account arrived
  },
  push() { if (!this.ready) { this.dirty = true; return; } clearTimeout(this.tm); this.tm = setTimeout(() => this.write(), 1500); },
  async write() {
    this.tm = 0;
    if (this.busy) { this.push(); return; }
    this.busy = true; this.dirty = false;
    try {
      if (this.srv) {
        if (!ACCT.signedIn()) { this.srv = false; this.ready = false; }
        else {
          const r = await ACCT.save(JSON.stringify(prog), prog.upd || 0);
          if (r.stale) { const c = JSON.parse(r.stale.p); if (c && c.unlocked) { if (adoptProg(c)) save(); toast('Loaded newer progress saved from your other device'); } }
          else if (!r.ok) throw new Error('save refused');
          acctUI();
        }
      } else if (this.doc) await this.doc.set({ p: JSON.stringify(prog), upd: prog.upd || 0 });
    } catch (e) { console.warn('Cloud save failed, will retry', e); this.dirty = true; clearTimeout(this.tm); this.tm = setTimeout(() => this.write(), 15000); }
    this.busy = false;
  }
};
function adoptProg(c) {
  const rosterChanged = normProg(c);
  prog = c; progKey = pkey(); try { localStorage.setItem(progKey, JSON.stringify(prog)); } catch (e) { console.warn('[storage] could not save on this device', e); }
  NET.refreshMeta();
  if ($('menu').classList.contains('on')) menu(); else if ($('armory').classList.contains('on')) renderArmory();
  return rosterChanged;
}
CLOUD.link();
if (rosterMigration) save();
// a battle result kept on this phone (no signal at the end) reached the server later (net/account.ts outbox)
ACCT.onDelivered((op, d) => {
  if (op === 'raid-finish' && d.stars) { prog.stars += d.stars; save(); toast('Your last raid battle is counted now: +' + d.stars + ' stars'); }
  if (op === 'rs-finish') toast('Your last Red Sands run is saved now: +' + (d.gained || 0) + ' red orbs');
  if ($('menu').classList.contains('on')) { renderRS(); renderRaid(true); }
});
// leaving the game (another app, the screen off): send a save that is waiting now, before the phone freezes the page
document.addEventListener('visibilitychange', () => { if (document.hidden && CLOUD.ready && CLOUD.tm) { clearTimeout(CLOUD.tm); CLOUD.write(); } });
// the admin changed this player's progress (signal from the lobby): fetch it now, unless a battle is running
window.addEventListener('qala:progsync', e => { if (CLOUD.srv && ACCT.signedIn() && String(e.detail).toLowerCase() === ACCT.name().toLowerCase()) CLOUD.link(); });
// and once a minute on the menus anyway (a missed signal, or a change from another device)
setInterval(() => { if (CLOUD.srv && !document.hidden && Date.now() - CLOUD.lastLink > 60000 && !(Shared.G && !Shared.G.over && !$('menu').classList.contains('on'))) CLOUD.link(); }, 15000);
// coming back to the game: pick up progress saved on another device, and today's battles
document.addEventListener('visibilitychange', () => { if (!document.hidden && CLOUD.srv && Date.now() - CLOUD.lastLink > 30000 && !(Shared.G && !Shared.G.over && !$('menu').classList.contains('on'))) CLOUD.link(); });

/* ---------- account level bar on the main menu ---------- */
function renderLevelBar() {
  const el = $('aLvl'); if (!el) return;
  const L = levelInfo(prog.xp), pct = L.max ? 100 : Math.round(L.into / L.need * 100), who = ACCT.signedIn() ? ACCT.name() : 'Your account';
  el.classList.toggle('gold', L.lv >= 60);
  el.innerHTML = `<span class="alv">${L.lv}</span><div><b>${esc(who)} <em>Level ${L.lv}</em></b><div class="alb"><i style="width:${pct}%"></i></div><small>${L.max ? 'Max level' : L.into.toLocaleString() + ' / ' + L.need.toLocaleString() + ' XP to level ' + (L.lv + 1)}</small></div>`;
}
/* ---------- account (only on the game's own server) ---------- */
function acctUI() {
  const b = $('openAcct'); if (!b) return;
  ACCT.available().then(on => {
    b.hidden = !on; if (!on) return;
    const inn = ACCT.signedIn();
    b.innerHTML = inn ? 'Account · ' + esc(ACCT.name()) + (ACCT.hasRecovery ? ' <span class="acok">saved online</span>' : ' <span class="acwarn">make a recovery code</span>') : 'Save online · create account';
    b.classList.toggle('alt', inn); b.classList.toggle('acnew', !inn);
    $('acOut').hidden = inn || acMode !== ''; $('acOn').hidden = !inn || acMode !== ''; $('acRec').hidden = acMode !== 'rec'; $('acCode').hidden = acMode !== 'code';
    renderLevelBar();
    if (inn) {
      $('acWho').textContent = ACCT.name();
      $('acRecState').innerHTML = ACCT.hasRecovery ? 'Recovery code: made ✓. Keep it somewhere safe.' : '⚠ <b>No recovery code yet.</b> Make one now: without it, a forgotten password means a lost account.';
      $('acRecState').classList.toggle('bad', !ACCT.hasRecovery); $('acRecNew').textContent = ACCT.hasRecovery ? 'Make a new recovery code' : 'Make a recovery code';
      $('acSaved').textContent = ACCT.lastSaved ? 'Last saved online at ' + new Date(ACCT.lastSaved).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.' : 'Your progress is kept on the server.';
      const t = $('tmName'); if (t) { t.value = ACCT.name(); t.readOnly = true; t.closest('label').hidden = true; }   // team play uses your account name
    } else { const t = $('tmName'); if (t) { t.readOnly = false; t.closest('label').hidden = false; } }
  });
}
function acMsg(t, bad) { const m = $('acMsg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); }
function acBusy(v) { for (const id of ['acNew', 'acIn', 'acOutB', 'acRecNew', 'arGo']) $(id).disabled = v; }
// recovery code: shown once after creating an account, making a new code, or using one to set a new password
let acMode = '';   // '' normal, 'rec' the forgot-password form, 'code' a code on screen
function showRecoveryCode(code, note) { acMode = 'code'; $('acCodeV').textContent = code; acMsg(note || ''); acctUI(); }
$('acCopy').onclick = () => { const c = $('acCodeV').textContent; (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject(new Error('no clipboard'))).then(() => toast('Recovery code copied')).catch(e => { console.warn('[account] copy failed', e); toast('Copy did not work: write it down'); }); };
$('acCodeOk').onclick = () => { acMode = ''; acMsg(''); acctUI(); };
$('acForgot').onclick = () => { acMode = 'rec'; $('arName').value = $('acName').value; acMsg(''); acctUI(); };
$('arBack').onclick = () => { acMode = ''; acMsg(''); acctUI(); };
$('arGo').onclick = async () => {
  const name = $('arName').value, code = $('arCode').value, pass = $('arPass').value;
  if (pass.length < 6) return acMsg('The new password needs at least 6 characters.', 1);
  acBusy(true); acMsg('Checking your recovery code…');
  try {
    const r = await ACCT.recover(name, code, pass);
    if (!r.ok) return acMsg(r.error || 'Could not reset the password.', 1);
    $('arCode').value = ''; $('arPass').value = '';
    progKey = pkey(); CLOUD.fromServer(r, !!(r.save && r.save.p));
    showRecoveryCode(r.recovery, 'Your password is changed and you are signed in. Every other device was signed out. Here is your NEW recovery code: the old one no longer works.');
  } catch (e) { console.warn(e); acMsg('No connection to the server. Try again in a moment.', 1); }
  finally { acBusy(false); }
};
let recArm = 0;   // making a new code replaces the old one: with one already made, the first tap asks
$('acRecNew').onclick = async () => {
  if (ACCT.hasRecovery && Date.now() - recArm > 4000) { recArm = Date.now(); return acMsg('Tap again to make a new code. Your old recovery code will stop working.'); }
  recArm = 0; acBusy(true); acMsg('Making your recovery code…');
  try { const r = await ACCT.newRecovery(); if (!r || !r.ok) return acMsg((r && r.error) || 'Could not make a recovery code.', 1); showRecoveryCode(r.recovery); }
  catch (e) { console.warn(e); acMsg('No connection to the server. Try again in a moment.', 1); }
  finally { acBusy(false); }
};
function localPlays() { const d = new Date(), pad = n => String(n).padStart(2, '0'); return { day: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), n: PLAYS.max - PLAYS.left() }; }
$('openAcct').onclick = () => { if (acMode !== 'code') acMode = ''; acMsg(''); acctUI(); show('acct'); };
$('acX').onclick = () => menu();
$('acNew').onclick = async () => {
  const name = $('acName').value, pass = $('acPass').value;
  if (pass.length < 6) return acMsg('The password needs at least 6 characters.', 1);
  acBusy(true); acMsg('Creating your account…');
  try {
    if (!prog.upd) prog.upd = Date.now();
    let r = await ACCT.register(name, pass, JSON.stringify(prog), prog.upd, localPlays());
    if (!r.ok && r.code === 'setup') {   // the reserved admin name: only with the one-time setup code
      const code = prompt('This name is reserved for the admin. Enter the admin setup code:');
      if (code) r = await ACCT.register(name, pass, JSON.stringify(prog), prog.upd, localPlays(), code);
    }
    if (!r.ok) return acMsg(r.error || 'Could not create the account.', 1);
    $('acPass').value = ''; progKey = pkey(); try { localStorage.setItem(progKey, JSON.stringify(prog)); localStorage.removeItem(KEY); } catch (e) { console.warn('[storage] could not save on this device', e); } CLOUD.fromServer(r, false); ACCT.lastSaved = Date.now();
    if (r.recovery) showRecoveryCode(r.recovery, 'Account created. Your progress is now saved online.'); else { acMsg('Account created. Your progress is now saved online.'); acctUI(); }
  } catch (e) { console.warn(e); acMsg('No connection to the server. Try again in a moment.', 1); }
  finally { acBusy(false); }
};
$('acIn').onclick = async () => {
  const name = $('acName').value, pass = $('acPass').value;
  acBusy(true); acMsg('Signing in…');
  try {
    const r = await ACCT.login(name, pass);
    if (!r.ok) return acMsg(r.error || 'Could not sign in.', 1);
    $('acPass').value = '';
    progKey = pkey(); if (!(r.save && r.save.p)) { prog.upd = Date.now(); try { localStorage.setItem(progKey, JSON.stringify(prog)); } catch (e) { console.warn('[storage] could not save on this device', e); } }   // empty account: the guest progress on this device becomes its start
    CLOUD.fromServer(r, !!(r.save && r.save.p));
    acMsg(r.save && r.save.p ? 'Signed in. Your account\'s progress is loaded on this device.' : 'Signed in. This device\'s progress is now saved to your account.'); acctUI();
  } catch (e) { console.warn(e); acMsg('No connection to the server. Try again in a moment.', 1); }
  finally { acBusy(false); }
};
$('acOutB').onclick = async () => {
  acBusy(true);
  try { if (CLOUD.dirty || CLOUD.tm) { clearTimeout(CLOUD.tm); await CLOUD.write(); } await ACCT.logout(); }
  finally { acBusy(false); }
  CLOUD.srv = false; CLOUD.ready = false;
  if (!ACCT.signedIn()) adoptProg(readP(KEY) || freshProg());   // back to this device's guest progress, never the account's items
  acMsg('Signed out. Your items stay safe in your account. Sign in again to use them.'); acctUI(); renderPlays();
};
acctUI();

// fort tree: row k unlocks after clearing ROWGATE[k]; each node also needs the one above it
const TREE = [
  { n: 'Economy', nodes: [
    { k: 'coins', name: 'War chest', d: '+15 starting coins', max: 3, c: 40 },
    { k: 'bounty', name: 'Bounty', d: '+1 coin per raider', max: 2, c: 90 },
    { k: 'odds', name: 'Talent scouts', d: 'Better recruit odds', max: 3, c: 140 },
    { k: 'rich', name: 'Treasury might', d: '+0.5% damage per 100 coins held, per level (no limit)', max: 3, c: 200 }] },
  { n: 'War', nodes: [
    { k: 'train', name: 'Drill yard', d: '+3% damage for all', max: 5, c: 40 },
    { k: 'boost', name: 'Battle cry', d: 'All defenders deal +4% damage per level', max: 3, c: 90 },
    { k: 'boss', name: 'Watchtower', d: '+5s boss timer', max: 2, c: 160 },
    { k: 'stand', name: 'Last stand', d: '+6% damage while 50+ raiders are on the road', max: 3, c: 200 }] },
  { n: 'Fortune', nodes: [
    { k: 'gems', name: 'Treasure vault', d: '+1 starting gem', max: 3, c: 40 },
    { k: 'luck', name: 'Lucky wheel', d: '+3% roulette chance', max: 3, c: 90 },
    { k: 'myth', name: 'Elite forge', d: '+10% Mythic damage', max: 3, c: 160 }] },
  { n: 'Arsenal', nodes: [
    { k: 'melee', name: 'Blade hall', d: '+4% melee damage', max: 5, c: 50 },
    { k: 'ranged', name: 'Firing range', d: '+4% ranged damage', max: 5, c: 50 },
    { k: 'stunx', name: 'Shock drills', d: 'Stuns and freezes last 10% longer', max: 3, c: 140 },
    { k: 'spdmg', name: 'Secret techniques', d: 'Special skills deal +8% damage', max: 3, c: 200 }] },
  { n: 'Command', nodes: [
    { k: 'gauge', name: 'War banners', d: 'Ultimates charge 6% faster', max: 3, c: 60 },
    { k: 'crit', name: 'Sharp eyes', d: '+2% chance for any hit to deal 2×', max: 3, c: 100 },
    { k: 'slow', name: 'Caltrops', d: 'Raiders walk 3% slower', max: 3, c: 150 },
    { k: 'bossdmg', name: 'Giant hunters', d: '+6% damage to bosses', max: 3, c: 200 }] }
];
const ROWGATE = [-1, 0, 1, 2];               // fort tree row 2 opens after Oasis Gate, row 3 after Dune Road, row 4 after Rock Canyon
const BUYGATE = [-1, -1, 0, 0, 0, 1];         // Rare, Epic and Legendary units after Oasis Gate; Mythic gates stay separate
const gateOf = u => u.tier === MYTH ? mythicGateMap(u.id) : BUYGATE[u.tier];
const acctLv = () => levelInfo(prog.xp).lv;
// open: the map is cleared or the account level reached. Locked text names both ways in.
const gateOpen = u => { const m = MYTHIC_GATE[u.id]; return m ? cleared(m[0]) || acctLv() >= m[1] : cleared(gateOf(u)); };
const gateName = u => { const m = MYTHIC_GATE[u.id]; return m ? LEVELS[m[0]].name + ' or Lv ' + m[1] : LEVELS[gateOf(u)].name; };
// the short form on an Armory card (the full name stays in the tooltip and the unit sheet)
const gateShort = u => { const m = MYTHIC_GATE[u.id]; return m ? 'Beat map ' + (m[0] + 1) + '<br>or Lv ' + m[1] : 'Beat map ' + (gateOf(u) + 1); };
const isRarityFree = u => u.tier >= 2 && u.tier < MYTH;
const REFUND_MS = 3 * 24 * 3600 * 1000;
const isGemBuy = u => MYTHIC_ORB_COST[u.id] != null;
const MYTHIC_IDS = orderMythicIds(Array.from(new Set(RECIPES.map(r => r.m).concat(['keeper', 'tridragon']))));
const MYTHIC_RECIPES = MYTHIC_IDS.map(id => RECIPES.find(r => r.m === id)).filter(Boolean);
const refundLeft = () => Math.max(0, (prog.refundAt || 0) + REFUND_MS - Date.now());
const fmtLeft = ms => { const h = Math.ceil(ms / 3600000); return h >= 24 ? Math.floor(h / 24) + 'd ' + (h % 24) + 'h' : h + 'h'; };
// gem sources: wave goals (once per level), first clears, a small daily bonus and achievements
const FCG = [10, 15, 20, 30, 40, 60, 80, 100];
const DAILY_G = 2, DAILY_WAVE = 15;
const ACH = [
  { k: 'smith', n: 'Mythic Smith', d: 'Forge a Mythic in battle', g: 5 },
  { k: 'rock', n: 'Rock Breaker', d: 'Defeat a stone boss', g: 5 },
  { k: 'gold', n: 'Golden Pick', d: 'Win a Legendary from a break pick', g: 5 },
  { k: 'gift', n: 'Good Friend', d: 'Send a gift in team play', g: 3 },
  { k: 'full', n: 'Full House', d: 'Have 3 Mythics on the field at once', g: 10 },
  { k: 'team', n: 'Team Victory', d: 'Clear any level in team play', g: 10 },
  { k: 'dodge', n: 'Untouchable', d: 'Dodge 10 red doom tiles', g: 10, need: 10 },
  { k: 'w100', n: 'Century', d: 'Reach wave 100 on any level', g: 25 }
];
// Mythics still require the previous unit in their family; lower rarities unlock together after Oasis Gate.
const prevInFam = u => { const f = FAMILIES.find(f => f.k === u.fam); if (!f) return null; const k = f.ids.indexOf(u.id); return k > 0 ? f.ids[k - 1] : null; };
const UCOST = [20, 0, 35, 60, 100, 150];   // star cost to level up grows steeply: base × level^1.5
const upCostStars = (u, lv) => Math.round(UCOST[u.tier] * Math.pow(lv, 1.5) / 5) * 5;
function foeMix(li) { const all = FOE_CLASS[li].flat(), f = all.filter(x => x === 'f').length; return (f === all.length ? '<span class="foe f">fruits, resist Special</span>, bring Physical' : f === 0 ? '<span class="foe v">vegetables, resist Physical</span>, bring Special' : '<span class="foe f">fruits</span> and <span class="foe v">vegetables</span>, bring both') + ', plus slow <span class="foe r">stones</span>'; }
function foePill(li) { const all = FOE_CLASS[li].flat(), f = all.filter(x => x === 'f').length; return f === all.length ? '<span class="lpill lp-f">Fruits</span>' : f === 0 ? '<span class="lpill lp-v">Veggies</span>' : '<span class="lpill lp-m">Mixed</span>'; }
const REC = ['Common defenders around Lv 4', 'Rares and Epics around Lv 5', 'Legendaries and Mythics around Lv 7', 'Everything at Lv 10', 'Everything maxed, plus luck', 'Nearly impossible for now', 'Nearly impossible for now', 'Nearly impossible for now'];
const MS = [10, 20, 30, 40, 50, 60, 80], MSG = { 10: 2, 20: 3, 30: 4, 40: 5, 50: 8, 60: 12, 80: 20 };
const msGems = (li, m) => Math.round(MSG[m] * (1 + 0.4 * li));
const msLeft = li => MS.filter(m => m <= LEVELS[li].waves && !prog.ms[li + ':' + m]).reduce((a, m) => a + msGems(li, m), 0) + (prog.fc[li] ? 0 : FCG[li]);
const msLine = li => { const n = msLeft(li); return n ? n + ' orbs still to earn here' : 'all orbs earned ✓'; };
const cleared = li => li < 0 || prog.best[li] === 'W';
const owned = id => prog.own.includes(id);
const ulvl = u => prog.lv[u.lvId || u.id] || 1;
// gems for goals already reached before gems existed
(function retroGems() { let n = 0; LEVELS.forEach((L, i) => { const b = prog.best[i], w = b === 'W' ? L.waves : (b | 0); MS.forEach(m => { if (m <= L.waves && w >= m && !prog.ms[i + ':' + m]) { prog.ms[i + ':' + m] = 1; n += msGems(i, m); } }); if (b === 'W' && !prog.fc[i]) { prog.fc[i] = 1; n += FCG[i]; } }); if (n) { prog.gems += n; save(); setTimeout(() => toast('+' + n + ' orbs from your past battles'), 900); } })();

// Team battles: the stacked fields fill the stage, so a panel would lie over someone's field. Panels open on the side
// away from your own field (above it or below it, whichever has more room), so your defenders always stay in view.
function placePanels() {
  const st = $('stage'), G = Shared.G;
  if (!G || !G.team || !cv._s) {
    // solo: panels sit in the sky above the board. On a small phone that sky is too low for them, so they open over the
    // buttons at the bottom instead (close the panel to use the buttons again): the board itself is never covered.
    st.classList.remove('shb');
    const free = st.clientHeight - cv.offsetHeight - 18, ctl = $('ctl'), over = TEAMN === 1 && free < 215 && ctl && ctl.offsetHeight > 0;
    st.classList.toggle('shc', !!over);
    if (over) { const r = ctl.getBoundingClientRect(); st.style.setProperty('--shL', r.left + 'px'); st.style.setProperty('--shW', r.width + 'px'); st.style.setProperty('--shBot', Math.max(4, innerHeight - r.bottom + 4) + 'px'); const cr = cv.getBoundingClientRect(), lastRow = G && G.cells.length ? cr.top + (cellCenter(G.cells.length - 1)[1] + CH / 2) * cv._s : cr.bottom;   // never over a tile
      st.style.setProperty('--shH', Math.round(Math.max(r.height, r.bottom - lastRow - 4)) + 'px'); }
    else st.style.setProperty('--shH', Math.max(120, free) + 'px');
    return;
  }
  st.classList.remove('shc');
  const z = G.zone(G.me || 0); if (!z.length) return;
  let y0 = Infinity, y1 = -Infinity; for (const i of z) { const y = cellCenter(i)[1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = cv._s, top = cv.offsetTop + (y0 - CH / 2 - 6) * s, bot = cv.offsetTop + (y1 + CH / 2 + 6) * s;
  const above = top - 8, below = st.clientHeight - bot - 8, down = below > above;
  st.classList.toggle('shb', down); st.style.setProperty('--shH', Math.max(120, down ? below : above) + 'px');
}
// Optional (Settings / pause): "Team board: Big". The stacked team fields fill the screen width instead of shrinking to
// fit the height, so the tiles stay finger-sized on small phones; drag on empty ground (or use the mouse wheel) to scroll.
// null: not chosen yet, so zoomed from four players on and whole map below
let bigBoard = (() => { try { const v = localStorage.getItem('qala-bigboard'); return v === '1' ? true : v === '0' ? false : null; } catch (e) { return null; } })();
const zoomed = () => bigBoard == null ? TEAMN > 2 : bigBoard;
const PAN = { on: false, g: null, x: 0, maxX: 0, x0: 0, px0: 0, y: 0, max: 0, id: -1, y0: 0, p0: 0, moved: false, ev: null, told: false };
function bbLabels() {
  for (const id of ['bbM', 'bbP']) { const b = $(id); if (b) b.textContent = 'Team board: ' + (zoomed() ? 'Big (drag to scroll)' : 'Fit to screen'); }
  const v = $('bView'); if (v) { v.textContent = zoomed() ? 'Whole map' : 'My field'; v.setAttribute('aria-pressed', String(!zoomed())); }
}
// on the board itself, always in reach of a thumb: your field (zoomed) or the whole map. Team battles only (CSS).
{ const vb = document.createElement('button'); vb.id = 'bView'; vb.className = 'tview'; vb.setAttribute('aria-label', 'Switch between your field and the whole map'); $('stage').appendChild(vb);
  vb.onclick = () => { bigBoard = !zoomed(); try { localStorage.setItem('qala-bigboard', bigBoard ? '1' : '0'); } catch (er) { console.warn('[board] could not save the setting', er); } bbLabels(); PAN.y = -1; fit(); }; }
window.addEventListener('qala:teambar', () => bbLabels());   // the team bar was drawn again: name its view button
for (const id of ['bbM', 'bbP']) $(id).onclick = () => { bigBoard = !zoomed(); try { localStorage.setItem('qala-bigboard', bigBoard ? '1' : '0'); } catch (e) { console.warn('[board] could not save the setting', e); } bbLabels(); PAN.y = -1; fit(); };
bbLabels();
/** scroll the big board to one player's field */
function panTo(p) {
  const G = Shared.G, z = G && G.team ? G.zone(p) : []; if (!PAN.on || !z.length) return;
  PAN.y = (cellCenter(z[0])[1] + cellCenter(z[z.length - 1])[1]) / 2 * cv._s - $('stage').clientHeight / 2;
  PAN.x = (cellCenter(z[0])[0] + cellCenter(z[z.length - 1])[0]) / 2 * cv._s - ($('stage').clientWidth - 16) / 2; applyPan();
}
$('teamBar').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (b) panTo(+b.dataset.f);
});
/** a height on the board at this share of what is on screen (the big board shows only a part of it) */
const viewY = q => PAN.on ? (PAN.y + ($('stage').clientHeight - 16) * q) / cv._s : H * q;
const viewX = q => PAN.on && PAN.maxX > 0 ? (PAN.x + ($('stage').clientWidth - 16) * q) / cv._s : W * q;
function panHome() {   // centre your own field on the screen
  const G = Shared.G, st = $('stage'), z = G && G.team ? G.zone(G.me || 0) : [];
  PAN.g = G; PAN.x = z.length ? (cellCenter(z[0])[0] + cellCenter(z[z.length - 1])[0]) / 2 * cv._s - (st.clientWidth - 16) / 2 : 0;
  PAN.y = z.length ? (cellCenter(z[0])[1] + cellCenter(z[z.length - 1])[1]) / 2 * cv._s - st.clientHeight / 2 : 0;
  if (!PAN.told && G && G.team) { PAN.told = true; setTimeout(() => toast('Drag empty ground to look around, tap a name to see that field, or Whole map to see everything'), 600); }
  applyPan();
}
function applyPan() {
  const st = $('stage');
  if (!PAN.on) { cv.style.position = ''; cv.style.top = ''; cv.style.left = ''; }
  else { PAN.y = Math.max(0, Math.min(PAN.max, PAN.y)); PAN.x = Math.max(0, Math.min(PAN.maxX, PAN.x)); cv.style.position = 'absolute'; cv.style.top = (8 - PAN.y) + 'px'; cv.style.left = (PAN.maxX > 0 ? 8 - PAN.x : Math.round((st.clientWidth - cv.offsetWidth) / 2)) + 'px'; }
  st.classList.toggle('vzoom', PAN.on);   // zoomed, the board fills the top: the view button goes below it; whole map: above
  if (typeof HD !== 'undefined' && HD.ready) { HD.el.style.top = cv.offsetTop + 'px'; HD.el.style.left = cv.offsetLeft + 'px'; }
  placePanels();
}
// place a panel each time one opens (the buttons and the board may have moved since the last fit)
if (typeof MutationObserver !== 'undefined') { const mo = new MutationObserver(ms => { if (ms.some(m => m.target.classList.contains('on'))) placePanels(); }); for (const id of ['sel', 'roul', 'upg', 'forge', 'brk']) mo.observe($(id), { attributes: true, attributeFilter: ['class'] }); }
function fit() {
  const st = $('stage'), aw = st.clientWidth - 16, ah = st.clientHeight - 16;
  // four and more fields would shrink to postage stamps on one screen: there the board is always big, and scrolls
  const fw = SQUARE ? W / 2 + P0 : W;   // the width to fill when zoomed: one field and its road (the square is two wide)
  const big = zoomed() && TEAMN > 1 && aw / fw > Math.min(aw / W, ah / H) * 1.08;   // only when it really makes the tiles bigger than the whole board would
  // keep room above the board for the info sheets so the field always stays visible
  // team: the stacked fields are tall, so they fill the whole stage (the info sheets lie over the board)
  const s = big ? aw / fw : TEAMN > 1 ? Math.max(0.3, Math.min(aw / W, ah / H)) : Math.max(0.5, Math.max(Math.min(aw / W, (ah - 150) / H), Math.min(aw / W, ah / H) * 0.72));
  const free = st.clientHeight - H * s - 18;
  st.style.setProperty('--shH', Math.max(120, free) + 'px'); st.style.setProperty('--toastY', Math.max(8, free - 44) + 'px');
  dpr = Math.min(window.devicePixelRatio || 1, 2);   // above 2× the extra pixels cost a lot of battery and look the same on a phone
  cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px';
  cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr);
  cv._s = s; st.style.setProperty('--boardH', H * s + 'px'); Shared.boardCv = null;
  const wasOn = PAN.on; PAN.on = big; PAN.max = Math.max(0, H * s - (st.clientHeight - 16)); PAN.maxX = big ? Math.max(0, W * s - aw) : 0;
  if (big && (!wasOn || PAN.y < 0)) panHome(); else applyPan();
  if (typeof HD !== 'undefined') requestAnimationFrame(() => HD.fit());
}
window.addEventListener('resize', () => { fit(); Shared.boardCv = null; });
// the stage can change size without a window resize (the team bar wraps, panels open): fit the board again
if (window.ResizeObserver) { let sz = ''; new ResizeObserver(() => { const st = $('stage'), k = st.clientWidth + 'x' + st.clientHeight; if (k !== sz) { sz = k; fit(); Shared.boardCv = null; } }).observe($('stage')); }
let rfArm = null;
function confirmRefund(u, back) {
  if (rfArm && rfArm.id === u.id && Date.now() - rfArm.t < 4000) { rfArm = null; return true; }
  rfArm = { id: u.id, t: Date.now() }; toast('Tap Refund again to give back ' + u.name);
  return false;
}
function gainGems(n, why) { if (!n) return; prog.gems += n; if (Shared.G) Shared.G._msG = (Shared.G._msG || 0) + n; save(); toast(why + ' · +' + n + ' orbs'); }
function award(k) { const a = ACH.find(x => x.k === k); if (!a || prog.ach[k]) return; prog.ach[k] = 1; gainGems(a.g, 'Achievement: ' + a.n); }
function renderGems() {
  const row = (txt, g, done) => `<div class="gr ${done ? 'done' : ''}"><span>${txt}</span><b>${done ? '✓' : '+' + g + ' ●'}</b></div>`;
  const dl = prog.daily.day === PLAYS.today() ? prog.daily : {};
  let h = `<p class="orbsum">Earn orbs here and spend them on Mythics in the Defenders tab.${refundLeft() ? ' Next Mythic refund in ' + fmtLeft(refundLeft()) + '.' : ''}</p>`;   // the rules are in "How the Armory works"
  h += '<h3>Daily bonus</h3>' + row('First battle today that reaches wave ' + DAILY_WAVE, DAILY_G, dl.solo) + row('First team battle today that reaches wave ' + DAILY_WAVE, DAILY_G, dl.team);
  h += '<h3>Achievements</h3>' + ACH.map(a => row(`<b style="color:var(--ink)">${a.n}</b> · ${a.d}${a.need && !prog.ach[a.k] ? ' (' + Math.min(prog.dodges, a.need) + '/' + a.need + ')' : ''}`, a.g, prog.ach[a.k])).join('');
  h += '<h3>Wave goals and first clears</h3><p>Once per level: the first time you reach each wave, and the first time you clear it.</p>' + LEVELS.map((L, i) => i >= prog.unlocked ? '' : `<p><b>${esc(L.name)}</b>: ` + MS.filter(m => m <= L.waves).map(m => prog.ms[i + ':' + m] ? 'wave ' + m + ' ✓' : 'wave ' + m + ' +' + msGems(i, m)).join(' · ') + ' · clear ' + (prog.fc[i] ? '✓' : '+' + FCG[i]) + '</p>').join('');
  $('gems').innerHTML = h;
}
function renderTeamRec() {
  const rows = LEVELS.map((L, i) => { const r = prog.trec[i]; return r ? `<div><b>${esc(L.name)}</b> · ${r.won ? 'Cleared!' : 'Wave ' + r.w} · ${esc(r.names.join(', '))} · ${esc(r.d)}</div>` : ''; }).join('');
  $('tmRec').innerHTML = '<h3>Team records</h3>' + (rows || '<div>No team battles yet. Your best team result on each level shows here.</div>');
}
function show(id) { if (id === 'team') renderTeamRec(); for (const o of ['menu', 'end', 'pause', 'armory', 'team', 'acct', 'maps', 'setOv', 'blog']) $(o).classList.toggle('on', o === id); Tutorial.sync(Shared.G); }
// the start screen only holds the courtyard and your level: Battle opens the map list, the gear opens the settings
$('openMaps').onclick = () => show('maps'); $('mapsX').onclick = () => menu();
$('openSet').onclick = () => show('setOv'); $('setX').onclick = () => menu();
if ($('tutReplay')) $('tutReplay').onclick = () => { menu(); Tutorial.replay(); };
$('aLvl').onclick = () => $('openAcct').click();   // tap your level bar: your account

/* ---------- menu ---------- */
function menu() {
  setTheme(0);
  $('lvls').innerHTML = LEVELS.map((L, i) => {
    const lock = i + 1 > prog.unlocked, b = prog.best[i];
    const st = b === 'W' ? 'Cleared' : b ? 'Best wave ' + b : lock ? 'Locked' : 'New';
    return `<button class="lvl ${L.doom ? 'doom' : ''}" data-i="${i}" ${lock ? 'disabled' : ''}><span class="n">${i + 1}</span><span><b>${L.name}</b><span class="lvl-pills"><span class="lpill lp-w">${L.waves} Waves</span><span class="lpill lp-u">${L.units || 54} Units</span>${foePill(i)}${L.doom ? '<span class="lpill lp-doom">DOOM</span>' : ''}</span><small>Road cap ${L.cap} · ${foeMix(i)}${L.doom ? '<br><span class="foe d">Doom bosses: red tiles destroy defenders after 3s</span>' : ''}<br><span class="hint">Hint: ${esc(L.hint || '')}</span><span class="lneed">Needs: ${REC[i]}<br>◆ ${msLine(i)}</span></small></span><span class="st">${st}</span></button>`;
  }).join('');
  $('mStars').textContent = prog.stars; renderPlays(); acctUI(); renderLevelBar();
  const sb = savedBattle(), rb = $('resumeB');
  rb.hidden = !sb; if (sb) rb.innerHTML = 'Continue battle · ' + esc(sb.raid ? 'Monthly Raid' : sb.rs ? 'Red Sands' : LEVELS[sb.li].name) + ' <small>wave ' + sb.w + '</small>';
  renderRS(); renderRaid(); renderWeekly();
  if (TEAMN !== 1) { setLayout(1); fit(); } document.body.classList.remove('teamplay'); if ($('teamBar')) $('teamBar').hidden = true;
  closeSheets(); show('menu');
}
$('lvls').addEventListener('click', e => { const b = e.target.closest('.lvl'); if (b && !b.disabled) start(+b.dataset.i); });
const hero = $('hero'), hctx = hero.getContext('2d');
// Pick up to 4 defenders from the player's owned roster for the living title scene
let menuCastKey = '', menuCast = [];
function getMenuCast() {
  const own = (prog && Array.isArray(prog.own) && prog.own.length) ? prog.own : STARTER;
  const key = own.length + ':' + own[own.length - 1];
  if (key === menuCastKey && menuCast.length) return menuCast;
  menuCastKey = key;
  const valid = own.filter(id => UIDX(id) >= 0 && UNITS[UIDX(id)] && !UNITS[UIDX(id)].summon);
  // Show a lively mix: include the player's strongest/newest unlocked defenders alongside a classic vanguard
  const sorted = valid.slice().sort((a, b) => (UNITS[UIDX(b)].tier - UNITS[UIDX(a)].tier) || (valid.indexOf(b) - valid.indexOf(a)));
  const pick = [];
  for (const id of sorted) {
    if (pick.length >= 4) break;
    if (!pick.includes(id)) pick.push(id);
  }
  for (const fb of ['sword', 'musket', 'golem', 'dragon']) {
    if (pick.length >= 4) break;
    if (UIDX(fb) >= 0 && !pick.includes(fb)) pick.push(fb);
  }
  // Put melee defenders toward the front (right side of the defending line) and ranged behind
  pick.sort((a, b) => (UNITS[UIDX(a)].melee ? 1 : 0) - (UNITS[UIDX(b)].melee ? 1 : 0));
  menuCast = pick;
  return menuCast;
}
function drawMenuArt(t) {
  const w = hero.clientWidth || 400, h = hero.clientHeight || 164, r = Math.min(2, window.devicePixelRatio || 1);
  const pw = Math.round(w * r), ph = Math.round(h * r);
  if (hero.width !== pw || hero.height !== ph) { hero.width = pw; hero.height = ph; }
  hctx.setTransform(r, 0, 0, r, 0, 0);
  hctx.clearRect(0, 0, w, h);

  // 1. Warm golden-hour sunset sky gradient
  const sky = hctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, '#172947');
  sky.addColorStop(0.32, '#5c3c63');
  sky.addColorStop(0.64, '#d96e43');
  sky.addColorStop(0.88, '#f6b35c');
  sky.addColorStop(1, '#ffe09b');
  hctx.fillStyle = sky;
  hctx.fillRect(0, 0, w, h);

  // Subtle twilight stars high in the sky
  hctx.fillStyle = '#fff6d6';
  for (let s = 0; s < 10; s++) {
    const sx = ((s * 67 + 23) % (w - 20)) + 10;
    const sy = 8 + ((s * 29) % 34);
    hctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.1 + s * 1.7));
    hctx.beginPath(); hctx.arc(sx, sy, s % 3 === 0 ? 1.2 : 0.85, 0, 7); hctx.fill();
  }
  hctx.globalAlpha = 1;

  // 2. Glowing sun & warm pulsing halo
  const sunX = w * 0.74, sunY = h * 0.44;
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
  const halo = hctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 72 + pulse * 8);
  halo.addColorStop(0, 'rgba(255,248,205,.92)');
  halo.addColorStop(0.28, 'rgba(255,210,115,.55)');
  halo.addColorStop(0.65, 'rgba(240,126,64,.18)');
  halo.addColorStop(1, 'rgba(240,126,64,0)');
  hctx.fillStyle = halo;
  hctx.beginPath(); hctx.arc(sunX, sunY, 80, 0, 7); hctx.fill();
  hctx.fillStyle = '#fff3c4';
  hctx.beginPath(); hctx.arc(sunX, sunY, 20, 0, 7); hctx.fill();

  // 3. Drifting sunset clouds
  for (let c = 0; c < 4; c++) {
    const spd = 4.5 + c * 2.1;
    const cw = 46 + (c % 2) * 18;
    const cx = ((c * 118 + t * spd) % (w + cw * 2)) - cw;
    const cy = 22 + (c % 3) * 15;
    hctx.fillStyle = 'rgba(255,214,162,.24)';
    hctx.beginPath();
    hctx.ellipse(cx, cy, cw * 0.5, 6.5, 0, 0, 7);
    hctx.ellipse(cx + cw * 0.22, cy - 3.5, cw * 0.3, 6, 0, 0, 7);
    hctx.ellipse(cx - cw * 0.2, cy - 2, cw * 0.26, 5, 0, 0, 7);
    hctx.fill();
    hctx.fillStyle = 'rgba(255,240,196,.28)';
    hctx.beginPath();
    hctx.ellipse(cx + 3, cy + 2.5, cw * 0.42, 3, 0, 0, 7);
    hctx.fill();
  }

  // 4. Layered desert dunes
  const dune = (y0, amp, freq, phase, col) => {
    hctx.fillStyle = col;
    hctx.beginPath();
    hctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const y = y0 + Math.sin(x * freq + phase) * amp + Math.cos(x * freq * 0.55 + phase * 1.3) * (amp * 0.45);
      hctx.lineTo(x, y);
    }
    hctx.lineTo(w, h);
    hctx.closePath();
    hctx.fill();
  };
  dune(h * 0.57, 9, 0.014, 0.4, '#c77245');
  dune(h * 0.65, 8, 0.017, 2.2, '#a85732');

  // 5. Qal'a mudbrick fortress silhouette with fluttering desert banners
  const fx = Math.max(18, w * 0.08), fy = h * 0.62;
  hctx.save();
  // Main curtain wall & towers
  hctx.fillStyle = '#5e2f20';
  hctx.fillRect(fx, fy - 24, 96, 30);
  // Left watchtower
  hctx.fillRect(fx - 8, fy - 38, 22, 44);
  // Right watchtower
  hctx.fillRect(fx + 82, fy - 34, 20, 40);
  // Central bastion & dome
  hctx.fillRect(fx + 30, fy - 42, 34, 48);
  hctx.beginPath();
  hctx.arc(fx + 47, fy - 42, 14, Math.PI, 0);
  hctx.fill();
  // Spire tip
  hctx.fillRect(fx + 46, fy - 62, 2, 8);
  // Crenellations (merlons)
  for (let m = 0; m < 10; m++) hctx.fillRect(fx + 2 + m * 9.5, fy - 28, 5, 4);
  for (let m = 0; m < 3; m++) hctx.fillRect(fx - 7 + m * 7.5, fy - 42, 4.5, 4);
  for (let m = 0; m < 3; m++) hctx.fillRect(fx + 83 + m * 6.8, fy - 38, 4, 4);
  // Warm sunlit rim on right edge of fortress
  hctx.fillStyle = 'rgba(255,196,118,.28)';
  hctx.fillRect(fx + 61, fy - 42, 3, 42);
  hctx.fillRect(fx + 99, fy - 34, 3, 34);
  hctx.fillRect(fx + 11, fy - 38, 3, 38);
  // Flickering arched windows / braziers
  const flick = 0.72 + 0.28 * Math.sin(t * 9.5);
  hctx.fillStyle = `rgba(255,210,110,${flick.toFixed(2)})`;
  for (const [wx, wy] of [[fx + 1, fy - 28], [fx + 44, fy - 31], [fx + 49, fy - 31], [fx + 90, fy - 25]]) {
    hctx.beginPath(); hctx.arc(wx + 1.5, wy, 2.2, Math.PI, 0); hctx.lineTo(wx + 3.7, wy + 5); hctx.lineTo(wx - 0.7, wy + 5); hctx.closePath(); hctx.fill();
  }
  // Fluttering desert banners on the two watchtowers
  const drawBanner = (bx, by, col, ph) => {
    hctx.strokeStyle = '#3a1d12'; hctx.lineWidth = 1.4;
    hctx.beginPath(); hctx.moveTo(bx, by); hctx.lineTo(bx, by - 16); hctx.stroke();
    const w1 = Math.sin(t * 5.2 + ph) * 2.4;
    const w2 = Math.sin(t * 5.2 + ph - 1.2) * 3.4;
    hctx.fillStyle = col;
    hctx.beginPath();
    hctx.moveTo(bx, by - 15.5);
    hctx.quadraticCurveTo(bx + 7, by - 14 + w1, bx + 15, by - 12.5 + w2);
    hctx.lineTo(bx + 12, by - 10 + w2 * 0.8);
    hctx.quadraticCurveTo(bx + 6, by - 9.5 + w1, bx, by - 8.5);
    hctx.closePath();
    hctx.fill();
  };
  drawBanner(fx + 3, fy - 42, '#e4572e', 0);
  drawBanner(fx + 92, fy - 38, '#239a9b', 1.8);
  hctx.restore();

  // Foreground dune slope
  dune(h * 0.72, 5, 0.02, 4.1, '#8c4424');

  // 6. Lively foreground sand & cobble road
  const roadY = h - 46;
  const roadG = hctx.createLinearGradient(0, roadY, 0, h);
  roadG.addColorStop(0, '#c89456');
  roadG.addColorStop(0.22, '#e4be7e');
  roadG.addColorStop(0.82, '#cfa161');
  roadG.addColorStop(1, '#9f6e3a');
  hctx.fillStyle = roadG;
  hctx.fillRect(0, roadY, w, h - roadY);
  // Road border stones
  hctx.fillStyle = '#8b5c2e';
  hctx.fillRect(0, roadY, w, 3);
  hctx.fillStyle = 'rgba(255,244,210,.26)';
  hctx.fillRect(0, roadY + 3, w, 1.5);
  for (let st = 0; st < w; st += 26) {
    hctx.fillStyle = 'rgba(120,76,34,.22)';
    hctx.beginPath(); hctx.roundRect(st + 4, roadY + 12 + (st % 52 === 0 ? 0 : 12), 14, 7, 3); hctx.fill();
  }

  // 7. Approaching raiders marching from the right
  const foes = [[0, 0], [0, 1], [1, 0], [2, 0], [3, 1]];
  const marchSpan = w * 0.46;
  const frontX = w * 0.56;
  const foePos = foes.map(([kind, v], k) => {
    const cycle = ((t * 0.14 + k / foes.length) % 1);
    const wx = w + 16 - cycle * (marchSpan + 24);
    const wy = roadY + 21 + (k % 2 === 0 ? -4 : 6);
    const hitPhase = (t * 2.2 + k * 0.9) % 1;
    const hitT = (wx < frontX + 68 && hitPhase < 0.18) ? 0.18 - hitPhase : 0;
    return { kind, v, wx, wy, hitT, k };
  });

  // 8. Owned roster defenders patrolling & attacking on the left half of the road
  const cast = getMenuCast();
  const castSpacing = Math.min(44, (w * 0.44) / Math.max(1, cast.length));
  const castStart = Math.max(24, w * 0.08);
  const unitPos = cast.map((id, k) => {
    const u = UNITS[UIDX(id)];
    const patrol = Math.sin(t * 1.5 + k * 1.4) * 4.5;
    const atkCycle = (t * (u.melee ? 1.5 : 1.15) + k * 0.73) % 1;
    const lunge = (u.melee && atkCycle < 0.22) ? Math.sin((atkCycle / 0.22) * Math.PI) * 7 : 0;
    const ux = castStart + k * castSpacing + patrol + lunge;
    const uy = roadY + 25 + (k % 2 === 0 ? -5 : 5);
    const atk = atkCycle < 0.26 ? (1 - atkCycle / 0.26) : 0;
    return { u, ux, uy, atk, atkCycle, k };
  });

  // Draw defenders
  for (const p of unitPos) {
    // Soft ground shadow
    hctx.fillStyle = 'rgba(43,29,18,.28)';
    hctx.beginPath(); hctx.ellipse(p.ux, p.uy + 2, 13, 4.2, 0, 0, 7); hctx.fill();
    drawUnit(hctx, p.u, p.ux, p.uy, p.u.tier === MYTH ? 0.78 : 0.92, {
      t: t + p.k * 0.5,
      ang: 0,
      a: p.atk,
      melee: p.u.melee
    });
    // Melee slash arc VFX
    if (p.u.melee && p.atk > 0.15) {
      hctx.save();
      hctx.translate(p.ux + 14, p.uy - 14);
      hctx.strokeStyle = p.u.tier >= 4 ? `rgba(255,190,70,${p.atk.toFixed(2)})` : `rgba(255,244,210,${p.atk.toFixed(2)})`;
      hctx.lineWidth = 2.6;
      hctx.lineCap = 'round';
      hctx.beginPath();
      hctx.arc(0, 0, 14, -0.95, 0.85);
      hctx.stroke();
      hctx.restore();
    }
  }

  // Draw approaching raiders (sorted by y)
  foePos.slice().sort((a, b) => a.wy - b.wy).forEach(f => {
    const rad = [8.5, 9.5, 10.5, 12][f.kind] || 9.5;
    hctx.fillStyle = 'rgba(43,29,18,.26)';
    hctx.beginPath(); hctx.ellipse(f.wx, f.wy + 3, rad * 0.95, 3.6, 0, 0, 7); hctx.fill();
    hctx.save();
    hctx.translate(f.wx - P0, (f.wy - rad * 0.75) - P0);
    drawEnemy(hctx, { d: 0, hp: 1, max: 1, kind: f.kind, v: f.v, boss: false, stunT: 0, slowT: 0, hitT: f.hitT, face: -1 }, t + f.k * 0.35);
    hctx.restore();
  });

  // 9. Projectile sparks flying from ranged/special defenders to raiders + impact bursts
  const leadFoe = foePos.reduce((best, f) => (!best || f.wx < best.wx) ? f : best, null);
  if (leadFoe) {
    for (const p of unitPos) {
      if (p.u.melee) continue;
      const progP = (p.atkCycle * 1.45) % 1;
      const sx = p.ux + 10, sy = p.uy - 17;
      const tx = Math.max(sx + 32, Math.min(w - 14, leadFoe.wx));
      const ty = leadFoe.wy - 10;
      const px = sx + (tx - sx) * progP;
      const py = sy + (ty - sy) * progP - Math.sin(progP * Math.PI) * 14;
      const col = p.u.dt === 's' ? '#7fd8ff' : p.u.tier >= 4 ? '#ff9f43' : '#ffe27a';
      hctx.save();
      // Glowing trail
      hctx.strokeStyle = col;
      hctx.globalAlpha = 0.55;
      hctx.lineWidth = 2;
      hctx.beginPath();
      hctx.moveTo(px - 8, py + 1.5);
      hctx.lineTo(px, py);
      hctx.stroke();
      // Spark head
      hctx.globalAlpha = 1;
      hctx.fillStyle = '#fff9e6';
      hctx.beginPath(); hctx.arc(px, py, 2.4, 0, 7); hctx.fill();
      // Impact burst near target
      if (progP > 0.86) {
        const b = (progP - 0.86) / 0.14;
        hctx.strokeStyle = col;
        hctx.globalAlpha = 1 - b;
        hctx.lineWidth = 1.6;
        hctx.beginPath(); hctx.arc(tx, ty, 3 + b * 10, 0, 7); hctx.stroke();
      }
      hctx.restore();
    }
  }

  // 10. Floating golden sand motes drifting on the desert breeze
  for (let m = 0; m < 20; m++) {
    const mx = ((m * 37.3 + t * (12 + (m % 5) * 4.5)) % (w + 16)) - 8;
    const my = 14 + ((m * 23.7 + Math.sin(t * 1.2 + m) * 10) % (h - 28));
    const ma = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.1 + m * 1.9));
    hctx.fillStyle = m % 3 === 0 ? `rgba(255,244,196,${ma.toFixed(2)})` : `rgba(255,208,118,${(ma * 0.85).toFixed(2)})`;
    hctx.beginPath(); hctx.arc(mx, my, m % 4 === 0 ? 1.7 : 1.1, 0, 7); hctx.fill();
  }
}

/* ---------- armory ---------- */
let tab = 'u';
function openArmory(from) { armFrom = from; renderArmory(); show('armory'); }
$('openArm').onclick = () => openArmory('menu');
$('eArm').onclick = () => openArmory('end');
$('aBack').onclick = () => armFrom === 'end' ? show('end') : menu();
$('tU').onclick = () => { tab = 'u'; renderArmory(); };
$('tT').onclick = () => { tab = 't'; renderArmory(); };
$('tG').onclick = () => { tab = 'g'; renderArmory(); };
function renderArmory() {
  $('aStars').textContent = prog.stars; $('aGems').textContent = prog.gems; $('aRed').textContent = ACCT.red; $('aRed').hidden = !ACCT.signedIn();
  $('gTrade').textContent = `Each regular Mythic costs 100 orbs; the Tri-Crown Dragon is team-only. You can refund one bought Mythic every 3 days${refundLeft() ? ' (next refund in ' + fmtLeft(refundLeft()) + ')' : ''}.`;
  $('tU').setAttribute('aria-selected', tab === 'u'); $('tT').setAttribute('aria-selected', tab === 't'); $('tG').setAttribute('aria-selected', tab === 'g');
  $('ulist').hidden = tab !== 'u'; $('tree').hidden = tab !== 't'; $('gems').hidden = tab !== 'g';
  if (tab === 'g') renderGems();
  if (tab === 'u') {
    const sections = FAMILIES.map(f => ({ h: `<h3 class="tierh fam-${f.k}"><i class="famdot"></i>${f.name} family${famRole(f)}</h3>`, ids: f.ids }))
      .concat([
        { h: `<h3 class="tierh myh">Mythics · unlock order</h3><p class="myp">Earlier progression gates and lower orb costs appear first. Recipes may need different rarities; team-only Mythics are listed last.</p>`, ids: MYTHIC_IDS.filter(id => !UNITS[UIDX(id)].team) },
        { h: `<h3 class="tierh myh">Team Mythic</h3><p class="myp">Only in 3-player team battles: when the three players hold the Sun, Crystal and Storm Dragon (one each), all three tap Triple Bond. The dragons fuse into one on the Dragon Perch in the middle of the map, at the average Armory level of the three. Limit Break dragons are never used.</p>`, ids: MYTHIC_IDS.filter(id => UNITS[UIDX(id)].team) }
      ]);
    // compact tile: picture, name, level and one small button; tapping it opens the full details
    const card = id => { const i = UIDX(id), u = UNITS[i];
      const T = TIERS[u.tier], has = owned(u.id), lv = ulvl(u), cost = upCostStars(u, lv);
      let btn;
      if (u.team) btn = '<button class="gate" disabled>Team only</button>';
      else if (u.raid && !has) btn = '<button class="gate" disabled title="Earned in the Monthly Raid">Monthly Raid</button>';
      else if (!has) {
        const pv = prevInFam(u);
        btn = !gateOpen(u) ? `<button class="gate" disabled title="Unlocks after ${gateName(u)}">${gateShort(u)}</button>` : pv && !owned(pv) ? `<button class="gate" disabled title="Own ${UNITS[UIDX(pv)].name} first">Own ${UNITS[UIDX(pv)].name.split(' ').pop()}</button>` : isRarityFree(u) ? `<button data-buy="${i}">Unlock · Free</button>` : isGemBuy(u) ? `<button data-buy="${i}" ${prog.gems < MYTHIC_ORB_COST[u.id] ? 'disabled' : ''}>${MYTHIC_ORB_COST[u.id]} ●</button>` : '<button class="gate" disabled>Not directly unlockable</button>';
      } else btn = `<button data-up="${i}" ${lv >= 10 || prog.stars < cost ? 'disabled' : ''}>${lv >= 10 ? 'MAX' : '▲ ' + cost + ' ★'}</button>`;
      return `<div class="ut ${has ? '' : 'locked'}" data-det="${i}" style="--tc:${T.color}" title="${u.name}">${hasLB(u.grow ? 'ink3' : u.id) ? '<span class="lbb" title="Has a Limit Break form">LB</span>' : ''}${has ? '' : '<span class="lkb" aria-label="Not owned"></span>'}<canvas width="128" height="144" data-u="${i}"></canvas><b class="${/^\S{10,}$/.test(u.name) ? 'ln' : ''}">${u.name}</b><small>${has ? 'Lv ' + lv : T.name}</small>${btn}</div>`; };
$('ulist').innerHTML = sections.map(s => s.h + s.ids.map(card).join('')).join('');
    for (const c of $('ulist').querySelectorAll('canvas')) {
      const g2 = c.getContext('2d'); g2.setTransform(2, 0, 0, 2, 0, 0);
      drawUnit(g2, UNITS[+c.dataset.u], 32, 66, UNITS[+c.dataset.u].tier === MYTH ? 0.95 : UNITS[+c.dataset.u].tier >= 4 ? 1.15 : 1.35, { t: 0, ang: 0, a: 0 });
    }
  } else {
    $('tree').innerHTML = TREE.map((br, bi) => `<div class="br"><h3>${br.n}</h3>${br.nodes.map((n, k) => {
      const lv = prog.pk[n.k] || 0, gate = !cleared(ROWGATE[k]), lock = gate || (k > 0 && !(prog.pk[br.nodes[k - 1].k] > 0)), cost = n.c * (lv + 1);
      const pips = Array.from({ length: n.max }, (_, j) => `<i class="${j < lv ? 'on' : ''}"></i>`).join('');
      const btn = lv >= n.max ? 'Maxed ✓' : gate ? '🔒 Beat map ' + (ROWGATE[k] + 1) : lock ? '🔒 Level the one above' : cost + ' ★';
      return `<div class="node ${lock ? 'lock' : ''} ${lv >= n.max ? 'max' : ''}"><b>${n.name}</b><small>${n.d}</small><div class="pips">${pips}</div><button data-pk="${bi}.${k}" ${gate ? `title="Unlocks after ${LEVELS[ROWGATE[k]].name}"` : ''} ${lv >= n.max || lock || prog.stars < cost ? 'disabled' : ''}>${btn}</button></div>`;
    }).join('')}</div>`).join('');
  }
}
const LB_WHEN = {
  jewel: 'the Crystal Dragon reaches level 10 during the battle',
  keeper: 'the Sword Keeper holds the Sun Sword',
  ink3: 'the Ink Titan has reabsorbed at least 2 Inklings',
  wanderer: 'the Sand King takes down 150 more marked raiders after transforming (250 total)',
  chef: 'all four Beast family defenders are in the Chef\'s pot (Fennec Fox, War Camel, Desert Lion and White Tiger), put in with a new tap skill, Into the Pot, from a neighbouring tile',
  blaze: 'Temper the Blade succeeds (neighbouring Blade defender + 1 battle gem; higher rarity = higher chance)',
  colossus: 'Fuel the Furnace reaches 10 Steam Pressure by feeding neighbouring Tech or Creature defenders',
  sundragon: '2 neighbouring Fire Dragons are absorbed via Dragon\'s Hearth',
  stormdrg: 'a neighbouring Storm Archer is fused via Storm Fusion',
  breaker: 'Pebble Golem, Lava Walker and Crystal Golem are all absorbed via Forge Hammer',
  falcon: '5 falcons are trained via Expand the Flock (5 battle gems each)',
  sat: 'all 4 touching tiles hold Tech defenders and Overload Uplink absorbs them',
  sunarch: '3 Solar Arrows are drawn via Draw the Golden Arrow (120 coins each, 30% chance)'
};
// the full action buttons (level up / buy / refund / why it's locked), shown in the details panel
function unitBtns(u, i) {
  const has = owned(u.id), lv = ulvl(u), cost = upCostStars(u, lv);
  if (u.team) return '<button class="gate" disabled>Team only: made by a Triple Bond of three dragons</button>';
  if (u.raid && !has) return '<button class="gate" disabled>Monthly Raid reward: play at least 3 raid battles in a month and help the community defeat the Raid Boss</button>';
  if (!has) {
    const g = gateOf(u), pv = prevInFam(u);
    return !gateOpen(u) ? `<button class="gate" disabled>${MYTHIC_GATE[u.id] ? 'Clear ' + LEVELS[MYTHIC_GATE[u.id][0]].name + ' or reach account level ' + MYTHIC_GATE[u.id][1] : 'Clear ' + LEVELS[g].name + ' to unlock'}</button>` : pv && !owned(pv) ? `<button class="gate" disabled>Own ${UNITS[UIDX(pv)].name} first</button>` : isRarityFree(u) ? `<button data-buy="${i}">Unlock · Free</button>` : isGemBuy(u) ? `<button data-buy="${i}" ${prog.gems < MYTHIC_ORB_COST[u.id] ? 'disabled' : ''}>Buy · ${MYTHIC_ORB_COST[u.id]} orbs ●${prog.gems < MYTHIC_ORB_COST[u.id] ? ' (you have ' + prog.gems + ')' : ''}</button>` : '<button class="gate" disabled>Not directly unlockable</button>';
  }
  let b = `<button data-up="${i}" ${lv >= 10 || prog.stars < cost ? 'disabled' : ''}>${lv >= 10 ? 'Max level' : 'Level up to ' + (lv + 1) + ' · ' + cost + ' stars'}</button>`;
  const refund = mythicRefundInfo(prog, u.id);
  if (refund) { const wait = refundLeft(); b += `<button class="rf" data-rf="${i}" ${wait ? 'disabled' : ''}>${wait ? 'Refund possible in ' + fmtLeft(wait) : 'Refund · get ' + refund.amount + ' ' + refund.currency + ' back'}</button>`; }
  return b;
}
// Forms: every shape a unit can take in battle (Sand King, the ink forms, the Crystal Dragon's levels, Limit Break),
// with full stats, abilities and what it takes to get there. Text only; anything better than the first form shows green.
function formsOf(u) {
  const F = [], base = u.lvId ? UNITS[UIDX(u.lvId)] : u;
  if (base.stack) {
    F.push({ n: base.name, u: base, m: 1, req: 'Starting form. Each marked raider defeated adds +' + +(base.stack.per * 100).toFixed(1) + '% damage' });
    F.push({ n: base.tfU.name, tf: 1, u: base.tfU, m: base.stack.tf, req: 'Defeat ' + base.stack.n + ' marked raiders in one battle, then pass the Crown Trial: land ' + CROWN.hits + ' hits on bosses. It then transforms for the rest of the battle' });
  } else if (base.grow) {
    F.push({ n: 'Ink Drop', u: UNITS[UIDX('ink1')], m: 1, req: 'Forged from its recipe' });
    F.push({ n: 'Ink Brute', u: UNITS[UIDX('ink2')], m: 1, req: 'Tap Merge with a second Ink Drop' });
    F.push({ n: 'Ink Titan', u: UNITS[UIDX('ink3')], m: 1, req: 'Tap Merge with a second Ink Brute' });
    F.push({ n: 'Inkling', u: UNITS[UIDX('inkling')], m: 1, req: 'Spawned by the Ink Titan, with 30% of its attack' });
  } else if (base.gl) {
    for (const L of [1, 3, 6, 9, 10]) F.push({ n: 'Lv ' + L, lv: L, u: base.glU[glStage(L - 1)], m: base.gl.mul[L - 1], req: L === 1 ? 'Starting form' : 'Feed it battle gems up to Lv ' + L + '. A failed try sends it back to Lv 1' });
  } else F.push({ n: base.name, u: base, m: 1, req: 'Normal form' });
  const lbId = base.grow ? 'ink3' : base.id;
  if (hasLB(lbId) && LB_UNIT[lbId] && UIDX(LB_UNIT[lbId]) >= 0) { const L = UNITS[UIDX(LB_UNIT[lbId])]; F.push({ n: L.name, lb: lbId, u: L, m: 1, req: 'Limit Break: ' + (LB_WHEN[lbId] || '') + '. Unlock: Armory level 10 and 50 red orbs' }); }
  return F.length > 1 ? F : [];
}
function formCard(F, k, lv) {
  const f = F[k], b = F[0], ref = UNITS[UIDX(f.u.id)] || b.u, u = f.u.dt ? f.u : { ...f.u, dt: ref.dt, cc: ref.cc }, up = (a, z) => a > z * 1.001 ? ' class="up"' : '';
  const dmg = u.dmg * f.m * unitLvMult(u, lv), dmg0 = b.u.dmg * b.m * unitLvMult(b.u, lv);
  const ab = [['sp', 'Skill', u.sp], ['pas', 'Passive', u.pas], ['ult', 'Ultimate', u.ult], ['act', 'Tap skill', u.act], ['act', 'Tap skill', u.lbAct]].filter(r => r[2])
    .map(([sl, tag, a]) => `<div class="lbk"><img src="${iconURL(u.lbOf ? u.id : (u.lvId || u.id), sl)}" alt=""><div><i>${tag}</i> <b>${esc(a.n)}</b>: ${esc(a.d)}.${limTags(abilityLimits(u, sl, a))}</div></div>`).join('');
  return `<div class="fhd"><canvas id="udFP" width="168" height="168"></canvas><small class="freq">${esc(f.req)}.</small></div>
    <div class="stt"><div><small>Damage / hit</small><b${up(dmg, dmg0)}>${fmtN(dmg)}</b></div><div><small>Attacks / s</small><b${up(u.rate, b.u.rate)}>${u.rate.toFixed(2)}</b></div><div><small>Reach</small><b${up(u.range, b.u.range)}>${reachW(u)}</b></div><div><small>Area</small><b${up(u.splash || 0, b.u.splash || 0)}>${u.splash ? u.splash : 'single'}</b></div></div>
    <small>${dtTag(u)}${ccTag(u)} ${vsTag(u)} ${roleTag(u)}</small>${ab}`;
}
// the picture of one form: the Sand King and Limit Break forms have their own designs
function paintForm(f) {
  const cv = $('udFP'); if (!cv) return; const g = cv.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 84, 84);
  if (f.lb) { g.save(); g.translate(42, 42); g.scale(0.62, 0.62); g.translate(-110, -105); g.shadowColor = 'rgba(255,40,40,.9)'; g.shadowBlur = 18;
    const B = UNITS[UIDX(f.lb)]; drawLBPreview(g, B, 110, 118, { t: 1.3, ang: 0, a: 0, melee: B.melee, sp: 0, ult: 0, ...(LB_FORMS[f.lb] || {}).base }); g.restore(); return; }
  if (f.lv) { g.save(); g.translate(42, 80); g.scale(1.35, 1.35); drawGroup(g, UNITS[UIDX(f.u.id)], 1, 0, -22, { t: 0.4, ang: 0, a: 0, lv: f.lv }); g.restore(); return; }   // Crystal Dragon: its size and level effects as on the board
  const u = f.tf ? { ...f.u, id: f.u.id + '_tf' } : f.u;
  drawUnit(g, u, 42, 80, u.tier === MYTH ? 1.15 : 1.5, { t: 0, ang: 0, a: 0, tf: f.tf, lv: f.lv || 1 });
}
// Armory level road: a 10-step bar with what each level unlocks for this unit (pure display; the rules live in src/core)
function levelRoad(u, lv) {
  const M = {}, add = (l, t) => (M[l] = M[l] || []).push(t), P = u.pas, lbId = u.grow ? 'ink3' : u.id;
  if (P && (P.k === 'coinhit' || P.k === 'crackhit')) [3, 6, 9].forEach((l, k) => add(l, esc(P.n) + ': every ' + P.every[k + 1] + ' hits, ' + (P.k === 'coinhit' ? P.v[k + 1] + ' coins' : '+' + Math.round(P.v[k + 1] * 100) + '% damage taken')));
  if (u.sp) { add(5, esc(u.sp.n) + ' triggers 1.5× more often'); add(10, esc(u.sp.n) + ' twice as strong'); }
  if (u.ult) add(10, esc(u.ult.n) + ' gauge fills 25% faster');
  if (u.tier === MYTH && hasLB(lbId) && LB_UNIT[lbId]) add(10, 'Limit Break can be unlocked (50 red orbs)');
  const step = Math.round((unitLvMult(u, 2) - 1) * 100), BP = u.bossPct;
  const every = 'Every level: +' + step + '% damage' + (BP ? ', Talons +' + +(BP[1] * 100).toFixed(2) + '% of a boss\'s health' : '');
  const next = Object.keys(M).map(Number).sort((a, b) => a - b).find(l => l > lv);
  const seg = Array.from({ length: 10 }, (_, k) => { const l = k + 1; return `<span class="${l <= lv ? 'on' : ''}${M[l] ? ' m' : ''}">${M[l] ? (l <= lv ? '✓' : '★') : l}</span>`; }).join('');
  const list = Object.keys(M).map(Number).sort((a, b) => a - b).map(l => `<li class="${l <= lv ? 'got' : l === next ? 'nx' : ''}"><b>Lv ${l}</b> ${M[l].join(' · ')}</li>`).join('');
  return { next, html: `<div class="lvroad"><div class="lvbar">${seg}</div><small>${every}.</small>${list ? `<ul>${list}</ul>` : ''}</div>` };
}
// The Armory's unit sheet: a short header with the key numbers, then drop-down sections. Which sections are open is
// remembered on this device, so a player who likes the Level road open keeps it open for every unit.
const UD_OPEN = (() => { try { const v = JSON.parse(localStorage.getItem('qala-ud-open') || 'null'); return new Set(Array.isArray(v) ? v : ['abil']); } catch (e) { return new Set(['abil']); } })();
function udSaveOpen() { try { localStorage.setItem('qala-ud-open', JSON.stringify([...UD_OPEN])); } catch (e) { console.warn('[armory] could not remember open sections', e); } }
const dd = (key, icon, title, side, body, cls = '') => `<details class="dd ${cls}" data-dd="${key}"${UD_OPEN.has(key) ? ' open' : ''}><summary><span class="ddi">${icon}</span><span class="ddt">${title}</span><span class="dds">${side || ''}</span></summary><div class="ddb">${body}</div></details>`;
const miniBar = (n, max, cls = '') => `<span class="mbar ${cls}"><i style="width:${(100 * Math.min(n, max) / max).toFixed(1)}%"></i></span>`;
/** an ability's limits as small tags under its text (core/limits.ts) */
const limTags = list => list.length ? `<span class="lims" role="list" aria-label="Limits">${list.map(t => `<span role="listitem">${esc(t)}</span>`).join('')}</span>` : '';
const abRow = (u, slot, tag, cls, a, extra = '', kind = slot) => `<div class="ab"><img src="${iconURL(u.id, slot)}" alt=""><div><div class="abh"><i class="${cls}">${tag}</i><b>${esc(a.n)}</b></div><p>${esc(a.d)}.${extra}</p>${limTags(abilityLimits(u, kind, a))}</div></div>`;
function unitDetail(i) {
  const u = UNITS[i], T = TIERS[u.tier], has = owned(u.id), lv = ulvl(u), rec = recOf(u.id), uses = MYTHIC_RECIPES.filter(r => r.need.includes(u.id));
  const mini = ids => `<span class="rmini">${ids.map(x => `<img src="${portraitURL(x)}" alt="">`).join('')}</span>`;
  const named = ids => `<div class="rlist">${ids.map(x => `<span><img src="${portraitURL(x)}" alt="">${esc(UNITS[UIDX(x)].name)}</span>`).join('')}</div>`;
  const dmg = u.dmg * unitLvMult(u, lv), lbId = u.grow ? 'ink3' : u.id, R = roleOf(u);
  // header: picture, name, chips, level; then the three key numbers and one line about the unit
  let h = `<div class="udh" style="--tc:${T.color}"><canvas width="168" height="184" id="udP"></canvas><div class="udn"><b>${u.name}</b>
    <div class="chips"><span class="tierc" style="--tc:${T.color}">${T.name}</span>${roleTag(u)}${dtTag(u)}${ccTag(u)}</div>
    <small>${u.melee ? 'Melee' : 'Ranged'} · ${rangeName(u)}${u.splash ? ' · hits an area' : ''}</small>
    ${has ? `<div class="udlv"><span>Level ${lv}<em>/10</em></span>${miniBar(lv, 10, 'lvc')}</div>` : '<div class="udlv no">Not owned yet</div>'}</div></div>
    <div class="stt"><div><small>Damage / hit</small><b>${fmtN(dmg)}</b></div><div><small>Attacks / s</small><b>${u.rate.toFixed(2)}</b></div><div><small>Reach</small><b>${reachW(u)}</b></div></div>
    <p class="udinfo">${esc(u.info)}.</p><div class="dds-wrap">`;
  // abilities
  const AB = [];
  if (u.sp) AB.push(abRow(u, 'sp', 'Skill', 'sk', u.sp, ` <span class="abn">${(u.sp.c * 100).toFixed(0)}% chance per attack</span>`));
  if (u.pas) AB.push(abRow(u, 'pas', 'Passive', 'ps', u.pas));
  if (u.ult) AB.push(abRow(u, 'ult', 'Ultimate', 'ul', u.ult, ' <span class="abn">Fires by itself when the gauge is full</span>'));
  if (u.act) AB.push(abRow(u, 'act', 'Tap skill', 'ac', u.act));
  if (u.lbAct) AB.push(abRow(u, 'act', 'Tap skill', 'ac', u.lbAct));
  if (u.quick) AB.push(abRow(u, 'sp', 'Auto', 'ps', u.quick, '', 'quick'));
  AB.unshift(`<div class="ab hitrow"><div><div class="abh"><i class="sk">Every hit</i></div>${limTags(hitLimits(u))}</div></div>`);
  if (AB.length) h += dd('abil', '✦', 'Abilities', (AB.length - 1) + (AB.length !== 2 ? ' abilities' : ' ability'), AB.join(''));
  // level road
  const LR = levelRoad(u, lv);
  if (has) h += dd('road', '▲', 'Level road', `${miniBar(lv, 10)}<span>${LR.next ? 'next Lv ' + LR.next : lv >= 10 ? 'all ✓' : 'Lv ' + lv}</span>`, LR.html);
  // signature item
  { const sk = u.tier === MYTH ? sigKey(u) : null, S = sk && SIGS[sk], need = sk ? sigNeed(sk) : SIG_NEED;
    if (S) { const n = Math.min(need, (prog.forged || {})[sk] || 0), on = n >= need;
      h += dd('sig', on ? '★' : '🔒', 'Signature item', on ? '<span class="ok">Unlocked ✓</span>' : `${miniBar(n, need, 'sg')}<span>${n}/${need}</span>`,
        `<div class="sigrow${on ? ' on' : ''}"><b class="sgn">${esc(S.n)}</b><p>${esc(S.d)}.</p><small class="sghow">${on ? 'Unlocked: it works in every battle.' : `Unlocks after you forge ${esc(UNITS[UIDX(sk)].name)} ${need} times in battle (making it from its recipe). ${need - n} more to go.`}</small><div class="sigbar${on ? ' on' : ''}"><i style="width:${(100 * n / need).toFixed(1)}%"></i><span>${on ? 'Unlocked ✓' : n + ' / ' + need + ' forges to unlock'}</span></div></div>`, on ? 'got' : ''); } }
  // special mechanics
  if (u.swords) h += dd('swords', '⚔', 'The four swords', SWORDS.map(S => `<em class="dot" style="background:${S.col}"></em>`).join(''),
    `<div class="swl">${SWORDS.map(S => `<div class="sw"><em style="background:${S.col}"></em><b style="color:${S.col}">${S.n}</b><span class="pct">${Math.round(S.p * 100)}%</span><small>${S.d}</small></div>`).join('')}</div>`);
  { const X = UNITS.find(q => q.lbOf === lbId); if (X && X.ult && X.ult.k === 'swdraw') h += dd('swords5', '⚔', 'The five awakened swords', AWAKE.map(S => `<em class="dot" style="background:${S.col}"></em>`).join(''),
    `<small>Limit Break only. He holds up to ${X.ult.max} at once.</small><div class="swl">${AWAKE.map(S => `<div class="sw"><em style="background:${S.col}"></em><b style="color:${S.col}">${esc(S.n)}</b><small>${esc(S.d)}</small></div>`).join('')}</div>`); }
  if (u.grow) h += dd('grow', '◉', 'Grows when you merge', '4 forms', `<div class="grw">${['ink1', 'ink2', 'ink3', 'inkling'].map(id => `<div><canvas width="80" height="88" data-p="${UIDX(id)}"></canvas>${UNITS[UIDX(id)].name}<b>${fmtN(UNITS[UIDX(id)].dmg * unitLvMult(UNITS[UIDX(id)], lv))}</b></div>`).join('')}</div><small>Forge it again and tap Merge: Small + Small = Medium, Medium + Small = Large. The Large one can spawn Inklings.</small>`);
  { const F = formsOf(u); if (F.length) h += dd('forms', '◈', 'Forms', F.length + ' forms', `<div class="fsw">${F.map((f, k) => `<button data-fk="${k}" class="${k ? '' : 'on'} ${f.lb ? 'lbf' : ''}">${esc(f.n)}</button>`).join('')}</div><div id="udF">${formCard(F, 0, lv)}</div>`); }
  // recipe and what it is used for
  if (rec || uses.length) h += dd('rec', '⚒', rec ? 'Recipe' : 'Used in', mini(rec ? rec.need : uses.map(r => r.m)),
    (rec ? `<small class="rhd">Forged in battle from</small>${named(rec.need)}` : '') + (uses.length ? `<small class="rhd">Part of the recipe for</small>${named(uses.map(r => r.m))}` : ''));
  // Limit Break: the form, its kit, how it triggers; the unlock button stays visible below the fold
  let lbBtn = '';
  if (hasLB(lbId) && LB_UNIT[lbId] && UIDX(LB_UNIT[lbId]) >= 0) {
    const L = UNITS[UIDX(LB_UNIT[lbId])], have = ACCT.lbu.includes(lbId), lvNow = ulvl(u), red = ACCT.red;
    const kit = [['sp', 'Skill', L.sp], ['pas', 'Passive', L.pas], ['ult', 'Ultimate', L.ult], ['act', 'Tap skill', L.act], ['act', 'Tap skill', L.gemAct], ['act', 'Tap skill', L.lbAct && L.lbAct.k === 'swreset' ? L.lbAct : null]].filter(r => r[2])
      .map(([sl, tag, a]) => `<div class="lbk"><img src="${iconURL(L.id, sl)}" alt=""><div><i>${tag}</i> <b>${esc(a.n)}</b>: ${esc(a.d)}.${limTags(abilityLimits(L, sl, a))}</div></div>`).join('');
    lbBtn = have ? '<p class="lbok">Limit Break unlocked. In battle, tap this Mythic when its condition is met.</p>'
      : !ACCT.signedIn() ? '<button class="lbu" disabled>Limit Break: sign in to unlock (red orbs are kept on your account)</button>'
      : lvNow < 10 ? `<button class="lbu" disabled>Limit Break: reach level 10 first (now ${lvNow})</button>`
      : `<button class="lbu" data-lbu="${lbId}" ${red < 50 ? 'disabled' : ''}>Unlock Limit Break · 50 red orbs${red < 50 ? ' (you have ' + red + ')' : ''}</button>`;
    const ready = !have && ACCT.signedIn() && lvNow >= 10 && red >= 50;   // only a button that can be pressed sits at the bottom
    const inside = ready ? '' : lbBtn; if (!ready) lbBtn = '';
    h += dd('lb', '✸', 'Limit Break', `<span class="lbname">${esc(L.name)}</span>${have ? ' <span class="ok">✓</span>' : ready ? ' <span class="ok">ready</span>' : ''}`,
      `${inside}<canvas id="udLB" width="440" height="380"></canvas>
      <small><b>In battle:</b> ${LB_WHEN[lbId] || 'meet its battle condition'}. Then a LIMIT BREAK button appears and it transforms for the rest of the battle (it can't be sold afterwards).</small>
      <small><b>Stats at your level ${lvNow}:</b> ${fmtN(L.dmg * unitLvMult(L, lvNow))} damage per hit, ${L.rate} attacks a second.</small>${kit}`, 'lbdd');
  }
  h += dd('limits', '⊘', 'Limits for everyone', '', `<dl class="limd">${COMMON_LIMITS.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(t)}</dd>`).join('')}</dl>`);
  // what the chips mean
  h += dd('about', 'ⓘ', 'What the tags mean', '', `${R ? `<p>${roleTag(u)} ${esc(R.d)}.</p>` : ''}<p>${dtTag(u)} ${dtHint(u.dt)}.</p>${ccHint(u) ? `<p>${ccHint(u).trim()}</p>` : ''}`);
  h += `</div><div class="uda">${lbBtn}${unitBtns(u, i)}</div>`;
  const box = $('udB'), scroller = box.closest('.udc'), same = $('udet').classList.contains('on') && $('udet').dataset.i === String(i), top = same && scroller ? scroller.scrollTop : 0;
  box.innerHTML = h; $('udet').classList.add('on'); $('udet').dataset.i = i;
  if (scroller) scroller.scrollTop = top;   // levelling up re-draws the sheet: keep the player's place
  for (const d of box.querySelectorAll('details.dd')) d.addEventListener('toggle', () => { d.open ? UD_OPEN.add(d.dataset.dd) : UD_OPEN.delete(d.dataset.dd); udSaveOpen(); });
  for (const b of box.querySelectorAll('.fsw button')) b.onclick = () => { for (const o of box.querySelectorAll('.fsw button')) o.classList.toggle('on', o === b); $('udF').innerHTML = formCard(formsOf(u), +b.dataset.fk, lv); paintForm(formsOf(u)[+b.dataset.fk]); };
  if ($('udFP')) paintForm(formsOf(u)[0]);
  if ($('udLB')) {
    const L = UNITS[UIDX(lbId)], F = LB_FORMS[lbId], c2 = $('udLB').getContext('2d'); c2.setTransform(2, 0, 0, 2, 0, 0); c2.translate(110, 105); c2.scale(1.45, 1.45); c2.translate(-110, -105);   // forms are drawn board-sized: show them bigger here
    const x = 110, y = 118, g = c2.createRadialGradient(x, y - 10, 8, x, y - 10, 90); g.addColorStop(0, 'rgba(255,46,46,.45)'); g.addColorStop(1, 'rgba(255,46,46,0)');
    c2.fillStyle = g; c2.beginPath(); c2.ellipse(x, y - 10, 90, 84, 0, 0, 7); c2.fill();
    c2.strokeStyle = 'rgba(255,46,46,.95)'; c2.lineWidth = 3; c2.beginPath(); c2.ellipse(x, y + 40, 48, 14, 0, 0, 7); c2.stroke();
    c2.save(); c2.shadowColor = 'rgba(255,40,40,.9)'; c2.shadowBlur = 24; drawLBPreview(c2, L, x, y, { t: 1.3, ang: 0, a: 0, melee: L.melee, sp: 0, ult: 0, ...(F && F.base) }); c2.restore();
  }
  const g2 = $('udP').getContext('2d'); g2.setTransform(2, 0, 0, 2, 0, 0); drawUnit(g2, u, 42, 84, u.tier === MYTH ? 1.25 : 1.6, { t: 0, ang: 0, a: 0 });
  for (const c of box.querySelectorAll('canvas[data-p]')) portrait(c, UNITS[+c.dataset.p], 0.85);
}
$('udX').onclick = () => $('udet').classList.remove('on');
$('udet').addEventListener('click', e => { if (e.target === $('udet')) $('udet').classList.remove('on'); });
function armAct(e) {
  if (!e.target.closest('button[data-buy],button[data-up],button[data-rf]')) { const d = e.target.closest('#ulist [data-det]'); if (d) { unitDetail(+d.dataset.det); return; } }
  const rb = e.target.closest('button[data-rf]');
  if (rb) { const u = UNITS[+rb.dataset.rf], refund = mythicRefundInfo(prog, u.id); if (!refund || refundLeft()) return;
    if (!confirmRefund(u, refund.amount)) return; const completed = refundMythic(prog, u.id); if (!completed) return; prog.refundAt = Date.now(); save(); renderArmory(); toast(u.name + ' refunded · +' + completed.amount + ' ' + completed.currency); return; }
  const bb = e.target.closest('button[data-buy]');
  if (bb) { const u = UNITS[+bb.dataset.buy], free = isRarityFree(u);
    if (!owned(u.id) && gateOpen(u) && !(prevInFam(u) && !owned(prevInFam(u))) && (free || (isGemBuy(u) && (prog.gems || 0) >= MYTHIC_ORB_COST[u.id]))) {
      if (free) { prog.own.push(u.id); save(); renderArmory(); }
      else if (purchaseMythic(prog, u.id)) { save(); renderArmory(); }
    } return; }
  const b = e.target.closest('button[data-up]'); if (!b) return;
  const u = UNITS[+b.dataset.up], lv = ulvl(u), cost = upCostStars(u, lv);
  if (!owned(u.id) || lv >= 10 || prog.stars < cost) return;
  prog.stars -= cost; prog.lv[u.id] = lv + 1; save(); renderArmory();
}
$('ulist').addEventListener('click', armAct);
$('udB').addEventListener('click', async e => {
  const lb = e.target.closest('button[data-lbu]');
  if (lb) { lb.disabled = true; try { const r = await ACCT.lbUnlock(lb.dataset.lbu); if (r.ok) NET.refreshMeta(); toast(r.ok ? 'Limit Break unlocked!' : (r.error || 'Could not unlock')); } catch (er) { console.warn(er); toast('No connection to the server'); } renderArmory(); unitDetail(+$('udet').dataset.i); return; }
 if (!e.target.closest('button[data-buy],button[data-up],button[data-rf]')) return; armAct(e); if ($('udet').classList.contains('on')) unitDetail(+$('udet').dataset.i); });
$('tree').addEventListener('click', e => {
  const b = e.target.closest('button[data-pk]'); if (!b) return;
  const [bi, k] = b.dataset.pk.split('.').map(Number), n = TREE[bi].nodes[k], lv = prog.pk[n.k] || 0, cost = n.c * (lv + 1);
  if (lv >= n.max || prog.stars < cost || !cleared(ROWGATE[k]) || (k > 0 && !(prog.pk[TREE[bi].nodes[k - 1].k] > 0))) return;
  prog.stars -= cost; prog.pk[n.k] = lv + 1; save(); renderArmory();
});

/* ---------- game flow ---------- */
// painted backgrounds (public/assets/env/sky<map>.webp), drawn over the vector sky below, which stays as the fallback:
// a map gets its picture as soon as the file is added (the build lists the files, see tools/asset-list.plugin.ts)
const SKY_ART = Array.from({ length: 8 }, (_, i) => i).filter(i => ASSETS.has(MANIFEST.basePath + 'env/sky' + i + '.webp'));
const SKY = [
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#193256'/><stop offset='.28' stop-color='#3d5c84'/><stop offset='.54' stop-color='#d98a54'/><stop offset='.78' stop-color='#f7c676'/><stop offset='1' stop-color='#ffe5a8'/></linearGradient><radialGradient id='sun' cx='74%' cy='46%' r='42%'><stop offset='0' stop-color='#fffbe6'/><stop offset='.28' stop-color='#ffe08a' stop-opacity='.85'/><stop offset='.65' stop-color='#f59e42' stop-opacity='.32'/><stop offset='1' stop-color='#f59e42' stop-opacity='0'/></radialGradient><linearGradient id='d1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#b86b42'/><stop offset='1' stop-color='#7a3f28'/></linearGradient><linearGradient id='d2' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#914a2c'/><stop offset='1' stop-color='#54281a'/></linearGradient></defs><rect width='400' height='700' fill='url(#s)'/><rect width='400' height='700' fill='url(#sun)'/><g fill='#fff4d2' opacity='.55'><circle cx='46' cy='58' r='1.3'/><circle cx='122' cy='38' r='1.7'/><circle cx='210' cy='62' r='1.2'/><circle cx='338' cy='44' r='1.5'/><circle cx='290' cy='86' r='1.1'/></g><g opacity='.32'><path d='M18 148 Q58 124 106 138 Q138 122 172 146 Q116 158 18 148Z' fill='#ffd8a6'/><path d='M220 118 Q266 96 318 112 Q352 100 388 120 Q320 132 220 118Z' fill='#ffe2b8'/></g><circle cx='296' cy='322' r='36' fill='#fff8d6' opacity='.94'/><path d='M0 338 Q78 296 168 326 T340 314 L400 326 V700 H0Z' fill='#d68a52' opacity='.75'/><g fill='#6e3824'><path d='M26 334 V266 H46 V252 H58 V266 H78 V278 H96 V244 L112 224 L128 244 V278 H148 V262 H168 V334Z'/><rect x='108' y='246' width='8' height='14' rx='4' fill='#ffcf6b' opacity='.85'/><rect x='48' y='282' width='6' height='10' rx='3' fill='#ffcf6b' opacity='.7'/><path d='M112 224 V206 L128 212 L112 218Z' fill='#d94e34'/></g><path d='M0 368 Q105 322 220 356 T400 342 V700 H0Z' fill='url(#d1)'/><g fill='#2c5d4e' opacity='.88'><path d='M332 346 Q336 314 344 292 L348 293 Q341 316 338 346Z'/><path d='M345 292 Q324 282 310 296 Q326 293 344 296Z'/><path d='M346 292 Q364 276 382 288 Q366 289 347 295Z'/><path d='M345 292 Q334 272 318 274 Q332 282 344 292Z'/><path d='M346 292 Q360 272 376 274 Q361 282 346 292Z'/><path d='M364 352 Q367 328 373 310 L376 311 Q371 330 369 352Z'/><path d='M374 310 Q358 302 348 312 Q360 310 374 313Z'/><path d='M375 310 Q388 300 398 308 Q387 309 375 313Z'/></g><path d='M0 412 Q120 374 252 404 T400 392 V700 H0Z' fill='url(#d2)'/><ellipse cx='316' cy='396' rx='66' ry='10' fill='#38b2ac' opacity='.45'/></svg>`,
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#4fa8e0'/><stop offset='.45' stop-color='#a9dcf2'/><stop offset='.62' stop-color='#fbe7b5'/></linearGradient><radialGradient id='g'><stop offset='0' stop-color='#fffbe6'/><stop offset='.4' stop-color='#fff0b0' stop-opacity='.8'/><stop offset='1' stop-color='#fff0b0' stop-opacity='0'/></radialGradient></defs><rect width='400' height='700' fill='url(#s)'/><circle cx='300' cy='130' r='90' fill='url(#g)'/><circle cx='300' cy='130' r='30' fill='#fffbe6'/><g fill='#fff' opacity='.85'><ellipse cx='80' cy='120' rx='40' ry='10'/><ellipse cx='110' cy='112' rx='26' ry='10'/><ellipse cx='200' cy='200' rx='34' ry='8'/></g><path d='M0 400 Q90 340 190 380 T400 360 V700 H0Z' fill='#f0c27a'/><path d='M0 450 Q120 400 250 440 T400 420 V700 H0Z' fill='#e2a95e'/><path d='M0 520 Q150 470 290 505 T400 495 V700 H0Z' fill='#d4934a'/><path d='M0 600 Q140 565 270 590 T400 585 V700 H0Z' fill='#bf7c3a'/><g fill='#8a5a2b' opacity='.7'><path d='M60 392 q6 -14 12 0 q4 -8 8 0 l2 10 h-24z'/><rect x='300' y='372' width='3' height='16'/><path d='M296 372 q5 -8 10 0z'/></g></svg>`,
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#7a3a5a'/><stop offset='.35' stop-color='#e0704f'/><stop offset='.6' stop-color='#ffc583'/></linearGradient></defs><rect width='400' height='700' fill='url(#s)'/><circle cx='120' cy='330' r='46' fill='#ffd9a0' opacity='.9'/><path d='M0 380 L30 380 L40 300 L120 300 L130 380 L210 380 L220 330 L260 330 L270 380 L400 380 V700 H0Z' fill='#b5533c'/><path d='M0 450 L60 450 L75 360 L170 360 L180 450 L260 450 L270 390 L360 390 L372 450 L400 450 V700 H0Z' fill='#8f3f2e'/><path d='M0 540 Q120 500 220 530 T400 520 V700 H0Z' fill='#6e2e22'/><g stroke='#5e2418' stroke-width='2' opacity='.5'><path d='M50 320 v50 M90 315 v60 M230 345 v30 M100 380 v60 M300 400 v40'/></g><g fill='#2d1f1a' opacity='.7'><path d='M150 150 q8 -5 16 0 q8 -5 16 0'/><path d='M220 120 q6 -4 12 0 q6 -4 12 0'/></g></svg>`,
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1f2a38'/><stop offset='.4' stop-color='#3e4c5c'/><stop offset='.62' stop-color='#6b7a80'/></linearGradient></defs><rect width='400' height='700' fill='url(#s)'/><g fill='#2a3542'><ellipse cx='80' cy='120' rx='110' ry='40'/><ellipse cx='300' cy='90' rx='130' ry='46'/><ellipse cx='200' cy='170' rx='150' ry='38'/></g><g fill='#38475a'><ellipse cx='60' cy='200' rx='90' ry='26'/><ellipse cx='330' cy='210' rx='100' ry='28'/></g><path d='M250 175 L232 240 L250 240 L226 320 L268 228 L248 228 L262 175Z' fill='#fff6c4'/><g stroke='#a9c0d0' stroke-width='1.4' opacity='.45'><path d='M40 240 l-8 30 M90 260 l-8 30 M140 230 l-8 30 M300 250 l-8 30 M350 240 l-8 30 M190 270 l-8 30 M70 320 l-8 30 M330 330 l-8 30'/></g><path d='M0 400 Q100 360 220 390 T400 380 V700 H0Z' fill='#4f6b45'/><path d='M0 470 Q140 430 270 460 T400 450 V700 H0Z' fill='#3e573a'/><path d='M0 560 Q150 525 290 550 T400 545 V700 H0Z' fill='#2f4530'/></svg>`,
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#070b22'/><stop offset='.45' stop-color='#1b2250'/><stop offset='.62' stop-color='#3a3060'/></linearGradient><radialGradient id='t'><stop offset='0' stop-color='#ffb347'/><stop offset='1' stop-color='#ffb347' stop-opacity='0'/></radialGradient></defs><rect width='400' height='700' fill='url(#s)'/><g fill='#fff'><circle cx='30' cy='50' r='1.2'/><circle cx='90' cy='120' r='.9'/><circle cx='160' cy='40' r='1.1'/><circle cx='230' cy='90' r='1'/><circle cx='370' cy='60' r='1.3'/><circle cx='60' cy='200' r='.8'/><circle cx='200' cy='180' r='.8'/><circle cx='340' cy='170' r='.9'/><circle cx='120' cy='260' r='.7'/></g><path d='M330 120 a34 34 0 1 0 22 60 a28 28 0 1 1 -22 -60z' fill='#f4ecd0'/><path d='M0 420 V330 h20 v-14 h10 v14 h14 v-14 h10 v14 h20 V300 h-8 v-16 h10 v10 h10 v-10 h10 v10 h10 v-10 h10 v16 h-8 v30 h60 v-14 h10 v14 h14 v-14 h10 v14 h30 V280 h-8 v-16 h10 v10 h10 v-10 h10 v10 h10 v-10 h10 v16 h-8 v50 h40 v-14 h10 v14 h14 v-14 h10 v14 h30 V420Z' fill='#151823'/><g fill='#ffb347'><rect x='75' y='315' width='5' height='8'/><rect x='275' y='300' width='5' height='8'/><rect x='285' y='320' width='5' height='8'/><rect x='150' y='360' width='4' height='7'/></g><circle cx='40' cy='326' r='14' fill='url(#t)'/><circle cx='200' cy='330' r='14' fill='url(#t)'/><circle cx='360' cy='330' r='14' fill='url(#t)'/><path d='M0 420 H400 V700 H0Z' fill='#22252f'/><path d='M0 500 Q140 470 270 495 T400 490 V700 H0Z' fill='#1a1c24'/></svg>`
  ,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1a0606'/><stop offset='.4' stop-color='#6a1a0e'/><stop offset='.62' stop-color='#d4521e'/></linearGradient><radialGradient id='e'><stop offset='0' stop-color='#ffb347'/><stop offset='1' stop-color='#ff5a1a' stop-opacity='0'/></radialGradient></defs><rect width='400' height='700' fill='url(#s)'/><circle cx='280' cy='300' r='120' fill='url(#e)' opacity='.6'/><path d='M0 390 L40 330 L90 360 L150 280 L210 350 L260 300 L320 360 L400 310 V700 H0Z' fill='#2a0c08'/><path d='M0 450 L70 400 L130 430 L200 380 L280 440 L340 400 L400 430 V700 H0Z' fill='#3e140c'/><g fill='#ffb347'><circle cx='60' cy='200' r='1.6'/><circle cx='140' cy='120' r='1.2'/><circle cx='230' cy='180' r='1.8'/><circle cx='330' cy='90' r='1.3'/><circle cx='370' cy='220' r='1.5'/><circle cx='100' cy='260' r='1.1'/></g></svg>`
  ,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#05030a'/><stop offset='.45' stop-color='#1c1028'/><stop offset='.62' stop-color='#3a1a2e'/></linearGradient><radialGradient id='m'><stop offset='0' stop-color='#ff6a5a'/><stop offset='.6' stop-color='#c0392b'/><stop offset='1' stop-color='#c0392b' stop-opacity='0'/></radialGradient></defs><rect width='400' height='700' fill='url(#s)'/><circle cx='110' cy='150' r='70' fill='url(#m)' opacity='.75'/><circle cx='110' cy='150' r='34' fill='#d9443a'/><g fill='#fff' opacity='.7'><circle cx='250' cy='60' r='1'/><circle cx='320' cy='130' r='1.2'/><circle cx='200' cy='210' r='.9'/><circle cx='360' cy='40' r='1.1'/></g><path d='M0 400 Q100 340 200 390 T400 370 V700 H0Z' fill='#140a18'/><path d='M0 460 Q120 410 240 450 T400 440 V700 H0Z' fill='#21122a'/></svg>`
  ,`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 700' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#0c0204'/><stop offset='.4' stop-color='#4a0a12'/><stop offset='.62' stop-color='#9a1a1a'/></linearGradient></defs><rect width='400' height='700' fill='url(#s)'/><path d='M40 0 L60 90 L45 150 L70 230' stroke='#ffd0c0' stroke-width='3' fill='none' opacity='.55'/><path d='M330 0 L310 70 L335 120' stroke='#ffd0c0' stroke-width='2' fill='none' opacity='.45'/><path d='M60 400 V300 H80 V285 H95 V300 H115 V285 H130 V300 H150 V250 H170 V235 H185 V250 H215 V235 H230 V250 H250 V300 H270 V285 H285 V300 H305 V285 H320 V300 H340 V400Z' fill='#160406'/><path d='M0 420 L400 410 V700 H0Z' fill='#260808'/></svg>`
];
function setTheme(li) { if (typeof HD !== 'undefined' && HD.ready) HD.level(); Shared.THEME = li; Shared.FTH = LEVELS[li] ? LEVELS[li].ft : 0; Shared.DOOM = LEVELS[li] && LEVELS[li].doom ? 1 : 0; const st = $('stage'); st.style.backgroundImage = [SKY_ART.includes(li) ? 'url("' + MANIFEST.basePath + 'env/sky' + li + '.webp")' : '', SKY[li] ? 'url("data:image/svg+xml,' + encodeURIComponent(SKY[li]) + '")' : ''].filter(Boolean).join(', '); Shared.boardCv = null; }
/* ---------- battle resume: a solo battle is kept on this device, so a reload or a closed tab can carry on ---------- */
const BKEY = 'qala.battle.v1';
// computed or per-player fields that makeGame rebuilds (the coins, gems... accessors read g.pl), plus short-lived effects
const BSKIP = new Set(['L', 'casts', 'fx', 'events', 'src', 'coins', 'gems', 'cost', 'up', 'boostT', 'boostCd', 'boostDur', 'luck', 'rl']);
function saveBattle() {
  const G = Shared.G; if (!G || G.team || G.mirror || G.over) return;   // team battles: net/team.js keeps those
  try {
    const o = {}; for (const k of Object.keys(G)) { const v = G[k]; if (typeof v === 'function' || BSKIP.has(k)) continue; o[k] = v; }
    localStorage.setItem(BKEY, JSON.stringify({ v: 1, li: G.li, rs: G.rs ? 1 : 0, raid: G.L && G.L.raid ? { trait: G.L.rt } : null, at: Date.now(), w: G.wave, s: o }));   // a raid battle too: it already counts as one of today's two
  } catch (e) { console.warn('Could not keep the battle', e); }
}
function clearBattle() { try { localStorage.removeItem(BKEY); } catch (e) { /* storage blocked: nothing to clear */ } }
function savedBattle() {
  try { const b = JSON.parse(localStorage.getItem(BKEY) || 'null'); if (b && b.v === 1 && LEVELS[b.li] && b.s && Date.now() - b.at < 36 * 3600e3) return b; } catch (e) { console.warn('[storage] could not read saved data', e); }
  return null;
}
function resumeBattle() {
  const b = savedBattle(); if (!b) return menu();
  if (TEAMN !== 1) { setLayout(1); fit(); }
  setTheme(b.rs ? RS_THEME : b.li);
  const G = makeGame(b.li, null, { lv: prog.lv, pk: prog.pk, own: prog.own, lbu: ACCT.lbu, sig: sigOwned() }, b.raid ? { raid: b.raid } : b.rs ? { redSands: 1 } : undefined);
  Object.assign(G, b.s); G.casts = []; G.fx = []; G.events = []; G.src = null;
  Shared.G = G; Shared.sel = -1; Shared.paused = true;
  document.body.classList.remove('teamplay'); renderTeamBar();
  $('hLv').textContent = b.raid ? 'Monthly Raid' : b.rs ? 'Red Sands' : (b.li + 1) + '. ' + G.L.name;
  closeSheets(); show('pause'); toast('Battle restored at wave ' + G.wave);
}
setInterval(saveBattle, 3000);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveBattle(); });
window.addEventListener('pagehide', saveBattle);
$('resumeB').onclick = resumeBattle;
function start(i) {
  if (PLAYS.left() <= 0) { toast('No battles left today. New battles in ' + untilReset()); return; }
  if (TEAMN !== 1) { setLayout(1); fit(); }
  setTheme(i);
  Shared.G = makeGame(i, null, { lv: prog.lv, pk: prog.pk, own: prog.own, lbu: ACCT.lbu, sig: sigOwned() }); Shared.sel = -1; Shared.paused = false; show(null);
  clearBattle(); PLAYS.use(); document.body.classList.remove('teamplay'); renderTeamBar(); saveBattle();
  $('hLv').textContent = (i + 1) + '. ' + Shared.G.L.name;
  closeSheets(); toast('Wave 1 is coming');
  Tutorial.onAction('battle_start', Shared.G);
}
// account XP and level-up rewards; lines for the end screen go into ex
function awardXp(gx, ex) {
  const lv0 = levelInfo(prog.xp).lv; prog.xp += gx; const lv1 = levelInfo(prog.xp).lv;
  ex.push('+' + gx + ' XP');
  for (let L = lv0 + 1; L <= lv1; L++) {
    const r = rewardFor(L); prog.stars += r.stars; if (r.orbs) prog.gems += r.orbs;
    ex.push('Account level ' + L + '! +' + r.stars + ' stars' + (r.orbs ? ', +' + r.orbs + ' orbs' : '') + (r.notes.length ? ', ' + r.notes.join(', ') : ''));
  }
  if (lv1 > lv0) setTimeout(() => toast('Account level ' + lv1 + '!'), 400);
}
/* ---------- Red Sands: daily endless run, red orbs kept on the server ---------- */
function launchRS() {
  if (TEAMN !== 1) { setLayout(1); fit(); }
  setTheme(RS_THEME); clearBattle();
  Shared.G = makeGame(RS_BASE, null, { lv: prog.lv, pk: prog.pk, own: prog.own, lbu: ACCT.lbu, sig: sigOwned() }, { redSands: 1 }); Shared.sel = -1; Shared.paused = false; show(null);
  document.body.classList.remove('teamplay'); renderTeamBar(); saveBattle();
  $('hLv').textContent = 'Red Sands';
  closeSheets(); toast('Red Sands: hold out as long as you can');
}
async function startRS() {
  const b = $('rsGo'); if (b) b.disabled = true;
  try { const r = await ACCT.rsStart(); if (!r.ok) { toast(r.error || 'Could not start Red Sands'); renderRS(); return; } launchRS(); }
  catch (e) { console.warn(e); toast('No connection to the server'); if (b) b.disabled = false; }
}
function finishRS() {
  const G = Shared.G, w = G.wave;
  Shared.paused = true; closeSheets(); clearBattle();
  const stars = w * (RS_BASE + 1) * 3; prog.stars += stars;
  const ex = []; awardXp(battleXp({ wave: w, won: false, firstClear: false, doom: false }), ex);
  ex.push('Red orbs: counting…');
  $('eT').textContent = 'Red Sands';
  $('eP').textContent = `${G.reason} on wave ${w}. ` + (redOrbsFor(w) ? '' : 'Reach wave 20 for your first red orb. ');
  $('eS').textContent = '+' + stars + ' stars · ' + prog.stars + ' total'; $('eX').textContent = ex.join(' · ');
  $('eNext').style.display = 'none'; $('eRetry').style.display = 'none';
  save(); show('end');
  ACCT.rsFinish(w).then(r => {
    ex[ex.length - 1] = r && r.ok ? `+${r.gained} red orbs (${r.red} total)` : r && r.queued ? 'Red orbs: no connection, kept on this phone and sent when you are back online' : 'Red orbs not saved: ' + ((r && r.error) || 'no connection');
    $('eX').textContent = ex.join(' · '); renderRS();
  }).catch(e => { console.warn(e); ex[ex.length - 1] = 'Red orbs not saved: no connection'; $('eX').textContent = ex.join(' · '); });
}
function renderRS() {
  const el = $('rsCard'); if (!el) return;
  ACCT.available().then(on => {
    el.hidden = !on; if (!on) return;
    const lv = levelInfo(prog.xp).lv, doom = !!prog.fc[RS_FIRST_DOOM], s = ACCT.rs;
    let st = '', btn = '';
    if (lv < RED_SANDS_LEVEL || !doom) { st = `Opens at account level ${RED_SANDS_LEVEL} (you are level ${lv}) with ${LEVELS[RS_FIRST_DOOM].name} cleared${doom ? ' ✓' : ''}.`; el.classList.add('lock'); }
    else if (!ACCT.signedIn()) { st = 'Sign in to play: red orbs are kept on your account.'; el.classList.remove('lock'); }
    else if (s && s.running) { const sb = savedBattle(); st = sb && sb.rs ? 'Your run is waiting: tap Continue battle.' : 'Your run on another device is still going.'; el.classList.remove('lock'); }
    else if (s && s.playedToday) { st = `Played today: wave ${s.wave}, +${s.gained} red orbs. Next run in ${untilReset()}.`; el.classList.remove('lock'); }
    else { st = 'Endless survival, once a day, separate from your 5 battles. Every 10 waves the sands get harder.'; btn = `<button class="big" id="rsGo">Play today's run</button>`; el.classList.remove('lock'); }
    el.innerHTML = `<div class="rsh"><b>Red Sands</b>${ACCT.signedIn() ? `<span class="redc">${ACCT.red}</span>` : ''}</div><small>${st}</small><span class="hint">Hint: ${esc(RED_SANDS.hint)}</span>${btn}<details><summary>How the sands get harder</summary><ul>${RS_MOD_LIST.map(([w, t]) => `<li>Wave ${w}: ${t}</li>`).join('')}<li>Red orbs: wave 20 gives 1, wave 50 gives 7, wave 80 gives 18, then 5 more every 10 waves.</li></ul></details>`;
    const g = $('rsGo'); if (g) g.onclick = startRS;
  });
}
/* ---------- Monthly Raid: moved to ./raid.js ---------- */
/* ---------- Signature items: forge a Mythic 40 times and its item is always on (data.ts SIGS) ---------- */
/** the Mythic lines whose item this account has unlocked */
export function sigOwned() { const f = prog.forged || {}; return Object.keys(SIGS).filter(k => (f[k] || 0) >= sigNeed(k)); }
/** add this battle's forges (my own) to the account; called once when a battle ends */
function addForges(G) {
  const S = G && G.pl && G.pl[G.team ? G.me : 0], fg = S && S.fg; if (!fg) return;
  const had = sigOwned(); prog.forged = prog.forged || {};
  for (const [id, n] of Object.entries(fg)) { const k = sigKey(UNITS[UIDX(id)]); prog.forged[k] = (prog.forged[k] || 0) + (Number(n) || 0); }
  for (const k of sigOwned()) if (!had.includes(k)) setTimeout(() => toast('Signature item unlocked: ' + SIGS[k].n + '!'), 600);
  S.fg = {};   // counted
}
function finish() {
  logBattle(Shared.G);   // first: it reads the battle as it ended
  addWeekly(Shared.G);   // before addForges: it reads this battle's forges too
  addForges(Shared.G);
  if (Shared.G.rs) return finishRS();
  if (Shared.G.L && Shared.G.L.raid) {
    if (Shared.G.team) {   // team raid: send the final result to the guests (as for any team battle), then leave the room
      NET.finishBattle();
    }
    return finishRaid();
  }
  $('eRetry').style.display = Shared.G.team ? 'none' : '';   // team battles: no Play again (the team has to meet up again)
  Shared.paused = true; closeSheets(); clearBattle();
  $('brk').classList.remove('on');
  if (Shared.G.team) {
    // the host's loop stops here, so send the final result to the guests now (and again), or they never see the end or get the clear
    NET.finishBattle();
  }
  const i = Shared.G.li;
  const stars = Shared.G.wave * (i + 1) * 3 + (Shared.G.won ? 100 * (i + 1) : 0);
  prog.stars += stars;
  const firstClear = Shared.G.won && !prog.fc[i];
  if (Shared.G.won && !prog.fc[i]) { prog.fc[i] = 1; gainGems(FCG[i], 'First clear of ' + Shared.G.L.name); }
  if (Shared.G.won && Shared.G.team) award('team');
  const ex = [];
  if (Shared.G._msG) ex.push('+' + Shared.G._msG + ' orbs this battle');
  awardXp(battleXp({ wave: Shared.G.wave, won: Shared.G.won, firstClear, doom: !!LEVELS[i].doom }), ex);
  if (Shared.G.team) ex.push('Raiders that got past each field: ' + Shared.G.names.map((n, p) => n + ' ' + (Shared.G.leaks[p] || 0)).join(' · '));
  if (Shared.G.team) {
    const r = prog.trec[i], now = { w: Shared.G.wave, won: Shared.G.won ? 1 : 0, names: Shared.G.names.slice(), d: new Date().toLocaleDateString() };
    if (!r || (now.won && !r.won) || (now.won === r.won && now.w > r.w)) { prog.trec[i] = now; ex.push('New team record on ' + Shared.G.L.name + '!'); }
    else ex.push('Team record: ' + (r.won ? 'cleared' : 'wave ' + r.w) + ' with ' + r.names.join(', '));
  }
  if (Shared.G.won) {
    prog.best[i] = 'W';
    prog.unlocked = Math.max(prog.unlocked, Math.min(LEVELS.length, i + 2));
    $('eT').textContent = 'Victory!';
    $('eP').textContent = i === 0 ? 'Oasis Gate is safe. Rare, Epic and Legendary defenders are unlocked; Dune Road is now open.' : i + 1 < LEVELS.length ? `${Shared.G.L.name} is safe. ${LEVELS[i + 1].name} is now open, and it is harder.` : 'You held every gate. The whole desert is safe.';
  } else {
    if (prog.best[i] !== 'W') prog.best[i] = Math.max(prog.best[i] || 0, Shared.G.wave);
    $('eT').textContent = 'The fort fell';
    $('eP').textContent = `${Shared.G.reason} on wave ${Shared.G.wave} of ${Shared.G.L.waves}. Spend your stars in the Armory to level up defenders. Earn orbs to unlock Mythics. Harder levels need a stronger garrison.`;
  }
  $('eS').textContent = '+' + stars + ' stars · ' + prog.stars + ' total'; $('eX').textContent = ex.join(' · ');
  save();
  $('eNext').style.display = Shared.G.won && i + 1 < LEVELS.length ? '' : 'none';
  show('end');
}
$('eNext').onclick = () => start(Shared.G.li + 1);
$('eRetry').onclick = () => start(Shared.G.li);
$('eMenu').onclick = menu;
/* The same panel holds the settings. A team battle can't be paused (it runs for everyone), so there the button shows a
   gear and opens the panel as Settings while the battle goes on; closing it never touches the battle's pause state. */
const PZ = { h: $('pause').querySelector('h2'), p: $('pause').querySelector('p') };
PZ.h0 = PZ.h.textContent; PZ.p0 = PZ.p.textContent; PZ.g0 = $('pGo').textContent;
function pausePanel(team) {
  $('pause').classList.toggle('tset', team);
  PZ.h.textContent = team ? 'Settings' : PZ.h0; PZ.p.textContent = team ? 'The battle keeps going while this is open.' : PZ.p0; $('pGo').textContent = team ? 'Back to battle' : PZ.g0;
  show('pause');
}
$('bPause').onclick = () => { if (!Shared.G || Shared.G.over) return; if (Shared.G.team) return pausePanel(true); Shared.paused = true; pausePanel(false); };
$('pGo').onclick = () => { if ($('pause').classList.contains('tset')) { $('pause').classList.remove('tset'); show(null); return; } Shared.paused = false; show(null); last = performance.now(); };
/** the battle button: pause in a solo battle, settings (gear) in a team battle */
function pauseIcon() { const b = $('bPause'), team = !!(Shared.G && Shared.G.team); if (b._team === team) return; b._team = team; b.textContent = team ? '⚙' : 'II'; b.setAttribute('aria-label', team ? 'Settings' : 'Pause'); }
// quitting Red Sands or a raid battle ends it with what was done so far (both were already counted when they started)
$('pQuit').onclick = () => { if (Shared.G && (Shared.G.rs || (Shared.G.L && Shared.G.L.raid)) && !Shared.G.over) { Shared.G.over = true; Shared.G.reason = Shared.G.rs ? 'You ended the run' : 'You left the raid'; finish(); return; } clearBattle(); menu(); };
$('sfxP').onclick = () => SFX.set(!SFX.on); $('sfxM').onclick = () => SFX.set(!SFX.on);
// AI character art (Art Lab pictures) on/off, kept on this device
try { Shared.aiArtOff = localStorage.getItem('qala.aiart') === 'off'; } catch (e) { console.error(e); }
const aiLbl = () => { $('aiM').textContent = 'AI character art: ' + (Shared.aiArtOff ? 'Off' : 'On'); };
aiLbl(); loadAiArt();
// Effects: on, or off for slow phones (fewer things drawn every frame; the battle itself is the same)
const vfxLbl = () => { for (const id of ['vfxM', 'vfxP']) $(id).textContent = 'Effects: ' + (Shared.fxOff ? 'Off (faster)' : 'On'); };
$('vfxM').onclick = $('vfxP').onclick = () => { Shared.fxOff = !Shared.fxOff; try { localStorage.setItem('qala.vfx', Shared.fxOff ? 'off' : 'on'); } catch (e) { console.warn('[storage] could not save on this device', e); } vfxLbl(); toast(Shared.fxOff ? 'Effects off: smoother on slow phones' : 'Effects on'); };
vfxLbl();
$('aiM').onclick = () => { Shared.aiArtOff = !Shared.aiArtOff; try { localStorage.setItem('qala.aiart', Shared.aiArtOff ? 'off' : 'on'); } catch (e) { console.error(e); } aiLbl(); if (!Shared.aiArtOff) loadAiArt(); window.dispatchEvent(new Event('qala:art')); toast(Shared.aiArtOff ? 'Drawn characters' : 'AI pictures for the characters that have one'); };
$('gfxP').onclick = $('gfxM').onclick = () => { if (HD.failed) return toast('HD graphics are not supported on this device'); HD.setOn(!HD.want); };
document.addEventListener('visibilitychange', () => { if (document.hidden && Shared.G && !Shared.G.team && !Shared.G.over && !Shared.paused) { Shared.paused = true; show('pause'); } });

const pulses = [];
let mythReady = new Set();
function pulse(i) { pulses.push({ i, t: 0.4 }); }
/* moved to S (src/state/shared.ts): brkRes, brkKey */
const PKC = { 2: '#2b8fd6', 3: '#8a44c9', 4: '#b88a00' };
// Strategy break: the board stays free. The wave reward opens as a small panel on the side away from your field
// (hide it with ✕, reopen it with 🎁); Ready / Start sits in the coin strip for the whole break.
let brkHide = false, brkFor = -1;
function breakBar() {
  const el = $('brk'), G = Shared.G, on = !!(G && G.breakT > 0 && !G.over), mini = $('brkMini'), rew = $('brkRew');
  if (!on) { el.classList.remove('on'); Shared.brkKey = ''; mini.hidden = true; rew.hidden = true; return; }
  const me = G.me || 0, o = G.pickOpts(), rd = G.ready || [], nr = rd.filter(Boolean).length, np = G.names.length;
  const pending = !!(o && !G.picked[me]);
  if (brkFor !== G.breakAt) { brkFor = G.breakAt; brkHide = false; placePanels(); }   // a new break: show the reward once
  const aside = ['sel', 'roul', 'upg', 'forge'].some(id => $(id).classList.contains('on'));   // one panel at a time
  el.classList.toggle('on', pending && !brkHide && !aside);
  rew.hidden = !(pending && (brkHide || aside));
  mini.hidden = false; mini.disabled = !!rd[me];
  mini.textContent = G.team ? (rd[me] ? '✓ ' : 'Ready ') + nr + '/' + np : 'Start ▶';
  const key = [G.breakAt, pending ? 1 : 0, o ? o.map((_, k) => G.canPick(k) ? 1 : 0).join('') : ''].join('|');
  if (key === Shared.brkKey) return; Shared.brkKey = key;
  let h = '';
  if (pending) {
    $('brkH').textContent = '🎁 Wave ' + G.breakAt + ' reward';
    if (o[0][1] >= 1) h = `<div class="pkl">` + G.pickPool(o[0][0]).map(ui => `<button data-pu="${ui}" ${G.canPick(0) ? '' : 'disabled'}><canvas width="88" height="96" data-pp="${ui}"></canvas>${esc(UNITS[ui].name)}</button>`).join('') + '</div>';
    else h = `<div class="pk">` + o.map(([t, ch], k) => `<button data-pk="${k}" style="background:${PKC[t]}" ${G.canPick(k) ? '' : 'disabled'}>${TIERS[t].name}<span>${Math.round(ch * 100)}%</span></button>`).join('') + '</div>';
    if (!G.zone(me).some(i => !G.cells[i])) h += '<small>Free a tile first (sell or merge)</small>';
  }
  $('brkPick').innerHTML = h;
  for (const c of $('brkPick').querySelectorAll('canvas[data-pp]')) portrait(c, UNITS[+c.dataset.pp], 1);
}
$('brkX').onclick = () => { brkHide = true; breakBar(); };
$('brkRew').onclick = () => { if (['sel', 'roul', 'upg', 'forge'].some(id => $(id).classList.contains('on'))) closeSheets(); brkHide = false; Shared.brkKey = ''; breakBar(); };
function pickResult(id) {
  if (id === '-' || id == null) { Shared.brkRes = 'No luck this time. Next break brings a new pick.'; toast('No luck this time'); return; }
  const u = UNITS[UIDX(id)]; if (!u) return;
  Shared.brkRes = TIERS[u.tier].name + ': ' + u.name + ' joined your team!'; toast(Shared.brkRes); if (u.tier === 4) award('gold');
}
$('brkPick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || !Shared.G) return; const pu = b.dataset.pu; const r = doAct('h', pu != null ? 0 : +b.dataset.pk, pu != null ? +pu : null); if (r === RES_PENDING) { Shared.brkRes = 'Rolling…'; Shared.brkKey = ''; } else if (r === -1) toast('Free a tile first'); });
$('brkGo').onclick = $('brkMini').onclick = () => { if (!Shared.G || !(Shared.G.breakT > 0)) return; doAct('y'); Shared.brkKey = ''; };
// the BOSS banner that pops up over the board when a boss arrives
function bossBanner() {
  const el = $('bossIn'), G = Shared.G, fin = G.wave === G.L.waves;
  $('bossInW').textContent = G.L.raid ? 'Monthly Raid' : 'Wave ' + G.wave + (fin ? ' · final' : '') + bossAt(G);
  $('bossInN').textContent = G.L.raid ? 'RAID BOSS' : G.L.doom ? 'DOOM BOSS' : fin ? 'FINAL BOSS' : 'BOSS';
  $('bossInT').innerHTML = traitLine(bossTraits(G.L, G.wave));
  el.style.setProperty('--bc', G.L.doom ? '#d8402c' : fin ? '#8a5ad8' : '#ff6a3d');
  el.style.setProperty('--boardH', $('cv').getBoundingClientRect().height + 'px');
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
}
// how long a lent defender helps and how hard it hits there
const helpTx = G => G.tw.rfTime + ' seconds' + (G.tw.rfX > 1 ? ' with ' + G.tw.rfX + '× damage' : '');
// boards with a gate per player: whose field the boss walks around, so the others know whom to help
function bossAt(G) { const b = G.team && SQUARE && G.enemies.find(e => e.boss), q = b ? Math.floor(b.d / QB) : -1; return q < 0 || !G.names[q] ? '' : q === G.me ? ' · YOUR gate' : ' · ' + G.names[q] + '’s gate'; }
// a red full-screen flash for a Limit Break transformation
function flashLB() {
  if (Shared.fxOff) return;   // the toast still says it
  const el = document.createElement('div'); el.className = 'lbflash'; el.innerHTML = '<b>LIMIT BREAK</b>'; document.body.appendChild(el); setTimeout(() => el.remove(), 1500); }
function onEvent(ev) {
  if (ev.startsWith('limitbreak:')) { const [, i] = ev.split(':'); const c = Shared.G.cells[+i]; if (c) toast('LIMIT BREAK: ' + UNITS[c.u].name + '!'); flashLB(); return; }
  if (ev.startsWith('bond:')) { const p = +ev.split(':')[1]; const T = Shared.G.triCells() || [], n = T.filter(j => Shared.G.cells[j] && Shared.G.cells[j].bond).length, M = T.length ? Shared.G.mergeOf(T[0]) : null; if (M) toast(Shared.G.names[p] + ' is bonded! ' + M.n + ' ' + n + '/' + M.need.length + (p === Shared.G.me ? '' : ': bond yours too')); return; }
  if (ev.startsWith('rf:')) { const [, p, to, id] = ev.split(':'); if (+to === Shared.G.me) toast(Shared.G.names[+p] + ' sent you ' + UNITS[UIDX(id)].name + ' for ' + helpTx(Shared.G) + '!'); return; }
  if (ev.startsWith('siege:')) { const q = +ev.slice(6), G = Shared.G; toast(q === G.me ? 'Siege at YOUR gate! Ask your team for help' : 'Siege at ' + G.names[q] + '’s gate! Send a defender ➜'); buzz(60); return; }   // team play: every siege wave attacks one player
  if (ev === 'boss') { if (Shared.G.L.doom) toast('Doom boss! Move defenders off red tiles'); bossBanner(); }
  else if (ev === 'bossdown') { buzz([80, 50, 80]); toast('Boss down! Gems earned'); }
  else if (ev === 'stones') toast('Stone wave! Slow, but they resist every type');
  else if (ev === 'swarm') { if (!Shared.G.team) toast('Siege! 3 fast waves of many raiders: clear each one before the next comes. Splash and area skills are key'); buzz(60); }
  else if (ev.startsWith('glup:') || ev.startsWith('glfail:')) { const [k, i, lv] = ev.split(':'); glAnim(+i, +lv, k === 'glup'); }
  else if (ev === 'crowntrial') toast('Crown Trial! The Sand Wanderer must land ' + CROWN.hits + ' hits on bosses. Drag him close to the boss, boosters help');
  else if (ev === 'transform') toast('The Sand Wanderer became the Sand King! All allies +5% damage');
  else if (ev === 'split') toast('New raider! Cracked ×2 raiders split in two when beaten');
  else if (ev === 'shield') toast('Shielded raiders! Orange blocks Physical, blue blocks Special. Every hit wears it down');
  else if (ev === 'break') { Shared.brkRes = ''; toast(Shared.G.nBrk <= 1 ? 'Strategy break! Raiders are frozen: move, merge, sell and recruit' : 'Strategy break! 4 minutes to re-organize'); }
  else if (ev.startsWith('pick:')) { const a = ev.split(':'); if (+a[1] === Shared.G.me) pickResult(a[2]); }
  else if (ev.startsWith('doom:')) { const a = ev.split(':'); if (+a[1] === Shared.G.me) toast(UNITS[UIDX(a[2])].name + ' was destroyed on a red tile!'); }
  else if (ev === 'stoneboss') award('rock');
  else if (ev.startsWith('dodge:')) { if (+ev.split(':')[1] === Shared.G.me) { prog.dodges++; save(); if (prog.dodges >= 10) award('dodge'); } }
  else if (ev.startsWith('mark:')) { const a = ev.split(':'); if (+a[1] === Shared.G.me && !Shared.G._markTip) { Shared.G._markTip = 1; toast('Red tile! Move that defender to an empty tile'); } }
}
// one-time wave goals: first time a level reaches wave 50, 60 and 80, orbs go to your account
function checkMS() {
  if (!Shared.G || Shared.G.over || !Shared.G.wave) return;
  for (const m of MS) { const k = Shared.G.li + ':' + m; if (m > Shared.G.L.waves || Shared.G.wave < m || prog.ms[k]) continue; prog.ms[k] = 1; gainGems(msGems(Shared.G.li, m), 'Wave ' + m + ' goal'); }
  if (Shared.G.wave >= DAILY_WAVE) { const d = PLAYS.today(), md = Shared.G.team ? 'team' : 'solo'; if (prog.daily.day !== d) prog.daily = { day: d }; if (!prog.daily[md]) { prog.daily[md] = 1; gainGems(DAILY_G, Shared.G.team ? 'Daily team bonus' : 'Daily bonus'); } }
  if (Shared.G.wave >= 100) award('w100');
  const my = Shared.G.mythics(Shared.G.me); if (my >= 1) award('smith'); if (my >= 3) award('full');
}
function drawMarks(t) {
  for (const m of Shared.G.marks) {
    if (m.t <= 0) continue;
    const [x, y] = cellCenter(m.i), p = 0.5 + 0.5 * Math.sin(t * 14), q = Math.max(0, m.t / (m.d || 4.5));
    ctx.save();
    const gb = ctx.createLinearGradient(0, 0, 0, y); gb.addColorStop(0, 'rgba(255,40,40,0)'); gb.addColorStop(1, 'rgba(255,60,50,' + (0.45 + 0.25 * p) + ')');
    ctx.fillStyle = gb; ctx.fillRect(x - 10 - p * 3, 0, 20 + p * 6, y);
    ctx.fillStyle = 'rgba(255,230,220,' + (0.45 + 0.3 * p) + ')'; ctx.fillRect(x - 2.5, 0, 5, y);
    ctx.fillStyle = 'rgba(230,30,30,' + (0.3 + 0.25 * p) + ')'; rr(x - CW / 2 + 2, y - CH / 2 + 2, CW - 4, CH - 4, 9); ctx.fill();
    ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 30; ctx.stroke(); ctx.setLineDash([]);
    const cx = x + CW / 2 - 12, cy = y - CH / 2 + 12;
    ctx.fillStyle = 'rgba(40,0,0,.8)'; ctx.beginPath(); ctx.arc(cx, cy, 10, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 10, -Math.PI / 2, -Math.PI / 2 + q * 6.283); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 12px Rubik,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(Math.ceil(m.t), cx, cy + 0.5);
    ctx.restore();
  }
}
function closeSheets() { Shared.sel = -1; qaClose(); for (const s of ['sel', 'roul', 'upg', 'forge']) $(s).classList.remove('on'); }
// QUICK ACTIONS: tapping a full stack or a defender whose tap skill is ready shows small buttons right above it
// (Merge, the tap skill, and i for the full info). Defenders with nothing ready open the info sheet as before.
const QA = { i: -1, at: 0 };
const qaMine = i => !(Shared.G.team && modOf(i) !== Shared.G.me);
const qaHas = i => NET.actionsAvailable() && !!Shared.G.cells[i] && qaMine(i) && (Shared.G.canMerge(i) || Shared.G.canAct(i));
function qaClose() { if (QA.i < 0) return; QA.i = -1; $('qa').hidden = true; }
function qaOpen(i) { closeSheets(); Shared.sel = i; QA.i = i; QA.at = performance.now(); $('qa').hidden = false; qaSync(); }
function qaSync() {
  if (QA.i < 0) return;
  const G = Shared.G, i = QA.i, c = G && G.cells[i];
  if (!c || G.over) { Shared.sel = -1; return qaClose(); }
  if (!NET.actionsAvailable()) { Shared.sel = -1; return qaClose(); }
  const u = UNITS[c.u], m = G.canMerge(i), a1 = u.act ? G.canAct(i, u.lbAct ? 1 : undefined) : false, a2 = u.lbAct && u.lbAct.k !== 'swreset' ? G.canAct(i, 2) : false;
  if (!m && !a1 && !a2) { Shared.sel = -1; return qaClose(); }
  $('qaM').style.display = m ? '' : 'none'; $('qaA').style.display = a1 ? '' : 'none'; $('qaL').style.display = a2 ? '' : 'none';
  if (a1 && u.act) { const lb = isLBStep(u.act), t = (lb ? '✸ ' : '⚡ ') + u.act.n; $('qaA').classList.toggle('lbstep', lb); if ($('qaA').textContent !== t) $('qaA').textContent = t; }
  if (a2 && u.lbAct) { const t = '✸ ' + u.lbAct.n; if ($('qaL').textContent !== t) $('qaL').textContent = t; }
  const r = cv.getBoundingClientRect(), [x, y] = cellCenter(i), el = $('qa');
  el.style.left = Math.round(r.left + x * cv._s) + 'px'; el.style.top = Math.round(r.top + (y - CH / 2) * cv._s) + 'px';
}
$('qaM').onclick = () => { const i0 = QA.i; if (i0 < 0) return; const u0 = Shared.G.cells[i0] && UNITS[Shared.G.cells[i0].u], prev = cellsSnap(), j = doAct('m', i0); closeSheets(); if (j >= 0) { buzz(40); if (u0) animMerge(i0, u0, j, prev); newUnitToast(j, 1); Tutorial.onAction('merge', Shared.G); } };
$('qaA').onclick = () => { const i0 = QA.i; if (i0 < 0) return; if (armLamp(i0)) return; const u0 = Shared.G.cells[i0] && UNITS[Shared.G.cells[i0].u], j = doAct('a', i0, u0 && u0.lbAct ? 1 : undefined); closeSheets(); if (j >= 0) pulse(j); };
$('qaL').onclick = () => { const i0 = QA.i; if (i0 < 0) return; const j = doAct('a', i0, 2); closeSheets(); if (j >= 0) pulse(j); };
$('qaI').onclick = () => { const i0 = QA.i; if (i0 < 0) return; qaClose(); openSel(i0); };
for (const [id, t0] of [['sel', () => openSel.at || 0], ['qa', () => QA.at]]) $(id).addEventListener('click', e => { if (performance.now() - t0() < 450 && e.target.closest('button')) { e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('pointerdown', e => { if (QA.i >= 0 && !e.target.closest('#qa') && e.target !== cv) { Shared.sel = -1; qaClose(); } }, true);
function newUnitToast(j, quiet) { const u = UNITS[Shared.G.cells[j].u]; if (u.tier > 0) toast(TIERS[u.tier].name + ': ' + u.name + '!'); if (!quiet) pulse(j); }
const cellsSnap = () => Shared.G.cells.map(c => c ? { u: c.u, n: c.n } : null);

$('bRec').onclick = () => {
  if (!Shared.G || Shared.G.over) return;
  if (Shared.G.unitCount() >= Shared.G.unitMax()) return toast('Unit limit reached: merge or sell first');
  if (Shared.G.coins < Shared.G.cost) return toast('Not enough coins');
  const cost = Shared.G.cost, prev = cellsSnap();
  const i = doAct('r');
  if (i === RES_PENDING) { Shared.pendRec = performance.now(); squish($('bRec')); floatAt(elMid($('hCoin')), '−' + cost, '#ffd36b'); return; }
  if (i === RES_REJECTED) return;
  if (i < 0) return toast('No free spot. Merge or sell first');
  animRecruit(i, prev[i], cost); newUnitToast(i, 1);
};
$('bBoost').onclick = () => { if (Shared.G && Shared.G.canBoost() && doAct('b')) toast('2× Power! Your damage is doubled'); };
// game speed: solo 1× / 2× / 3×; team battles 1× / 1.5× / 2×, set by the host and sent to the guests in every snapshot
const nextSpd = () => Shared.G && Shared.G.team ? (Shared.speed >= 2 ? 1 : Shared.speed + 0.5) : Shared.speed % 3 + 1;
export function spdLabel() {
  const b = $('bSpd'), s = Shared.speed, lock = !!(Shared.G && Shared.G.team && NET.role !== 'host');
  b.classList.toggle('x2', s > 1 && s < 3); b.classList.toggle('x3', s >= 3); b.classList.toggle('spdlock', lock);
  b.firstChild.textContent = s + '×'; b.querySelector('small').textContent = lock ? 'host sets' : 'tap for ' + nextSpd() + '×';
}
$('bSpd').onclick = () => {
  if (Shared.G && Shared.G.team && NET.role !== 'host') return toast('Only the host can change the speed');
  if (!(Shared.G && Shared.G.team) && Shared.speed % 1) Shared.speed = 1;   // back from a team battle at 1.5×
  Shared.speed = nextSpd(); spdLabel();
};
$('bUp0').onclick = () => { if (Shared.G && Shared.G.canUp(0) && doAct('u', 0)) toast('Common, Rare & Epic trained'); };
$('bUp1').onclick = () => { if (Shared.G && Shared.G.canUp(1) && doAct('u', 1)) toast('Legendary, Mythic & Limit Break trained'); };
// haptics: a short vibration on a merge, a Mythic build and a boss defeat (phones only)
function buzz(p) { if (!navigator.vibrate) return; try { navigator.vibrate(p); } catch (e) { console.warn('vibrate failed', e); } }
$('bMergeAll').onclick = () => {
  if (!Shared.G || Shared.G.over) return; let n = 0;
  if (!NET.actionsAvailable()) return;
  const zc = Shared.G.zone(Shared.G.me);
  if (Shared.G.mirror) { for (const i of zc) if (Shared.G.canMerge(i)) { doAct('m', i); n++; } }
  else for (let k = 0; k < 6; k++) for (const i of zc) if (Shared.G.canMerge(i)) { const u0 = UNITS[Shared.G.cells[i].u], prev = cellsSnap(), j = doAct('m', i); if (j >= 0) animMerge(i, u0, j, prev); n++; }
  if (n) { buzz(40); Tutorial.onAction('merge', Shared.G); }
  toast(n ? n + ' merge' + (n > 1 ? 's' : '') + ' done' : 'No full stacks yet'); closeSheets();
};
// roulette
let spin = 0, spinning = false;
$('bRoul').onclick = () => { if (!Shared.G || Shared.G.over) return; const on = !$('roul').classList.contains('on'); closeSheets(); $('roul').classList.toggle('on', on); hud(); };
$('bUpg').onclick = () => { if (!Shared.G || Shared.G.over) return; const on = !$('upg').classList.contains('on'); closeSheets(); $('upg').classList.toggle('on', on); };
$('bRL').onclick = () => { if (Shared.G && Shared.G.canRL() && doAct('l')) toast('Recruit luck Lv ' + Shared.G.rl + '!'); };   // a team guest sees it at once too (net/team.js showNow)
document.querySelectorAll('[data-x]').forEach(b => b.onclick = closeSheets);
function rouletteUnavailableReason(k) {
  const G = Shared.G, tier = CFG.roulette[k].t;
  if (G.over) return 'Battle is over';
  if (G.unitCount() >= G.unitMax()) return 'Unit limit reached';
  if (!UNITS.some(u => u.tier === tier && !u.team && owned(u.id))) return 'Own ' + (tier === 3 ? 'an ' : 'a ') + TIERS[tier].name + ' first (Armory)';
  if (G.gems < G.rouletteCost(k)) return 'Not enough gems';
  return 'Need an empty tile or room in a matching stack';
}
[0, 1, 2].forEach(k => $('r' + k).onclick = () => {
  if (spinning) return;
  if (guestSpinning()) return toast('Spinning…');   // a guest's spin is still on its way to the host
  if (!Shared.G.canRoulette(k)) return toast(rouletteUnavailableReason(k));
  NET.pendingK = k; roulPrev = cellsSnap(); const res = doAct('o', k);
  if (res === RES_PENDING) { toast('Spinning…'); return; }
  if (res === RES_REJECTED) { NET.pendingK = null; roulPrev = null; return; }
  roulResult(res, k);
});
let roulPrev = null;
/** team guest: a spin sent to the host and not answered yet (at most 4 s, in case the answer got lost) */
const guestSpinning = () => NET.role === 'guest' && !!NET.pendingRoul && performance.now() - NET.pendingRoulAt < 4000;
function roulResult(res, k) {
  if (k == null) k = NET.pendingK || 0;
  if (res >= 0 && Shared.G.cells[res] && !(roulPrev && roulPrev[res] && roulPrev[res].u === Shared.G.cells[res].u)) { const c = Shared.G.cells[res]; c._hide = 1; setTimeout(() => { if (c._hide) c._hide = 0; }, 2600); }
  spinning = true;
  const target = res >= 0 ? [108, 252, 306][k] : 340;   // degrees inside each colour slice
  spin += 1080 + ((360 - target) - (spin % 360) + 360) % 360;
  $('wheel').style.transform = 'rotate(' + spin + 'deg)';
  setTimeout(() => {
    spinning = false;
    if (res >= 0 && Shared.G.cells[res]) { const u = UNITS[Shared.G.cells[res].u]; $('rMsg').textContent = 'Won ' + u.name + '!'; animRoulette(res); newUnitToast(res, 1); }
    else $('rMsg').textContent = 'No luck this time.';
  }, 950);
}
// mythic
const PURL = {};
const UNIT_ART_SET = new Set(UNIT_ART);
function portraitURL(id) {
  if (PURL[id]) return PURL[id];
  const c = document.createElement('canvas'); c.width = 60; c.height = 64;
  portrait(c, UNITS[UIDX(id)], UNITS[UIDX(id)].tier === MYTH ? 0.75 : 0.95);
  const url = c.toDataURL();
  // Don't permanently cache a procedural fallback while the bundled sprite is still decoding.
  const art = UNITS[UIDX(id)].lbOf ? UNITS[UIDX(id)].lbOf + '_lb' : id;
  if (!UNIT_ART_SET.has(art) || !Sprites.on || Sprites.has(art)) PURL[id] = url;
  return url;
}
function refreshArtUI() {
  for (const k of Object.keys(PURL)) delete PURL[k];
  if ($('armory').classList.contains('on')) renderArmory();
  if ($('udet').classList.contains('on') && $('udet').dataset.i != null) unitDetail(+$('udet').dataset.i);
  if ($('forge').classList.contains('on')) renderForge();
  if ($('sel').classList.contains('on') && Shared.sel >= 0 && Shared.G && Shared.G.cells[Shared.sel]) openSel(Shared.sel);
}
Sprites.onReady(refreshArtUI);
window.addEventListener('qala:art', refreshArtUI);
function portrait(cv, u, sc) { const g2 = cv.getContext('2d'); g2.setTransform(2, 0, 0, 2, 0, 0); g2.clearRect(0, 0, cv.width, cv.height);
  if (u.lbOf) { g2.translate(cv.width / 4, cv.height / 4); const k = Math.min(cv.width, cv.height) / 2 / 72; g2.scale(k, k); return drawGroup(g2, u, 1, 0, 0, { t: 0, ang: 0, a: 0, lb: 1 }); }   // a Limit Break form is drawn as on its tile
  drawUnit(g2, u, cv.width / 4, cv.height / 2 - 4, sc, { t: 0, ang: 0, a: 0 }); }
let fSel = null;
const recOf = id => RECIPES.find(r => r.m === id);
function ingState(id) { return Shared.G.count(id) > 0 ? 'ok' : owned(id) ? 'miss' : 'nown'; }
function renderForge() {
  const full = Shared.G.mythics() >= MAX_MYTHIC;
  // only the Mythics you own are listed (unlock more in the Armory)
  const info = MYTHIC_RECIPES.filter(r => owned(r.m)).map(r => ({ r, have: r.need.filter(id => Shared.G.count(id) > 0).length, own: true, ok: Shared.G.canCraft(r) }));
  if (!info.length) { $('fCount').textContent = Shared.G.mythics() + ' Mythics built'; $('fList').innerHTML = ''; $('fDet').innerHTML = '<p class="fnone">You don\'t own a Mythic yet. Unlock one with orbs in the Armory.</p>'; renderForge.key = forgeKey(); return; }
  if (!fSel || !recOf(fSel) || !owned(fSel)) { const best = info.slice().sort((a, b) => (b.ok - a.ok) || (b.have - a.have))[0]; fSel = best.r.m; }
  $('fCount').textContent = Shared.G.mythics() + ' Mythics built' + (full ? ' · limit reached' : '');
  $('fList').innerHTML = info.map(({ r, have, own, ok }) => `<button class="fc ${ok ? 'ready' : ''} ${own ? '' : 'locked'} ${r.m === fSel ? 'sel' : ''}" data-m="${r.m}">${r.easy ? '<span class="ez">EASY</span>' : ''}<canvas width="104" height="108" data-p="${UIDX(r.m)}"></canvas><i>${own ? have + '/3' : 'locked'}</i></button>`).join('');
  const r = recOf(fSel), m = UNITS[UIDX(fSel)], own = owned(fSel), ok = Shared.G.canCraft(r);
  const tiles = r.need.map(id => { const q = UNITS[UIDX(id)], s = ingState(id); return `<div class="ing ${s}"><canvas width="88" height="92" data-p="${UIDX(id)}"></canvas><small>${q.name}</small><i>${s === 'ok' ? 'On field' : s === 'miss' ? 'Missing' : 'Not owned'}</i></div>`; }).join('<b class="pl">+</b>');
  $('fDet').innerHTML = `<div class="fdh"><div><b>${m.name}</b> <span class="tag ${r.easy ? 'ez' : ''}">${r.easy ? 'EASY' : 'GRAND'}</span><small><img class="ico" src="${iconURL(m.id, 'pas')}">${m.pas.n}: ${m.pas.d}</small></div></div>
    <div class="rec">${tiles}<b class="pl">=</b><div class="ing out"><canvas width="88" height="92" data-p="${UIDX(fSel)}"></canvas><small>${m.name}</small><i style="background:#ff7a1a;color:#3a1600">Mythic</i></div></div>
    <button id="fBuild" ${ok ? '' : 'disabled'}>${!own ? 'Locked: unlock it with orbs in the Armory' : ok ? 'Build ' + m.name + '!' : full ? 'Mythic limit reached' : 'Put all 3 on the field'}</button>`;
  for (const c of document.querySelectorAll('#forge canvas[data-p]')) portrait(c, UNITS[+c.dataset.p], c.dataset.big ? 1.15 : UNITS[+c.dataset.p].tier === MYTH ? 0.85 : 1.05);
  renderForge.key = forgeKey();
}
const forgeKey = () => fSel + '|' + Shared.G.mythics() + '|' + RECIPES.map(r => r.need.map(id => Shared.G.count(id) > 0 ? 1 : 0).join('')).join(',');
$('fList').addEventListener('click', e => { const b = e.target.closest('.fc'); if (!b) return; fSel = b.dataset.m; renderForge(); });
$('fDet').addEventListener('click', e => { if (!e.target.closest('#fBuild')) return; const rec = recOf(fSel), src = forgeFrom(rec); const j = doAct('c', RECIPES.indexOf(rec)); if (j === RES_PENDING) { toast('Forging…'); closeSheets(); return; } if (j >= 0) { animForge(src, j); buzz([60, 40, 90]); toast('Mythic: ' + UNITS[Shared.G.cells[j].u].name + '!'); closeSheets(); } });
$('bMyth').onclick = () => { if (!Shared.G || Shared.G.over) return; const on = !$('forge').classList.contains('on'); closeSheets(); if (on) { renderForge(); $('forge').classList.add('on'); } };
function mythRows0(u) {
  const list = MYTHIC_RECIPES.filter(r => r.need.includes(u.id) && owned(r.m));   // only Mythics you own
  if (!list.length) return '';
  return `<div class="myline"><b>Mythics</b>${list.map(r => `<button class="mygrp" data-fm="${r.m}"><canvas class="mp" width="64" height="68" data-p="${UIDX(r.m)}"></canvas><span class="eq">=</span>${r.need.map(id => `<div class="mini ${Shared.G.count(id) > 0 ? 'ok' : ''} ${id === u.id ? 'me' : ''}"><canvas width="60" height="64" data-p="${UIDX(id)}"></canvas>${Shared.G.count(id) > 0 ? '<span class="ck">✓</span>' : ''}</div>`).join('')}</button>`).join('')}</div>`;
}
// the recipes fold behind one line ("Mythics · 2"); open or closed is remembered for the whole battle screen
let mythOpen = (() => { try { return localStorage.getItem('qala-sel-myth') === '1'; } catch (e) { return false; } })();
function mythRows(u) {
  const h = mythRows0(u); if (!h) return '';
  const n = MYTHIC_RECIPES.filter(r => r.need.includes(u.id) && owned(r.m)).length;
  return `<details class="sdd" id="sMyD"${mythOpen ? ' open' : ''}><summary><span>Used in Mythics</span><em>${n}</em></summary>${h}</details>`;
}
$('sMy').addEventListener('click', e => { const b = e.target.closest('[data-fm]'); if (!b) return; fSel = b.dataset.fm; closeSheets(); renderForge(); $('forge').classList.add('on'); });
// selecting tiles
function openSel(i) {
  if (!$('sel').classList.contains('on') || openSel.cell !== i) { openSel.at = performance.now(); sellArm = -1; }   // a fresh open: see the ghost-click guard below
  openSel.cell = i;
  $('roul').classList.remove('on'); $('upg').classList.remove('on');
  Shared.sel = i; const c = Shared.G.cells[i], u = UNITS[c.u], T = TIERS[u.tier];
  $('sN').textContent = u.name + ' ×' + c.n + ' · Lv ' + (u.heads ? Shared.G.ulv(u) : ulvl(u));
  $('sN').style.color = T.color;
  placePanels();
  $('sI').innerHTML = esc(T.name + ' · ' + (u.melee ? 'Melee' : 'Ranged')) + ' ' + dtTag(u) + ccTag(u) + ' ' + roleTag(u);
  const pct = Math.round(Shared.G.spChance(u) * 100);
  const chips = u.sp ? [['sp', u.sp.n, `<b>Skill · ${u.sp.n}</b> (${pct}% per attack): ${u.sp.d}.${limTags(abilityLimits(u, 'sp', u.sp))}`]] : [];   // the Caravan Trader has no skill
  if (u.pas) chips.push(['pas', u.pas.n, `<b>Passive · ${u.pas.n}</b>: ${u.pas.d}.${limTags(abilityLimits(u, 'pas', u.pas))}`]);
  if (u.ult) chips.push(['ult', u.ult.n, `<b>Ultimate · ${u.ult.n}</b>: ${u.ult.d}. Fires by itself when the gauge is full.${limTags(abilityLimits(u, 'ult', u.ult))}`]);
  if (u.act) chips.push(['act', u.act.n, `<b>Tap skill · ${u.act.n}</b>: ${u.act.d}.${limTags(abilityLimits(u, 'act', u.act))}`]);
  if (u.lbAct) chips.push(['lbact', u.lbAct.n, `<b>Tap skill · ${u.lbAct.n}</b>: ${u.lbAct.d}.${limTags(abilityLimits(u, 'act', u.lbAct))}`]);
  if (u.gemAct) chips.push(['gact', u.gemAct.n, `<b>Tap skill · ${u.gemAct.n}</b>: ${u.gemAct.d}.${limTags(abilityLimits(u, 'act', u.gemAct))}`]);
  if (u.quick) chips.push(['sp', u.quick.n, `<b>Auto · ${u.quick.n}</b>: ${u.quick.d}.${limTags(abilityLimits(u, 'quick', u.quick))}`]);
  if (u.swords) chips.push(['sw', SWORDS[c.sword || 0].n, '']);
  if (u.ult && u.ult.k === 'swdraw') chips.push(['sw5', 'Swords ' + heldSwords(c.sws).length + '/' + u.ult.max, '']);
  chips.push(['info', 'Info', u.info + '. ' + DT_NAME[u.dt] + ' attack: ' + dtHint(u.dt) + '.' + ccHint(u) + limTags(hitLimits(u))]);
  openSel.chips = chips;
  $('sAb').innerHTML = chips.map(([s, n], k) => s === 'info' ? `<button class="chip" data-ch="${k}">ⓘ Info</button>` : s === 'sw5' ? `<button class="chip" data-ch="${k}">⚔ ${n}</button>` : s === 'sw' ? `<button class="chip" data-ch="${k}" style="color:${SWORDS[c.sword || 0].col}"><span style="width:14px;height:14px;border-radius:4px;background:${SWORDS[c.sword || 0].col};margin-left:5px"></span>${n}</button>` : `<button class="chip" data-ch="${k}"><img src="${iconURL(u.id, s === 'lbact' || s === 'gact' ? 'act' : s)}" alt="">${n}${s === 'ult' || s === 'act' ? `<span class="gb ${s === 'act' ? (isLBStep(u.act) ? 'lb' : 'ac') : s === 'lbact' ? 'lb' : ''}" id="sG"></span>` : ''}</button>`).join('');
  const dk = openSel.open && openSel.open.u === c.u ? openSel.open.k : -1; showChip(dk);
  $('sMy').innerHTML = mythRows(u); for (const c of $('sMy').querySelectorAll('canvas[data-p]')) portrait(c, UNITS[+c.dataset.p], UNITS[+c.dataset.p].tier === MYTH ? 0.8 : 1);
  if ($('sMyD')) $('sMyD').addEventListener('toggle', () => { mythOpen = $('sMyD').open; try { localStorage.setItem('qala-sel-myth', mythOpen ? '1' : '0'); } catch (e) { console.warn('[sheet] could not remember the recipes fold', e); } });
  $('sMerge').disabled = !Shared.G.canMerge(i);
  $('sMerge').style.display = u.tier < 4 ? '' : 'none'; openSel.key = forgeKey();
  $('sInk').style.display = u.grow ? '' : 'none'; $('sInk').disabled = Shared.G.inkPartner(i) < 0; $('sInk').textContent = u.grow === 1 ? '⇪ Grow' : u.grow === 2 ? '⇪ Large' : 'Max size';
  $('sAct').style.display = u.act ? '' : 'none'; $('sAct').classList.toggle('lbstep', isLBStep(u.act));
  $('sGemAct').style.display = u.gemAct ? '' : 'none';
  $('sLbAct').style.display = u.lbAct && (!c.lb || u.lbAct.k === 'flock' || u.lbAct.k === 'swreset') ? '' : 'none';   // the Apex Hunter keeps growing his flock
  $('sLB').style.display = Shared.G.canLB(i) ? '' : 'none';
  const mineCell = !Shared.G.team || modOf(i) === Shared.G.me;
  if (!mineCell) { for (const b of ['sSell', 'sMerge', 'sInk', 'sAct', 'sLbAct', 'sGemAct', 'sLB']) $(b).style.display = 'none'; $('sI').innerHTML += esc(' · ' + (i === perchTile() ? 'fights for the whole team' : Shared.G.names[modOf(i)] + "'s zone")); }
  teamArm = '';
  const busy = c.away > 0 || !!c.rf;
  if (Shared.G.team && busy) { for (const b of ['sSell', 'sMerge', 'sInk', 'sAct', 'sLbAct', 'sGemAct', 'sLB']) $(b).style.display = 'none'; $('sGift').innerHTML = '';
    $('sI').innerHTML += esc(c.rf ? ' · sent by ' + Shared.G.names[c.rf.p] + ', back home in ' + Math.ceil(c.rf.t) + 's' : ' · helping a teammate, back in ' + Math.ceil(c.away) + 's'); }
  // team merge (Triple Bond): every player taps Bond on their piece; all bonded -> the team's unit on the Dragon Perch
  const TM = Shared.G.mergeOf(i), TC = TM ? Shared.G.triCells(i) : null, bondN = TC ? TC.filter(j => Shared.G.cells[j].bond).length : c.bond ? 1 : 0;
  $('sTB').style.display = TM && mineCell && !busy ? '' : 'none';
  $('sTB').disabled = !Shared.G.canBond(i);
  if (TM) $('sTB').textContent = c.bond ? '⛓ Bonded ' + bondN + '/' + TM.need.length : '⛓ ' + TM.n + (TC ? ' ' + bondN + '/' + TM.need.length : '');
  if (bondArm === i && performance.now() - bondArmT < 4000) $('sTB').textContent = 'Uses your Lv ' + ((c.pw || 0) + 1) + ' dragon. Sure?';
  if (TM) $('sTB').title = TM.n + ': ' + TM.need.map(id => UNITS[UIDX(id)].name).join(', ') + ', one per player. Everyone taps Bond to make the ' + UNITS[UIDX(TM.m)].name;
  // teammates: 🎁 gift (1 per 20 waves, not Mythics) and ➜ send for a while (data.ts TEAMWORK); every one needs a second tap
  { const G = Shared.G, canG = G.team && mineCell && !busy && G.giftLeft(G.me) && u.tier < MYTH, canR = G.team && mineCell && !busy && !u.summon && !u.grow, rfl = G.team ? G.rfLeft(G.me) : 0;
    $('sGift').innerHTML = canG || canR ? G.names.map((n, p) => p === G.me ? '' : `<span class="tmate" style="--zc:${ZONECOL[p]}"><span class="tmn"><i></i>${esc(n)}</span>${canG ? `<button class="ic gift" data-to="${p}" title="Gift this defender to ${esc(n)} (1 per 20 waves)" ${G.canGift(i, p) ? '' : 'disabled'}>🎁</button>` : ''}${canR ? `<button class="ic send" data-rf="${p}" title="Send to help ${esc(n)} for ${helpTx(G)} (${rfl} left)" ${G.canSend(i, p) ? '' : 'disabled'}>➜<sup>${rfl}</sup></button>` : ''}</span>`).join('') + '<small class="tmh" id="tmH"></small>' : '';
    $('sRf').innerHTML = ''; }
  if (!(Shared.G.team && busy)) $('sSell').style.display = T.sell ? '' : 'none';
  if (T.sell) $('sSell').textContent = 'Sell +' + (T.sell.coins ? T.sell.coins + ' 🪙' : T.sell.gems + ' 💎');   // the refund, on the button
  if (T.sell && sellArm === i && performance.now() - sellArmT < 3000) $('sSell').textContent = 'Sure? Tap again';   // keep the question while it stands
  $('sel').classList.add('on');
  selLive();
}
// what a whole family has in common, read from the data (nothing is shown for a mixed family)
const famRole = f => { const us = f.ids.map(id => UNITS[UIDX(id)]).filter(Boolean), all = fn => us.length > 0 && us.every(fn), parts = [];
  if (all(u => u.melee)) parts.push('close combat'); else if (all(u => !u.melee)) parts.push('long range');
  if (all(u => u.dt === 'p')) parts.push('physical'); else if (all(u => u.dt === 's')) parts.push('special');
  if (all(u => u.cc === 'stun')) parts.push('stun'); else if (all(u => u.cc === 'slow')) parts.push('slow');
  return parts.length ? ` <small class="famrole">${parts.join(' · ')}</small>` : ''; };
function showChip(k) {
  const c = Shared.G.cells[Shared.sel]; if (!c) return;
  openSel.open = k >= 0 ? { u: c.u, k } : null;
  document.querySelectorAll('#sAb .chip').forEach((b, j) => b.classList.toggle('on', j === k));
  const ch = openSel.chips[k];
  let txt = ch ? ch[2] : '';
  if (ch && ch[0] === 'sw') txt = SWORDS.map((S, j) => `<span style="color:${S.col};font-weight:${j === (c.sword || 0) ? 900 : 600}">${j === (c.sword || 0) ? '▶ ' : ''}${S.n} (${Math.round(S.p * 100)}%)</span>: ${S.d}`).join('<br>');
  if (ch && ch[0] === 'sw5') { const h = heldSwords(c.sws); txt = AWAKE.map((S, j) => `<span style="color:${S.col};font-weight:${h.includes(j) ? 900 : 600}">${h.includes(j) ? '▶ ' : ''}${S.n}${h.includes(j) ? ' (in hand)' : ''}</span>: ${S.d}`).join('<br>'); }
  $('sDet').innerHTML = txt; $('sDet').classList.toggle('on', !!txt);
}
$('sAb').addEventListener('click', e => { const b = e.target.closest('[data-ch]'); if (!b) return; const k = +b.dataset.ch; showChip(openSel.open && openSel.open.k === k ? -1 : k); });
$('sInk').onclick = () => { if (Shared.sel < 0) return; const j = doAct('k', Shared.sel); if (j === RES_PENDING) return closeSheets(); if (j >= 0) { pulse(j); toast(UNITS[Shared.G.cells[j].u].name + '!'); openSel(j); } };
let bondArm = -1, bondArmT = 0;
$('sTB').onclick = () => { if (Shared.sel < 0) return;
  { const c = Shared.G.cells[Shared.sel]; if (c && (c.pw || 0) > 0 && !(bondArm === Shared.sel && performance.now() - bondArmT < 4000)) { bondArm = Shared.sel; bondArmT = performance.now(); openSel(Shared.sel); return; } bondArm = -1; }   // a fed Crystal Dragon would be used up: ask once more
  const j = doAct('tb', Shared.sel); if (j === RES_PENDING) { toast('Bonded! Waiting for your team'); return closeSheets(); } if (j >= 0) { pulse(j); Shared.G.cells[j] && UNITS[Shared.G.cells[j].u].team ? closeSheets() : openSel(Shared.sel); } };
$('sLB').onclick = () => { if (Shared.sel < 0) return; const j = doAct('lb', Shared.sel); if (j === RES_PENDING) return closeSheets(); if (j >= 0) { pulse(j); openSel(Shared.sel); } };
/* Beacon Tower: after its button, the next tap on an ally moves the light there (lampArm: its tile, for 8 seconds) */
let lampArm = -1, lampT = 0;
function armLamp(i) { const c = Shared.G.cells[i], u = c && UNITS[c.u]; if (!u || !u.act || u.act.k !== 'lamp') return false; closeSheets(); lampArm = i; lampT = performance.now(); toast('Tap the ally who should stand in the light'); return true; }
function lampTap(i) {
  const from = lampArm; lampArm = -1; if (from < 0 || performance.now() - lampT > 8000 || i < 0 || i === from) return false;
  const G = Shared.G, c = G.cells[i]; if (!c || (G.team && modOf(i) !== G.me)) { toast('The light only shines on your own defenders'); return true; }
  if (c.lit) { toast(UNITS[c.u].name + ' already stands in the light'); return true; }
  const j = doAct('a', from, 100 + i); if (j >= 0 || j === RES_PENDING) { pulse(i); toast(UNITS[c.u].name + ' attacks 50% faster'); } else toast('The light can not go there'); return true;
}
$('sAct').onclick = () => { if (Shared.sel < 0) return; if (armLamp(Shared.sel)) return; const u0 = Shared.G.cells[Shared.sel] && UNITS[Shared.G.cells[Shared.sel].u], j = doAct('a', Shared.sel, u0 && u0.lbAct ? 1 : undefined); if (j === RES_PENDING) return closeSheets(); if (j >= 0) { pulse(j); openSel(Shared.sel); } };
$('sGemAct').onclick = () => { if (Shared.sel < 0) return; const j = doAct('a', Shared.sel, 3); if (j === RES_PENDING) return; if (j >= 0) { pulse(j); openSel(Shared.sel); } };   // stays open: draw again at once
let sheathArm = -1, sheathT = 0;   // Sheathe Swords asks once: a wrong tap would cost him all his swords
$('sLbAct').onclick = () => { if (Shared.sel < 0) return; const uS = Shared.G.cells[Shared.sel] && UNITS[Shared.G.cells[Shared.sel].u];
  if (uS && uS.lbAct && uS.lbAct.k === 'swreset' && !(sheathArm === Shared.sel && performance.now() - sheathT < 3000)) { sheathArm = Shared.sel; sheathT = performance.now(); buzz(15); return selLive(); }
  sheathArm = -1; const j = doAct('a', Shared.sel, 2); if (j === RES_PENDING) return closeSheets(); if (j >= 0) { pulse(j); openSel(Shared.sel); } };
// a tap skill that works toward a Limit Break (it only matters for the transformation) looks different from a battle tap skill
const isLBStep = A => !!A && /^Limit Break only/.test(A.d || '');
function actLabel(c, u, A = u.act) {
  if (!A) return '';
  if (A.k === 'levelup') { const lv = (c.pw || 0) + 1; return lv >= u.gl.max ? 'Max level 10 · blue flames' : 'Level up · ' + u.gl.cost + ' gem · ' + Math.round(Shared.G.glChance(c) * 100) + '% (Lv ' + lv + '→' + (lv + 1) + ')'; }
  if (A.k === 'empower') return (c.pw || 0) >= A.max ? 'Fully empowered (Lv 10)' : 'Empower · ' + Shared.G.empCost(c, A) + ' gems (Lv ' + (c.pw || 0) + '/' + A.max + ')';
  if (A.k === 'temper') return c.tempered ? 'Blade Tempered · ready!' : A.n + ' · 1 gem';
  if (A.k === 'furnace') { const p = c.prs || 0; return p >= 10 ? 'Steam 10/10 · ready!' : A.n + ' · ' + p + '/10 steam'; }
  if (A.k === 'hearth') { const d = c.drg || 0; return d >= 2 ? 'Hearth 2/2 · ready!' : A.n + ' · ' + d + '/2 dragons'; }
  if (A.k === 'fuseStorm') return (c.stormFused || (Shared.sel >= 0 && Shared.G && Shared.G.canLB && Shared.G.canLB(Shared.sel))) ? 'Storm Fused · ready!' : A.n + ' · Storm Archer';
  if (A.k === 'hammer') { const h = Array.isArray(c.ham) ? c.ham.length : (c.ham || 0); return h >= LB_HAMMER.length ? 'Hammer ' + LB_HAMMER.length + '/' + LB_HAMMER.length + ' · ready!' : A.n + ' · ' + h + '/' + LB_HAMMER.length + ' golems'; }
  if (A.k === 'flock') { const f = c.flk || 0, mx = c.lb ? FLOCK.apexMax : FLOCK.max; return f >= mx ? 'Flock ' + f + '/' + mx + ' · full' : A.n + ' · ' + f + '/' + mx + ' (5 gems)'; }
  if (A.k === 'swgem') { const n = heldSwords(c.sws).length; return n >= u.ult.max ? 'Swords ' + n + '/' + u.ult.max + ' · full' : A.n + ' · ' + n + '/' + u.ult.max + ' (' + A.gems + ' gem)'; }
  if (A.k === 'swreset') return sheathArm >= 0 && sheathArm === Shared.sel && performance.now() - sheathT < 3000 ? 'Sure? Tap again' : 'Sheathe swords (' + heldSwords(c.sws).length + ')';
  if (A.k === 'dominion' && !((c.actCd || 0) > 0)) return A.n + ' · ' + armySize(A, c.pk) + ' warriors';
  if (A.k === 'fracture' && !((c.actCd || 0) > 0) && !Shared.G.canAct(Shared.sel, 1)) return A.n + ' · needs a boss in reach';
  if (A.k === 'lockdown' && !((c.actCd || 0) > 0)) { const G = Shared.G, n = G.lockCost(G.me); return A.n + ' · ' + n + ' gems' + (G.gems < n ? ' · not enough' : G.canAct(Shared.sel, 1) ? '' : ' · needs a boss in reach'); }
  if (A.k === 'uplink') return c.synced ? 'Orbital Synced · ready!' : A.n + ' · 4 Tech';
  if (A.k === 'drawArrow') { const s = c.sarr || 0; return s >= 3 ? 'Solar Arrows 3/3 · ready!' : A.n + ' · ' + s + '/3 (120c)'; }
  if (A.k === 'serve' && c.serveWave === Shared.G.wave) return 'Used this wave';
  if ((c.actCd || 0) > 0 && (A.free || c.mana >= 100)) { const s = Math.ceil(c.actCd); return 'Ready in ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  if (!A.free && c.mana < 100) return A.n + ' · ' + Math.floor(c.mana) + '%';
  if (A.k === 'spawn' && !Shared.G.cells.some(d => !d)) return 'Needs an empty tile';
  return A.n + '!';
}
function fmtN(n) { return n < 1000 ? (n < 10 ? n.toFixed(1) : Math.round(n) + '') : n < 1e6 ? (n / 1e3).toFixed(1) + 'K' : (n / 1e6).toFixed(2) + 'M'; }
function selLive() {
  const c = Shared.G.cells[Shared.sel]; if (!c) return; const u = UNITS[c.u], f = Shared.G.cellInfo(Shared.sel);
  const bon = [];
  if (ulvl(u) > 1) bon.push('Level +' + Math.round((unitLvMult(u, ulvl(u)) - 1) * 100) + '%');
  const tr = Shared.G.up[u.tier < 4 ? 0 : 1]; if (tr) bon.push('Training +' + tr * 20 + '%');
  if (f.rally) bon.push('Neighbour aura +' + Math.round(f.rally * 100) + '%'); if (f.fam) bon.push('Family banner +' + Math.round(f.fam * 100) + '%'); if (f.all) bon.push("Sun's Blessing +10%");
  if (f.buff) bon.push("King's Roar +" + Math.round(f.buff * 100) + '%'); if (Shared.G.boostT > 0) bon.push('2× Power'); if (f.spd) bon.push('Speed +' + Math.round(f.spd * 100) + '%'); if (Shared.G.richB()) bon.push('Treasury +' + Math.round(Shared.G.richB() * 100) + '%'); if (Shared.G.standB()) bon.push('Last Stand +' + Math.round(Shared.G.standB() * 100) + '%'); if (prog.pk[u.melee ? 'melee' : 'ranged']) bon.push((u.melee ? 'Melee' : 'Ranged') + ' hall +' + prog.pk[u.melee ? 'melee' : 'ranged'] * 4 + '%');
  $('sSt').innerHTML = `<div class="i-dmg" title="Damage per hit"><small>Damage / hit</small><b>${fmtN(f.dmg)}</b></div><div class="i-spd" title="Attacks per second"><small>Attacks / s</small><b>${f.rate.toFixed(2)}/s</b></div><div class="i-dps" title="Damage per second"><small>Damage / s</small><b>${fmtN(f.dps)}${f.area ? '+' : ''}</b></div><div class="i-rng" title="Reach"><small>Reach</small><b>${reachW(u)}</b></div>` +
    (bon.length ? `<div class="sbon">Boosts ×${f.mult.toFixed(2)}: ${bon.join(' · ')}</div>` : '');
  if ($('sG')) $('sG').style.width = Math.min(100, c.mana) + '%';
  { const lbb = $('sLB'), ok = Shared.G.canLB(Shared.sel); lbb.style.display = ok ? '' : 'none'; }
  if (u.act) { const ok = Shared.G.canAct(Shared.sel, u.lbAct ? 1 : undefined); $('sAct').disabled = !ok; $('sAct').classList.toggle('rdy', ok); $('sAct').textContent = (isLBStep(u.act) ? '✸ ' : '⚡ ') + actLabel(c, u, u.act); }
  if (u.lbAct && (!c.lb || u.lbAct.k === 'flock' || u.lbAct.k === 'swreset')) { const okL = Shared.G.canAct(Shared.sel, 2); $('sLbAct').disabled = !okL; $('sLbAct').classList.toggle('rdy', okL); $('sLbAct').textContent = '✸ ' + actLabel(c, u, u.lbAct); }
  if (u.gemAct) { const okG = Shared.G.canAct(Shared.sel, 3); $('sGemAct').disabled = !okG; $('sGemAct').classList.toggle('rdy', okG); $('sGemAct').textContent = '💎 ' + actLabel(c, u, u.gemAct); }
  if (u.grow) $('sInk').disabled = Shared.G.inkPartner(Shared.sel) < 0;
}
let sellArm = -1, sellArmT = 0;   // Epic and higher: the first tap on Sell asks, a second tap within 3 s sells
$('sSell').onclick = () => { if (Shared.sel < 0) return;
  const cu = Shared.G.cells[Shared.sel] && UNITS[Shared.G.cells[Shared.sel].u];
  if (cu && cu.tier >= 3 && !(sellArm === Shared.sel && performance.now() - sellArmT < 3000)) { sellArm = Shared.sel; sellArmT = performance.now(); $('sSell').textContent = 'Sure? Tap again'; buzz(15); return; }
  sellArm = -1; const i0 = Shared.sel, u0 = Shared.G.cells[i0] && UNITS[Shared.G.cells[i0].u], coins0 = Shared.G.coins; const r = doAct('s', Shared.sel); if (u0 && r !== -1) animSell(i0, u0, r === RES_PENDING ? 0 : Shared.G.coins - coins0); if (r === RES_PENDING) return closeSheets(); Shared.G.cells[Shared.sel] ? openSel(Shared.sel) : closeSheets(); };
$('sMerge').onclick = () => { if (Shared.sel < 0) return; const i0 = Shared.sel, u0 = Shared.G.cells[i0] && UNITS[Shared.G.cells[i0].u], prev = cellsSnap(), j = doAct('m', Shared.sel); closeSheets(); if (j >= 0) { buzz(40); if (u0) animMerge(i0, u0, j, prev); newUnitToast(j, 1); Tutorial.onAction('merge', Shared.G); } };
let teamArm = '', teamArmT = 0;   // gift / send: the first tap marks the button, a second tap within 3 s sends
$('sGift').addEventListener('click', e => { const b = e.target.closest('button[data-to],button[data-rf]'); if (!b || b.disabled || Shared.sel < 0) return;
  const gift = b.dataset.to != null, to = +(gift ? b.dataset.to : b.dataset.rf), key = (gift ? 'g' : 'r') + to + ':' + Shared.sel;
  if (teamArm !== key || performance.now() - teamArmT > 3000) {
    teamArm = key; teamArmT = performance.now(); buzz(15);
    for (const o of $('sGift').querySelectorAll('.arm')) o.classList.remove('arm'); b.classList.add('arm');
    $('tmH').textContent = (gift ? '🎁 Gift to ' : '➜ ' + helpTx(Shared.G) + ', to ') + Shared.G.names[to] + '? Tap again'; return; }
  teamArm = '';
  if (gift) { const r = doAct('g', Shared.sel, to); closeSheets(); const ok = r === RES_PENDING || r >= 0; toast(ok ? '🎁 Gift sent to ' + Shared.G.names[to] + '!' : 'Could not send that gift'); if (ok) award('gift'); }
  else { const r = doAct('rf', Shared.sel, to); closeSheets(); toast(r === RES_PENDING || r >= 0 ? '➜ Helping ' + Shared.G.names[to] + ' for ' + helpTx(Shared.G) : 'That field has no place for help right now'); } });
// DRAG TO MOVE. Press one of your own defenders and drag: it follows the finger and, dropped on another tile of your field,
// swaps places with it. That is the same 'w' action as selecting it and tapping that tile, so no rule changes. A press that
// does not move is a tap and opens the defender's info when the finger lifts.
const DRAG = { i: -1, id: -1, x0: 0, y0: 0, on: false, over: -1, c: null };
const DRAG_START = 9, DRAG_LIFT = 0.42;   // px a finger may wobble before it counts as a drag; how far above the finger the defender is held (tiles)
const boardXY = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / cv._s, (e.clientY - r.top) / cv._s]; };
function dragStop(back) {   // let go without a move: the defender glides home
  const c = DRAG.c; if (c && c._drag) { if (back && Shared.G && Shared.G.cells[DRAG.i] === c) c._sl = { dx: c._drag.dx, dy: c._drag.dy, t0: nowS() }; c._drag = null; }
  try { cv.releasePointerCapture(DRAG.id); } catch (err) { /* the touch already ended */ }
  DRAG.i = -1; DRAG.id = -1; DRAG.on = false; DRAG.over = -1; DRAG.c = null;
}
cv.addEventListener('pointermove', e => {
  if (DRAG.i < 0 || e.pointerId !== DRAG.id) return;
  if (!Shared.G || Shared.G.over || Shared.G.cells[DRAG.i] !== DRAG.c) return dragStop(false);
  const [x, y] = boardXY(e);
  if (!DRAG.on) { if (Math.hypot(x - DRAG.x0, y - DRAG.y0) * cv._s < DRAG_START) return; DRAG.on = true; closeSheets(); }
  const [cx, cy] = cellCenter(DRAG.i);
  DRAG.c._drag = { dx: x - cx, dy: y - cy - (e.pointerType === 'mouse' ? 0 : CH * DRAG_LIFT) }; DRAG.c._sl = null; DRAG.over = cellAt(x, y);
});
cv.addEventListener('pointerup', e => {
  if (DRAG.i < 0 || e.pointerId !== DRAG.id) return;
  const from = DRAG.i, a = DRAG.c, held = Shared.G && !Shared.G.over && Shared.G.cells[from] === a;
  if (!DRAG.on) { dragStop(false); if (held) { if (qaHas(from)) qaOpen(from); else openSel(from); } return; }   // a tap: quick buttons when something is ready, otherwise its info
  const [x, y] = boardXY(e), to = cellAt(x, y), at = a._drag;
  if (!held || to < 0 || to === from) return dragStop(true);
  if (to === perchTile()) {   // a piece dropped on the team tile bonds, as its button does (which asks first when it would use up a grown one)
    dragStop(true); if (Shared.G.canBond(from)) { openSel(from); $('sTB').click(); } else perchInfo(); return; }
  if (modOf(to) !== modOf(from)) { dragStop(true); if (Shared.G.team) toast('That zone belongs to ' + Shared.G.names[modOf(to)]); return; }
  const b = Shared.G.cells[to]; dragStop(false); doAct('w', from, to);
  const ia = Shared.G.cells.indexOf(a);
  if (ia >= 0 && ia !== from) { animMove(a, b, from, to); const [xa, ya] = cellCenter(ia), [xf, yf] = cellCenter(from); if (at) a._sl = { dx: xf + at.dx - xa, dy: yf + at.dy - ya, t0: nowS() }; }   // it glides from where the finger let go
  else if (at && Shared.G.cells[from] === a) a._sl = { dx: at.dx, dy: at.dy, t0: nowS() };   // team guest: the host moves it a moment later
});
cv.addEventListener('pointercancel', e => { if (e.pointerId === DRAG.id) dragStop(true); });
cv.addEventListener('lostpointercapture', e => { if (e.pointerId === DRAG.id && DRAG.i >= 0) dragStop(true); });
cv.addEventListener('pointerdown', e => {
  if (!PAN.on || !Shared.G || Shared.G.over || DRAG.i >= 0) return;
  const [x, y] = boardXY(e), i = cellAt(x, y), G = Shared.G, mine = j => !G.team || modOf(j) === G.me;
  if (i >= 0 && ((G.cells[i] && mine(i)) || (Shared.sel >= 0 && mine(i) && modOf(i) === modOf(Shared.sel)))) return;   // your defenders: tap / drag / move as usual
  e.stopImmediatePropagation(); PAN.id = e.pointerId; PAN.y0 = e.clientY; PAN.p0 = PAN.y; PAN.x0 = e.clientX; PAN.px0 = PAN.x; PAN.moved = false; PAN.ev = { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId };
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* the touch already ended */ }
}, true);
cv.addEventListener('pointermove', e => { if (PAN.id !== e.pointerId) return; e.stopImmediatePropagation(); const dy = e.clientY - PAN.y0, dx = e.clientX - PAN.x0; if (!PAN.moved && Math.hypot(dx, dy) < 8) return; PAN.moved = true; PAN.y = PAN.p0 - dy; PAN.x = PAN.px0 - dx; applyPan(); }, true);
const panEnd = e => { if (PAN.id !== e.pointerId) return; e.stopImmediatePropagation(); PAN.id = -1; try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* the touch already ended */ } if (!PAN.moved && e.type === 'pointerup' && PAN.ev) tapDown(PAN.ev); };   // no movement: it was a tap
cv.addEventListener('pointerup', panEnd, true); cv.addEventListener('pointercancel', panEnd, true);
$('stage').addEventListener('wheel', e => { if (!PAN.on) return; e.preventDefault(); if (e.shiftKey) PAN.x += e.deltaY; else { PAN.y += e.deltaY; PAN.x += e.deltaX; } applyPan(); }, { passive: false });
cv.addEventListener('pointerdown', e => tapDown(e));
function tapDown(e) {
  if (!Shared.G || Shared.G.over) return;
  if (DRAG.i >= 0) return;   // a second finger while one is holding a defender
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / cv._s, y = (e.clientY - r.top) / cv._s;
  const i = cellAt(x, y);
  if (lampArm >= 0 && lampTap(i)) return;
  if (i < 0) return closeSheets();
  if (QA.i >= 0) { const was = QA.i; closeSheets(); if (was === i) return; }   // quick buttons open: a tap elsewhere is a fresh tap, never a move
  if (i === perchTile()) { if (Shared.G.cells[i]) openSel(i); else { closeSheets(); perchInfo(); } return; }   // the middle tile belongs to the whole team
  if (Shared.G.team && modOf(i) !== Shared.G.me) { if (Shared.G.cells[i]) { openSel(i); } else { closeSheets(); toast('That zone belongs to ' + Shared.G.names[modOf(i)]); } return; }
  if (Shared.sel >= 0 && Shared.sel !== i && modOf(Shared.sel) === modOf(i)) { const a = Shared.G.cells[Shared.sel], b = Shared.G.cells[i], from = Shared.sel; doAct('w', Shared.sel, i); if (a && Shared.G.cells.indexOf(a) >= 0 && Shared.G.cells.indexOf(a) !== from) animMove(a, b, from, i); closeSheets(); return; }
  if (Shared.sel === i) return closeSheets();
  if (Shared.G.cells[i]) {   // wait for the finger: a tap opens the info, a drag moves the defender
    DRAG.i = i; DRAG.id = e.pointerId; DRAG.x0 = x; DRAG.y0 = y; DRAG.on = false; DRAG.over = i; DRAG.c = Shared.G.cells[i];
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* the touch already ended */ }
  }
}

/* ---------- board drawing ---------- */
// board art is drawn once into an offscreen canvas and reused every frame
/* moved to S (src/state/shared.ts): boardCv */
const BOARDS = [
  { ground: ['#f3d9a0', '#e3b874'], road: ['#a77d4c', '#c99a5c'], cob: ['#d8ad6e', '#cfa263', '#c4955a', '#ddb679', '#bf8f55'], edge: ['#9a7146', '#8a633c'], wall: '#a8814e', wallD: '#6e4f2a', tower: '#b8915c', field: ['#a5d06c', '#7fb24a'], deco: 'grass', flag: ['#e4572e', '#0f8a7a'], tuft: '#6f9a3a' },
  { ground: ['#f7e0a8', '#eccb85'], road: ['#b08a5a', '#d1aa72'], cob: ['#e3bd82', '#d9b177', '#cfa66c', '#e8c68d', '#c99d63'], edge: ['#a07a4c', '#8f6a40'], wall: '#c9a06a', wallD: '#8a6a3b', tower: '#d6b07a', field: ['#f4d897', '#e3bd72'], deco: 'ripple', flag: ['#c0392b', '#3a4f9e'], tuft: '#a8a040' },
  { ground: ['#d98d5f', '#c0703f'], road: ['#7a4a36', '#94604a'], cob: ['#a8735a', '#9c6a52', '#b07c62', '#8f5e48', '#a06e56'], edge: ['#5e3a2a', '#6e4432'], wall: '#9a5a3e', wallD: '#5e3424', tower: '#b06a48', field: ['#dc9a6e', '#c27850'], deco: 'cracks', flag: ['#f2c14e', '#0f8a7a'], tuft: '#8a7a3a' },
  { ground: ['#7d9a6a', '#5f7d52'], road: ['#5d636c', '#767d87'], cob: ['#8a929c', '#7f8791', '#959da7', '#737b85', '#868e98'], edge: ['#4a5058', '#3e444c'], wall: '#6a717b', wallD: '#3a3f46', tower: '#7d848e', field: ['#74a05e', '#567f45'], deco: 'puddles', flag: ['#2b8fd6', '#f2c14e'], tuft: '#3f6a32' },
  { ground: ['#4a4f5c', '#363a45'], road: ['#2e3038', '#43464f'], cob: ['#5a5d66', '#52555e', '#62656e', '#4a4d56', '#585b64'], edge: ['#25272e', '#1e2026'], wall: '#3a3f4a', wallD: '#1d2026', tower: '#4a505c', field: ['#5d6273', '#474c5b'], deco: 'inlay', flag: ['#c0392b', '#d9a63a'], tuft: '#5a6a4a' },
  { ground: ['#5a2a1e', '#3a1812'], road: ['#2a1410', '#40201a'], cob: ['#5e2c20', '#56281c', '#663226', '#4e2418', '#5a2a1e'], edge: ['#1e0c08', '#2a120c'], wall: '#4a2018', wallD: '#220c08', tower: '#5a2a20', field: ['#6a3022', '#4a2018'], deco: 'cracks', flag: ['#ff4a1a', '#2a0a0a'], tuft: '#7a3a1a' },
  { ground: ['#2c2430', '#1c1620'], road: ['#141018', '#262030'], cob: ['#3a3242', '#342c3c', '#40384a', '#2e2836', '#38303f'], edge: ['#0e0a12', '#16101a'], wall: '#2a2232', wallD: '#0e0a12', tower: '#3a3044', field: ['#3a2c3e', '#2a2030'], deco: 'ripple', flag: ['#c0392b', '#1a1020'], tuft: '#4a3a50' },
  { ground: ['#3a1a1a', '#220e0e'], road: ['#1a0c0c', '#2e1616'], cob: ['#4a2a2a', '#422424', '#52302e', '#3a2020', '#48282a'], edge: ['#140606', '#1e0a0a'], wall: '#3a1c1c', wallD: '#120606', tower: '#4a2424', field: ['#4a2020', '#321414'], deco: 'inlay', flag: ['#ff2a2a', '#d9a63a'], tuft: '#5a2a2a' }
];
function buildBoard() {
  const B = BOARDS[Shared.THEME] || BOARDS[0];
  const sc = cv._s * dpr;
  Shared.boardCv = document.createElement('canvas'); Shared.boardCv.width = cv.width; Shared.boardCv.height = cv.height;
  const c = Shared.boardCv.getContext('2d'); c.setTransform(sc, 0, 0, sc, 0, 0);
  const R = srand(7 + Shared.THEME), RR = (a, b) => a + R() * (b - a);
  const rrc = (x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
  {
  const g1 = c.createLinearGradient(0, 0, W, H); g1.addColorStop(0, B.ground[0]); g1.addColorStop(1, B.ground[1]);
  c.fillStyle = g1; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 1.2;
  for (let k = 0; k < 26; k++) { const y0 = RR(-10, H + 10), x0 = RR(-40, W); c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x0 + 30, y0 - 6, x0 + 60, y0 + 6, x0 + 95, y0); c.stroke(); }
  for (let k = 0; k < 260; k++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.25)'; c.fillRect(RR(0, W), RR(0, H), 1.1, 1.1); }
  c.lineJoin = 'round';
  const road = () => { c.beginPath(); for (const L of roadLines()) L.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); };
  c.lineCap = TEAMN > 1 ? 'square' : 'butt';
  c.strokeStyle = B.road[0]; c.lineWidth = 42; road(); c.stroke();
  c.strokeStyle = B.road[1]; c.lineWidth = 36; road(); c.stroke(); c.lineCap = 'butt';
  const cobbleCols = B.cob;
  for (const [d0, d1] of roadSpans()) for (let d = d0; d < d1; d += 8.5) {
    const [x, y] = pathPos(d), [x2, y2] = pathPos(d + 1), ang = Math.atan2(y2 - y, x2 - x);
    for (let lane = -1; lane <= 1; lane++) {
      const off = lane * 11 + (Math.floor(roadProg(d) / 8.5) % 2 ? 2.5 : -2.5) * (lane === 0 ? 1 : 0);
      const px = x - Math.sin(ang) * off, py = y + Math.cos(ang) * off;
      c.save(); c.translate(px, py); c.rotate(ang + RR(-0.15, 0.15));
      c.fillStyle = cobbleCols[Math.floor(R() * cobbleCols.length)]; rrc(-3.6, -4.4, 7.2, 8.8, 2.4); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.7; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(-2.6, -3.6, 2.4, 1.2);
      c.restore();
    }
  }
  for (const off of [-20.5, 20.5]) for (const [d0, d1] of roadSpans()) for (let d = d0; d < d1; d += 6.5) {
    const [x, y] = pathPos(d), [x2, y2] = pathPos(d + 1), ang = Math.atan2(y2 - y, x2 - x);
    const px = x - Math.sin(ang) * off, py = y + Math.cos(ang) * off;
    c.save(); c.translate(px, py); c.rotate(ang); c.fillStyle = R() < 0.5 ? B.edge[0] : B.edge[1]; rrc(-3, -1.6, 6, 3.2, 1.2); c.fill(); c.restore();
  }
  for (let fi = 0; fi < TEAMN; fi++) { c.save(); c.translate(...fieldAt(fi));
  const tuft = (x, y, s) => { c.strokeStyle = B.tuft; c.lineWidth = 1.1; c.lineCap = 'round'; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + k * 1.2 * s, y - 3 * s, x + k * 2 * s, y - 5 * s); c.stroke(); } };
  const pebble = (x, y, s) => { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x, y, 2.2 * s, 1.5 * s, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x - s, y - s * 0.8, s, 0.6); };
  for (let k = 0; k < 18; k++) { const side = k % 4, t = RR(0.08, 0.92); let x, y;
    if (side === 0) { x = GX + t * COLS * CW; y = GY - 13; } else if (side === 1) { x = GX + t * COLS * CW; y = GY + 3 * CH + 14; } else if (side === 2) { x = GX - 14; y = GY + t * 3 * CH; } else { x = GX + COLS * CW + 14; y = GY + t * 3 * CH; }
    R() < 0.55 ? tuft(x, y + 2, RR(0.7, 1.1)) : pebble(x, y, RR(0.8, 1.2)); }
  // fort wall around the grid: bricks, corner towers with flags
  const fx = GX - 9, fy = GY - 9, fw = CW * COLS + 18, fh = CH * 3 + 18;
  c.fillStyle = 'rgba(60,35,10,.35)'; rrc(fx + 2, fy + 5, fw, fh, 12); c.fill();
  c.fillStyle = B.wall; rrc(fx, fy, fw, fh, 12); c.fill();
  c.save(); rrc(fx, fy, fw, fh, 12); c.clip();
  c.strokeStyle = 'rgba(90,58,26,.45)'; c.lineWidth = 0.8;
  for (let y = fy + 4.5, r = 0; y < fy + fh; y += 4.5, r++) { c.beginPath(); c.moveTo(fx, y); c.lineTo(fx + fw, y); c.stroke(); for (let x = fx + (r % 2 ? 4 : 0); x < fx + fw; x += 8) { c.beginPath(); c.moveTo(x, y - 4.5); c.lineTo(x, y); c.stroke(); } }
  c.restore();
  c.strokeStyle = B.wallD; c.lineWidth = 1.4; rrc(fx, fy, fw, fh, 12); c.stroke();
  for (const [tx, ty, k] of [[fx + 4, fy + 4, 0], [fx + fw - 4, fy + 4, 1], [fx + 4, fy + fh - 4, 2], [fx + fw - 4, fy + fh - 4, 3]]) {
    c.fillStyle = 'rgba(60,35,10,.35)'; c.beginPath(); c.arc(tx + 1.5, ty + 3, 9, 0, 7); c.fill();
    c.fillStyle = B.tower; c.beginPath(); c.arc(tx, ty, 9, 0, 7); c.fill(); c.strokeStyle = B.wallD; c.lineWidth = 1.3; c.stroke();
    c.fillStyle = '#946d3e'; for (let j = 0; j < 8; j++) { c.save(); c.translate(tx, ty); c.rotate(j * 0.785); c.fillRect(-1.6, -9.6, 3.2, 3); c.restore(); }
    c.fillStyle = '#7a5530'; c.beginPath(); c.arc(tx, ty, 4.5, 0, 7); c.fill();
    c.strokeStyle = '#4a3420'; c.lineWidth = 1; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx, ty - 15); c.stroke();
    c.fillStyle = B.flag[k % 2]; c.beginPath(); c.moveTo(tx, ty - 15); c.lineTo(tx + 9, ty - 12.5); c.lineTo(tx, ty - 10); c.closePath(); c.fill();
    c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(tx + 3.6, ty - 12.5, 1.1, 0, 7); c.fill();
  }
  // the field: one continuous area with faint slot marks, like a battlefield
  const fx2 = GX - 2, fy2 = GY - 2, fw2 = CW * COLS + 4, fh2 = CH * 3 + 4;
  const gf = c.createLinearGradient(0, fy2, 0, fy2 + fh2); gf.addColorStop(0, B.field[0]); gf.addColorStop(1, B.field[1]);
  c.fillStyle = gf; rrc(fx2, fy2, fw2, fh2, 10); c.fill();
  c.save(); rrc(fx2, fy2, fw2, fh2, 10); c.clip();
  if (B.deco === 'grass') { for (let k = 0; k < 220; k++) { const x = RR(fx2, fx2 + fw2), y = RR(fy2, fy2 + fh2); c.strokeStyle = R() < 0.5 ? 'rgba(60,110,30,.35)' : 'rgba(200,240,140,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + RR(-1.5, 1.5), y - RR(2, 4)); c.stroke(); }
    for (let k = 0; k < 26; k++) { c.fillStyle = ['#fff6d8', '#ffd166', '#f7a8c8'][k % 3]; c.beginPath(); c.arc(RR(fx2, fx2 + fw2), RR(fy2, fy2 + fh2), 1.3, 0, 7); c.fill(); } }
  if (B.deco === 'ripple') { c.strokeStyle = 'rgba(160,110,50,.22)'; c.lineWidth = 1.2; for (let k = 0; k < 30; k++) { const y0 = RR(fy2, fy2 + fh2), x0 = RR(fx2 - 30, fx2 + fw2); c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x0 + 20, y0 - 4, x0 + 40, y0 + 4, x0 + 64, y0); c.stroke(); } }
  if (B.deco === 'cracks') { c.strokeStyle = 'rgba(90,40,20,.35)'; c.lineWidth = 0.9; for (let k = 0; k < 18; k++) { let x = RR(fx2, fx2 + fw2), y = RR(fy2, fy2 + fh2); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += RR(-9, 9); y += RR(-7, 7); c.lineTo(x, y); } c.stroke(); } }
  if (B.deco === 'puddles') { for (let k = 0; k < 7; k++) { c.fillStyle = 'rgba(150,175,195,.35)'; c.beginPath(); c.ellipse(RR(fx2, fx2 + fw2), RR(fy2, fy2 + fh2), RR(8, 16), RR(3, 5), 0, 0, 7); c.fill(); }
    for (let k = 0; k < 160; k++) { c.strokeStyle = 'rgba(30,60,25,.35)'; c.lineWidth = 1; const x = RR(fx2, fx2 + fw2), y = RR(fy2, fy2 + fh2); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 1, y - 3); c.stroke(); } }
  if (B.deco === 'inlay') { c.strokeStyle = 'rgba(217,166,58,.28)'; c.lineWidth = 1; for (let x = GX; x <= GX + CW * COLS; x += CW / 2) { c.beginPath(); c.moveTo(x, fy2); c.lineTo(x, fy2 + fh2); c.stroke(); } for (let y = GY; y <= GY + CH * 3; y += CH / 2) { c.beginPath(); c.moveTo(fx2, y); c.lineTo(fx2 + fw2, y); c.stroke(); } }
  const sh = c.createLinearGradient(0, fy2, 0, fy2 + fh2); sh.addColorStop(0, 'rgba(255,255,255,.12)'); sh.addColorStop(1, 'rgba(0,0,0,.14)'); c.fillStyle = sh; c.fillRect(fx2, fy2, fw2, fh2);
  c.restore();
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; rrc(fx2, fy2, fw2, fh2, 10); c.stroke();
  for (let i = 0; i < COLS * 3; i++) {
    const x = GX + (i % COLS) * CW, y = GY + Math.floor(i / COLS) * CH;
    c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; c.setLineDash([3, 4]); rrc(x + 4, y + 4, CW - 8, CH - 8, 9); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(0,0,0,.08)'; c.beginPath(); c.ellipse(x + CW / 2, y + CH / 2 + 18, CW * 0.32, CH * 0.1, 0, 0, 7); c.fill();
  }
  c.restore(); }
  const gatehouse = (gx, gy) => { c.save(); c.translate(gx - P0, gy - P0);
  c.fillStyle = 'rgba(40,25,10,.35)'; rrc(P0 - 19, P0 - 17, 38, 38, 8); c.fill();
  c.fillStyle = '#b8915c'; rrc(P0 - 19, P0 - 20, 38, 38, 8); c.fill(); c.strokeStyle = '#6e4f2a'; c.lineWidth = 1.3; c.stroke();
  c.fillStyle = '#946d3e'; for (let j = 0; j < 4; j++) c.fillRect(P0 - 17 + j * 10, P0 - 24, 6, 5);
  c.fillStyle = '#2a1d16'; c.beginPath(); c.moveTo(P0 - 9, P0 + 14); c.lineTo(P0 - 9, P0 - 2); c.arc(P0, P0 - 2, 9, Math.PI, 0); c.lineTo(P0 + 9, P0 + 14); c.closePath(); c.fill();
  c.strokeStyle = '#d9b06a'; c.lineWidth = 1.4; c.beginPath(); c.arc(P0, P0 - 2, 10.5, Math.PI, 0); c.stroke();
  c.fillStyle = '#0f4c5c'; c.beginPath(); c.moveTo(P0 - 3, P0 - 24); c.lineTo(P0 + 3, P0 - 24); c.lineTo(P0 + 3, P0 - 15); c.lineTo(P0, P0 - 17); c.lineTo(P0 - 3, P0 - 15); c.closePath(); c.fill();
  c.restore(); };
  // gatehouse where raiders enter (team: one at every row they can enter by; the Qal'a gate at the end of the road)
  if (TEAMN === 1) gatehouse(P0, P0);
  else if (SQUARE) for (const [x, y] of gatePts()) gatehouse(x, y);   // every player's own gate
  else { for (let k = 0; k < TEAMN; k++) gatehouse(k % 2 ? P1x : P0, P0 + k * FH); qalaGate(c, TEAMN % 2 ? P0 : P1x, P0 + TEAMN * FH); }
  }
  if (TEAMN > 1) teamOverlay(c);
}
// the Qal'a gate at the end of the team road: raiders pass through it and come back in at the top
function qalaGate(c, x, y) {
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(40,25,10,.35)'; c.beginPath(); c.roundRect(-22, -20, 44, 42, 8); c.fill();
  c.fillStyle = '#8a6a3b'; c.beginPath(); c.roundRect(-22, -24, 44, 42, 8); c.fill(); c.strokeStyle = '#4a3420'; c.lineWidth = 1.4; c.stroke();
  c.fillStyle = '#6e4f2a'; for (let j = 0; j < 5; j++) c.fillRect(-20 + j * 9, -29, 5, 6);
  c.fillStyle = '#1a120c'; c.beginPath(); c.moveTo(-10, 16); c.lineTo(-10, -4); c.arc(0, -4, 10, Math.PI, 0); c.lineTo(10, 16); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,200,90,.35)'; c.beginPath(); c.arc(0, 4, 7, 0, 7); c.fill();
  c.restore();
}
// team map: one 6x3 field per player, stacked; each with its owner's colour and name, each with its owner's colour and name
// ---------- team extras drawn every frame: where raiders come in, lent defenders, the Qal'a Cannon ----------
const CN_RATE = a => a == null ? 'Miss' : a >= 0.95 ? 'PERFECT!' : a >= 0.8 ? 'Great!' : a >= 0.5 ? 'Good' : 'Weak';
function teamFrame(t) {
  const G = Shared.G, c = ctx;
  // the gate raiders come in by now: a pulsing ring and arrow
  const row = G.spawnRow(), q = 0.5 + 0.5 * Math.sin(t * 5);
  // square: every corner sends raiders; a siege wave attacks one gate only, marked bigger
  const sg = G.breakT > 0 ? -1 : siegeGate(G.L, G.wave, G.NP), at = r => [r % 2 ? P1x : P0, P0 + r * FH, r % 2 ? -1 : 1];
  const gates = sg >= 0 ? [SQUARE ? gatePts()[sg] : at(sg)] : SQUARE ? gatePts() : [at(row)];
  if (sg >= 0) { const [gx, gy] = gates[0]; c.save(); c.fillStyle = 'rgba(255,60,40,' + (0.12 + 0.14 * q) + ')'; c.beginPath(); c.arc(gx, gy, 40 + 8 * q, 0, 7); c.fill(); c.restore(); }
  for (const [gx, gy, dir] of gates) { c.save(); c.strokeStyle = 'rgba(255,80,60,' + (0.5 + 0.4 * q) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(gx, gy, 22 + 4 * q, 0, 7); c.stroke();
  c.fillStyle = '#ff5a3c'; c.beginPath(); c.moveTo(gx + dir * 30, gy - 7); c.lineTo(gx + dir * 42, gy); c.lineTo(gx + dir * 30, gy + 7); c.closePath(); c.fill(); c.restore(); }
  // lent defenders: the empty home tile shows where they went, the visitor shows its owner's colour and time left
  G.cells.forEach((cl, i) => {
    if (!cl || !(cl.away > 0 || cl.rf)) return;
    const [x, y] = cellCenter(i);
    c.save(); c.font = '800 10px Rubik,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (cl.away > 0) { c.fillStyle = 'rgba(20,12,4,.55)'; c.beginPath(); c.roundRect(x - CW / 2 + 5, y - CH / 2 + 5, CW - 10, CH - 10, 9); c.fill(); c.fillStyle = '#ffe9b0'; c.fillText('Helping', x, y - 6); c.fillText(Math.ceil(cl.away) + 's', x, y + 7); }
    else { const col = ZONECOL[cl.rf.p] || '#fff'; c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.roundRect(x - CW / 2 + 4, y - CH / 2 + 4, CW - 8, CH - 8, 10); c.stroke(); c.setLineDash([]);
      c.fillStyle = col; c.beginPath(); c.roundRect(x - 17, y + CH / 2 - 16, 34, 13, 6); c.fill(); c.fillStyle = '#1a120c'; c.fillText(Math.ceil(cl.rf.t) + 's', x, y + CH / 2 - 9); }
    c.restore();
  });
  // team bar: raiders past each field, cannon fill
  if (!teamFrame.next || t > teamFrame.next) { teamFrame.next = t + 0.5;
    const b = $('cnBtn'); if (b) { const f = Math.min(1, G.cbar / G.cannonNeed), full = f >= 1 && !G.cannon && !(G.breakT > 0); b.style.setProperty('--f', Math.round(f * 100) + '%'); b.classList.toggle('full', full); b.querySelector('span').textContent = full ? (G.NP > 3 ? 'FIRE!' : 'FIRE the Qal\'a Cannon!') : (G.NP > 3 ? 'Cannon ' : "Qal'a Cannon ") + Math.floor(f * 100) + '%'; }   // a big team needs the room for its names
    if (teamFrame.row !== row) { if (teamFrame.row != null && row >= 0) toast('Raiders now come in at ' + (G.names[row] || 'the top') + "'s field"); teamFrame.row = row; }
  }
  drawPerch(t);
  // team merges: bonded pieces glow gold; everyone hears when the team's unit rises
  G.cells.forEach((cl, i) => { if (!cl || !cl.bond) return; const [x, y] = cellCenter(i); c.save(); c.strokeStyle = 'rgba(255,215,90,' + (0.6 + 0.35 * Math.sin(t * 6)) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 6, 27, 0, 7); c.stroke(); c.restore(); });
  const triC = G.cells.find(cl => cl && teamMerges().some(r => r.m === UNITS[cl.u].id)), tri = !!triC;
  if (tri && !teamFrame.tri) { toast(teamMerges().find(r => r.m === UNITS[triC.u].id).n.toUpperCase() + '! The ' + UNITS[triC.u].name + ' rises!'); G.flash = Math.max(G.flash, 0.6); Shared.uiShake = 0.8; }
  teamFrame.tri = tri;
  cannonGame(t);
}
function cannonGame(t) {
  const G = Shared.G, C = G.cannon, el = $('cnGame');
  if (!C) { if (!el.hidden) { el.hidden = true; const taps = G.cannonLast || cannonGame.last || [], pw = taps.reduce((a, x) => a + G.cannonPower(x), 0);
      const volley = taps.length === G.NP && taps.every(x => x != null && x >= G.tw.volleyAt);   // nobody missed
      toast((volley ? 'FULL VOLLEY! ' + (G.tw.volleyX > 1 ? 'Bosses take ' + G.tw.volleyX + '× · ' : '') : 'Cannon fired! ' + Math.round(pw * 100) + '% power · ') + G.names.map((n, p) => n + ' ' + CN_RATE(taps[p]).replace('!', '')).join(', ')); G.flash = Math.max(G.flash, 0.5); Shared.uiShake = 0.6; } return; }
  cannonGame.last = C.taps.slice();
  if (el.hidden) { el.hidden = false; $('cnTip').hidden = G.tw.volleyX <= 1; cannonGame.t0 = t; cannonGame.mine = null; cannonGame.ph = Math.random() * 2; $('cnRate').textContent = ''; }
  const mine = C.taps[G.me] != null ? C.taps[G.me] : cannonGame.mine;
  const pos = mine != null && cannonGame.pos != null ? cannonGame.pos : Math.abs(((t - cannonGame.t0) / 0.9 + cannonGame.ph) % 2 - 1);
  if (mine == null) cannonGame.pos = pos;
  $('cnMk').style.left = (pos * 100).toFixed(1) + '%';
  $('cnWho').innerHTML = G.names.map((n, p) => `<span style="--zc:${ZONECOL[p]}">${esc(n)}: ${C.taps[p] != null ? CN_RATE(C.taps[p]) : p === G.me && mine != null ? CN_RATE(mine) : 'aiming…'}</span>`).join('');
  $('cnT').textContent = Math.max(0, Math.ceil(C.t / 1.5)) + 's';
}
$('cnGame').addEventListener('pointerdown', e => {
  e.preventDefault(); const G = Shared.G; if (!G || !G.cannon || G.cannon.taps[G.me] != null || cannonGame.mine != null) return;
  const acc = 1 - Math.abs((cannonGame.pos ?? 0.5) - 0.5) * 2; cannonGame.mine = acc;
  $('cnRate').textContent = CN_RATE(acc); doAct('ct', Math.round(acc * 1000));
});
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#cnBtn')) return; const G = Shared.G; if (!G || !G.team) return;
  if (!G.canCannon(G.me) && NET.role !== 'guest') return toast(G.cbar < G.cannonNeed ? 'Defeat more raiders to fill the cannon' : 'Not now');
  if (G.cbar < G.cannonNeed) return toast('Defeat more raiders to fill the cannon');
  doAct('cf'); });
/* Dragon Perch: the round stone platform in the middle of the map, for the unit the whole team makes together
   (data.ts TEAM_MERGES; so far the Tri-Crown Dragon of three players). */
function perchGround(c) {
  const i = perchTile(); if (i < 0) return;
  const [x, y] = cellCenter(i), R = 31;
  const disc = (dy, r, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y + dy, r, r * 0.88, 0, 0, 7); c.fill(); };
  c.save();
  disc(8, R + 3, 'rgba(20,10,4,.35)'); disc(5, R, '#4a3420'); disc(3, R - 1, '#8a6a3b');
  const tg = c.createRadialGradient(x - 8, y - 10, 4, x, y, R); tg.addColorStop(0, '#fff3d0'); tg.addColorStop(1, '#d3b27a'); disc(0, R, '#4a3420'); disc(0, R - 1.6, tg);
  c.strokeStyle = '#b8862f'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, R - 6, (R - 6) * 0.88, 0, 0, 7); c.stroke();
  TRI_COL.slice(0, TEAMN).forEach((col, k) => { const a = -Math.PI / 2 + k * Math.PI * 2 / TEAMN; c.fillStyle = '#4a3420'; c.beginPath(); c.arc(x + Math.cos(a) * (R - 6), y + Math.sin(a) * (R - 6) * 0.88, 4.2, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x + Math.cos(a) * (R - 6), y + Math.sin(a) * (R - 6) * 0.88, 2.9, 0, 7); c.fill(); });
  c.restore();
}
const TRI_COL = ['#ffb31f', '#6fd3ff', '#a98bff', '#7fd36b', '#ff8f6b', '#f2e6b8'];   // one gem per piece: sun, crystal, storm (the order of TRI_DRAGONS), and more for bigger teams
/** who holds each piece of a merge (a Limit Break form does not count): [player numbers] per piece */
const pieceOwners = M => M.need.map(id => Shared.G.names.map((_, p) => p).filter(p => Shared.G.zone(p).some(i => { const c = Shared.G.cells[i]; return c && !(c.away > 0) && !c.rf && UNITS[c.u].id === id; })));
/** the merge the empty tile shows: the one this team has the most pieces of */
const perchMerge = () => teamMerges().map(M => ({ M, own: pieceOwners(M) })).sort((a, b) => b.own.filter(o => o.length).length - a.own.filter(o => o.length).length)[0];
/** the empty perch shows the pieces (the three dragons): lit once somebody holds it, with a gold ring once it is bonded */
const perchPic = {};
function drawPerch(t) {
  const G = Shared.G, i = perchTile(); if (i < 0 || !G || G.NP !== TEAMN || G.cells[i]) return;
  const [x, y] = cellCenter(i), ready = !!G.triCells(), q = 0.5 + 0.5 * Math.sin(t * 5), { M, own } = perchMerge();
  if (ready) { ctx.save(); ctx.strokeStyle = 'rgba(255,215,90,' + (0.5 + 0.5 * q) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, 33, 29, 0, 0, 7); ctx.stroke(); ctx.restore(); }
  M.need.forEach((id, k) => {
    const P = perchPic[id] || (perchPic[id] = { cv: Object.assign(document.createElement('canvas'), { width: 88, height: 88 }), at: -9 });
    if (t - P.at > 3 || t < P.at) { P.at = t; portrait(P.cv, UNITS[UIDX(id)], 0.8); }   // again now and then: its picture may still have been loading
    const a = -Math.PI / 2 + k * Math.PI * 2 / M.need.length, px = x + Math.cos(a) * 14, py = y + Math.sin(a) * 13, has = own[k].length > 0;
    ctx.save(); ctx.globalAlpha = has ? 1 : 0.28; ctx.drawImage(P.cv, px - 12, py - 12, 24, 24); ctx.restore();
    if (G.cells.some(c => c && c.bond && UNITS[c.u].id === id)) { ctx.save(); ctx.strokeStyle = '#ffd75a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.stroke(); ctx.restore(); }
  });
}
/** a tap on the empty perch: what the team still needs */
function perchInfo() {
  const G = Shared.G, { M, own } = perchMerge(), nm = p => p === G.me ? 'you' : G.names[p];
  if (G.triCells()) return toast(M.tile + ': everything is here! Each of you taps ⛓ ' + M.n + ' on yours, or drags it here');
  const miss = M.need.filter((_, k) => !own[k].length).map(id => UNITS[UIDX(id)].name), have = M.need.map((id, k) => own[k].length ? UNITS[UIDX(id)].name + ' (' + own[k].map(nm).join(', ') + ')' : '').filter(Boolean);
  toast(M.tile + ', for the ' + UNITS[UIDX(M.m)].name + '. ' + (miss.length ? 'Still needed: ' + miss.join(', ') : 'Each player needs a different one') + (have.length ? '. Here: ' + have.join(', ') : ''));
}
function teamOverlay(c) {
  perchGround(c);
  for (let m = 0; m < TEAMN; m++) {
    const x0 = GX + fieldAt(m)[0], y0 = GY + fieldAt(m)[1], col = ZONECOL[m], mine = Shared.G && m === Shared.G.me, name = Shared.G && Shared.G.names ? Shared.G.names[m] : 'Player ' + (m + 1);
    c.save();
    c.fillStyle = col; c.globalAlpha = mine ? 0.12 : 0.06; c.fillRect(x0, y0, COLS * CW, 3 * CH); c.globalAlpha = 1;
    c.strokeStyle = col; c.globalAlpha = mine ? 0.95 : 0.6; c.lineWidth = mine ? 3.5 : 2; c.setLineDash(mine ? [] : [7, 5]);
    c.beginPath(); c.roundRect(x0 + 2, y0 + 2, COLS * CW - 4, 3 * CH - 4, 10); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.font = '800 11px Rubik,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const label = (mine ? 'You · ' : '') + String(name).slice(0, 12), tw = c.measureText(label).width + 16, lx = x0 + 3 * CW, ly = y0 + 3 * CH + 9;
    c.fillStyle = shade(col, 0.35); c.beginPath(); c.roundRect ? c.roundRect(lx - tw / 2, ly - 8, tw, 16, 8) : c.rect(lx - tw / 2, ly - 8, tw, 16); c.fill(); c.fillStyle = '#fff'; c.fillText(label, lx, ly + 0.5);
    c.restore();
  }
}
function board() {
  if (!Shared.boardCv || Shared.boardCv.width !== cv.width) buildBoard();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(Shared.boardCv, 0, 0); ctx.restore();
}
// boss timer: the last 10 seconds pulse red with a big countdown, a click each second, and a vibration at 10, 5 and 3
function bossFx(t) {
  const G = Shared.G, boss = G.enemies.some(e => e.boss && e.hp > 0);
  if (!boss || G.breakT > 0 || G.bossT > 10 || G.over) { bossFx.s = -1; return false; }
  const s = Math.max(0, Math.ceil(G.bossT));
  if (s !== bossFx.s) {
    bossFx.s = s; SFX.play('tick');
    if (s === 10) toast('Boss timer: 10 seconds left!');
    if ((s === 10 || s === 5 || s === 3) && navigator.vibrate) { try { navigator.vibrate(s === 3 ? [90, 60, 90] : 120); } catch (e) { console.warn('vibrate failed', e); } }
  }
  const f = G.bossT - Math.floor(G.bossT), p = 0.5 + 0.5 * Math.sin(t * 10);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,70,40,' + (0.45 + 0.45 * p) + ')'; ctx.lineWidth = 6; rr(3, 3, W - 6, H - 6, 14); ctx.stroke();
  const k = 1 + 0.35 * f, y = TEAMN > 1 ? viewY(0.3) : GY - 34;
  ctx.translate(W / 2, y); ctx.scale(k, k); ctx.globalAlpha = 0.5 + 0.5 * f;
  ctx.font = '900 44px Rubik,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = 7; ctx.strokeStyle = '#5a0b0b'; ctx.strokeText(String(s), 0, 0); ctx.fillStyle = s <= 3 ? '#ff3b2f' : '#ffb03a'; ctx.fillText(String(s), 0, 0);
  ctx.globalAlpha = 1; ctx.font = '800 12px Rubik,sans-serif'; ctx.lineWidth = 3.5; ctx.strokeText('BOSS TIMER', 0, 32); ctx.fillStyle = '#fff'; ctx.fillText('BOSS TIMER', 0, 32);
  ctx.restore();
  return true;
}
function dangerFx(t) {
  const lim = Shared.G.team ? Shared.G.cap * 0.75 : Math.min(75, Shared.G.L.cap - 10);
  if (Shared.G.enemies.length < lim) return false;
  const p = 0.5 + 0.5 * Math.sin(t * 9);
  ctx.save();
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62);
  g.addColorStop(0, 'rgba(220,30,30,0)'); g.addColorStop(1, 'rgba(220,30,30,' + (0.35 + 0.3 * p) + ')');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,60,60,' + (0.6 + 0.4 * p) + ')'; ctx.lineWidth = 5; rr(3, 3, W - 6, H - 6, 14); ctx.stroke();
  const sx = viewX(0.5), sy = TEAMN > 1 ? viewY(0.5) : GY + CH * 1.5, k = 1 + 0.06 * p;
  ctx.translate(sx, sy); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(27, 22); ctx.lineTo(-27, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e02424'; ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(26, 18); ctx.lineTo(-26, 18); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 26px Rubik,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 3);
  ctx.font = '800 12px Rubik,sans-serif'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#7a0d0d';
  const txt = 'DANGER · ' + Shared.G.enemies.length + ' / ' + Shared.G.cap;
  ctx.strokeText(txt, 0, 33); ctx.fillText(txt, 0, 33);
  ctx.restore();
  return true;
}
// small badges showing boosts from neighbours and timed effects, so it is clear who is helping whom:
// blue drop = Rain Cloud next to it (+10% attack speed), signal = Orbital Tower (+25% damage for Tech),
// sun = Sunrise Call / Grand Bazaar (faster for a few seconds, ring shows the time left)
function boostBadges(c, u, x, y, t) {
  const marks = [];
  if (c.ward > 0) marks.push(['drop', '#4aa8ff']);
  if (c.techB > 0) marks.push(['signal', '#7fd8ff']);
  if (c.lit && Shared.G.aura.lamp && Shared.G.aura.lamp[Shared.G.team ? Math.max(0, modOf(Shared.G.cells.indexOf(c))) : 0]) marks.push(['lamp', '#ffd75a']);
  if (c.shpT > 0) marks.push(['blade', '#ffb070', c.shpT / 10]);
  if (c.hasteT > 0) marks.push(['sun', '#f2c14e', c.hasteT / 8]);
  let bx = x - CW / 2 + 9; const by = y - CH / 2 + 9;
  for (const [k, col, left] of marks) {
    ctx.save(); ctx.translate(bx, by);
    ctx.fillStyle = 'rgba(20,14,24,.78)'; ctx.beginPath(); ctx.arc(0, 0, 5.6, 0, 7); ctx.fill();
    if (left != null) { ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 6.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left)); ctx.stroke(); }
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.1;
    if (k === 'drop') { ctx.beginPath(); ctx.moveTo(0, -3.6); ctx.quadraticCurveTo(3.2, 0.4, 0, 3.2); ctx.quadraticCurveTo(-3.2, 0.4, 0, -3.6); ctx.fill(); }
    if (k === 'signal') { ctx.beginPath(); ctx.arc(-1.6, 1.6, 1, 0, 7); ctx.fill(); for (const r of [2.6, 4.2]) { ctx.beginPath(); ctx.arc(-1.6, 1.6, r, -Math.PI / 2, 0); ctx.stroke(); } }
    if (k === 'lamp') { ctx.beginPath(); ctx.moveTo(-3.6, -1); ctx.lineTo(3.4, -3.6); ctx.lineTo(3.4, 3.6); ctx.lineTo(-3.6, 1); ctx.closePath(); ctx.fill(); }   // Beacon Tower's light
    if (k === 'blade') { ctx.save(); ctx.rotate(-0.8); ctx.fillRect(-0.9, -4.2, 1.8, 6.2); ctx.fillRect(-2.4, 1.6, 4.8, 1.1); ctx.fillRect(-0.7, 2.6, 1.4, 1.6); ctx.restore(); }   // Swordsmith's Sharpen
    if (k === 'sun') { ctx.beginPath(); ctx.arc(0, 0, 2, 0, 7); ctx.fill(); for (let a = 0; a < 8; a++) { const q = a * Math.PI / 4 + t; ctx.beginPath(); ctx.moveTo(Math.cos(q) * 2.9, Math.sin(q) * 2.9); ctx.lineTo(Math.cos(q) * 4.1, Math.sin(q) * 4.1); ctx.stroke(); } }
    ctx.restore(); bx += 13;
  }
  // running counters for the new Mythic mechanics
  if (u.frenzy && c.fz) pillText(ctx, '+' + Math.round(c.fz * u.frenzy.per * 100) + '% speed', x, y + CH / 2 - 4, '#c9a6ff', 7, null, true);
  if (c.absorbed && /^ink3/.test(u.id)) pillText(ctx, '+' + Math.round(100 * inkBonus(c.absorbed)) + '% dmg', x + CW / 2 - 16, y - CH / 2 + 10, '#c9a6ff', 7, null, true);
  if (u.pas && (u.pas.k === 'coin' || u.pas.k === 'coinhit') && c.earned) pillText(ctx, '+' + c.earned + ' coins', x, y + CH / 2 - 4, '#f2c14e', 7, null, true);
  if (u.pas && u.pas.k === 'dividend' && (!Shared.G.team || modOf(i) === Shared.G.me)) pillText(ctx, 'Next +' + Math.floor(Math.max(0, Shared.G.coins) * (u.pas.v || 0)), x, y + CH / 2 - 4, '#f2c14e', 7, null, true);   // Dividends Profits at the end of this wave
  // Limit Break: progress toward the condition, and a pulsing button-badge when it is ready
  const i = Shared.G.cells.indexOf(c), lbOn = !c.lb && ACCT.lbu.includes(u.id);
  if (lbOn && u.id === 'chef') pillText(ctx, 'Pot ' + (c.pot || []).length + '/4', x, y + CH / 2 - 4, '#ffb070', 7, null, true);
  if (lbOn && u.id === 'ink3' && !c.absorbed) pillText(ctx, 'Absorbed ' + (c.absorbed || 0) + '/2', x, y + CH / 2 - 4, '#c9a6ff', 7, null, true);
  if (lbOn && u.id === 'colossus' && (c.prs || 0) > 0) pillText(ctx, 'Steam ' + Math.min(10, c.prs || 0) + '/10', x, y + CH / 2 - 4, '#ffd08a', 7, null, true);
  if (lbOn && u.id === 'sundragon' && (c.drg || 0) > 0) pillText(ctx, 'Hearth ' + Math.min(2, c.drg || 0) + '/2', x, y + CH / 2 - 4, '#ff9a5a', 7, null, true);
  if (lbOn && u.id === 'breaker' && c.ham) { const hm = Array.isArray(c.ham) ? c.ham.length : (c.ham || 0); if (hm > 0) pillText(ctx, 'Hammer ' + Math.min(LB_HAMMER.length, hm) + '/' + LB_HAMMER.length, x, y + CH / 2 - 4, '#e0c69a', 7, null, true); }
  if ((u.id === 'falcon' || u.id === 'falcon_x') && (c.flk || 0) > 0) pillText(ctx, 'Flock ' + (c.flk || 0) + '/' + (c.lb ? FLOCK.apexMax : FLOCK.max), x, y + CH / 2 - 4, '#ffe28a', 7, null, true);
  if (c.sws) {   // the swords the Ronin holds, as little blades at the foot of his tile
    const h = heldSwords(c.sws); ctx.save(); ctx.lineJoin = 'round';
    h.forEach((k, q) => { ctx.save(); ctx.translate(x + (q - (h.length - 1) / 2) * 13, y + CH / 2 - 15); ctx.rotate(0.35); ctx.fillStyle = AWAKE[k].col; ctx.strokeStyle = '#1d1522'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(2.6, -8); ctx.lineTo(2.6, 1); ctx.lineTo(-2.6, 1); ctx.lineTo(-2.6, -8); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#d9a93a'; ctx.fillRect(-5, 1, 10, 2.4); ctx.fillStyle = '#5b3a1a'; ctx.fillRect(-1.3, 3.4, 2.6, 4.4); ctx.restore(); });
    ctx.restore(); }
  if (u.ult && u.ult.k === 'abyss') { const n = c.tn || 0; pillText(ctx, !n ? 'No tentacles yet' : n < u.ult.max ? 'Tentacles ' + n + '/' + u.ult.max : c.tcd > 0 ? 'Convergence ' + Math.ceil(c.tcd) + 's' : 'Convergence ' + (c.tk || 0) + '/' + u.ult.per, x, y + CH / 2 + 5, '#7fe6ff', 7, null, true); }
  if (u.act && u.act.k === 'dominion') pillText(ctx, armySize(u.act, c.pk) + ' warriors', x, y - CH / 2 + 6, '#ffd98a', 7, null, true);
  if (lbOn && u.id === 'sunarch' && (c.sarr || 0) > 0) pillText(ctx, 'Arrows ' + Math.min(3, c.sarr || 0) + '/3', x, y + CH / 2 - 4, '#ffe066', 7, null, true);
  if (i >= 0 && Shared.G.canLB(i)) { const q = 0.5 + 0.5 * Math.sin(t * 7); ctx.save(); ctx.globalAlpha = 0.75 + 0.25 * q; pillText(ctx, 'LIMIT BREAK!', x, y - CH / 2 + 2, '#ff6a4a', 8, null, true); ctx.restore(); }
}
// MERGE pills: drawn after the effects so slashes, coins and bursts never cover them. Fixed to the tile, and the
// little bounce plays only when a tile has been without a full stack for a moment (no restart on brief changes).
const mergeTags = [], mergeSeen = new Map();
function drawMergeTags() {
  const now = nowS();
  for (const [i, v] of mergeSeen) if (now - v.last > 0.6) mergeSeen.delete(i);
  for (const i of mergeTags) {
    let v = mergeSeen.get(i); if (!v) { v = { t0: now, last: now }; mergeSeen.set(i, v); } v.last = now;
    const [x, y] = cellCenter(i), k = (now - v.t0) / 0.7, b = k < 1 && !RM ? Math.abs(Math.sin(k * Math.PI * 3)) * 8 * (1 - k) : 0;
    pillText(ctx, 'MERGE', x, y + 24 - b, '#7cff9b', 8.5);
  }
  mergeTags.length = 0;
}
function units(t) {
  mergeTags.length = 0;
  if (!HD.on) Shared.G.cells.forEach((c, i) => { if (c && !c._hide) { const [x0, y0] = cellCenter(i), A = unitAnim(c, x0, y0); if (c.lb) lbRing(A.x, A.y, t, i); else rarityGlow(UNITS[c.u].tier, A.x, A.y, t, i); } });
  const one = (c, i) => {
    if (!c) return;
    if (c._seen == null) { c._seen = 1; if (!c._hide && !c._pop && Shared.G.t > 0.5) c._pop = nowS(); }
    if (c._hide) return;
    const u = UNITS[c.u];
    const [x0, y0] = cellCenter(i), A = unitAnim(c, x0, y0), x = A.x, y = A.y;
    const p = pulses.find(p => p.i === i);
    ctx.save();
    if (p) { ctx.translate(x, y); ctx.scale(1 + p.t * 0.5, 1 + p.t * 0.5); ctx.translate(-x, -y); }
    if (A.sc !== 1) { ctx.translate(x, y + 18); ctx.scale(A.sc, A.sc); ctx.translate(-x, -(y + 18)); }
    if (c.ultT > 0) { const q = c.ultT; ctx.save(); ctx.strokeStyle = 'rgba(' + RGB[u.tier] + ',' + Math.min(1, q) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 10, CW * (0.3 + (1.2 - q) * 0.5), CH * (0.2 + (1.2 - q) * 0.35), 0, 0, 7); ctx.stroke(); ctx.restore(); }
    if (!HD.on && c.lb) lbAura(x, y, t, i);
    if (!HD.on) {   // Limit Break: a red glow traces the unit's own outline
      if (c.lb) { ctx.save(); ctx.shadowColor = 'rgba(255,40,40,' + (0.8 + 0.2 * Math.sin(t * 4 + i)) + ')'; ctx.shadowBlur = (9 + 3 * Math.sin(t * 4 + i)) * cv._s * dpr; }
      if (c.rushT > 0) ctx.globalAlpha = 0.28;   // the Feast Master is out on the road
      drawGroup(ctx, u, c.n, x, y - 4, { lb: c.lb, tf: c.tf, lv: (c.pw || 0) + 1, t, ang: c.ang, a: c.atkT > 0 ? Math.min(1, c.atkT / (u.melee ? 0.25 : 0.18)) : 0, melee: u.melee, sp: c.sp > 0 ? c.sp : 0, ult: c.ultT > 0 ? c.ultT : 0, actp: c.actPoseT > 0 ? c.actPoseT : 0, sword: c.sword || 0, kraken: krakenLook(c, u.id, t) });
      ctx.globalAlpha = 1;
      if (c.lb) ctx.restore();
    }
    if (u.stack) pillText(ctx, u.lbOf ? 'Hunt +' + ((c.st || 0) * 0.3).toFixed(1) + '%' : c.tf ? (ACCT.lbu.includes('wanderer') ? 'SAND KING · ' + Math.min(200, c.tfk || 0) + '/200' : 'SAND KING') : (c.st || 0) >= u.stack.n ? 'Crown ' + Math.min(CROWN.hits, c.cr || 0) + '/' + CROWN.hits : 'Kills ' + (c.st || 0) + '/' + u.stack.n, x, y + CH / 2 - 4, c.tf ? '#f2b705' : '#e9d3a6', 7.5, null, true);
    boostBadges(c, u, x, y, t);
    Persona.draw(ctx, u, c, x, y, t, i);   // its ground effect and the mood over its head (render/persona.js)
    if (u.act && u.act.k === 'empower' && c.pw) pillText(ctx, 'Lv ' + c.pw, x + CW / 2 - 14, y - CH / 2 + 10, '#c084ff', 7.5, null, true);
    if (u.gl) pillText(ctx, 'Lv ' + ((c.pw || 0) + 1), x + CW / 2 - 14, y - CH / 2 + 10, (c.pw || 0) >= 9 ? '#7fd0ff' : '#bfe9ff', 7.5, null, true);
    if (u.act) { const bw = CW - 18, bx = x - bw / 2, by = y + CH / 2 - 7, used = u.act.k === 'serve' && c.serveWave === Shared.G.wave, cd = (c.actCd || 0) > 0 || used; ctx.fillStyle = 'rgba(20,12,28,.7)'; rr(bx - 1, by - 1, bw + 2, 5, 2.5); ctx.fill(); ctx.fillStyle = cd ? '#8a7a6a' : u.act.k === 'levelup' ? '#4fa8ff' : u.act.k === 'empower' ? '#c084ff' : '#ffb347'; rr(bx, by, bw * Math.min(1, u.act.k === 'levelup' ? ((c.pw || 0) + 1) / u.gl.max : u.act.k === 'empower' ? (c.pw || 0) / u.act.max : used ? 0 : cd ? u.act.cd ? 1 - c.actCd / u.act.cd : 0 : u.act.free ? 1 : c.mana / 100), 3, 1.5); ctx.fill();
      if (Shared.G.canAct(i)) { const q = 0.5 + 0.5 * Math.sin(t * 7), ic = iconCanvas(u.id, 'act'); ctx.save(); ctx.translate(x + CW / 2 - 7, y - CH / 2 - 4 - q * 2); ctx.fillStyle = 'rgba(255,170,60,' + (0.35 + 0.3 * q) + ')'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.drawImage(ic, -8.5, -8.5, 17, 17); ctx.restore(); pillText(ctx, 'TAP', x + CW / 2 - 7, y - CH / 2 + 12, '#ffb347', 7, null, true);   // top-right corner of the tile, never over a face
        if (!c._rt) { c._rt = 1; toast(UNITS[c.u].name + ': ' + u.act.n + ' is ready! Tap it.'); } } else c._rt = 0; }
    if (u.ult) { const bw = CW - 18, bx = x - bw / 2, by = y + CH / 2 - 7, full = c.mana >= 90; ctx.fillStyle = 'rgba(20,12,28,.7)'; rr(bx - 1, by - 1, bw + 2, 5, 2.5); ctx.fill(); ctx.save(); ctx.translate(bx, by); ctx.fillStyle = ultGrad(bw); rr(0, 0, bw * Math.min(1, c.mana / 100), 3, 1.5); ctx.fill(); ctx.restore(); if (full) { ctx.strokeStyle = 'rgba(255,240,180,' + (0.5 + 0.5 * Math.sin(t * 12)) + ')'; ctx.lineWidth = 1.2; rr(bx - 1, by - 1, bw + 2, 5, 2.5); ctx.stroke(); } }
    ctx.restore();
    if (mythReady.has(u.id)) { const q = 0.5 + 0.5 * Math.sin(t * 6); ctx.save(); ctx.strokeStyle = 'rgba(255,140,40,' + (0.55 + 0.45 * q) + ')'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -t * 20; rr(x - CW / 2 + 1, y - CH / 2 + 1, CW - 2, CH - 2, 10); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(x + CW / 2 - 8, y - CH / 2 + 8, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '900 9px Rubik,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('M', x + CW / 2 - 8, y - CH / 2 + 8.5); ctx.textBaseline = 'alphabetic'; ctx.restore(); }
    drawNewTag(c, x, y, t, u.tier);
    const mg = c.n === 3 && u.tier < 4 && Shared.G.canMerge(i);
    if (mg) mergeTags.push(i);   // the MERGE pill is drawn later, above every hit effect (drawMergeTags)
    // merge glow: a soft green pulse round a stack that can merge, stronger once the unit limit is nearly reached
    if (mg && !RM) { const lim = Shared.G.unitCount() >= Shared.G.unitMax() * 0.8, q = 0.5 + 0.5 * Math.sin(t * 4 + i); ctx.save(); ctx.strokeStyle = 'rgba(124,255,155,' + ((lim ? 0.45 : 0.2) + (lim ? 0.45 : 0.25) * q) + ')'; ctx.lineWidth = lim ? 3 : 2; rr(x - CW / 2 + 2, y - CH / 2 + 2, CW - 4, CH - 4, 9); ctx.stroke(); ctx.restore(); }
    if (i === Shared.sel) { coverage(u, x, y); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, u.range, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 3; rr(x - CW / 2 + 2, y - CH / 2 + 2, CW - 4, CH - 4, 8); ctx.stroke(); }
  };
  Shared.G.cells.forEach((c, i) => { if (!(c && c._drag)) one(c, i); });
  if (DRAG.on && DRAG.c && Shared.G.cells[DRAG.i] === DRAG.c) {   // drag to move: the tile it would land on and its reach from there, then the held defender on top
    const j = DRAG.over, u = UNITS[DRAG.c.u];
    if (j >= 0) { const [x, y] = cellCenter(j), ok = j !== DRAG.i && modOf(j) === modOf(DRAG.i);
      ctx.save(); if (ok) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, u.range, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      ctx.strokeStyle = ok ? '#f2b705' : j === DRAG.i ? 'rgba(255,255,255,.55)' : '#ff6a4a'; ctx.lineWidth = 3; rr(x - CW / 2 + 2, y - CH / 2 + 2, CW - 4, CH - 4, 8); ctx.stroke(); ctx.restore(); }
    one(DRAG.c, DRAG.i);
  }
}
let ugW = 0, ugG = null;   // the ultimate bar's colours, made once
function ultGrad(w) { if (ugW !== w) { ugW = w; ugG = ctx.createLinearGradient(0, 0, w, 0); ugG.addColorStop(0, '#a259e6'); ugG.addColorStop(1, '#f2b705'); } return ugG; }
const RGB = TIERS.map(T => { const n = parseInt(T.color.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].join(','); });
// ---- Limit Break look: a red ring on the tile, a pulsing red aura behind the body, embers rising.
// Red is used for nothing else on a defender, so a Limit Break form is recognisable at a glance.
const LB_RGB = '255,46,46';
function lbRing(x, y, t, i) {
  const p = 0.75 + 0.25 * Math.sin(t * 4 + i), fy = y + 20, rx = CW * 0.52, ry = rx * 0.34;
  ctx.save();
  const g = ctx.createRadialGradient(x, fy, 2, x, fy, rx * 1.5); g.addColorStop(0, 'rgba(' + LB_RGB + ',' + 0.6 * p + ')'); g.addColorStop(1, 'rgba(' + LB_RGB + ',0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, fy, rx * 1.5, ry * 1.7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(' + LB_RGB + ',' + (0.8 + 0.2 * p) + ')'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.ellipse(x, fy, rx, ry, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,170,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, fy, rx * 0.72, ry * 0.72, 0, 0, 7); ctx.stroke();
  ctx.restore();
}
function lbAura(x, y, t, i) {
  const p = 0.7 + 0.3 * Math.sin(t * 4 + i), cy = y - 10, r = CW * 0.62;
  ctx.save();
  const g = ctx.createRadialGradient(x, cy, r * 0.15, x, cy, r); g.addColorStop(0, 'rgba(' + LB_RGB + ',' + 0.62 * p + ')'); g.addColorStop(0.55, 'rgba(' + LB_RGB + ',' + 0.34 * p + ')'); g.addColorStop(1, 'rgba(' + LB_RGB + ',0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, cy, r * 0.82, r, 0, 0, 7); ctx.fill();
  for (let k = 0; k < 5; k++) {      // embers: same path every loop, offset per tile
    const q = ((t * 0.55 + k / 5 + i * 0.13) % 1), ex = x + Math.sin(k * 2.4 + i) * CW * 0.32 + Math.sin(t * 2 + k) * 2, ey = y + 14 - q * 52;
    ctx.fillStyle = 'rgba(255,' + (120 + 80 * (1 - q) | 0) + ',90,' + (1 - q) * 0.9 + ')'; ctx.beginPath(); ctx.arc(ex, ey, 1.6 * (1 - q) + 0.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function rarityGlow(tier, x, y, t, i) {
  const p = 0.8 + 0.2 * Math.sin(t * 3 + i), rgb = RGB[tier], myth = tier === MYTH, fy = y + 20;
  const rx = CW * (myth ? 0.5 : 0.4), ry = rx * 0.34;
  ctx.save();
  const g = ctx.createRadialGradient(x, fy, 2, x, fy, rx * 1.4); g.addColorStop(0, 'rgba(' + rgb + ',' + (0.42 + tier * 0.07) * p + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, fy, rx * 1.4, ry * 1.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(' + rgb + ',.28)'; ctx.beginPath(); ctx.ellipse(x, fy, rx, ry, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.75 + 0.25 * p) + ')'; ctx.lineWidth = tier >= 3 ? 2.6 : 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.25 + tier * 0.05) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, fy, rx * 0.72, ry * 0.72, 0, 0, 7); ctx.stroke();
  if (tier >= 3) { ctx.setLineDash([5, 5]); ctx.lineDashOffset = -t * 14; ctx.strokeStyle = 'rgba(' + rgb + ',.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(x, fy, rx * 1.18, ry * 1.25, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  if (tier >= 4) for (let k = 0; k < 6; k++) { const a = t * 0.8 + k * 1.047; ctx.fillStyle = 'rgba(' + rgb + ',' + (0.35 + 0.3 * Math.sin(t * 4 + k)) + ')'; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rx * 0.9, fy + Math.sin(a) * ry * 0.9); ctx.lineTo(x + Math.cos(a) * rx * 0.9, fy + Math.sin(a) * ry * 0.9 - (myth ? 34 : 22)); ctx.lineTo(x + Math.cos(a + 0.12) * rx * 0.9, fy + Math.sin(a + 0.12) * ry * 0.9); ctx.fill(); }
  if (myth) for (let k = 0; k < 12; k++) { const a = k * 0.5236 + t * 0.6, q = (t * 1.6 + k * 0.37) % 1, fx = x + Math.cos(a) * rx, fyy = fy + Math.sin(a) * ry - q * 10; ctx.fillStyle = 'rgba(255,' + (150 + q * 80) + ',60,' + (1 - q) + ')'; ctx.beginPath(); ctx.moveTo(fx - 2.4, fyy); ctx.quadraticCurveTo(fx, fyy - 7 * (1 - q), fx + 2.4, fyy); ctx.fill(); }
  if (tier >= 2) for (let k = 0; k < tier; k++) { const q = (t * 0.6 + k / tier + i * 0.13) % 1; ctx.fillStyle = 'rgba(' + rgb + ',' + (1 - q) * 0.9 + ')'; ctx.beginPath(); ctx.arc(x - CW * 0.34 + ((k * 37 + i * 11) % 100) / 100 * CW * 0.68, fy - q * (myth ? 60 : 40), 1.4 + (tier >= 4 ? 0.6 : 0), 0, 7); ctx.fill(); }
  ctx.restore();
}
function coverage(u, cx, cy) {
  ctx.save(); ctx.strokeStyle = 'rgba(' + RGB[u.tier] + ',.75)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  let on = false; ctx.beginPath();
  for (const [d0, d1] of roadSpans()) { on = false; for (let d = d0; d <= d1; d += 5) { const [x, y] = pathPos(d), inR = (x - cx) ** 2 + (y - cy) ** 2 <= u.range * u.range; if (inR) { on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } else on = false; } }
  ctx.stroke(); ctx.restore();
}
function boostGlow(t) {
  if (Shared.G.boostT <= 0) return;
  ctx.strokeStyle = 'rgba(242,183,5,' + (0.45 + 0.25 * Math.sin(t * 8)) + ')';
  ctx.lineWidth = 6; rr(3, 3, W - 6, H - 6, 16); ctx.stroke();
}
/** new text only when it differs: writing the same text again still makes the browser lay out the page again */
function say(el, v) { v = String(v); if (el._say !== v || el.textContent !== v) { el._say = v; el.textContent = v; } }
function hud() {
  const L = Shared.G.L, boss = Shared.G.enemies.find(e => e.boss);
  say($('hWv'), 'Wave ' + Shared.G.wave + (L.endless ? '' : '/' + L.waves));
  { const w = Shared.G.wave + 1, nx = Shared.G.over || (!L.endless && w > L.waves) ? '' : isBoss(L, w) ? 'boss' : isSwarm(L, w) ? 'swarm' : isStoneWave(w) ? 'stones' : w >= SPLIT.from ? 'split' : 'raid';   // next-wave icon
    if ($('hNx').dataset.k !== nx) { $('hNx').dataset.k = nx; $('hNx').className = 'nx ' + nx; say($('hNx'), nx ? 'Next: ' + { boss: 'BOSS', swarm: 'SIEGE', stones: 'stones', split: 'splitters', raid: 'raiders' }[nx] : ''); } }
  say($('hCoin'), Shared.G.coins); say($('hGem'), Shared.G.gems);
  { // wave plaque: a big countdown and what it counts down to
    const clk = v => { v = Math.max(0, Math.ceil(v)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };
    const [tv, tl] = Shared.G.breakT > 0 ? [clk(Shared.G.breakT), 'Strategy break'] : boss ? [clk(Shared.G.bossT), boss.raid ? 'Raid damage ' + fmtN(Shared.G.raidDmg || 0) : 'Boss ' + fmtHp(boss.hp) + ' HP'] : [clk(CFG.waveTime - Shared.G.waveT), isBoss(L, Shared.G.wave + 1) ? 'Boss next' : 'Next wave'];
    const h = '<b>' + tv + '</b><small>' + tl + '</small>'; if (hud.tm !== h) { hud.tm = h; $('hTm').innerHTML = h; }
  }
  { const urg = !!boss && Shared.G.breakT <= 0 && Shared.G.bossT <= 10;
    $('hTm').style.color = urg ? '#ff4b3b' : boss ? '#ffb199' : ''; $('hTm').classList.toggle('urgent', urg); }
  { const f = Shared.G.enemies.length / Shared.G.cap; $('hEn').classList.toggle('warn', f >= 0.7 && f < 0.9); $('hEn').classList.toggle('crit', f >= 0.9); }   // danger colours on the enemy counter
  $('barI').style.width = Math.min(100, Shared.G.enemies.length / Shared.G.cap * 100) + '%';
  say($('hEn'), Shared.G.enemies.length + ' / ' + Shared.G.cap);
  { const n = Shared.G.unitCount(), mx = Shared.G.unitMax(), full = n >= mx;   // unit limit: every defender counts as 1
    say($('rCost'), full ? 'Full: merge or sell' : 'cost ' + Shared.G.cost); say($('rUnits'), 'Units ' + n + ' / ' + mx);
    $('rUnits').classList.toggle('full', full); $('bRec').classList.toggle('full', full); }
  const actionsReady = NET.actionsAvailable();
  $('bRec').disabled = recruitButtonDisabled(actionsReady, NET.role, NET.pendingRecruit, Shared.G.canRecruit(), Shared.G.unitCount() >= Shared.G.unitMax());
  $('bMergeAll').disabled = !actionsReady;
  const bo = $('bBoost');
  bo.classList.toggle('live', Shared.G.boostT > 0);
  say($('boTxt'), Shared.G.boostT > 0 ? 'active ' + Math.ceil(Shared.G.boostT) + 's' : Shared.G.boostCd > 0 ? 'ready in ' + Math.ceil(Shared.G.boostCd) + 's' : 'double damage ' + Shared.G.boostDur + 's');
  $('boCd').style.height = (Shared.G.boostT > 0 ? 0 : Math.max(0, Shared.G.boostCd / CFG.boostCd) * 100) + '%';
  bo.disabled = !Shared.G.canBoost() && Shared.G.boostT <= 0;
  const c0 = Shared.G.upCost(0), c1 = Shared.G.upCost(1);
  const anyUp = Shared.G.canRL() || Shared.G.canUp(0) || Shared.G.canUp(1);
  $('bUpg').classList.toggle('rdy', anyUp); say($('upTxt'), 'luck Lv ' + Shared.G.rl + (anyUp ? ' · ready' : ''));
  if ($('upg').classList.contains('on')) {
    say($('u0'), Shared.G.up[0] >= CFG.upMax ? 'Maxed' : c0.coins + ' coins'); $('bUp0').disabled = !actionsReady || !Shared.G.canUp(0); say($('u0lv'), Shared.G.up[0]);
    for (const k of [0, 1]) {   // effect preview: what the next level does for your strongest unit it trains
      const G = Shared.G, lv = G.up[k]; let best = 0, who = null;
      G.cells.forEach((c, j) => { if (!c || modOf(j) !== G.me) return; const u = UNITS[c.u]; if ((u.tier < 4) !== (k === 0)) return; const d = u.dmg * G.cellMult(c, u); if (d > best) { best = d; who = u; } });
      say($('u' + k + 'fx'), who && lv < (k === 0 ? CFG.upMax : CFG.upMaxGem) ? who.name + ': ' + fmtN(best) + ' → ' + fmtN(best * (1 + CFG.upPct * (lv + 1)) / (1 + CFG.upPct * lv)) + ' damage' : '');
    }
    say($('u1'), Shared.G.up[1] >= CFG.upMaxGem ? 'Maxed' : c1.gems + (c1.gems === 1 ? ' gem' : ' gems')); $('bUp1').disabled = !actionsReady || !Shared.G.canUp(1); say($('u1lv'), Shared.G.up[1]);
    const o = Shared.G.odds(), names = ['Common', '', 'Rare', 'Epic', 'Legendary'];
    $('oddsBar').innerHTML = o.map((p, k) => `<i style="width:${p * 100}%;background:${TIERS[k].color}"></i>`).join('');
    say($('oddsTxt'), o.map((p, k) => names[k] ? names[k] + ' ' + (Math.round(p * 1000) / 10) + '%' : '').filter(Boolean).join(' · '));
    say($('rlLv'), Shared.G.rl);
    const maxed = Shared.G.rl >= CFG.luckCost.length;
    $('bRL').firstChild.textContent = maxed ? 'Maxed' : 'Upgrade'; say($('rlCost'), maxed ? '' : Shared.G.rlCost() + ' coins'); $('bRL').disabled = !Shared.G.canRL();
  }
  if (Shared.sel >= 0 && Shared.G.cells[Shared.sel]) { $('sMerge').disabled = !Shared.G.canMerge(Shared.sel); if (!hud.lt || performance.now() - hud.lt > 250) { hud.lt = performance.now(); selLive(); } }
  const rdyL = MYTHIC_RECIPES.filter(r => Shared.G.canCraft(r)), rdy = rdyL.length;
  say($('mTxt'), rdy ? 'READY! tap to build' : Shared.G.mythics() + ' built');
  if ($('forge').classList.contains('on') && renderForge.key !== forgeKey()) renderForge();
  if (Shared.sel >= 0 && QA.i < 0 && Shared.G.cells[Shared.sel] && openSel.key !== forgeKey()) openSel(Shared.sel); $('bMyth').classList.toggle('rdy', rdy > 0);
  const key = rdyL.map(r => r.m).join();
  if (key !== hud.mk) { const nw = rdyL.find(r => !(hud.mk || '').split(',').includes(r.m)); if (nw) { toast('You can build ' + UNITS[UIDX(nw.m)].name + '! Tap Mythic'); buzz(50); } hud.mk = key; }
  mythReady = new Set(rdyL.flatMap(r => r.need));
  if ($('roul').classList.contains('on')) for (const k of [0, 1, 2]) {
    const button = $('r' + k), busy = guestSpinning(), disabled = !actionsReady || busy || !Shared.G.canRoulette(k);
    say($('r' + k + 'p'), Math.round(Shared.G.rouletteP(k) * 100) + '%');
    say($('r' + k + 'c'), Shared.G.rouletteCost(k));
    button.disabled = disabled;
    button.title = busy ? 'Spinning…' : disabled ? rouletteUnavailableReason(k) : '';
  }
  Tutorial.sync(Shared.G);
}
/** Orbital Lockdown (render/lockdown.js): starts the scene once per firing, on every player's screen, and brings a zoomed board to the boss first */
const lockSeen = { G: null, n: 0, pan: null };
function lockScene(t) {
  const G = Shared.G; if (!G) return;
  if (lockSeen.G !== G) { lockSeen.G = G; lockSeen.n = 0; lockSeen.pan = null; Lockdown.stop(); }
  if (!lockSeen.warm && G.cells.some(c => c && UNITS[c.u].id === 'sat_x')) { lockSeen.warm = 1; Lockdown.warm(); }
  const L = G.lock;
  if (L && L.n !== lockSeen.n) {
    const e = L.pts ? { d: L.pts[2][0] } : G.enemies.find(q => q.id === L.e); if (!e) { lockSeen.n = L.n; return; }
    const [x, y] = pathPos(e.d), st = $('stage');
    if (PAN.on && !lockSeen.pan) { lockSeen.pan = [PAN.x, PAN.y]; PAN.x = x * cv._s - st.clientWidth / 2; PAN.y = y * cv._s - st.clientHeight * 0.6; applyPan(); return; }   // drawn there in the next frame, then photographed
    lockSeen.n = L.n; const from = Math.max(0, LOCK.t - L.t), late = from > 0.8 ? from : 0;
    if (L.pts) { if (!Shared.fxOff) Prism.play({ stage: st, layers: [HD.on && HD.el, cv].filter(Boolean), board: cv, above: Head.units > 0 ? Head.el : null, pts: L.pts.map(([d, q]) => [...pathPos(d), q]), s: cv._s, now: t, from: late, calm: RM }); }
    else if (!Shared.fxOff) { const a = st.getBoundingClientRect(), b = cv.getBoundingClientRect(); Lockdown.play({ stage: st, layers: [HD.on && HD.el, cv].filter(Boolean), main: cv, above: Head.units > 0 ? Head.el : null, boss: [b.left - a.left + x * cv._s, b.top - a.top + (y - 4) * cv._s], r: 26 * cv._s, now: t, from: late, calm: RM }); }
    if (!late) { SFX.play(L.pts ? 'prism' : 'lock'); buzz([20, 900, 90]); }
  }
  if (!L && lockSeen.pan) { [PAN.x, PAN.y] = lockSeen.pan; lockSeen.pan = null; applyPan(); }
  Lockdown.frame(t);
  if (L && !L.pts && !Lockdown.on) lockPlain(L, t);
}
/** Prismatic Bloom (render/prismfx.js): hands every new crystal burst to the light engine over the board */
const prismSeen = { G: null, warm: 0 };
function prismScene(t) {
  const G = Shared.G; if (!G) return; if (prismSeen.G !== G) { prismSeen.G = G; Prism.clear(); }
  if (!prismSeen.warm && !Shared.fxOff && G.cells.some(c => c && UNITS[c.u].id === 'jewel_x')) { prismSeen.warm = 1; Prism.warm(); }
  if (!Shared.fxOff) for (const f of G.fx) if (f.k === 'prismburst' && f._gl == null) {
    let from = null; if (f.big) { let bd = 1e9; G.cells.forEach((c, i) => { if (!c || UNITS[c.u].id !== 'jewel_x') return; const [x, y] = cellCenter(i), d = (x - f.x) ** 2 + (y - f.y) ** 2; if (d < bd) { bd = d; from = [x, y]; } }); if (f.n === 0) SFX.play('spectrum'); } else SFX.play('crystal');
    f._gl = Prism.burst(f.x, f.y, f.r, f.n, f.big, t, from) ? 1 : 0;
  }
  if (!prismSeen.star && !Shared.fxOff && G.cells.some(c => c && ['sundragon_x', 'stormdrg_x', 'breaker_x'].includes(UNITS[c.u].id))) { prismSeen.star = 1; Prism.warm(false); }
  if (!Shared.fxOff) { Star.sync(G, pathPos, t); Storm.sync(G, pathPos, t); Rift.sync(G, pathPos, t, HD.on); }
  if (Shared.fxOff && Prism.on) Prism.clear(); Prism.frame(t, $('stage'), cv, cv._s);
}
/** without WebGL, or with effects off: a plain beam on the board */
function lockPlain(L) {
  const e = Shared.G.enemies.find(q => q.id === L.e); if (!e) return; const T = LOCK.t - L.t, [x, y] = pathPos(e.d), k = T < LOCK.hit ? 0.12 * Math.min(1, T * 2) : Math.max(0, 1 - (T - LOCK.hit) / 0.8);
  ctx.save(); ctx.fillStyle = 'rgba(8,10,36,.45)'; ctx.fillRect(0, 0, W, H); for (const [w, c] of [[34, 'rgba(140,90,255,.5)'], [20, 'rgba(90,210,255,.8)'], [9, '#ffffff']]) { ctx.fillStyle = c; ctx.fillRect(x - w * k / 2, -20, w * k, y + 28); } ctx.restore();
}
const esBuf = [], byY = (a, b) => a._sy - b._sy;
let hudAt = 0, hudFor = null;
function loop(now) {
  const raw = Math.min(0.25, (now - last) / 1000 || 0), dt = Math.min(0.05, raw); last = now;
  const t = now / 1000;
  if (Shared.G && !Shared.paused) {
    // fixed simulation ticks (1/60 s): the same battle plays out the same way at 30, 60 or 120 fps, and slow frames catch up
    simAcc = Math.min(simAcc + raw, 0.25);
    let ticks = 0;
    while (simAcc >= SIM_STEP && ticks < 15) { storePrev(Shared.G.enemies); spdAcc += Shared.speed; while (spdAcc >= 1) { if (Shared.G.lock) { Shared.G.update(SIM_STEP); spdAcc = 0; break; } Shared.G.update(SIM_STEP * BASE_SPEED); spdAcc -= 1; } simAcc -= SIM_STEP; ticks++; }
    Shared.alpha = simAcc / SIM_STEP;
    trackDeaths(); trackWave();
    if (Shared.G.team && NET.role === 'host') NET.hostTick(now);
    qaSync();
    while (Shared.G.events.length) onEvent(Shared.G.events.shift());
    checkMS();
    for (const p of pulses) p.t -= dt;
    while (pulses.length && pulses[0].t <= 0) pulses.shift();
    if (Shared.G.over) finish();
  }
  if (Shared.G && !Lockdown.covers(t) && !Prism.covers(t)) {
    const s = cv._s * dpr; ctx.setTransform(s, 0, 0, s, 0, 0);
    Shared.uiShake = Math.max(0, Shared.uiShake - dt);
    const sh = Shared.fxOff ? 0 : (Shared.G.shake > 0 && !Shared.paused ? Shared.G.shake * 7 : 0) + (RM ? 0 : Shared.uiShake * 9);   // Effects off: no shaking
    const shx = sh ? (Math.random() - 0.5) * sh : 0, shy = sh ? (Math.random() - 0.5) * sh : 0;
    if (sh) ctx.translate(shx, shy);
    const es = esBuf; es.length = 0;   // the raiders from back to front; where each one is drawn is worked out once per frame
    for (const e of Shared.G.enemies) { const p = pathPos(drawD(e)); e._sx = p[0]; e._sy = p[1]; if (!e.dead) es.push(e); }
    es.sort(byY); markScale(s);
    Head.begin(cv, dpr, shx, shy);   // the see-through strip above the board, where a boss's head shows on the top road
    if (HD.on) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore(); HD.render(t, dt, shx * cv._s, shy * cv._s); for (const e of es) drawEnemyOverlay(ctx, e, t); }
    else { board(); Shared.G.cells.forEach((c, i) => { if (c && c.tn) { const [x, y] = cellCenter(i); ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 0.62; inkPool(ctx, UNITS[c.u].range); ctx.restore(); } }); for (const e of es) drawEnemy(ctx, e, t); }
    units(t);
    if (Shared.G.marks && Shared.G.marks.length) drawMarks(t);
    for (const f of Shared.G.fx) if (!Shared.fxOff || f.k === 'proj') drawFx(ctx, f, t, HD.on && f.k === 'proj' && HD_PROJ.has(f.p) ? NO_HEAD : undefined);   // HD draws those projectiles itself; impact bursts stay here. Effects off: only the shots
    if (!Shared.fxOff) drawCasts(ctx, Shared.G, t);
    drawVFX(dt);
    drawMergeTags();
    if (Shared.G.flash > 0 && !Shared.fxOff) { ctx.fillStyle = 'rgba(255,250,230,' + Math.min(0.6, Shared.G.flash) + ')'; ctx.fillRect(-10, -10, W + 20, H + 20); }
    boostGlow(t);
    if (Shared.G.team) teamFrame(t);
    if (PAN.on && PAN.g !== Shared.G && Shared.G.team) panHome();   // a new team battle on the big board: start on your own field
    bossFx(t); pauseIcon();
    const danger = dangerFx(t);
    $('bar').classList.toggle('danger', danger);
    if (danger && !Shared.G._warned) { Shared.G._warned = true; toast('Warning! The road is almost full'); } else if (!danger && Shared.G.enemies.length < (Shared.G.team ? Shared.G.cap * 0.75 : Math.min(75, Shared.G.L.cap - 10)) - 8) Shared.G._warned = false;
    breakBar();
    if (now - hudAt > 60 || now < hudAt || hudFor !== Shared.G || Shared.paused) { hudAt = now; hudFor = Shared.G; hud(); }   // the panels 16 times a second: numbers don't need every frame
  }
  lockScene(t); prismScene(t);
  if ($('menu').classList.contains('on')) drawMenuArt(t);
  requestAnimationFrame(loop);
}
fit(); menu(); sfxLabels(); gfxLabels(); HD.boot();
Tutorial.init();
requestAnimationFrame(() => Tutorial.sync(Shared.G));
Shared.G = makeGame(0); Shared.G.over = true; Shared.paused = true;
window.__qala = { get G() { return Shared.G; }, Lockdown, Prism, Star, Storm, Rift, PAN, get HD() { return HD; }, UNITS, UIDX, CFG, drawUnit, drawGroup, aiart: { PICS: AIPICS, cutOut, splitWeapon }, doAct: (t, a, b) => doAct(t, a, b), get NET() { return NET; }, get PLAYS() { return PLAYS; }, ACCT, cellCenter };
requestAnimationFrame(loop);

export { ACH, portraitURL, renderLevelBar, BOARDS, RGB, TREE, clearBattle, closeSheets, fit, fmtN, menu, owned, pickResult, prog, progressReady, pulses, qalaGate, roulPrev, roulResult, save, setTheme, show, teamOverlay };
