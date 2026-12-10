import { defineConfig } from 'vite';

export default defineConfig({
  base: './',                    // relative paths: works on Cloudflare and as a claude.ai artifact
  build: { target: 'es2022', outDir: 'dist', assetsDir: 'assets', sourcemap: true, chunkSizeWarningLimit: 900 },
  server: { host: '127.0.0.1', port: 5173 },
});
