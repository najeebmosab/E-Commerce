import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

// A smoke subset of the browser suite in Firefox and WebKit: sign-in and sessions, the catalog, the cart,
// checkout with the sandbox payment, the account pages and the language switch.
// Needs: npx playwright install firefox webkit
// Run: npx playwright test --config playwright.browsers.config.ts
// WebKit needs HTTPS for the refresh cookie: $env:E2E_WEB_HTTPS = '1' (the README gives both commands).
// The full suite runs in Chromium only (see KNOWN_ISSUES.md).
export default defineConfig({
  ...base,
  testMatch: [
    'auth.spec.ts',
    'storefront.spec.ts',
    'journey-catalog.spec.ts',
    'cart.spec.ts',
    'checkout.spec.ts',
    'account.spec.ts',
    'orders-languages.spec.ts',
  ],
  outputDir: './test-results/browsers',
  projects: [
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
