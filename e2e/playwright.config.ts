import { defineConfig, devices } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { E2E_CONNECTION } from './database';

// New credentials for every run; workers inherit them through the environment.
process.env.E2E_ADMIN_EMAIL ??= 'e2e-admin@example.com';
process.env.E2E_ADMIN_PASSWORD ??= randomBytes(18).toString('base64url');
process.env.E2E_SIGNING_KEY ??= randomBytes(48).toString('base64');
export const MAIL_FOLDER = resolve(__dirname, '.mail');

// Runs against the real application: the API with its own SQL Server database, and the Angular dev
// server. Ports 7080 and 4200 must be free, so that a development server is never used by mistake.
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
      command: 'node start-api.mjs',
      url: 'https://localhost:7080/health/ready',
      ignoreHTTPSErrors: true,
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        ConnectionStrings__Default: E2E_CONNECTION,
        Auth__SigningKey: process.env.E2E_SIGNING_KEY,
        Bootstrap__AdminEmail: process.env.E2E_ADMIN_EMAIL,
        Bootstrap__AdminPassword: process.env.E2E_ADMIN_PASSWORD,
        Email__Folder: MAIL_FOLDER,
        Storage__Folder: resolve(__dirname, '.media'),
        // The suite signs in far more often than a person; the limits have their own tests.
        RateLimiting__PermitsPerMinute: '100000',
        RateLimiting__MediaPermitsPerMinute: '100000',
        RateLimiting__Policies__register: '10000',
        RateLimiting__Policies__upload: '10000',
        RateLimiting__Policies__login: '10000',
        RateLimiting__Policies__refresh: '100000',
        'RateLimiting__Policies__forgot-password': '10000',
        'RateLimiting__Policies__reset-password': '10000',
        MSBUILDDISABLENODEREUSE: '1',
      },
    },
    {
      command: 'npm --prefix ../frontend start',
      url: 'http://localhost:4200',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
