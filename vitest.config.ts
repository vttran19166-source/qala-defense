import { defineConfig } from 'vitest/config';
import { assetList } from './tools/asset-list.plugin';
export default defineConfig({ plugins: [assetList()], test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' } });
