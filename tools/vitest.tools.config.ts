import { defineConfig } from 'vitest/config';
/* Balance tools, run on demand: npx vitest run -c tools/vitest.tools.config.ts */
export default defineConfig({ test: { include: ['tools/**/*.test.ts'], environment: 'node', testTimeout: 300000 } });
