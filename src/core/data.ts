/* Qal'a Defense game data and helpers: units, recipes, levels, waves and the battle simulation.
   Pure logic: no DOM, no drawing. Runs in the browser, in Node (tests, balance sims) and on the server. */
import type { Cell, Enemy, ExtContext, Level, Recipe, Unit, UnitAct } from './types';
// ==CORE START==
// layout: solo is one 6x3 field inside a ring road. Team play stacks one 6x3 field per player (top to bottom);
// one road snakes through all of them: a road row above, between and below the fields, joined at alternating sides
// (right, left, right ...). Neighbouring fields share the road row between them. At the end of the last row the
// raiders pass the Qal'a gate and come back in at the top.
let W = 512, H = 308, P0 = 26, P1x = 486, P1y = 282, SIDES: number[] = [], PERIM = 0;
let COLS = 6, ROWS = 3, GX = 58, GY = 58;
const CW = 66, CH = 64, ZONE = 18, FH = 256;   // FH: distance between road rows (one field's height)
/** the most players in one team battle: one field each, stacked */
const MAX_TEAM = 6;
let TEAMN = 1, MH = 308, LOOP = 0, RL = 460;
/* Four players play on a square instead: two fields side by side, two rows. Every player's raiders come out of that
   player's outer corner and loop around that player's field; the cross in the middle is road shared by two neighbours.
   A raider's road distance d also says which loop it is on: corner q uses q*QB .. (q+1)*QB, starting at q*QB + QB/2,
   so every rule that only moves d along (and the network, which sends d) works unchanged. */
/* Three players play the same way (22 Dec 2026, owner's wish): a triangle, two fields side by side and the third centred
   below them. Each has a gate in its own outer corner; the road above the lower field is shared with both others. SQUARE is
   true for both boards (own loops, own gates). */
let SQUARE = false;
const QB = 1e6;
let UIDX_MAP: Map<string, number> | null = null;
/** n: players; oneRoad: keep the stacked board with one road past everybody (Monthly Raid: its single boss must meet every field) */
let PERCH: number | null = null;   // perchTile, worked out once per board
function setLayout(n: number, oneRoad = false) {
  PERCH = null;
  TEAMN = Math.max(1, n || 1); SQUARE = !oneRoad && (TEAMN === 3 || TEAMN === 4);
  COLS = 6; ROWS = 3 * TEAMN; GX = 58; GY = 58;
  W = COLS * CW + 2 * GX; H = 308 + FH * (TEAMN - 1); P0 = 26; P1x = W - 26; P1y = 282;   // P1x, P1y: the ring of one field
  SIDES = [P1x - P0, P1y - P0, P1x - P0, P1y - P0]; PERIM = SIDES.reduce((a, b) => a + b, 0); RL = P1x - P0;
  LOOP = TEAMN === 1 ? PERIM : SQUARE ? 2 * (RL + FH) : (TEAMN + 1) * RL + TEAMN * FH;
  if (SQUARE) { W = 2 * RL + 2 * P0; H = 2 * FH + 2 * P0; }
  MH = H;
}
setLayout(1);
const NCELLS = () => COLS * ROWS;
/** where field f sits: its offset from the first field's place */
const fieldAt = (f: number): [number, number] => SQUARE ? [TEAMN === 3 && f === 2 ? RL / 2 : (f % 2) * RL, Math.floor(f / 2) * FH] : [0, f * FH];
/** how far a raider has come along its own loop (comparable between raiders of different corners) */
const prog = (d: number) => SQUARE ? d - Math.floor(d / QB) * QB : d;
/** square: where a raider from corner q starts */
const cornerD = (q: number) => q * QB + QB / 2;
/** the stretches of road distance that cover every road once (drawing the cobbles, showing a defender's reach) */
const roadSpans = (): [number, number][] => SQUARE ? Array.from({ length: TEAMN }, (_, q) => q).map(q => [cornerD(q), cornerD(q) + LOOP] as [number, number]) : [[0, TEAMN === 1 ? PERIM : LOOP]];
/** own-loop boards: every gate as [x, y, side it opens to (1 right, -1 left)], one per player */
const gatePts = (): [number, number, number][] => Array.from({ length: TEAMN }, (_, q) => { const [x, y] = squarePos(cornerD(q)); return [x, y, q % 2 ? -1 : 1] as [number, number, number]; });
const modOf = (i: number) => TEAMN === 1 ? 0 : Math.floor(i / ZONE);
const zoneCells = (p: number) => Array.from({ length: COLS * ROWS }, (_, i) => i).filter(i => modOf(i) === p);
/** The team tile (the Dragon Perch on the 3-player map): only a unit the whole team makes together stands on it (TEAM_MERGES). It comes
    after every player's tiles and belongs to no field (modOf gives the number of players, so no player). -1: no such tile, because
    this team size has no team merge or it is the 3-player raid on the stacked board. */
const perchTile = () => PERCH ?? (PERCH = TEAMN > 1 && (SQUARE || TEAMN !== 3) && teamMerges().length ? COLS * ROWS : -1);
/** where it lies: three and four players on the crossing between the fields, stacked boards on the road halfway down */
const perchAt = (): [number, number] => SQUARE ? [P0 + RL, P0 + FH] : [W / 2, P0 + Math.floor(TEAMN / 2) * FH];
const isMid = (i: number) => false;   // every team field is the same size now, so no centre bonus
/** team: where along the road row k starts (raiders entering there hit that row's fields first) */
const rowStart = (k: number) => k * (RL + FH);
/** team: road distances (within one lap) where a raider has passed a field completely: the end of the road row below it */
const fieldPassAt = (f: number) => rowStart(f + 1) + RL;
/** the road as polylines for drawing (solo: closed ring; team: the snake) */
function roadLines(): number[][][] {
  if (TEAMN === 1) return [[[P0, P0], [P1x, P0], [P1x, P1y], [P0, P1y], [P0, P0]]];
  if (SQUARE && TEAMN === 3) { const y1 = P0 + FH, xl = P0 + RL / 2; return [[[P0, P0], [W - P0, P0], [W - P0, y1], [P0, y1], [P0, P0]], [[P0 + RL, P0], [P0 + RL, y1]], [[xl, y1], [xl, H - P0], [xl + RL, H - P0], [xl + RL, y1]]]; }
  if (SQUARE) return [[[P0, P0], [W - P0, P0], [W - P0, H - P0], [P0, H - P0], [P0, P0]], [[P0 + RL, P0], [P0 + RL, H - P0]], [[P0, P0 + FH], [W - P0, P0 + FH]]];
  const pts: number[][] = [];
  for (let k = 0; k <= TEAMN; k++) { const y = P0 + k * FH, l2r = k % 2 === 0; pts.push(l2r ? [P0, y] : [P1x, y], l2r ? [P1x, y] : [P0, y]); }
  return [pts];
}
const enemyMod = (e: Enemy) => 0;

const TIERS = [
  { name: 'Common', color: '#a7b0b8', sell: { coins: 8 } },
  { name: 'Uncommon', color: '#4caf50', sell: { coins: 18 } },
  { name: 'Rare', color: '#2b8fd6', sell: { gems: 1 } },
  { name: 'Epic', color: '#a259e6', sell: { gems: 2 } },
  { name: 'Legendary', color: '#f2b705', sell: { gems: 4 } },
  { name: 'Mythic', color: '#ff7a1a', sell: null }
];
const MYTH = 5;
// five families, one unit per rarity (Common, Rare, Epic, Legendary); Mythics stand on their own
const FAMILIES = [
  { k: 'blade', name: 'Blade', ids: ['sword', 'twin', 'master', 'lance'] },
  { k: 'shot', name: 'Ranged', ids: ['stone', 'xbow', 'musket', 'rifle'] },
  { k: 'beast', name: 'Beast', ids: ['fox', 'camel', 'lion', 'tiger'] },
  { k: 'tech', name: 'Tech', ids: ['radio', 'speaker', 'tv', 'pc'] },
  { k: 'elem', name: 'Creature', ids: ['golem', 'lava', 'crystal', 'dragon'] }
];
// tier index: 0 Common, 2 Rare, 3 Epic, 4 Legendary, 5 Mythic (1 is unused)
// sp = special skill rolled on every attack: k = kind
/** Ink Titan / Ink Kraken: damage per reabsorbed Inkling, multiplied with everything else (1 → 1.35×, 5 → 2.75×).
 *  The first INK_FULL count fully; every later one adds INK_FADE of the one before it, so it always grows but slower and slower */
const INK_ABSORB = 0.35, INK_FULL = 5, INK_FADE = 0.7;   // 6th +24.5%, 7th +17%, 8th +12% ... towards 3.57×
const inkBonus = (n: number) => INK_ABSORB * (Math.min(n, INK_FULL) + (n > INK_FULL ? INK_FADE * (1 - INK_FADE ** (n - INK_FULL)) / (1 - INK_FADE) : 0));
const UNITS: Unit[] = [
  { id: 'sword', fam: 'blade', name: 'Bandit', tier: 0, dmg: 24, rate: 0.85, range: 92, melee: 1, info: 'Quick dagger stabs', sp: { n: 'Cleave', c: 0.15, k: 'area', r: 45, m: 2.5, d: '2.5× damage around the target' } },
  { id: 'stone', fam: 'shot', name: 'Stone Thrower', tier: 0, dmg: 10, rate: 1.3, range: 150, proj: 'pebble', info: 'Quick pebble throws', sp: { n: 'Pebble Storm', c: 0.12, k: 'multi', cnt: 4, m: 1, d: 'Throws at 4 raiders at once' } },
  { id: 'fox', fam: 'beast', name: 'Fennec Fox', tier: 0, dmg: 11, rate: 1.4, range: 92, melee: 1, coin: [0.12, 1], info: 'Quick bites, finds coins', sp: { n: 'Snatch', c: 0.06, k: 'coins', v: 6, d: '+6 coins' } },
  { id: 'radio', fam: 'tech', name: 'Old Radio', tier: 0, dmg: 8, rate: 1.0, range: 145, proj: 'wave', stun: [0.2, 0.7], info: 'Stunner: static waves that stun raiders', sp: { n: 'Static Jolt', c: 0.1, k: 'big', m: 3, s: 1.2, d: '3× jolt and a 1.2s stun' } },
  { id: 'golem', fam: 'elem', name: 'Pebble Golem', tier: 0, dmg: 23, rate: 0.75, range: 92, melee: 1, slow: [0.6, 1.5], info: 'Slower: heavy rock punches slow raiders', sp: { n: 'Mud Slam', c: 0.12, k: 'slowzone', r: 50, m: 2, f: 0.45, t: 2.5, d: '2× slam, raiders around it 55% slower for 2.5s' } },
  { id: 'xbow', fam: 'shot', name: 'Crossbowman', tier: 2, dmg: 82, rate: 0.95, range: 190, proj: 'bolt', boss: 0.65, info: 'Heavy bolts, +65% vs bosses', sp: { n: 'Triple Bolt', c: 0.14, k: 'multi', cnt: 3, m: 1.4, d: '3 bolts at 1.4×' } },
  { id: 'twin', fam: 'blade', name: 'Twin Blade', tier: 2, dmg: 75, rate: 2.0, range: 98, melee: 1, info: 'Very fast melee hits', sp: { n: 'Flurry', c: 0.15, k: 'flurry', cnt: 4, m: 1, d: '4 extra quick strikes' } },
  { id: 'camel', fam: 'beast', name: 'War Camel', tier: 2, dmg: 55, rate: 1.0, range: 160, proj: 'spit', splash: 45, slow: [0.5, 1.8], info: 'Slower: sticky spit slows a whole group', sp: { n: 'Sand Cloud', c: 0.1, k: 'slowzone', r: 80, m: 0, f: 0.35, t: 3, d: 'A sand cloud makes a group 65% slower for 3s' } },
  { id: 'speaker', fam: 'tech', name: 'Loudspeaker', tier: 2, dmg: 50, rate: 0.8, range: 175, proj: 'sonic', splash: 45, stun: [0.2, 0.7], info: 'Stunner: sound blasts that stun a group', sp: { n: 'Sonic Boom', c: 0.12, k: 'freeze', r: 75, s: 1.3, d: 'Stuns a group for 1.3s' } },
  { id: 'lava', fam: 'elem', name: 'Lava Walker', tier: 2, dmg: 80, rate: 0.9, range: 100, melee: 1, splash: 45, brk: [0.2, 3], info: 'Molten fists, armor break', sp: { n: 'Eruption', c: 0.12, k: 'area', r: 85, m: 2.6, d: '2.6× lava burst' } },
  { id: 'musket', fam: 'shot', name: 'Musketeer', tier: 3, dmg: 230, rate: 1.1, range: 205, proj: 'bullet', info: 'Powerful musket shots', sp: { n: 'Headshot', c: 0.14, k: 'big', m: 4, d: '4× precise shot' } },
  { id: 'crystal', fam: 'elem', name: 'Crystal Golem', tier: 3, dmg: 185, rate: 1.25, range: 110, melee: 1, splash: 50, stun: [0.1, 0.8], info: 'Heavy crystal slams hit a group and sometimes stun', sp: { n: 'Shard Burst', c: 0.12, k: 'area', r: 70, m: 2.4, s: 0.45, d: '2.4× crystal burst with a short stun' } },
  { id: 'master', fam: 'blade', name: 'Desert Knight', tier: 3, dmg: 230, rate: 1.4, range: 105, melee: 1, splash: 45, info: 'Sweeping sword splash', sp: { n: 'Sweeping Strike', c: 0.12, k: 'area', r: 100, m: 2, d: 'Huge 2× spinning sword strike' } },
  { id: 'lion', fam: 'beast', name: 'Desert Lion', tier: 3, dmg: 320, rate: 1.1, range: 105, melee: 1, slow: [0.6, 1.5], info: 'Slower: mighty swipes slow raiders', sp: { n: 'Roar', c: 0.1, k: 'slowzone', r: 120, m: 0, f: 0.4, t: 3, d: 'Every raider nearby 60% slower for 3s' } },
  { id: 'tv', fam: 'tech', name: 'Retro TV', tier: 3, dmg: 360, rate: 0.6, range: 215, proj: 'static', splash: 55, stun: [0.22, 0.8], info: 'Stunner: static beams stun the whole splash', sp: { n: 'Snow Screen', c: 0.14, k: 'area', r: 80, m: 2.4, s: 0.9, d: '2.4× static burst with a 0.9s stun' } },
  { id: 'lance', fam: 'blade', name: 'Samurai', tier: 4, dmg: 380, rate: 1.0, range: 130, melee: 1, pct: 0.03, boss: 0.5, info: 'Duelist: 3% of current HP (1% on bosses)', sp: { n: 'Iaijutsu', c: 0.15, k: 'pct', p: 0.1, d: 'A lightning-fast draw: extra 10% of current HP (3% on bosses)' } },
  { id: 'rifle', fam: 'shot', name: 'Heavy Rifleman', tier: 4, penP: 0.4, dmg: 520, rate: 0.9, range: 245, proj: 'heavy', boss: 0.4, brk: [0.2, 3], info: 'Huge rifle rounds, armor break', sp: { n: 'Explosive Round', c: 0.14, k: 'area', r: 55, m: 2.5, d: '2.5× explosive shot' } },
  { id: 'dragon', fam: 'elem', name: 'Fire Dragon', tier: 4, dmg: 340, rate: 1.2, range: 205, proj: 'breath', splash: 60, stun: [0.075, 0.8], info: 'Fire breath splash: burns raiders, and burning melts their shields', sp: { n: 'Dragon Stomp', c: 0.12, k: 'area', r: 100, m: 2.2, s: 0.5, d: '2.2× stomp with a short stun' } },
  { id: 'tiger', fam: 'beast', name: 'White Tiger', tier: 4, dmg: 460, rate: 1.3, range: 115, melee: 1, info: 'Armoured war tiger, savage swipes', sp: { n: 'Maul', c: 0.12, k: 'big', m: 4, d: '4× maul' } },
  { id: 'pc', fam: 'tech', name: 'Battle Computer', tier: 4, dmg: 620, rate: 0.5, range: 240, proj: 'glitch', splash: 55, brk: [0.25, 3], stun: [0.2, 0.9], info: 'Stunner: glitch bolts stun and break armor', sp: { n: 'Virus', c: 0.15, k: 'shower', cnt: 2, m: 2, r: 55, s: 0.6, d: '2 extra glitch bolts at 2× with a short stun' } },
  // Mythics: easy ones need no Legendary, are weaker, and carry team passives
  { id: 'roc', fam: 'myth', name: 'Sky Roc', tier: 5, easy: 1, sup: 1, dmg: 580, rate: 1.2, range: 210, proj: 'gust', splash: 80, slow: [0.45, 2], info: 'Support and slower: giant wing gusts slow a whole group', sp: { n: 'Great Storm', c: 0.1, k: 'slowzone', r: 160, m: 0, f: 0.35, t: 3.5, d: 'Every raider nearby 65% slower for 3.5s' } },
  { id: 'clock', fam: 'myth', name: 'Elephant Clock', tier: 5, easy: 1, sup: 1, dmg: 520, rate: 1.2, range: 210, proj: 'gear', chain: 6, coin: [0.5, 3], info: 'Support and stunner: golden gears chain to 6 and earn coins', sp: { n: 'Hour Chime', c: 0.1, k: 'freeze', r: 170, s: 1.2, d: 'Freezes time for every enemy nearby' } },
  { id: 'spirit', fam: 'myth', name: 'Rain Cloud', tier: 5, easy: 1, sup: 1, dmg: 550, rate: 1.2, range: 200, proj: 'water', splash: 60, slow: [0.5, 1.5], soak: [0.25, 3], info: 'Support and slower: rain splashes slow raiders and soak them', sp: { n: 'Cloudburst', c: 0.12, k: 'slowzone', r: 90, m: 2, f: 0.4, t: 2.5, d: '2× downpour, raiders 60% slower' } },
  { id: 'tortoise', fam: 'myth', name: 'Fortress Tortoise', tier: 5, easy: 1, sup: 1, dmg: 324, rate: 0.9, range: 200, proj: 'ball', splash: 60, info: 'Support: a walking fort with a cannon on its shell', sp: { n: 'Shell Shot', c: 0.14, k: 'shower', cnt: 2, m: 2, r: 50, d: '2 extra cannonballs at 2×' } },
  { id: 'blaze', fam: 'myth', name: 'Flame Sword Master', tier: 5, dmg: 790, rate: 1.35, range: 150, melee: 1, splash: 90, burn: [0.3, 2], info: 'Flaming greatsword, burning splash', sp: { n: 'Flame Cut', c: 0.18, k: 'area', r: 110, m: 2.5, d: '2.5× wide fire slash around the target' } },
  { id: 'astro', fam: 'myth', name: 'Star Astronomer', tier: 5, sup: 1, dmg: 576, rate: 1.1, range: 225, proj: 'star', chain: 5, info: 'Support: bow of light, star arrows chain to 5', sp: { n: 'Starfall', c: 0.12, k: 'shower', cnt: 2, m: 1.5, r: 45, d: '2 falling stars at 1.5×' } },
  { id: 'colossus', fam: 'myth', name: 'Iron Colossus', tier: 5, dmg: 1050, rate: 1.1, range: 160, melee: 1, splash: 95, brk: [0.25, 3], stun: [0.1, 0.8], info: 'Giant steam fists: splash, armor break, sometimes a stun', sp: { n: 'Piston Punch', c: 0.14, k: 'area', r: 110, m: 3, s: 0.4, d: '3× shockwave punch with a short stun' } },
  { id: 'sundragon', fam: 'myth', name: 'Sun Dragon', tier: 5, dmg: 700, rate: 1.2, range: 225, proj: 'sunfire', splash: 60, boss: 0.3, burn: [0.2, 2], info: 'Golden fire, +30% vs bosses', sp: { n: 'Solar Flare', c: 0.14, k: 'area', r: 110, m: 3, d: '3× blaze across the road' } },
  { id: 'sat', fam: 'myth', name: 'Orbital Tower', tier: 5, sup: 1, penS: 0.3, dmg: 860, rate: 1.0, range: 250, proj: 'signal', splash: 60, splashF: 0.3, boss: 0.6, brk: [0.25, 3], stun: [0.15, 0.8], info: 'Boss breaker and stunner: signal beams from orbit, +60% vs bosses', sp: { n: 'Uplink', c: 0.15, k: 'shower', cnt: 3, m: 2, r: 55, d: '3 extra beams from orbit at 2×' } },
  // growing Mythic: every forge gives a Small one; tap Merge to grow Small + Small = Medium, Medium + Small = Large
  { id: 'ink1', fam: 'myth', name: 'Ink Drop', tier: 5, grow: 1, lvId: 'ink1', dmg: 300, rate: 1.1, range: 120, melee: 1, splash: 45, slow: [0.4, 1], info: 'Living ink. Forge more and tap Merge to grow it: Small, Medium, Large', sp: { n: 'Ink Splash', c: 0.12, k: 'area', r: 60, m: 2, d: '2× ink splash' } },
  { id: 'ink2', fam: 'myth', name: 'Ink Brute', tier: 5, grow: 2, lvId: 'ink1', dmg: 800, rate: 1.15, range: 135, melee: 1, splash: 55, slow: [0.45, 1.2], info: 'Medium living ink: bigger and much stronger', sp: { n: 'Ink Wave', c: 0.13, k: 'slowzone', r: 80, m: 2.4, f: 0.45, t: 2, d: '2.4× ink wave that slows' } },
  { id: 'ink3', fam: 'myth', name: 'Ink Titan', tier: 5, grow: 3, lvId: 'ink1', dmg: 1875, rate: 1.2, range: 160, melee: 1, splash: 70, brk: [0.25, 3], stun: [0.075, 0.8], info: 'Large living ink. Can spawn Inklings', sp: { n: 'Ink Flood', c: 0.14, k: 'area', r: 100, m: 3, s: 0.4, d: '3× ink flood with a short stun' } },
  { id: 'inkling', fam: 'myth', name: 'Inkling', tier: 5, summon: 1, lvId: 'ink1', dmg: 562, rate: 1.2, range: 130, melee: 1, splash: 45, info: 'Spawned by the Ink Titan with 30% of its attack', sp: { n: 'Ink Jab', c: 0.12, k: 'area', r: 50, m: 2, d: '2× ink jab' } },
  // sword Mythic: draws one of four swords (grey, blue, purple, gold), each with its own power
  { id: 'keeper', fam: 'myth', name: 'Sword Keeper', tier: 5, swords: 1, dmg: 1100, rate: 1.6, range: 140, melee: 1, boss: 0.3, info: 'Black-haired swordsman who draws one of four swords. Rapid Striker: fast single-target cuts, +30% vs bosses', sp: { n: 'Sword Fall', c: 0.15, k: 'swordfall', cnt: 4, m: 0.6, r: 55, f: 0.3, d: '4 flying swords plunge into one spot: 0.6× each on the target, raiders right next to it take 30%' } },
  { id: 'chef', fam: 'myth', name: 'Grand Chef', tier: 5, dmg: 510, rate: 2.0, range: 130, melee: 1, boss: 0.25, info: 'Giant cleaver: the raiders are his ingredients. Rapid Striker: fast single-target chops, +25% vs bosses', sp: { n: 'Dice', c: 0.15, k: 'flurry', cnt: 5, m: 1, d: '5 extra lightning-fast chops' } },
  // archers (added later; kept at the end so saved games keep their unit numbers)
  { id: 'storm', fam: 'myth', name: 'Storm Archer', tier: 5, easy: 1, sup: 1, dmg: 620, rate: 1.2, range: 215, proj: 'zap', chain: 4, stun: [0.16, 0.7], info: 'Support and stunner: lightning arrows jump to 4 raiders', sp: { n: 'Thunder Arrows', c: 0.12, k: 'multi', cnt: 3, m: 1.6, d: '3 lightning arrows at 1.6×' } },
  { id: 'jewel', fam: 'myth', name: 'Crystal Dragon', tier: 5, dmg: 400, rate: 1.25, range: 160, proj: 'icebreath', splash: 40,
    gl: { max: 10, cost: 1, rate: [0.95, 0.87, 0.79, 0.71, 0.63, 0.54, 0.46, 0.38, 0.30], mul: [1, 1.15, 1.3, 1.45, 1.6, 1.8, 2.0, 2.2, 2.45, 4],
      stages: [{ range: 160, splash: 40 }, { range: 175, splash: 50 },
        // Lv 6: Crystal Spikes. Lv 9: Crystal Barrage too. Lv 10: blue flames as well (the prism belongs to his Limit Break)
        { range: 190, splash: 60, spikes: { every: 6, m: 2, r: 70, frz: 0.5 } },
        { range: 205, splash: 72, spikes: { every: 6, m: 2, r: 70, frz: 0.5 }, prism: { cd: 5, cnt: 5, m: 1.5 } },
        { range: 225, splash: 90, proj: 'bluefire', burn: [0.6, 3], spikes: { every: 6, m: 2, r: 70, frz: 0.5 }, prism: { cd: 5, cnt: 5, m: 1.5 } }] },
    info: 'A small gem dragon. Feed it battle gems to level it up (Lv 1 to 10). Each try can fail, and a failure sends it back to Lv 1. At Lv 10 it bursts into blue flames and is the strongest unit in the game', sp: { n: 'Shard Spray', c: 0.12, k: 'multi', cnt: 3, m: 1.5, d: '3 crystal shards at 1.5×' } },
  { id: 'wanderer', fam: 'myth', name: 'Sand Wanderer', tier: 5, dmg: 340, rate: 1.3, range: 140, melee: 1, stack: { n: 100, per: 0.005, tf: 3.5, range: 175, splash: 65 }, info: 'Weak at first. Damaging raiders marks them for 3s; every marked takedown makes him stronger; at 100 the Crown Trial starts: land 20 hits on bosses and he becomes the Sand King', sp: { n: 'Twin Cut', c: 0.14, k: 'flurry', cnt: 2, m: 1, d: '2 extra quick cuts' } },
  { id: 'breaker', fam: 'myth', name: 'Mountain Breaker', tier: 5, dmg: 8500, rate: 0.16, range: 233, melee: 1, splash: 70, splashF: 0.3, boss: 1, info: 'Very slow: one blow every 6 seconds, but each one hits like a landslide', sp: { n: 'Aftershock', c: 0.25, k: 'area', r: 110, m: 1.2, d: '1.2× quake on the target; raiders around it take 30%' } },
  { id: 'caravan', fam: 'myth', name: 'Caravan Trader', tier: 5, easy: 1, sup: 1, dmg: 260, rate: 1.0, range: 190, proj: 'coin', coin: [0.65, 2], drip: [20, 20], raid: 1, info: 'Monthly Raid reward. A desert trader on his camel: weak hits, but money keeps coming in' },   // Dec 2026: the raid reward; never sold for orbs
  { id: 'sunarch', fam: 'myth', name: 'Sun Archer', tier: 5, dmg: 760, rate: 1.35, range: 240, proj: 'sunarrow', boss: 0.25, burn: [0.15, 2], info: 'Golden longbow: fast burning sun arrows at one raider, +25% vs bosses', sp: { n: 'Sun Lance', c: 0.13, k: 'big', m: 3.5, d: 'A 3.5× piercing sun arrow into the target' } },
  // Limit Break forms (design doc "Limit Break, Red Sands and account levels"): unlocked with red orbs, earned in battle.
  // Damage per hit is the doc's number at level 1; each form levels with its base Mythic in the Armory.
  { id: 'keeper_x', lbOf: 'keeper', fam: 'myth', name: 'Ronin of a Thousand Swords', tier: 5, dmg: 2700, rate: 1.7, range: 140, melee: 1, boss: 0.1, burn: [0.3, 2], swCrit: [0.3, 3], info: 'The Sword Keeper after years of wandering, the Sun Sword raised overhead',
    sp: { n: 'Thousand Edges', c: 0.15, k: 'swordfall', cnt: 8, m: 0.5, r: 65, f: 0.3, d: '8 flying swords plunge into one spot: 0.5× each on the target (30% chance for 3× more), raiders right next to it take 30%' },
    pas: { n: "Ronin's Guard", d: 'Allies on neighbouring tiles deal +20% damage. The swords he draws add their power to every attack', k: 'aura', v: 0.2 },
    ult: { n: 'Awakened Sword Draw', d: 'Draws one of five swords he does not hold yet, each with the same chance (20% for the first). He keeps up to 3 swords at once, and their powers add up. With 3 swords, every ultimate strikes with all three: 3× each on the target, 40% around it', g: 10, k: 'swdraw', max: 3, m: 3, r: 65, f: 0.4 },
    lbAct: { n: 'Sheathe Swords', d: 'Tap: puts all his swords away, so he can draw new ones', free: 1, cd: 0, k: 'swreset' },
    gemAct: { n: 'Draw a Sword', d: 'Tap: spend 1 battle gem to draw one of the five swords at once, while he holds fewer than 3. No cooldown, as often as you like', free: 1, cd: 0, k: 'swgem', gems: 1 },
    act: { n: 'Rain of Blades', d: 'Tap: a sword falls on every raider on the road for 1.5×. 60s cooldown', free: 1, cd: 60, k: 'flare', m: 1.5 } },
  { id: 'ink3_x', lbOf: 'ink3', fam: 'myth', name: 'Ink Kraken', tier: 5, dmg: 2875, rate: 1.3, range: 200, melee: 1, splash: 70, slow: [0.4, 2], info: 'The Ink Titan reshaped as a great ink kraken',
    sp: { n: 'Ink Tide', c: 0.14, k: 'area', r: 90, m: 4, d: 'A 4× ink wave around the target' },
    pas: { n: 'Deep Ink', d: 'Team: every raider takes +30% damage and moves 25% slower. Reabsorbed Inklings (the Titan\'s and its Ink Twins) add +35% damage each for the first 5, then a little less each time, multiplied and stacking for the battle (up to about 3.5×)', k: 'allbrk', v: 0.3, x: [{ k: 'slowall', v: 0.25 }] },
    ult: { n: 'Abyssal Evolution', d: 'The first time: 6× damage to every raider in reach. The ink pool as wide as his reach stays for the battle, and 2 tentacles grow on him. Each tentacle strikes its own raider once a second for 1.2×. Every 5 raiders that fall in the pool grow another tentacle, up to 8. After that every 5 set off Abyssal Convergence: 8× to every raider in the pool', g: 8, k: 'abyss', m: 6, cnt: 2, max: 8, per: 5, tm: 1.2, gap: 1, cm: 8, cd: 8 },
    act: { n: 'Ink Twins', d: 'Tap: 2 Inklings appear on empty tiles next to it. 45s cooldown', free: 1, cd: 45, k: 'spawn', cnt: 2 } },
  { id: 'wanderer_x', lbOf: 'wanderer', fam: 'myth', name: 'Dune Emperor', tier: 5, dmg: 1700, rate: 1.5, range: 175, melee: 1, splash: 40, stack: { n: 500, per: 0.003, tf: 1, range: 175, splash: 40 }, info: 'The Sand King risen to emperor',
    sp: { n: 'Sand Blades', c: 0.14, k: 'multi', cnt: 6, m: 2, d: '6 sand cuts at 2× through the raiders closest to the gate' },
    pas: { n: 'Endless Hunt', d: 'Each marked takedown: +0.3% damage, up to +150% (500 raiders). Team: all allies deal +10% damage', k: 'all', v: 0.1 },
    ult: { n: 'Great Sandstorm', d: '2× damage to every raider on the board', g: 11, k: 'nova', m: 2 },
    act: { n: "King's Dominion", d: 'Tap: human desert warriors march in from outside and fight along the road for 12s. 2 warriors, and 1 more for every 100 raiders he defeated himself, up to 7. They hit as hard as he does. 45s cooldown', free: 1, cd: 45, k: 'dominion', t: 12, cnt: 2, per: 100, max: 7, m: 1, gap: 1, r: 46, v: 42 } },
  { id: 'jewel_x', lbOf: 'jewel', fam: 'myth', name: 'Prism Crystal Dragon', tier: 5, dmg: 5000, rate: 1.3, range: 225, proj: 'bluefire', splash: 55, burn: [0.6, 3], info: 'The Crystal Dragon past Level 10, splitting light into every colour',
    sp: { n: 'Prism Beam', c: 0.13, k: 'multi', cnt: 5, m: 3, d: '5 prism beams at 3×' },
    pas: { n: 'Unbreakable', d: 'It can never fall back a level. 25% chance to deal 3× damage', k: 'critc', c: 0.25, m: 3 },
    ult: { n: 'Prismatic Bloom', d: 'Five crystals grow along the road. Every raider that falls beside them fills the closest one by a quarter; a full crystal passes the light on to the next. Then they burst one after another: 3× damage when empty, up to 10× when full. Perfect Spectrum: with 4 of them at least three quarters full, all five burst together for 15×', g: 18, k: 'bloom', cnt: 5, gapD: 64, cr: 70, q: 0.25, r: 100, m: 3, mf: 10, sm: 15, dur: 5, wait: 2.5 },
    act: { n: 'Diamond Hide', d: 'Tap: all allies deal +30% damage for 8s. 60s cooldown', free: 1, cd: 60, k: 'rally', v: 0.3, t: 8 } },
  { id: 'chef_x', lbOf: 'chef', fam: 'myth', name: 'Feast Master', tier: 5, dmg: 1250, rate: 1.75, range: 130, melee: 1, tip: { every: 8, c: 0.5, gems: 1 }, info: 'The Grand Chef in royal dress, his pot full',
    sp: { n: 'Grand Dice', c: 0.16, k: 'flurry', cnt: 8, m: 1.5, d: '8 lightning-fast chops at 1.5×' },
    pas: { n: "Master's Tip", d: '30% chance to deal 3× damage. Every 8 raiders he defeats, 50% chance of +1 gem', k: 'critc', c: 0.3, m: 3 },
    ult: { n: 'Royal Kitchen Rush', d: 'Leaves his tile for 4s and races from raider to raider: 10 cleaver strikes a second at 2× each, up to 6 on one raider before he runs to the next. Every raider he defeats keeps him going 0.2s longer (up to 4s more). Every ally attacks 20% faster for 6s', g: 10, k: 'kitchenrush', dur: 4, gap: 0.1, per: 6, m: 2, more: 0.2, max: 4, v: 0.2, t: 6 },
    act: { n: 'Serve the Team', d: "Tap: spend 2 gems to fill every ally's ultimate gauge by 30%. Once per wave", free: 1, k: 'serve', gems: 2, v: 30 } },
  // Falconer (design doc "New Mythics"): a hunter who picks off weak raiders
  { id: 'falcon', fam: 'myth', name: 'Falconer', tier: 5, dmg: 960, rate: 1.2, range: 230, proj: 'bolt', orbs: 60, bossPct: [0.015, 0.0025], info: 'Boss hunter: his falcons tear a share of a boss\'s current health with every hit, hunt the weakest raiders, and wounded raiders take double damage from everyone',
    sp: { n: 'Falcon Dive', c: 0.15, k: 'weakest', cnt: 3, m: 2.5, d: '3 falcons dive at the weakest raiders for 2.5×' },
    pas: { n: 'Hunting Instinct', d: 'Team: raiders under 20% health take double damage from every defender. Talons: every hit on a boss also takes 1.5% of its current health, +0.25% per Armory level (3.75% at Lv 10)', k: 'execute', v: 1 },
    ult: { n: 'Sky Hunt', d: 'The whole cast of falcons strikes the 8 weakest raiders for 5× each', g: 10, k: 'skyhunt', cnt: 8, m: 5 },
    act: { n: 'Mark Prey', d: 'Tap: the raider furthest along the road takes +30% damage from every defender for 8s. 30s cooldown', free: 1, cd: 30, k: 'mark', v: 0.3, t: 8 },
    lbAct: { n: 'Expand the Flock', d: 'Spend 5 battle gems to add a falcon (+1 Falcon Dive target), up to 5 falcons. With his Limit Break unlocked, 5 falcons wake the Apex Hunter, who keeps them and can grow the flock to 10', free: 1, cd: 0, k: 'flock', gems: 5 } },
  // Storm Dragon: the third dragon (with Sun and Crystal); thunder from a storm cloud, chains and stuns
  { id: 'stormdrg', fam: 'myth', name: 'Storm Dragon', tier: 5, dmg: 620, rate: 1.3, range: 215, proj: 'zap', chain: 3, stun: [0.12, 0.6], info: 'Stunner: lightning breath jumps to 3 raiders and can stun them',
    sp: { n: 'Thunderclap', c: 0.12, k: 'area', r: 110, m: 2.5, s: 0.8, d: '2.5× thunderclap with a 0.8s stun' },
    pas: { n: 'Charged Air', d: 'The storm charges its own breath: it attacks 25% faster', k: 'selfspd', v: 0.25 },
    ult: { n: 'Thunderstorm', d: 'Calls a storm: 10 lightning strikes on raiders in reach, 4× each with a stun', g: 10, k: 'thunder', cnt: 10, m: 4 },
    act: { n: 'Storm Fusion', d: 'Limit Break only: tap to absorb a neighbouring Storm Archer so Tempest Dragon can wake', free: 1, cd: 0, k: 'fuseStorm' } },
  // Tri-Crown Dragon (team, 3 players): Sun, Crystal and Storm Dragon fused by a Triple Bond. Never bought or crafted.
  { id: 'tridragon', fam: 'myth', name: 'Tri-Crown Dragon', tier: 5, team: 1, dmg: 2640, rate: 1.3, range: 300, proj: 'sunfire', splash: 110, boss: 0.3,
    heads: 1, info: 'Three dragons in one. Sun head: sweeps the road with wide fire. Crystal head: slows whole groups and freezes them every 6th attack. Storm head: hunts the boss or toughest raider (1.4×, bosses 2×) and jumps to 5 more. Stands on the Dragon Perch in the middle and has the average Armory level of the three dragons. Team play only',
    sp: { n: 'Three Roars', c: 0.12, k: 'area', r: 130, m: 3, s: 0.6, d: '3× roar from all three heads with a 0.6s stun' },
    pas: { n: 'Crown of Three', d: 'Team: all allies deal +20% damage and attack 10% faster', k: 'all', v: 0.2, x: [{ k: 'allspd', v: 0.1 }] },
    ult: { n: 'Triple Breath', d: 'Fire, ice and lightning over the whole road: 8× damage to every raider, burn, a 50% slow for 3s and a 1s stun', g: 9, k: 'tribreath', m: 8 } },
  // 8 new Limit Break forms (kept at the end so existing unit indices stay stable)
  { id: 'blaze_x', lbOf: 'blaze', fam: 'myth', name: 'Blue Flame Sword Master', tier: 5, dmg: 2400, rate: 1.6, range: 165, melee: 1, splash: 110, burn: [0.45, 2.5],
    info: 'The Flame Sword Master tempered until his fire burns blue, sweeping the road with a blue-flame greatsword',
    sp: { n: 'Blue Flame Cleave', c: 0.18, k: 'area', r: 130, m: 3, d: '3× wide blue-fire slash around the target' },
    pas: { n: 'Blue Flame Aura', d: 'Allies on neighbouring tiles deal +30% damage', k: 'aura', v: 0.3 },
    ult: { n: 'Blue Flame Chain Reaction', d: 'Drives his blue-flame sword into the road for 6s: 3× damage around it, and raiders near it burn and walk 30% slower. While it stands, every raider he hits carries his blue flames for 5s: when it falls, they burst for 1.5× and leap to every raider around it, again and again through the crowd (bosses take half)', g: 10, k: 'bluechain', m: 3, r: 100, dur: 6, zr: 50, tm: 0.3, f: 0.7, mark: 5, pm: 1.5, pr: 70 },
    act: { n: 'Cinder Detonate', d: 'Tap: detonates every burning raider on the road for 4× damage (1.5× to others). 45s cooldown', free: 1, cd: 45, k: 'detonate', m: 4, m0: 1.5 } },
  { id: 'colossus_x', lbOf: 'colossus', fam: 'myth', name: 'Citadel Engine', tier: 5, dmg: 2800, rate: 1.3, range: 175, melee: 1, splash: 120, brk: [0.35, 3.5], stun: [0.12, 1.0],
    info: 'A walking fortress of brass and steam, crushing whole waves under piston fists',
    sp: { n: 'Siege Piston', c: 0.15, k: 'area', r: 130, m: 3.5, s: 0.5, d: '3.5× shockwave slam with a short stun' },
    pas: { n: 'Citadel Furnace', d: 'Ranged and Tech allies on neighbouring tiles deal +25% damage', k: 'aura', fams: ['shot', 'tech'], v: 0.25 },
    ult: { n: 'Piston Cascade', d: 'A shockwave rolls down the road through the raiders: 4.5× damage and a 2s stun. Every raider it hits sends out a smaller one for 0.4× to those around it (each raider feels at most 4 of them)', g: 10, k: 'cascade', m: 4.5, s: 2, len: 380, v: 280, w: 44, pr: 60, pm: 0.4, pmax: 4 },
    act: { n: 'Steam Vent', d: 'Tap: vents superheated steam across the road for 2× damage and a 2s stun (1s on bosses). 45s cooldown', free: 1, cd: 45, k: 'steamvent', m: 2, s: 2 } },
  { id: 'sundragon_x', lbOf: 'sundragon', fam: 'myth', name: 'Dwarf Star Dragon', tier: 5, dmg: 1350, rate: 1.3, range: 235, proj: 'sunfire', splash: 80, boss: 0.4, burn: [0.35, 2.5],
    info: 'The Sun Dragon crowned in coronal fire, scorching the whole road',
    sp: { n: 'Coronal Burst', c: 0.14, k: 'area', r: 120, m: 3, d: '3× solar blast across the road' },
    pas: { n: 'High Noon', d: 'Team: all allies deal +18% damage', k: 'all', v: 0.18 },
    ult: { n: 'Solar Corona', d: 'He throws the star from his chest on the road. It rolls on for 5s and sears the raiders around it for 1.4× four times a second. It leaves the road burning behind it: every raider who walks there takes 0.75× every 0.4s for 4s, with burn', g: 12, k: 'corona', dur: 5, v: 80, r: 65, m: 1.4, trail: 4, tr: 36, tm: 0.75 },
    act: { n: 'Solar Eclipse', d: 'Tap: sears every raider on the road for 2.5× damage with burn and +25% team damage for 6s. 55s cooldown', free: 1, cd: 55, k: 'eclipse', m: 2.5, v: 0.25, t: 6 } },
  { id: 'stormdrg_x', lbOf: 'stormdrg', fam: 'myth', name: 'Tempest Dragon', tier: 5, dmg: 950, rate: 1.35, range: 230, proj: 'zap', chain: 5, stun: [0.2, 0.9],
    info: 'Storm Dragon fused with the Storm Archer, ruling the sky in chained lightning',
    sp: { n: 'Tempest Clap', c: 0.13, k: 'area', r: 125, m: 2.5, s: 1.1, d: '2.5× thunderclap with a 1.1s stun' },
    pas: { n: 'Storm Rider', d: 'Riding its own storm: it attacks 30% faster', k: 'selfspd', v: 0.3 },
    ult: { n: 'Eye of the Storm', d: 'A turning storm on the road for 5s: it drags every raider near it to its centre and holds them together there, while lightning strikes the middle for 2.5× twice a second with a short stun. Bosses are too heavy to drag and are slowed instead', g: 10, k: 'eyestorm', dur: 5, r: 130, m: 2.5 },
    act: { n: 'Chain Surge', d: 'Tap: lightning leaps through up to 8 raiders for 3× damage and a 1.5s stun. 40s cooldown', free: 1, cd: 40, k: 'chainsurge', cnt: 8, m: 3, s: 1.5 } },
  { id: 'breaker_x', lbOf: 'breaker', fam: 'myth', name: 'Worldbreaker', tier: 5, dmg: 16500, rate: 0.22, range: 250, melee: 1, splash: 85, splashF: 0.3, boss: 1.5, missX: 0.5,
    info: 'A colossus of living stone whose blows split the desert floor',
    sp: { n: 'Tectonic Rift', c: 0.26, k: 'area', r: 130, m: 1.35, d: '1.35× quake on the target; raiders around it take 30%' },
    pas: { n: 'Crushing Weight', d: '+150% damage to bosses. Never misses slowed or stunned raiders, and halves miss rate against freely walking raiders' },
    ult: { n: 'World Landslide', d: 'Every raider on the road takes 3.5× damage. On a boss it also breaks 60% of a full shield', g: 25, k: 'allhit', m: 3.5, sh: 0.6 },
    act: { n: 'World Fracture', d: 'Tap when a boss is in reach: the ground splits under it and holds it in place for 10s. Each of his blows breaks off another piece, 4 at most, for 1.5× extra damage. Also shatters all shields on the road. 60s cooldown', free: 1, cd: 60, k: 'fracture', t: 10, cnt: 4, m: 1.5 } },
  { id: 'falcon_x', lbOf: 'falcon', fam: 'myth', name: 'Apex Hunter', tier: 5, dmg: 2400, rate: 1.4, range: 245, proj: 'bolt', bossPct: [0.025, 0.003],
    info: 'Master of the full falcon cast, tearing bosses apart and executing wounded raiders',
    sp: { n: 'Apex Dive', c: 0.16, k: 'weakest', cnt: 1, m: 3, d: 'His falcons dive at the weakest raiders for 3×: one raider per falcon, plus one (6 with the 5 falcons he keeps)' },
    pas: { n: 'Apex Instinct', d: 'Team: raiders under 25% health take double damage from every defender. Talons: every hit on a boss also takes 2.5% of its current health, +0.3% per Armory level', k: 'execute', v: 1, hp: 0.25 },
    ult: { n: "Predator's Execution", d: 'For 10s five falcons circle the boss and dive at it again and again for his normal damage, wherever it walks. The other falcons stay with him. Without a boss they hunt the raider with the most health', g: 7, k: 'predator', dur: 10, cnt: 5, gap: 0.6, m: 1 },
    act: { n: 'Apex Mark', d: 'Tap: the raider furthest along the road takes +45% damage from every defender for 10s. 30s cooldown', free: 1, cd: 30, k: 'mark', v: 0.45, t: 10 },
    lbAct: { n: 'Expand the Flock', d: 'Spend 5 battle gems to add a falcon (+1 Apex Dive target), up to 10 falcons', free: 1, cd: 0, k: 'flock', gems: 5 } },
  { id: 'sat_x', lbOf: 'sat', fam: 'myth', name: 'Aegis Orbital Array', tier: 5, sup: 1, penS: 0.5, dmg: 1350, rate: 1.15, range: 260, proj: 'signal', splash: 75, splashF: 0.3, boss: 0.5, brk: [0.35, 3.5], stun: [0.2, 1.0],
    info: 'An orbital relay network whose beams pierce 50% of Special resistance, empowering every Tech defender on the board',
    sp: { n: 'Aegis Uplink', c: 0.15, k: 'shower', cnt: 3, m: 2.2, r: 60, d: '3 extra orbital beams at 2.2×' },
    pas: { n: 'Aegis Network', d: 'Tech network: all Tech defenders on the board deal +35% damage', k: 'fams', fams: ['tech'], v: 0.35 },
    ult: { n: 'Aegis Strike', d: '6 beams from orbit at 5.5× splash with a 1.2s stun', g: 9, k: 'orbital', cnt: 6, m: 5.5, s: 1.2 },
    act: { n: 'Orbital Lockdown', d: "Tap when a boss is in reach: the whole battle stands still for 3s while the Array fires from space and takes 10% of the boss's full health. It ignores 80% of Special resistance, but a shield still holds it back. Costs 5 gems, 2 more every time you use it in a battle. 60s cooldown", free: 1, cd: 60, k: 'lockdown', gems: 5, more: 2, p: 0.1, penS: 0.8 } },
  { id: 'sunarch_x', lbOf: 'sunarch', fam: 'myth', name: 'Dawn Sovereign', tier: 5, dmg: 1650, rate: 1.55, range: 250, proj: 'sunarrow', boss: 0.1, burn: [0.3, 2.5],
    info: 'Master of the solar bow, loosing volleys of dawnfire across the desert',
    sp: { n: 'Dawn Volley', c: 0.14, k: 'multi', cnt: 3, m: 2.2, d: '3 sun arrows at 2.2×' },
    pas: { n: 'Solar Precision', d: '35% chance to deal 3× damage', k: 'critc', c: 0.35, m: 3 },
    ult: { n: 'Solar Ricochet', d: 'A sun arrow leaps from raider to raider 12 times for 3.2× each, and every leap looses 3 smaller arrows at the raiders around it for 2.5×. With nobody else near, it keeps striking the same raider', g: 10, k: 'ricochet', cnt: 12, m: 3.2, r: 150, sub: 3, sm: 2.5 },
    act: { n: 'Dawn Call', d: 'Tap: itself and neighbours attack 65% faster, and all other allies attack 20% faster for 8s. 40s cooldown', free: 1, cd: 40, k: 'dawncall', v: 0.65, teamV: 0.2, t: 8 } },
  /* Four Supporters (23 Dec 2026), each with a team effect nobody else has. `soon`: finished in the rules, but no player can
     get them until their pictures are in: their recipes wait in SOON_RECIPES. The owner can place them from the admin panel. */
  { id: 'captain', fam: 'myth', name: 'Sword Captain', tier: 5, sup: 1, soon: 1, dmg: 420, rate: 1.2, range: 140, melee: 1, info: 'Support for sword fighters: with him beside them, or on his command, they strike twice',
    sp: { n: 'Shield Bash', c: 0.12, k: 'big', m: 2, s: 0.6, d: '2× shield blow with a 0.6s stun' },
    pas: { n: 'Drill', d: 'Sword allies on neighbouring tiles have a 35% chance to strike twice', k: 'drill', v: 0.35 },
    ult: { n: 'Shield Wall', d: '4× damage and a 1s stun to every raider in reach', g: 10, k: 'stomp', m: 4, s: 1 },
    act: { n: 'Battle Formation', d: 'Tap: every sword ally on the board strikes twice for 8s. The second strike is a plain hit. 45s cooldown, one Formation at a time', free: 1, cd: 45, k: 'formation', t: 8 } },
  { id: 'smith', fam: 'myth', name: 'Swordsmith', tier: 5, sup: 1, soon: 1, dmg: 480, rate: 1.1, range: 140, melee: 1, burn: [0.2, 2], info: 'Support: sharpens the weapons of the whole team',
    sp: { n: 'Hot Steel', c: 0.13, k: 'big', m: 2.5, d: '2.5× blow with the glowing blade' },
    pas: { n: 'Keen Edges', d: "Team: every defender ignores 20% of the raiders' Physical resistance", k: 'penp', v: 0.2 },
    ult: { n: 'Forge Fire', d: '4.5× damage with burn to everything near the target', g: 10, k: 'inferno', m: 4.5, r: 100 },
    act: { n: 'Sharpen', d: 'Tap: his strongest neighbour deals +50% damage for 10s. 40s cooldown', free: 1, cd: 40, k: 'sharpen', v: 0.5, t: 10 } },
  { id: 'rope', fam: 'myth', name: 'Rope Archer', tier: 5, sup: 1, soon: 1, dmg: 430, rate: 1.2, range: 230, proj: 'bolt', rope: { n: 4, t: 4, f: 0.4, r: 95 }, info: 'Support for single-target fighters: raiders tied together share the pain',
    sp: { n: 'Barbed Arrow', c: 0.13, k: 'big', m: 2.5, d: 'A 2.5× arrow into the target' },
    pas: { n: 'Tied Together', d: 'His arrows tie 4 raiders together for 4s. When a defender who strikes one raider at a time hits one of them, the others take 40% of that damage', k: 'rope' },
    ult: { n: 'Rain of Hooks', d: '8 arrows at 3× on raiders in reach', g: 10, k: 'volley', cnt: 8, m: 3 },
    act: { n: 'Great Net', d: 'Tap: ties up to 10 raiders in reach together for 5s. 45s cooldown', free: 1, cd: 45, k: 'net', cnt: 10, t: 5 } },
  { id: 'beacon', fam: 'myth', name: 'Beacon Tower', tier: 5, sup: 1, soon: 1, dmg: 380, rate: 1.0, range: 220, proj: 'signal', info: 'Support for one carry: a walking lighthouse that keeps its light on an ally',
    sp: { n: 'Bright Flash', c: 0.12, k: 'area', r: 60, m: 2, s: 0.5, d: '2× flash around the target with a 0.5s stun' },
    pas: { n: 'Guiding Light', d: 'The ally in the light attacks 50% faster. One light per player; it starts on your strongest defender', k: 'lamp', v: 0.5 },
    ult: { n: 'Searchlight', d: 'A beam across the road: 5× damage to every raider in its line', g: 10, k: 'beam', m: 5 },
    act: { n: 'Move the Light', d: 'Tap, then tap the ally who should stand in the light. 5s cooldown', free: 1, cd: 5, k: 'lamp' } }
];
// the three dragons of a Triple Bond (never a Limit Break form: it is too precious to be fused away)
const TRI_DRAGONS = ['sundragon', 'jewel', 'stormdrg'];
/** Team merges: a unit the whole team makes together. Every player holds a different one of `need` (so the list is as long as the
    team) and taps Bond on it; all bonded, they fuse into `m` on the team tile, at the average Armory level of the pieces. To add
    one: define the unit in UNITS with team: 1 (no recipe, no price) and add a row here. Teams of that size then have the tile, its
    pictures and the button by themselves. `tile`: what the players call the tile. */
const TEAM_MERGES: { m: string; n: string; tile: string; need: string[] }[] = [
  { m: 'tridragon', n: 'Triple Bond', tile: 'Dragon Perch', need: TRI_DRAGONS },
];
/** the team merges a team of this size can make */
const teamMerges = (np = TEAMN) => TEAM_MERGES.filter(r => np > 1 && r.need.length === np);
/** What players can do for each other in a team battle (Merging.ts gift and send, game.ts resolveCannon). A team is balanced as
 *  if it uses these: without them a battle is clearly harder than alone (docs/ARCHITECTURE.md, Team balance). */
const TEAMWORK = {
  rfUses: 3, rfTime: 30, rfX: 3,          // reinforcements: times per 20 waves, seconds, and damage while helping (3 = triple)
  cannonBoss: 0.25,                       // Qal'a Cannon: a shot does this part of its damage to a boss
  volleyAt: 0.5, volleyX: 3,              // full volley: every player's shot at least this good, then the boss takes this many times as much
};
/** the Monthly Raid keeps its own, smaller help: every group's damage there counts for one shared boss (raid.ts) */
const RAID_TEAMWORK: typeof TEAMWORK = { ...TEAMWORK, rfUses: 2, rfTime: 20, rfX: 1, volleyX: 1 };
/** the Tri-Crown Dragon's crystal and storm heads (the sun head is his own attack): every share is of his damage per hit */
const TRI_HEADS = { ice: { r: 80, m: 0.6, slow: 0.5, slowT: 2, every: 6, frz: 1, frzBoss: 0.5 }, storm: { m: 1.4, boss: 2, jumps: 5, jm: 0.6 } };
// every recipe mixes three different families
const RECIPES: Recipe[] = [
  // easy Mythics: Common + Rare + Epic, three families, never craftable from the starter roster
  { m: 'roc', need: ['fox', 'speaker', 'musket'], easy: 1 },
  { m: 'clock', need: ['radio', 'twin', 'lion'], easy: 1 },
  { m: 'spirit', need: ['golem', 'xbow', 'tv'], easy: 1 },
  { m: 'tortoise', need: ['sword', 'camel', 'crystal'], easy: 1 },
  // grand Mythics: Rare + Epic + Legendary, three families
  { m: 'blaze', need: ['xbow', 'crystal', 'lance'] },
  { m: 'astro', need: ['speaker', 'lion', 'rifle'] },
  { m: 'colossus', need: ['lava', 'musket', 'pc'] },
  { m: 'sundragon', need: ['camel', 'master', 'dragon'] },
  { m: 'sat', need: ['twin', 'tv', 'tiger'] },
  { m: 'chef', need: ['lava', 'lion', 'lance'] },
  // special Mythics
  { m: 'ink1', need: ['stone', 'lava', 'tv'], grow: 1 },
  { m: 'keeper', need: ['speaker', 'master', 'tiger'] },
  // archers
  { m: 'storm', need: ['stone', 'camel', 'master'], easy: 1 },
  { m: 'sunarch', need: ['camel', 'crystal', 'rifle'] },
  { m: 'jewel', need: ['xbow', 'tv', 'dragon'] },
  { m: 'wanderer', need: ['twin', 'lion', 'pc'] },
  { m: 'breaker', need: ['speaker', 'musket', 'lance'] },
  { m: 'caravan', need: ['fox', 'camel', 'musket'], easy: 1 },
  { m: 'falcon', need: ['xbow', 'tv', 'tiger'] },
  { m: 'stormdrg', need: ['musket', 'lion', 'dragon'] }
];
/** the five awakened swords of the Ronin (Limit Break): he holds up to ult.max at once and their powers add up (Combat.ts roninUnit, fire; Stats cellMult, cellRate) */
const AWAKE = [
  { n: 'Sovereign Iron Sword', s: 'Iron', col: '#c3ccd4', d: '+35% damage, and 30% more against bosses', dmg: 0.35, boss: 0.3 },
  { n: 'Eternal Frost Sword', s: 'Frost', col: '#4fb4f0', d: '+20% attack speed, hits slow raiders by 30%', spd: 0.2, slow: [0.7, 1.5] },
  { n: 'Tempest Sword', s: 'Storm', col: '#b07bf0', d: 'every 4th attack is a combo: 3 more cuts of 0.6×', every: 4, cuts: 3, m: 0.6 },
  { n: 'Celestial Sun Sword', s: 'Sun', col: '#ffc53d', d: 'hits reach the raiders around the target for 60%, and burn harder', splash: 60, burn: [0.5, 3] },
  { n: 'Gilded Jade Sword', s: 'Jade', col: '#3ecf8e', d: '4 coins every 8 attacks, +15% damage', coins: 4, cEvery: 8, dmg: 0.15 }
] as { n: string; s: string; col: string; d: string; dmg?: number; boss?: number; spd?: number; slow?: number[]; every?: number; cuts?: number; m?: number; splash?: number; burn?: number[]; coins?: number; cEvery?: number }[];
/** which awakened swords a Ronin holds: the bits of Cell.sws */
const heldSwords = (sws?: number) => AWAKE.map((_, k) => k).filter(k => (sws || 0) >> k & 1);
/** Dune Emperor: how many warriors he calls after defeating `kills` raiders himself (as Sand Wanderer, Sand King and Emperor together) */
const armySize = (A: { cnt?: number; per?: number; max?: number }, kills = 0) => Math.min(A.max!, A.cnt! + Math.floor(kills / A.per!));
const SWORDS = [
  { n: 'Iron Sword', col: '#a7b0b8', p: 0.5, d: '+20% damage', dmg: 0.2 },
  { n: 'Frost Sword', col: '#2b8fd6', p: 0.3, d: '+30% damage, hits slow raiders by half', dmg: 0.3, slow: [0.5, 1.5] },
  { n: 'Storm Sword', col: '#a259e6', p: 0.15, d: '+40% damage, 30% chance to deal 3× (Soaring Swords too)', dmg: 0.4, crit: [0.3, 3] },
  { n: 'Sun Sword', col: '#f2b705', p: 0.05, d: '+150% damage, wide burning splash', dmg: 1.5, splash: 70, burn: [0.3, 2] }
];
// passives (pas) and gauge ultimates (ult: g = gauge gained per attack, fires at 100)
/** abilities per unit id: special (sp), passive (pas), ultimate (ult), tap skill (act) */
const ABIL: Record<string, Partial<Unit>> = {
  sword: { pas: { n: 'Pickpocket', d: 'Every 10 hits he pickpockets 3 coins. Armory Lv 3: every 9 hits, 4 coins. Lv 6: every 8 hits, 5. Lv 9: every 6 hits, 6', k: 'coinhit', every: [10, 9, 8, 6], v: [3, 4, 5, 6] } },
  stone: { pas: { n: 'Chip Shot', d: "Every 8 hits a pebble cracks the raider's armour: it takes 10% more damage from every defender for 3s. Armory Lv 3: every 6 hits. Lv 6: every 5 hits, 14%. Lv 9: every 4 hits, 16%", k: 'crackhit', every: [8, 6, 5, 4], v: [0.1, 0.1, 0.14, 0.16], t: 3 } },
  fox: { pas: { n: 'Treasure Nose', d: 'Bites can dig up coins' } },
  radio: { pas: { n: 'Static', d: '20% of hits stun a raider for 0.7s' } },
  golem: { pas: { n: 'Heavy Fists', d: 'Every punch makes a raider 40% slower' } },
  twin: { pas: { n: 'Shadow Step', d: 'Every 4th hit is a 3× critical strike', k: 'crit', every: 4, m: 3 } },
  xbow: { pas: { n: 'Heavy Bolts', d: '+50% damage to bosses' } },
  camel: { pas: { n: 'Sticky Spit', d: 'Every raider it splashes is 50% slower' } },
  speaker: { pas: { n: 'Feedback', d: 'Every raider in the blast can be stunned' } },
  lava: { pas: { n: 'Molten Fists', d: 'Armor break: raiders take +20% damage' } },
  master: { pas: { n: 'Valor', d: '20% chance to deal 2× damage', k: 'critc', c: 0.2, m: 2 }, ult: { n: 'Knight\'s Charge', d: 'Charges through up to 8 raiders with his sword for 4× each', g: 9, k: 'cuts', cnt: 8, m: 4 } },
  musket: { pas: { n: 'Sharpshooter', d: '20% chance to deal 2× damage', k: 'critc', c: 0.2, m: 2 }, ult: { n: 'Volley Fire', d: 'Fires 8 rapid shots at 4× each', g: 9, k: 'volley', cnt: 8, m: 4 } },
  lion: { pas: { n: 'Pride', d: 'Every swipe makes a raider 40% slower' }, ult: { n: "King's Roar", d: 'All raiders in range 60% slower for 4s, and every ally +25% damage for 6s', g: 8, k: 'roar', s: 4, buff: 0.25, dur: 6 } },
  tv: { pas: { n: 'Snowy Picture', d: 'Every raider in the static splash can be stunned' }, ult: { n: 'Blue Screen', d: 'Crashes every raider in reach: 4× damage and a 2s freeze', g: 7, k: 'bluescreen', m: 4, s: 2 } },
  crystal: { pas: { n: 'Crystal Ward', d: 'Allies on neighbouring tiles attack 10% faster', k: 'auraspd', v: 0.1 }, ult: { n: 'Crystal Spikes', d: 'Crystals burst from the road: 5× damage and a 1.5s stun to all raiders in reach', g: 9, k: 'spikes', m: 5, s: 1.5 } },
  lance: { pas: { n: 'Bushido', d: 'Every hit also deals 3% of current health (1% on bosses)' }, ult: { n: 'Thousand Cuts', d: 'A giant katana sweep: 8× damage plus 12% of current health to everything nearby', g: 10, k: 'crescent', m: 8, p: 0.12, r: 150 } },
  rifle: { pas: { n: 'Armor Piercing', d: 'Its hits ignore 40% of Physical resistance, and raiders hit take +20% damage' }, ult: { n: 'Deadeye', d: 'One perfect shot at the toughest raider for 18× damage', g: 9, k: 'deadeye', m: 18 } },
  tiger: { pas: { n: 'Savage', d: '25% chance to deal 2.5× damage', k: 'critc', c: 0.25, m: 2.5 }, ult: { n: 'Pounce Frenzy', d: 'Leaps between up to 6 raiders for 5× each', g: 9, k: 'pounce', cnt: 6, m: 5 } },
  pc: { pas: { n: 'Overclock', d: 'Allies on neighbouring tiles attack 10% faster', k: 'auraspd', v: 0.1 }, ult: { n: 'Virus Swarm', d: 'A virus jumps through up to 10 raiders: 5× damage and a 1s stun each', g: 8, k: 'virus', cnt: 10, m: 5, s: 1 } },
  dragon: { pas: { n: 'Dragon Scales', d: 'Fire breath burns raiders (a burning shield melts away), and hits can sometimes stun', k: 'burn', v: 0.4, t: 2 }, ult: { n: 'Dragon Fire', d: 'Breathes a sweeping stream of fire for 2s', g: 8, k: 'flame', dur: 2, m: 1.6 } },
  roc: { pas: { n: 'Tailwind', d: 'Team: every raider moves 12% slower and every ally attacks 6% faster', k: 'slowall', v: 0.12, x: [{ k: 'allspd', v: 0.06 }] }, act: { n: 'Dive', d: 'Tap: the Roc dives and blows every raider 70 steps back down the road, slowed 50% for 3s (bosses only slowed). 45s cooldown', free: 1, cd: 45, k: 'dive', push: 70, f: 0.5, t: 3 }, ult: { n: 'Tempest', d: 'A tornado sweeps the road for 3s, hitting raiders and slowing them 60%', g: 10, k: 'tornado', dur: 3, m: 1.4 } },
  clock: { pas: { n: 'Clockwork', d: 'Team: +1 coin for every raider defeated, and every ally fills its ultimate gauge 15% faster', k: 'coin', x: [{ k: 'allgauge', v: 0.15 }] }, ult: { n: 'Time Stop', d: 'Freezes every raider on the board for 3s (bosses 1.5s) and rains 25 coins', g: 12, k: 'timestop', s: 3 } },
  spirit: { pas: { n: 'Soaking Rain', d: 'Raiders it hits are soaked for 3s and lose 25% of their resistances. Rain on its neighbours: allies on the 4 tiles touching it (left, right, above, below) attack 10% faster, marked with a blue drop', k: 'auraspd', v: 0.1 }, ult: { n: 'Mirage Flood', d: 'A great wave pushes every raider in reach back down the road, 3× damage and slow', g: 12, k: 'flood', m: 3, push: 45 } },
  tortoise: { pas: { n: 'Shell Wall', d: 'Team: every raider takes +15% damage from all defenders', k: 'allbrk', v: 0.15 }, ult: { n: 'Fortress Barrage', d: 'The fort on its back fires 6 cannonballs at 4× splash', g: 10, k: 'salvo', cnt: 6, m: 4 } },
  blaze: { pas: { n: 'Blazing Presence', d: 'Allies on neighbouring tiles deal +20% damage', k: 'aura', v: 0.2 }, ult: { n: 'Inferno Slash', d: 'A huge wave of flame: 7× damage with burn to everything near the target', g: 10, k: 'inferno', m: 7, r: 140 }, act: { n: 'Temper the Blade', d: 'Limit Break only: spend 1 gem and sacrifice a neighbouring Blade defender (Bandit 15%, Twin Blade 35%, Desert Knight 65%, Samurai 100%). On fail, gains +10% damage permanently; on success, the Blue Flame Sword Master can wake', free: 1, cd: 0, k: 'temper', gems: 1 } },
  astro: { pas: { n: 'Starlight', d: 'Team: all allies attack 12% faster, get +5% chance to deal double damage and ignore 15% of Special resistance', k: 'allspd', v: 0.12, x: [{ k: 'crit', v: 0.05 }, { k: 'pen', v: 0.15 }] }, ult: { n: 'Constellation', d: 'Draws a star map and drops 5 falling stars at 2.5×', g: 10, k: 'stars', cnt: 5, m: 2.5 } },
  colossus: { pas: { n: 'Steam Engine', d: 'Ranged and Tech allies on neighbouring tiles deal +15% damage', k: 'aura', fams: ['shot', 'tech'], v: 0.15 }, ult: { n: 'Titan Stomp', d: 'Stomps the ground: 8× damage and a 2s stun to everything in reach', g: 10, k: 'stomp', m: 8, s: 2 }, act: { n: 'Fuel the Furnace', d: 'Limit Break only: sacrifice a neighbouring Tech or Creature defender for Steam Pressure (Common +1, Rare +2, Epic +3, Legendary +5). At 10 pressure, Citadel Engine can wake', free: 1, cd: 0, k: 'furnace' } },
  sundragon: { pas: { n: 'Midday Heat', d: 'Team: all allies deal +10% damage', k: 'all', v: 0.1 }, ult: { n: 'Solar Nova', d: 'Rises and explodes like the sun: 6× damage to every raider on the board, with burn', g: 12, k: 'nova', m: 6 }, act: { n: "Dragon's Hearth", d: 'Limit Break only: absorb a neighbouring Fire Dragon. At 2 Fire Dragons, Dwarf Star Dragon can wake', free: 1, cd: 0, k: 'hearth' } },
  sat: { pas: { n: 'Target Lock', d: 'Signal boost: Tech defenders on the 4 tiles touching it deal +25% damage, marked with a signal icon', k: 'ntech', v: 0.25 }, ult: { n: 'Orbital Strike', d: '5 beams from orbit at 6× splash with a 1s stun', g: 9, k: 'orbital', cnt: 5, m: 6, s: 1 }, act: { n: 'Overload Uplink', d: 'Limit Break only: requires all 4 orthogonal neighbours occupied by Tech defenders. Absorbs all 4 so Aegis Orbital Array can wake', free: 1, cd: 0, k: 'uplink' } },
  ink1: { pas: { n: 'Living Ink', d: 'Splash slows raiders. Forge another and tap Merge to grow' } },
  ink2: { pas: { n: 'Ink Frenzy', d: 'Every attack makes it 4% faster, up to +40%; it calms down after 2s without a target. Splash slows raiders. Forge one more Ink Drop and tap Merge to grow it into the Ink Titan' }, frenzy: { per: 0.04, max: 10, idle: 2 }, ult: { n: 'Ink Geyser', d: 'Ink bursts up under the raiders: 4× damage around the target, and they walk 50% slower for 3s', g: 10, k: 'inkgeyser', m: 4, r: 90 } },
  ink3: { pas: { n: 'Ink Armor', d: 'Armor break: raiders hit take +25% damage. Ink Slam: every 10th hit slams the ground for 1.5× in a wide circle and a 0.5s stun' }, slam: { every: 10, m: 1.5, r: 80, s: 0.5 }, act: { n: 'Spawn Inkling', d: 'When its gauge is full, tap the Titan: an Inkling appears on an empty tile next to it with 30% of the Titan\'s attack. Tap the Inkling later to Reabsorb it: the Titan gains +35% damage per Inkling for the rest of the battle (stacks; after the 5th each one adds a little less), and the Ink Kraken keeps it', g: 6, cd: 300, k: 'spawn' } },
  caravan: { pas: { n: 'Dividends Profits', d: 'At the end of every wave you receive 5% of all the coins you hold. Also drops 20 coins every 20 seconds, and 65% of its hits give 2 coins', k: 'dividend', v: 0.05 } },   // no ultimate (owner's design)
  inkling: { pas: { n: 'Little Ink', d: 'A loyal mini Titan that stays for the whole battle, or until it is reabsorbed' }, act: { n: 'Reabsorb', d: 'Tap: the Inkling flows back into the Ink Titan, granting it +35% damage for the rest of the battle (stacks: 2 Inklings +70%, 5 +175%, then a little less each time), also after its Limit Break', free: 1, cd: 0, k: 'reabsorb', v: INK_ABSORB } },
  keeper: { pas: { n: 'Sword of Fate', d: 'The sword in his hand gives its power' }, act: { n: 'Draw Sword', d: 'When the gauge is full, tap to draw a random sword: Iron 50%, Frost 30%, Storm 15%, Sun 5%. 1 min cooldown', g: 8, cd: 60, k: 'draw' }, quick: { n: 'Quickstep', d: 'Every 30s: +60% attack speed for 8s', every: 30, dur: 8, v: 0.6 } },
  chef: { pas: { n: 'Sharp Knives', d: '15% chance to deal 3× damage. Chef\'s Tip: every 10 raiders he defeats, 40% chance of +1 gem', k: 'critc', c: 0.15, m: 3 }, tip: { every: 10, c: 0.4, gems: 1 }, act: { n: 'Into the Pot', d: 'Limit Break only: tap to put a Beast family defender from a neighbouring tile into his pot. Once Fennec Fox, War Camel, Desert Lion and White Tiger are all in, the Feast Master can wake', free: 1, cd: 0, k: 'pot' }, ult: { n: 'Fruit Salad', d: 'Chops through up to 10 raiders at 6× each', g: 9, k: 'chop', cnt: 10, m: 6 } },
  storm: { act: { n: 'Lightning Strike', d: 'Tap: a bolt hits the toughest raider for 15× and stuns it 1.5s. 35s cooldown', free: 1, cd: 35, k: 'strike', m: 15, s: 1.5 }, pas: { n: 'Thunder Drum', d: 'Team: Blade and Beast allies deal +15% damage', k: 'fams', fams: ['blade', 'beast'], v: 0.15 }, ult: { n: 'Thunderstorm', d: 'Lightning leaps through up to 8 raiders: 5× damage and a 1s stun each', g: 10, k: 'bolts', cnt: 8, m: 5, s: 1 } },
  sunarch: { pas: { n: 'Golden Aim', d: '20% chance to deal 2.5× damage', k: 'critc', c: 0.2, m: 2.5 }, ult: { n: 'Rain of Light', d: '6 sun arrows fall along the road at 3× each, with splash', g: 10, k: 'stars', cnt: 6, m: 3 }, act: { n: 'Sunrise Call', d: 'Tap: it and allies on the 4 tiles touching it attack 50% faster for 8s. 40s cooldown', free: 1, cd: 40, k: 'haste', v: 0.5, t: 8 }, lbAct: { n: 'Draw the Golden Arrow', d: 'Limit Break only: spend 120 coins for a 30% chance to gain a Solar Arrow (+5% crit each; on miss fires a piercing sun volley). At 3 Solar Arrows, Dawn Sovereign can wake', free: 1, cd: 0, k: 'drawArrow', coins: 120 } },
  jewel: { pas: { n: 'Crystal Heart', d: 'Grows with every level (Lv 9 ×2.45, Lv 10 ×4 damage, more range and splash). Lv 6: Crystal Spikes, every 6th attack spikes burst from the road around the target, 2× and a 0.5s freeze (bosses half). Lv 9: Crystal Barrage, every 5s 5 crystal shards hit 5 raiders for 1.5× each. Lv 10: blue flames that burn' }, ult: { n: 'Crystal Breath', d: 'Crystal breath cuts through up to 8 raiders at 5× each', g: 10, k: 'chop', cnt: 8, m: 5 }, act: { n: 'Level up', d: 'Tap to spend 1 battle gem on a level-up try. Success chance falls from 95% (Lv 1→2) to 30% (Lv 9→10). If a try fails, the dragon drops back to Lv 1', k: 'levelup' } },
  wanderer: { pas: { n: 'Hunter\'s Path', d: 'Damaging a raider marks it for 3s; each marked takedown gives +0.5% damage. At 100 the Crown Trial starts: land 20 hits on bosses (keep him close to the boss) and he transforms into the Sand King: 3.5× damage, wider sweeps, and all allies deal +5% damage' }, ult: { n: 'Sand Vortex', d: 'Cuts through up to 6 raiders at 4× each', g: 8, k: 'chop', cnt: 6, m: 4 } },
  breaker: { pas: { n: 'Crushing Weight', d: '+100% damage to bosses. Shockwave: each blow travels along the ground, so he reaches much further than other close fighters' }, ult: { n: 'Landslide', d: 'Every raider on the road takes 3×', g: 30, k: 'allhit', m: 3 }, act: { n: 'Earthquake', d: 'Tap: stuns every raider for 2s (bosses 1s). 60s cooldown', free: 1, cd: 60, k: 'freeze', s: 2 }, lbAct: { n: 'Forge Hammer', d: 'Limit Break only: absorb a neighbouring Pebble Golem, Lava Walker or Crystal Golem. Once all 3 are absorbed, Worldbreaker can wake', free: 1, cd: 0, k: 'hammer' } }
};
UNITS.forEach(u => Object.assign(u, ABIL[u.id] || {}));
/** Limit Break: base Mythic id -> its form, and what must be true in battle (see Upgrades: g.lbReady) */
const LB_UNIT: Record<string, string> = {
  keeper: 'keeper_x', ink3: 'ink3_x', wanderer: 'wanderer_x', jewel: 'jewel_x', chef: 'chef_x',
  blaze: 'blaze_x', colossus: 'colossus_x', sundragon: 'sundragon_x', stormdrg: 'stormdrg_x',
  breaker: 'breaker_x', falcon: 'falcon_x', sat: 'sat_x', sunarch: 'sunarch_x'
};
const LB_BEASTS = ['fox', 'camel', 'lion', 'tiger'];
const LB_HAMMER = ['golem', 'lava', 'crystal'];   // what Forge Hammer must absorb before Worldbreaker wakes, one of each (a counted list)
// a form levels with its base Mythic (the Ink line levels as Ink Drop)
UNITS.forEach(u => { if (u.lbOf) { const b = UNITS.find(x => x.id === u.lbOf); u.lvId = (b && b.lvId) || u.lbOf; } });
/* ==EXTENSIONS== New play styles plug in here instead of editing the big switch statements:
   EXT.ults[kind](x)  an ultimate:   x = { g, u, c, U, dmg, cx, cy, tx, ty, best, near, hit, area, live, pathPos, rnd }
   EXT.acts[kind](x)  a tap skill:   x = { g, u, c, A, i, dmg, cx, cy, near, hit, live, pathPos, rnd }   (cooldown is handled for you when A.cd is set)
   Use defineUnit({...}) to add a character with everything in one object (see the template at the end of this file). */
/** Recipes of finished Mythics that still wait for their pictures (`soon`). To release one: move its line to RECIPES, drop `soon`,
    and give it a price and a gate in progression.ts. */
const SOON_RECIPES: Recipe[] = [
  { m: 'captain', need: ['stone', 'speaker', 'lance'] }, { m: 'smith', need: ['golem', 'twin', 'rifle'] },
  { m: 'rope', need: ['radio', 'xbow', 'lion'] }, { m: 'beacon', need: ['sword', 'xbow', 'pc'] },
];
/** Weapon tags. Families only cover Common to Legendary (every Mythic is of the family 'myth'), so a Supporter for sword
    fighters needs a tag that reaches both. A Limit Break has the tag of its Mythic. The Grand Chef's cleaver is no sword on purpose. */
const WEAPON: Record<string, 'sword' | 'archer' | 'tech'> = {
  sword: 'sword', twin: 'sword', master: 'sword', lance: 'sword', keeper: 'sword', blaze: 'sword', wanderer: 'sword', smith: 'sword', captain: 'sword',
  stone: 'archer', xbow: 'archer', musket: 'archer', rifle: 'archer', storm: 'archer', sunarch: 'archer', falcon: 'archer', rope: 'archer',
  radio: 'tech', speaker: 'tech', tv: 'tech', pc: 'tech', sat: 'tech', clock: 'tech', colossus: 'tech', beacon: 'tech',
};
const weaponOf = (u: { id: string; lbOf?: string }) => WEAPON[u.lbOf || u.id] || '';
/** Custom ultimates and tap skills, by kind name (see defineUnit). */
const EXT: { ults: Record<string, (x: ExtContext) => void>; acts: Record<string, (x: ExtContext) => void> } = { ults: {}, acts: {} };
// the Sand Wanderer's transformed form: same unit, longer reach and wider sweeps
UNITS.forEach(u => { if (u.stack) u.tfU = { ...u, range: u.stack.range, splash: u.stack.splash, name: 'Sand King' } as Unit; });
const empCost = (c: Cell, A: UnitAct) => A.gem + Math.floor((c.pw || 0) / 2);
// Crystal Dragon: stats change at Lv 3, 6, 9 and 10 (pw is level - 1)
UNITS.forEach(u => { if (u.gl) u.glU = u.gl.stages.map(st => ({ ...u, ...st })); });
const glStage = (pw: number | undefined) => { const lv = (pw || 0) + 1; return lv >= 10 ? 4 : lv >= 9 ? 3 : lv >= 6 ? 2 : lv >= 3 ? 1 : 0; };
// Common unit passives: Armory level (pass level - 1): stage 0-3 at the same lv 3/6/9 milestones
const PSTAGE = (pw: number | undefined) => { const lv = (pw || 0) + 1; return lv >= 9 ? 3 : lv >= 6 ? 2 : lv >= 3 ? 1 : 0; };
const glChance = (c: Cell) => UNITS[c.u].gl!.rate[Math.min(8, c.pw || 0)];
// tighter reach so placement matters: ranged units -18%, melee -10%
UNITS.forEach(u => { u.range = Math.round(u.range * (u.melee ? 0.9 : 0.82)); });
// damage types: p = Physical (blades, arrows, bullets, claws, fists), s = Special (sound, static, fire, water, light), b = both
const DMGTYPE: Record<string, string> = { sword: 'p', stone: 'p', fox: 'p', golem: 'p', twin: 'p', xbow: 'p', master: 'p', musket: 'p', lion: 'p', lance: 'p', rifle: 'p', tiger: 'p', chef: 'p', colossus: 'p', tortoise: 'p',
  radio: 's', speaker: 's', tv: 's', pc: 's', camel: 's', dragon: 's', roc: 's', clock: 's', spirit: 's', astro: 's', sundragon: 's', sat: 's', ink1: 's', ink2: 's', ink3: 's', inkling: 's', ink3_x: 's', keeper_x: 'b', wanderer_x: 'p', jewel_x: 'b', chef_x: 'p', falcon: 'p', stormdrg: 's', tridragon: 'b',
  blaze_x: 'b', colossus_x: 'p', sundragon_x: 's', stormdrg_x: 's', breaker_x: 'p', falcon_x: 'p', sat_x: 's', sunarch_x: 'b',
  lava: 'b', crystal: 'b', blaze: 'b', keeper: 'b', storm: 's', caravan: 's', sunarch: 'b', jewel: 'b', wanderer: 'p', breaker: 'p', captain: 'p', smith: 'p', rope: 'p', beacon: 's' };
UNITS.forEach(u => { u.dt = DMGTYPE[u.id] || 'p'; });
/** Mythic roles: what each Mythic is for. A Limit Break keeps its Mythic's role and follows LB_RULE (CLAUDE.md). */
export const ROLES: Record<string, { n: string; d: string }> = {
  boss: { n: 'Boss Breaker', d: 'slow, huge hits, bonus against bosses, weak against swarms: 40% of its blows miss a raider that walks freely, so slow or stun them first' },
  rapid: { n: 'Rapid Striker', d: 'many fast hits and crits, mostly one target' },
  area: { n: 'Area Crusher', d: 'splash and burn, clears crowds' },
  grow: { n: 'Grower', d: 'starts weak and grows during the battle, through risk or time' },
  ctrl: { n: 'Controller', d: 'stuns, freezes, slows and pushes raiders back' },
  sup: { n: 'Supporter', d: 'boosts the team, weakens raiders or earns coins' },
};
export const ROLE: Record<string, string> = {
  breaker: 'boss', breaker_x: 'boss', falcon: 'boss', falcon_x: 'boss', sat: 'boss', sat_x: 'boss',
  chef: 'rapid', chef_x: 'rapid', sunarch: 'rapid', sunarch_x: 'rapid', keeper: 'rapid', keeper_x: 'rapid',
  blaze: 'area', blaze_x: 'area', colossus: 'area', colossus_x: 'area', sundragon: 'area', sundragon_x: 'area', tridragon: 'area',
  jewel: 'grow', jewel_x: 'grow', wanderer: 'grow', wanderer_x: 'grow', ink1: 'grow', ink2: 'grow', ink3: 'grow', ink3_x: 'grow', inkling: 'grow',
  clock: 'sup', storm: 'ctrl', stormdrg: 'ctrl', stormdrg_x: 'ctrl', roc: 'ctrl', spirit: 'ctrl',
  astro: 'sup', tortoise: 'sup', caravan: 'sup', captain: 'sup', smith: 'sup', rope: 'sup', beacon: 'sup',
};
const DT_NAME = { p: 'Physical', s: 'Special', b: 'Physical + Special' };
// crowd control roles: stunners stop raiders, slowers make them walk slower. Control units deal less damage.
const CC: Record<string, string> = { stormdrg: 'stun', stormdrg_x: 'stun', tridragon: 'stun', radio: 'stun', speaker: 'stun', tv: 'stun', pc: 'stun', clock: 'stun', sat: 'stun', sat_x: 'stun', storm: 'stun',
  golem: 'slow', camel: 'slow', lion: 'slow', roc: 'slow', spirit: 'slow', ink1: 'slow', ink2: 'slow' };
UNITS.forEach(u => { u.cc = CC[u.id] || ''; });
// stone raiders (kind 4): resist Physical and Special, but walk slowly. Every 5th wave from wave 4 is a stone wave.
const STONE = { p: [0.12, 0.15, 0.18, 0.2, 0.22, 0.25, 0.25, 0.28], wave: 0.7, spd: 0.6, kind: 4 };
const isStoneWave = (w: number) => w >= 4 && w % 5 === 4;
// splitter raiders: from wave 11 some raiders carry a crack. When beaten they break into two small, quicker halves.
// Shielded raiders: a bubble that blocks 100% of one damage type (penetration does nothing against it) until it has
// taken `hits` hits of any kind; then it breaks and normal resistances apply. Units with both types get half through.
const SHIELD = { from: 15, minMap: 1, p: 0.16, hits: (w: number) => 6 + Math.floor(w / 5) };
/** a burning raider's shield melts: it loses one hit for every `melt` seconds of burn (every fire unit) */
export const BURN = { melt: 0.5 };
const SPLIT = { from: 11, p: [0.06, 0.07, 0.08, 0.09, 0.1, 0.12, 0.12, 0.14], hp: 0.4, spd: 1.2 };
// raiders: fruits shrug off Special hits, vegetables shrug off Physical hits. [level][kind][variant]
const FOE_CLASS = [
  [['v', 'f'], ['v', 'v'], ['v', 'v'], ['f', 'f']],
  [['f', 'f'], ['f', 'f'], ['f', 'f'], ['f', 'f']],
  [['v', 'v'], ['v', 'v'], ['v', 'v'], ['v', 'v']],
  [['v', 'v'], ['v', 'v'], ['v', 'v'], ['v', 'v']],
  [['f', 'f'], ['v', 'v'], ['f', 'f'], ['v', 'v']],
  [['v', 'f'], ['f', 'v'], ['v', 'f'], ['f', 'v']],
  [['f', 'v'], ['v', 'f'], ['f', 'v'], ['v', 'f']],
  [['v', 'f'], ['f', 'v'], ['v', 'f'], ['f', 'v']]
];
const DEF: Record<string, { p: number; s: number }> = { f: { p: 0.1, s: 0.45 }, v: { p: 0.45, s: 0.1 }, r: { p: 0.35, s: 0.35 } };
// share of damage that gets through, by attack type and raider class (bosses resist 10% more on their strong side)
// pen = armor penetration: the share of the raider's resistance that is ignored
/** share of damage that gets through: dt = damage type ('p' physical, 's' special, 'b' both), cls = raider class */
// penP / penS: Physical and Special penetration, each the share of that resistance that is ignored
function dmgThrough(dt: string, cls: string | undefined, boss: boolean, penP: number, penS = penP) {
  const d = DEF[cls || 'f'] || DEF.f, bp = boss && cls !== 'f' ? (cls === 'r' ? 0.05 : 0.1) : 0, bs = boss && cls !== 'v' ? (cls === 'r' ? 0.05 : 0.1) : 0;
  const kp = 1 - Math.min(0.9, penP || 0), ks = 1 - Math.min(0.9, penS || 0);
  const p = 1 - (d.p + bp) * kp, s = 1 - (d.s + bs) * ks;
  return dt === 'p' ? p : dt === 's' ? s : (p + s) / 2;
}
const UIDX = (id: string) => { if (!UIDX_MAP || UIDX_MAP.size !== UNITS.length) UIDX_MAP = new Map(UNITS.map((u, k) => [u.id, k])); const k = UIDX_MAP.get(id); return k === undefined ? -1 : k; };
const MAX_MYTHIC = Infinity;   // 18 Dec, owner: no limit on Mythics (each still on its own tile; the field's unit limit still counts)
// Armory unit level multiplier: compounding per level so every upgrade matters, with steeper gains for weaker tiers
// so Commons, Rares and Epics stay viable in early/mid waves of later maps while Mythics remain clearly on top.
const LV_STEP = [0.30, 0.28, 0.25, 0.22, 0.20, 0.19];
const unitLvMult = (u: Pick<Unit, 'tier'>, lv: number) => Math.pow(1 + (LV_STEP[u.tier] ?? CFG.lvPct), Math.max(0, lv - 1));
const NEXT_TIER = (t: number) => t === 0 ? 2 : t + 1;
// Fresh accounts start with a limited cross-rarity roster; the Oasis clear unlocks the rest.
const STARTER = ['sword', 'stone', 'fox', 'radio', 'golem', 'twin', 'xbow', 'lava', 'master', 'crystal', 'lance'];
const PRICE: Record<string, number> = {};
// 18 Dec: the later maps +25% raider health (Iron Citadel 10 -> 12.5, Ember Wadi 22 -> 27.5, Black Dunes 36 -> 45, Last Qal'a 55 -> 69)
const LEVELS: Level[] = [
  { name: 'Oasis Gate', waves: 50, hp: 12.7, bossX: 1.15, cap: 100, spd: 1.0, units: 25, hint: 'Mixed raiders: bring both Physical and Special' },
  { name: 'Dune Road', waves: 60, hp: 24, cap: 100, spd: 1.05, units: 24, hint: 'Mostly fruits: Physical damage works best' },
  { name: 'Rock Canyon', waves: 70, hp: 22, cap: 95, spd: 1.1, units: 23, hint: 'Mostly vegetables: Special damage works best' },
  { name: 'Storm Plains', waves: 80, hp: 18, cap: 90, spd: 1.15, units: 22, hint: 'Mostly vegetables, fast raiders: bring Special damage and slowers' },
  { name: 'Iron Citadel', waves: 100, hp: 12.5, cap: 90, spd: 1.2, units: 20, hint: 'Mixed raiders: bring both Physical and Special' },
  // doom maps: nearly impossible for now. Their bosses mark a tile red; whatever still stands there after 3s is destroyed
  { name: 'Ember Wadi', waves: 100, hp: 27.5, cap: 85, spd: 1.25, ft: 2, doom: 7, units: 21, hint: 'Mixed raiders and doom tiles: keep empty tiles to move to' },
  { name: 'Black Dunes', waves: 120, hp: 45, cap: 85, spd: 1.3, ft: 3, doom: 6, units: 20, hint: 'Mixed raiders and doom tiles: keep empty tiles to move to' },
  { name: "The Last Qal'a", waves: 150, hp: 69, cap: 80, spd: 1.35, ft: 4, doom: 5, units: 20, hint: 'Mixed raiders and doom tiles: keep empty tiles to move to' }
];
LEVELS.forEach((L, i) => { if (L.ft == null) L.ft = i; });   // units: how many defenders one player may have on the field (every unit counts as 1, Mythics too)
const CFG = {
  startCoins: 100, startGems: 2, recruitBase: 20, recruitStep: 1,
  baseHp: 33 * 0.72, growth: 1.10, growth2: 1.10, perWave: 18, spawnGap: 0.5, waveTime: 20,
  bossMult: 12, bossTime: 60, finalTime: 80, killCoins: 2, waveCoins: 6,
  upPct: 0.2, lvPct: 0.25, melee: 0.2, boostDur: 15, boostCd: 45, breakTime: 240, breakEvery: 20,
  // rarity picks after waves 20/40/60: [tier, chance]; a chance of 1 means the player chooses the unit
  picks: <Record<number, number[][]>>{ 20: [[2, 0.8], [3, 0.6], [4, 0.3]], 40: [[3, 0.8], [4, 0.5]], 60: [[4, 1]] },
  // recruit luck levels (bought with coins in battle): chance of Common, (unused), Rare, Epic, Legendary
  luckOdds: [[0.86, 0, 0.12, 0.018, 0.002], [0.81, 0, 0.16, 0.026, 0.004], [0.76, 0, 0.2, 0.034, 0.006], [0.71, 0, 0.236, 0.045, 0.009], [0.645, 0, 0.278, 0.065, 0.012], [0.58, 0, 0.32, 0.085, 0.015], [0.55, 0, 0.337, 0.095, 0.018], [0.52, 0, 0.354, 0.105, 0.021], [0.495, 0, 0.364, 0.117, 0.024], [0.465, 0, 0.38, 0.128, 0.027], [0.44, 0, 0.39, 0.14, 0.03]],
  luckCost: [60, 100, 150, 210, 280, 360, 450, 550, 660, 800],   // 10 levels: smaller steps, higher costs
  upMax: 10, upMaxGem: 30,   // coin training stops at level 10 in a battle; gem training (Legendary and up) at level 30 (2, 3, ... gems, at most 30)
  roulette: [{ t: 2, cost: 1, p: 0.6 }, { t: 3, cost: 1, p: 0.2 }, { t: 4, cost: 2, p: 0.1 }]
};
// meta perks (fort tree): key -> per level effect
const PERKS: Record<string, number> = {
  coins: 15, bounty: 1, odds: 0.02, gems: 1, luck: 0.03, myth: 0.1, train: 0.03, boost: 2, boss: 5,
  rich: 0.005, stand: 0.06, melee: 0.04, ranged: 0.04, stunx: 0.1, spdmg: 0.08, gauge: 0.06, crit: 0.02, slow: 0.03, bossdmg: 0.06
};

function pathPos(d: number) { return TEAMN === 1 ? ringPos(d) : SQUARE ? squarePos(d) : snakePos(d); }
/** the spot on the road (as a distance along it) closest to a point of the board */
function roadNear(x: number, y: number) {
  let best = 0, bd = 1e18;
  for (const [a, b] of roadSpans()) for (let d = a; d <= b; d += 8) { const [px, py] = pathPos(d), dd = (px - x) ** 2 + (py - y) ** 2; if (dd < bd) { bd = dd; best = d; } }
  return best;
}
/** square: corner q's loop. Corner 0 (top left) goes right along the outside, down the middle, left along the middle and
    up the outside; the other corners are its mirror images, so every loop starts on its own outside edge */
function squarePos(d: number) {
  const q = Math.min(TEAMN - 1, Math.max(0, Math.floor(d / QB))); let l = d - q * QB - QB / 2; l = ((l % LOOP) + LOOP) % LOOP;
  let x: number, y: number;
  if (l < RL) { x = P0 + l; y = P0; } else if (l < RL + FH) { x = P0 + RL; y = P0 + l - RL; } else if (l < 2 * RL + FH) { x = P0 + RL - (l - RL - FH); y = P0 + FH; } else { x = P0; y = P0 + FH - (l - 2 * RL - FH); }
  return [q % 2 ? W - x : x + (TEAMN === 3 && q === 2 ? RL / 2 : 0), q >= 2 ? H - y : y];
}
function ringPos(d: number) {
  d = ((d % PERIM) + PERIM) % PERIM;
  if (d < SIDES[0]) return [P0 + d, P0];
  d -= SIDES[0];
  if (d < SIDES[1]) return [P1x, P0 + d];
  d -= SIDES[1];
  if (d < SIDES[2]) return [P1x - d, P1y];
  d -= SIDES[2];
  return [P0, P1y - d];
}
function snakePos(d: number) {
  d = ((d % LOOP) + LOOP) % LOOP;
  const k = Math.min(TEAMN, Math.floor(d / (RL + FH))), q = d - k * (RL + FH), y = P0 + k * FH, l2r = k % 2 === 0;
  if (q < RL || k === TEAMN) return [l2r ? P0 + q : P1x - q, y];
  return [l2r ? P1x : P0, y + (q - RL)];
}
function cellCenter(i: number) { if (i === perchTile()) return perchAt(); const r = Math.floor(i / COLS), [ox, oy] = fieldAt(Math.floor(r / 3)); return [GX + ox + (i % COLS) * CW + CW / 2, GY + oy + (r % 3) * CH + CH / 2]; }
function cellAt(x: number, y: number) {
  if (perchTile() >= 0) { const [px, py] = perchAt(); if (Math.abs(x - px) <= CW / 2 && Math.abs(y - py) <= CH / 2) return perchTile(); }
  for (let f = 0; f < TEAMN; f++) {
    const [ox, oy] = fieldAt(f), col = Math.floor((x - GX - ox) / CW), row = Math.floor((y - GY - oy) / CH);
    if (col >= 0 && col < COLS && row >= 0 && row < 3) return (f * 3 + row) * COLS + col;
  }
  return -1;
}
/** Signature items: forge a Mythic 40 times (solo or team) and its item is always on when you field it.
   The effects are checked where each ability works (X.sig in the systems); this table is the text for the Armory. */
const SIG_NEED = 40;
/** forges needed for a line's item: the team-only Tri-Crown Dragon is rare, so 10 */
const sigNeed = (k: string) => k === 'tridragon' ? 10 : SIG_NEED;
const SIGS: Record<string, { n: string; d: string }> = {
  keeper: { n: 'Sunforged Scabbard', d: 'Sun Sword 15% instead of 5% (Iron Sword 40% instead of 50%)' },
  jewel: { n: "Dragon's Pearl", d: 'Level-up chance from Lv 9 to 10: 75% instead of 30%' },
  blaze: { n: 'Ember Whetstone', d: 'Temper the Blade: +15% success chance with every Blade' },
  sundragon: { n: 'Hearth Coal', d: "Dragon's Hearth needs 1 Fire Dragon instead of 2" },
  chef: { n: 'Golden Ladle', d: "Chef's Tip gem chance 50% instead of 40% (Feast Master 60% instead of 50%)" },
  clock: { n: 'Brass Mainspring', d: 'Time Stop lasts 4s instead of 3s and rains 40 coins instead of 25' },
  roc: { n: 'Storm Feather', d: 'Tailwind slows raiders 16% instead of 12%, and Dive also stuns raiders for 1s' },
  spirit: { n: 'Deep Well', d: 'Soaking lasts 5s instead of 3s' },
  tortoise: { n: 'Granite Shell', d: 'Shell Wall: raiders take +20% instead of +15%' },
  astro: { n: 'Polished Lens', d: 'Starlight double-damage chance +8% instead of +5%' },
  sat: { n: 'Signal Booster', d: 'Target Lock: Tech neighbours deal +35% instead of +25% (Aegis Network: +40% instead of +35%)' },
  colossus: { n: 'Spare Furnace', d: 'Fuel the Furnace: every defender fed gives +1 more Steam' },
  storm: { n: 'Copper Rod', d: 'Lightning Strike hits 2 raiders' },
  stormdrg: { n: 'Thunder Scale', d: 'Charged Air: it attacks 35% faster instead of 25% (Tempest Dragon 40% instead of 30%)' },
  wanderer: { n: 'Desert Compass', d: "Hunter's Path: +0.75% damage per marked takedown instead of +0.5%" },
  breaker: { n: 'Steady Stance', d: 'Misses 25% of blows on free-walking raiders instead of 40%' },
  sunarch: { n: 'Golden Sight', d: 'Golden Aim 30% instead of 20%' },
  falcon: { n: "Hunter's Hood", d: 'Every Falconer starts with 2 falcons in his flock: Falcon Dive hits 2 more raiders, and Expand the Flock needs only 3 more for the Apex Hunter' },
  ink1: { n: 'Ink Well', d: 'Spawn Inkling recharges 25% faster and makes 1 more Inkling' },
  caravan: { n: "Merchant's Ledger", d: 'Drops 30 coins every 20 seconds instead of 20' },
  tridragon: { n: 'Crown Jewel', d: 'Team only, 10 forges: every Triple Breath gives each of the three players 1 gem' },
};
/** the signature-item key of a unit: its Mythic line (Limit Break forms and the Ink line share their Mythic's item) */
const sigKey = (u: { id: string; lbOf?: string; lvId?: string }) => { const id = u.lbOf || u.id; return /^ink/.test(id) ? 'ink1' : u.lvId && SIGS[u.lvId] ? u.lvId : id; };
/** Swarm waves: the three waves before the last two bosses (a 50-wave map: 37-39 and 47-49; 100 waves: 87-89 and 97-99)
    send about four times as many raiders, a little weaker each, close together. Single-target defenders can't take them
    down fast enough and the road fills up; splash and skills that hit many clear them. No rocks, shields or splitters:
    the danger is the number. Not in the raid or in endless Red Sands. */
/** Sand Wanderer's Crown Trial: after 100 marked takedowns he must land this many hits on bosses (any bosses, all battle long;
 *  his ultimate counts per hit) before he becomes the Sand King. tools/crown-trial-sim.test.ts: dragged along with the boss and
 *  helped by boosters he gets there around wave 40-50, left alone on one tile often not at all. */
const CROWN = { hits: 20 };
/** Falconer's flock (Expand the Flock): every Falconer can grow it to `max` falcons; `apex` of them wake the Apex Hunter */
const FLOCK = { max: 5, apexMax: 10, apex: 5 };   // the Falconer up to 5 falcons (5 wake the Apex Hunter), the Apex Hunter keeps them and grows to 10
/** Normal raiders (not bosses, not Red Sands) get tougher late: from wave `from` +`per` health per wave, up to +`max`
 *  (+40% at wave 49 and after). 18 Dec, owner: weak raiders were too easy to clear in the later waves. */
const LATE = { from: 30, per: 0.02, max: 0.4 };
const lateHp = (w: number) => 1 + Math.min(LATE.max, LATE.per * Math.max(0, w - LATE.from + 1));
/** Siege waves (the 3 waves before each of the last two bosses, isSwarm): `n`x the raiders at `hp` health, coming in steadily
 *  over `spread` of the wave (not as one block), and the next wave starts after `wave` seconds instead of CFG.waveTime, so what
 *  is not cleared piles up. In team play every siege wave attacks one player's gate (siegeGate), the next wave another's: his
 *  field alone can barely hold it, so the others send reinforcements and the team keeps its cannon for it. Tuned
 *  with tools/swarm-sim.test.ts and tools/team-swarm-sim.test.ts (18 Dec: the old 6x in 10 s was over in seconds). */
const SWARM = { n: 5, hp: 0.8, spread: 0.85, wave: 16 };
/** the gap between two siege raiders */
const swarmGap = () => SWARM.spread * SWARM.wave / Math.max(1, Math.round(CFG.perWave * SWARM.n));
function isSwarm(L: Level, w: number) {
  if (L.raid || L.endless || L.waves < 30) return false;
  const a = L.waves - 10, b = L.waves;   // the second-to-last boss and the final boss
  return (w >= a - 3 && w < a) || (w >= b - 3 && w < b);
}
/** team play: whose gate siege wave w attacks (-1: not a siege). They take turns, over both sieges of a battle; worked out from
 *  the wave alone, so host and guests always agree */
function siegeGate(L: Level, w: number, np = TEAMN) {
  if (np < 2 || !isSwarm(L, w)) return -1;
  const b = L.waves, k = w >= b - 3 ? 3 + w - (b - 3) : w - (b - 13);
  return k % np;
}
function isBoss(L: Level, w: number) { return L.raid ? w === L.waves : w % 10 === 0 || w === L.waves; }   // a raid battle: only the Raid Boss
/** Boss types: every boss wave has one trait (none for the first boss at wave 10 and the Stone Golem at 30, 60, 90…); each map's final boss has two.
   The trait follows the wave, so every player (host and guests) works it out the same way. */
const BOSS_TRAITS: Record<string, { n: string; i: string; tip: string }> = {
  jug: { n: 'Juggernaut', i: '🧱', tip: 'Small hits do half. Bring big hitters' },
  call: { n: 'Caller', i: '📣', tip: 'Calls raiders to its side. Bring splash' },
  shield: { n: 'Shield Bearer', i: '🛡️', tip: 'Raises shields. Mix Physical and Special' },
  run: { n: 'Runner', i: '💨', tip: 'Fast, shrugs off slows and stuns. Hit hard' },
};
const BOSS = { jugCut: 0.003, jugX: 0.6, callEvery: 8, callN: 3, shEvery: 18, shFirst: 6, shHits: (w: number) => 12 + Math.floor(w / 5), runSpd: 1.3, runCC: 0.5, miss: 0.4,
  hpX: { jug: 1, call: 1, shield: 0.9, run: 0.7 } as Record<string, number>, duoHp: 0.85 };   // health: a trait that only makes it harder costs some health
function bossTraits(L: Level, w: number): string[] {
  if (L.raid) return w === L.waves && L.rt ? [L.rt] : [];   // the Raid Boss: this week's trait
  if (!isBoss(L, w) || (w % 30 === 0 && w < L.waves) || (w === 10 && w < L.waves)) return [];   // the first boss is plain: a learning boss
  const k = ['jug', 'call', 'shield', 'run'][Math.floor((w - 1) / 10) % 4];
  return w === L.waves ? [k, k === 'jug' ? 'shield' : 'jug'] : [k];
}
// ==CORE END==
/* defineUnit: add a character in one place. Fields:
   id, name, fam ('blade'|'shot'|'beast'|'elem'|'tech'|'myth'), tier (0 Common .. 4 Legendary, 5 Mythic), dmg, rate, range,
   melee | proj, splash, chain, stun:[chance,sec], slow:[pct,sec], burn:[frac,sec], sp:{special}, pas, ult, act,
   dmgType ('p' physical | 's' special | 'b' both), cc ('stun'|'slow'), price (stars), orbs (Mythic orb price),
   recipe: ['id','id','id'] (+ easy:true for easy Mythics). Returns the new unit. Art: without a drawing it uses the generic look,
   and in HD a file named units/<id>/<id>.png can replace it. */
function defineUnit(def: Partial<Unit> & { dmgType?: string; cc?: string; price?: number; recipe?: string[]; easy?: boolean }): Unit {
  if (UIDX(def.id || '') >= 0) throw new Error('Unit id already exists: ' + def.id);
  for (const k of ['id', 'name', 'fam', 'tier', 'dmg', 'rate', 'range', 'sp']) if (def[k] == null) throw new Error('defineUnit ' + (def.id || '?') + ': missing ' + k);
  if (!def.melee && !def.proj) throw new Error('defineUnit ' + def.id + ': needs melee or proj');
  const { dmgType, cc, price, orbs, recipe, easy, ...rest } = def;
  const u = rest as Unit, id = u.id;      // complete: checked above
  UNITS.push(u); if (dmgType) DMGTYPE[id] = dmgType; if (cc) CC[id] = cc; if (price) PRICE[id] = price; if (orbs) u.orbs = orbs;
  if (recipe) RECIPES.push(easy ? { m: id, need: recipe, easy: 1 } : { m: id, need: recipe });
  if (u.stack) u.tfU = { ...u, range: u.stack.range, splash: u.stack.splash, name: u.stack.name || u.name } as Unit;
  if (u.gl) u.glU = u.gl.stages.map(st => ({ ...u, ...st }) as Unit);
  UIDX_MAP = null; return u;
}
/** Orbital Lockdown: how long the battle stands still, and when in it the beam strikes (seconds) */
export const LOCK = { t: 3, hit: 1.88 };
export { INK_ABSORB, INK_FULL, INK_FADE, inkBonus, gatePts, SQUARE, QB, fieldAt, prog, cornerD, roadSpans, MAX_TEAM, CROWN, FLOCK, LATE, lateHp, SWARM, swarmGap, isSwarm, siegeGate, SIG_NEED, SIGS, sigKey, sigNeed, BOSS_TRAITS, BOSS, bossTraits, SHIELD, TRI_DRAGONS, TRI_HEADS, TEAM_MERGES, teamMerges, TEAMWORK, RAID_TEAMWORK, SOON_RECIPES, WEAPON, weaponOf, perchTile, FH, RL, rowStart, fieldPassAt, roadLines, snakePos, LB_UNIT, LB_BEASTS, LB_HAMMER, H, P0, P1x, P1y, SIDES, PERIM, ROWS, GX, GY, CH, ZONE, MH, LOOP, W, COLS, CW, TEAMN, setLayout, NCELLS, modOf, zoneCells, isMid, enemyMod, TIERS, MYTH, FAMILIES, UNITS, RECIPES, SWORDS, AWAKE, heldSwords, armySize, roadNear, ABIL, EXT, empCost, glStage, PSTAGE, glChance, DMGTYPE, DT_NAME, CC, STONE, isStoneWave, SPLIT, FOE_CLASS, DEF, dmgThrough, UIDX_MAP, UIDX, MAX_MYTHIC, NEXT_TIER, LV_STEP, unitLvMult, STARTER, PRICE, LEVELS, CFG, PERKS, pathPos, ringPos, cellCenter, cellAt, isBoss, defineUnit };
