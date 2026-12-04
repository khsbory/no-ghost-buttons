import { defineConfig } from '@playwright/test';

// Two local, loopback-only static servers:
//  4173: repository root (source layout)
//  4174: the built dist/ mounted under a project subpath (proves relative links)
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  timeout: 20000,
  expect: { timeout: 5000 },
  reporter: 'list',
  use: { channel: 'chrome' },
  webServer: [
    {
      command: 'node scripts/serve.mjs --port 4173',
      port: 4173,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node scripts/build.mjs && node scripts/serve.mjs --dir dist --port 4174 --prefix /kiroween2026/',
      port: 4174,
      reuseExistingServer: false, // always rebuild dist; never serve a stale build
    },
  ],
});
