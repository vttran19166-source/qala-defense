/* Animation definitions: which states a character or raider has, and how each one plays.
   Frame numbers index into the character's frame list (real sprite frames, or the stand-in frames
   baked from the current drawings). Keep these as data: new characters reuse or override them. */

export type AnimState = 'idle' | 'walk' | 'run' | 'attack' | 'hit' | 'death' | 'special';

export interface AnimClip {
  /** frame indices into the frame list, played in order */
  frames: readonly number[];
  /** frames per second at speed 1 */
  fps: number;
  loop: boolean;
  /** state to switch to when a non-looping clip ends (none = stay on the last frame, finished) */
  next?: AnimState;
  /** events fired when a frame is reached, e.g. { 2: 'impact' } */
  events?: Readonly<Record<number, string>>;
  /** a clip with a higher priority can't be interrupted by a lower one (death is highest) */
  priority?: number;
}

export interface AnimSet {
  clips: Partial<Record<AnimState, AnimClip>>;
  initial: AnimState;
}

/** Defenders: 4 idle frames (0-3) and 3 attack frames (4-6). Special reuses the attack frames, slower, with a glow. */
export const UNIT_ANIMS: AnimSet = {
  initial: 'idle',
  clips: {
    idle: { frames: [0, 1, 2, 3], fps: 6, loop: true, priority: 0 },
    attack: { frames: [4, 4, 5, 6, 6, 6], fps: 18, loop: false, next: 'idle', events: { 3: 'impact' }, priority: 1 },   // charging, swing, hit (the hit is held longest)
    special: { frames: [4, 4, 5, 5, 6, 6], fps: 12, loop: false, next: 'idle', events: { 3: 'impact' }, priority: 2 },
  },
};

/** Raiders: 2 walk frames. Hit and death reuse them; the renderer adds the flash, squash and fade. */
export const ENEMY_ANIMS: AnimSet = {
  initial: 'walk',
  clips: {
    walk: { frames: [0, 1], fps: 8, loop: true, priority: 0 },
    run: { frames: [0, 1], fps: 14, loop: true, priority: 0 },
    hit: { frames: [0], fps: 8, loop: false, next: 'walk', priority: 1 },        // 0.125 s
    death: { frames: [0, 1, 0, 1, 0, 1], fps: 16, loop: false, events: { 0: 'pop' }, priority: 9 },  // 0.375 s
  },
};

export const clipDuration = (c: AnimClip) => c.frames.length / c.fps;
