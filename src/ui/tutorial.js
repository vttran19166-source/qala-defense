/* Interactive non-blocking first-time tutorial coach-tip banner + target highlight ring.
   Pointer-events are NONE on the outer layer and ONLY auto on the small floating tip card,
   so it never blocks clicks or automated E2E tests. */
import { $ } from './dom.js';

export const TUT_KEY = 'qala.tut.v1';

const STEPS = [
  {
    id: 'welcome',
    title: "Defend the Qal'a!",
    body: 'Tap Battle and choose Oasis Gate to start your first defense.',
    mapsBody: 'Choose Oasis Gate to begin your first battle!',
    pos: 'bottom',
  },
  {
    id: 'recruit',
    title: 'Recruit Defenders',
    body: 'Tap Recruit to summon defenders onto the stone grid. Recruit at least 3 units!',
    pos: 'top',
  },
  {
    id: 'merge',
    title: 'Merge to Power Up',
    body: '3 identical defenders on one tile merge into a higher rarity. Tap a full stack or press Merge all.',
    pos: 'top',
  },
  {
    id: 'upgrade',
    title: 'Upgrade & Roulette',
    body: 'Spend Coins in Upgrade for better Recruit luck & damage, or spin Roulette with Gems for rare heroes.',
    pos: 'top',
  },
  {
    id: 'done',
    title: 'Ready to Defend!',
    body: "Keep the road bar from filling up and forge Mythics when you have all 3 ingredients. Good luck!",
    pos: 'top',
  },
];

let step = 0;
let active = false;
let layer = null;
let elStep = null;
let elTitle = null;
let elBody = null;
let elSkip = null;
let elNext = null;
let highlighted = [];
let lastKey = '';

function readDone() {
  try { return localStorage.getItem(TUT_KEY) === '1'; } catch (e) { return false; }
}
function writeDone(done) {
  try {
    if (done) localStorage.setItem(TUT_KEY, '1');
    else localStorage.removeItem(TUT_KEY);
  } catch (e) { console.warn('[storage] could not save the tutorial state', e); }
}

function clearHighlights() {
  for (const el of highlighted) {
    if (el && el.classList) el.classList.remove('tut-hi');
  }
  highlighted = [];
}

function setHighlights(els) {
  const next = els.filter(Boolean);
  if (next.length === highlighted.length && next.every((e, i) => e === highlighted[i])) return;
  clearHighlights();
  for (const el of next) {
    el.classList.add('tut-hi');
    highlighted.push(el);
  }
}

function activeOverlay() {
  for (const id of ['menu', 'maps', 'setOv', 'armory', 'team', 'acct', 'pause', 'end']) {
    const el = $(id);
    if (el && el.classList.contains('on')) return id;
  }
  return null;
}

function ensureDom() {
  if (layer) return;
  layer = document.createElement('div');
  layer.id = 'tutLayer';
  layer.className = 'tut-layer';
  layer.setAttribute('aria-live', 'polite');
  layer.hidden = true;
  layer.innerHTML = `
    <div class="tut-card" id="tutCard" role="region" aria-label="Tutorial tip">
      <div class="tut-head">
        <span class="tut-badge" id="tutStep">1 / 5</span>
        <b class="tut-title" id="tutTitle"></b>
      </div>
      <p class="tut-body" id="tutBody"></p>
      <div class="tut-actions">
        <button type="button" class="tut-btn tut-skip" id="tutSkip">Skip</button>
        <button type="button" class="tut-btn tut-next" id="tutNext">Next</button>
      </div>
    </div>`;
  document.body.appendChild(layer);

  elStep = $('tutStep');
  elTitle = $('tutTitle');
  elBody = $('tutBody');
  elSkip = $('tutSkip');
  elNext = $('tutNext');
  elSkip.onclick = () => Tutorial.skip();
  elNext.onclick = () => Tutorial.next();
}

export const Tutorial = {
  init() {
    ensureDom();
    if (!readDone()) {
      step = 0;
      active = true;
      lastKey = '';
      this.sync(null);
    } else {
      active = false;
      layer.hidden = true;
    }
  },

  isDone() {
    return readDone();
  },

  skip() {
    active = false;
    writeDone(true);
    clearHighlights();
    if (layer) layer.hidden = true;
    lastKey = '';
  },

  next() {
    if (!active) return;
    if (step >= STEPS.length - 1) {
      this.skip();
      return;
    }
    step++;
    lastKey = '';
    this.sync(this._lastG || null);
  },

  replay() {
    ensureDom();
    writeDone(false);
    step = 0;
    active = true;
    lastKey = '';
    this.sync(this._lastG || null);
  },

  onAction(act, G) {
    if (!active) return;
    if (act === 'battle_start' && step === 0) {
      step = 1;
      lastKey = '';
    } else if (act === 'merge' && step === 2) {
      step = 3;
      lastKey = '';
    }
    this.sync(G || this._lastG || null);
  },

  sync(G) {
    this._lastG = G || this._lastG;
    if (!active || !layer) return;

    const ov = activeOverlay();
    const inBattle = !ov && !!(G && !G.over && !G.team);

    // Hide while blocking modals (pause, end, settings, armory, team, acct) are open
    // ...and in team battles: the tips are about the first solo battle, and the card would cover the Recruit button
    if ((ov && ov !== 'menu' && ov !== 'maps') || (!ov && G && G.team && !G.over)) {
      if (!layer.hidden) {
        layer.hidden = true;
        clearHighlights();
        lastKey = '';
      }
      return;
    }

    // Auto-advance Step 0 -> Step 1 when battle starts
    if (step === 0 && inBattle) {
      step = 1;
      lastKey = '';
    }

    // Auto-advance Step 1 -> Step 2 once player has >= 3 units on the board
    const units = inBattle && typeof G.unitCount === 'function' ? G.unitCount() : 0;
    if (step === 1 && inBattle && units >= 3) {
      step = 2;
      lastKey = '';
    }

    const s = STEPS[step];
    if (!s) {
      this.skip();
      return;
    }

    // Determine target highlight element(s) and placement
    let targets = [];
    let bodyText = s.body;
    let pos = inBattle ? 'top' : 'bottom';

    if (step === 0) {
      if (ov === 'maps') {
        bodyText = s.mapsBody;
        const firstMap = document.querySelector('#lvls .lvl[data-i="0"]');
        if (firstMap && !firstMap.disabled) targets = [firstMap];
      } else if (ov === 'menu') {
        const hubLabel = document.querySelector('#hubGate .hub-l');
        const openMaps = $('openMaps');
        if (hubLabel && hubLabel.offsetParent !== null) targets = [hubLabel];
        else if (openMaps && !openMaps.hidden) targets = [openMaps];
      }
    } else if (step === 1) {
      if (inBattle) {
        bodyText = `Tap Recruit to summon defenders onto the stone grid (${Math.min(units, 3)}/3 recruited).`;
        targets = [$('bRec')];
      } else {
        bodyText = 'Enter Oasis Gate, then tap Recruit to summon your first 3 defenders!';
      }
    } else if (step === 2) {
      if (inBattle) {
        targets = [$('bMergeAll')];
      }
    } else if (step === 3) {
      if (inBattle) {
        targets = [$('bUpg'), $('bRoul')];
      }
    }

    const renderKey = `${step}|${ov || 'battle'}|${units}|${pos}|${bodyText}`;
    if (layer.hidden) layer.hidden = false;
    setHighlights(targets);

    if (renderKey === lastKey) return;
    lastKey = renderKey;

    layer.dataset.pos = pos;
    elStep.textContent = `${step + 1} / ${STEPS.length}`;
    elTitle.textContent = s.title;
    elBody.textContent = bodyText;
    elNext.textContent = step >= STEPS.length - 1 ? 'Done' : 'Next';
    elSkip.hidden = step >= STEPS.length - 1;
  },
};
