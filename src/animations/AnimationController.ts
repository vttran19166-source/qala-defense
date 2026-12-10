/* One controller per character or raider: which state it is in, which frame to show, and events.
   - play(state): switches state, respecting priorities (a death can't be interrupted by a hit)
   - update(dt): advances time; fires frame events ('impact', 'pop') and 'end'
   - speed: playback speed (slowed raiders walk slower, fast attackers swing faster)
   - facing: 1 right, -1 left, with a small dead zone so it doesn't flicker
   No allocations per frame: safe to run for hundreds of raiders. */
import type { AnimSet, AnimState, AnimClip } from './AnimationDefinitions';

export type AnimListener = (event: string, state: AnimState) => void;

export class AnimationController {
  state: AnimState;
  clip: AnimClip;
  time = 0;
  speed = 1;
  facing: 1 | -1 = 1;
  finished = false;
  private lastFrame = -1;
  private listeners: AnimListener[] = [];

  constructor(readonly set: AnimSet, startTime = 0) {
    this.state = set.initial;
    this.clip = this.clipOf(set.initial);
    this.time = startTime;
  }

  private clipOf(s: AnimState): AnimClip {
    const c = this.set.clips[s];
    if (!c) throw new Error('No animation clip for state ' + s);
    return c;
  }

  has(s: AnimState) { return !!this.set.clips[s]; }

  /** Switch state. Returns false if a higher-priority clip is playing and hasn't finished. */
  play(s: AnimState, opts?: { restart?: boolean; speed?: number; force?: boolean }): boolean {
    const c = this.set.clips[s];
    if (!c) return false;
    const cur = this.clip.priority || 0, nxt = c.priority || 0;
    if (!opts?.force && !this.finished && !this.clip.loop && nxt < cur) return false;
    if (s === this.state && !opts?.restart && !this.finished) { if (opts?.speed) this.speed = opts.speed; return true; }
    this.state = s; this.clip = c; this.time = 0; this.finished = false; this.lastFrame = -1;
    if (opts?.speed) this.speed = opts.speed;
    return true;
  }

  on(f: AnimListener) { this.listeners.push(f); return () => { const i = this.listeners.indexOf(f); if (i >= 0) this.listeners.splice(i, 1); }; }
  private emit(ev: string) { for (let k = 0; k < this.listeners.length; k++) this.listeners[k](ev, this.state); }

  update(dt: number) {
    if (this.finished) return;
    this.time += dt * this.speed;
    const n = this.clip.frames.length, abs = this.absFrame();
    if (!this.clip.loop && abs >= n) {
      this.fireUpTo(n - 1);
      const next = this.clip.next;
      this.emit('end');
      if (next) { this.play(next, { restart: true, force: true }); this.speed = 1; }
      else this.finished = true;
      return;
    }
    if (abs - this.lastFrame > n) this.lastFrame = abs - n;   // after a long pause: fire each event at most once
    this.fireUpTo(abs);
  }

  private fireUpTo(abs: number) {
    const ev = this.clip.events, n = this.clip.frames.length;
    while (this.lastFrame < abs) { this.lastFrame++; if (ev) { const name = ev[this.lastFrame % n]; if (name) this.emit(name); } }
  }

  /** whole frames played so far (tiny tolerance against rounding drift) */
  private absFrame() { return Math.floor(this.time * this.clip.fps + 1e-6); }

  /** index into the frame list for the current moment */
  frame(): number {
    const f = this.clip.frames, abs = this.absFrame();
    return f[this.clip.loop ? abs % f.length : Math.min(f.length - 1, abs)];
  }

  /** 0..1 through the current clip */
  progress(): number { return this.finished ? 1 : Math.min(1, (this.time * this.clip.fps) / this.clip.frames.length); }

  /** turn towards a horizontal direction; ignores tiny changes */
  face(dx: number) { if (dx > 0.15) this.facing = 1; else if (dx < -0.15) this.facing = -1; }
}
