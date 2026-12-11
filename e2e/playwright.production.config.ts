import { defineConfig, devices } from '@playwright/test';

// Checks on the production build itself: npm run build (in frontend/), then
// npx playwright test --config playwright.production.config.ts
export default defineConfig({
  testDir: './production',
  workers: 1,
  reporter: [['list']],
  outputDir: './test-results/production',
  use: { baseURL: 'http://127.0.0.1:4300', ...devices['Desktop Chrome'] },
  webServer: {
    command: 'node serve-dist.mjs',
    url: 'http://127.0.0.1:4300',
    reuseExistingServer: false,
  },
});
