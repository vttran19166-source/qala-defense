import { defineConfig } from 'vite';
import { assetList } from './tools/asset-list.plugin';

export default defineConfig({
  base: './',                    // relative paths: works on Cloudflare and as a claude.ai artifact
  plugins: [assetList()],        // virtual:asset-list: which pictures exist (see tools/asset-list.plugin.ts)
  build: { target: 'es2022', outDir: 'dist', assetsDir: 'assets', sourcemap: true, chunkSizeWarningLimit: 900 },
  server: { host: '127.0.0.1', port: 5173 },
});
