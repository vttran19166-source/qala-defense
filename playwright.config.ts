import { defineConfig } from '@playwright/test';
/* Browser tests run against the real local Cloudflare server (built game + team rooms). */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8787',
    viewport: { width: 400, height: 860 },
    launchOptions: {
      executablePath: process.env.CHROME_PATH || undefined,
      args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: { command: 'npx wrangler dev -c wrangler.local.jsonc --port 8787 --ip 127.0.0.1', url: 'http://127.0.0.1:8787/health', reuseExistingServer: true, timeout: 120_000, env: { WRANGLER_SEND_METRICS: 'false', CI: '1' } },
});
