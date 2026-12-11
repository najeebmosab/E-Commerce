import { defineConfig, devices } from '@playwright/test';

// Runs against the real application: the API with ECommerce_Dev, and the Angular dev server.
// Already running servers are reused; otherwise they are started and stopped by Playwright.
export default defineConfig({
  testDir: './tests',
  // One worker: the development machine has 8 GB of memory.
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  outputDir: './test-results',
  use: {
    baseURL: 'http://localhost:4200',
    ...devices['Desktop Chrome'],
    colorScheme: 'light',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'dotnet run --project ../backend/src/ECommerce.Api --launch-profile https',
      url: 'https://localhost:7080/health/ready',
      ignoreHTTPSErrors: true,
      reuseExistingServer: true,
      timeout: 180_000,
    },
    {
      command: 'npm --prefix ../frontend start',
      url: 'http://localhost:4200',
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
});
