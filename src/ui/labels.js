/* Short labels for a defender: damage-type, control and role tags (small coloured chips), their one-line explanations,
   and the reach in words. Pure: they only read the unit data. Used by the battle panel and the Armory. */
import { DT_NAME, ROLE, ROLES } from '../core/game';
export const dtTag = u => `<span class="dt dt-${u.dt}">${DT_NAME[u.dt]}</span>`;
export const ccTag = u => (u.sup ? ' <span class="dt cc-sup">Support</span>' : '') + (u.cc === 'stun' ? ' <span class="dt cc-stun">Stun</span>' : u.cc === 'slow' ? ' <span class="dt cc-slow">Slow</span>' : '');
export const ccHint = u => (u.cc === 'stun' ? ' Stunner: stunned raiders stop in place.' : u.cc === 'slow' ? ' Slower: slowed raiders walk much slower.' : '') + (u.sup ? ' Support: buffs the team or weakens the raiders (see its passive).' : '') + (u.melee ? ' Close combat: +20% damage for its short reach.' : '');
// a Mythic's role (Boss Breaker, Rapid Striker, …); a Limit Break keeps its Mythic's role
export const roleOf = u => ROLES[ROLE[u.lbOf || u.id]];
export const roleTag = u => { const r = roleOf(u); return r ? `<span class="role">${r.n}</span>` : ''; };
// short 'Strong vs' tag: Physical beats fruits, Special beats vegetables, both is even
export const vsTag = u => `<span class="vs vs-${u.dt}">Strong vs ${u.dt === 'p' ? 'fruits' : u.dt === 's' ? 'vegetables' : 'both'}</span>`;
export const dtHint = dt => dt === 'p' ? 'Strong against fruits, weaker against vegetables' : dt === 's' ? 'Strong against vegetables, weaker against fruits' : 'Even against fruits and vegetables';
export const reachW = u => u.range < 100 ? 'Short' : u.range < 140 ? 'Medium' : u.range < 180 ? 'Long' : 'Very long';
export const rangeName = u => reachW(u) + ' reach';
