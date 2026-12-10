import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/* Legacy UI plugin.
   The original game was one big script. The rules (src/core) and networking (src/net) are now real
   TypeScript modules. The UI and drawing code is still being split up, so this plugin assembles it into
   one module, 'virtual:qala-app', in exactly the original order, and imports the core into it.
   Each file moved into a proper module later is simply removed from LEGACY below. */
const DIR = resolve(__dirname, 'src/legacy');
const LEGACY: Record<string, string[]> = {
  '/*ART*/': ['art.js', 'heroes.js', 'creatures.js', 'art2.js', 'foes.js', 'status.js', 'icons.js'],
  '/*HD*/': ['hd.js'],
  '/*ANIM*/': ['anim.js'],
  '/*TEAM*/': ['team.js'],
};
function legacyApp(): Plugin {
  const ID = 'virtual:qala-app', RID = '\0' + ID;
  return {
    name: 'qala-legacy-app',
    resolveId: id => (id === ID ? RID : null),
    load(id) {
      if (id !== RID) return null;
      const read = (f: string) => { const p = resolve(DIR, f); this.addWatchFile(p); return readFileSync(p, 'utf8'); };
      const core = readFileSync(resolve(__dirname, 'src/core/game.ts'), 'utf8');
      const names = core.slice(core.lastIndexOf('export {') + 8, core.lastIndexOf('}')).trim();
      let app = read('app.js');
      for (const [mark, files] of Object.entries(LEGACY)) {
        if (!app.includes(mark)) this.error('legacy marker missing in app.js: ' + mark);
        app = app.replace(mark, () => files.map(read).join('\n'));
      }
      return `import { ${names} } from '/src/core/game.ts';\nimport { NETSRV } from '/src/net/netroom.ts';\n${app}`;
    },
  };
}

export default defineConfig({
  plugins: [legacyApp()],
  base: './',                    // relative paths: works on Cloudflare and as a claude.ai artifact
  build: { target: 'es2022', outDir: 'dist', assetsDir: 'assets', sourcemap: true, chunkSizeWarningLimit: 900 },
  server: { host: '127.0.0.1', port: 5173 },
});
