import { defineConfig, devices } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { E2E_CONNECTION } from './database';
import { API_ORIGIN, WEB_HTTPS, WEB_ORIGIN, WEB_PORT } from './ports';

// New credentials for every run; workers inherit them through the environment.
process.env.E2E_ADMIN_EMAIL ??= 'e2e-admin@example.com';
process.env.E2E_ADMIN_PASSWORD ??= randomBytes(18).toString('base64url');
process.env.E2E_SIGNING_KEY ??= randomBytes(48).toString('base64');
// The sandbox payment simulator signs its notifications with a key that exists only for this run.
process.env.E2E_GATEWAY_SECRET ??= randomBytes(48).toString('base64url');
export const MAIL_FOLDER = resolve(__dirname, '.mail');

// The dev server's proxy, pointed at the API of this run.
const PROXY = resolve(__dirname, '.proxy.json');
const target = { target: API_ORIGIN, secure: false };
writeFileSync(PROXY, JSON.stringify({ '/api': target, '/health': target }));

// Runs against the real application: the API with its own SQL Server database, and the Angular dev
// server. Its ports (7080 and 4200 unless E2E_API_PORT and E2E_WEB_PORT say otherwise) must be free, so
// that a development server is never used by mistake. E2E_CONFIGURATION=Release leaves the Debug build,
// which a running development API holds, alone.
export default defineConfig({
  testDir: './tests',
  // One worker: the development machine has 8 GB of memory.
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  outputDir: './test-results',
  use: {
    baseURL: WEB_ORIGIN,
    ignoreHTTPSErrors: WEB_HTTPS,
    ...devices['Desktop Chrome'],
    colorScheme: 'light',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node start-api.mjs',
      url: `${API_ORIGIN}/health/ready`,
      ignoreHTTPSErrors: true,
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        ConnectionStrings__Default: E2E_CONNECTION,
        Auth__SigningKey: process.env.E2E_SIGNING_KEY,
        Bootstrap__AdminEmail: process.env.E2E_ADMIN_EMAIL,
        Bootstrap__AdminPassword: process.env.E2E_ADMIN_PASSWORD,
        Email__Folder: MAIL_FOLDER,
        Payments__GatewaySecret: process.env.E2E_GATEWAY_SECRET,
        Payments__SimulatorEnabled: 'true',
        Payments__PublicBaseUrl: API_ORIGIN,
        Payments__SimulatedDelaySeconds: '2',
        E2E_API_URL: API_ORIGIN,
        Auth__PublicBaseUrl: WEB_ORIGIN,
        Cors__AllowedOrigins__0: WEB_ORIGIN,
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
        'RateLimiting__Policies__place-order': '10000',
        'RateLimiting__Policies__payment-attempt': '10000',
        'RateLimiting__Policies__payment-simulate': '10000',
        'RateLimiting__Policies__payment-webhook': '10000',
        RateLimiting__Policies__quote: '10000',
        MSBUILDDISABLENODEREUSE: '1',
      },
    },
    {
      command: `npm --prefix ../frontend start -- --port ${WEB_PORT}${WEB_HTTPS ? ' --ssl' : ''} --proxy-config "${PROXY}"`,
      url: WEB_ORIGIN,
      ignoreHTTPSErrors: true,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
