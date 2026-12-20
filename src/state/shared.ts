/* Live values that several modules read AND write. ES modules can't assign to another module's
   variables, so these live on one object. Keep this list short: prefer passing values or calling a
   function on the owning module. */
import type { Game } from '../core/types';

export const Shared = {
  // battle session (owned by the UI, ui/app.js)
  G: null as Game | null | any,  // the running game; null before the first battle
  /** Settings / pause: Effects off. Only looks change (hit sparks, bursts, splashes, flashes, shake), never the battle */
  fxOff: (() => { try { return localStorage.getItem('qala.vfx') === 'off'; } catch (e) { return false; } })(),
  speed: 1,                       // 1 or 2 (x the base speed)
  paused: true,
  sel: -1,                        // selected board tile, -1 = none
  raidGid: '', raidCounted: null as boolean | null,   // team raid: the battle this device reported a raid start for, and whether it counts
  brkRes: '', brkKey: '',         // break-time reward state
  boardCv: null as HTMLCanvasElement | null,  // cached board background; set to null to redraw

  // classic drawing settings (render/classic)
  OUT: false, OUTW: 1.2,          // outline on/off and width while drawing a unit
  SHG: null as unknown,           // shading gradient cache used by heroes
  THEME: 0,                       // level colour theme for fruit/veg raiders
  FTH: 0,                         // which raider look the level uses
  DOOM: 0,                        // red embers under raiders on doom maps

  // rendering
  alpha: 1,                       // 0..1 between the last two simulation steps (see render/interp.ts)

  // UI effects (ui/effects.js)
  pendRec: 0,                     // recruits waiting for their landing animation
  uiShake: 0,                     // screen shake from UI events
};
