import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Unit tests (npm test): the logic of the site, without a browser, in src/**\/*.test.ts next to the code they test.
 * A test file that needs the browser's window starts with "// @vitest-environment happy-dom".
 * The end-to-end tests of the whole site are in e2e/ (Python, pytest + Playwright).
 */
export default defineConfig({
  resolve: {
    // Windows: Vite spells a resolved path the way the disk does (D:\…), while Vitest's own workers keep the
    // terminal's spelling (VS Code opens d:\…); two spellings load Vitest twice ("Vitest failed to find the runner").
    alias: [{ find: /^vitest$/, replacement: join(process.cwd(), 'node_modules/vitest/dist/index.js') }],
    preserveSymlinks: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    unstubGlobals: true,
    // the results also go to a file: the build shows how many unit tests there are ("Under the hood", tech/)
    reporters: ['default', 'json'],
    outputFile: { json: '.vitest/results.json' },
  },
});
