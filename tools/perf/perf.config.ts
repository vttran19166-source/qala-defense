import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';
/* Performance bench: npm run build, then  npx playwright test -c tools/perf/perf.config.ts perf.spec   (see perf.spec.ts; also net.spec, look.spec) */
export default defineConfig({ ...base, testDir: '.', timeout: 600_000, webServer: { ...(base.webServer as any), cwd: '../..' } });
