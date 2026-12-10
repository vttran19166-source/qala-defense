/* Qal'a Defense game rules: units, recipes, levels, waves and the battle simulation.
   Pure logic: no DOM, no drawing. Runs in the browser, in Node (tests, balance sims) and on the server. */
import type { Unit, Recipe, Level, Enemy, Cell, Game, Meta, GameOptions, Rnd, ExtContext, Fx } from './types';
// ==CORE START==
// layout: one field with one road around it. Solo 6x3; team play 3 columns per player (6x3 for two, 9x3 for three),
// each player owning a 3x3 block: left, (middle), right. Everyone fights the same raiders.
let W = 512, H = 308, P0 = 26, P1x = 486, P1y = 282, SIDES: number[] = [], PERIM = 0;
let COLS = 6, ROWS = 3, GX = 58, GY = 58;
const CW = 66, CH = 64, ZONE = 9;
let TEAMN = 1, MH = 308, LOOP = 0;
let UIDX_MAP: Map<string, number> | null = null;
function setLayout(n) {
  TEAMN = Math.max(1, n || 1);
  COLS = TEAMN === 1 ? 6 : 3 * TEAMN; ROWS = 3; GX = 58; GY = 58;
  W = COLS * CW + 2 * GX; H = 308; MH = H; P0 = 26; P1x = W - 26; P1y = 282;
  SIDES = [P1x - P0, P1y - P0, P1x - P0, P1y - P0]; PERIM = SIDES.reduce((a, b) => a + b, 0); LOOP = PERIM;
}
setLayout(1);
const NCELLS = () => COLS * ROWS;
const modOf = i => TEAMN === 1 ? 0 : Math.floor((i % COLS) / 3);
const zoneCells = p => Array.from({ length: COLS * ROWS }, (_, i) => i).filter(i => modOf(i) === p);
const isMid = i => TEAMN === 3 && modOf(i) === 1;   // centre bonus: the middle block touches less road
const enemyMod = e => 0;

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
const UNITS: Unit[] = [
  { id: 'sword', fam: 'blade', name: 'Bandit', tier: 0, dmg: 24, rate: 0.85, range: 92, melee: 1, info: 'Quick dagger stabs', sp: { n: 'Cleave', c: 0.15, k: 'area', r: 45, m: 2.5, d: '2.5× damage around the target' } },
  { id: 'stone', fam: 'shot', name: 'Stone Thrower', tier: 0, dmg: 10, rate: 1.3, range: 150, proj: 'pebble', info: 'Quick pebble throws', sp: { n: 'Pebble Storm', c: 0.12, k: 'multi', cnt: 4, m: 1, d: 'Throws at 4 raiders at once' } },
  { id: 'fox', fam: 'beast', name: 'Fennec Fox', tier: 0, dmg: 11, rate: 1.4, range: 92, melee: 1, coin: [0.12, 1], info: 'Quick bites, finds coins', sp: { n: 'Snatch', c: 0.06, k: 'coins', v: 6, d: '+6 coins' } },
  { id: 'radio', fam: 'tech', name: 'Old Radio', tier: 0, dmg: 8, rate: 1.0, range: 145, proj: 'wave', stun: [0.2, 0.7], info: 'Stunner: static waves that stun raiders', sp: { n: 'Static Jolt', c: 0.1, k: 'big', m: 3, s: 1.2, d: '3× jolt and a 1.2s stun' } },
  { id: 'golem', fam: 'elem', name: 'Pebble Golem', tier: 0, dmg: 23, rate: 0.75, range: 92, melee: 1, slow: [0.6, 1.5], info: 'Slower: heavy rock punches slow raiders', sp: { n: 'Mud Slam', c: 0.12, k: 'slowzone', r: 50, m: 2, f: 0.45, t: 2.5, d: '2× slam, raiders around it 55% slower for 2.5s' } },
  { id: 'xbow', fam: 'shot', name: 'Crossbowman', tier: 2, dmg: 72, rate: 0.95, range: 190, proj: 'bolt', boss: 0.5, info: 'Heavy bolts, +50% vs bosses', sp: { n: 'Triple Bolt', c: 0.14, k: 'multi', cnt: 3, m: 1.4, d: '3 bolts at 1.4×' } },
  { id: 'twin', fam: 'blade', name: 'Twin Blade', tier: 2, dmg: 75, rate: 2.0, range: 98, melee: 1, info: 'Very fast melee hits', sp: { n: 'Flurry', c: 0.15, k: 'flurry', cnt: 4, m: 1, d: '4 extra quick strikes' } },
  { id: 'camel', fam: 'beast', name: 'War Camel', tier: 2, dmg: 55, rate: 1.0, range: 160, proj: 'spit', splash: 45, slow: [0.5, 1.8], info: 'Slower: sticky spit slows a whole group', sp: { n: 'Sand Cloud', c: 0.1, k: 'slowzone', r: 80, m: 0, f: 0.35, t: 3, d: 'A sand cloud makes a group 65% slower for 3s' } },
  { id: 'speaker', fam: 'tech', name: 'Loudspeaker', tier: 2, dmg: 50, rate: 0.8, range: 175, proj: 'sonic', splash: 45, stun: [0.2, 0.7], info: 'Stunner: sound blasts that stun a group', sp: { n: 'Sonic Boom', c: 0.12, k: 'freeze', r: 75, s: 1.3, d: 'Stuns a group for 1.3s' } },
  { id: 'lava', fam: 'elem', name: 'Lava Walker', tier: 2, dmg: 80, rate: 0.9, range: 100, melee: 1, splash: 45, brk: [0.2, 3], info: 'Molten fists, armor break', sp: { n: 'Eruption', c: 0.12, k: 'area', r: 85, m: 2.6, d: '2.6× lava burst' } },
  { id: 'musket', fam: 'shot', name: 'Musketeer', tier: 3, dmg: 230, rate: 1.1, range: 205, proj: 'bullet', info: 'Powerful musket shots', sp: { n: 'Headshot', c: 0.14, k: 'big', m: 4, d: '4× precise shot' } },
  { id: 'crystal', fam: 'elem', name: 'Crystal Golem', tier: 3, dmg: 185, rate: 1.25, range: 110, melee: 1, splash: 50, stun: [0.2, 0.8], info: 'Stunner: crystal slams stun a group', sp: { n: 'Shard Burst', c: 0.12, k: 'area', r: 70, m: 2.4, s: 0.9, d: '2.4× crystal burst with a 0.9s stun' } },
  { id: 'master', fam: 'blade', name: 'Samurai', tier: 3, dmg: 230, rate: 1.4, range: 105, melee: 1, splash: 45, info: 'Sweeping katana splash', sp: { n: 'Iaijutsu', c: 0.12, k: 'area', r: 100, m: 2, d: 'Huge 2× spinning slash' } },
  { id: 'lion', fam: 'beast', name: 'Desert Lion', tier: 3, dmg: 270, rate: 1.1, range: 105, melee: 1, slow: [0.6, 1.5], info: 'Slower: mighty swipes slow raiders', sp: { n: 'Roar', c: 0.1, k: 'slowzone', r: 120, m: 0, f: 0.4, t: 3, d: 'Every raider nearby 60% slower for 3s' } },
  { id: 'tv', fam: 'tech', name: 'Retro TV', tier: 3, dmg: 360, rate: 0.6, range: 215, proj: 'static', splash: 55, stun: [0.22, 0.8], info: 'Stunner: static beams stun the whole splash', sp: { n: 'Snow Screen', c: 0.14, k: 'area', r: 80, m: 2.4, s: 0.9, d: '2.4× static burst with a 0.9s stun' } },
  { id: 'lance', fam: 'blade', name: 'Crescent Knight', tier: 4, dmg: 380, rate: 1.0, range: 130, melee: 1, pct: 0.03, boss: 0.5, info: 'Boss slayer: 3% of current HP', sp: { n: 'Crescent Charge', c: 0.15, k: 'pct', p: 0.1, d: 'Extra 10% of current HP' } },
  { id: 'rifle', fam: 'shot', name: 'Heavy Rifleman', tier: 4, dmg: 520, rate: 0.9, range: 245, proj: 'heavy', boss: 0.4, brk: [0.2, 3], info: 'Huge rifle rounds, armor break', sp: { n: 'Explosive Round', c: 0.14, k: 'area', r: 55, m: 2.5, d: '2.5× explosive shot' } },
  { id: 'dragon', fam: 'elem', name: 'Fire Dragon', tier: 4, dmg: 340, rate: 1.2, range: 205, proj: 'breath', splash: 60, stun: [0.15, 0.8], info: 'Stunner: fire breath splash, stomps stun a crowd', sp: { n: 'Dragon Stomp', c: 0.12, k: 'area', r: 100, m: 2.2, s: 1, d: '2.2× stomp with a 1s stun' } },
  { id: 'tiger', fam: 'beast', name: 'White Tiger', tier: 4, dmg: 380, rate: 1.4, range: 115, melee: 1, info: 'Armoured war tiger, savage swipes', sp: { n: 'Maul', c: 0.12, k: 'big', m: 4, d: '4× maul' } },
  { id: 'pc', fam: 'tech', name: 'Battle Computer', tier: 4, dmg: 620, rate: 0.5, range: 240, proj: 'glitch', splash: 55, brk: [0.25, 3], stun: [0.2, 0.9], info: 'Stunner: glitch bolts stun and break armor', sp: { n: 'Virus', c: 0.15, k: 'shower', cnt: 2, m: 2, r: 55, s: 0.6, d: '2 extra glitch bolts at 2× with a short stun' } },
  // Mythics: easy ones need no Legendary, are weaker, and carry team passives
  { id: 'roc', fam: 'myth', name: 'Sky Roc', tier: 5, easy: 1, sup: 1, dmg: 420, rate: 1.2, range: 210, proj: 'gust', splash: 80, slow: [0.45, 2], info: 'Support and slower: giant wing gusts slow a whole group', sp: { n: 'Great Storm', c: 0.1, k: 'slowzone', r: 160, m: 0, f: 0.35, t: 3.5, d: 'Every raider nearby 65% slower for 3.5s' } },
  { id: 'clock', fam: 'myth', name: 'Elephant Clock', tier: 5, easy: 1, sup: 1, dmg: 380, rate: 1.2, range: 210, proj: 'gear', chain: 6, coin: [0.5, 3], info: 'Support and stunner: golden gears chain to 6 and earn coins', sp: { n: 'Hour Chime', c: 0.1, k: 'freeze', r: 170, s: 1.2, d: 'Freezes time for every enemy nearby' } },
  { id: 'spirit', fam: 'myth', name: 'Rain Cloud', tier: 5, easy: 1, sup: 1, dmg: 400, rate: 1.2, range: 200, proj: 'water', splash: 60, slow: [0.5, 1.5], soak: [0.25, 3], info: 'Support and slower: rain splashes slow raiders and soak them', sp: { n: 'Cloudburst', c: 0.12, k: 'slowzone', r: 90, m: 2, f: 0.4, t: 2.5, d: '2× downpour, raiders 60% slower' } },
  { id: 'tortoise', fam: 'myth', name: 'Fortress Tortoise', tier: 5, easy: 1, sup: 1, dmg: 560, rate: 0.9, range: 200, proj: 'ball', splash: 60, info: 'Support: a walking fort with a cannon on its shell', sp: { n: 'Shell Shot', c: 0.14, k: 'shower', cnt: 3, m: 2, r: 50, d: '3 extra cannonballs at 2×' } },
  { id: 'blaze', fam: 'myth', name: 'Flame Sword Master', tier: 5, dmg: 520, rate: 1.2, range: 140, melee: 1, splash: 55, burn: [0.3, 2], info: 'Flaming greatsword, burning splash', sp: { n: 'Flame Cut', c: 0.14, k: 'area', r: 75, m: 2.5, d: '2.5× fire slash around the target' } },
  { id: 'astro', fam: 'myth', name: 'Star Astronomer', tier: 5, sup: 1, dmg: 470, rate: 1.1, range: 225, proj: 'star', chain: 5, info: 'Support: bow of light, star arrows chain to 5', sp: { n: 'Starfall', c: 0.12, k: 'shower', cnt: 5, m: 2, r: 45, d: '5 falling stars at 2×' } },
  { id: 'colossus', fam: 'myth', name: 'Iron Colossus', tier: 5, dmg: 620, rate: 0.9, range: 150, melee: 1, splash: 70, brk: [0.25, 3], stun: [0.2, 0.8], info: 'Giant steam fists: splash, stun, armor break', sp: { n: 'Piston Punch', c: 0.14, k: 'area', r: 80, m: 3, s: 0.8, d: '3× shockwave punch with stun' } },
  { id: 'sundragon', fam: 'myth', name: 'Sun Dragon', tier: 5, dmg: 330, rate: 1.2, range: 225, proj: 'sunfire', splash: 70, boss: 0.3, info: 'Golden fire, +30% vs bosses', sp: { n: 'Solar Flare', c: 0.1, k: 'area', r: 140, m: 3, d: '3× blaze across the road' } },
  { id: 'sat', fam: 'myth', name: 'Orbital Tower', tier: 5, sup: 1, dmg: 560, rate: 1.0, range: 250, proj: 'signal', splash: 60, brk: [0.25, 3], stun: [0.15, 0.8], info: 'Support and stunner: signal beams from orbit', sp: { n: 'Uplink', c: 0.15, k: 'shower', cnt: 3, m: 2, r: 55, d: '3 extra beams from orbit at 2×' } },
  // growing Mythic: every forge gives a Small one; tap Merge to grow Small + Small = Medium, Medium + Small = Large
  { id: 'ink1', fam: 'myth', name: 'Ink Drop', tier: 5, grow: 1, lvId: 'ink1', dmg: 170, rate: 1.1, range: 120, melee: 1, splash: 45, slow: [0.4, 1], info: 'Living ink. Forge more and tap Merge to grow it: Small, Medium, Large', sp: { n: 'Ink Splash', c: 0.12, k: 'area', r: 60, m: 2, d: '2× ink splash' } },
  { id: 'ink2', fam: 'myth', name: 'Ink Brute', tier: 5, grow: 2, lvId: 'ink1', dmg: 460, rate: 1.15, range: 135, melee: 1, splash: 55, slow: [0.45, 1.2], info: 'Medium living ink: bigger and much stronger', sp: { n: 'Ink Wave', c: 0.13, k: 'slowzone', r: 80, m: 2.4, f: 0.45, t: 2, d: '2.4× ink wave that slows' } },
  { id: 'ink3', fam: 'myth', name: 'Ink Titan', tier: 5, grow: 3, lvId: 'ink1', dmg: 1150, rate: 1.2, range: 160, melee: 1, splash: 70, brk: [0.25, 3], stun: [0.15, 0.8], info: 'Large living ink. Can spawn Inklings', sp: { n: 'Ink Flood', c: 0.14, k: 'area', r: 100, m: 3, s: 0.8, d: '3× ink flood with stun' } },
  { id: 'inkling', fam: 'myth', name: 'Inkling', tier: 5, summon: 1, lvId: 'ink1', dmg: 345, rate: 1.2, range: 130, melee: 1, splash: 45, info: 'Spawned by the Ink Titan with 30% of its attack', sp: { n: 'Ink Jab', c: 0.12, k: 'area', r: 50, m: 2, d: '2× ink jab' } },
  // sword Mythic: draws one of four swords (grey, blue, purple, gold), each with its own power
  { id: 'keeper', fam: 'myth', name: 'Sword Keeper', tier: 5, swords: 1, dmg: 460, rate: 1.3, range: 140, melee: 1, splash: 40, info: 'Red-haired swordsman who draws one of four swords', sp: { n: 'Soaring Sword', c: 0.15, k: 'swords', cnt: 4, m: 2, d: 'Throws 4 flying swords at 2×' } },
  { id: 'chef', fam: 'myth', name: 'Grand Chef', tier: 5, dmg: 560, rate: 1.5, range: 130, melee: 1, splash: 50, info: 'Giant cleaver: the raiders are his ingredients', sp: { n: 'Dice', c: 0.15, k: 'flurry', cnt: 5, m: 1, d: '5 extra lightning-fast chops' } },
  // archers (added later; kept at the end so saved games keep their unit numbers)
  { id: 'storm', fam: 'myth', name: 'Storm Archer', tier: 5, easy: 1, sup: 1, dmg: 400, rate: 1.2, range: 215, proj: 'zap', chain: 4, stun: [0.12, 0.6], info: 'Support and stunner: lightning arrows jump to 4 raiders', sp: { n: 'Thunder Arrows', c: 0.12, k: 'multi', cnt: 3, m: 1.6, d: '3 lightning arrows at 1.6×' } },
  { id: 'jewel', fam: 'myth', name: 'Crystal Dragon', tier: 5, dmg: 300, rate: 1.25, range: 160, proj: 'icebreath', splash: 40,
    gl: { max: 10, cost: 1, rate: [0.95, 0.87, 0.79, 0.71, 0.63, 0.54, 0.46, 0.38, 0.30], mul: [1, 1.3, 1.7, 2.2, 2.8, 3.6, 4.6, 6, 8, 13],
      stages: [{ range: 160, splash: 40 }, { range: 175, splash: 50 }, { range: 190, splash: 60 }, { range: 205, splash: 72 }, { range: 225, splash: 90, proj: 'bluefire', burn: [0.6, 3] }] },
    info: 'A small gem dragon. Feed it battle gems to level it up (Lv 1 to 10). Each try can fail, and a failure sends it back to Lv 1. At Lv 10 it bursts into blue flames and is the strongest unit in the game', sp: { n: 'Shard Spray', c: 0.12, k: 'multi', cnt: 3, m: 1.5, d: '3 crystal shards at 1.5×' } },
  { id: 'wanderer', fam: 'myth', name: 'Sand Wanderer', tier: 5, dmg: 240, rate: 1.3, range: 140, melee: 1, stack: { n: 120, per: 0.005, tf: 3.5, range: 175, splash: 65 }, info: 'Weak at first. Every raider he finishes makes him stronger; at 120 he becomes the Sand King', sp: { n: 'Twin Cut', c: 0.14, k: 'flurry', cnt: 2, m: 1, d: '2 extra quick cuts' } },
  { id: 'breaker', fam: 'myth', name: 'Mountain Breaker', tier: 5, dmg: 6200, rate: 0.16, range: 150, melee: 1, splash: 70, boss: 0.5, info: 'Very slow: one blow every 6 seconds, but each one hits like a landslide', sp: { n: 'Aftershock', c: 0.25, k: 'area', r: 110, m: 1.2, d: '1.2× quake around the target' } },
  { id: 'sunarch', fam: 'myth', name: 'Sun Archer', tier: 5, dmg: 560, rate: 1.1, range: 240, proj: 'sunarrow', splash: 55, burn: [0.3, 2], info: 'Golden longbow: sun arrows splash and burn', sp: { n: 'Sunburst', c: 0.13, k: 'area', r: 85, m: 2.6, d: '2.6× burst of sunlight around the target' } }
];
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
  { m: 'breaker', need: ['speaker', 'musket', 'lance'] }
];
const SWORDS = [
  { n: 'Iron Sword', col: '#a7b0b8', p: 0.5, d: '+20% damage', dmg: 0.2 },
  { n: 'Frost Sword', col: '#2b8fd6', p: 0.3, d: '+30% damage, hits slow raiders by half', dmg: 0.3, slow: [0.5, 1.5] },
  { n: 'Storm Sword', col: '#a259e6', p: 0.15, d: '+40% damage, 30% chance to deal 2.5×', dmg: 0.4, crit: [0.3, 2.5] },
  { n: 'Sun Sword', col: '#f2b705', p: 0.05, d: '+80% damage, wide burning splash', dmg: 0.8, splash: 70, burn: [0.3, 2] }
];
// passives (pas) and gauge ultimates (ult: g = gauge gained per attack, fires at 100)
const ABIL = {
  sword: { pas: { n: 'Pickpocket', d: 'A quick little thief with a dagger' } },
  stone: { pas: { n: 'Good Arm', d: 'Fast throws with medium reach' } },
  fox: { pas: { n: 'Treasure Nose', d: 'Bites can dig up coins' } },
  radio: { pas: { n: 'Static', d: '20% of hits stun a raider for 0.7s' } },
  golem: { pas: { n: 'Heavy Fists', d: 'Every punch makes a raider 40% slower' } },
  twin: { pas: { n: 'Shadow Step', d: 'Every 4th hit is a 3× critical strike', k: 'crit', every: 4, m: 3 } },
  xbow: { pas: { n: 'Heavy Bolts', d: '+50% damage to bosses' } },
  camel: { pas: { n: 'Sticky Spit', d: 'Every raider it splashes is 50% slower' } },
  speaker: { pas: { n: 'Feedback', d: 'Every raider in the blast can be stunned' } },
  lava: { pas: { n: 'Molten Fists', d: 'Armor break: raiders take +20% damage' } },
  master: { pas: { n: 'Bushido', d: '20% chance to deal 2× damage', k: 'critc', c: 0.2, m: 2 }, ult: { n: 'Thousand Cuts', d: 'Dashes through up to 8 raiders with the katana for 4× each', g: 9, k: 'cuts', cnt: 8, m: 4 } },
  musket: { pas: { n: 'Sharpshooter', d: '20% chance to deal 2× damage', k: 'critc', c: 0.2, m: 2 }, ult: { n: 'Volley Fire', d: 'Fires 8 rapid shots at 4× each', g: 9, k: 'volley', cnt: 8, m: 4 } },
  lion: { pas: { n: 'Pride', d: 'Every swipe makes a raider 40% slower' }, ult: { n: "King's Roar", d: 'All raiders in range 60% slower for 4s, and every ally +25% damage for 6s', g: 8, k: 'roar', s: 4, buff: 0.25, dur: 6 } },
  tv: { pas: { n: 'Snowy Picture', d: 'Every raider in the static splash can be stunned' }, ult: { n: 'Blue Screen', d: 'Crashes every raider in reach: 4× damage and a 2s freeze', g: 7, k: 'bluescreen', m: 4, s: 2 } },
  crystal: { pas: { n: 'Crystal Ward', d: 'Allies on neighbouring tiles attack 10% faster', k: 'auraspd', v: 0.1 }, ult: { n: 'Crystal Spikes', d: 'Crystals burst from the road: 5× damage and a 1.5s stun to all raiders in reach', g: 9, k: 'spikes', m: 5, s: 1.5 } },
  lance: { pas: { n: 'Boss Slayer', d: 'Every hit also deals 3% of current health' }, ult: { n: 'Crescent Moon', d: 'A giant crescent slash: 8× damage plus 12% of current health to everything nearby', g: 10, k: 'crescent', m: 8, p: 0.12, r: 150 } },
  rifle: { pas: { n: 'Armor Piercing', d: 'Raiders hit take +20% damage' }, ult: { n: 'Deadeye', d: 'One perfect shot at the toughest raider for 18× damage', g: 9, k: 'deadeye', m: 18 } },
  tiger: { pas: { n: 'Savage', d: '25% chance to deal 2.5× damage', k: 'critc', c: 0.25, m: 2.5 }, ult: { n: 'Pounce Frenzy', d: 'Leaps between up to 6 raiders for 5× each', g: 9, k: 'pounce', cnt: 6, m: 5 } },
  pc: { pas: { n: 'Overclock', d: 'Allies on neighbouring tiles attack 10% faster', k: 'auraspd', v: 0.1 }, ult: { n: 'Virus Swarm', d: 'A virus jumps through up to 10 raiders: 5× damage and a 1s stun each', g: 8, k: 'virus', cnt: 10, m: 5, s: 1 } },
  dragon: { pas: { n: 'Dragon Scales', d: 'Fire breath burns raiders, and hits can stun', k: 'burn', v: 0.3, t: 2 }, ult: { n: 'Dragon Fire', d: 'Breathes a sweeping stream of fire for 2s', g: 8, k: 'flame', dur: 2, m: 1.6 } },
  roc: { pas: { n: 'Tailwind', d: 'Team: every raider moves 12% slower and every ally attacks 6% faster', k: 'slowall', v: 0.12, x: [{ k: 'allspd', v: 0.06 }] }, act: { n: 'Dive', d: 'Tap: the Roc dives and blows every raider 70 steps back down the road, slowed 50% for 3s (bosses only slowed). 45s cooldown', free: 1, cd: 45, k: 'dive', push: 70, f: 0.5, t: 3 }, ult: { n: 'Tempest', d: 'A tornado sweeps the road for 3s, hitting raiders and slowing them 60%', g: 10, k: 'tornado', dur: 3, m: 1.4 } },
  clock: { pas: { n: 'Clockwork', d: 'Team: +1 coin for every raider defeated, and every ally fills its ultimate gauge 15% faster', k: 'coin', x: [{ k: 'allgauge', v: 0.15 }] }, ult: { n: 'Time Stop', d: 'Freezes every raider on the board for 3s (bosses 1.5s) and rains 25 coins', g: 12, k: 'timestop', s: 3 } },
  spirit: { pas: { n: 'Soaking Rain', d: 'Raiders it hits are soaked for 3s and lose 25% of their resistances. Allies on neighbouring tiles attack 10% faster', k: 'auraspd', v: 0.1 }, ult: { n: 'Mirage Flood', d: 'A great wave pushes every raider in reach back down the road, 3× damage and slow', g: 12, k: 'flood', m: 3, push: 45 } },
  tortoise: { pas: { n: 'Shell Wall', d: 'Team: every raider takes +15% damage from all defenders', k: 'allbrk', v: 0.15 }, ult: { n: 'Fortress Barrage', d: 'The fort on its back fires 6 cannonballs at 4× splash', g: 10, k: 'salvo', cnt: 6, m: 4 } },
  blaze: { pas: { n: 'Blazing Presence', d: 'Allies on neighbouring tiles deal +20% damage', k: 'aura', v: 0.2 }, ult: { n: 'Inferno Slash', d: 'A huge wave of flame: 7× damage with burn to everything near the target', g: 10, k: 'inferno', m: 7, r: 140 } },
  astro: { pas: { n: 'Starlight', d: 'Team: all allies attack 12% faster and get +5% chance to deal double damage', k: 'allspd', v: 0.12, x: [{ k: 'crit', v: 0.05 }] }, ult: { n: 'Constellation', d: 'Draws a star map and drops 8 falling stars at 5×', g: 10, k: 'stars', cnt: 8, m: 5 } },
  colossus: { pas: { n: 'Steam Engine', d: 'Team: Ranged and Tech allies deal +15% damage', k: 'fams', fams: ['shot', 'tech'], v: 0.15 }, ult: { n: 'Titan Stomp', d: 'Stomps the ground: 8× damage and a 2s stun to everything in reach', g: 10, k: 'stomp', m: 8, s: 2 } },
  sundragon: { pas: { n: "Sun's Blessing", d: 'Team: all allies deal +10% damage', k: 'all', v: 0.1 }, ult: { n: 'Solar Nova', d: 'Rises and explodes like the sun: 6× damage to every raider on the board, with burn', g: 12, k: 'nova', m: 6 } },
  sat: { pas: { n: 'Target Lock', d: 'Team armor penetration: every defender ignores 30% of the raiders\' resistances', k: 'pen', v: 0.3 }, ult: { n: 'Orbital Strike', d: '5 beams from orbit at 6× splash with a 1s stun', g: 9, k: 'orbital', cnt: 5, m: 6, s: 1 } },
  ink1: { pas: { n: 'Living Ink', d: 'Splash slows raiders. Forge another and tap Merge to grow' } },
  ink2: { pas: { n: 'Living Ink', d: 'Splash slows raiders. Merge with one more Ink Drop to become the Ink Titan' } },
  ink3: { pas: { n: 'Ink Armor', d: 'Armor break: raiders hit take +25% damage' }, act: { n: 'Spawn Inkling', d: 'When the gauge is full, tap to spawn an Inkling on an empty tile. It has 30% of the Titan\'s attack and stays forever. 5 min cooldown', g: 6, cd: 300, k: 'spawn' } },
  inkling: { pas: { n: 'Little Ink', d: 'A loyal mini Titan that stays for the whole battle' } },
  keeper: { pas: { n: 'Sword of Fate', d: 'The sword in his hand gives its power' }, act: { n: 'Draw Sword', d: 'When the gauge is full, tap to draw a random sword: Iron 50%, Frost 30%, Storm 15%, Sun 5%. 1 min cooldown', g: 8, cd: 60, k: 'draw' }, quick: { n: 'Quickstep', d: 'Every 30s: +60% attack speed for 8s', every: 30, dur: 8, v: 0.6 } },
  chef: { pas: { n: 'Sharp Knives', d: '25% chance to deal 3× damage', k: 'critc', c: 0.25, m: 3 }, ult: { n: 'Fruit Salad', d: 'Chops through up to 10 raiders at 6× each', g: 9, k: 'chop', cnt: 10, m: 6 } },
  storm: { act: { n: 'Lightning Strike', d: 'Tap: a bolt hits the toughest raider for 15× and stuns it 1.5s. 35s cooldown', free: 1, cd: 35, k: 'strike', m: 15, s: 1.5 }, pas: { n: 'Thunder Drum', d: 'Team: Blade and Beast allies deal +15% damage', k: 'fams', fams: ['blade', 'beast'], v: 0.15 }, ult: { n: 'Thunderstorm', d: 'Lightning leaps through up to 8 raiders: 5× damage and a 1s stun each', g: 10, k: 'bolts', cnt: 8, m: 5, s: 1 } },
  sunarch: { pas: { n: 'Golden Aim', d: '20% chance to deal 2.5× damage', k: 'critc', c: 0.2, m: 2.5 }, ult: { n: 'Rain of Light', d: '10 sun arrows fall along the road at 5× each, with splash', g: 10, k: 'stars', cnt: 10, m: 5 }, act: { n: 'Solar Flare', d: 'Tap: every raider on the road takes 4× and burns. 50s cooldown', free: 1, cd: 50, k: 'flare', m: 4 } },
  jewel: { pas: { n: 'Crystal Heart', d: 'Damage by level: Lv 2 ×1.3, Lv 3 ×1.7 (grows bigger), Lv 6 ×3.6 (bigger and stronger), Lv 9 ×8 (its biggest), Lv 10 ×13 with blue flames that burn' }, ult: { n: 'Prism Breath', d: 'Crystal breath cuts through up to 8 raiders at 5× each', g: 10, k: 'chop', cnt: 8, m: 5 }, act: { n: 'Level up', d: 'Tap to spend 1 battle gem on a level-up try. Success chance falls from 95% (Lv 1→2) to 30% (Lv 9→10). If a try fails, the dragon drops back to Lv 1', k: 'levelup' } },
  wanderer: { pas: { n: 'Hunter\'s Path', d: 'Each finishing blow: +0.5% damage. At 120 he transforms into the Sand King: 3.5× damage, wider sweeps, and all allies deal +5% damage' }, ult: { n: 'Sand Vortex', d: 'Cuts through up to 6 raiders at 4× each', g: 8, k: 'chop', cnt: 6, m: 4 } },
  breaker: { pas: { n: 'Crushing Weight', d: '+50% damage to bosses' }, ult: { n: 'Landslide', d: 'Every raider on the road takes 6×', g: 30, k: 'allhit', m: 6 }, act: { n: 'Earthquake', d: 'Tap: stuns every raider for 2s (bosses 1s). 60s cooldown', free: 1, cd: 60, k: 'freeze', s: 2 } }
};
UNITS.forEach(u => Object.assign(u, ABIL[u.id] || {}));
/* ==EXTENSIONS== New play styles plug in here instead of editing the big switch statements:
   EXT.ults[kind](x)  an ultimate:   x = { g, u, c, U, dmg, cx, cy, tx, ty, best, near, hit, area, live, pathPos, rnd }
   EXT.acts[kind](x)  a tap skill:   x = { g, u, c, A, i, dmg, cx, cy, near, hit, live, pathPos, rnd }   (cooldown is handled for you when A.cd is set)
   Use defineUnit({...}) to add a character with everything in one object (see the template at the end of this file). */
/** Custom ultimates and tap skills, by kind name (see defineUnit). */
const EXT: { ults: Record<string, (x: ExtContext) => void>; acts: Record<string, (x: ExtContext) => void> } = { ults: {}, acts: {} };
// the Sand Wanderer's transformed form: same unit, longer reach and wider sweeps
UNITS.forEach(u => { if (u.stack) u.tfU = { ...u, range: u.stack.range, splash: u.stack.splash, name: 'Sand King' } as Unit; });
const empCost = (c, A) => A.gem + Math.floor((c.pw || 0) / 2);
// Crystal Dragon: stats change at Lv 3, 6, 9 and 10 (pw is level - 1)
UNITS.forEach(u => { if (u.gl) u.glU = u.gl.stages.map(st => ({ ...u, ...st })); });
const glStage = pw => { const lv = (pw || 0) + 1; return lv >= 10 ? 4 : lv >= 9 ? 3 : lv >= 6 ? 2 : lv >= 3 ? 1 : 0; };
const glChance = (c: Cell) => UNITS[c.u].gl!.rate[Math.min(8, c.pw || 0)];
// tighter reach so placement matters: ranged units -18%, melee -10%
UNITS.forEach(u => { u.range = Math.round(u.range * (u.melee ? 0.9 : 0.82)); });
// damage types: p = Physical (blades, arrows, bullets, claws, fists), s = Special (sound, static, fire, water, light), b = both
const DMGTYPE = { sword: 'p', stone: 'p', fox: 'p', golem: 'p', twin: 'p', xbow: 'p', master: 'p', musket: 'p', lion: 'p', lance: 'p', rifle: 'p', tiger: 'p', chef: 'p', colossus: 'p', tortoise: 'p',
  radio: 's', speaker: 's', tv: 's', pc: 's', camel: 's', dragon: 's', roc: 's', clock: 's', spirit: 's', astro: 's', sundragon: 's', sat: 's', ink1: 's', ink2: 's', ink3: 's', inkling: 's',
  lava: 'b', crystal: 'b', blaze: 'b', keeper: 'b', storm: 's', sunarch: 'b', jewel: 'b', wanderer: 'p', breaker: 'p' };
UNITS.forEach(u => { u.dt = DMGTYPE[u.id] || 'p'; });
const DT_NAME = { p: 'Physical', s: 'Special', b: 'Physical + Special' };
// crowd control roles: stunners stop raiders, slowers make them walk slower. Control units deal less damage.
const CC = { radio: 'stun', speaker: 'stun', tv: 'stun', pc: 'stun', crystal: 'stun', dragon: 'stun', clock: 'stun', colossus: 'stun', sat: 'stun', ink3: 'stun', storm: 'stun',
  golem: 'slow', camel: 'slow', lion: 'slow', roc: 'slow', spirit: 'slow', ink1: 'slow', ink2: 'slow' };
UNITS.forEach(u => { u.cc = CC[u.id] || ''; });
// stone raiders (kind 4): resist Physical and Special, but walk slowly. Every 5th wave from wave 4 is a stone wave.
const STONE = { p: [0.12, 0.15, 0.18, 0.2, 0.22, 0.25, 0.25, 0.28], wave: 0.7, spd: 0.6, kind: 4 };
const isStoneWave = w => w >= 4 && w % 5 === 4;
// splitter raiders: from wave 11 some raiders carry a crack. When beaten they break into two small, quicker halves.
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
const DEF = { f: { p: 0.1, s: 0.45 }, v: { p: 0.45, s: 0.1 }, r: { p: 0.35, s: 0.35 } };
// share of damage that gets through, by attack type and raider class (bosses resist 10% more on their strong side)
// pen = armor penetration: the share of the raider's resistance that is ignored
function dmgThrough(dt, cls, boss, pen) {
  const d = DEF[cls] || DEF.f, bp = boss && cls !== 'f' ? (cls === 'r' ? 0.05 : 0.1) : 0, bs = boss && cls !== 'v' ? (cls === 'r' ? 0.05 : 0.1) : 0, k = 1 - Math.min(0.9, pen || 0);
  const p = 1 - (d.p + bp) * k, s = 1 - (d.s + bs) * k;
  return dt === 'p' ? p : dt === 's' ? s : (p + s) / 2;
}
const UIDX = id => { if (!UIDX_MAP || UIDX_MAP.size !== UNITS.length) UIDX_MAP = new Map(UNITS.map((u, k) => [u.id, k])); const k = UIDX_MAP.get(id); return k === undefined ? -1 : k; };
const MAX_MYTHIC = 3;
const NEXT_TIER = t => t === 0 ? 2 : t + 1;
// starters follow each family's order: every Common, the Blade line up to Legendary, and the Rare/Epic below each starter Epic
const STARTER = ['sword', 'stone', 'fox', 'radio', 'golem', 'twin', 'xbow', 'lava', 'master', 'crystal', 'lance', 'blaze'];
const PRICE = { camel: 120, speaker: 120, musket: 260, lion: 260, tv: 260, rifle: 380, tiger: 380, pc: 380, dragon: 380, roc: 240, clock: 240, spirit: 240, tortoise: 240, ink1: 320, keeper: 500, astro: 500, colossus: 500, sundragon: 500, sat: 500, chef: 500, storm: 240, sunarch: 500, jewel: 500, wanderer: 500, breaker: 500 };
const LEVELS: Level[] = [
  { name: 'Oasis Gate', waves: 50, hp: 12.7, bossX: 1.15, cap: 100, spd: 1.0 },
  { name: 'Dune Road', waves: 60, hp: 30, cap: 100, spd: 1.05 },
  { name: 'Rock Canyon', waves: 70, hp: 52, cap: 95, spd: 1.1 },
  { name: 'Storm Plains', waves: 80, hp: 62, cap: 90, spd: 1.15 },
  { name: 'Iron Citadel', waves: 100, hp: 35, cap: 90, spd: 1.2 },
  // doom maps: nearly impossible for now. Their bosses mark a tile red; whatever still stands there after 3s is destroyed
  { name: 'Ember Wadi', waves: 100, hp: 60, cap: 85, spd: 1.25, ft: 2, doom: 7 },
  { name: 'Black Dunes', waves: 120, hp: 90, cap: 85, spd: 1.3, ft: 3, doom: 6 },
  { name: "The Last Qal'a", waves: 150, hp: 130, cap: 80, spd: 1.35, ft: 4, doom: 5 }
];
LEVELS.forEach((L, i) => { if (L.ft == null) L.ft = i; });
const CFG = {
  startCoins: 100, startGems: 2, recruitBase: 20, recruitStep: 1,
  baseHp: 33 * 0.72, growth: 1.10, growth2: 1.10, perWave: 18, spawnGap: 0.5, waveTime: 20,
  bossMult: 12, bossTime: 60, finalTime: 80, killCoins: 2, waveCoins: 6,
  upPct: 0.2, lvPct: 0.25, melee: 0.2, boostDur: 15, boostCd: 45, breakTime: 240, breakEvery: 20,
  // rarity picks after waves 20/40/60: [tier, chance]; a chance of 1 means the player chooses the unit
  picks: { 20: [[2, 0.8], [3, 0.6], [4, 0.3]], 40: [[3, 0.8], [4, 0.5]], 60: [[4, 1]] },
  // recruit luck levels (bought with coins in battle): chance of Common, Uncommon, Rare, Epic
  luckOdds: [[0.86, 0, 0.12, 0.018, 0.002], [0.8, 0, 0.165, 0.03, 0.005], [0.73, 0, 0.215, 0.047, 0.008], [0.66, 0, 0.265, 0.064, 0.011], [0.58, 0, 0.32, 0.085, 0.015], [0.5, 0, 0.37, 0.11, 0.02]],
  luckCost: [60, 120, 200, 300, 450],
  roulette: [{ t: 2, cost: 1, p: 0.6 }, { t: 3, cost: 1, p: 0.2 }, { t: 4, cost: 2, p: 0.1 }]
};
// meta perks (fort tree): key -> per level effect
const PERKS = {
  coins: 20, bounty: 1, odds: 0.02, gems: 1, luck: 0.05, myth: 0.15, train: 0.05, boost: 3, boss: 5,
  rich: 0.01, stand: 0.1, melee: 0.08, ranged: 0.08, stunx: 0.15, spdmg: 0.15, gauge: 0.1, crit: 0.03, slow: 0.04, bossdmg: 0.1
};

function pathPos(d) { return ringPos(d); }
function ringPos(d) {
  d = ((d % PERIM) + PERIM) % PERIM;
  if (d < SIDES[0]) return [P0 + d, P0];
  d -= SIDES[0];
  if (d < SIDES[1]) return [P1x, P0 + d];
  d -= SIDES[1];
  if (d < SIDES[2]) return [P1x - d, P1y];
  d -= SIDES[2];
  return [P0, P1y - d];
}
function cellCenter(i) { return [GX + (i % COLS) * CW + CW / 2, GY + Math.floor(i / COLS) * CH + CH / 2]; }
function cellAt(x, y) {
  const col = Math.floor((x - GX) / CW), row = Math.floor((y - GY) / CH);
  return col < 0 || col >= COLS || row < 0 || row >= ROWS ? -1 : row * COLS + col;
}
function isBoss(L, w) { return w % 10 === 0 || w === L.waves; }

function makeGame(li: number, rnd0?: Rnd, meta?: Meta, opts?: GameOptions): Game {
  const rnd: Rnd = rnd0 || Math.random;
  opts = opts || {};
  // one meta per player (levels, perks, owned units); solo has one
  const metas = (opts.metas || [meta || {}]).map(m => ({ lv: m.lv || {}, pk: m.pk || {}, own: m.own ? new Set(m.own) : null, name: m.name || '' }));
  const NP = metas.length, TEAM = NP > 1;
  let cp = 0, curM = 0;                       // player whose turn it is inside the rules, and the ring being worked on
  const withP = (p, f) => { const o = cp, om = curM; cp = p; curM = p; try { return f(); } finally { cp = o; curM = om; } };
  const owns = id => !metas[cp].own || metas[cp].own!.has(id);
  const P = k => (metas[cp].pk[k] || 0) * PERKS[k];
  const Pmax = k => Math.max(...metas.map(m => (m.pk[k] || 0) * PERKS[k]));
  const pk = new Proxy({} as Record<string, number>, { get: (_, k) => metas[cp].pk[k as string] });
  const L = LEVELS[li];
  const TH = TEAM ? (opts.teamHp || [1, 1, 3.1, 6.2][NP]) : 1;
  const g = ({
    li, L, NP, team: TEAM, me: 0, wave: 0, t: 0, waveT: 0, enemies: [], cells: Array.from({ length: NCELLS() }, () => null),
    fx: [], spawnLeft: 0, spawnT: 0, bossT: 0, breakT: 0, breakAt: 0, nBrk: 0, giftUsed: [], picked: [], ready: [], marks: [], markT: 2.5, names: metas.map(m => m.name), cap: L.cap,
    over: false, won: false, reason: '', kills: 0, events: [], buffs: [], casts: [], shake: 0, flash: 0, tstopT: 0,
    aura: { fam: {}, famSpd: {}, all: 0, slowAll: 0, coin: 0, pen: 0, crit: 0, brk: 0, gauge: 0, allSpd: 0 },
  } as Partial<Game>) as Game;
  // each player keeps their own coins, gems, recruit cost, luck and training
  g.pl = metas.map((m, p) => withP(p, () => ({ coins: CFG.startCoins + P('coins'), gems: CFG.startGems + P('gems'), cost: CFG.recruitBase, up: [0, 0], boostT: 0, boostCd: 0, boostDur: CFG.boostDur + P('boost'), luck: P('luck'), rl: 0 })));
  for (const k of ['coins', 'gems', 'cost', 'up', 'boostT', 'boostCd', 'boostDur', 'luck', 'rl']) Object.defineProperty(g, k, { get: () => g.pl[cp][k], set: v => { g.pl[cp][k] = v; }, enumerable: true });
  g.setMe = p => { g.me = p; cp = p; curM = p; };
  g.zone = p => zoneCells(p == null ? cp : p);
  const inZone = i => modOf(i) === cp;
  const each = f => { for (let p = 0; p < NP; p++) withP(p, f); };
  const ulv = u => metas[cp].lv[u.lvId || u.id] || 1;
  g.ulv = (u, p) => withP(p == null ? cp : p, () => ulv(u));
  const hpFor = w => CFG.baseHp * Math.pow(CFG.growth, Math.min(w, 30) - 1) * Math.pow(CFG.growth2, Math.max(0, w - 30)) * L.hp * TH;
  function startWave() {
    g.wave++;
    g.waveT = 0;
    each(() => { g.coins += CFG.waveCoins + g.wave; if (g.wave % 5 === 0) g.gems += 1; });
    if (isBoss(L, g.wave)) {
      const hp = hpFor(g.wave) * (CFG.bossMult + g.wave * 0.08) * (L.bossX || 1);
      { const rock = g.wave % 30 === 0 && g.wave < L.waves, kind = rock ? STONE.kind : Math.floor((g.wave - 1) / 10) % 4; g.enemies.push({ id: g.eidN = (g.eidN || 0) + 1, d: 0, hp, max: hp, boss: true, spd: 38 * L.spd * (rock ? 0.75 : 1), slowT: 0, slowF: 1, stunT: 0, kind, v: 0, cls: rock ? 'r' : FOE_CLASS[li][kind][0], hitT: 0 }); }
      g.bossT = (g.wave === L.waves ? CFG.finalTime : CFG.bossTime) + Pmax('boss');
      g.spawnLeft = 0;
      g.events.push('boss');
    } else {
      g.spawnLeft = CFG.perWave;
      g.spawnT = 0;
      if (isStoneWave(g.wave)) g.events.push('stones');
    }
  }
  function placeUnit(u) {
    const solo = UNITS[u] && (UNITS[u].grow || UNITS[u].summon || UNITS[u].swords);
    let i = solo ? -1 : g.cells.findIndex((c, j) => inZone(j) && c && c.u === u && c.n < 3);
    if (i < 0) i = g.cells.findIndex((c, j) => inZone(j) && !c);
    if (i < 0) return -1;
    if (g.cells[i]) g.cells[i]!.n++;
    else g.cells[i] = { u, n: 1, cd: rnd!() * 0.5, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 };
    return i;
  }
  function randomOfTier(t) {
    let list = UNITS.filter(u => u.tier === t && owns(u.id));
    while (!list.length && t > 0) { t--; list = UNITS.filter(u => u.tier === t && owns(u.id)); }
    return UNITS.indexOf(list[Math.floor(rnd!() * list.length)]);
  }
  const hasRoom = u => g.cells.some((c, j) => inZone(j) && (!c || (c.u === u && c.n < 3)));
  const zoneHasEmpty = () => g.cells.some((c, j) => inZone(j) && !c);
  g.odds = (p) => withP(p == null ? cp : p, () => { const o = CFG.luckOdds[g.rl].slice(), s = Math.min(P('odds'), o[0] - 0.3); o[0] -= s; o[2] += s * 0.75; o[3] += s * 0.2; o[4] += s * 0.05; return o; });
  g.rlCost = (p) => withP(p == null ? cp : p, () => CFG.luckCost[g.rl]);
  g.canRL = (p) => withP(p == null ? cp : p, () => !g.over && g.rl < CFG.luckCost.length && g.coins >= g.rlCost());
  g.upRL = (p) => withP(p == null ? cp : p, () => { if (!g.canRL()) return false; g.coins -= g.rlCost(); g.rl++; return true; });
  g.canRecruit = (p) => withP(p == null ? cp : p, () => g.coins >= g.cost && g.cells.some((c, j) => inZone(j) && (!c || c.n < 3)) && !g.over);
  g.recruit = (p) => withP(p == null ? cp : p, () => {
    if (g.coins < g.cost || g.over) return -1;
    const o = g.odds(), r = rnd(); let t = 0, acc = 0;
    for (; t < 4; t++) { acc += o[t]; if (r < acc) break; }
    const u = randomOfTier(t);
    const i = placeUnit(u);
    if (i < 0) return -1;
    g.coins -= g.cost; g.cost += CFG.recruitStep;
    return i;
  });
  // roulette: k 0 = Rare, 1 = Epic, 2 = Legendary. returns cell index, -1 lost, -2 cannot
  g.rouletteP = (k, p) => withP(p == null ? cp : p, () => Math.min(0.95, CFG.roulette[k].p + g.luck));
  g.canRoulette = (k, p) => withP(p == null ? cp : p, () => !g.over && g.gems >= CFG.roulette[k].cost && zoneHasEmpty() && UNITS.some(u => u.tier === CFG.roulette[k].t && owns(u.id)));
  g.roulette = (k, p) => withP(p == null ? cp : p, () => {
    if (!g.canRoulette(k)) return -2;
    g.gems -= CFG.roulette[k].cost;
    if (rnd() >= g.rouletteP(k)) return -1;
    return placeUnit(randomOfTier(CFG.roulette[k].t));
  });
  g.canMerge = i => withP(modOf(i), () => { const c = g.cells[i]; return !!c && c.n === 3 && UNITS[c.u].tier < 4 && UNITS.some(u => u.tier === NEXT_TIER(UNITS[c.u].tier) && owns(u.id)); });
  g.merge = i => withP(modOf(i), () => {
    if (!g.canMerge(i)) return -1;
    const t = UNITS[g.cells[i]!.u].tier;
    g.cells[i] = null;
    return placeUnit(randomOfTier(NEXT_TIER(t)));
  });
  g.count = (id, p) => withP(p == null ? cp : p, () => g.cells.reduce((a, c, j) => a + (inZone(j) && c && c.u === UIDX(id) ? c.n : 0), 0));
  g.mythics = (p) => withP(p == null ? cp : p, () => g.cells.reduce((a, c, j) => a + (inZone(j) && c && UNITS[c.u].tier === MYTH && !UNITS[c.u].summon ? c.n : 0), 0));
  // growing Mythic: merge two ink pieces when their sizes add up to 3 or less
  g.inkPartner = i => { const c = g.cells[i]; if (!c || !UNITS[c.u].grow) return -1; const s = UNITS[c.u].grow; return g.cells.findIndex((d, j) => j !== i && modOf(j) === modOf(i) && d && UNITS[d.u].grow && UNITS[d.u].grow! + s! <= 3); };
  g.inkMerge = i => { const j = g.inkPartner(i); if (j < 0 || g.over) return -1; const s = UNITS[g.cells[i]!.u].grow! + UNITS[g.cells[j]!.u].grow!; g.cells[j] = null; const c = g.cells[i]; c!.u = UIDX('ink' + s); c!.mana = 0; c!.actCd = 0; g.fx.push({ k: 'inkgrow', x: cellCenter(i)[0], y: cellCenter(i)[1], s, t: 1, d: 1 }); g.events.push('grow:' + s); return i; };
  // tap-to-use skills (Spawn Inkling, Draw Sword): gauge must be full and the cooldown over
  g.empCost = (c, A) => A.k === 'levelup' ? UNITS[c.u].gl!.cost : empCost(c, A);
  g.glChance = c => glChance(c);
  g.canAct = i => withP(modOf(i), () => { const c = g.cells[i]; if (!c || g.over || g.breakT) return false; const A = UNITS[c.u].act; if (!A) return false;
    if (A.k === 'empower') return (c.pw || 0) < A.max && g.gems >= empCost(c, A);
    if (A.k === 'levelup') { const gl = UNITS[c.u].gl; return (c.pw || 0) < gl!.max - 1 && g.gems >= gl!.cost; }
    if ((c.actCd || 0) > 0 || (!A.free && c.mana < 100)) return false; return A.k !== 'spawn' || zoneHasEmpty(); });
  g.act = i => withP(modOf(i), () => {
    if (!g.canAct(i)) return -1;
    const c = g.cells[i], u = UNITS[c!.u], A = u.act, [cx, cy] = cellCenter(i);
    if (EXT.acts[A!.k]) { if (!A!.free) c!.mana = 0; if (A!.cd) c!.actCd = A!.cd; EXT.acts[A!.k]({ g, u, c: c!, U: A!, A, i, dmg: u.dmg * g.cellMult(c!, u), cx, cy, near, hit, live: () => g.enemies.filter(e => e.hp > 0), pathPos, rnd }); return i; }
    if (A!.k === 'levelup') {
      const gl = u.gl, ok = rnd() < glChance(c!);
      g.gems -= gl!.cost;
      if (ok) { c!.pw = (c!.pw || 0) + 1; g.events.push('glup:' + i + ':' + (c!.pw + 1)); }
      else { const was = (c!.pw || 0) + 1; c!.pw = 0; g.events.push('glfail:' + i + ':' + was); }
      return i;
    }
    if (A!.k === 'empower') {
      g.gems -= empCost(c, A); c!.pw = (c!.pw || 0) + 1;
      g.fx.push({ k: 'ulttxt', n: 'Empowered Lv ' + c!.pw, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: '#c084ff' }); g.flash = Math.max(g.flash, 0.12);
      return i;
    }
    if (!A!.free) c!.mana = 0; c!.actCd = A!.cd;
    if (A!.free) {
      const dmg = u.dmg * g.cellMult(c!, u), live = g.enemies.filter(e => e.hp > 0);
      if (A!.k === 'dive') for (const e of live) { if (!e.boss) e.d = Math.max(0, e.d - A!.push); slowE(e, A!.f, A!.t); }
      if (A!.k === 'freeze') for (const e of live) e.stunT = Math.max(e.stunT || 0, e.boss ? A!.s / 2 : A!.s);
      if (A!.k === 'flare') for (const e of live) hit(e, dmg * A!.m, u);
      if (A!.k === 'strike' && live.length) { const t = live.reduce((a, b) => b.hp > a.hp ? b : a); const [x, y] = pathPos(t.d); hit(t, dmg * A!.m, u, A!.s); g.fx.push({ k: 'ult_cuts', pts: [[x - 10, y - 260], [x, y]], col: '150,215,255', bolt: 1, t: 0.8, d: 0.8 }); }
      g.fx.push({ k: 'ulttxt', n: A!.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color });
      g.shake = Math.max(g.shake || 0, A!.k === 'freeze' ? 0.5 : 0.3); g.flash = Math.max(g.flash, A!.k === 'flare' ? 0.35 : 0.2);
      return i;
    }
    if (A!.k === 'spawn') {
      const empty = g.cells.map((d, j) => d || !inZone(j) ? -1 : j).filter(j => j >= 0), nb = empty.filter(j => neigh(i).includes(j)), j = (nb.length ? nb : empty)[0];
      g.cells[j] = { u: UIDX('inkling'), n: 1, cd: 0.3, atkT: 0, ang: 0, sp: 0, mana: 0, hits: 0, ultT: 0 };
      const [x2, y2] = cellCenter(j); g.fx.push({ k: 'inkspawn', x1: cx, y1: cy, x2, y2, t: 1, d: 1 }); g.fx.push({ k: 'ulttxt', n: A!.n, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color }); g.shake = 0.3;
      return j;
    }
    if (A!.k === 'draw') {
      let r = rnd(), k = 0; while (k < SWORDS.length - 1 && r >= SWORDS[k].p) { r -= SWORDS[k].p; k++; }
      c!.sword = k; const S = SWORDS[k];
      g.fx.push({ k: 'swordraw', x: cx, y: cy, col: S.col, tier: k, t: 1.2, d: 1.2 }); g.fx.push({ k: 'ulttxt', n: S.n + '!', u: u.id, x: cx, y: cy - 34, t: 1.6, d: 1.6, c: S.col });
      if (k >= 2) { g.shake = 0.35; g.flash = k === 3 ? 0.4 : 0.2; } g.events.push('sword:' + k);
      return i;
    }
    return -1;
  });
  g.canCraft = (r, p) => withP(p == null ? cp : p, () => owns(r.m) && !g.over && g.mythics() < MAX_MYTHIC && r.need.every(id => g.count(id) > 0));
  g.craft = (r, p) => withP(p == null ? cp : p, () => {
    if (!g.canCraft(r)) return -1;
    for (const id of r.need) {
      const i = g.cells.findIndex((c, j) => inZone(j) && c && c.u === UIDX(id));
      if (--g.cells[i]!.n <= 0) g.cells[i] = null;
    }
    return placeUnit(UIDX(r.m));
  });
  g.sell = i => withP(modOf(i), () => {
    const c = g.cells[i]; if (!c) return;
    const s = TIERS[UNITS[c.u].tier].sell;
    if (!s) return;
    g.coins += s.coins || 0; g.gems += s.gems || 0;
    if (--c.n <= 0) g.cells[i] = null;
  });
  g.swap = (i, j) => { if (modOf(i) !== modOf(j)) return; const a = g.cells[i]; g.cells[i] = g.cells[j]; g.cells[j] = a; };
  g.upCost = (k, p) => withP(p == null ? cp : p, () => k === 0 ? { coins: 40 + 30 * g.up[0] } : { gems: 2 + g.up[1] });
  g.canUp = (k, p) => withP(p == null ? cp : p, () => { const c = g.upCost(k); return k === 0 ? g.coins >= c.coins! : g.gems >= c.gems!; });
  g.upgrade = (k, p) => withP(p == null ? cp : p, () => {
    if (!g.canUp(k)) return false;
    const c = g.upCost(k);
    if (k === 0) g.coins -= c.coins!; else g.gems -= c.gems!;
    g.up[k]++; return true;
  });
  g.canBoost = () => false;   // the 2× Power button is gone; 'Battle cry' perk now gives flat damage instead
  g.boost = (p) => withP(p == null ? cp : p, () => { if (!g.canBoost()) return false; g.boostT = g.boostDur; g.boostCd = CFG.boostCd; return true; });
  // gift break (team): every 3 waves the battle pauses 20s and each player may send one Common, Rare or Epic to a teammate
  // team gift: one defender (not Mythic) to a teammate in every stretch of 20 waves, at any time
  g.giftLeft = p => TEAM && !g.over && g.giftUsed[p == null ? cp : p] !== g.nBrk;
  g.canGift = (i, to) => { const c = g.cells[i]; if (!TEAM || !c || g.over) return false; const p = modOf(i), u = UNITS[c.u]; if (!g.giftLeft(p) || to === p || to < 0 || to >= NP || u.tier >= MYTH || u.summon || u.grow) return false; return withP(to, () => hasRoom(c.u)); };
  g.gift = (i, to) => { if (!g.canGift(i, to)) return -1; const p = modOf(i), c = g.cells[i], u = c!.u; if (--c!.n <= 0) g.cells[i] = null; g.giftUsed[p] = g.nBrk; const j = withP(to, () => placeUnit(u)); const [x1, y1] = cellCenter(i), [x2, y2] = cellCenter(j); g.fx.push({ k: 'gift', x1, y1, x2, y2, u: UNITS[u].id, t: 1.2, d: 1.2 }); g.events.push('gift:' + p + ':' + to + ':' + UNITS[u].id); return j; };
  // strategy break every 20 waves: 4 minutes, enemies frozen. After waves 20, 40 and 60 each player picks a rarity once.
  g.pickOpts = () => g.breakT > 0 ? CFG.picks[g.breakAt] || null : null;
  g.pickPool = t => UNITS.map((u, i) => i).filter(i => UNITS[i].tier === t && !UNITS[i].summon && owns(UNITS[i].id));
  g.canPick = (k, p) => withP(p == null ? cp : p, () => { const o = g.pickOpts(); return !!(o && o[k] && !g.picked[cp] && !g.over && zoneHasEmpty() && g.pickPool(o[k][0]).length); });
  g.pick = (k, p, uid) => withP(p == null ? cp : p, () => {
    if (!g.canPick(k)) return -1;
    const [t, ch] = g.pickOpts()[k], pool = g.pickPool(t);
    let u: number | null = null;
    if (ch >= 1 && Number.isInteger(uid)) { if (!pool.includes(uid)) return -1; u = uid!; }
    g.picked[cp] = true;
    if (rnd() >= ch) { g.events.push('pick:' + cp + ':-'); return -2; }
    if (u == null) u = pool[Math.floor(rnd() * pool.length)];
    const j = placeUnit(u); g.events.push('pick:' + cp + ':' + UNITS[u!].id); return j;
  });
  g.setReady = p => { if (g.breakT > 0) g.ready[p == null ? cp : p] = true; return 1; };
  g.richB = () => Math.min(0.3 * (metas[cp].pk.rich || 0) / 3, Math.floor(g.coins / 100) * P('rich'));
  g.standB = () => g.enemies.length >= g.cap * 0.5 ? P('stand') : 0;
  g.unitMult = u => (1 + CFG.upPct * g.up[u.tier < 2 ? 0 : 1]) * (1 + 0.015 * P('boost')) * (1 + CFG.lvPct * (ulv(u) - 1)) * (1 + P('train')) * (u.tier === MYTH ? 1 + P('myth') : 1)
    * (1 + (u.melee ? P('melee') : P('ranged')) + g.richB() + g.standB()) * (u.melee ? 1 + CFG.melee : 1);
  g.spChance = u => u.sp!.c! * (ulv(u) >= 5 ? 1.5 : 1);
  g.spPower = u => ulv(u) >= 10 ? 2 : 1;

  function stackKill(c, u) {
    if (c.tf) return;
    c.st = (c.st || 0) + 1;
    if (c.st >= u.stack.n) { c.tf = 1; const i = g.cells.indexOf(c), [x, y] = i >= 0 ? cellCenter(i) : [0, 0]; g.fx.push({ k: 'ulttxt', n: 'SAND KING!', u: u.id, x, y: y - 34, t: 2.2, d: 2.2, c: '#f2b705' }); g.shake = 0.6; g.flash = 0.45; g.events.push('transform'); refreshAuras(); }
  }
  function hit(e: Enemy, dmg: number, u: Unit | Partial<Unit>, st?: any) {
    if (e.brkT! > 0) dmg *= 1 + e.brk;
    if (g.aura.brk) dmg *= 1 + g.aura.brk;
    if (e.boss && u.boss) dmg *= 1 + u.boss;
    dmg *= dmgThrough(u.dt, e.cls, e.boss, g.aura.pen + (e.soakT > 0 ? e.soak : 0));
    if (u.soak) { e.soak = Math.max(e.soakT > 0 ? e.soak : 0, u.soak[0]); e.soakT = u.soak[1]; }
    if (u.pct) dmg += e.hp * u.pct;
    if (e.boss) dmg *= 1 + P('bossdmg');
    const crc = P('crit') + g.aura.crit;
    if (dmg > 0 && crc && rnd!() < crc) { dmg *= 2; if (rnd!() < 0.3) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'crit', x, y, t: 0.5, d: 0.5 }); } }
    e.hp -= dmg; e.hitT = 0.12;
    if (u.stack && g.src && e.hp <= 0 && e.hp + dmg > 0) stackKill(g.src, u);
    const B = u.burn || (u.pas && u.pas.k === 'burn' ? [u.pas.v, u.pas.t] : null);
    if (B && dmg > 0) { e.burnD = Math.max(e.burnT! > 0 ? e.burnD : 0, dmg * B[0]); e.burnT = B[1]; }
    if (u.brk) { e.brk = Math.max(e.brk || 0, u.brk[0]); e.brkT = u.brk[1]; }
    if (u.slow) slowE(e, u.slow[0], u.slow[1]);
    const sx = 1 + P('stunx');
    if (u.stun && !e.boss && rnd!() < u.stun[0]) stunE(e, u.stun[1] * sx);
    if (st) stunE(e, (e.boss ? st * 0.3 : st) * sx);
  }
  // slow: f = speed multiplier (bosses feel half of it). stun: raider stops. A fresh status shows a frost or lightning hit.
  function slowE(e, f, t) {
    if (e.boss) f = 1 - (1 - f) * 0.5;
    const fresh = e.slowT <= 0.05;
    e.slowF = Math.min(fresh ? 1 : e.slowF, f); e.slowT = Math.max(e.slowT, t);
    if (fresh && g.fx.length < 160) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'frosthit', x, y, t: 0.4, d: 0.4 }); }
  }
  function stunE(e, t) {
    if (!(t > 0)) return;
    const fresh = e.stunT <= 0.05;
    e.stunT = Math.max(e.stunT, t);
    if (fresh && g.fx.length < 160) { const [x, y] = pathPos(e.d); g.fx.push({ k: 'stunhit', x, y, t: 0.35, d: 0.35 }); }
  }
  const live = () => g.enemies.filter(e => e.hp > 0);
  const near = (x, y, r) => live().filter(e => { const [a, b] = pathPos(e.d); return (a - x) ** 2 + (b - y) ** 2 <= r * r; });
  function area(x: number, y: number, r: number, dmg: number, u: Unit, st?: any) { for (const e of near(x, y, r)) hit(e, dmg, u, st); }
  function chain(first: Enemy, n: number, dmg: number, f0: number, u: Unit, col?: string) {
    let px, py; [px, py] = pathPos(first.d);
    const done = new Set([first]); let f = 1;
    for (let k = 1; k < n; k++) {
      let nx: Enemy | null = null, nd = 90 * 90;
      for (const e of live()) {
        if (done.has(e)) continue;
        const [x, y] = pathPos(e.d), dd = (x - px) ** 2 + (y - py) ** 2;
        if (dd < nd) { nd = dd; nx = e; }
      }
      if (!nx) break;
      f *= f0; done.add(nx); hit(nx, dmg * f, u);
      const [x, y] = pathPos(nx.d);
      g.fx.push({ k: 'arc', x1: px, y1: py, x2: x, y2: y, c: col, t: 0.18, d: 0.18 });
      px = x; py = y;
    }
  }
  function shot(u: Unit, cx: number, cy: number, e: Enemy, big?: boolean) {
    const [x, y] = pathPos(e.d);
    if (u.melee) g.fx.push({ k: 'slash', u: u.id, tier: u.tier, x, y, ang: Math.atan2(y - cy, x - cx), t: u.tier >= 3 ? 0.3 : 0.22, d: u.tier >= 3 ? 0.3 : 0.22, big });
    else { const gun = u.proj === 'bullet' || u.proj === 'heavy', dur = gun ? 0.12 : big ? 0.4 : 0.26; g.fx.push({ k: 'proj', p: u.proj, x1: cx, y1: cy - 8, x2: x, y2: y, e, t: dur, d: dur, big }); if (gun) g.fx.push({ k: 'muzzle', x: cx + Math.cos(Math.atan2(y - cy, x - cx)) * 14, y: cy - 10, ang: Math.atan2(y - cy, x - cx), big: u.proj === 'heavy', t: 0.14, d: 0.14 }); }
  }
  function special(u, c, cx, cy, best, dmg) {
    const s = u.sp, m = (s.m || 1) * g.spPower(u) * (1 + P('spdmg'));
    const [tx, ty] = pathPos(best.d);
    c.sp = 0.6;
    g.fx.push({ k: 'sptxt', n: s.n, u: u.id, x: cx, y: cy - 30, t: 0.9, d: 0.9, c: TIERS[u.tier].color });
    switch (s.k) {
      case 'multi': {
        const list = near(cx, cy, u.range).sort((a, b) => b.d - a.d).slice(0, s.cnt);
        for (const e of list) { hit(e, dmg * m, u); shot(u, cx, cy, e, true); }
        break;
      }
      case 'swords': {
        const list = near(cx, cy, u.range + 70).sort((a, b) => b.d - a.d).slice(0, s.cnt), col = SWORDS[c.sword || 0].col;
        for (const e of list) { hit(e, dmg * m, u); const [x, y] = pathPos(e.d); g.fx.push({ k: 'proj', p: 'flysword', col, x1: cx, y1: cy - 14, x2: x, y2: y, e, t: 0.42, d: 0.42, big: true }); }
        break;
      }
      case 'big': hit(best, dmg * m, u, s.s); shot(u, cx, cy, best, true);
        if (u.id === 'storm') g.fx.push({ k: 'sky', x: tx, y: ty, t: 0.35, d: 0.35 });
        break;
      case 'area': area(tx, ty, s.r, dmg * m, u, s.s); g.fx.push({ k: 'burst', x: tx, y: ty, r: s.r, c: TIERS[u.tier].color, u: u.id, t: 0.45, d: 0.45 }); break;
      case 'flurry': for (let k = 0; k < s.cnt; k++) hit(best, dmg * m, u); g.fx.push({ k: 'flurry', x: tx, y: ty, t: 0.4, d: 0.4 }); break;
      case 'chain': hit(best, dmg * m, u); chain(best, s.cnt, dmg * m, 0.95, u, '#bfe9ff'); break;
      case 'coins': g.coins += s.v * g.spPower(u); g.fx.push({ k: 'coins', x: cx, y: cy, t: 0.8, d: 0.8, n: 6 }); break;
      case 'slowzone': for (const e of near(tx, ty, s.r)) { if (s.m) hit(e, dmg * m, u); slowE(e, s.f, s.t * g.spPower(u)); } g.fx.push({ k: u.id === 'lion' ? 'roar' : u.id === 'camel' ? 'sandstorm' : 'slowwave', x: tx, y: ty, r: s.r, t: 0.6, d: 0.6 }); if (u.id === 'lion' || u.id === 'camel') g.fx.push({ k: 'slowwave', x: tx, y: ty, r: s.r, t: 0.6, d: 0.6 }); break;
      case 'freeze': for (const e of near(tx, ty, s.r)) hit(e, 0, u, s.s * g.spPower(u)); g.fx.push({ k: u.id === 'lion' ? 'roar' : u.id === 'clock' ? 'chime' : u.id === 'speaker' ? 'sonicring' : 'sandstorm', x: tx, y: ty, r: s.r, t: 0.6, d: 0.6 }); break;
      case 'shower': {
        const list = near(cx, cy, u.range);
        for (let k = 0; k < s.cnt && list.length; k++) {
          const e = list[Math.floor(rnd!() * list.length)], [x, y] = pathPos(e.d);
          area(x, y, s.r, dmg * m, u, s.s); shot(u, cx, cy, e, true);
        }
        break;
      }
      case 'pct': hit(best, best.hp * s.p * g.spPower(u), { id: u.id }); g.fx.push({ k: 'charge', x1: cx, y1: cy, x2: tx, y2: ty, t: 0.35, d: 0.35 }); break;
    }
  }
  const neigh = i => { const k = i, r = Math.floor(k / COLS), q = k % COLS, out: number[] = []; if (q > 0) out.push(i - 1); if (q < COLS - 1) out.push(i + 1); if (r > 0) out.push(i - COLS); if (r < ROWS - 1) out.push(i + COLS); return out; };
  function refreshAuras() {
    const A = { fam: {}, famSpd: {}, all: 0, allSpd: 0, slowAll: 0, coin: 0, gauge: 0, brk: 0, pen: 0, crit: 0 };
    g.cells.forEach(c => { if (!c) return; const p0 = UNITS[c.u].pas; if (!p0) return; for (const p of [p0].concat(p0.x || [])) {
      if (p.k === 'pen') A.pen = Math.max(A.pen, p.v);
      if (p.k === 'crit') A.crit = Math.max(A.crit, p.v);
      if (p.k === 'fam') A.fam[p.fam] = Math.max(A.fam[p.fam] || 0, p.v);
      if (p.k === 'famspd') A.famSpd[p.fam] = Math.max(A.famSpd[p.fam] || 0, p.v);
      if (p.k === 'all') A.all = Math.max(A.all, p.v);
      if (p.k === 'allspd') A.allSpd = Math.max(A.allSpd, p.v);
      if (p.k === 'slowall') A.slowAll = Math.max(A.slowAll, p.v);
      if (p.k === 'fams') for (const f of p.fams) A.fam[f] = Math.max(A.fam[f] || 0, p.v);
      if (p.k === 'allbrk') A.brk = Math.max(A.brk, p.v);
      if (p.k === 'allgauge') A.gauge = Math.max(A.gauge, p.v);
      if (p.k === 'coin') A.coin = 1; } });
    if (g.cells.some(c => c && c.tf)) A.all += 0.05;
    g.cells.forEach((c, i) => { if (c) c.mid = isMid(i); });
    g.cells.forEach((c, i) => { if (!c) return; c.ward = neigh(i).some(j => g.cells[j] && UNITS[g.cells[j].u].pas && UNITS[g.cells[j].u].pas!.k === 'auraspd') ? 0.1 : 0; });
    g.cells.forEach((c, i) => { if (!c) return; c.rally = neigh(i).reduce((m, j) => { const q = g.cells[j] && UNITS[g.cells[j].u].pas; return q && q.k === 'aura' ? Math.max(m, q.v) : m; }, 0); });
    g.aura = A;
  }
  g.buffV = () => g.buffs.reduce((a, b) => a + b.v, 0);
  g.cellMult = (c, u) => g.unitMult(u) * (u.stack ? (1 + u.stack.per! * Math.min(c.st || 0, u.stack.n)) * (c.tf ? u.stack.tf : 1) : 1) * (u.gl ? u.gl.mul[Math.min(u.gl.max - 1, c.pw || 0)] : 1 + 0.3 * (c.pw || 0)) * (1 + (c.mid ? 0.1 : 0) + (c.rally || 0) + (g.aura.fam[u.fam] || 0) + g.aura.all + g.buffV() + (u.swords ? SWORDS[c.sword || 0].dmg : 0));
  g.cellRate = (c, u) => u.rate * c.n * (1 + (g.aura.famSpd[u.fam] || 0) + (c.ward || 0) + (g.aura.allSpd || 0) + (u.quick && c.qsT > 0 ? u.quick.v : 0));
  g.cellInfo = i => withP(modOf(i), () => g.cellInfo0(i));
  g.cellInfo0 = i => { const c = g.cells[i]; if (!c) return null; const u = UNITS[c.u], m = g.cellMult(c, u), dmg = u.dmg * m, rate = g.cellRate(c, u);
    const targets = u.chain ? u.chain * 0.6 : u.splash ? 2 : 1;
    return { dmg, rate, dps: dmg * rate, area: targets > 1, mult: m, rally: c.rally || 0, fam: g.aura.fam[u.fam] || 0, all: g.aura.all, buff: g.buffV(), spd: (g.aura.famSpd[u.fam] || 0) + (c.ward || 0) + (g.aura.allSpd || 0), mana: c.mana }; };
  function ultimate(u, c, cx, cy, best, dmg) {
    const U = u.ult, [tx, ty] = pathPos(best.d), myth = u.tier === MYTH;
    c.ultT = myth ? 1.2 : 0.8;
    g.fx.push({ k: 'ulttxt', n: U.n, u: u.id, x: cx, y: cy - 34, t: 1.4, d: 1.4, c: TIERS[u.tier].color });
    g.events.push('ult:' + U.n);
    if (myth) { g.shake = 0.45; g.flash = 0.35; } else if (u.tier === 4) g.shake = Math.max(g.shake, 0.22);
    switch (U.k) {
      case 'cuts': { const list = near(cx, cy, u.range + 30).sort((a, b) => b.d - a.d).slice(0, U.cnt); const pts = [[cx, cy]]; for (const e of list) { hit(e, dmg * U.m, u); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_cuts', pts, t: 0.8, d: 0.8 }); break; }
      case 'thunder': g.casts.push({ k: 'thunder', t: 2.2, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); g.fx.push({ k: 'ult_cloud', x: cx, y: cy, t: 2.4, d: 2.4 }); break;
      case 'roar': for (const e of near(cx, cy, u.range + 20)) slowE(e, 0.4, U.s); g.buffs.push({ v: U.buff, t: U.dur, d: U.dur }); g.fx.push({ k: 'ult_roar', x: cx, y: cy, r: u.range + 20, t: 1, d: 1 }); break;
      case 'barrage': g.casts.push({ k: 'barrage', t: 1.4, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); break;
      case 'flame': g.casts.push({ k: 'flame', t: U.dur, d: U.dur, tick: 0, cx, cy: cy - 10, ang: Math.atan2(ty - cy, tx - cx), r: u.range, dmg: dmg * U.m, u, cell: c }); break;
      case 'crescent': for (const e of near(tx, ty, U.r)) { hit(e, dmg * U.m, u); hit(e, e.hp * (e.boss ? U.p * 0.5 : U.p), { id: u.id }); } g.fx.push({ k: 'ult_crescent', x: tx, y: ty, x0: cx, y0: cy, r: U.r, t: 1.1, d: 1.1 }); break;
      case 'stars': { const list = near(cx, cy, u.range + 40); const tg: Enemy[] = []; for (let k = 0; k < U.cnt && list.length; k++) tg.push(list[Math.floor(rnd!() * list.length)]); g.casts.push({ k: 'stars', t: 1.8, tick: 0.5, list: tg, dmg: dmg * U.m, u }); g.fx.push({ k: 'ult_map', x: cx, y: cy, pts: tg.map(e => pathPos(e.d)), t: 1.8, d: 1.8 }); break; }
      case 'tornado': g.casts.push({ k: 'tornado', t: U.dur, d: U.dur, tick: 0, pos: best.d, dmg: dmg * U.m, u }); break;
      case 'timestop': for (const e of live()) stunE(e, e.boss ? U.s * 0.5 : U.s); g.tstopT = U.s; g.coins += 25; g.fx.push({ k: 'coins', x: cx, y: cy, t: 1.2, d: 1.2, n: 10 }); break;
      case 'volley': g.casts.push({ k: 'volley', t: 1.3, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); break;
      case 'deadeye': { const L = near(cx, cy, u.range + 60); if (L.length) { const e = L.sort((p, q) => q.hp - p.hp)[0], [x, y] = pathPos(e.d); hit(e, dmg * U.m, u); g.fx.push({ k: 'ult_beam', x: cx, y: cy - 10, ang: Math.atan2(y - cy + 10, x - cx), len: Math.hypot(x - cx, y - cy + 10), col: '255,120,90', t: 0.6, d: 0.6 }); g.fx.push({ k: 'burst', x, y, r: 40, c: '#ff8a5a', u: 'rifle', t: 0.5, d: 0.5 }); g.shake = Math.max(g.shake, 0.3); } break; }
      case 'beam': { const ang = Math.atan2(ty - cy, tx - cx), ex = cx + Math.cos(ang) * 600, ey = cy + Math.sin(ang) * 600; for (const e of live()) { const [x, y] = pathPos(e.d), L2 = (ex - cx) ** 2 + (ey - cy) ** 2, q = Math.max(0, Math.min(1, ((x - cx) * (ex - cx) + (y - cy) * (ey - cy)) / L2)), px = cx + q * (ex - cx), py = cy + q * (ey - cy); if ((x - px) ** 2 + (y - py) ** 2 < 24 * 24) hit(e, dmg * U.m, u); } g.fx.push({ k: 'ult_beam', x: cx, y: cy - 10, ang, t: 0.8, d: 0.8 }); break; }
      case 'pounce': { const list = near(cx, cy, u.range + 40).sort((a, b) => b.d - a.d).slice(0, U.cnt); const pts = [[cx, cy]]; for (const e of list) { hit(e, dmg * U.m, u); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_cuts', pts, col: '255,190,120', claw: 1, t: 0.8, d: 0.8 }); break; }
      case 'bluescreen': { const L = near(cx, cy, u.range + 30); for (const e of L) hit(e, dmg * U.m, u, U.s); g.fx.push({ k: 'ult_screen', x: cx, y: cy, r: u.range + 30, pts: L.map(e => pathPos(e.d)), t: 1.1, d: 1.1 }); break; }
      case 'flood': { const L = near(cx, cy, u.range + 40); for (const e of L) { hit(e, dmg * U.m, u); slowE(e, 0.5, 3); if (!e.boss) e.d = Math.max(0, e.d - U.push); } g.fx.push({ k: 'ult_flood', x: cx, y: cy, r: u.range + 40, pts: L.map(e => pathPos(e.d)), t: 1.3, d: 1.3 }); break; }
      case 'stomp': { const L = near(cx, cy, u.range + 30); for (const e of L) hit(e, dmg * U.m, u, U.s); g.fx.push({ k: 'ult_stomp', x: cx, y: cy, r: u.range + 30, t: 1, d: 1 }); g.shake = 0.7; break; }
      case 'virus': { const list = near(cx, cy, u.range + 50).sort((p, q) => q.d - p.d).slice(0, U.cnt); const pts = [[cx, cy - 10]]; for (const e of list) { hit(e, dmg * U.m, u, U.s); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_virus', pts, t: 1, d: 1 }); break; }
      case 'allhit': { for (const e of g.enemies) if (e.hp > 0) hit(e, dmg * U.m, u); g.shake = 0.6; g.flash = Math.max(g.flash, 0.3); break; }
      case 'bolts': { const list = near(cx, cy, u.range + 50).sort((p, q) => q.d - p.d).slice(0, U.cnt); const pts = [[cx, cy - 14]]; for (const e of list) { hit(e, dmg * U.m, u, U.s); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_cuts', pts, col: '150,215,255', bolt: 1, t: 0.9, d: 0.9 }); g.flash = Math.max(g.flash, 0.2); break; }
      case 'chop': { const list = near(cx, cy, u.range + 50).sort((p, q) => q.d - p.d).slice(0, U.cnt); const pts = [[cx, cy]]; for (const e of list) { hit(e, dmg * U.m, u); pts.push(pathPos(e.d)); } g.fx.push({ k: 'ult_chop', pts, t: 1, d: 1 }); break; }
      case 'orbital': g.casts.push({ k: 'orbital', t: 1.4, tick: 0.1, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, s: U.s, u }); break;
      case 'salvo': g.casts.push({ k: 'salvo', t: 1.3, tick: 0, left: U.cnt, cx, cy, r: u.range, dmg: dmg * U.m, u }); break;
      case 'spikes': { const L = near(cx, cy, u.range + 40); for (const e of L) hit(e, dmg * U.m, u, U.s); g.fx.push({ k: 'ult_spikes', pts: L.map(e => pathPos(e.d)), x: cx, y: cy, t: 0.9, d: 0.9 }); break; }
      case 'inferno': { for (const e of near(tx, ty, U.r)) hit(e, dmg * U.m, u); g.fx.push({ k: 'ult_inferno', x: tx, y: ty, x0: cx, y0: cy, r: U.r, t: 1.2, d: 1.2 }); break; }
      case 'nova': for (const e of live()) hit(e, dmg * U.m, u); g.fx.push({ k: 'ult_nova', x: cx, y: cy - 20, t: 1.4, d: 1.4 }); g.shake = 0.7; g.flash = 0.6; break;
      default: if (EXT.ults[U.k]) EXT.ults[U.k]({ g, u, c, U, dmg, cx, cy, tx, ty, best, near, hit, area, live, pathPos, rnd });
    }
  }
  function runCasts(dt) {
    const op = cp, om = curM;
    for (const s of g.casts) {
      if (s.p != null) { cp = s.p; curM = s.m; }
      s.t -= dt; s.tick -= dt;
      if (s.k === 'thunder' && s.tick <= 0 && s.left > 0) { s.tick = 0.33; const L = near(s.cx, s.cy, s.r + 40); if (L.length) { const e = L[Math.floor(rnd!() * L.length)], [x, y] = pathPos(e.d); area(x, y, 30, s.dmg, s.u, 0.3); s.left--; g.fx.push({ k: 'sky', x, y, t: 0.4, d: 0.4, big: 1 }); g.fx.push({ k: 'burst', x, y, r: 34, c: '#bfe9ff', u: 'storm', t: 0.4, d: 0.4 }); g.shake = Math.max(g.shake, 0.15); } }
      if (s.k === 'barrage' && s.tick <= 0 && s.left > 0) { s.tick = 0.22; const L = near(s.cx, s.cy, s.r); if (L.length) { const e = L[Math.floor(rnd!() * L.length)], [x, y] = pathPos(e.d); area(x, y, 50, s.dmg, <Unit><unknown>{ id: 'catapult', pas: { k: 'burn', v: 0.3, t: 2 } }); s.left--; g.fx.push({ k: 'proj', p: 'meteor', x1: s.cx, y1: s.cy - 10, x2: x, y2: y, e, t: 0.45, d: 0.45, big: 1, fire: 1 }); g.fx.push({ k: 'burst', x, y, r: 50, c: '#ff8a1f', u: 'fire', t: 0.5, d: 0.5 }); } }
      if (s.k === 'flame') { const L = near(s.cx, s.cy, s.r + 20); if (L.length) { const e = L.sort((a, b) => b.d - a.d)[0], [x, y] = pathPos(e.d); const want = Math.atan2(y - s.cy, x - s.cx); s.ang += Math.atan2(Math.sin(want - s.ang), Math.cos(want - s.ang)) * Math.min(1, dt * 4); }
        if (s.cell) s.cell.ang = s.ang, s.cell.atkT = 0.3;
        if (s.tick <= 0) { s.tick = 0.2; for (const e of near(s.cx, s.cy, s.r + 30)) { const [x, y] = pathPos(e.d), a = Math.atan2(y - s.cy, x - s.cx), da = Math.abs(Math.atan2(Math.sin(a - s.ang), Math.cos(a - s.ang))); if (da < 0.5) hit(e, s.dmg * 0.2, { id: 'dragon', pas: { k: 'burn', v: 0.4, t: 2 } }); } } }
      if (s.k === 'volley' && s.tick <= 0 && s.left > 0) { s.tick = 0.13; const L = near(s.cx, s.cy, s.r); if (L.length) { const e = L[Math.floor(rnd!() * L.length)], [x, y] = pathPos(e.d); hit(e, s.dmg, s.u); s.left--; g.fx.push({ k: 'proj', p: 'bullet', x1: s.cx + 6, y1: s.cy - 12, x2: x, y2: y, e, t: 0.12, d: 0.12, big: 1 }); g.fx.push({ k: 'muzzle', x: s.cx + 10, y: s.cy - 12, ang: Math.atan2(y - s.cy, x - s.cx), t: 0.12, d: 0.12 }); } }
      if (s.k === 'salvo' && s.tick <= 0 && s.left > 0) { s.tick = 0.26; const L = near(s.cx, s.cy, s.r); if (L.length) { const e = L.sort((a, b) => b.hp - a.hp)[0], [x, y] = pathPos(e.d); area(x, y, 55, s.dmg, s.u); s.left--; g.fx.push({ k: 'proj', p: 'ball', x1: s.cx, y1: s.cy - 10, x2: x, y2: y, e, t: 0.45, d: 0.45, big: 1 }); g.fx.push({ k: 'burst', x, y, r: 55, c: '#ffd98a', u: 'cannon', t: 0.5, d: 0.5 }); g.shake = Math.max(g.shake, 0.2); } }
      if (s.k === 'orbital' && s.tick <= 0 && s.left > 0) { s.tick = 0.28; const L = near(s.cx, s.cy, s.r + 20); if (L.length) { const e = L.sort((a, b) => b.hp - a.hp)[s.left % Math.min(2, L.length)], [x, y] = pathPos(e.d); area(x, y, 55, s.dmg, s.u, s.s); s.left--; g.fx.push({ k: 'ult_orbit', x, y, t: 0.6, d: 0.6 }); g.fx.push({ k: 'burst', x, y, r: 55, c: '#8fe3ff', u: 'sat', t: 0.5, d: 0.5 }); g.shake = Math.max(g.shake, 0.2); } }
      if (s.k === 'stars' && s.tick <= 0 && s.list.length) { s.tick = 0.14; const e = s.list.shift(), [x, y] = pathPos(e.d); area(x, y, 35, s.dmg, s.u); g.fx.push({ k: 'fallstar', x, y, t: 0.45, d: 0.45 }); }
      if (s.k === 'tornado') { s.pos -= 70 * dt; if (s.tick <= 0) { s.tick = 0.25; const [x, y] = pathPos(s.pos); for (const e of near(x, y, 46)) { hit(e, s.dmg * 0.25, s.u); slowE(e, 0.4, 1.5); } } }
    }
    cp = op; curM = om;
    g.casts = g.casts.filter(s => s.t > 0);
  }
  const SWU = {};
  const swordUnit = (u, k) => SWU[k] || (SWU[k] = Object.assign({}, u, SWORDS[k].slow ? { slow: SWORDS[k].slow } : {}, SWORDS[k].splash ? { splash: SWORDS[k].splash } : {}, SWORDS[k].burn ? { burn: SWORDS[k].burn } : {}));
  const MIDU = {};
  const midUnit = u => MIDU[u.id + (u.slow ? 's' : '') + (u.splash || '')] || (MIDU[u.id + (u.slow ? 's' : '') + (u.splash || '')] = Object.assign({}, u, { range: Math.round(u.range * 1.3) }));
  function fire(c, i) {
    const u0 = UNITS[c.u], u1 = u0.swords ? swordUnit(u0, c.sword || 0) : u0.stack && c.tf ? u0.tfU : u0.gl ? u0.glU![glStage(c.pw)] : u0, u = isMid(i) ? midUnit(u1) : u1;
    const [cx, cy] = cellCenter(i);
    let best: Enemy | null = null, bd = -1;
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      const [x, y] = pathPos(e.d);
      if ((x - cx) ** 2 + (y - cy) ** 2 <= u.range * u.range && e.d > bd) { bd = e.d; best = e; }
    }
    if (!best) return false;
    let dmg = u.dmg * g.cellMult(c, u);
    const [tx, ty] = pathPos(best.d);
    c.atkT = u.melee ? 0.25 : 0.18; c.ang = Math.atan2(ty - cy, tx - cx);
    c.hits++;
    const P2 = u.pas;
    const SW = u0.swords ? SWORDS[c.sword || 0] : null;
    if (SW && SW.crit && rnd!() < SW.crit[0]) { dmg *= SW.crit[1]; g.fx.push({ k: 'crit', x: tx, y: ty, t: 0.5, d: 0.5, c: SW.col }); }
    if (P2 && ((P2.k === 'crit' && c.hits % P2.every === 0) || (P2.k === 'critc' && rnd!() < P2.c))) { dmg *= P2.m; g.fx.push({ k: 'crit', x: tx, y: ty, t: 0.5, d: 0.5, c: TIERS[u.tier].color }); }
    if (u.coin && rnd!() < u.coin[0]) { g.coins += u.coin[1]; g.fx.push({ k: 'coins', x: cx, y: cy, t: 0.6, d: 0.6, n: 1 }); }
    shot(u, cx, cy, best, false);
    if (u.splash) {
      area(tx, ty, u.splash, dmg * 0.6, u); hit(best, dmg * 0.4, u);
    } else if (u.chain) {
      hit(best, dmg, u); chain(best, u.chain, dmg, 0.85, u, u.id === 'clock' || u.id === 'astro' ? '#f2b705' : '#bfe9ff');
    } else hit(best, dmg, u);
    if (rnd!() < g.spChance(u)) special(u, c, cx, cy, best, dmg);
    if (u.act && !u.act.free && u.act.g) c.mana = Math.min(100, c.mana + u.act.g * (1 + P('gauge') + (g.aura.gauge || 0)));
    if (u.ult) { c.mana += u.ult.g * (ulv(u) >= 10 ? 1.25 : 1) * (1 + P('gauge') + (g.aura.gauge || 0)); if (c.mana >= 100) { c.mana = 0; const nc = g.casts.length; ultimate(u, c, cx, cy, best, u.dmg * g.cellMult(c, u)); for (let k = nc; k < g.casts.length; k++) { g.casts[k].p = cp; g.casts[k].m = curM; } } }
    return true;
  }

  // doom bosses: every few seconds each player's zone gets one red-marked tile (stronger defenders are marked more often).
  // After 3 seconds whatever stands on a marked tile is destroyed. Move it to an empty tile or sell it in time.
  function markTile(p) {
    const opts = zoneCells(p).filter(i => g.cells[i] && !g.marks.some(m => m.i === i));
    if (!opts.length) return;
    let tot = 0; const w = opts.map(i => { const v = 1 + UNITS[g.cells[i]!.u].tier; tot += v; return v; });
    let r = rnd!() * tot, k = 0; while (k < w.length - 1 && r > w[k]) { r -= w[k]; k++; }
    g.marks.push({ i: opts[k], t: 4.5, d: 4.5 }); g.events.push('mark:' + p);   // 4.5 game seconds = 3 real seconds at the 1.5× base speed
  }
  function doomTick(dt) {
    if (g.enemies.some(e => e.boss && e.hp > 0)) { g.markT -= dt; if (g.markT <= 0) { g.markT = L.doom!; for (let p = 0; p < NP; p++) markTile(p); } } else g.markT = 2.5;
    for (const m of g.marks) {
      m.t -= dt; if (m.t > 0) continue;
      const c = g.cells[m.i], [x, y] = cellCenter(m.i);
      if (c) { g.events.push('doom:' + modOf(m.i) + ':' + UNITS[c.u].id); g.cells[m.i] = null; g.fx.push({ k: 'doomblast', x, y, t: 0.8, d: 0.8 }); g.shake = Math.max(g.shake, 0.35); }
      else { g.fx.push({ k: 'doommiss', x, y, t: 0.5, d: 0.5 }); g.events.push('dodge:' + modOf(m.i)); }
    }
    g.marks = g.marks.filter(m => m.t > 0);
  }
  // between waves: every 20th wave is followed by a 4-minute strategy break
  function nextWave() {
    if (g.wave % CFG.breakEvery === 0 && g.breakAt !== g.wave && g.wave < L.waves) { g.breakAt = g.wave; g.nBrk++; g.breakT = CFG.breakTime; g.picked = Array(NP).fill(false); g.ready = Array(NP).fill(false); g.events.push('break'); return; }
    startWave();
  }
  function moveEnemies(dt) {
    for (const e of g.enemies) {
      if (e.dead) continue;
      if (e.hitT > 0) e.hitT -= dt;
      if (e.brkT! > 0) e.brkT! -= dt;
      if (e.soakT > 0) e.soakT -= dt;
      if (e.burnT! > 0) { e.burnT! -= dt; e.hp -= e.burnD * dt; }
      if (e.slowT > 0) e.slowT -= dt;
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      let s = e.spd * (1 - g.aura.slowAll) * (1 - Pmax('slow'));
      if (e.slowT > 0) s *= e.slowF; else e.slowF = 1;
      e.d += s * dt;
    }
  }
  function fireAll(dt) {
    g.cells.forEach((c, i) => {
      if (!c) return;
      if (c.ultT > 0) c.ultT -= dt;
      if (c.actCd! > 0) c.actCd! -= dt;
      if (c.atkT > 0) c.atkT -= dt;
      if (c.sp > 0) c.sp -= dt;
      c.cd -= dt;
      const u = UNITS[c.u], op = cp, om = curM; cp = curM = modOf(i);
      g.src = c; while (c.cd <= 0) { if (!fire(c, i)) { c.cd = 0; break; } c.cd += 1 / g.cellRate(c, u); } g.src = null;
      cp = op; curM = om;
    });
  }
  // a guest's copy: moves and shoots for smooth pictures, the host's snapshots decide everything else
  function mirrorStep(dt) {
    moveEnemies(dt); runCasts(dt); fireAll(dt);
    for (const m of g.marks) { m.t -= dt; if (m.t <= 0 && !m.fired) { m.fired = true; const [x, y] = cellCenter(m.i); g.fx.push({ k: g.cells[m.i] ? 'doomblast' : 'doommiss', x, y, t: 0.8, d: 0.8 }); if (!g.cells[m.i]) g.events.push('dodge:' + modOf(m.i)); } }
    for (const e of g.enemies) if (e.hp <= 0 && !e.dead) { e.dead = true; if (e.boss) { g.events.push('bossdown'); if (e.kind === STONE.kind) g.events.push('stoneboss'); } const [x, y] = pathPos(e.d); g.fx.push({ k: 'pop', x, y, t: 0.35, d: 0.35, boss: e.boss, kind: e.kind }); }
    for (const f of g.fx) f.t! -= dt;
    g.fx = g.fx.filter(f => f.t! > 0);
  }
  g.update = dt => {
    if (g.over) return;
    g.t += dt;
    if (g.breakT > 0) { g.breakT -= dt; if (g.mirror) g.breakT = Math.max(0.01, g.breakT); else if (g.breakT <= 0 || (g.ready.length && g.ready.every(Boolean))) { g.breakT = 0; startWave(); } for (const f of g.fx) f.t! -= dt; g.fx = g.fx.filter(f => f.t! > 0); return; }
    for (const S of g.pl) { if (S.boostT > 0) S.boostT -= dt; if (S.boostCd > 0) S.boostCd -= dt; }
    if (g.shake > 0) g.shake -= dt; if (g.flash > 0) g.flash -= dt; if (g.tstopT > 0) g.tstopT -= dt;
    for (const b of g.buffs) b.t -= dt; g.buffs = g.buffs.filter(b => b.t > 0);
    refreshAuras();
    if (g.mirror) { mirrorStep(dt); return; }
    if (g.wave === 0) startWave();
    const boss = g.enemies.find(e => e.boss);
    if (isBoss(L, g.wave)) {
      if (boss) {
        g.bossT -= dt;
        if (g.bossT <= 0) { g.over = true; g.reason = 'The boss was not defeated in time'; return; }
      } else {
        if (g.wave >= L.waves) { g.over = true; g.won = true; return; }
        g.waveT += dt;
        if (g.waveT > 3) nextWave();
      }
    } else {
      g.waveT += dt;
      if (g.spawnLeft > 0) {
        g.spawnT -= dt;
        while (g.spawnLeft > 0 && g.spawnT <= 0) {
          const hp = hpFor(g.wave);
          const rock = g.wave >= 4 && rnd() < (isStoneWave(g.wave) ? STONE.wave : STONE.p[li]);
          const e: Enemy = { id: g.eidN = (g.eidN || 0) + 1, d: 0, hp, max: hp, boss: false, spd: (52 + Math.min(g.wave, 30) * 0.6) * L.spd * (rock ? STONE.spd : 1), slowT: 0, slowF: 1, stunT: 0, kind: rock ? STONE.kind : Math.floor((g.wave - 1) / 10) % 4, v: rnd() < 0.5 ? 0 : 1, hitT: 0 };
          e.cls = rock ? 'r' : FOE_CLASS[li][e.kind][e.v];
          if (!rock && g.wave >= SPLIT.from && rnd() < SPLIT.p[li]) { e.split = 1; if (!g.splitSeen) { g.splitSeen = 1; g.events.push('split'); } }
          g.enemies.push(e);
          g.spawnLeft--; g.spawnT += CFG.spawnGap;
        }
      }
      if (g.waveT >= CFG.waveTime) nextWave();
    }
    moveEnemies(dt);
    runCasts(dt);
    if (L.doom) doomTick(dt);
    g.cells.forEach((c, i) => {
      if (!c) return;
      if (c.ultT > 0) c.ultT -= dt;
      if (c.actCd! > 0) c.actCd! -= dt;
      const uq = UNITS[c.u].quick;
      if (uq) { c.qs = (c.qs == null ? uq.every : c.qs) - dt; if (c.qs <= 0) { c.qs += uq.every; c.qsT = uq.dur; const [qx, qy] = cellCenter(i); g.fx.push({ k: 'sptxt', n: uq.n, u: UNITS[c.u].id, x: qx, y: qy - 30, t: 1, d: 1, c: '#7cff9b' }); } if (c.qsT > 0) c.qsT -= dt; }
      if (c.atkT > 0) c.atkT -= dt;
      if (c.sp > 0) c.sp -= dt;
      c.cd -= dt;
      const u = UNITS[c.u], op = cp, om = curM; cp = curM = modOf(i);
      g.src = c;
      while (c.cd <= 0) {
        if (!fire(c, i)) { c.cd = 0; break; }
        c.cd += 1 / g.cellRate(c, u);
      }
      g.src = null; cp = op; curM = om;
    });
    const alive: Enemy[] = [];
    for (const e of g.enemies) {
      if (e.hp > 0) { alive.push(e); continue; }
      g.kills++;
      if (e.split && !e.mini) for (const dd of [-5, 5]) alive.push({ id: g.eidN = (g.eidN || 0) + 1, d: Math.max(0, e.d + dd), hp: e.max * SPLIT.hp, max: e.max * SPLIT.hp, boss: false, spd: e.spd * SPLIT.spd, slowT: 0, slowF: 1, stunT: 0, kind: e.kind, v: e.v, cls: e.cls, hitT: 0.15, mini: 1 });
      if (e.boss) { each(() => { g.gems += 3 + g.li; g.coins += 40 + g.wave * 2; }); g.events.push('bossdown'); if (e.kind === STONE.kind) g.events.push('stoneboss'); }
      else if (!e.mini) each(() => { g.coins += CFG.killCoins + P('bounty') + g.aura.coin; });   // the two halves of a splitter pay nothing extra
      const [x, y] = pathPos(e.d);
      g.fx.push({ k: 'pop', x, y, t: 0.35, d: 0.35, boss: e.boss, kind: e.kind });
    }
    g.enemies = alive;
    if (g.enemies.length >= g.cap) { g.over = true; g.reason = 'Too many enemies on the road'; }
    for (const f of g.fx) f.t! -= dt;
    g.fx = g.fx.filter(f => f.t! > 0);
  };
  return g;
}
// ==CORE END==
/* defineUnit: add a character in one place. Fields:
   id, name, fam ('blade'|'shot'|'beast'|'elem'|'tech'|'myth'), tier (0 Common .. 4 Legendary, 5 Mythic), dmg, rate, range,
   melee | proj, splash, chain, stun:[chance,sec], slow:[pct,sec], burn:[frac,sec], sp:{special}, pas, ult, act,
   dmgType ('p' physical | 's' special | 'b' both), cc ('stun'|'slow'), price (stars), orbs (Mythic orb price),
   recipe: ['id','id','id'] (+ easy:true for easy Mythics). Returns the new unit. Art: without a drawing it uses the generic look,
   and in HD a file named units/<id>/<id>.png can replace it. */
function defineUnit(def: Partial<Unit> & { dmgType?: string; cc?: string; price?: number; recipe?: string[]; easy?: boolean }): Unit {
  if (UIDX(def.id) >= 0) throw new Error('Unit id already exists: ' + def.id);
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
/* Template (not active):
defineUnit({ id: 'sandmage', name: 'Sand Mage', fam: 'elem', tier: 3, dmg: 150, rate: 1.1, range: 170, proj: 'ember', splash: 40,
  dmgType: 's', price: 260, sp: { n: 'Dust Devil', c: 0.12, k: 'area', r: 70, m: 2, d: '2× whirl around the target' },
  ult: { n: 'Sandstorm', d: 'Every raider in reach is slowed 40% for 3s', g: 10, k: 'sandstorm' } });
EXT.ults.sandstorm = x => { for (const e of x.near(x.cx, x.cy, x.u.range + 40)) { x.hit(e, x.dmg * 2, x.u); e.slowT = 3; e.slowF = 0.6; } };
*/

export { H, P0, P1x, P1y, SIDES, PERIM, ROWS, GX, GY, CH, ZONE, MH, LOOP, W, COLS, CW, TEAMN, setLayout, NCELLS, modOf, zoneCells, isMid, enemyMod, TIERS, MYTH, FAMILIES, UNITS, RECIPES, SWORDS, ABIL, EXT, empCost, glStage, glChance, DMGTYPE, DT_NAME, CC, STONE, isStoneWave, SPLIT, FOE_CLASS, DEF, dmgThrough, UIDX_MAP, UIDX, MAX_MYTHIC, NEXT_TIER, STARTER, PRICE, LEVELS, CFG, PERKS, pathPos, ringPos, cellCenter, cellAt, isBoss, makeGame, defineUnit };
