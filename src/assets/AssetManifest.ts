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

/** Characters whose finished picture is in public/assets/units/<id>/ (512 px WebP, feet at 82% of the height).
    `_lb` is a Limit Break form, `_tf` a transformed form. Add an id here when its picture is in the folder:
    src/render/sprites.js loads it and the game draws it instead of the old drawing. */
export const UNIT_ART: readonly string[] = [
  'sword', 'twin', 'master', 'lance', 'stone', 'xbow', 'musket', 'rifle', 'fox', 'camel', 'lion', 'tiger',
  'radio', 'speaker', 'tv', 'pc', 'golem', 'lava', 'crystal', 'dragon',
  'roc', 'clock', 'spirit', 'tortoise', 'storm', 'caravan',
  'blaze', 'astro', 'colossus', 'sundragon', 'sat', 'chef', 'sunarch', 'jewel', 'wanderer', 'breaker',
  'ink1', 'ink2', 'ink3', 'inkling', 'keeper',
  'jewel_lb', 'keeper_lb', 'ink3_lb', 'wanderer_lb', 'chef_lb', 'wanderer_tf', 'falcon',
  // the Crystal Dragon's own picture per gem level (Lv 3, 6, 9, 10): jewel/jewel_<lv>.webp, see crystalKey in art.js
  'jewel_3', 'jewel_6', 'jewel_9', 'jewel_10',
  'stormdrg', 'tridragon',
  // bosses, one per raider theme (0 Oasis melon, 1 Dune citrus, 2 Canyon carrot, 3 Storm pepper, 4 Citadel eggplant) and the
  // Boulder King of the stone boss waves: assets/enemies/<key>.webp
  'boss0', 'boss1', 'boss2', 'boss3', 'boss4', 'boss_stone',
];
// Characters that also have <id>_act.webp: a strip of three more poses (second idle stance, wind-up, strike).
export const UNIT_ACT: readonly string[] = [
  'sword', 'stone', 'fox', 'radio', 'golem', 'xbow', 'twin', 'camel', 'musket', 'master', 'lion', 'lance', 'rifle',
  'breaker', 'chef', 'astro', 'colossus',
  'sat', 'sunarch', 'sundragon', 'jewel',
  'blaze', 'wanderer', 'falcon',
  'jewel_lb', 'ink3_lb', 'ink1', 'ink2', 'ink3', 'inkling',
  'tiger', 'speaker', 'tv', 'pc', 'lava', 'crystal', 'dragon',
  'roc', 'clock', 'spirit', 'tortoise', 'keeper', 'storm', 'caravan',
  'wanderer_tf', 'wanderer_lb', 'chef_lb', 'stormdrg', 'tridragon',
  // cut-out poses made from the one picture by tools/art/cutout-poses.py (whole body moves, weapon swings)
  'keeper_lb', 'blaze_lb', 'breaker_lb', 'sunarch_lb', 'colossus_lb', 'falcon_lb', 'sat_lb', 'stormdrg_lb', 'sundragon_lb',
  // bosses: the other step of the walk, a roar, a dizzy stance (see src/render/boss.js)
  'boss0', 'boss1', 'boss2', 'boss3', 'boss4', 'boss_stone',
];
// Characters whose <id>_act.webp holds a full motion of 10 frames instead of 3 (tools/art/cutout-poses.py --motion):
// 1-3 breathing, 4 anticipation, 5 wind-up, 6 swing, 7 strike, 8 impact, 9-10 recovery. They are also in UNIT_ACT.
export const UNIT_MOTION: readonly string[] = ['keeper_lb', 'blaze_lb', 'breaker_lb', 'sunarch_lb', 'colossus_lb', 'falcon_lb', 'sat_lb', 'stormdrg_lb',
  'sundragon_lb', 'chef_lb', 'wanderer_lb', 'ink3_lb', 'jewel_lb'];
export const unitArtPath = (key: string) => MANIFEST.basePath + (key.startsWith('boss') ? 'enemies/' + key : 'units/' + key.replace(/_(lb|tf|\d+)$/, '') + '/' + key) + '.webp';
export const unitActPath = (key: string) => unitArtPath(key).replace(/\.webp$/, '_act.webp');
/** Characters that also have <id>_skill.webp: a strip of three skill poses at the same scale and feet line as the
    first picture: the skill, the ultimate and the tap skill (src/render/sprites.js, skillPose). */
export const UNIT_SKILL: readonly string[] = ['keeper_lb'];
export const unitSkillPath = (key: string) => unitArtPath(key).replace(/\.webp$/, '_skill.webp');
/** <id>_swords.webp: the character's own weapons cut from its pose art, one per 96 x 192 cell, tip down (skill effects). */
export const unitSwordsPath = (key: string) => unitArtPath(key).replace(/\.webp$/, '_swords.webp');
/** Candidate URLs for a unit picture: bundled .webp first, then .png for newly added art. */
export const unitArtPaths = (key: string): readonly string[] => {
  const webp = unitArtPath(key);
  return [webp, webp.replace(/\.webp$/, '.png')];
};

/** Optional Limit Break forms loaded silently when present (in .png or .webp); falls back to procedural LB_FORMS if absent. */
export const OPTIONAL_UNIT_ART: readonly string[] = [
  'blaze_lb', 'colossus_lb', 'sundragon_lb', 'stormdrg_lb',
  'breaker_lb', 'falcon_lb', 'sat_lb', 'sunarch_lb',
];

/** Optional illustrated normal raiders (plus lazy per-theme variants foe_<cls>_t<theme>). */
export const FOE_ART: readonly string[] = ['foe_fruit', 'foe_veg', 'foe_stone'];
export const foeArtPaths = (key: string): readonly string[] => [
  MANIFEST.basePath + 'enemies/' + key + '.png',
  MANIFEST.basePath + 'enemies/' + key + '.webp',
];

/** Optional illustrated battlefield ground per map index 0..7. */
export const envGroundPaths = (level: number): readonly string[] => [
  MANIFEST.basePath + 'env/level' + level + '_ground.png',
  MANIFEST.basePath + 'env/level' + level + '_ground.webp',
];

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
