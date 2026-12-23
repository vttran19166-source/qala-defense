/* The limits of every ability in plain words: how many raiders, how far, how long, how often, the most it can grow to, and what
   bosses feel. Worked out from the same numbers the battle uses, so they are right by themselves after a balance change.
   What a kind of ability does is in systems/Combat.ts and Upgrades.ts: when a rule changes there (a radius, a boss share), change it
   here too. tests/unit/limits.test.ts fails when an ability has no limits, so a new kind can't be forgotten. Pure: no DOM. */
import { AWAKE, FLOCK, CROWN, CW, INK_FULL, inkBonus, LB_BEASTS, LB_HAMMER } from './data';
import type { Unit } from './types';

const num = (v: number, d = 1) => String(+v.toFixed(d)), pct = (v: number) => num(v * 100) + '%', sec = (v: number) => num(v, 2) + 's';
/** board distance in tiles */
const tiles = (r: number) => { const n = num(r / CW); return n + (n === '1' ? ' tile' : ' tiles'); };
const many = (n: number, w = 'raider') => `${n} ${w}${n === 1 ? '' : 's'}`;
const around = (r: number) => `Area: ${tiles(r)} around, no maximum number`;
const stunHit = (s?: number) => s ? [`Stun ${sec(s)}, bosses ${sec(s * 0.3)}`] : [];
const stunHalf = (s: number) => `Stun ${sec(s)}, bosses ${sec(s / 2)}`;
const slow = (f: number, t: number) => `${pct(1 - f)} slower for ${sec(t)}, bosses ${pct((1 - f) / 2)}`;
const cool = (a: any) => a.cd ? [`Once every ${sec(a.cd)}`] : [];
const inReach = (u: Unit, extra: number) => `Reach: ${tiles(u.range + extra)} from its tile`;
const STACK = 'Same boost from another Mythic: half of it is added. A second copy adds nothing';
const NEAR = 'Only the 4 tiles touching it. Two of them: the strongest counts';

type Ab = Record<string, any>;
/** the attack itself: what every hit can do */
export function hitLimits(u: Unit): string[] {
  const o: string[] = [];
  if (u.splash) o.push(u.splashF != null ? `Area ${tiles(u.splash)} around: the others take ${pct(u.splashF)}` : `Area ${tiles(u.splash)} around: the others take 60%`);
  else if (u.chain) o.push(`${many(u.chain)} at most: jumps ${tiles(90)} at most, 15% weaker each jump`);
  else o.push('1 raider per hit');
  if (u.stun) o.push(`${pct(u.stun[0])} chance to stun ${sec(u.stun[1])}, never bosses`);
  if (u.slow) o.push(slow(u.slow[0], u.slow[1]));
  if (u.burn) o.push(`Burn ${pct(u.burn[0])} of the hit per second for ${sec(u.burn[1])}, does not stack`);
  if (u.brk) o.push(`Armor break +${pct(u.brk[0])} for ${sec(u.brk[1])}, does not stack`);
  if (u.soak) o.push(`Soak: -${pct(u.soak[0])} resistance for ${sec(u.soak[1])}, does not stack`);
  if (u.boss) o.push(`+${pct(u.boss)} against bosses`);
  if (u.bossPct) o.push(`Bosses: ${pct(u.bossPct[0])} of their current health per hit, +${num(u.bossPct[1] * 100, 2)}% per level`);
  if (u.pct) o.push(`${pct(u.pct)} of current health per hit, bosses ${pct(u.pct / 3)}`);
  if (u.penP) o.push(`Ignores ${pct(u.penP)} of Physical resistance`);
  if (u.penS) o.push(`Ignores ${pct(u.penS)} of Special resistance`);
  if (u.coin) o.push(`${pct(u.coin[0])} chance of ${u.coin[1]} coin${u.coin[1] > 1 ? 's' : ''} per hit`);
  if (u.drip) o.push(`${u.drip[1]} coins every ${sec(u.drip[0])}`);
  return o;
}

function skill(u: Unit, a: Ab): string[] {
  switch (a.k) {
    case 'area': return [around(a.r), ...stunHit(a.s)];
    case 'multi': return [many(a.cnt) + ' at most, 1 hit each'];
    case 'weakest': return [`${many(a.cnt)} plus 1 per falcon`, `Most: ${a.cnt + (u.lbOf ? FLOCK.apexMax : FLOCK.max)} raiders`];
    case 'big': return ['1 raider', ...stunHit(a.s)];
    case 'flurry': return [`${a.cnt} hits, all on 1 raider`];
    case 'slowzone': return [around(a.r), slow(a.f, a.t)];
    case 'freeze': return [around(a.r), ...stunHit(a.s)];
    case 'shower': return [`${a.cnt} impacts at random raiders in reach`, `Area ${tiles(a.r)} around each`, ...stunHit(a.s)];
    case 'coins': return [`${a.v} coins each time`];
    case 'pct': return [`${pct(a.p)} of current health, bosses ${pct(a.p * 0.3)}`, '1 raider'];
    case 'swordfall': return [`${a.cnt} swords, all on 1 raider`, `Raiders within ${tiles(a.r)} take ${pct(a.f)}`];
  }
  return [];
}
const BOOST: Record<string, (v: number) => string> = {
  all: v => `Whole team: +${pct(v)} damage`, allspd: v => `Whole team: +${pct(v)} attack speed`, allbrk: v => `All raiders: +${pct(v)} damage taken`,
  slowall: v => `All raiders: ${pct(v)} slower (all sources together: 60% at most)`, crit: v => `Whole team: +${pct(v)} double-damage chance`,
  pen: v => `Whole team ignores ${pct(v)} of Special resistance (all sources together: 90% at most)`, allgauge: v => `Whole team: ultimate gauge +${pct(v)}`
};
function passive(u: Unit, a: Ab): string[] {
  const o: string[] = [], extra = (a.x || []) as Ab[];
  const team = BOOST[a.k] && a.v != null;   // 'crit' is also a defender's own every-nth critical hit
  if (team) o.push(BOOST[a.k](a.v));
  switch (a.k) {
    case 'drill': o.push(`${pct(a.v)} chance of a second, plain strike (no crit, no gauge)`, 'Sword fighters only, also Mythics', NEAR); break;
    case 'penp': o.push(`Whole team: ignores ${pct(a.v)} of Physical resistance`, STACK, 'Does nothing while a shield is up'); break;
    case 'rope': o.push(`${u.rope!.n} raiders at most, within ${tiles(u.rope!.r)} of each other, for ${sec(u.rope!.t)}`, `The others take ${pct(u.rope!.f)} of the health the first one loses`, 'Only from defenders who strike 1 raider at a time', 'Shared damage is not shared again and stops at a shield'); break;
    case 'lamp': o.push(`1 ally: +${pct(a.v)} attack speed`, '1 light per player: a second Beacon Tower adds nothing'); break;
    case 'aura': o.push(`+${pct(a.v)} damage${a.fams ? ', Ranged and Tech only' : ''}`, NEAR); break;
    case 'auraspd': o.push('+10% attack speed', NEAR); break;
    case 'ntech': o.push(`+${pct(a.v)} damage, Tech only`, NEAR); break;
    case 'fams': o.push(`Whole team: ${(a.fams as string[]).map(f => ({ shot: 'Ranged', tech: 'Tech', blade: 'Blade', beast: 'Beast', elem: 'Creature' } as any)[f]).join(' and ')} +${pct(a.v)} damage`); break;
    case 'selfspd': o.push(`Only itself: +${pct(a.v)} attack speed`); break;
    case 'critc': o.push(`${pct(a.c)} chance, ${num(a.m)}× damage`); break;
    case 'crit': if (a.every) o.push(`Every ${a.every}th hit, ${num(a.m)}× damage`); break;
    case 'coinhit': o.push(`Every ${a.every[0]} hits: ${a.v[0]} coins. Best, at Lv 9: every ${a.every[3]} hits, ${a.v[3]} coins`); break;
    case 'crackhit': o.push(`Every ${a.every[0]} hits: +${pct(a.v[0])} damage taken for ${sec(a.t)}. Best, at Lv 9: every ${a.every[3]} hits, +${pct(a.v[3])}`); break;
    case 'burn': o.push(`Burn ${pct(a.v)} of the hit per second for ${sec(a.t)}, does not stack`); break;
    case 'execute': o.push(`Raiders below ${pct(a.hp || 0.2)} health: +${pct(a.v)} damage from everyone`); break;
    case 'coin': o.push('+1 coin per raider. A second one adds nothing'); break;
    case 'dividend': o.push(`${pct(a.v)} of your coins after every wave, no maximum`); break;
  }
  for (const x of extra) if (BOOST[x.k]) o.push(BOOST[x.k](x.v));
  if (team || a.k === 'fams') o.push(STACK);
  if (u.frenzy) o.push(`+${pct(u.frenzy.per)} speed per attack, ${pct(u.frenzy.per * u.frenzy.max)} at most`, `Lost after ${sec(u.frenzy.idle)} without a target`);
  if (u.slam) o.push(`Slam every ${u.slam.every} hits: ${tiles(u.slam.r)} around`, ...stunHit(u.slam.s));
  if (u.stack) o.push(`${u.stack.n} takedowns at most: +${pct(u.stack.n * u.stack.per!)} damage`, 'A raider counts when it falls within 3s of his hit', ...(u.lbOf ? [] : [`Then ${CROWN.hits} hits on bosses for the Crown Trial`]));
  if (u.gl) o.push(`${u.gl.max} levels at most, ${num(u.gl.mul[u.gl.max - 1])}× damage`, 'A failed try sends it back to Lv 1');
  if (u.spikes) o.push(`Crystal Spikes: every ${u.spikes.every}th hit, ${tiles(u.spikes.r)} around`, stunHalf(u.spikes.frz));
  if (u.prism) o.push(`Crystal Barrage: ${many(u.prism.cnt)}, once every ${sec(u.prism.cd)}`);
  if (u.tip) o.push(`Tip: every ${u.tip.every} raiders he defeats, ${pct(u.tip.c)} chance of ${u.tip.gems} gem`);
  if (u.id === 'breaker' || u.id === 'breaker_x') o.push(`${pct(0.4 * (u.missX ?? 1))} of his blows miss raiders that walk freely, never bosses, slowed or stunned ones`);
  return o;
}
function ultimate(u: Unit, a: Ab): string[] {
  const front = (n: number, r: number) => [`${many(n)} at most, the ones furthest along`, inReach(u, r)];
  switch (a.k) {
    case 'cuts': case 'pounce': return front(a.cnt, a.k === 'cuts' ? 30 : 40);
    case 'virus': case 'bolts': case 'chop': return [...front(a.cnt, 50), ...stunHit(a.s)];
    case 'volley': return [`${a.cnt} shots at random raiders in reach`, '1 raider per shot'];
    case 'spikes': return [inReach(u, 40) + ', no maximum number', ...stunHit(a.s)];
    case 'roar': return [inReach(u, 20) + ', no maximum number', slow(0.4, a.s), `Team +${pct(a.buff)} damage for ${sec(a.dur)}`];
    case 'beam': return ['Every raider on a line across the board through his target, no maximum number'];
    case 'bluescreen': case 'stomp': return [inReach(u, 30) + ', no maximum number', ...stunHit(a.s)];
    case 'crescent': return [around(a.r), `Also ${pct(a.p)} of current health, bosses ${pct(a.p / 2)}`];
    case 'deadeye': return ['1 raider: the one with the most health', inReach(u, 60)];
    case 'flame': return [`A cone of fire for ${sec(a.dur)}`, inReach(u, 30) + ', no maximum number'];
    case 'tornado': return [`Travels ${tiles(70 * a.dur)} in ${sec(a.dur)}`, `Area ${tiles(46)} around it`, slow(0.4, 1.5)];
    case 'timestop': return ['Every raider on the board', stunHalf(a.s), '25 coins'];
    case 'flood': return [inReach(u, 40) + ', no maximum number', `Pushes back ${tiles(a.push)}, never bosses`, slow(0.5, 3)];
    case 'salvo': return [`${a.cnt} shots at the toughest raider in reach`, `Area ${tiles(55)} around each`];
    case 'inferno': return [around(a.r)];
    case 'stars': return [`${a.cnt} impacts at random raiders`, `Area ${tiles(35)} around each`, inReach(u, 40)];
    case 'nova': case 'allhit': return ['Every raider on the board', ...(a.sh ? [`Boss shield: ${pct(a.sh)} of a full shield each time`, 'Two in a row always break it'] : [])];
    case 'orbital': return [`${a.cnt} beams at the 2 toughest raiders in reach`, `Area ${tiles(55)} around each${u.splashF != null ? ', the others take ' + pct(u.splashF) : ''}`, ...stunHit(a.s)];
    case 'inkgeyser': return [around(a.r), slow(0.5, 3)];
    case 'skyhunt': return [`${many(a.cnt)} at most, the weakest on the whole board`];
    case 'thunder': return [`${a.cnt} strikes at random raiders`, `Area ${tiles(30)} around each`, inReach(u, 40), ...stunHit(0.3)];
    case 'tribreath': return ['Every raider on the board', ...stunHit(1), slow(0.5, 3)];
    case 'kitchenrush': return [`${sec(a.dur)}, up to ${sec(a.dur + a.max)} with defeated raiders`, `${num(1 / a.gap)} strikes a second, 1 raider at a time`, `${a.per} strikes on one raider while others are near`, inReach(u, 70), `Your team +${pct(a.v)} speed for ${sec(a.t)}`];
    case 'bluechain': return [`Sword stands ${sec(a.dur)}: first blow ${tiles(a.r)} around, then ${tiles(a.zr)}`, slow(a.f, 0.4) + ' near the sword', `Flames last ${sec(a.mark)}, burst ${tiles(a.pr)} around`, 'Each raider bursts once, no maximum number', 'Bosses take half of the bursts'];
    case 'eyestorm': return [`${sec(a.dur)}, ${tiles(a.r)} around its centre`, 'No maximum number of raiders', `${Math.round(a.dur * 2)} lightning strikes, ${tiles(55)} around`, ...stunHit(0.3), 'Bosses are not dragged, only 25% slower'];
    case 'ricochet': return [`${a.cnt} leaps, ${tiles(a.r)} at most per leap`, `${a.sub} small arrows per leap`, 'A lone raider takes every leap'];
    case 'cascade': return [`Rolls ${tiles(a.len)} down the road`, 'Each raider is struck once', `${a.pmax} small waves at most per raider (${tiles(a.pr)} around)`, ...stunHit(a.s)];
    case 'swdraw': return [`${a.max} swords at most, never the same one twice`, `${AWAKE.length} swords, each the same chance`, `With ${a.max}: ${a.max} strikes on 1 raider, ${pct(a.f)} within ${tiles(a.r)}`, 'Kept until you sheathe them or the battle ends'];
    case 'predator': return [`${sec(a.dur)}: ${a.cnt} falcons, never more`, `Each dives every ${sec(a.gap)}`, '1 target: the boss, anywhere on the road', "His own shots keep Talons, the falcons' dives do not", 'The gauge waits until they are back'];
    case 'abyss': return [`${a.cnt} tentacles at first, ${a.max} at most`, `+1 per ${a.per} raiders that fall in the pool, whoever defeats them; bosses do not count`, `Each strikes once every ${sec(a.gap)}, 1 raider per tentacle`, `Convergence: once every ${sec(a.cd)} at most`, inReach(u, 0) + ', no maximum number', 'The tentacles do not slow, his own blows still do'];
    case 'bloom': return [`${a.cnt} crystals, ${tiles(a.gapD)} apart`, `Filled by raiders within ${tiles(a.cr)}, the nearest one that is not full; bosses do not count`, `Burst ${tiles(a.r)} around each, no maximum number`, `They wait ${sec(a.dur)} at most, ${sec(a.wait)} after the first is full`, 'The gauge waits until they have burst', 'Perfect Spectrum: the battle stands still for 3s, once per wave'];
    case 'corona': return [`Star: ${sec(a.dur)}, ${tiles(a.v * a.dur)} of road, ${tiles(a.r)} around`, `Road burns ${sec(a.trail)}, flames do not stack`, 'No maximum number of raiders'];
  }
  return [];
}
function tap(u: Unit, a: Ab): string[] {
  const o = cool(a), all = 'Every raider on the board';
  switch (a.k) {
    case 'dive': return [...o, all, `Pushes back ${tiles(a.push)}, never bosses`, slow(a.f, a.t)];
    case 'freeze': return [...o, all, stunHalf(a.s)];
    case 'steamvent': return [...o, all, stunHalf(a.s)];
    case 'flare': case 'detonate': return [...o, all];
    case 'eclipse': return [...o, all, `Team +${pct(a.v)} damage for ${sec(a.t)}`];
    case 'strike': return [...o, '1 raider: the one with the most health', ...stunHit(a.s)];
    case 'chainsurge': return [...o, `${many(a.cnt)} at most, the ones furthest along`, ...stunHit(a.s)];
    case 'ionbarrage': return [...o, `${a.cnt} blasts at the toughest raiders`, `Area ${tiles(a.r)} around each`, ...stunHit(a.s)];
    case 'mark': return [...o, '1 raider: the one furthest along', `+${pct(a.v)} damage taken for ${sec(a.t)}`];
    case 'formation': return [...o, `Every sword ally of the whole team for ${sec(a.t)}`, 'Never himself, and only one Formation at a time', 'Second strike: no crit, no gauge, not a counted hit'];
    case 'sharpen': return [...o, `1 neighbour, the strongest one: +${pct(a.v)} damage for ${sec(a.t)}`, 'Never a Supporter'];
    case 'net': return [...o, `${a.cnt} raiders at most, for ${sec(a.t)}`, `Each takes ${pct(u.rope!.f)} of the damage to another`];
    case 'lamp': return [...o, '1 ally of your own, on any tile'];
    case 'haste': return [...o, `Itself and the 4 tiles touching it: +${pct(a.v)} speed for ${sec(a.t)}`, 'Two speed boosts: the last one counts'];
    case 'dawncall': return [...o, `Itself and the 4 tiles touching it: +${pct(a.v)}, your other defenders +${pct(a.teamV)}`, `For ${sec(a.t)}. Two speed boosts: the strongest counts`];
    case 'fracture': return [...o, '1 boss, only inside his reach', `Held ${sec(a.t)}, a Runner ${sec(a.t / 2)}`, `${a.cnt} pieces at most, 1 per blow`, 'All shields on the road'];
    case 'lockdown': return [`${a.gems} gems, +${a.more} after each one (all your Arrays together, this battle)`, '1 boss, only inside its reach', `${pct(a.p)} of the full health, before resistance; no boosts, no critical hits`, 'A Special shield stops it completely', 'Everyone waits 3s: nothing moves, burns or counts down', ...o];
    case 'dominion': return [...o, `${a.cnt} warriors, ${a.max} at most`, `+1 per ${a.per} raiders he defeated himself`, `${sec(a.t)}, each strikes once every ${sec(a.gap)}`, '1 raider per strike', "The warriors' own takedowns do not count"];
    case 'swgem': return [`${a.gems} gem each, no cooldown`, `Until he holds ${u.ult!.max}, then sheathe first`, 'Each sword he does not hold: the same chance'];
    case 'swreset': return ['All his swords at once'];
    case 'rally': return [...o, `Team +${pct(a.v)} damage for ${sec(a.t)}`];
    case 'serve': return ['Once per wave', `${a.gems} gems`, `+${a.v}% gauge for your own defenders`];
    case 'spawn': return [...o, `${a.cnt || 1} Inkling${(a.cnt || 1) > 1 ? 's' : ''} each time, needs an empty tile`, ...(a.free ? [] : ['Only with a full gauge'])];
    case 'reabsorb': return [`First ${INK_FULL} Inklings: +${pct(a.v)} each`, `After that a little less each time, ${num(1 + inkBonus(999), 2)}× at most`];
    case 'draw': return [...o, 'Only with a full gauge', '1 sword at a time, kept until the next draw'];
    case 'levelup': return [`${u.gl ? u.gl.max : 10} levels at most`, `${u.gl ? u.gl.cost : 1} battle gem${u.gl && u.gl.cost === 1 ? '' : 's'} per try`];
    case 'flock': return [`${u.lbOf ? FLOCK.apexMax : FLOCK.max} falcons at most`, `${a.gems} gems each`];
    case 'temper': return [`${a.gems} gem and 1 defender per try`, 'Failed tries add +10% each, no maximum'];
    case 'furnace': return ['1 defender each time', '10 Steam at most'];
    case 'hearth': return ['2 Fire Dragons at most'];
    case 'fuseStorm': return ['1 Storm Archer, once'];
    case 'uplink': return ['4 Tech defenders, once'];
    case 'pot': return [`${LB_BEASTS.length} Beasts, one of each`];
    case 'hammer': return [`${LB_HAMMER.length} defenders, one of each`];
    case 'drawArrow': return [`${a.coins} coins per try, 30% chance`, '3 Solar Arrows wake the Dawn Sovereign'];
  }
  return o;
}
export type Slot = 'sp' | 'pas' | 'ult' | 'act' | 'quick';
/** the limits of one ability (sp special, pas passive, ult ultimate, act tap skill, quick automatic) */
export function abilityLimits(u: Unit, slot: Slot, a: Ab | undefined): string[] {
  if (!a) return [];
  if (slot === 'sp') return skill(u, a);
  if (slot === 'pas') return passive(u, a);
  if (slot === 'ult') return ultimate(u, a);
  if (slot === 'quick') return [`+${pct(a.v)} speed for ${sec(a.dur)}`, `Once every ${sec(a.every)}`];
  return tap(u, a);
}
/** the limits that count for everybody */
export const COMMON_LIMITS: [string, string][] = [
  ['Team boosts', 'The strongest counts fully, every other one of the same kind adds half. Two copies of the same Mythic, or it and its Limit Break, count once.'],
  ['Timed team boosts', 'King\'s Roar, Solar Eclipse and Diamond Hide add up while they run, no maximum.'],
  ['Neighbour boosts', 'Only the 4 touching tiles. Of each kind the strongest neighbour counts once, different kinds add up.'],
  ['Slow', 'The strongest slow on a raider counts, slows do not add up. Bosses feel half. The team slow on all raiders is 60% at most and comes on top.'],
  ['Stun', 'A new stun never adds time, the longest counts. Bosses feel 30% of most stuns, 50% where the skill says so, and nothing of the random stuns of normal hits.'],
  ['Burn', 'One burn per raider: the strongest counts.'],
  ['Armor break', 'One per raider: the strongest counts. Mark Prey, Chip Shot and the team boost come on top.'],
  ['Penetration', '90% of a resistance at most. It does nothing against a shield.'],
  ['Shields', 'Block one damage type completely until enough hits have landed. Defenders with both types do half.'],
  ['Ultimate gauge', 'Fills with attacks. Full at 100%, more is lost.'],
  ['Armory and items', 'From Armory Lv 5 specials come 1.5× as often, from Lv 10 they are twice as strong. Signature items and Armory perks can raise a limit shown here.'],
  ['Defenders', 'Mythics never stack: one per tile. All others: 3 on a tile. No limit on the number of Mythics except your unit limit.']
];
