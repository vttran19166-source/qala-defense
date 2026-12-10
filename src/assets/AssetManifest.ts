/* Asset manifest: every visual has a key. Characters and raiders are described by data (units in
   core/game.ts) and only point at art through these keys, never at file names in code.

   Until a real file exists (ready: false), the HD renderer bakes a stand-in from the current drawings.
   When finished art arrives (drawn by hand, bought, or made by any AI image service later), put the
   files under public/assets/ with the naming below, fill in frame sizes / anims, set ready: true.
   Nothing else in the game changes. */
import { UNIT_ANIMS, ENEMY_ANIMS, type AnimSet } from '../animations/AnimationDefinitions';

export type AssetType = 'image' | 'spritesheet' | 'frames' | 'background' | 'icon' | 'fx';

export interface AssetEntry {
  /** file path under basePath; {placeholders} are filled per character / level */
  file: string;
  type: AssetType;
  /** false: no file yet, bake a stand-in with the named baker */
  ready: boolean;
  bake?: 'ground' | 'unit' | 'enemy' | 'bolt' | 'spark' | 'shadow' | 'glow' | 'bar';
  /** spritesheets / frames: size of one frame in pixels and number of frames */
  frameW?: number; frameH?: number; frameCount?: number;
  /** feet / centre point as a fraction of the frame (0..1) */
  anchor?: [number, number];
  /** which animation states exist and how they play */
  anims?: AnimSet;
  /** playback speed multiplier for this asset */
  speed?: number;
  meta?: Record<string, unknown>;
}

export const MANIFEST = {
  basePath: 'assets/',
  entries: {
    'env.ground': { file: 'env/level{L}_ground.webp', type: 'background', ready: false, bake: 'ground' },
    'unit.{id}': { file: 'units/{id}/{id}.json', type: 'spritesheet', ready: false, bake: 'unit', anchor: [0.5, 0.82], anims: UNIT_ANIMS },
    'enemy.{theme}.{kind}.{v}': { file: 'enemies/t{theme}_k{kind}_v{v}.json', type: 'spritesheet', ready: false, bake: 'enemy', anchor: [0.5, 0.56], anims: ENEMY_ANIMS },
    'proj.bolt': { file: 'fx/proj_bolt.webp', type: 'fx', ready: false, bake: 'bolt' },
    'fx.spark': { file: 'fx/spark.webp', type: 'fx', ready: false, bake: 'spark' },
    'fx.shadow': { file: 'fx/shadow.webp', type: 'fx', ready: false, bake: 'shadow' },
    'fx.glow.{tier}': { file: 'fx/tile_glow_{tier}.webp', type: 'fx', ready: false, bake: 'glow' },
    'ui.hpbar': { file: 'ui/hpbar.webp', type: 'image', ready: false, bake: 'bar' },
  } as Record<string, AssetEntry>,
};

/** Characters can point at a different art key (e.g. a shared sheet); default is unit.<id>. */
export const CHARACTER_ART: Record<string, string> = {};
export const artKeyFor = (unitId: string) => CHARACTER_ART[unitId] || 'unit.' + unitId;

/** Find the entry for a concrete key like 'unit.xbow' or 'enemy.2.1.0' and fill the file name. */
export function resolveAsset(key: string): { entry: AssetEntry; path: string } | null {
  for (const [pattern, entry] of Object.entries(MANIFEST.entries)) {
    const names: string[] = [];
    const rx = new RegExp('^' + pattern.replace(/[.]/g, '\\.').replace(/\{(\w+)\}/g, (_, n) => { names.push(n); return '([^.]+)'; }) + '$');
    const m = key.match(rx);
    if (!m) continue;
    let path = entry.file;
    names.forEach((n, i) => { path = path.split('{' + n + '}').join(m[i + 1]); });
    return { entry, path: MANIFEST.basePath + path };
  }
  return null;
}

/** Ready files to preload. */
export const readyFiles = () => Object.entries(MANIFEST.entries).filter(([, e]) => e.ready && !e.file.includes('{')).map(([, e]) => MANIFEST.basePath + e.file);
