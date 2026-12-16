// Build-time list of the picture files in public/assets, as the module 'virtual:asset-list' (a Set of 'assets/...' paths).
// The game asks the server only for pictures that exist: optional art (Limit Break forms, raider pictures, map
// backgrounds) shows up by itself once its file is added, and missing ones cost no failed requests.
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

const ID = 'virtual:asset-list', RID = '\0' + ID;
function walk(dir: string, out: string[]) {
  for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) walk(p, out); else out.push(p); }
}
export function assetList(root = process.cwd()): Plugin {
  return {
    name: 'qala-asset-list',
    resolveId(id) { return id === ID ? RID : null; },
    load(id) {
      if (id !== RID) return null;
      const pub = join(root, 'public'), files: string[] = [];
      try { walk(join(pub, 'assets'), files); } catch (e) { this.warn('no public/assets folder: ' + String(e)); }
      const list = files.map(f => relative(pub, f).split(sep).join('/')).filter(f => /\.(webp|png)$/.test(f)).sort();
      return 'export default new Set(' + JSON.stringify(list) + ');';
    },
  };
}
