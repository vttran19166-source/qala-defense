import { defineConfig } from 'vitest/config';
import { assetList } from './asset-list.plugin';
/* Balance tools, run on demand: npx vitest run -c tools/vitest.tools.config.ts */
export default defineConfig({ plugins: [assetList()], test: { include: ['tools/**/*.test.ts'], environment: 'node', testTimeout: 300000 } });
